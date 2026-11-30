# Chapter 1: Setting up the lab

In this chapter you build the lab the whole course runs in: a Windows VM with snapshots, the course repo, and the portable kit. The kit holds Ghidra, a JDK, x64dbg and the w64devkit GCC toolchain. You also learn what each launcher starts, where it logs, and how to build the practice programs with `make`.

Real reverse engineering starts the same way. You need a disposable machine, tools you can trust, and a way to roll back when something goes wrong. You build everything once now, so later chapters can start straight on the programs.

**Time:** about 1 hour (10 minutes reading, 50 minutes hands-on). **Before this chapter:** nothing. **Programs:** `lab/ch02`, built with `make ch02`.

## What you need

- A computer that can run a Windows 10 or 11 VM. Allow 60 GB of disk for the VM and the kit.
- Internet access in the VM while the kit builds. The build downloads Ghidra, a JDK, x64dbg and w64devkit.
- Basic C. No assembly is needed yet: Chapters 3 to 6 teach it.

## Lab rules

- Work in a Windows VM. Take a snapshot before you build the kit and another once it works, and roll back if anything gets messy.
- Only analyze the practice programs in this course. They are small and benign, written so the answers are known.
- Don't open a chapter's folder in `lab/solutions` until you have finished its exercises or checkpoint. It holds the spoilers.
- Keep notes for every program, in the kit's Note Atlas or in a copy of the [analysis notes template](../templates/analysis-notes.md). [Chapter 2](02-approaching-an-unknown-program.md) shows how.

## The kit

The kit is portable: nothing is installed on Windows, and you can move its folder later. `scripts/Build-PortableRE.ps1` builds it in a folder called `RE-Portable`. Each launcher sets up its tool's environment from the kit's folder, wherever that folder is now.

### Exercise 1.1: A Windows VM and its snapshots (15 min)

1. **Create the VM.** Use any hypervisor you know, such as Hyper-V, VirtualBox or VMware. Install Windows 10 or 11 (64-bit), with at least 4 GB of memory and 60 GB of disk.
2. **Finish setup.** Install Windows updates and reboot once.
3. **Install Git for Windows**, or plan to download the repo as a ZIP in Exercise 1.2.
4. **Take a snapshot** called "clean". This is the state to roll back to if the kit build goes wrong.

**Why it matters.** A snapshot turns every mistake into a two-minute rollback. Later in the course you will run programs that are built to resist analysis, and the habit has to be in place by then.

**If it doesn't match.** If the VM is slow, give it two CPU cores. Also check that hardware virtualization is turned on in the host's firmware settings.

### Exercise 1.2: Clone the course repo (5 min)

Open PowerShell in the VM and clone the repo to a short path with no spaces:

```powershell
mkdir C:\RE
cd C:\RE
git clone <the course repo's URL> reverselearning
cd reverselearning
```

Without Git, download the ZIP from the repo's GitHub page and extract it to `C:\RE\reverselearning`.

**Why a short path.** `make` can't handle spaces in paths, and a short path keeps the commands in this course readable.

### Exercise 1.3: Build the kit (15 min)

From the repo folder, run the build script with the command from the repo's README:

```powershell
# first build, or fill in anything missing
powershell -ExecutionPolicy Bypass -File .\scripts\Build-PortableRE.ps1 -Destination .\RE-Portable
```

It finds the latest release of each tool through the GitHub and Adoptium APIs, downloads it and checks its SHA-256 hash. It prints one line per step, from `[1/5] Ghidra` to `[5/5] w64devkit32`, and ends with "Done" and the list of launchers. Between the steps and the launchers it copies the Note Atlas, the course's note-keeping app, from the repo's `atlas` folder.

The five steps are Ghidra, the Temurin JDK at the version Ghidra requires, x64dbg, and w64devkit in a 64-bit and a 32-bit build. The 32-bit compiler goes in its own folder, `w64devkit32`, so the two never mix.

Run it from inside the cloned repo, as above. The script saves the repo's `lab` folder in `RE-Portable\data\lab-path.txt`, so `Devkit.cmd` can open its shell there.

