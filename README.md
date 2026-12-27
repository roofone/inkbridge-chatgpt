# InkBridge for ChatGPT

![JavaScript and Node.js](https://img.shields.io/badge/JavaScript-Node.js-blue)
![ChatGPT MCP](https://img.shields.io/badge/ChatGPT-MCP-412991)
![Notion](https://img.shields.io/badge/Notes-Notion-111111)

Two-way sync between a [Ratta Supernote](https://supernote.com) e-ink tablet and Notion.
Handwritten pages become searchable Notion pages, Notion pages go to the tablet, and what you
write on them comes back as edits. It can also rewrite a messy page neatly, in a font made from
your own handwriting, as real pen strokes you can still lasso and erase.

InkBridge is a self-hosted service, built for one person's setup and shared as is. It is not
affiliated with Ratta or Notion.

## InkBridge in ChatGPT

This repo is a read-only companion to the [original InkBridge](https://github.com/roofone/inkbridge).
Find already-synced notes by title and read a selected text excerpt in ChatGPT. The original service
still handles tablet sync, handwriting transcription, and pen edits.

The [setup guide](docs/SETUP.md) starts with a synthetic notebook collection that needs no keys or
tablet. Live access is optional and uses one Notion data source through a private stdio connection.
A live excerpt is shared with the ChatGPT conversation that requested it. Notebook images, signed
attachment URLs and write operations stay within the original InkBridge workflow.

## What the original InkBridge does

**Supernote → Notion**

- Watches your Supernote folder in Google Drive and publishes new or changed pages, each with a
  transcript and an image of the original page.
- Uses the tablet's own recognized text when there is some, and Claude for the rest.
- Turns hand-drawn checkboxes into rows in a Tasks database (and Todoist tasks, if you like).
- Sorts meeting notes by the symbol you put in the margin: □ action, \* decision, ? open
  question, → follow-up.
- Leaves a page alone if you edited it in Notion, and logs the conflict.

**Notion → Supernote**

- Sends the pages you choose to the tablet as PDFs sized for its screen, or adds them to the end
  of a matching notebook.
- Reads your pen marks on those pages and makes the edits in Notion. Edits it is unsure of are
  marked `[?]`, and every applied edit can be undone.

**Clean-up (off by default)**

- Draw a circled **c** in the corner of a page to have it rewritten neatly where you wrote it, or a
  circled **r** to have it reorganized under headings. A circled **u** undoes it.

## Does it change my notebooks?

Not by default: notebooks are only read. Two options let InkBridge write to them, and both need
you to grant it full Google Drive access first.

| Option | What it writes | Safeguards |
| --- | --- | --- |
| `clean_up` | Replaces the ink on pages you mark, or adds a clean copy after them (`clean_keep_original`) | Archives the original page in Notion first, waits until the notebook has been left alone, and checks that every other page is unchanged |
| `send_to_notebooks` | Adds pages at the end of a notebook | Never edits existing pages, and pins Drive's previous version so you can go back |

These write an unofficial file format. Keep your own backup, and try them on a test notebook first.

## What the original InkBridge needs

- A Supernote that syncs to Google Drive. InkBridge is tested only on the A5 X2 Manta. Other models
  may sync to Notion, but PDFs are sized for the Manta and only Manta notebooks accept added pages.
- A Notion workspace and an internal integration token.
- A Google Cloud project, for a service account and, to send pages, an OAuth client.
- An [Anthropic API key](https://console.anthropic.com/settings/keys) for handwriting
  transcription, pen edits and clean-up. You pay per use.
- Something that is always on: Home Assistant, or any machine with Docker.

Setup has many steps, most of them in Google Cloud.

**Privacy:** page images go to Anthropic for transcription, and transcripts and page images are
stored in your Notion. To keep images away from Anthropic, set the transcriber to `native` (the
tablet's recognized text only) or `off`, turn off `annotations`, and leave clean-up off. See
[InkBridge security notes](https://github.com/roofone/inkbridge/blob/main/docs/SECURITY.md).

## Install the original InkBridge

Follow [InkBridge deployment guide](https://github.com/roofone/inkbridge/blob/main/docs/DEPLOYMENT.md). It covers both routes:

- **Home Assistant:** add `https://github.com/roofone/inkbridge` as an app (add-on) repository and
  install InkBridge from the store.
- **Docker:** clone the repository and run it with `docker compose`.

## Try the original InkBridge without a tablet

You need Python 3.13. This makes a synthetic notebook, then reads and renders it, with no accounts
or keys:

```bash
python3.13 -m venv .venv && . .venv/bin/activate
pip install -e ".[dev,server]"

inkbridge sample --out samples/sample.note
inkbridge inspect samples/sample.note        # page IDs, headings, keywords
inkbridge render samples/sample.note --out out/
```

To publish to Notion from your machine, copy `.env.example` to `.env` and fill it in, then:

```bash
inkbridge notion-setup       # adds InkBridge's columns to your database
inkbridge sync --limit 1     # publishes one page; run it again and it skips that page
inkbridge watch --port 8080  # keeps running; /status shows progress
```

## Known limits

- Transcription makes mistakes, more so with messy writing. A "Writing preferences" page in Notion
  lets you describe your handwriting and the names you use.
- Sync is not instant. InkBridge checks Drive every 30 minutes by default, and the tablet has to
  upload first.
- Clean-up skips landscape pages, pages with text boxes or extra layers, and text it can't read.

## How it was built

InkBridge was designed by its owner and built with [Claude Code](https://claude.com/claude-code).
The original uses the [Supernote library](https://github.com/allenporter/supernote) to work with
`.note` files. Codex built this companion on the MCP SDK. InkBridge’s Python backend remains in
the original repo.

## License

[Apache License 2.0](LICENSE) · [Notice and attribution](NOTICE)
