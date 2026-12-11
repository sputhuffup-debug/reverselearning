# Chapter 1: Setting up the lab

In this chapter you build the lab the whole course runs in: a Windows VM with snapshots, the course repo, and the portable kit. The kit holds Ghidra, a JDK, x64dbg and the w64devkit GCC toolchain, plus the rest of the toolbox professionals keep next to them: a hex editor, a file identifier, a PE viewer, string and capability finders, Python and two Sysinternals process monitors. You also learn what each launcher starts, where it logs, and how to build the practice programs with `make`. Then you use the kit to reverse engineer your first program.

Real reverse engineering starts the same way. You need a disposable machine, tools you can trust, and a way to roll back when something goes wrong. You build everything once now, so later chapters can start straight on the programs.

**Time:** about 2 hours 20 minutes (15 minutes reading, 1 hour 25 minutes hands-on, 40 minutes of labs). **Before this chapter:** nothing. If your C is rusty, [Chapter 0: A C refresher](00-a-c-refresher.md) is an optional warm-up. **Programs:** `lab/ch01`, built with `make ch01`. Exercise 1.5 also builds `lab/ch00` and `lab/ch02`.

## Why am I learning this?

Every exercise in this course runs in the lab you build here. Without it you can't run a practice program, open it in Ghidra or roll back a mistake. A VM with snapshots lets you run unfamiliar programs safely. The kit's launchers start each tool the same way every time, and their logs tell you what went wrong.

The chapter ends with a real result: you find a hidden password with Ghidra. That route, from a message to the code that prints it, is the first move on almost every program you will meet.