You can run the script again at any time. Tools that are already installed are skipped, and nothing is ever deleted. To update every tool to its latest version, add `-Force`:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\Build-PortableRE.ps1 -Destination .\RE-Portable -Force
```

A rerun also updates launchers from an older kit, and keeps the old copy as `<name>.bak-<date>`. To keep your own edits to a launcher, add the line `rem portable-re-lab: keep` to it.

**What you should see.** A folder `RE-Portable` inside the repo, with `ghidra`, `jdk`, `x64dbg`, `w64devkit`, `w64devkit32`, `atlas`, `notes`, `data`, `projects`, `lab` and `logs` folders, and six `.cmd` launchers. Git ignores the whole folder.

**If it doesn't match.**

- "running scripts is disabled on this system" means `-ExecutionPolicy Bypass` was left out. Use the command exactly as shown.
- An error about the GitHub API rate limit means too many unauthenticated requests from your network. Wait an hour, or set the `GITHUB_TOKEN` environment variable to a GitHub token first.
- A "SHA-256 mismatch" means a download was damaged. Run the script again; it fetches the file again.

### Exercise 1.4: The launchers (5 min)

| Launcher | Starts | Notes |
| --- | --- | --- |
| `Ghidra.cmd` | Ghidra, with the kit's own JDK | Updates Ghidra's paths for the kit's current location first, and keeps its settings in `data\`. Save projects in `projects\`. |
| `x64dbg.cmd` | x64dbg, the 64-bit debugger | For PE32+ programs, which means every program in Chapters 1 to 23. You can pass a program and its arguments. |
| `x32dbg.cmd` | x32dbg, the 32-bit debugger | Same layout and keys, for PE32 programs |
| `Devkit.cmd` | A w64devkit shell with GCC, `make` and binutils on the PATH | Opens in the repo's `lab` folder, from `data\lab-path.txt`. Pass a folder to open somewhere else: `Devkit.cmd D:\path\to\lab` |
| `Devkit32.cmd` | The same shell with the 32-bit GCC from `w64devkit32` | For building 32-bit programs in a later chapter. The build writes it only when the 32-bit compiler is installed. |
| `Atlas.cmd` | The Note Atlas, your analysis notes in the browser at `http://localhost:8765/` | Runs a small server in its own window; close the window to stop it. Notes are saved as JSON in `notes\`. Pass a number to use another port: `Atlas.cmd 9000` |

Start `Ghidra.cmd` once now and close it again; the first start takes longer. Then start `Atlas.cmd`: your browser opens the Note Atlas. Leave it running while you work; Chapter 2 shows how to use it.

**Logs and `/check`.** Every launcher appends a timestamped block to its log in the kit's `logs` folder, such as `logs\Ghidra.log`. The block holds the kit path, what the launcher checked and what it started. A log moves to `.log.old` once it passes 1 MB.

Each launcher also takes `/check`, which runs its checks and writes the log without starting anything. For example, from the folder that holds `RE-Portable`:

```bat
RE-Portable\Ghidra.cmd /check
type RE-Portable\logs\Ghidra.log
```

| Launcher | What `/check` does |
| --- | --- |
| `Ghidra.cmd` | Updates Ghidra's paths and checks Java, but doesn't start Ghidra |
| `x64dbg.cmd`, `x32dbg.cmd` | Checks that the debugger is there |
| `Devkit.cmd`, `Devkit32.cmd` | Finds the lab folder and the compiler, but opens no shell |
| `Atlas.cmd` | Checks the app, the notes folder and the port, but starts no server |

If a launcher misbehaves, read its log first, or run it with `/check`. Then take a second **snapshot**, called "kit ready".

**If it doesn't match.** If `Devkit.cmd` prints "Lab folder not found", the repo moved after the build. It opens the kit's own `lab` folder instead. Edit `RE-Portable\data\lab-path.txt` to the new `lab` path, or pass the path to `Devkit.cmd`.

### Exercise 1.5: Build the practice programs (5 min)

Open `RE-Portable\Devkit.cmd`. Its shell starts in the repo's `lab` folder. Then run:

```bash
make ch02     # builds bin/ch02/sample.exe and bin/ch02/checkpoint.exe
make          # builds every chapter's programs, into bin/ch02, bin/ch07, ...
```

Each chapter with programs has a folder `lab/chNN`, and `make chNN` builds it into `bin/chNN`. The sources stay where they are, and `make` rebuilds only what changed. `make clean` deletes the built programs.

The Makefile compiles with `-O0`, which keeps the code close to the source, and `-s`, which strips the function names. Run `sample.exe` once with any input to see it work:

```bash
./bin/ch02/sample.exe
```

`sample`'s source, [lab/ch02/sample.c](../../lab/ch02/sample.c), is open on purpose: Chapter 2 uses it to show what each triage step finds. `checkpoint`'s source is in `lab/solutions/ch02`, and you don't open it until the end of Chapter 2.

To put the programs somewhere else, pass `OUT`, with forward slashes and no spaces: `make OUT=E:/RE-Portable/lab` builds into `E:/RE-Portable/lab/ch02/` and so on.

