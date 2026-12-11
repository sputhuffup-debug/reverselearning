# Note Atlas

The course's investigation companion. Each program you analyze gets a workspace that follows the method in [Chapter 2](../docs/chapters/02-approaching-an-unknown-program.md): target, triage, functions, hypotheses, answer and open questions. It helps you **organize, connect, test and explain** what you find in Ghidra and x64dbg; it never tries to replace them. Evidence records keep what you saw apart from what you think it means, links connect strings, functions, branches, hypotheses and evidence, and an optional guided mode tells a beginner what to do next. The notes look like the course's chapters, and export to Markdown in the layout of the [analysis notes template](../docs/templates/analysis-notes.md).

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
| Triage | 2 | Kind, what Detect It Easy identifies, sections, packed or not and why, the imports, capabilities (capa) and strings (including FLOSS's decoded ones) that matter, the first run, and what it touches (Process Monitor) |
| Sections, Imports, Strings | 2 | Tables. **Read the file** fills sections (with permissions and entropy) and imports from the `.exe`; **Pick strings** lists every ASCII and UTF-16 string, with its RVA, so you keep the ones that matter |
| Runs | 2 | Input, output, exit code |
| Functions | 2 | RVA, where it ends, name, purpose, **confidence** (hypothesis, supported or verified), how you know. **Revise** (↻) records a new conclusion and keeps the old one, with the reason, in the function's history |
| Addresses | 2 | Interesting places in memory: data, strings, buffers, pointers, code |
| Evidence | 2 | One observation each: title, type (static in Ghidra, dynamic in x64dbg, runtime behavior, file inspection), RVA, **observation** (what you saw), **interpretation** (what it may mean), when, and an optional screenshot or text file. Link it to what it supports or contradicts |
| Branches | 4 | Conditional jumps; choosing the jump fills in its condition |
| Control-flow diagrams | 4 | Boxes and arrows you draw by hand to explain a decision; the layout is automatic, and a box with an RVA jumps to that record |
| Listings | 5 | Assembly beside the C it comes back to, with Markdown notes |
| Patch plans | 5 | Bytes now and new bytes; a row turns red when the lengths differ. From Chapter 6 the file offset is worked out from the sections |
| Hypotheses | 2 | Each guess with its evidence, the test, what the test showed, the result (open, testing, confirmed, refuted) and your revised conclusion, plus the count of linked supporting and contradicting evidence |
| Protections | 9 | Debugger checks, encoded data, trial checks and decoys: how each works, how you found it, how you got past it |
| Stack frames | 10 | Per function: frame size, each argument (type, name, register or stack slot; filled in for you), locals, return value |
| Functions: Code | 12 | Own code, library or runtime |
| Switch tables | 15 | Jump and table RVAs, range check, default, and each case's target and meaning |
| Runs: Arguments | 18 | The command line of each run |
| Structs | 19, 20 | Fields (offset, size, type, name, how you know), gaps and overlaps flagged, Copy as C for Ghidra; the type archive it lives in (Chapter 20) |
| Enums and flags | 21 | Named values or bits, decode a value against them, Copy as C |
| Scripts | 23 | A log of Ghidra scripts run on the program: what each does, its arguments and its output |
| C++ classes | 24 | Each class from RTTI and vtables: name, base class, object size, vtable and typeinfo |
| Virtual functions | 24 | One row per vtable slot: class, slot number, function and name |
| Data directories | 25 | The optional header's directories that are present, filled in by Read the file |
| Resources | 25 | Each resource's type, ID, RVA and size, filled in by Read the file; STRING rows name their string IDs |
| Before main | 25 | TLS callbacks and the entry point (from Read the file), constructors and anything else that runs first |
| Exports | 26 | A DLL's exports (ordinal, name, RVA, forwarder) from Read the file, with what each does |
| Resolved at runtime | 26 | Functions found with GetProcAddress, by ordinal, by hash or by a name built at runtime |
| Calling conventions (32-bit) | 27 | Each 32-bit function's convention, arguments, cleanup (`ret N` or the caller) and decorated name |
| Answer, Open questions | 2 | As in the template |
| Journal | 1 | Dated entries: the **investigation template** (investigation, expectation, observation, interpretation, next step) or a free Markdown note |

### Links between records

Every record (function, string, address, branch, hypothesis, evidence, listing, patch, question, journal entry, diagram) can link to any other with the ⛓ button: *related to*, *supports*, *contradicts*, or *references* (an XREF, such as a string to the function that uses it). Links work in both directions: a string shows the functions that reference it, and a function shows its strings. The Atlas also works some out from RVAs: a record whose RVA lies inside a function (its RVA up to **Ends at**) belongs to that function, and records at the same RVA are related.

The **Connections** tab shows the investigation as a network: each function with its strings, addresses, branches, hypotheses and evidence; each hypothesis with the evidence for and against it; and the records that aren't linked to anything yet.

### Importing from Ghidra (Chapter 7)

`atlas\ghidra\ExportToAtlas.java` is a Ghidra script that writes what Ghidra found to a JSON file: the image base and SHA-256, every function (RVA, end, name, thunk or not, the functions it calls) and every defined string (RVA, text, encoding, and the functions that reference it). Add the kit's `atlas\ghidra` folder in the Script Manager's Script Directories and run it, or headless:

```bat
ghidra\support\analyzeHeadless.bat C:\tmp\proj p -import bin\ch07\ex1.exe -scriptPath atlas\ghidra -postScript ExportToAtlas.java C:\tmp\ex1.atlas.json
```

**Import from Ghidra…** (under Functions or Strings) reads the file. You tick the strings that matter; the functions that reference them are imported and linked to them (*references*), optionally with every other function and the *calls* links between functions. It warns when the SHA-256 differs from your Target's, and never changes what you wrote: an existing function keeps your name, purpose and confidence, and only empty fields are filled. A journal entry records the import. The file's format is `{ "format": "ghidra-atlas-import", "version": 1, "program", "imageBase", "sha256", "functions": [{ "rva", "end", "name", "thunk", "calls" }], "strings": [{ "rva", "text", "encoding", "refs" }] }`. CI runs the script headless on Chapter 7's `ex1` and checks the result.

### Sessions

A **snapshot** keeps a program's notes as they were at one moment, in `notes\snapshots\<program>\`. The Atlas takes one when you open a program after a break of four hours or more (the notes before this session), and **Take a snapshot now** takes one with a label. The **Sessions** tab compares two snapshots, or a snapshot with now: records added and removed, and each changed field (confidence raised, a purpose rewritten, a hypothesis refuted, links added).

### Addresses: RVA, VA and file offset

- **RVA** (relative virtual address): an offset from the image base, such as `0x14d4`. The notes store RVAs, because they don't change between runs or tools.
- **VA** (virtual address): image base + RVA, such as `0x1400014d4` in Ghidra. x64dbg shows a different VA each run (ASLR), but the same RVA.
- **File offset**: where the bytes are in the `.exe` on disk. It is not the RVA; it comes from the section table. From Chapter 6 the Atlas shows it under each RVA, in the Address map and for patch plans.

From Chapter 8, a program's Target also takes the **x64dbg base (this run)**: every RVA then shows its x64dbg address, the Address map gains an x64dbg column, and an x64dbg address pasted into an RVA field converts too. The **Ghidra and x64dbg addresses** tool converts between the three.

Type an RVA, or paste a VA and the Atlas converts it. The **RVA, VA and file offset** tool (Chapter 6) converts any of the three and explains the steps. The **?** buttons next to field names open the glossary entry for the term.

### Other pages

- **Manual:** the course itself, as a book: every chapter with a table of contents, previous and next buttons, folded hints that open on a click, pictures, and search across all the chapters and references. Links between chapters, to the glossary and to lab files stay in the Manual (a lab source file opens read-only; pages from `lab/solutions` carry a spoiler warning). On a chapter past the one you have reached, a button moves **Chapter reached** up. Each chapter has a few **quick checks**: short questions you answer with a click (or by typing a number, where 0x1C, 1Ch and 28 all count), with an explanation after you check. The page keeps your score, the table of contents shows it per chapter, and **Reset** clears it; results stay in this browser only, not in `notes\`. The chapter links in the guide and the notes open here too. It reads the repo's `docs\` and `lab\` when it can find them (run from the repo, or the repo named in the kit's `data\lab-path.txt`), so it shows the course as it is now; otherwise it reads the copy the build makes in `atlas\course\`.
- **Guide:** optional guided analysis in seven steps (identify the executable; inspect format, sections, imports and strings; run it; find interesting functions; form hypotheses; gather evidence and test them; document conclusions). Each step explains the task, links its chapter, has a checklist, buttons to the parts where the findings go, and its own notes. Turn it on when you create a program, or later; leave it at any time.
- **Connections:** see above, plus the **investigation graph**: strings, functions, branches, hypotheses and evidence in columns, joined by their links (green supports, red contradicts, blue references or calls, dashed worked out from RVAs). Click a box to go to it.
- **Sessions:** snapshots and what changed between them.
- **Address map:** every RVA in a program's notes, lowest first, with its VA, file offset (Chapter 6) and section.
- **Report:** the notes as one Markdown page, including evidence, links, earlier conclusions, diagrams and journal entries; **Export .md** saves it.
- **Review:** spaced practice over the quick checks. A question you answer in the Manual (the chapter warm-ups included) comes back here the next day, then after 3, 7, 16 and 35 days while you keep getting it right; a miss brings it back the next day, and once more at the end of the session. A session takes up to 20 due questions in a mixed order across chapters, and tells you which chapter each came from after you answer. The sidebar shows how many are due. When nothing is due, **Practise anyway** runs 10 questions without changing the schedule. Like the scores, the schedule is kept in this browser only (`review.js`). See `docs/how-to-study.md` for why.
- **Search:** every program at once. An address matches as an RVA or a VA.
- **Tools:** the course's calculators, each tagged with its chapter: numbers, byte order, text, XOR (3), sub-registers, flags and jumps, RFLAGS (4), RIP-relative targets, jump patches, zero and sign extension (5), RVA, VA and file offset (6), Ghidra and x64dbg addresses (8), where an argument lives (10), magic-number division (11), floating-point bits (13), jump tables (15), table index and address (17), struct layout (19), field address (20), flags and enums (21), C++ names and virtual calls (24), relocations and string tables (25), export name hashes (26) and 32-bit arguments (27). Each one explains its result ("Why"), and the practice cards ask you to predict first (a conversion, a byte order, an XOR, a register write, whether a jump is taken), check your answer, explain it, and send the values to the calculator.
- **Glossary:** the course glossary (`docs/glossary.md`, copied into the kit by the build), filtered as you type.
- **Settings:** your name, the theme, and the chapter you have reached (later parts and tools are hidden until then).

Text fields marked with a dashed border take Markdown (`**bold**`, `` `code` ``, lists, tables); click to edit, click away to see it rendered.

## Where the notes are

```
notes\
  programs\<id>.json       one file per program (UTF-8 JSON)
  programs\<id>.json.bak   the copy before the last save
  deleted\<id>-<time>.json programs you deleted
  attachments\<id>\<name>  screenshots and text files attached to evidence
  snapshots\<id>\<time>.json  session snapshots
```

Nothing in `notes\` is ever removed, by the app or by the kit's build script, and an attachment is never overwritten. Copy the folder to back it up; **Export all notes** saves every program and its attachments in one JSON file, and **Import notes** reads one back.

## The notes format and the export format

Each program file is JSON with a `schema` number (now **2**). Schema 2 added a `uid` and a `links` list (`[{ "to": uid, "rel": "related|supports|contradicts|xref" }]`) to every record, `evidence` and `flows` lists, the `guide` state, function `confidence` of `hypothesis|supported|verified` (was `guess|known`) with a `history` of earlier conclusions, and investigation fields on journal entries. When the Atlas opens an older file it fills these in without dropping anything, records the upgrade in `schemaHistory`, and saves it once.

An export is versioned on its own:

```json
{
  "format": "note-atlas-export",
  "version": 2,
  "schema": 2,
  "exported": "2026-12-01T12:00:00Z",
  "atlas": "2.0.0",
  "programs": [ { "id": "ch02-sample", "schema": 2, "...": "the program's notes" } ],
  "attachments": [ { "program": "ch02-sample", "name": "e1-shot.png", "type": "image/png", "base64": "..." } ]
}
```

`version` is the export format, `schema` the notes format of the Atlas that wrote it; each program also keeps its own `schema`. Import accepts this format, and also the older bare list of programs. A newer export than the Atlas understands is refused with a message to update the kit, instead of being half-read.

## Safety

- The server listens on `localhost` only.
- Writes need the header `X-Atlas: 1`, which a web page from another site can't send, and a `localhost` Host header (this blocks DNS rebinding).
- Pages carry a Content-Security-Policy that allows only the app's own files. Markdown is escaped before it is rendered, so notes can't run scripts.
- A save must carry the next revision number of the stored file; a stale tab gets "changed elsewhere" instead of overwriting newer notes.
- Quick checks are written in the chapter Markdown as `<details><summary>Quiz: question</summary>` blocks (GitHub shows them folded, with the answer marked), and `markdown.js` turns them into cards when the Manual renders with `quiz: true`. Inside: option lines `- [ ] wrong` and `- [x] right` (more than one `[x]` makes it "choose all that apply"), or one or more `Answer: value` lines for a typed answer; anything else is the explanation. `tests/Test-Atlas.ps1` checks every block has an answer.
- The Manual reads the course through `GET /api/course/...`, which is read-only and serves only `docs/` and `lab/` files of the course's types (Markdown, C, Java, Python, pictures and the like) by plain names; anything else, or a path with `..`, is refused.
- Attachments must be `.png`, `.jpg`, `.gif`, `.webp`, `.txt` or `.log` files of up to 10 MB with a plain name, and are stored only under `notes\attachments\<program>\`.

## For course authors: growing the Atlas with the chapters

The Atlas supports Chapters 1 to `COURSE_CHAPTERS` (in `app\app.js`). When a chapter adds something a student would record or calculate:

1. **A new part of the notes:** add it to `SECTIONS` in `app\app.js` with its `chapter`, give it a default in `migrate()` (or `migrateModel()` in `app\model.js`) so older notes files pick it up, list it in `RECORD_LISTS` (`model.js`) if its rows should be linkable, render it in `sectionBody()` (or let a `table: true` part use its `cols`), and add it to `toMarkdown()` and, if it has offsets, `addressMap()`.
2. **A new tool:** add it to `Tools.list` in `app\tools.js` with its `chapter`. Give its output an `explain([...])` block, and if a prediction exercise fits, a generator in `app\quiz.js`.
3. **Raise `COURSE_CHAPTERS`** to the last chapter the Atlas covers, and update the table above and the chapter that introduces the feature.
4. If a change breaks the JSON format rather than adding to it, raise `SCHEMA` in `app\model.js` and `$SchemaVersion` in `Start-Atlas.ps1`, and convert old files in `migrate()`. Never drop a field a student may have filled in.
5. Run `tests\Test-Atlas.ps1`. CI runs it on Windows PowerShell 5.1, from the repo and from the built kit.

The build script copies `atlas\` into the kit and refreshes changed files on every run, so a kit picks up a new Atlas when it is rebuilt. It also copies `docs\` and the lab sources into `atlas\course\` for the Manual. The Manual's table of contents comes from `docs/chapters/README.md`, so a new chapter shows up there once the index lists it.

## Design principles

- **Complement Ghidra and x64dbg, don't replace them.** No disassembler, decompiler or debugger here: the Atlas organizes findings, connects them, records evidence, tracks hypotheses and confidence, explains conclusions, guides the learner and preserves the analysis.
- **Lightweight and local.** A PowerShell server, a browser app with no dependencies, JSON files, Markdown exports. No database or cloud service until a concrete need appears.
- **Teach, don't just answer.** Calculators explain their results and ask for a prediction first; the guide explains why each step matters.

Phases 1 to 3 of the Atlas proposal are in: evidence, confidence, links, address kinds, explaining calculators, the journal template, guided analysis, diagrams, attachments, versioned exports, the Ghidra import, sessions and the investigation graph. What comes next grows with the course chapters; see the [roadmap](../docs/roadmap.md).
