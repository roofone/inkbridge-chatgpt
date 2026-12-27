import { z } from 'zod';

export const noteId = z.uuid();
const maxExcerpt = 6000;
const notionBase = 'https://api.notion.com/v1/';
const textTypes = new Set(['paragraph', 'heading_1', 'heading_2', 'heading_3',
  'bulleted_list_item', 'numbered_list_item', 'to_do', 'quote', 'callout']);

function plainText(runs) {
  if (!Array.isArray(runs)) return '';
  return runs.filter((run) => run.type === 'text' && typeof run.plain_text === 'string')
    .map((run) => run.plain_text).join('');
}

function metadata(page, sourceId) {
  const id = noteId.safeParse(page?.id);
  const properties = page?.properties;
  if (!id.success || page.object !== 'page' || page.archived || page.in_trash
      || page.parent?.type !== 'data_source_id' || page.parent.data_source_id?.toLowerCase() !== sourceId
      || !properties?.['Synced at']?.date?.start) return null;

  const title = plainText(Object.values(properties).find((property) => property.type === 'title')?.title);
  const notebook = properties.Notebook?.select?.name;
  return {
    id: id.data,
    title: title.trim().slice(0, 200) || 'Untitled note',
    notebook: typeof notebook === 'string' ? notebook.slice(0, 100) : null,
    url: 'https://www.notion.so/' + id.data.replaceAll('-', ''),
  };
}

function blockText(block) {
  if (!textTypes.has(block.type)) return '';
  const content = block[block.type];
  const text = plainText(content?.rich_text).trim();
  if (!text) return '';
  if (block.type === 'to_do') return (content.checked ? '[x] ' : '[ ] ') + text;
  if (block.type === 'bulleted_list_item' || block.type === 'numbered_list_item') return '• ' + text;
  return text;
}

export function notionNotes({ token, sourceId, fetchRequest = fetch }) {
  const scope = noteId.parse(sourceId).toLowerCase();

  async function request(path, signal, body) {
    const response = await fetchRequest(new URL(path, notionBase), {
      method: body ? 'POST' : 'GET',
      redirect: 'error',
      signal: AbortSignal.any([signal, AbortSignal.timeout(10_000)]),
      headers: {
        Authorization: 'Bearer ' + token,
        'Notion-Version': '2026-12-01',
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (response.status === 404) {
      await response.body?.cancel();
      return null;
    }
    if (!response.ok) {
      await response.body?.cancel();
      throw new Error('Notion request failed');
    }
    return response.json();
  }

  return {
    async search({ title, limit }, signal) {
      const query = new URLSearchParams();
      for (const property of ['title', 'Notebook', 'Synced at']) query.append('filter_properties', property);
      const result = await request('data_sources/' + scope + '/query?' + query, signal, {
        filter: { and: [
          { property: 'title', title: { contains: title } },
          { property: 'Synced at', date: { is_not_empty: true } },
        ] },
        sorts: [{ property: 'Synced at', direction: 'descending' }],
        page_size: limit,
      });
      if (!Array.isArray(result?.results)) throw new Error('Notion data source is unavailable');
      return {
        notes: result.results.slice(0, limit).map((page) => metadata(page, scope)).filter(Boolean),
        moreMatches: result.has_more === true,
      };
    },
    async read({ noteId: id }, signal) {
      const validatedId = noteId.parse(id);
      const note = metadata(await request('pages/' + validatedId, signal), scope);
      if (!note) return null;

      const result = await request('blocks/' + note.id + '/children?page_size=25', signal);
      if (!Array.isArray(result?.results)) throw new Error('Note blocks are unavailable');
      const blocks = result.results.slice(0, 25);
      const text = blocks.map(blockText).filter(Boolean).join('\n');
      return {
        ...note,
        excerpt: text.slice(0, maxExcerpt),
        limited: result.has_more === true || result.results.length > 25 || text.length > maxExcerpt
          || blocks.some((block) => block.has_children),
      };
    },
  };
}