**What you should see.** `make ch02` prints two `gcc` command lines and returns to the prompt without errors. `sample.exe` prints `Config line: `, waits for a line, then prints one result.

**If it doesn't match.**

- "make: command not found" means you are in an ordinary Command Prompt. Open `Devkit.cmd` instead.
- "No rule to make target" means the shell is not in the repo's `lab` folder. `Devkit.cmd` prints the folder it used; see Exercise 1.4.

## How this course works

The course is one sequence of chapters. Each chapter teaches one topic end to end, with the background built in where it is needed, followed by exercises on small programs you build yourself.

The chapters are grouped in six parts:

| Part | Chapters | Topic |
| --- | --- | --- |
| 1 Getting started | 1 to 2 | The lab, and the method for any unknown program |
| 2 Foundations | 3 to 9 | Numbers and bytes, registers, assembly, memory, then Ghidra and x64dbg on real programs |
| 3 Compiled code | 10 to 14 | The stack and calls, optimized code, library code, floating point |
| 4 Control flow and data | 15 to 18 | Branches and loops, recursion, global data, wide strings and arguments |
| 5 Data structures | 19 to 21 | Structs, arrays and pointers, type archives, bit flags and enums |
| 6 Scripting | 22 to 23 | Just enough Java, then Ghidra scripts |

Later chapters, after 23, will cover C++, the PE format, DLLs and 32-bit code, the debugger in depth, more scripting, crypto, file formats, anti-analysis, packing, and a final capstone. The [roadmap](../roadmap.md) has the plan.

Every chapter has the same parts:

- **The time line** under the title: an estimate of reading and hands-on time, the chapters to finish first, and the programs it uses with the `make` target that builds them.
- **Exercises**, numbered by chapter: 2.1, 2.2 and so on. Each has steps, and most say why it matters, what you should see and what to do if it doesn't match.
- **Check yourself**: short questions on the chapter, with answers in a closed block.
- **Beyond this chapter**: optional challenges, harder in turn. Their hints and expected results are in `lab/solutions/chNN/extra-credit.md`.
- **Answer key**: the exercise answers. Try each exercise before you look.

Chapters 2, 9, 14, 18, 21 and 23 end with a **Checkpoint**: a program you solve alone, without its source. Its source, hints in order and a model write-up are in `lab/solutions/chNN`, which contains spoilers.

Keep notes for every program, in the Note Atlas (`Atlas.cmd`) or in a copy of the [analysis notes template](../templates/analysis-notes.md). Chapter 2 explains each part, and every checkpoint asks for them. The Atlas grows with the course: later chapters add parts to the notes and calculators to its **Tools** page.

## Check yourself

1. Why take a snapshot before building the kit, and another once it works?
2. You run the build script a second time without `-Force`. What happens to the tools you already have?
3. Which launcher do you use for a PE32+ program, and which for a PE32 program?
4. `Devkit.cmd` opens its shell in the wrong folder. Where does it get the folder from, and how do you fix it?
5. Ghidra won't start. What are the two first things to try?
6. Which command builds only Chapter 2's programs, and where do they end up?
7. What do `-O0` and `-s` do to the practice programs?
8. Where does the Note Atlas keep your notes, and what happens to them when you rebuild the kit?

<details><summary>Answers</summary>

1. The first lets you roll back a failed build to a clean Windows. The second lets you roll back to a working kit after a later mistake, without rebuilding.
2. They are skipped. Nothing is deleted, and only missing tools are downloaded. Launchers from an older kit are updated, with the old copy kept as `.bak-<date>`.
3. `x64dbg.cmd` for PE32+ (64-bit) and `x32dbg.cmd` for PE32 (32-bit).
4. From an argument if you pass one, else from `data\lab-path.txt`, else the kit's own `lab` folder. Edit `data\lab-path.txt`, or run `Devkit.cmd D:\path\to\lab`.
5. Read `logs\Ghidra.log`, and run `Ghidra.cmd /check`, which updates the paths and checks Java without starting Ghidra.
6. `make ch02`, run in the Devkit shell in the repo's `lab` folder. The programs go in `lab/bin/ch02`.
7. `-O0` turns off optimization, so the code stays close to the source. `-s` strips the function names, so you have to recover them yourself.
8. In the kit's `notes` folder, one JSON file per program. A rebuild never touches `notes`; it only refreshes the app in `atlas`.

</details>

## Beyond this chapter

These optional challenges go past the chapter's exercises. They give nothing away about later programs, so their expected results are here rather than in `lab/solutions`.

### 1. Move the kit (★)

**Goal:** close the kit's tools, move the `RE-Portable` folder to another place, such as `C:\Tools\RE-Portable`, and start each launcher from there.

