# Development roadmap

The course is a sequence of chapters in eight parts. Each chapter teaches one topic end to end: the background it needs, then hands-on exercises on practice programs built from source in `lab/`, so the answers are known and checked by CI. By the end, a student can take an unfamiliar Windows x64 program, work out what it does and how, defeat common protections, and write it up. They also know Ghidra and x64dbg well beyond the basics, and can write Ghidra scripts in Java that they understand line by line.

Status: Chapters 1 to 27 (Parts 1 to 6 and most of Part 7) are written; see the [chapter list](chapters/README.md). Chapters 28 to 35 are planned below.

## Where the course ends up

By the end of the course a student can:

1. Navigate any PE file: headers, sections, imports, exports, relocations, TLS, resources.
2. Read optimized compiler output (`-O2`) and recognize the C constructs behind it: loops, switch tables, structs, arrays, inlined calls.
3. Recover data structures and C++ classes (vtables, RTTI) and model them as types in Ghidra.
4. Follow how a program uses DLLs and the Windows API, including imports resolved at runtime, in 64-bit and 32-bit code.
5. Recognize common algorithms from their code and constants: CRC, XOR schemes, RC4, AES, hashes.
6. Reverse an undocumented file format or protocol and write a working parser for it.
7. Detect and defeat anti-debugging, string encryption, control-flow obfuscation and a basic packer.
8. Write Ghidra scripts in Java, and x64dbg scripts, that automate steps they already know how to do by hand.
9. Use Ghidra fully: analyzer options, the Data Type Manager and type archives, the Structure Editor, function signatures and calling conventions, equates, Function ID, Version Tracking, patching and export, the Script Manager and the scripting API, and headless analysis.
10. Use x64dbg fully: every breakpoint kind (software, hardware, memory, conditional, logging), tracing, the memory map, modules and symbols, threads, the call stack and exception handling, patching, its scripting language, and the Scylla and ScyllaHide plugins.
11. Analyze an unseen binary end to end and produce a clear technical write-up.

## How a chapter is built

