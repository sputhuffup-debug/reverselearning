# The toolbox

Every program in the kit, what question it answers, how to start it, and the chapter that first uses it. Ghidra and x64dbg do most of the work in this course; the rest of the toolbox answers the questions around them faster. Professional analysts use the same kinds of tools, in about the same order.

The build script installs all of them from their publishers' latest releases (see [Chapter 1](chapters/01-setting-up-the-lab.md#exercise-13-build-the-kit-15-min)). Every launcher logs to `logs\<name>.log` and takes `/check`. Screens and menus change between versions, so treat the descriptions below as a guide, not a promise.

## How the tools fit together

An analysis usually runs in this order. Each step is a stage of the method in [Chapter 2](chapters/02-approaching-an-unknown-program.md).

1. **Identify the file** before opening it in anything that runs it: Detect It Easy names the file type, and the compiler, linker and any packer it has a signature for. PE-bear shows the headers, sections and imports.
2. **Collect text and clues:** FLOSS lists the strings, including ones the program builds or decodes at runtime. capa lists the capabilities it recognizes in the code, such as "read file" or "check for a debugger".
3. **Read the code** in Ghidra: from a string or import to the code that uses it, then rename and retype until it reads like source.
4. **Run it and watch:** x64dbg for the values and paths inside the program; Process Monitor for what it does to the system (files, registry, processes); Process Explorer for its DLLs, memory and threads.
5. **Work with the bytes:** ImHex for raw bytes, patches and file formats; Python for anything you would otherwise do by hand twice.
6. **Write it down** in the Note Atlas as you go, not at the end.

A signature, a capability rule or a string is a **clue**, never proof. Each one becomes a hypothesis, and you confirm it in the code or at runtime.

## The tools

| Tool | Start it with | Question it answers | First used |
| --- | --- | --- | --- |
| **Ghidra** | `Ghidra.cmd` | What does this code do? (disassembler and decompiler) | [Chapter 1](chapters/01-setting-up-the-lab.md), properly in [Chapter 7](chapters/07-first-steps-in-ghidra.md) |
| **x64dbg**, **x32dbg** | `x64dbg.cmd`, `x32dbg.cmd` | What happens when it runs? (debugger) | [Chapter 2](chapters/02-approaching-an-unknown-program.md), properly in [Chapter 8](chapters/08-first-steps-in-x64dbg.md) |
| **Workbench** | `Workbench.cmd` | Ghidra and the debugger side by side on one screen | [Chapter 1](chapters/01-setting-up-the-lab.md) |
| **Detect It Easy** (DIE) | `DIE.cmd`, or `diec program.exe` in the Devkit shell | What is this file? File type, compiler, linker, packer, and entropy per section | [Chapter 1](chapters/01-setting-up-the-lab.md) |
| **PE-bear** | `PE-bear.cmd` | How is the file laid out? Headers, sections, imports and exports in tables | [Chapter 2](chapters/02-approaching-an-unknown-program.md), properly in [Chapter 6](chapters/06-a-program-in-memory.md) and [Chapter 25](chapters/25-the-pe-format-and-the-loader.md) (every header, resources, relocations, TLS) |
| **FLOSS** | `floss program.exe` in the Devkit shell | What text does it contain, including text it builds or decodes at runtime? | [Chapter 2](chapters/02-approaching-an-unknown-program.md) |
| **capa** | `capa program.exe` in the Devkit shell | What can it do? Capabilities recognized from the code | [Chapter 2](chapters/02-approaching-an-unknown-program.md) |
| **Process Monitor** | `ProcMon.cmd` | What does it touch while it runs? Files, registry keys, processes and threads | [Chapter 2](chapters/02-approaching-an-unknown-program.md) |
| **Process Explorer** | `ProcExp.cmd` | Which processes are running, and which DLLs and memory does each one have? | [Chapter 6](chapters/06-a-program-in-memory.md) |
| **ImHex** | `ImHex.cmd` | What are the raw bytes? A hex editor with a data inspector, patterns and file comparison | [Chapter 3](chapters/03-numbers-bytes-and-text.md) |
| **Python** | `python` in the Devkit shell | Arithmetic, decoding and keygens you would otherwise do by hand | [Chapter 3](chapters/03-numbers-bytes-and-text.md) |
| **ScyllaHide** | x64dbg's Plugins menu | Hides the debugger from a program's debugger checks | [Chapter 9](chapters/09-capstone-solve-and-patch-ex3.md) (after the check is beaten by hand) |
| **GCC** (w64devkit) | `make`, `gcc` in the Devkit shell | Builds the practice programs, and baselines to compare with | [Chapter 1](chapters/01-setting-up-the-lab.md) |
| **Note Atlas** | `Atlas.cmd` | Your notes, the calculators, the glossary and this course as a manual | [Chapter 1](chapters/01-setting-up-the-lab.md) |

