# reverselearning (portable-re-lab)

A beginner's course in reverse engineering Windows programs, and a portable lab kit to do it in.

## Start here

**Who it's for.** You can write simple programs in some language (variables, `if`, loops, functions), but you have never read assembly or used a disassembler or a debugger. No C or security background is needed: [Chapter 0](docs/chapters/00-a-c-refresher.md) is a short C refresher.

**What you'll be able to do.** Take a small program you have never seen, work out what it does and how it decides things, prove it with static analysis (Ghidra) and dynamic analysis (x64dbg), and write up the evidence. Along the way you learn to read x86-64 assembly, follow the stack and calls, recover data structures, and automate analysis with Ghidra scripts.

**How long it takes.** About 64 hours over Chapters 0 to 27, at your own pace. Each chapter states its time, and most take one to three hours.

**What you'll analyze.** Only the course's own practice programs: small, harmless C programs built for each chapter (password and serial checks, decoders, data structures, a few blind checkpoints). You build them yourself from source in `lab/`, so you can check every finding afterwards.

**Which tools.** Ghidra (disassembler and decompiler), x64dbg (debugger), the GCC toolchain from w64devkit, and the Note Atlas for your notes, plus the toolbox analysts keep around them: Detect It Easy, PE-bear, FLOSS, capa, Process Monitor, Process Explorer, ImHex, Python and the ScyllaHide plugin. The kit installs all of them into one folder; nothing is installed on Windows. [The toolbox](docs/toolbox.md) says what each is for.

**How to start.**

1. Read [Chapter 0](docs/chapters/00-a-c-refresher.md) if C is new to you.
2. Follow [Chapter 1](docs/chapters/01-setting-up-the-lab.md): set up a Windows VM, build the kit (below), and solve your first program.
3. Continue through the [chapter list](docs/chapters/README.md).

Two parts of this repo do different jobs:

- **The course** (`docs/`, `lab/`): what you read and the programs you analyze.
- **The lab kit** (`scripts/Build-PortableRE.ps1`, `atlas/`): the tools you analyze them with, built into a portable `RE-Portable\` folder.

## Safety

- Analyze only software you own or have permission to examine. The course only ever uses its own practice programs.
- Work in a virtual machine, and take snapshots. Never run an unfamiliar executable on your personal or work computer.
- There is no malware in this course. If you go on to malware analysis, keep it in an isolated VM, away from your personal networks and accounts.
- Crackmes (programs written to be reversed), authorized analysis of software you are allowed to examine, and malware analysis are different activities with different rules. [Chapter 1](docs/chapters/01-setting-up-the-lab.md) explains the lab rules.

## What you get

`scripts/Build-PortableRE.ps1` builds a self-contained `RE-Portable\` folder with:

- **Ghidra** (latest release)
- **Eclipse Temurin JDK**, at the version Ghidra requires
- **x64dbg** (latest snapshot)
- **w64devkit**, a portable GCC toolchain for compiling the practice programs, in 64-bit (`w64devkit\`) and 32-bit (`w64devkit32\`) builds
- **Note Atlas**, the course's note-keeping app: your analysis notes in the browser, saved as JSON in `notes\` (see [atlas/README.md](atlas/README.md))
- **The toolbox**, each from its publisher's latest release: **ImHex** (hex editor, NoGPU build), **Detect It Easy** (file identification), **PE-bear** (PE viewer), **FLOSS** (strings, including decoded ones), **capa** (capabilities), **Python** (the official embeddable package), **Process Monitor** and **Process Explorer** (Sysinternals, checked against Microsoft's signature) and **ScyllaHide** (an x64dbg plugin). If one of these downloads fails, the build warns and carries on; run it again to add it.
- Launchers: `Ghidra.cmd`, `x64dbg.cmd`, `x32dbg.cmd`, `Devkit.cmd` (64-bit GCC, with every command-line tool in the kit on the PATH: `python`, `floss`, `capa`, `diec`, `imhex`, `java`, `analyzeHeadless.bat` and the launchers), `Devkit32.cmd` (32-bit GCC), `Atlas.cmd` (Note Atlas), `Workbench.cmd` (Ghidra and the debugger side by side), `ImHex.cmd`, `DIE.cmd`, `PE-bear.cmd`, `ProcMon.cmd` and `ProcExp.cmd`

Nothing is installed on the system. You can move the folder to another drive or PC, and Ghidra's settings stay inside it.

The repo also has:

- `lab/`: the practice programs, one folder per chapter that introduces programs (for example `lab/ch07/`: a plain-text password and a name-based serial). Spoilers, answer checks and extra-credit hints are in `lab/solutions/chNN/`.
- `atlas/`: the Note Atlas app (a Windows PowerShell server and a browser app), which the build copies into the kit.
- `docs/`: the course, as [chapters](docs/chapters/README.md) in parts (Chapters 0 to 27 written so far), plus a [glossary](docs/glossary.md), [compiler idioms](docs/idioms.md) and [troubleshooting](docs/troubleshooting.md). Each chapter teaches its own background, then hands-on exercises, and the last chapter of each part ends with a blind checkpoint. Also running [Ghidra](docs/ghidra-reference.md) and [x64dbg](docs/x64dbg-reference.md) references and the [roadmap](docs/roadmap.md).

Requires Windows with PowerShell 5.1 or later. Use a VM for practice.

## Quick start

```powershell
# first build, or fill in anything missing
powershell -ExecutionPolicy Bypass -File .\scripts\Build-PortableRE.ps1 -Destination .\RE-Portable

# update everything to the latest versions (overwrites, never deletes)
powershell -ExecutionPolicy Bypass -File .\scripts\Build-PortableRE.ps1 -Destination .\RE-Portable -Force
```

Without `-Destination`, the kit goes in `RE-Portable\` at the repo root, whichever folder you run the script from (Git ignores it). The kit is relocatable: to move it, close its tools and move the folder; the launchers fix their paths on the next start.

You can run the script again safely: tools that are already installed are skipped, and your settings and plugins are kept. Launchers from an older kit are updated, and the old copy is kept as `<name>.bak-<date>`. To keep your own edits to a launcher, add the line `rem portable-re-lab: keep` to it.

### Logs and troubleshooting

Every launcher appends a timestamped block to `RE-Portable\logs\<launcher>.log`: the kit path, what it checked (Ghidra's path fix, Java, the debugger, the lab folder and compiler) and what it started. A log moves to `.log.old` once it passes 1 MB. Each launcher also takes `/check`, which runs the checks and writes the log without starting anything:

```bat
RE-Portable\Ghidra.cmd /check
type RE-Portable\logs\Ghidra.log
```

## Building the practice programs

Open `RE-Portable\Devkit.cmd`. Its shell starts in this repo's `lab` folder (the build saves that location in `RE-Portable\data\lab-path.txt`; edit it if you move the repo, or run `Devkit.cmd D:\path\to\lab`). Then:

```sh
make                              # every chapter -> bin/ch07/ex1.exe, bin/ch07/ex2.exe, ...
make ch07                         # one chapter
make OUT=E:/RE-Portable/lab       # or put them somewhere else (-> E:/RE-Portable/lab/ch07/...)
make clean
```

The sources stay where they are. `make` rebuilds only what changed. Keep `OUT` free of spaces (make can't handle them) and use forward slashes.

Then analyze the programs with `Ghidra.cmd` and `x64dbg.cmd`, and keep your notes in the Note Atlas (`Atlas.cmd`).

## License

BSD 3-Clause. See [LICENSE](LICENSE).