- **Written for beginners.** The learner knows basic programming but not C, assembly or RE tools. [Chapter 0](chapters/00-a-c-refresher.md) refreshes the C a decompiler shows, and Chapter 1 ends with a first guided win in Ghidra.
- **Why am I learning this?** Each chapter opens by tying its topic to a reverse-engineering task, and lists its new terms, linked to the [glossary](glossary.md).
- **Four stages for each new concept:** Understand (a short explanation with a picture), Observe (a fully worked example), Practice (a similar exercise; predict first, then check), Apply (a new problem without step-by-step help). Compiler output is shown as representative, never as the only right answer.
- **Background first, then practice.** A chapter explains what it needs (the material that used to be separate primers) right before the exercises that use it. No separate reading list.
- **Time estimate, not a timetable.** Each chapter states roughly how long its reading and exercises take. Students go at their own pace.
- **Exercises** numbered by chapter (7.1, 7.2, ...), with "What you should see" and "If it doesn't match" notes and alternative worked examples (C, pseudo-code and assembly) that don't give away the answers.
- **Two labs** after the exercises: themed mini-scenarios (a vending machine, a door keypad, a game's save data) that apply the chapter to new programs. Lab NA is guided with progressive hints folded away; Lab NB is on your own, with a goal and a "Done when". Walkthroughs are in `lab/solutions/chNN/labs.md`.
- **Check yourself** questions with the answers folded away, **Beyond this chapter** extra credit with hints in `lab/solutions/chNN/extra-credit.md`, and an **Answer key**.
- **Key takeaways** last: a study guide in three parts. *What's important* lists the ideas later chapters depend on, *What's useful* the commands, keys and habits to keep at hand, and *The context* where the chapter fits and which chapters use it. It distils the chapter and gives no answers away.
- **Checkpoints.** The last chapter of each group ends with a blind checkpoint: a program whose source is only in `lab/solutions/chNN/`, solved without it using Chapter 2's method and the notes template.

## Course plan

| Part | Chapter | Practice programs (`lab/chNN/`) | Skills |
| --- | --- | --- | --- |
| **1. Getting started** | 0 A C refresher (done, optional) | `types`, `password`, `control`, `words`, `pointers` | The C a decompiler shows: types, functions, `if`, loops, arrays, strings, pointers, structs; what a compiler does |
| | 1 Setting up the lab (done) | `first` | Safety, VM, the kit, launchers, logs, `make`, a first password found in Ghidra |
| | 2 How to approach an unknown program (done, checkpoint) | `sample` | Triage, hypotheses, naming, notes |
| **2. Foundations** | 3 Numbers, bytes and text (done) | | Hex, sizes, little-endian, two's complement, text, XOR |
| | 4 Registers, flags and jumps (done) | | The x86-64 registers, RIP, RFLAGS, conditional jumps |
| | 5 Reading assembly (done) | | Intel syntax, memory operands, the core instructions |
| | 6 A program in memory (done) | | Sections, the IAT, heap, stack, ASLR |
| | 7 First steps in Ghidra (done) | ex1 password, ex2 serial | Projects, analysis, strings and xrefs, the decompiler, renaming |
| | 8 First steps in x64dbg (done) | (ex1, ex2) | Breakpoints, stepping, registers, the dump, matching addresses |
| | 9 Capstone: solve and patch ex3 (done, checkpoint) | ex3 XOR key + `IsDebuggerPresent` | Static and dynamic together, patching |
| **3. Compiled code** | 10 The stack and the calling convention (done) | ex4 call chain | Frames, shadow space, stack arguments, the call stack |
| | 11 Optimized code (done) | Earlier programs at `-O2` | `-O2` shapes, inlining, tail calls, Version Tracking |
| | 12 Library code and stripped builds (done) | ex2 unstripped | What `-s` removes, MinGW startup code, Function ID |
| | 13 Floating point (done) | ex6 fuel calculator | XMM registers, float arguments, `comisd` |
| | 14 Capstone: the boarding pass (done, checkpoint) | ex5 | Optimized code end to end |
| **4. Control flow and data** | 15 Branches, loops and switches (done) | ex1 vault, ex2 loops | If-else, loop shapes, jump tables |
| | 16 Recursion (done) | ex3 tower | Recursive calls and frames, reading the Listing alone |
| | 17 Global data and strings (done) | ex4 passphrase | `.data`, `.rdata`, `.bss`, string tables |
| | 18 Wide strings and command-line arguments (done, checkpoint) | ex5 badge reader | UTF-16, A/W APIs, `argv`, `wmain` |
| **5. Data structures** | 19 Structs, arrays and pointers (done) | ex1 inventory, ex2 pick list | Struct recovery, padding, linked lists |
| | 20 Structs in x64dbg and type archives (done) | ex3 restock | Watching fields, `.gdt` archives |
| | 21 Bit flags, enums and equates (done, checkpoint) | ex4 staff badge | Masks, enums, Ghidra enums and equates |
| **6. Scripting** | 22 Just enough Java (done) | | The Java Ghidra scripts need |
| | 23 Ghidra scripting (done, checkpoint) | ex1 keeper's log | The Script Manager and the API, guided scripts |
| **7. Programs and Windows** | 24 C++ reversing (done) | ex1 weather station (a class hierarchy with virtual functions, `std::string`, `std::vector`, an exception) | `this`, vtables, RTTI, constructors and destructors, demangling, templates; background: C++ objects in memory |
| | 25 The PE format and the loader (done) | ex1 license (a resource and a TLS callback), a string-table lab and a program that reads its own headers; delay-loaded imports as a concept (MinGW's linker doesn't make them) | PE headers, the IAT, relocations, TLS, what runs before `main`; background: the PE file format |
| | 26 DLLs and the Windows API (done) | ex1 vault and `vault.dll` (load-time linking, `DllMain`, a ROR 13 hashed lookup), a lab with an ordinal-only export and one with names built at runtime | Exports, `LoadLibrary`/`GetProcAddress` patterns, EXE and DLL together |
| | 27 32-bit code (done) | ex1 conventions (cdecl, stdcall, fastcall), Chapter 10's ex4 rebuilt as `ex4x86`, a garage lab (stack arguments) and an arcade lab (64-bit arithmetic); built by `make` with the kit's 32-bit GCC (`M32_`, `CC32DIR`) | PE32, EAX to EDI, cdecl, stdcall and fastcall, `ret N`, x32dbg |
| | 28 The debugger in depth | Programs that need each breakpoint kind; a multithreaded program | Hardware, memory, conditional and logging breakpoints, tracing, threads, attaching, guided x64dbg scripts; background: how debuggers work |
| | 29 Ghidra scripting II (checkpoint) | Chapters 24 to 28 programs | Scripts that create types, rename and comment; `analyzeHeadless` |
| **8. Real-world skills** | 30 Algorithms and crypto | Keygen-mes with CRC32, a custom hash, RC4, AES via CNG | Constant hunting, crypto loops, keygens; background: Python for helpers, crypto building blocks |
| | 31 File formats and protocols | A custom save-file format; a client and server on localhost | Following data to the parser, formats as Ghidra types, a Python parser |
| | 32 Anti-debugging and anti-analysis | Layered checks: PEB flags, `NtQueryInformationProcess`, timing, TLS callbacks, exceptions | Bypassing each check by hand, then with ScyllaHide; SEH |
| | 33 Obfuscation | Encrypted strings, control-flow flattening, opaque predicates | A guided string-decryption script, untangling flattened code |
| | 34 Packing | UPX and a small custom packer | Finding the OEP, dumping and fixing imports with Scylla; background: packers |
| | 35 Final capstone | One unseen program combining Parts 3 to 8, then beginner crackmes from crackmes.one | End-to-end analysis and the write-up |

All practice programs stay benign and written for this course (see CLAUDE.md). Real-world malware is out of scope for this repo; the final chapter points students to dedicated malware-analysis courses as a next step.

## How scripting is taught

Scripts automate what the student already understands; they never replace the analysis. Every scripting exercise follows the same five steps:

1. **By hand first.** The student solves the task manually in Ghidra (or x64dbg) and writes down the result, for example the decoded key or the list of functions that call `strcmp`.
2. **Plan in words.** They write the steps a script would take, in plain language, before writing code.
3. **Build from a skeleton.** `lab/chNN/scripts/` holds a Java skeleton with the class, the imports and numbered `TODO` comments, one per step. The student fills in one `TODO` at a time.
4. **Check each step.** After each `TODO` they run the script and compare its output with the manual result. The chapter says what each step should print.
5. **Explain it.** They add a comment to every line they wrote, saying what it does and why. The finished script goes in their notes.

The chapters introduce one API call at a time, with a link to Ghidra's API documentation, and never print a complete script. Complete solutions are in `lab/solutions/` for checking afterwards. Scripts are Java, run from the Script Manager; Ghidra compiles them with the kit's JDK, so nothing else needs installing. x64dbg scripts (Chapter 28) follow the same five steps.

## Tool mastery

Each chapter teaches the tool features its exercises need, so every feature is learned on a real problem. A feature then goes into the running references, [ghidra-reference.md](ghidra-reference.md) and [x64dbg-reference.md](x64dbg-reference.md) (task, how to do it, shortcut, which chapter covers it).

| Chapter | Ghidra | x64dbg |
| --- | --- | --- |
| 2 | Import options, Memory Map and section permissions, Symbol Tree imports, Defined Strings for triage | String references and breaking on imports for triage |
| 7 | Projects, import, auto-analysis, Listing, Decompiler, Symbol Tree, Defined Strings, references, rename, retype, comments, Function Graph | |
| 8 | Memory Map and image base | CPU view, F2 breakpoints, stepping, registers and flags, dump and stack, string references |
| 9 | Patch Instruction, export | Editing instructions, Patch File |
| 10 | Function signatures and calling conventions | Call stack, run to user code, labels and comments |
| 11 | Analyzer options and re-analysis, Version Tracking (match `-O0` to `-O2`) | |
| 12 | Function ID, unstripped builds | |
| 13 | | The FPU/XMM register view |
| 15 | Switch recovery, bookmarks, the Listing's field options | Conditional breakpoints, the command line and expressions, graph view |
| 17 | Function Call Trees | |
| 18 | Unicode strings | Changing the program's command line, the dump as Unicode |
| 19 | Data Type Manager, Structure Editor, auto-create structure | |
| 20 | Type archives (`.gdt`) | Watch view, following structures in the dump |
| 21 | Enums and equates | Watching a flag bit |
| 23 | Script Manager, the script editor, the `GhidraScript` API, the console | |
| 24 | C++ class recovery, vtables as structures, the RTTI analyzer, demangler options | Following `this` through calls |
| 25 | Program header and PE structures, loading PDBs | Memory map, modules and symbols, TLS callbacks, breaking before `main` |
| 26 | Imports and exports, linked programs (EXE and DLL together), external locations | Breaking on DLL load, symbols for loaded DLLs |
| 27 | 32-bit (x86:LE:32) analysis and calling conventions | x32dbg |
| 28 | | Hardware, memory and logging breakpoints, trace into and trace over, threads, attaching, x64dbg scripts |
| 29 | Scripts that create types, rename and comment; `analyzeHeadless` with a script | |
| 30 | Searching memory, scalars and instruction patterns, equates for crypto constants | Logging breakpoints to record a hash as it is computed |
| 31 | Data types for a file format, applying structures to buffers | Breakpoints on file and socket APIs, memory breakpoints on a buffer |
| 32 | | ScyllaHide, exception handling and SEH, conditional tracing |
| 33 | String-decryption scripts that patch the listing | |
| 34 | Importing a memory dump, overlays and manual memory blocks | Finding the OEP with memory and hardware breakpoints, Scylla dump and import fixing |
| 35 | Ghidra's own debugger (optional), exporting a full project | The whole workflow under time pressure |

## Milestones

A chapter is done when:

- it is in `docs/chapters/NN-slug.md`, follows the chapter template, and is listed in [chapters/README.md](chapters/README.md)
- it teaches the background it needs, or links the earlier chapter that does
- its programs are in `lab/chNN/`, `make chNN` builds them, and CI builds them on Windows and checks each one with its known answers (`lab/solutions/chNN/checks.psd1`)
- its script skeletons (if any) are in `lab/chNN/scripts/`, and CI runs the matching solutions headless
- spoilers (keygens, decoders, solution scripts, extra-credit hints, checkpoint answers) are in `lab/solutions/chNN/`
- every tool feature it teaches is in the Ghidra and x64dbg references
- any new tool it needs is in the kit, installed and tested like the others
- anything it teaches students to record or calculate is in the Note Atlas (a notes part or a tool tagged with the chapter), and `COURSE_CHAPTERS` covers it

| Milestone | Delivers | Status |
| --- | --- | --- |
| Kit and CI | Portable kit (64-bit and 32-bit toolchains), launchers with logs, Windows CI | Done |
| Parts 1 to 6 | Chapters 1 to 23, six checkpoints | Done |
| Note Atlas | The kit's investigation companion (`Atlas.cmd`), covering Chapters 1 to 27. Phase 3 added the Ghidra import (`ExportToAtlas.java`, tested headless in CI), session snapshots and comparison, the investigation graph, x64dbg addresses and the extension calculator. Atlas 2 added evidence records, three-level confidence with revision history, links between records and a Connections view, RVA, VA and file offset, explaining calculators with predict-first practice, the journal template, guided analysis, hand-drawn control-flow diagrams, contextual glossary help, attachments and a versioned export | Done; grows with each chapter |
| Beginner revisions | Chapter 0 (C refresher), a first win in Chapter 1, C-to-assembly bridges and visual memory (Chapters 3 to 6), the decoy exercise (Chapter 9), compiler variation (Chapter 11), tool diagrams, glossary, idioms, troubleshooting, "Why am I learning this?" | Done |
| Beginner testing | Rounds with beginner, intermediate and experienced testers, per [beginner-testing.md](beginner-testing.md) | Not started |
| Real screenshots | Annotated Ghidra and x64dbg screenshots from the lab VM, per [screenshots.md](screenshots.md), to join the layout diagrams | Not started |
| Part 7 | Chapters 24 to 29 (adds `g++` builds, already in w64devkit, resources with `windres`, DLLs and 32-bit builds from `make`) | Started: Chapters 24 to 27 done |
| Toolbox | ImHex, Detect It Easy, PE-bear, FLOSS, capa, Python, Process Monitor, Process Explorer and ScyllaHide in the kit, with launchers and `Workbench.cmd` (Ghidra and the debugger side by side); used from Chapter 1 ([toolbox.md](toolbox.md)) | Done |
| Part 8 | Chapters 30 to 35; the kit adds UPX (Chapter 34) | Planned |

## Kit and repo backlog

Work on the kit that supports the course, in priority order.

| Item | Needed by | Status |
| --- | --- | --- |
| Windows CI: lint, build, compile, smoke-test, re-run, relocation, headless Ghidra | | Done |
| `lab/Makefile` and `Devkit.cmd` opening in the repo's `lab` folder | | Done |
| Launchers log to `logs\` and take `/check`; old launchers are upgraded on a re-run | | Done |
| 32-bit toolchain in the kit (`w64devkit32\`, `Devkit32.cmd`), built and run in CI | Chapter 27 | Done |
| CI runs solution scripts with `analyzeHeadless -postScript` and checks their output | Chapter 23 | Done (`scripts.psd1`) |
| Note Atlas: a local web app for analysis notes (JSON per program in `notes\`), with the course's calculators; tested in CI from the repo and the kit | Chapters 1 to 5 | Done |
| Note Atlas: extend to Chapters 9 to 23 (protections, stack frames, code kinds, switch tables, run arguments, structs with type archives, enums and flags, a script log, and eight more calculators) | Chapters 9 to 23 | Done |
| Note Atlas: grow with Parts 7 and 8 (C++ objects and vtables, PE headers, DLL exports, 32-bit frames, crypto constants, file formats) | Chapters 24 to 35 | Started: C++ classes, virtual functions and the C++ names tool (24); data directories, resources, code before main and the relocations tool (25); exports, functions resolved at runtime and the export name hash tool (26); 32-bit calling conventions and the 32-bit arguments tool (27) |
| Note Atlas Phase 3: Ghidra import script, session snapshots and comparison, investigation graph, x64dbg addresses | Chapters 7 and 8 | Done |
| Version-aware updates: `data\versions.json`, `-Update`, `-Check` | | Not started |
| Check every chapter's Ghidra and x64dbg menus and shortcuts, and its sample outputs, against the versions the kit installs (Ghidra 12.2, x64dbg 2026.05, w64devkit GCC 16.2) | Chapters 2 to 23 | Started (Chapter 2's section list and import helper fixed) |
| Show the repo's script folders in Ghidra's Script Manager (Script Directories), set up by `Ghidra.cmd` | Chapter 23 | Not started |
| Portable Python in the kit (embeddable package, found through python.org, SHA-256 checked when listed), on the Devkit shell's PATH | Chapter 3 | Done |
| ScyllaHide plugin for x64dbg | Chapter 9, properly Chapter 32 | Done |
| The toolbox: ImHex (NoGPU), Detect It Easy, PE-bear, FLOSS, capa, Process Monitor, Process Explorer; launchers, `Workbench.cmd`, CI runs `diec`, `floss`, `capa` and `python` on a lab program | Chapters 1 to 9 | Done |
| Use the toolbox in Parts 7 and 8: PE-bear and ImHex patterns for the PE format (25) and file formats (31), Process Monitor for files and sockets (31), capa and FLOSS on crypto and obfuscation (30, 33), Detect It Easy on packers (34) | Chapters 24 to 35 | Planned |
| UPX in the kit | Chapter 34 | Not started |
| Optional `-IncludeRetSync` (Ghidra and x64dbg stay in step). Blocked: each ret-sync Ghidra build supports one Ghidra version, and none matches the kit's Ghidra; there is no prebuilt x64dbg plugin | Any | Blocked |

## Decisions

| Decision | Choice |
| --- | --- |
| Structure | Chapters in parts; each chapter teaches its own background (no separate primers) and gives a time estimate instead of a timetable |
| Lab layout | `lab/chNN/` per chapter that introduces programs; spoilers and answer checks in `lab/solutions/chNN/` |
| Checkpoints | At the end of Chapters 2, 9, 14, 18, 21, 23 (and 29, 35 planned), about 45 minutes, blind |
| 32-bit x86 | Its own chapter (27), with the kit's `w64devkit32` toolchain and x32dbg |
| Ghidra scripting language | Java, taught step by step (see How scripting is taught) |
| Note-keeping | The template, or the kit's Note Atlas: Windows PowerShell 5.1 serves a dependency-free web app on localhost, one JSON file per program; it gains parts and tools chapter by chapter |
| Packing | Both UPX and a small custom packer written for the course |
| Helper language (keygens, decoders, parsers) | Python; the kit has the official embeddable package from Chapter 1, run from the Devkit shell |
| Toolbox | The tools analysts keep next to the disassembler and debugger, installed from the start and introduced chapter by chapter as each one first helps; each tool's finding is a clue to confirm in the code |
| Side by side | `Workbench.cmd` places Ghidra and the debugger with the Win32 API; no sync plugin (see ret-sync above) |
