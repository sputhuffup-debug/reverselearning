# Note Atlas

The course's note-keeping app. Each program you analyze gets a page of notes that follows the method in [Chapter 2](../docs/chapters/02-approaching-an-unknown-program.md): target, triage, functions, hypotheses, answer and open questions. Later chapters add more parts (branches, listings, patch plans) and tools (number, byte-order, XOR, flags and jump calculators). The notes look like the course's chapters, and export to Markdown in the layout of the [analysis notes template](../docs/templates/analysis-notes.md).

It runs on the lab VM with nothing to install: a small Windows PowerShell server on `localhost` serves the app to your browser and saves each program as a JSON file.

## Start it

From the kit:

```bat
RE-Portable\Atlas.cmd            :: starts the server in its own window and opens http://localhost:8765/
RE-Portable\Atlas.cmd 9000       :: another port
RE-Portable\Atlas.cmd /check     :: checks the app, the notes folder and the port; starts nothing
```

To stop it, close its window, press Ctrl+C in it, or use **Settings → Stop the server**. Its messages go to `RE-Portable\logs\Atlas.log`.

From the repo, without a kit (the notes then go in the repo's `notes\` folder, which Git ignores):

```powershell
powershell -ExecutionPolicy Bypass -File .\atlas\Start-Atlas.ps1 [-Notes D:\notes] [-Port 8765] [-NoBrowser] [-Check]
```

## What it does

| Part | Chapter | What it holds |
| --- | --- | --- |
| Target | 2 | File, size, SHA-256, date, analyst, goal, and the PE facts: kind, machine, subsystem, image base, entry point |
| Triage | 2 | Kind, sections, packed or not and why, the imports and strings that matter, the first run |
| Sections, Imports, Strings | 2 | Tables. **Read the file** fills sections (with permissions and entropy) and imports from the `.exe`; **Pick strings** lists every ASCII and UTF-16 string so you keep the ones that matter |
| Runs | 2 | Input, output, exit code |
| Functions | 2 | Offset, name, purpose, confidence (known or guess), how you know |
| Addresses | 2 | Interesting places in memory: data, strings, buffers, pointers, code |
| Branches | 4 | Conditional jumps; choosing the jump fills in its condition |
| Listings | 5 | Assembly beside the C it comes back to, with Markdown notes |
| Patch plans | 5 | Bytes now and new bytes; a row turns red when the lengths differ |
| Hypotheses | 2 | Each guess with its evidence, the test, what the test showed, the result and your revised conclusion (Chapter 9's decoy exercise uses all five) |
| Answer, Open questions | 2 | As in the template |
| Journal | 1 | Dated Markdown notes |

Other pages:

- **Address map:** every offset in a program's notes, lowest first, in its section.
- **Report:** the notes as one Markdown page; **Export .md** saves it.
- **Search:** every program at once. An address matches with or without the image base.
- **Tools:** the course's calculators, each tagged with its chapter.
- **Glossary:** the course glossary (`docs/glossary.md`, copied into the kit by the build), filtered as you type.
- **Settings:** your name, the theme, and the chapter you have reached (later parts and tools are hidden until then).

Offsets are stored as offsets from the image base (`0x14d4`), as Chapter 2 asks. Typing a full address such as `0x1400014d4` converts it, and the address with the image base is shown under each offset.

Text fields marked with a dashed border take Markdown (`**bold**`, `` `code` ``, lists, tables); click to edit, click away to see it rendered.

## Where the notes are

```
notes\
  programs\<id>.json       one file per program (UTF-8 JSON)
  programs\<id>.json.bak   the copy before the last save
  deleted\<id>-<time>.json programs you deleted
```

Nothing in `notes\` is ever removed, by the app or by the kit's build script. Copy the folder to back it up; **Export all notes** saves every program in one JSON file, and **Import notes** reads one back.

## Safety

- The server listens on `localhost` only.
- Writes need the header `X-Atlas: 1`, which a web page from another site can't send, and a `localhost` Host header (this blocks DNS rebinding).
- Pages carry a Content-Security-Policy that allows only the app's own files. Markdown is escaped before it is rendered, so notes can't run scripts.
- A save must carry the next revision number of the stored file; a stale tab gets "changed elsewhere" instead of overwriting newer notes.

## For course authors: growing the Atlas with the chapters

The Atlas supports Chapters 1 to `COURSE_CHAPTERS` (in `app\app.js`). When a chapter adds something a student would record or calculate:

1. **A new part of the notes:** add it to `SECTIONS` in `app\app.js` with its `chapter`, give it a default in `migrate()` so older notes files pick it up, render it in `sectionBody()` (or let a `table: true` part use its `cols`), and add it to `toMarkdown()` and, if it has offsets, `addressMap()`.
2. **A new tool:** add it to `Tools.list` in `app\tools.js` with its `chapter`.
3. **Raise `COURSE_CHAPTERS`** to the last chapter the Atlas covers, and update the table above and the chapter that introduces the feature.
4. If a change breaks the JSON format rather than adding to it, raise `SCHEMA` in `app\app.js` and `$SchemaVersion` in `Start-Atlas.ps1`, and convert old files in `migrate()`. Never drop a field a student may have filled in.
5. Run `tests\Test-Atlas.ps1`. CI runs it on Windows PowerShell 5.1, from the repo and from the built kit.

The build script copies `atlas\` into the kit and refreshes changed files on every run, so a kit picks up a new Atlas when it is rebuilt.
