# portable-re-lab

Portable Windows reverse-engineering kit (Ghidra + Temurin JDK + x64dbg + w64devkit, plus an analysis toolbox) built by
`scripts/Build-PortableRE.ps1`, plus practice programs in `lab/` and training docs in `docs/`.

## Rules
- Target Windows PowerShell 5.1 (no PS7-only syntax: no `??`, ternary, `-Parallel`, `&&`). Keep `$ErrorActionPreference = 'Stop'`.
- The build script must stay safe to re-run: never delete user files; skip what is installed; `-Force` overwrites but never deletes.
- Generated launchers (`*.cmd`, `data\fix-ghidra-paths.ps1`) carry the marker `portable-re-lab launcher vN`. When you change one, bump `$LauncherVersion` so existing kits get the new copy (the old one is kept as `.bak-<time>`; files with `rem portable-re-lab: keep` are never touched). Every launcher logs to `logs\<name>.log` and supports `/check`.
- Always discover the latest releases through APIs (GitHub releases/latest, Adoptium); never hardcode versions or URLs to specific builds.
- Verify SHA-256 when the source publishes one.
- Keep the kit relocatable: no absolute paths baked in at build time except inside the `#PORTABLE` block that
  `data\fix-ghidra-paths.ps1` rewrites on every launch.
- Practice programs are educational and benign. Don't add real malware or techniques aimed at real software.
- The course is `docs/chapters/NN-slug.md` (Chapter 0 is an optional C refresher), indexed in `docs/chapters/README.md`. It is written for learners with basic programming and no RE experience. Each chapter opens with a short **Why am I learning this?** section (the RE task it serves, and its new terms linked to `docs/glossary.md`), teaches its own background (no separate primers), introduces new concepts in four stages (Understand, Observe, Practice with a prediction first, Apply), says compiler output is representative rather than guaranteed, gives a time estimate (no timetables), numbers its exercises N.1, N.2, ..., has a **Labs** section with two themed labs (Lab NA guided with folded hints, Lab NB on your own; programs in `lab/chNN/`, walkthroughs in `lab/solutions/chNN/labs.md`), and ends with Check yourself, Beyond this chapter and an Answer key, then a final **Key takeaways** study guide (What's important, What's useful, The context; no spoilers) just before the `Next:` line. Keep chapters in step with `lab/` and the kit: program names, `make chNN`, `Devkit.cmd`.
- A chapter that introduces programs has `lab/chNN/` (sources + a Makefile setting `CHAPTER` and `PROGS`, using `lab/common.mk`; later chapters may build earlier sources; `common.mk` also supports `.cpp` sources, `NOSTRIP_`, `CFLAGS_`, resources with `RES_`, DLLs with `DLLS`/`LINK_`, and 32-bit programs with `M32_`, which `Devkit.cmd` and Test-Kit point at the kit's 32-bit GCC through `CC32DIR`) and `lab/solutions/chNN/` (spoilers, `checks.psd1` with the answers CI runs, `extra-credit.md`, and `checkpoint.md` where it ends with a checkpoint). Every program needs at least one check.
- `lab/solutions/` holds spoilers; the training docs link to it but don't inline answers outside the answer key.
- The Note Atlas (`atlas/`) grows with the course. When a chapter adds something a student records or calculates, add it to `SECTIONS` (`atlas/app/app.js`) or `Tools.list` (`atlas/app/tools.js`) with that chapter's number, give new fields defaults in `migrate()`, raise `COURSE_CHAPTERS`, and mention it in the chapter. Never drop a notes field; the build never touches the kit's `notes\`. The Atlas's Manual page renders the course with `atlas/app/markdown.js`: keep `<details><summary>` on lines of their own and use no other HTML, and list every chapter in `docs/chapters/README.md` (its table of contents). See `atlas/README.md`.
- New terms go in `docs/glossary.md` (`### Term`, a short practical definition, the chapter that teaches it); the build copies it into the kit for the Atlas's Glossary page. Recurring instruction patterns go in `docs/idioms.md`, tool problems in `docs/troubleshooting.md`.
- The kit's toolbox (ImHex, Detect It Easy, PE-bear, FLOSS, capa, Python, Process Monitor, Process Explorer, ScyllaHide) is optional at build time: a failed download warns and the build carries on. `docs/toolbox.md` lists each tool, its launcher or command and the chapter that first uses it; when a chapter starts using a tool, add it there. Tool findings are taught as clues to confirm in the code, never as answers.
- Run PSScriptAnalyzer on script changes when available, and test on Windows before saying something works.

## Layout
scripts/  build tooling      lab/  practice programs by chapter (+ solutions/)      tests/  CI checks      docs/  course material and roadmap
atlas/  the Note Atlas app (Start-Atlas.ps1 server + app/), copied into the kit
