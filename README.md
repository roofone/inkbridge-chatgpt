# InkBridge Notes

![JavaScript and Node.js](https://img.shields.io/badge/JavaScript-Node.js-blue)
![ChatGPT MCP](https://img.shields.io/badge/ChatGPT-MCP-412991)
![Notion](https://img.shields.io/badge/Notes-Notion-111111)

**Write on paper-like e-ink. Find it, act on it and edit it in Notion.**

InkBridge is a two-way sync between a [Ratta Supernote](https://supernote.com) e-ink tablet and
Notion. An AI model reads the handwriting. Ordinary code decides what may be written, checks it, and
keeps a way back. In ChatGPT, you can find a synced note by title and read an excerpt.

Handwritten notes are easy to make and hard to use: they can't be searched, their to-dos go
nowhere, and a printed page you mark up has to be typed in again. InkBridge closes that loop, and
you keep the pen.

![A printed Notion page with red pen marks: a date replaced, a bullet struck out, a box ticked, a number changed and a margin note](docs/images/pen-edits.png)

*Mark up a Notion page on the tablet and InkBridge turns each mark into an edit of the right block.
This is the image the model is given: new ink in red, on a made-up page.*

InkBridge is self-hosted. The sync service connects the tablet and Notion, and the MCP tools in
this repo bring synced notes into ChatGPT.

[What InkBridge does](#what-inkbridge-does) · [How it uses AI](#how-it-uses-ai) ·
[How it works](#how-it-works) · [What changes on the tablet](#what-changes-on-the-tablet) ·
[Run it](#run-it)

## What InkBridge does

**Handwriting becomes something you can use**

- New and changed pages are published to Notion, each with a transcript and the original scan.
- Hand-drawn checkboxes become rows in a Tasks database, and Todoist tasks if you like, with
  completion synced both ways.
- Meeting notes are sorted by the symbol in the margin: □ action, \* decision, ? open question,
  → follow-up.
- Appointments you write ("Dentist Jan 5, 2pm") can go on your Google calendar.

**Notion comes to the tablet, and your pen edits go back**

- Pages you choose arrive as PDFs sized for the screen, or at the end of the matching notebook.
- Cross out, correct, tick or add a line by hand and the Notion page changes. Every applied edit is
  logged and can be undone.
- A weekly review gathers what is still open across your notebooks. Tick or strike a line and the
  original closes too.

**Pages tidy themselves up when you ask**

- Draw a circled **c** in the corner to have the page rewritten neatly where you wrote it, a circled
  **r** to have it reorganized under headings, or a circled **u** to go back.
- A circled **?** asks the model for up to three short notes: another page that answers a line, two pages
  that disagree, or a looked-up fact with its source.
- An experimental tablet plugin puts the four marks on toolbar buttons.

![Left: notes in a handwriting font on ruled paper. Right: a close-up with each pen stroke in its own color and its points in white](docs/images/pen-strokes.png)

*Clean pages are editable pen strokes, so you can still lasso, move and erase them. Each color on
the right is one stroke. The example uses an open handwriting font. InkBridge can also build a
font from your own handwriting.*

## How it uses AI

AI does the jobs that need judgment. Each has a narrow task, a way to say "not sure", and checks
in code before anything is written.

| The model's job | What keeps it honest |
| --- | --- |
| Transcribe a page | Unsure words are marked `[?]` and unreadable ones `[illegible]`. A page with unreadable words isn't rewritten by clean-up |
| Turn pen marks into edits | Answers follow a JSON schema and name a printed block. Unsure edits show `[?]`; an unsure delete only strikes the text through; a block you changed meanwhile is never overwritten |
| Sort ink into text, drawings and marks | Ink that the model doesn't account for stays exactly as drawn |
| Reorganize a page | Code looks for points that went missing and asks once more, naming them |
| Write notes on a page | The quoted line must be on the page, and each note must cite a page the model was shown or a web source. Anything else is dropped |
| Find appointments | Events already added are recognized, so each goes on the calendar once. Nothing is ever deleted |

Four choices run through all of it:

- **Review by exception.** Nobody works through an approval queue for long. Edits go on the page,
  doubtful ones carry a `[?]` where you will read them, and undo is always there.
- **Private notes stay out of web searches.** The call that reads your notebook has no tools. It can
  only hand over a question, which it is told to word without private names, and a second call
  searches with nothing but that question.
- **Prompts are tested on real pages.** A development-only replay runs the current prompts on an
  archived page in memory and shows the result, without touching the notebook or its record.
- **Pay only for change.** Pages are hashed, so an unchanged page costs no model call.

The sync service uses Anthropic's Claude models for handwriting and pen edits. Each AI task has its
own interface so another vision model could be added.

## How it works

```mermaid
flowchart LR
    T["Supernote tablet"] <--> D["Google Drive"]
    D -->|"changed notebooks and pen marks"| E["InkBridge<br/>checks, conflicts, undo"]
    E -->|"PDFs, filed and clean pages"| D
    E <-->|"images and text in,<br/>proposals out"| C["AI model"]
    E <-->|"pages, tasks, edits"| N["Notion"]
    N -->|"selected note text"| M["InkBridge MCP tools"]
    M --> Q["ChatGPT"]
    E <--> S[("SQLite<br/>sync state")]
    E <-.->|optional| O["Todoist, Google Calendar"]
```

One Python service polls Drive, works out what changed page by page, and keeps its state in SQLite. It
ships as a Home Assistant app or a Docker container. The parts that took the most care:

- **Writing an undocumented file format.** The tablet redraws a page from its stroke records, so clean
  pages are written as strokes. The result is parsed back, and every other page must be unchanged
  before it is uploaded.
- **Syncing without losing work.** Pages keep their identity when they are moved or renamed, and an edit
  on both sides is flagged instead of overwritten.

## What changes on the tablet

InkBridge reads notebooks by default. Two optional features can write to notebooks after you grant
full Google Drive access.

| Option | What it writes | Safeguards |
| --- | --- | --- |
| `clean_up` | Replaces the ink on pages you mark, or adds a clean copy after them (`clean_keep_original`). Adds short AI notes to pages with a circled ? | Waits until the notebook has been left alone, keeps the original first (in Notion, or for notes as a pinned Drive version), and checks that your other ink is unchanged |
| `send_to_notebooks` | Adds pages at the end of a notebook, and the weekly review as a new one | Never edits existing pages, and pins Drive's previous version so you can go back |

These write an unofficial file format. Keep your own backup, and try them on a test notebook first.

## Data and limits

The sync service is tested on the Supernote A5 X2 Manta and polls Drive every 30 minutes by default.
Transcription may misread handwriting, and clean-up skips landscape pages, text boxes, extra
layers and unreadable text.

With AI transcription enabled, page images go to Anthropic and transcripts and scans are stored in
Notion. To keep images out of Anthropic transcription, select `native` or `off` and disable
annotations and clean-up. Features such as AI notes, appointments and notebook selection may also
process page text.

## Run it

The [setup guide](docs/SETUP.md) starts with a synthetic notebook collection. Run `npm ci` and
`npm start` to try note search and excerpts without a tablet, Notion account or key. Run
`npm test` to check the MCP tools with synthetic notes and mocked responses.

For live search, connect a dedicated Notion integration with read access to one InkBridge data source.
Choose a result to send a bounded text excerpt to ChatGPT. The [MCP server](server.mjs) offers search
and excerpt tools, and the [Notion adapter](notes.mjs) checks the page’s data source before reading it.

The tablet workflow also requires the InkBridge sync service, which runs on Home Assistant or Docker
with access to Supernote files in Drive. I designed and tested that workflow on a real tablet with AI
assistance. The service uses the [Supernote library](https://github.com/allenporter/supernote) to read
and write `.note` files.

## License

[Apache License 2.0](LICENSE) · [Notice and attribution](NOTICE)