**Hand in:** a note of what you had to change, and the line in `logs\Ghidra.log` that shows the new kit path.

<details><summary>Expected result</summary>

Ghidra, x64dbg and x32dbg start without changes: the launchers fix their paths on each start. `Devkit.cmd` still finds the repo's `lab` folder, because `data\lab-path.txt` holds the repo's path, not the kit's. If you move the repo as well, edit that file.

</details>

### 2. Build somewhere else (★)

**Goal:** build every chapter's programs into a folder outside the repo with `make OUT=...`, then clean that folder again.

**Hand in:** the two commands and a listing of the folder after the build.

<details><summary>Expected result</summary>

`make OUT=C:/RE/out` builds `C:/RE/out/ch02/sample.exe` and so on, one folder per chapter. `make OUT=C:/RE/out clean` deletes the programs again. Backslashes or spaces in `OUT` break the build.

</details>

## Answer key

| Part | Answer |
| --- | --- |
| Exercise 1.1 | A Windows 10 or 11 VM with a snapshot called "clean" |
| Exercise 1.2 | The repo in `C:\RE\reverselearning`, a short path with no spaces |
| Exercise 1.3 | `RE-Portable` with the tool folders and six `.cmd` launchers; the script ends with "Done" |
| Exercise 1.4 | Ghidra starts once; `Atlas.cmd` opens the Note Atlas in the browser; `/check` and the `logs` folder explain any launcher problem; a snapshot called "kit ready" |
| Exercise 1.5 | `make ch02` builds `bin/ch02/sample.exe` and `bin/ch02/checkpoint.exe`; `sample.exe` prints `Config line: ` |

## Key takeaways

A study guide for this chapter. Read it before you move on, and come back to it when a later chapter builds on this one.

### What's important

- **Work in a VM with snapshots.** A snapshot turns every mistake into a two-minute rollback. Take "clean" before the kit build and "kit ready" once it works.
- **Only analyze the course's programs.** They are small and benign, written so the answers are known.
- **The kit is portable.** Nothing is installed on Windows. Each launcher sets up its tool from the kit's current folder, so you can move `RE-Portable` later.
- **The build script is safe to rerun.** It skips tools you already have and never deletes anything. `-Force` updates every tool to its latest version.
- **One launcher per tool.** `Ghidra.cmd`, `x64dbg.cmd` (PE32+), `x32dbg.cmd` (PE32), `Devkit.cmd`, `Devkit32.cmd` and `Atlas.cmd` each start one part of the kit.
- **The practice programs are built with `-O0` and `-s`.** `-O0` keeps the code close to the source. `-s` strips the function names, so you recover them yourself.
- **`lab/solutions` holds the spoilers.** Don't open a chapter's folder there until you have finished its exercises or checkpoint.

### What's useful

- **Build the kit.** Run `powershell -ExecutionPolicy Bypass -File .\scripts\Build-PortableRE.ps1 -Destination .\RE-Portable` from the cloned repo. Use a short path with no spaces, such as `C:\RE\reverselearning`.
- **Build the programs.** In the `Devkit.cmd` shell, `make chNN` builds one chapter into `bin/chNN`, `make` builds them all, and `make clean` deletes them.
- **Logs and `/check`.** Every launcher logs to `logs\<name>.log`. Run it with `/check` to run its checks without starting anything, for example `RE-Portable\Ghidra.cmd /check`.
- **Fix the Devkit folder.** If `Devkit.cmd` opens in the wrong place, edit `data\lab-path.txt` or pass the folder: `Devkit.cmd D:\path\to\lab`.
- **Keep your own launcher edits.** Add the line `rem portable-re-lab: keep` to a launcher, and a rebuild leaves it alone.
- **Note Atlas.** `Atlas.cmd` opens your notes at `http://localhost:8765/`. Notes are JSON files in `notes\`, and a rebuild never touches them.
- **Common errors.** "make: command not found" means you are not in `Devkit.cmd`. "running scripts is disabled" means `-ExecutionPolicy Bypass` was left out.

### The context

This chapter needs nothing before it: it builds the lab that every later chapter runs in. Real reverse engineering starts the same way, with a disposable machine, tools you trust and a way to roll back. [Chapter 2](02-approaching-an-unknown-program.md) uses the kit, `make ch02` and the Note Atlas straight away, and Chapters 3 to 6 teach the background the tools assume. The snapshot habit matters most later, when the course turns to programs built to resist analysis.

**If you remember one thing:** snapshot first, then build, and read a launcher's log before anything else when it misbehaves.

Next: [Chapter 2: How to approach an unknown program](02-approaching-an-unknown-program.md)
