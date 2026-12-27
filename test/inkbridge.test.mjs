import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { notionNotes } from '../notes.mjs';
import { createDemoHttpServer } from '../server.mjs';

const sourceId = '10000000-0000-4000-8000-000000000001';
const otherSource = '10000000-0000-4000-8000-000000000002';
const id = '10000000-0000-4000-8000-000000000003';
const signal = new AbortController().signal;
const runs = (plain_text) => [{ type: 'text', plain_text }];

function page(dataSourceId, properties = {}) {
  return {
    id, object: 'page', parent: { type: 'data_source_id', data_source_id: dataSourceId },
    properties: {
      Name: { type: 'title', title: runs('Sample minute') },
      Notebook: { type: 'select', select: { name: 'Sample' } },
      'Synced at': { date: { start: '2026-01-01' } },
      ...properties,
    },
  };
}

test('queries only the configured Notion collection and returns title metadata', async () => {
  const notes = notionNotes({ token: 'synthetic', sourceId, fetchRequest: async (url, init) => {
    assert.equal(url.origin, 'https://api.notion.com');
    assert.equal(url.pathname, '/v1/data_sources/' + sourceId + '/query');
    assert.equal(init.method, 'POST');
    assert.equal(init.redirect, 'error');
    assert.equal(JSON.parse(init.body).filter.and[0].title.contains, 'Sample');
    return Response.json({ results: [page(sourceId), page(otherSource), page(sourceId, { 'Synced at': {} })], has_more: true });
  } });
  const result = await notes.search({ title: 'Sample', limit: 5 }, signal);
  assert.deepEqual(result.notes.map(({ title }) => title), ['Sample minute']);
  assert.equal(result.moreMatches, true);
  assert.equal('excerpt' in result.notes[0], false);
});

test('checks data-source membership before retrieving any note blocks', async () => {
  const paths = [];
  const notes = notionNotes({ token: 'synthetic', sourceId, fetchRequest: async (url) => {
    paths.push(url.pathname);
    return Response.json(page(otherSource));
  } });
  assert.equal(await notes.read({ noteId: id }, signal), null);
  assert.deepEqual(paths, ['/v1/pages/' + id]);
});

test('extracts bounded text, omitting signed file URLs, attachment captions and nested content', async () => {
  const notes = notionNotes({ token: 'synthetic', sourceId, fetchRequest: async (url) => {
    if (url.pathname.startsWith('/v1/pages/')) return Response.json(page(sourceId));
    assert.equal(url.pathname, '/v1/blocks/' + id + '/children');
    return Response.json({ has_more: true, results: [
      { type: 'to_do', to_do: { checked: true, rich_text: runs('Review notes') } },
      { type: 'image', image: { file: { url: 'https://example.test/private-file' }, caption: runs('Private caption') } },
      { type: 'paragraph', paragraph: { rich_text: runs('A'.repeat(7000)) }, has_children: true },
    ] });
  } });
  const result = await notes.read({ noteId: id }, signal);
  assert.equal(result.excerpt.length, 6000);
  assert.match(result.excerpt, /^\[x\] Review notes/);
  assert.doesNotMatch(JSON.stringify(result), /private-file|Private caption/);
  assert.equal(result.limited, true);
});

test('stdio runs the search and read flows using synthetic notes', async (t) => {
  const client = new Client({ name: 'inkbridge-test', version: '1.0.0' });
  const transport = new StdioClientTransport({ command: process.execPath, args: ['server.mjs', '--stdio'] });
  t.after(() => client.close());
  await client.connect(transport);
  const search = await client.callTool({ name: 'search_inkbridge_notes', arguments: { title: 'pilot' } });
  assert.equal(search.structuredContent.demo, true);
  assert.equal(search.structuredContent.notes.length, 1);
  const result = await client.callTool({ name: 'read_inkbridge_note', arguments: { noteId: search.structuredContent.notes[0].id } });
  assert.match(result.structuredContent.note.excerpt, /Start with one team/);
});

test('HTTP exposes only the synthetic demo and rejects foreign origins and large requests', async (t) => {
  const server = createDemoHttpServer().listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => { server.close(); server.closeAllConnections(); });
  const endpoint = new URL('http://127.0.0.1:' + server.address().port + '/mcp');
  const client = new Client({ name: 'inkbridge-test', version: '1.0.0' });
  t.after(() => client.close());
  await client.connect(new StreamableHTTPClientTransport(endpoint));
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map(({ name }) => name), ['search_inkbridge_notes', 'read_inkbridge_note']);
  assert.ok(tools.every(({ annotations }) => annotations.readOnlyHint === true));
  assert.equal((await fetch(endpoint, { method: 'POST', headers: { Origin: 'https://example.test' }, body: '{}' })).status, 403);
  assert.equal((await fetch(endpoint, { method: 'POST', body: ' '.repeat(16_385) })).status, 413);
});