**New terms:** [virtual machine](../glossary.md#virtual-machine), [snapshot](../glossary.md#snapshot), [crackme](../glossary.md#crackme), [launcher](../glossary.md#launcher), [XREF](../glossary.md#xref), [decompiler](../glossary.md#decompiler), [signature](../glossary.md#signature)

## Warm-up

Every chapter from here on starts with two questions on earlier chapters. These two come from Chapter 0, the optional C refresher; if you skipped it, guess, and the explanation teaches the point. Answer from memory before you look anything up: the effort of recalling is what makes it stick, and a miss shows you what to look back at first. [How to study with this course](../how-to-study.md) explains why.

<details><summary>Quiz: How many bytes does the C string `"cat"` take in memory?</summary>

Answer: 4

Three letters plus the terminating zero byte. C stores no length, so code finds the end by looking for that 0. Look back: [Chapter 0](00-a-c-refresher.md).

</details>

<details><summary>Quiz: What does `printf("%d", 'A')` print?</summary>

- [ ] `A`
- [x] `65`
- [ ] `41`

A character is a number: `'A'` is 65. `%c` would print `A`, and `%x` would print `41`, the same value in hex. Look back: [Chapter 0](00-a-c-refresher.md).

</details>

## What you will be able to do

By the end of this chapter you can:

- Explain the lab's safety rules, and why you work in a VM with snapshots.
- Build the portable kit, and rebuild it safely.
- Start each tool from its launcher, and read its log when something goes wrong.
- Say what each tool in the toolbox is for, and start Ghidra and x64dbg side by side with `Workbench.cmd`.
- Build the practice programs with `make` in the Devkit shell.
- Find a hidden password in a small program with Ghidra: from a string, to the code that uses it, to the comparison. This is your first reverse-engineered program.

## What you need

- A computer that can run a Windows 10 or 11 VM. Allow 60 GB of disk for the VM and the kit.
- Internet access in the VM while the kit builds. The build downloads Ghidra, a JDK, x64dbg, w64devkit and the toolbox, about 1.5 GB in all.
- Basic C. No assembly is needed yet: Chapters 3 to 6 teach it. [Chapter 0](00-a-c-refresher.md) refreshes the C the course uses, if you want it.

## Lab rules and safety

Reverse engineering tools can open and run any program. That makes a few rules essential, for you and for other people.

**What you may analyze.**

- Analyze only software you own, or software you have clear permission to examine. A licence, a contract or the owner's written consent are the usual forms of permission. When in doubt, don't.
- Every exercise and checkpoint in this course uses only the course's own practice programs. They are small and benign, written so the answers are known. You build them from source in `lab/`.

**Where you run things.**

- Work in a Windows VM. Take a snapshot before you build the kit and another once it works, and roll back if anything gets messy.
- Run any unfamiliar or possibly unsafe executable only in the VM. Never run an unknown executable on your personal machine or on a work or production machine.
- Keep any malware research isolated: a separate VM with no shared folders, no access to your personal network, and no signed-in personal accounts. This course uses no malware, but the habit starts here.

**Three kinds of work.** You will hear all three terms. They differ in what you analyze and what can go wrong.

| Kind | What you analyze | Risk |
| --- | --- | --- |
| Crackmes | Programs written to be reversed, like this course's practice programs and public crackme sites | Low, but a download from a stranger can still be harmful: run it only in the VM |
| Authorized software analysis | Software you own or have permission to study: your own builds, interoperability work, security reviews under contract | Legal limits: licences and laws on reverse engineering differ by country, so check them first |
| Malware analysis | Programs written to do harm | High: needs an isolated lab, training and procedures that are beyond this course |

**Course rules.**

- Don't open a chapter's folder in `lab/solutions` until you have finished its exercises or checkpoint. It holds the spoilers.
- Keep notes for every program, in the kit's Note Atlas or in a copy of the [analysis notes template](../templates/analysis-notes.md). [Chapter 2](02-approaching-an-unknown-program.md) shows how.

<details><summary>Quiz: A friend sends you an unknown `.exe` and asks what it does. Where may you run it?</summary>

- [ ] On your own laptop, if antivirus is on
- [x] Only in the VM, and only once you know you may analyze it
- [ ] Anywhere, as long as you only open it in Ghidra

Unknown programs run only in the VM, never on a personal or work machine, and only when the owner gives you permission to study them. Opening a file in Ghidra doesn't run it, but the habit of keeping unknown files in the VM is what keeps you safe when you do.

</details>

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

It finds the latest release of each tool through its publisher (the GitHub, Adoptium and python.org APIs, and Microsoft's Sysinternals site), downloads it and checks it: against the SHA-256 hash the publisher lists, or, for the Sysinternals tools, against Microsoft's code signature. It prints one line per step, from `[1/6] Ghidra` to `[6/6] Analysis toolbox`, and ends with "Done" and the list of launchers. Between the steps and the launchers it copies the Note Atlas, the course's note-keeping app, from the repo's `atlas` folder.

The first five steps are Ghidra, the Temurin JDK at the version Ghidra requires, x64dbg, and w64devkit in a 64-bit and a 32-bit build. The 32-bit compiler goes in its own folder, `w64devkit32`, so the two never mix. The sixth installs the **toolbox**: ImHex, Detect It Easy, PE-bear, FLOSS, capa, Python, Process Monitor, Process Explorer and the ScyllaHide plugin for x64dbg. [The toolbox](#the-toolbox) below says what each is for. If one of these downloads fails, the build warns, carries on, and lists what is missing at the end; run it again later to add it.

Run it from inside the cloned repo, as above. The script saves the repo's `lab` folder in `RE-Portable\data\lab-path.txt`, so `Devkit.cmd` can open its shell there.

You can run the script again at any time. Tools that are already installed are skipped, and nothing is ever deleted. To update every tool to its latest version, add `-Force`:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\Build-PortableRE.ps1 -Destination .\RE-Portable -Force
```

A rerun also updates launchers from an older kit, and keeps the old copy as `<name>.bak-<date>`. To keep your own edits to a launcher, add the line `rem portable-re-lab: keep` to it.

**What you should see.** A folder `RE-Portable` inside the repo, with `ghidra`, `jdk`, `x64dbg`, `w64devkit`, `w64devkit32`, `imhex`, `die`, `pe-bear`, `floss`, `capa`, `python`, `sysinternals`, `atlas`, `notes`, `data`, `projects`, `lab` and `logs` folders, and twelve `.cmd` launchers. Git ignores the whole folder.

**If it doesn't match.**

- "running scripts is disabled on this system" means `-ExecutionPolicy Bypass` was left out. Use the command exactly as shown.
- An error about the GitHub API rate limit means too many unauthenticated requests from your network. Wait an hour, or set the `GITHUB_TOKEN` environment variable to a GitHub token first.
- A "SHA-256 mismatch" means a download was damaged. Run the script again; it fetches the file again.
- Anything else: see [The build script fails](../troubleshooting.md#the-build-script-fails) in the troubleshooting guide.

### The toolbox

Ghidra and x64dbg are the two tools you will spend most time in: Ghidra reads a program without running it, and x64dbg runs it one step at a time. Professional analysts keep a few more tools around them, each answering one question faster than the big two can. The kit has the same set:

| Question | Tool | Launcher or command |
| --- | --- | --- |
| What is this file, and what built it? | Detect It Easy | `DIE.cmd`, or `diec` in the Devkit shell |
| How is it laid out: headers, sections, imports? | PE-bear | `PE-bear.cmd` |
| What text is in it, including text it decodes at runtime? | FLOSS | `floss` in the Devkit shell |
| What could it do, judging by its code? | capa | `capa` in the Devkit shell |
| What does it read and write while it runs? | Process Monitor | `ProcMon.cmd` |
| Which DLLs and memory does it have while it runs? | Process Explorer | `ProcExp.cmd` |
| What are its raw bytes? | ImHex | `ImHex.cmd` |
| Can a script do this sum, decoding or keygen for me? | Python | `python` in the Devkit shell |
| Can x64dbg hide from a program that looks for debuggers? | ScyllaHide | x64dbg's Plugins menu |

You don't need to learn them now. Each chapter introduces a tool when it first helps: Detect It Easy and FLOSS later in this chapter, most of the rest in Chapter 2's triage, ImHex and Python in Chapter 3. [The toolbox](../toolbox.md) is the reference for all of them.

One rule for all of them: their answers are **clues, not proof**. Detect It Easy recognizes a compiler by its **signature**, a pattern of bytes, and a file can be built to fool it. capa guesses a capability from the API calls it sees. Each clue becomes a guess you check in the code or at runtime, as Chapter 2 shows.

### Exercise 1.4: The launchers and the toolbox (15 min)

| Launcher | Starts | Notes |
| --- | --- | --- |
| `Ghidra.cmd` | Ghidra, with the kit's own JDK | Updates Ghidra's paths for the kit's current location first, and keeps its settings in `data\`. Save projects in `projects\`. |
| `x64dbg.cmd` | x64dbg, the 64-bit debugger | For PE32+ programs, which means every program in the course except Chapter 27's. You can pass a program and its arguments. |
| `x32dbg.cmd` | x32dbg, the 32-bit debugger | Same layout and keys, for PE32 programs |
| `Devkit.cmd` | A w64devkit shell with GCC, `make` and binutils on the PATH | Opens in the repo's `lab` folder, from `data\lab-path.txt`. Pass a folder to open somewhere else: `Devkit.cmd D:\path\to\lab` |
| `Devkit32.cmd` | The same shell with the 32-bit GCC from `w64devkit32` | For your own 32-bit builds; `make` in `Devkit.cmd` already builds [Chapter 27](27-32-bit-code.md)'s 32-bit programs with this compiler. The build writes it only when the 32-bit compiler is installed. |
| `Atlas.cmd` | The Note Atlas, your analysis notes in the browser at `http://localhost:8765/` | Runs a small server in its own window; close the window to stop it. Notes are saved as JSON in `notes\`. Pass a number to use another port: `Atlas.cmd 9000` |
| `Workbench.cmd` | Ghidra and x64dbg together, side by side on the screen | `/32` uses x32dbg, `/atlas` adds the Note Atlas in a third column, and a program's full path opens it in the debugger |
| `ImHex.cmd` | ImHex, a hex editor | Raw bytes, with every way to read them at the cursor. First used in Chapter 3. |
| `DIE.cmd` | Detect It Easy | Names a file's type, and its compiler, linker and packer when a signature matches. `diec` in the Devkit shell prints the same as text. |
| `PE-bear.cmd` | PE-bear, a PE file viewer | Headers, sections and imports as tables. First used in Chapter 2. |
| `ProcMon.cmd` | Process Monitor (Sysinternals) | Records the files and registry keys a program touches. Asks for administrator rights. |
| `ProcExp.cmd` | Process Explorer (Sysinternals) | Processes, and the DLLs and memory of each. First used in Chapter 6. |

`Devkit.cmd`'s and `Devkit32.cmd`'s shells also have every command-line tool in the kit on their PATH: `python`, `floss`, `capa`, `diec`, `imhex` (ImHex's command line), `java` and `javac`, Ghidra's `analyzeHeadless.bat`, and every launcher of the kit by name, such as `x64dbg.cmd`. [The toolbox](../toolbox.md#in-the-devkit-shell) lists them.

Start `Ghidra.cmd` once now and close it again; the first start takes longer. Then start `Atlas.cmd`: your browser opens the Note Atlas. Leave it running while you work; Chapter 2 shows how to use it. Its **Manual** page has this course as a book, with a table of contents, search and the hints folded, so you can read the chapters on the VM next to your notes. Each chapter there also has a few **quick checks**: short questions with instant feedback, to test yourself as you read. The **Review** page brings the ones you have answered back over the following days and weeks; start each study session there. [How to study with this course](../how-to-study.md) explains why.

Then start each toolbox launcher once, and close it again: `ImHex.cmd`, `DIE.cmd`, `PE-bear.cmd`, `ProcMon.cmd` and `ProcExp.cmd`. Process Monitor and Process Explorer show Microsoft's license the first time; accept it. Last, start `Workbench.cmd`. Ghidra opens on the left and x64dbg on the right; close both. You will use it from Chapter 8, where the two tools first work together.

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
| `Workbench.cmd` | Checks that its parts are there and that it can read the screen, but starts nothing |
| `ImHex.cmd`, `DIE.cmd`, `PE-bear.cmd`, `ProcMon.cmd`, `ProcExp.cmd` | Checks that the program is there |

If a launcher misbehaves, read its log first, or run it with `/check`. The [troubleshooting guide](../troubleshooting.md) walks through each launcher's log, one question at a time. Then take a second **snapshot**, called "kit ready".

**If it doesn't match.** If `Devkit.cmd` prints "Lab folder not found", the repo moved after the build. It opens the kit's own `lab` folder instead. Edit `RE-Portable\data\lab-path.txt` to the new `lab` path, or pass the path to `Devkit.cmd`. For other launcher problems, see the [troubleshooting guide](../troubleshooting.md).

### Exercise 1.5: Build the practice programs (5 min)

Open `RE-Portable\Devkit.cmd`. Its shell starts in the repo's `lab` folder. Then run:

```bash
make ch00 ch01 ch02   # Chapter 0's C examples, bin/ch01/first.exe, bin/ch02/sample.exe, bin/ch02/checkpoint.exe and the labs' programs
make                  # builds every chapter's programs, into bin/ch00, bin/ch01, bin/ch02, ...
```

[Chapter 0](00-a-c-refresher.md) is the optional C refresher that comes before this chapter. Its small programs live in `lab/ch00`, and you build them now, with the kit, if you want to try them.

Each chapter with programs has a folder `lab/chNN`, and `make chNN` builds it into `bin/chNN`. The sources stay where they are, and `make` rebuilds only what changed. `make clean` deletes the built programs.

The Makefile compiles with `-O0`, which keeps the code close to the source, and `-s`, which strips the function names. Run `sample.exe` once with any input to see it work:

```bash
./bin/ch02/sample.exe
```

`sample`'s source, [lab/ch02/sample.c](../../lab/ch02/sample.c), is open on purpose: Chapter 2 uses it to show what each triage step finds. `checkpoint`'s source is in `lab/solutions/ch02`, and you don't open it until the end of Chapter 2. Leave `lab/ch01/first.c` closed too: Exercise 1.6 asks you to find what it hides. The same goes for the lab sources in `lab/ch01` and `lab/ch02`.

To put the programs somewhere else, pass `OUT`, with forward slashes and no spaces: `make OUT=E:/RE-Portable/lab` builds into `E:/RE-Portable/lab/ch02/` and so on.

**What you should see.** `make ch00 ch01 ch02` prints one `gcc` command line per program and returns to the prompt without errors. `sample.exe` prints `Config line: `, waits for a line, then prints one result.

**If it doesn't match.**

- "make: command not found" means you are in an ordinary Command Prompt. Open `Devkit.cmd` instead.
- "No rule to make target" means the shell is not in the repo's `lab` folder. `Devkit.cmd` prints the folder it used; see Exercise 1.4.
- More cases: [The Devkit shell or `make`](../troubleshooting.md#the-devkit-shell-opens-in-the-wrong-folder-or-make-fails) and [A practice program won't build](../troubleshooting.md#a-practice-program-wont-build) in the troubleshooting guide.

<details><summary>Quiz: You run the build script a second time, without `-Force`. What happens to the tools that are already installed?</summary>

- [ ] They are downloaded again
- [x] They are skipped, and nothing is deleted
- [ ] They are deleted and installed fresh

A rerun skips what is installed and only fills in what is missing; it never deletes anything. `-Force` downloads everything again, but it still deletes nothing.

</details>

## Your first reverse-engineered program

You have a working kit. Now use it. In the next exercise you find a password that a program hides, without reading its source. You need no assembly for this: Ghidra turns the program back into something close to C.

**Understand.** A program that prints a message has to keep that message's text somewhere in the file. Ghidra lists every piece of text it finds. It also records which code uses each one, in a **cross-reference** (XREF). So a message you can see leads you to the code that prints it, and that code is usually right next to the decision you care about:

```text
 text you can see             the code that uses it    the decision
+-------------------+  XREF  +-----------------+       +----------------------------+
| "The door opens." | -----> | the function    | ----> | strcmp(your_input, "....") |
| in the strings    |        | that prints it  |       | equal? print the message   |
+-------------------+        +-----------------+       +----------------------------+
```

`strcmp(a, b)` compares two strings and returns 0 when they are equal. When a program compares your input with a fixed string, that fixed string is the answer.

**Observe.** Here is the route on a different small program, `door.exe`, which prints "The door opens." for the right code word. (It isn't in the lab; this is a worked example.) The names and numbers are representative, not guaranteed: they depend on the compiler, its version and its settings.

1. **Defined Strings, filtered for `door`.** One row is left: `The door opens.` at an address such as `140004015`.
2. **Double-click the row.** The Listing jumps to the text. To its right is `XREF[1]: FUN_140001450:140001497(*)`. It means one place uses the string: an instruction at `140001497`, inside the function `FUN_140001450`.
3. **Double-click `FUN_140001450`** after the XREF. The Listing moves to the code, and the Decompiler shows the whole function:

   ```c
   printf("Code word: ");
   fgets(local_38,0x20,...);
   sVar1 = strcspn(local_38,"\r\n");
   local_38[sVar1] = '\0';
   iVar2 = strcmp(local_38,"blue-door");
   if (iVar2 == 0) {
     puts("The door opens.");
   ```

4. **Read it.** `fgets` reads your line into the buffer `local_38`, and `strcspn` cuts off the newline. `strcmp` compares the buffer with `"blue-door"`. When they are equal (`== 0`), the program prints the message. So the code word is `blue-door`.

Ghidra invents the names `FUN_140001450`, `local_38`, `sVar1` and `iVar2`, because the program was built without its own names. [Chapter 7](07-first-steps-in-ghidra.md) explains them, and how to rename them.

**Practice** is the next exercise, on a real program from the lab. **Apply** is challenge 3 in [Beyond this chapter](#beyond-this-chapter).

### Exercise 1.6: Your first reverse-engineered program (25 min)

`first.exe` asks for a password. Your goal is to find it with Ghidra. Don't open `lab/ch01/first.c`.

Ghidra's CodeBrowser opens with several panes. You need four of them now:

- **Listing** (center): the program's code and data, one line per item, each with its address.
- **Decompiler** (right): C-like code for the function the cursor is in.
- **Symbol Tree** (left): the functions and imported library functions Ghidra found. You don't need it yet.
- **Defined Strings** (Window → Defined Strings): every piece of text Ghidra found, in a table you can filter.

Ignore the other panes for now. Chapter 7 explains Ghidra properly, and Chapter 2 gives you the method for any unknown program. Here you follow one route, step by step.

1. **Run it first.** In the Devkit shell, run `./bin/ch01/first.exe` and type a guess. Write down the prompt, the message it prints and what it does next. A right password makes it print a line that starts with `Unlocked`.
2. **Start Ghidra and create a project.** Start `RE-Portable\Ghidra.cmd`. Choose File → New Project → Non-Shared Project → Next. Set the project directory to the kit's `RE-Portable\projects` folder, name it `ch01`, and click Finish.
3. **Import the program.** Choose File → Import File and pick `lab\bin\ch01\first.exe` in the repo. Accept the detected format (Portable Executable, x86:LE:64) and click OK, then OK again on the summary.
4. **Analyze it.** Double-click `first.exe` in the project window to open the CodeBrowser. When it asks whether to analyze the program, click Yes, then Analyze to keep the defaults. Wait until the progress bar at the bottom right is gone.
5. **Find the message.** Choose Window → Defined Strings. Type `Unlocked` in the filter box at the bottom of that window. Double-click the row that is left: the Listing jumps to that text.
6. **Follow the XREF.** To the right of the text in the Listing is an `XREF` entry with a function name such as `FUN_140001...`. Double-click the function name. The Listing moves to the code that uses the message.
7. **Read the function.** Look at the Decompiler pane. **Predict first:** before you read it closely, write down which library function you expect to compare your input with the password, and which of its two arguments will hold the password. Then find the `strcmp` call and the quoted string it compares with.
8. **Test it.** Run `./bin/ch01/first.exe` again and type that string.

**Write down** in your notes: the function's name in Ghidra, the password, and the message the program printed.

**Two more views of the same program.** In the Devkit shell, run the toolbox on `first.exe`:

```bash
diec bin/ch01/first.exe
floss --only static -- bin/ch01/first.exe | grep -i -e password -e unlocked -e wrong
```

`diec` says what the file is before anything runs: `PE64`, a 64-bit Windows program. It may add `Unknown: Unknown` and name no compiler, because none of its signatures matches the kit's newer GCC; Chapter 2 shows how to check that by hand. FLOSS lists the text stored in the file, the same text Ghidra showed in Defined Strings; `grep` keeps the lines you know. Neither tells you which string is the password: that took the code. Chapter 2 makes these two commands the first steps of every analysis.

**Why it matters.** "Find the message, then walk back to the decision" is the most common first move in reverse engineering. You will use it on nearly every program in this course, with more tools each time.

**What you should see.**

- Step 1 prints `Password: `, then a one-line failure message for a wrong guess, and the program ends.
- Step 5 leaves one row in Defined Strings. The prompt and the failure message are nearby in the Listing too.
- After step 6, the Decompiler shows a short function that calls `printf`, `fgets`, `strcspn`, `strcmp` and `puts`. Some calls may show as `FUN_...` names instead; that is normal.
- Step 8 prints the line that starts with `Unlocked`.

**If it doesn't match.**

- Ghidra doesn't start: read `logs\Ghidra.log`, or run `Ghidra.cmd /check`. See [Ghidra won't start](../troubleshooting.md#ghidra-wont-start).
- No functions, no XREF, or an empty Decompiler: the program was not analyzed, or the import chose the wrong format. See [Ghidra shows the wrong addresses or no functions](../troubleshooting.md#ghidra-shows-the-wrong-addresses-or-no-functions).
- `bin/ch01/first.exe` doesn't exist: run `make ch01` in the Devkit shell, then import it again.
- The filter shows no rows: check the spelling and case of `Unlocked`, and that analysis has finished.
- The password fails: check that you typed the quoted string from the second argument of `strcmp`, without the quotes and without spaces.

You just reverse engineered a program. Chapters 3 to 6 explain what the machine code underneath looks like, and Chapter 7 returns to this route with the full set of Ghidra's tools.

<details><summary>Quiz: Which route leads fastest to the password check in a small program?</summary>

- [ ] Read the code from the entry point onwards
- [x] Find the success message in Defined Strings, follow its XREF, read that function
- [ ] Look for a function called `check_password` in the Symbol Tree

A message you can see leads, through its cross-reference, to the code that prints it, and the decision is right next to it. The entry point is compiler startup code, and a stripped program has no function names to search for.

</details>

## Labs

Two labs put this chapter to work on new programs. Build them with `make ch01`. Use only the route from Exercise 1.6: Defined Strings, the XREF, the Decompiler and `strcmp`. Leave the sources in `lab/ch01` closed.

### Lab 1A: The bakery order counter (15 min)

A bakery's pickup counter asks for an order code before it hands over a bag. A customer has lost the code from their receipt, and the bakery's owner asks you to find the code the counter accepts today.

**Program:** `bin/ch01/bakery.exe`. When an order is ready, the counter prints a line that starts with `Order ready`.

**Goal:** find the pickup code with Ghidra.

**Hand in:** the code, the name Ghidra gives the function that checks it, and one sentence on why the bread names the program prints are not the answer.

Record it in the Note Atlas (`Atlas.cmd`): a program page for `bakery`, with the code under Answer.

<details><summary>Hint 1</summary>

Run it first with any guess, and write down everything it prints. Several words in its output look like they could be codes.

</details>

<details><summary>Hint 2</summary>

Import `bakery.exe` into your `ch01` project and analyze it, as in steps 2 to 4 of Exercise 1.6.

</details>

<details><summary>Hint 3</summary>

In Defined Strings, filter for `Order ready`. Double-click the row, then double-click the function name in its `XREF`.

</details>

<details><summary>Hint 4</summary>

In the Decompiler, find the `strcmp` call whose result decides whether `Order ready` is printed. The answer is its quoted argument.

</details>

**Done when:** `./bin/ch01/bakery.exe` prints the line that starts with `Order ready` and `echo $?` prints `0`.

### Lab 1B: The library card checker (25 min)

The town library's self-service desk asks for a card number, then a branch code. A member's card stopped working after a system update, and the librarian wants to know which card number and branch code the desk accepts.

**Program:** `bin/ch01/library.exe`. An accepted card makes it print a line that starts with `Welcome back`.

**Goal:** find the card number and the branch code that let the member borrow books.

**Hand in:** both answers, in the order the program asks for them, and a list of every `strcmp` in the function with what happens when it returns 0.

Record it in the Note Atlas (`Atlas.cmd`): a program page for `library`, with one hypothesis per `strcmp`.

<details><summary>Hint 1</summary>

The function has more than one `strcmp`. Read them from top to bottom, and for each one note which message follows. `!= 0` means "not equal", so that branch runs when the strings differ.

</details>

<details><summary>Hint 2</summary>

One card number in the strings is a trap. Check where its `strcmp` leads before you try it.

</details>

**Done when:** you type your card number, then your branch code, and the program prints the line that starts with `Welcome back` with exit code 0.

## How this course works

The course is one sequence of chapters. Each chapter teaches one topic end to end, with the background built in where it is needed, followed by exercises on small programs you build yourself.

### The learning pattern

New material follows four stages, labelled in bold where they appear:

1. **Understand:** a short explanation, with a diagram, a table or a tiny example.
2. **Observe:** a fully worked example, each step explained, with what you should see after each step.
3. **Practice:** a similar exercise with some guidance. You **predict first**: write down what you expect, then run the program or open the tool and check. A wrong prediction is useful; it shows you what to reread.
4. **Apply:** a new problem without step-by-step help, often the chapter's main exercise or a challenge in Beyond this chapter.

You saw all four in "Your first reverse-engineered program" above.

### The path through the course

```text
 0  C refresher (optional)
 |
 1  Setup and a first win
 |
 2  The method for any unknown program
 |
 3 to 6    The machine underneath: numbers, registers, assembly, memory
 |
 7 to 9    The tools: Ghidra, x64dbg, then both together
 |
10 to 14   Compiled code: the stack, optimized code, library code, floating point
 |
15 to 21   Control flow and data: branches, loops, strings, structs, flags
 |
22 and 23  Automation: just enough Java, then Ghidra scripts
 |
24 to 27   Programs and Windows: C++, the PE format, DLLs, 32-bit code
```

The chapters are grouped in parts:

| Part | Chapters | Topic |
| --- | --- | --- |
| 1 Getting started | 1 to 2 | The lab, and the method for any unknown program |
| 2 Foundations | 3 to 9 | Numbers and bytes, registers, assembly, memory, then Ghidra and x64dbg on real programs |
| 3 Compiled code | 10 to 14 | The stack and calls, optimized code, library code, floating point |
| 4 Control flow and data | 15 to 18 | Branches and loops, recursion, global data, wide strings and arguments |
| 5 Data structures | 19 to 21 | Structs, arrays and pointers, type archives, bit flags and enums |
| 6 Scripting | 22 to 23 | Just enough Java, then Ghidra scripts |
| 7 Programs and Windows | 24 to 27 | C++, the PE format and the loader, DLLs and the Windows API, 32-bit code |

Later chapters will cover the debugger in depth and more scripting (the rest of Part 7), then crypto, file formats, anti-analysis, obfuscation, packing, and a final capstone (Part 8). The [roadmap](../roadmap.md) has the plan.

### The parts of a chapter

Every chapter has the same parts:

- **The time line** under the title: an estimate of reading and hands-on time, the chapters to finish first, and the programs it uses with the `make` target that builds them.
- **Exercises**, numbered by chapter: 2.1, 2.2 and so on. Each has steps, and most say why it matters, what you should see and what to do if it doesn't match.
- **Labs**: two themed programs that put the chapter to work. Lab NA comes with hints; Lab NB is on your own. Their walkthroughs are in `lab/solutions/chNN/labs.md`.
- **Check yourself**: short questions on the chapter, with answers in a closed block.
- **Beyond this chapter**: optional challenges, harder in turn. Their hints and expected results are in `lab/solutions/chNN/extra-credit.md`.
- **Answer key**: the exercise answers. Try each exercise before you look.
- **Key takeaways**: a study guide in three parts. *What's important* lists the ideas later chapters depend on, *What's useful* the commands and habits to keep at hand, and *The context* where the chapter fits. Read it before you move on, and come back to it later.

Chapters 2, 9, 14, 18, 21 and 23 end with a **Checkpoint**: a program you solve alone, without its source. Its source, hints in order and a model write-up are in `lab/solutions/chNN`, which contains spoilers.

### Help along the way

- **Notes.** Keep notes for every program, in the Note Atlas (`Atlas.cmd`) or in a copy of the [analysis notes template](../templates/analysis-notes.md). Chapter 2 explains each part, and every checkpoint asks for them. The Atlas grows with the course: later chapters add parts to the notes and calculators to its **Tools** page.
- **The [glossary](../glossary.md)** explains each term the course uses, with the chapter that introduces it.
- **The [troubleshooting guide](../troubleshooting.md)** walks you from a symptom to a fix: a tool that won't start, a build that fails, notes that won't save.
- **The references.** The [Ghidra reference](../ghidra-reference.md) and the [x64dbg reference](../x64dbg-reference.md) list every action the course uses, with the chapter that teaches it.

## Check yourself

1. Why take a snapshot before building the kit, and another once it works?
2. You run the build script a second time without `-Force`. What happens to the tools you already have?
3. Which launcher do you use for a PE32+ program, and which for a PE32 program?
4. `Devkit.cmd` opens its shell in the wrong folder. Where does it get the folder from, and how do you fix it?
5. Ghidra won't start. What are the two first things to try?
6. Which command builds only Chapter 2's programs, and where do they end up?
7. What do `-O0` and `-s` do to the practice programs?
8. Where does the Note Atlas keep your notes, and what happens to them when you rebuild the kit?
9. A friend sends you an executable and asks what it does. Where may you run it, and what must you check before you analyze it?
10. In Exercise 1.6, why start from a message in Defined Strings instead of reading the program from its first instruction?
11. What does `strcmp` return when its two strings are equal, and which of its arguments held the password in `first.exe`?
12. Detect It Easy names no compiler for `first.exe`, and FLOSS lists a string that looks like a password. What do you know for certain?

<details><summary>Answers</summary>

1. The first lets you roll back a failed build to a clean Windows. The second lets you roll back to a working kit after a later mistake, without rebuilding.
2. They are skipped. Nothing is deleted, and only missing tools are downloaded. Launchers from an older kit are updated, with the old copy kept as `.bak-<date>`.
3. `x64dbg.cmd` for PE32+ (64-bit) and `x32dbg.cmd` for PE32 (32-bit).
4. From an argument if you pass one, else from `data\lab-path.txt`, else the kit's own `lab` folder. Edit `data\lab-path.txt`, or run `Devkit.cmd D:\path\to\lab`.
5. Read `logs\Ghidra.log`, and run `Ghidra.cmd /check`, which updates the paths and checks Java without starting Ghidra.
6. `make ch02`, run in the Devkit shell in the repo's `lab` folder. The programs go in `lab/bin/ch02`.
7. `-O0` turns off optimization, so the code stays close to the source. `-s` strips the function names, so you have to recover them yourself.
8. In the kit's `notes` folder, one JSON file per program. A rebuild never touches `notes`; it only refreshes the app in `atlas`.
9. Only in the VM, never on a personal or work machine. Before you analyze it, make sure you have permission: your friend must own it or have the right to let you study it. If it might be malware, it needs an isolated lab, which is beyond this course.
10. A message you saw leads through its XREF straight to the code that prints it, and the decision sits right next to it. The program's first instructions are compiler startup code that has nothing to do with the password.
11. It returns 0 when they are equal. The password was the second argument, the quoted string; the first was the buffer holding your input.
12. Only that it is a 64-bit PE file, which `PE64` and `objdump` agree on. "No compiler named" means no signature matched, not that there is no compiler to find; and the string is a candidate. Both are clues: test the string by running the program, and find the code that uses it before you call it the password.

</details>

## Beyond this chapter

These optional challenges go past the chapter's exercises. Challenges 1 and 2 give nothing away about later programs, so their expected results are here. Challenge 3 uses `first.exe`, so its hints are in [lab/solutions/ch01/extra-credit.md](../../lab/solutions/ch01/extra-credit.md).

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

### 3. Three ways in (★)

**Goal:** find the function from Exercise 1.6 two more ways: from the failure message in Defined Strings, and from the `strcmp` import in the Symbol Tree (right-click it, then References → Show References to).

**Hand in:** the three routes, the address each one lands on, and which route you would try first on a new program.

## Answer key

| Part | Answer |
| --- | --- |
| Exercise 1.1 | A Windows 10 or 11 VM with a snapshot called "clean" |
| Exercise 1.2 | The repo in `C:\RE\reverselearning`, a short path with no spaces |
| Exercise 1.3 | `RE-Portable` with the tool folders and six `.cmd` launchers; the script ends with "Done" |
| Exercise 1.4 | Ghidra starts once; `Atlas.cmd` opens the Note Atlas in the browser; each toolbox launcher starts its program; `Workbench.cmd` puts Ghidra on the left and x64dbg on the right; `/check` and the `logs` folder explain any launcher problem; a snapshot called "kit ready" |
| Exercise 1.5 | `make ch00 ch01 ch02` builds Chapter 0's programs, `bin/ch01/first.exe`, `bin/ch02/sample.exe` and `bin/ch02/checkpoint.exe`; `sample.exe` prints `Config line: ` |
| Exercise 1.6 | The password is `first-light`, the second argument of `strcmp` in the function that prints `Unlocked: you reversed your first program!`. A wrong guess prints `Wrong password. Try again.` and exits with code 1. A walkthrough is in [lab/solutions/ch01/first.md](../../lab/solutions/ch01/first.md). |
| Lab 1A | `golden-crust-12`, the quoted argument of the `strcmp` before `Order ready`. [walkthrough](../../lab/solutions/ch01/labs.md#lab-1a-the-bakery-order-counter) |
| Lab 1B | Card number `LC-2417`, then branch code `north-wing`. `LC-0000` is a demo card that is turned away. [walkthrough](../../lab/solutions/ch01/labs.md#lab-1b-the-library-card-checker) |

## Key takeaways

A study guide for this chapter. Read it before you move on, and come back to it when a later chapter builds on this one.

### What's important

- **Analyze only what you may.** Work only on software you own or have permission to examine. Every exercise in this course uses only its own practice programs.
- **Work in a VM with snapshots.** Run unfamiliar programs only there, never on a personal or production machine. A snapshot turns every mistake into a two-minute rollback. Take "clean" before the kit build and "kit ready" once it works.
- **Crackmes, authorized analysis and malware analysis differ.** Malware needs an isolated lab, away from your personal network and accounts. This course uses no malware.
- **The kit is portable.** Nothing is installed on Windows. Each launcher sets up its tool from the kit's current folder, so you can move `RE-Portable` later.
- **The build script is safe to rerun.** It skips tools you already have and never deletes anything. `-Force` updates every tool to its latest version.
- **One launcher per tool.** `Ghidra.cmd`, `x64dbg.cmd` (PE32+), `x32dbg.cmd` (PE32), `Devkit.cmd`, `Devkit32.cmd` and `Atlas.cmd` each start one part of the kit, and `Workbench.cmd` starts Ghidra and the debugger side by side.
- **A toolbox around the two main tools.** Ghidra reads the code and x64dbg runs it. The toolbox answers the questions around them faster: what the file is (Detect It Easy), how it is laid out (PE-bear), what text it holds (FLOSS), what it can do (capa), what it touches (Process Monitor), what it has loaded (Process Explorer) and what its bytes are (ImHex). Their answers are clues; the code decides.
- **The practice programs are built with `-O0` and `-s`.** `-O0` keeps the code close to the source. `-s` strips the function names, so you recover them yourself.
- **From a message to the decision.** Text a program prints leads, through its XREF, to the code that prints it. The decision, often a `strcmp` and an `if`, is right next to it.
- **`lab/solutions` holds the spoilers.** Don't open a chapter's folder there until you have finished its exercises or checkpoint.

### What's useful

- **Build the kit.** Run `powershell -ExecutionPolicy Bypass -File .\scripts\Build-PortableRE.ps1 -Destination .\RE-Portable` from the cloned repo. Use a short path with no spaces, such as `C:\RE\reverselearning`.
- **Build the programs.** In the `Devkit.cmd` shell, `make chNN` builds one chapter into `bin/chNN`, `make` builds them all, and `make clean` deletes them.
- **Logs and `/check`.** Every launcher logs to `logs\<name>.log`. Run it with `/check` to run its checks without starting anything, for example `RE-Portable\Ghidra.cmd /check`.
- **Fix the Devkit folder.** If `Devkit.cmd` opens in the wrong place, edit `data\lab-path.txt` or pass the folder: `Devkit.cmd D:\path\to\lab`.
- **Keep your own launcher edits.** Add the line `rem portable-re-lab: keep` to a launcher, and a rebuild leaves it alone.
- **Note Atlas.** `Atlas.cmd` opens your notes at `http://localhost:8765/`. Notes are JSON files in `notes\`, and a rebuild never touches them.
- **The toolbox reference.** [The toolbox](../toolbox.md) lists every tool, how to start it, the question it answers and the chapter that first uses it. In the Devkit shell, every command-line tool in the kit is on the PATH.
- **Ghidra's first route.** New project in `projects\`, File → Import File, analyze with the defaults, Window → Defined Strings, filter, double-click, follow the XREF, read the Decompiler.
- **Predict first.** Write down what you expect before you run or open anything, then check.
- **Read every check in the function.** A program can compare input more than once, and a string in the list can be a trap. Note what each `strcmp` leads to before you test it.
- **When something breaks.** Read the launcher's log, then follow the [troubleshooting guide](../troubleshooting.md). "make: command not found" means you are not in `Devkit.cmd`. "running scripts is disabled" means `-ExecutionPolicy Bypass` was left out.

### The context

This chapter needs nothing before it, and [Chapter 0](00-a-c-refresher.md) is there if your C needs a refresh. It builds the lab that every later chapter runs in, and gives you a first taste of the work with Ghidra. Real reverse engineering starts the same way, with a disposable machine, tools you trust and a way to roll back. [Chapter 2](02-approaching-an-unknown-program.md) turns the route from Exercise 1.6 into a method for any program, Chapters 3 to 6 teach the background the tools assume, and [Chapter 7](07-first-steps-in-ghidra.md) explains Ghidra properly. The snapshot habit matters most later, when the course turns to programs built to resist analysis.

**If you remember one thing:** snapshot first, then build, and read a launcher's log before anything else when it misbehaves.

Next: [Chapter 2: How to approach an unknown program](02-approaching-an-unknown-program.md)