## In the Devkit shell

`Devkit.cmd` (and `Devkit32.cmd`) open a shell with every command-line tool in the kit on the PATH, so each runs by name from any folder:

| Command | What it is |
| --- | --- |
| `gcc`, `make`, `objdump`, `strings`, `nm` | The w64devkit toolchain (`Devkit32.cmd`: the 32-bit one) |
| `python` | The kit's Python, for keygens, decoders and sums |
| `floss`, `capa`, `diec` | FLOSS, capa and Detect It Easy's command line |
| `imhex` | ImHex's command line: `imhex --help` lists what it can do without its window |
| `Procmon64` | Process Monitor, which also takes command-line options, such as `/Quiet` and `/BackingFile` |
| `java`, `javac` | The kit's JDK, the one Ghidra runs on |
| `analyzeHeadless.bat` | Ghidra without its windows: imports and analyzes programs, and runs scripts, from the command line |
| `Ghidra.cmd`, `x64dbg.cmd`, `x32dbg.cmd`, `PE-bear.cmd`, `DIE.cmd`, `ImHex.cmd`, `ProcMon.cmd`, `ProcExp.cmd`, `Atlas.cmd` | The kit's launchers; most take the full path of a file to open |

The shell is w64devkit's Unix-style shell, so paths can use forward slashes. Type a launcher's name with its `.cmd`. These commands work only in the Devkit shells, not in an ordinary Command Prompt or PowerShell window.

## Detect It Easy

`DIE.cmd` opens the program; drag an `.exe` onto its window. It names the file type (`PE64` for PE32+, `PE32` for 32-bit), the operating system and subsystem (console or GUI), and the compiler, linker and any packer or protector it has a signature for. Its **Entropy** view graphs how random each part of the file looks, which is the fastest check for packing.

In the Devkit shell, `diec program.exe` prints the same findings as text: the file type, then one line per match, such as `Compiler: MinGW` or `Packer: UPX`. When nothing matches it prints `Unknown: Unknown`, which is what the kit's stripped GCC builds often get: DIE's MinGW signature looks for an older linker version or the word `mingw` near the start of `.rdata`, and these programs have neither. `diec --showdatabase` shows where its signature database is and how many signatures it loaded.

A signature matches byte patterns, so it can be wrong or missing: a newer compiler or a custom packer may have none, and a file can be made to look like another compiler's. No match means "nothing it recognizes". Confirm what matters in the headers (`objdump -p` shows the linker version: 2.x is the GNU linker, 14.x Microsoft's) and in the code.

## PE-bear

`PE-bear.cmd` opens a PE file as a tree of its headers, with tabs for the DOS header, the file and optional headers, the **section headers**, **imports**, exports and resources. The section table shows each section's raw (file) and virtual (memory) address and size and its flags, which is the layout [Chapter 6](chapters/06-a-program-in-memory.md) teaches. PE-bear can also edit headers; work on a copy.

## FLOSS

FLOSS (FLARE Obfuscated String Solver) finds strings in four ways:

- **Static strings:** ASCII and UTF-16 text stored in the file, like `strings`, but both encodings at once.
- **Stack strings:** text the code builds one character at a time on the stack.
- **Tight strings:** a variant of stack strings built in a loop.
- **Decoded strings:** text a function decodes at runtime, found by emulating the functions that look like decoders.

In the Devkit shell:

```bash
floss bin/ch02/sample.exe                  # everything: static, stack, tight and decoded strings
floss --only static -- bin/ch02/sample.exe # just the strings stored in the file (fast)
floss -n 6 bin/ch02/sample.exe             # only strings of 6 or more characters
```

The first run of FLOSS (and of capa) takes a few seconds longer while it unpacks itself. Its decoding works by emulation, so it may miss a decoder or produce some noise; a decoded string is a lead to check in Ghidra or x64dbg.

## capa

capa matches the program's code against a library of rules, each describing a capability as a pattern of API calls, constants and instructions. It prints a table of what it found, such as "read file on Windows", "check for debugger via API" or "encode data using XOR", with the matching rule's namespace, and maps some of them to ATT&CK and MBC, the catalogs analysts use to describe behavior.

```bash
capa bin/ch02/sample.exe        # the summary table
capa -v bin/ch02/sample.exe     # also where in the program each match is
capa -vv bin/ch02/sample.exe    # also why each rule matched
```

`-v` gives the addresses of the matches, so you can go straight to the code in Ghidra. For the small course programs, most matches come from the MinGW runtime; the interesting ones are those inside the program's own functions. A capability is a hint, like an import: find the code before you believe it.

## Process Monitor and Process Explorer

Both are Microsoft's Sysinternals tools. The first start of each asks you to accept its license.

**Process Monitor** (`ProcMon.cmd`) records every file, registry, process and thread operation on the machine as it happens, with the process that did it, the result and the call stack. It needs administrator rights, so Windows asks before it starts. The flood of events is the hard part; filter it:

1. Filter → Filter (Ctrl+L): **Process Name** **is** `sample.exe` → **Include** → Add → OK.
2. Clear the display (Ctrl+X), then run the program.
3. Read the events top to bottom: the loader mapping DLLs (Load Image), registry reads the loader makes, then anything the program does itself (CreateFile, ReadFile, RegOpenKey, WriteFile).
4. Stop capturing (Ctrl+E) when you have what you need; it keeps recording everything otherwise.

**Process Explorer** (`ProcExp.cmd`) is a detailed Task Manager. Select a process and press Ctrl+D to list its DLLs in the lower pane (View → Select Columns → DLL tab adds the **Base Address** of each), or Ctrl+H for its handles. Double-click a process for its properties: the command line, the current folder, threads and their stacks, and strings in its memory.

## ImHex

`ImHex.cmd` opens the hex editor; File → Open a file. The left pane shows offsets and bytes, the right the same bytes as text. The **Data Inspector** shows the bytes at the cursor read every common way at once: signed and unsigned integers of 1 to 8 bytes, little- and big-endian, floats, characters and more. That makes it the fastest way to check the byte order and sign work of [Chapter 3](chapters/03-numbers-bytes-and-text.md).

Other features the course uses: **Go to** an offset (Ctrl+G), search for bytes or text (Ctrl+F), bookmarks for regions you understand, a diffing view (in the **View** menu) to compare two files, such as a program and its patched copy, and a **pattern language** that describes a file format and colors its fields, for file formats in a later chapter.

The kit installs ImHex's NoGPU build, which draws without a graphics card, so it works in a VM. Never edit a program you are analyzing in place: copy it first.

## Python

The kit has Python's official embeddable package: the language and its standard library (`struct`, `hashlib`, `binascii` and the rest), without `pip`. Run it from the Devkit shell:

```bash
python                                  # an interactive prompt; exit() to leave
python -c "print(hex(182))"             # one line
python ~/scratch/keygen.py Alice        # a script
```

The course's helpers use only the standard library. Scripts in `lab/solutions` run the same way.

## ScyllaHide

ScyllaHide is an x64dbg plugin that hides the debugger from the checks a program makes for one, such as `IsDebuggerPresent` and the flags in the process's PEB. Open it from x64dbg's **Plugins** menu → ScyllaHide → Options, pick a profile, and restart the program in the debugger.

Beat each check by hand first, as [Chapter 9](chapters/09-capstone-solve-and-patch-ex3.md) does: a plugin that hides the debugger doesn't teach you where the check is, and you need that to explain the program. Use ScyllaHide afterwards, when the checks are known and only in the way.

## Workbench: Ghidra and the debugger side by side

`Workbench.cmd` starts Ghidra and x64dbg and puts them side by side on the main screen, Ghidra on the left and the debugger on the right, as each window appears. Ghidra's CodeBrowser takes the left side when you open a program.

```bat
Workbench.cmd                                  :: Ghidra and x64dbg, in halves
Workbench.cmd C:\RE\reverselearning\lab\bin\ch07\ex1.exe  :: the debugger opens this program (give the full path)
Workbench.cmd /32                              :: x32dbg instead
Workbench.cmd /atlas                           :: also the Note Atlas: three columns
Workbench.cmd /check                           :: checks the parts and the screen, starts nothing
```

Each window is placed once, so you can move or resize it afterwards. Without the launcher, Windows does the same: click a window and press Win+Left or Win+Right, or use Win+Z on Windows 11 for more layouts. On a small screen, close the Ghidra panels you aren't using, so the Listing and the Decompiler get the room.

**Keeping the two tools at the same address.** The debugger loads the program at a different base each run (ASLR), while Ghidra uses the base in the file. [Chapter 8](chapters/08-first-steps-in-x64dbg.md) shows how to match them: work in offsets (RVAs), or rebase Ghidra's program to the debugger's base. Plugins such as ret-sync can make Ghidra follow the debugger automatically; they are not in the kit, because each build of their Ghidra extension supports only one Ghidra version.

## Safety

- Run the tools in the VM, as everything else in the course. Process Monitor's driver and ScyllaHide's hooks change how the system behaves while they run.
- FLOSS and capa are Python programs packed into one `.exe`. Some antivirus products flag files like that; if Windows Defender removes one, restore it from Protection history, or run the build script again.
- All the tools are free. Process Monitor and Process Explorer are covered by the Sysinternals license, which they show on the first start.
