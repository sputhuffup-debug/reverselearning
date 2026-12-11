# Chapter 2: How to approach an unknown program

This chapter teaches a repeatable method for the first hour with a program you know nothing about. You triage it, guess, test the guesses, and write down what you learn. You use the method once on `sample`, with its source in view, and once on `checkpoint`, without it.

Every later chapter uses the same method, up to the final capstone on a program you have never seen. Real reverse engineering goes faster when you follow the same steps every time, and your notes become something another person can check.

**Time:** about 2 hours 15 minutes (35 minutes reading, 1 hour 40 minutes hands-on), plus 1 hour 25 minutes of labs. **Before this chapter:** [Chapter 1](01-setting-up-the-lab.md). **Programs:** `lab/ch02`, built with `make ch02`.

A few terms come up before [Chapter 6](06-a-program-in-memory.md) explains them in full. A **section** is a named block of the file, such as `.text` for code or `.rdata` for read-only data. **Imports** are the functions a program asks Windows to load for it from DLLs. The **IAT** (import address table) is where the loader writes their addresses.

## Why am I learning this?

A program with no source and no documentation can swallow hours if you start reading code at random. Triage tells you what the file is and what it talks about, in minutes. Hypotheses turn those clues into guesses you can test with one run. Notes keep what you know apart from what you guess.

With this method you can face any unknown program, from a crackme to the final capstone, and always know your next step. Another person can also check your work.

**New terms:** [triage](../glossary.md#triage), [Portable Executable](../glossary.md#portable-executable), [PE32+](../glossary.md#pe32), [hypothesis](../glossary.md#hypothesis), [static analysis](../glossary.md#static-analysis), [dynamic analysis](../glossary.md#dynamic-analysis), [packing](../glossary.md#packing), [entropy](../glossary.md#entropy), [baseline](../glossary.md#baseline), [capability](../glossary.md#capability), [decoded string](../glossary.md#decoded-string), [Process Monitor](../glossary.md#process-monitor)

## Warm-up

Two questions on earlier chapters that this one builds on. Answer them from memory before you look anything up: the effort of recalling is what makes it stick, and a miss shows you what to look back at first. [How to study with this course](../how-to-study.md) explains why.

<details><summary>Quiz: Ghidra shows names such as `param_1`, `iVar1` and `local_c`. Why?</summary>

- [ ] The program is damaged
- [x] The compiler dropped the real names, and the decompiler makes up placeholders
- [ ] Ghidra needs a plugin to show the real names

Compiling loses names, types and the shape of the code. The decompiler guesses them back as placeholders, and you rename them as you understand them. Look back: [Chapter 0](00-a-c-refresher.md).

</details>

<details><summary>Quiz: The course programs are built with `-s`. What does that mean for you?</summary>

- [x] The function names are stripped, so you recover them yourself
- [ ] The code is optimized and hard to read
- [ ] The strings are encrypted

`-s` strips the symbol table, so `main` and the other functions have no names. `-O0` is what keeps the code close to the source. Look back: [Chapter 1](01-setting-up-the-lab.md).

</details>

## The method in one page

Each step answers one question and feeds the next.

1. **Record the target.** Name, size and SHA-256 hash, so you know exactly which file your notes describe.
2. **Triage.** What kind of file is it, what does it import, what text does it contain, and is it packed? This takes minutes and needs no deep reading.
3. **Form hypotheses.** Turn the triage findings into guesses you can test: "it reads one line and compares it with a fixed string".
4. **Choose static or dynamic analysis** for each guess, whichever answers it fastest.
5. **Find the code that matters** from strings, imports and cross-references. Ignore the rest.
6. **Read it** top-down or bottom-up, and **name things as you go**.
7. **Keep notes** throughout: what you know, what you guess, and what you checked.

You will loop through steps 3 to 7 many times. A test that fails is useful: it removes a guess and usually suggests the next one.

![The method: record and triage once, then loop through steps 3 to 7](../images/method-loop.svg)

The sections below explain each step. [Exercise 2.1](#exercise-21-the-method-worked-on-sample) then applies them, one by one, to `sample.exe`.

## Triage: what kind of file it is

Start by finding out what the file is, before you open it in any tool that runs it. A Windows program is a **PE** file (Portable Executable). It comes in two kinds:

| Kind | Also called | CPU | Debugger | Ghidra's language |
| --- | --- | --- | --- | --- |
| **PE32** | 32-bit | x86 | `x32dbg.cmd` | `x86:LE:32` |
| **PE32+** | 64-bit | x86-64 | `x64dbg.cmd` | `x86:LE:64` |

Every program in Chapters 1 to 26 is PE32+; Chapter 27 is about 32-bit programs. A 32-bit program won't open in x64dbg; use x32dbg instead, which has the same layout and keys.

Four quick ways to tell:

- **Detect It Easy** answers first, and says more: `DIE.cmd` (drag the file onto it), or `diec program.exe` in the Devkit shell. It prints `PE64` for PE32+ or `PE32`, and the compiler, linker and any packer it has a **signature** for, or `Unknown` when none matches. A signature is a byte pattern, so a match is a strong clue, not proof, and no match proves nothing.
- In the Devkit shell, `objdump -f program.exe` prints `file format pei-x86-64` for PE32+ and `pei-i386` for PE32.
- In Ghidra, the import dialog shows the detected format and language before you click OK.
- A PE file starts with the bytes `4D 5A` (`MZ`). If it doesn't, it is not a Windows program, whatever its name says.

Also note whether it is a console program or a window program, and whether it is an `.exe` or a `.dll`. A DLL has no `main` to find; you start from its exports instead, as [Chapter 26](26-dlls-and-the-windows-api.md) shows.

<details><summary>Quiz: `objdump -f` prints `file format pei-i386`. Which debugger do you open the program in?</summary>

- [ ] x64dbg
- [x] x32dbg
- [ ] Either one

`pei-i386` means PE32, a 32-bit program. x64dbg only debugs 64-bit (PE32+) programs; x32dbg has the same layout and keys for 32-bit ones.

</details>

## Triage: sections

The section list tells you how the file is laid out and whether anything looks unusual. `objdump -h program.exe` prints it in the Devkit shell. In Ghidra, Window → Memory Map shows the same list with R, W and X flags. **PE-bear** (`PE-bear.cmd`) shows it as a table under **Section Hdrs**, with each section's size in the file and in memory side by side, and Detect It Easy's **Entropy** view graphs how random each section's bytes are.

A normal MinGW program has `.text`, `.data`, `.rdata`, `.pdata`, `.xdata`, `.bss`, `.idata`, `.tls` and `.reloc`, and some compiler versions add `.CRT`. [Sections](06-a-program-in-memory.md#sections) in Chapter 6 says what each one holds. Things that should make you look closer:

- Section names you don't recognize, such as `UPX0` and `UPX1`, or random names.
- A section that is both writable and executable. Normal code is R X, and normal data is R W.
- A section with a large size in memory but zero bytes in the file, apart from `.bss`.
- A program entry point outside `.text`. `objdump -f` prints it as the start address.

## Triage: imports

Imports are the Windows and C library functions a program asks the loader for. Stripping a program removes its own function names but not its imports, because the loader needs them. [Imports and the IAT](06-a-program-in-memory.md#imports-and-the-iat) in Chapter 6 explains why.

`objdump -p program.exe` lists them under each `DLL Name`. PE-bear's **Imports** tab shows the same list as a table, one DLL at a time. In Ghidra, open Symbol Tree → Imports. In x64dbg, calls through the IAT show the function's name in the disassembly.

Read the list in two passes. First set aside the runtime noise. Every MinGW program imports these, whatever it does:

- From `KERNEL32.dll`: `DeleteCriticalSection`, `EnterCriticalSection`, `TlsGetValue`, `Sleep`, `SetUnhandledExceptionFilter`, `VirtualProtect`, `VirtualQuery` and a few more.
- From the C runtime (`msvcrt.dll` or a `ucrt` DLL): `__getmainargs`, `_initterm`, `malloc`, `free`, `exit` and similar.

When you can, build a **baseline**: a program that does almost nothing, built with the same compiler. Its imports are the noise, so anything the target imports beyond them is the target's own. [Step 4](#step-4-imports-and-capabilities-7-min) of Exercise 2.1 does this.

Then look at what is left and ask what each function suggests:

| Imports | Suggest |
| --- | --- |
| `fgets`, `scanf`, `ReadConsoleA` | Reads input from the user |
| `strcmp`, `strncmp`, `memcmp` | Compares input with something |
| `strtol`, `atoi`, `sscanf` | Turns text into a number |
| `strchr`, `strtok`, `strstr` | Splits or searches text |
| `CreateFileW`, `ReadFile`, `WriteFile` | Works with files |
| `RegOpenKeyExW`, `RegQueryValueExW` | Reads the registry |
| `IsDebuggerPresent`, `CheckRemoteDebuggerPresent` | Looks for a debugger |
| `LoadLibraryA`, `GetProcAddress` | Finds more functions at runtime |

An import is a hint, not proof. `VirtualProtect` in a MinGW program is startup code, not something your target chose. Mark import-based ideas as guesses until you find the call that uses them.

<details><summary>Quiz: Which of these imports tells you most about what a MinGW program itself does?</summary>

- [ ] `DeleteCriticalSection`
- [ ] `TlsGetValue`
- [x] `strcmp`
- [ ] `VirtualQuery`

The other three are imported by every MinGW program for its runtime: noise. `strcmp` suggests the program compares input with something. Still a hint, not proof, until you find the call that uses it.

</details>

## Triage: strings

Strings are the cheapest clue there is. Messages, prompts, format strings and file names tell you what a program talks about.

In Ghidra, Window → Defined Strings lists them. In the Devkit shell, `strings -n 6 program.exe` prints every run of 6 or more printable characters. **FLOSS** does both encodings at once and goes further: `floss program.exe` prints the static strings (ASCII and UTF-16), then **stack strings** the code builds a character at a time, and **decoded strings** it recovers by emulating functions that look like decoders. `floss --only static -- program.exe` is the quick version.

Most of the output is runtime noise: MinGW error messages, section names and short random runs from code bytes. The program's own strings usually sit together near the start of `.rdata`. Look for:

- Prompts and results: "Enter password:", "Access denied.".
- Format strings with `%d`, `%s` or `%x`: they show what gets printed and as what type.
- Words that look like answers. Treat them as candidates and test them; a program can carry a decoy.

What is missing matters too. If you know the program prints "Access granted!" but no string says so, the text is hidden or built at runtime. The `ex3` program in [Chapter 9](09-capstone-solve-and-patch-ex3.md) hides its key this way. FLOSS's stack and decoded strings sometimes recover such text; when they do, it is a lead to the decoder, which you still find and read.

## Triage: capabilities

**capa** reads the code and reports what it can do, as a table of **capabilities** such as "read file on Windows", "check for debugger via API" or "encode data using XOR". Each comes from a rule: a pattern of API calls, constants and instructions that usually means that behavior. In the Devkit shell, `capa program.exe` prints the table, and `capa -v program.exe` also gives the address of each match, so you can go straight to the code in Ghidra.

Treat a capability like an import: a hint about where to look, not proof. In a small MinGW program, many matches come from the runtime's startup code. The ones inside the program's own functions are the ones that matter, and capa can miss behavior its rules don't describe.

## Triage: signs of packing

A **packed** program stores its real code compressed or encrypted and unpacks it when it runs. Static analysis of a packed file shows only the unpacker. The signs are usually obvious together:

- **Few imports.** Often only `LoadLibraryA`, `GetProcAddress`, `VirtualAlloc` and `VirtualProtect`, because the real list is rebuilt at runtime.
- **Few readable strings**, even though the program prints messages when it runs.
- **Odd sections**, as listed under [Triage: sections](#triage-sections).
- **A packer signature.** Detect It Easy names common packers, such as UPX, outright. No signature doesn't mean not packed: a custom packer has none.
- **High entropy.** Entropy measures how random a section's bytes look, from 0 to 8 bits per byte. Machine code is usually 5 to 6.5, text and tables lower, and compressed or encrypted data close to 8.
- **Few functions in Ghidra** after analysis, and a decompiler that shows nonsense for most of them.

None of the course's programs so far is packed. Check anyway, so that the check becomes a habit. A later chapter covers unpacking.

<details><summary>Quiz: Which of these, together, suggest a packed program?</summary>

- [x] Very few imports, such as `LoadLibraryA` and `GetProcAddress`
- [x] A section whose entropy is close to 8
- [ ] Lots of readable messages in the strings
- [x] Sections named `UPX0` and `UPX1`
- [ ] A `.reloc` section

A packed program rebuilds its imports at runtime, stores compressed or encrypted data (high entropy) and often has odd section names. Readable messages and a `.reloc` section are normal in any program.

</details>

## Form hypotheses

A **hypothesis** is a guess precise enough to test. "It checks a password" is too vague; "it compares the whole input line with the string `hunter2-ghidra`" can be tested in one run.

Write each one down with the evidence behind it and the test that would confirm or refute it:

```
H1  input is "key=value"     evidence: "Bad format: expected key=value.", strchr import
    test: run with "abc" and with "a=b"; expect different messages
```

Prefer the test that is cheapest and most decisive. Running a program with a guessed input takes seconds. Reading a long function takes much longer, so save it for guesses that a quick run can't settle.

## Static or dynamic?

**Static analysis** reads the program without running it: Ghidra, `objdump`, FLOSS, capa. **Dynamic analysis** runs it and watches: x64dbg inside the program, Process Monitor at the system around it, or just running it with chosen inputs. Each answers some questions better.

| Question | Usually faster |
| --- | --- |
| What does this function do in general? | Static: read the decompiler |
| What value does this argument have right now? | Dynamic: break on the call and read the register |
| What text is hidden and decoded at runtime? | Dynamic: break after the decoder and read memory |
| What do all the paths through this code do? | Static: a run shows only one path |
| Is my guess about the input right? | Dynamic: run it with that input |
| Which files or registry keys does it touch? | Dynamic: run it under Process Monitor |

Switch between them often. A typical loop: find a call in Ghidra, break on it in x64dbg and read the arguments. Then go back to Ghidra and rename what you learned.

Only run programs you trust in your VM; the course programs are safe by design.

<details><summary>Quiz: You want to know which string `strcmp` receives as its second argument when the program runs. Static or dynamic?</summary>

- [ ] Static: read it in the decompiler
- [x] Dynamic: break on the call in x64dbg and follow RDX

A value at a moment in a run is a dynamic question: pause on the `call` and read RDX, the second argument on Windows x64. Static analysis is better for "what does this function do in general".

</details>

## Find the code that matters

A small MinGW program has a few hundred functions, and almost all of them are runtime. You want the handful that do the program's work. Find them from the clues triage gave you, not by reading from the entry point.

- **From a string.** Find a message in Defined Strings, then References → Show References to (Ctrl+Shift+F) to reach the code that prints it. The decision is usually just before.
- **From an import.** Select the import in the Symbol Tree and show references to it. Every call to `strcmp` is a candidate check.
- **From a breakpoint.** In x64dbg, set a breakpoint on the call to an interesting import and run. See where it stops and with what arguments.
- **From the output.** Run it, note the exact text it prints, and search for that text.

In a stripped program `main` has a name like `FUN_140001450`. Find it from a string it uses, and rename it at once.

## Top-down or bottom-up

**Top-down** starts at a high level, such as `main`, and reads its outline. Which functions does it call, in what order, and what does it do with their results? You don't open the callees until you need to. Use it to get the shape of a program fast.

**Bottom-up** starts at a small, interesting piece, such as one `strcmp` call or one loop, and works out to its callers. Use it when a clue points straight at the code that matters.

Most analyses mix the two. Find a clue bottom-up, then read its function top-down. A callee you haven't read gets a temporary name from what you can see at the call, such as `maybe_check_input`.

## Name things as you go

Renaming is how unreadable code becomes readable. Rename as soon as you have a reason, even a weak one. Use a convention, so that the name also says how sure you are.

Copy this table into your notes; you will use it all course.

| What | Convention | Example |
| --- | --- | --- |
| Function you understand | verb and noun, lower case with underscores | `check_key`, `parse_line` |
| Function you only guess at | prefix `maybe_` | `maybe_decode` |
| Function you skipped | prefix `lib_` if it looks like runtime code | `lib_printf_impl` |
| Global variable | prefix `g_` | `g_secret`, `g_tries` |
| Local variable | what it holds | `input`, `len`, `i` |
| Constant you recognize | a comment with its meaning | `; 0x3d = '='` |

Drop the `maybe_` once a test confirms the guess. Use the same names in Ghidra (press `L`) and in x64dbg (press `:` for a label), so your notes match both tools.

## Keep notes

Notes are what you hand in, and what lets you stop and pick up later. Keep three kinds of statement apart:

- **Known:** you checked it, and you say how. "`main` is at offset `0x14d4`; found from the "Config line: " xref."
- **Guessed:** you believe it but haven't tested it. "`FUN_140001600` probably decodes the key; it XORs bytes in a loop."
- **Checked and wrong:** a guess you tested and refuted. Keep these; they stop you testing the same idea twice.

Record addresses as offsets from the image base, because those don't change between runs or tools. [ASLR: why x64dbg's addresses differ](06-a-program-in-memory.md#aslr-why-x64dbgs-addresses-differ) in Chapter 6 explains why.

The course's [analysis notes template](../templates/analysis-notes.md) has a place for each of these. Copy it once per program. Its parts follow the method:

| Part | What goes in it |
| --- | --- |
| Target | File, size, SHA-256, date and analyst, and the goal you were given |
| Triage | Kind, sections, packed or not, the imports and strings that matter, and the first run |
| Functions | Offset, name, purpose, confidence (known or guess) and how you know |
| Hypotheses | Each guess with its evidence, its test and the result: confirmed, refuted or open |
| Answer | The answer and the shortest way to show it is right |
| Open questions | Anything you saw but didn't explain |

### Notes in the Note Atlas

The kit's **Note Atlas** (`Atlas.cmd`, from [Chapter 1](01-setting-up-the-lab.md)) holds the same parts in your browser, one page per program, saved as you type. It adds a few things a text file can't do:

- **Read the file** fills in the size, the SHA-256, the kind, the sections (with permissions and entropy) and the imports from the `.exe`. **Pick strings** lists every string in the file so you tick the ones that matter. Do Steps 2 to 5 below by hand first, then compare.
- The Triage part has a place for each tool's finding: **Identified as** (Detect It Easy), **Capabilities** (capa), stack and decoded strings (FLOSS) and **What it touches** (Process Monitor).
- Type an address as Ghidra shows it, such as `0x1400014d4`, and the Atlas stores the RVA (offset from the image base) `0x14d4`.
- **Evidence** records keep what you saw (an instruction, a register value, an output) apart from what you think it means. Link each one to the hypothesis or function it **supports** or **contradicts**.
- A function's **confidence** has three levels that match "known" and "guessed" above: *hypothesis* (a guess), *supported* (evidence backs it), *verified* (you tested it). **Revise** changes a conclusion and keeps the old one, with the reason.
- The **Guide** tab walks you through this chapter's method in seven steps with checklists; turn it on when you create a program, and leave it whenever you like. The **Connections** tab shows how your strings, functions, branches, hypotheses and evidence link up.
- **Address map** lists every RVA in your notes in order, with its section. **Search** looks through all your programs at once.
- **Export .md** writes the notes in the template's layout, to hand in or keep beside the program.

Use the Atlas or the template, whichever you prefer; the checkpoints ask for the same parts either way.

## Exercise 2.1: The method, worked on sample

This exercise applies each step of the method to `sample.exe`, and shows what each step finds (50 min). The source, [lab/ch02/sample.c](../../lab/ch02/sample.c), is open, so you can check every finding against it. Follow along in your own Devkit shell, Ghidra and x64dbg, and fill in a notes file as you go.

In the Note Atlas, click **New program**, name it `sample` and set the chapter to 2. To use the template instead: the Devkit shell starts in the repo's `lab` folder, so the template is one folder up:

```bash
mkdir -p ~/notes && cp ../docs/templates/analysis-notes.md ~/notes/sample.md
```

The output below comes from a MinGW GCC 13 build, except where it says otherwise. The kit's GCC may be newer, so sizes, hashes and addresses will differ; the findings won't.

### Step 1: Record the target (2 min)

```bash
ls -l bin/ch02/sample.exe
sha256sum bin/ch02/sample.exe
```

Write the size and the hash in the Target table. The goal for `sample` is "find a config line it accepts".

**Why it matters.** A rebuild makes a new file. The hash ties your notes to the exact file you analyzed.

### Step 2: What kind of file it is (5 min)

```bash
objdump -f bin/ch02/sample.exe
```

```
bin/ch02/sample.exe:     file format pei-x86-64
architecture: i386:x86-64, flags 0x00000103:
HAS_RELOC, EXEC_P, D_PAGED
start address 0x0000000140001410
```

The start address, and later the section sizes and addresses, depend on the compiler build; yours may differ from the ones shown here.

`pei-x86-64` means PE32+, so it goes in x64dbg, not x32dbg. The start address is the entry point, MinGW's startup code, and it is inside `.text` (next step). It is a console program: it ran in the shell and printed text.

Now ask Detect It Easy the same question:

```bash
diec bin/ch02/sample.exe
```

With the kit's compiler, that may be all it says:

```
PE64
    Unknown: Unknown
```

`PE64` agrees with `objdump`: a 64-bit PE file. But Detect It Easy names no compiler, although you know GCC built `sample`. Its signature for MinGW looks for an older linker version, or the word `mingw` near the start of `.rdata`, and a stripped program from the kit's newer GCC has neither. Older or unstripped builds often do match, and then DIE prints lines such as `Compiler: MinGW` and `Linker: GNU linker ld`.

This is the lesson about signatures in small: **no match means "nothing it recognizes", not "nothing there"**. Check what you can by hand. The linker leaves its version in the header:

```bash
objdump -p bin/ch02/sample.exe | grep -i linkerversion
```

`MajorLinkerVersion` is 2, which is the GNU linker from binutils (Microsoft's linker writes 14). So a GNU toolchain built it, which tells you what runtime noise to expect in the imports and functions. Write "PE32+, console" under Kind, and "DIE: no compiler signature; linker 2.x, GNU ld" under Identified as.

**Background:** [Triage: what kind of file it is](#triage-what-kind-of-file-it-is).

### Step 3: Sections and packing (7 min)

```bash
objdump -h bin/ch02/sample.exe
```

This is the output from the kit's own compiler (w64devkit, GCC 16.2):

```
Idx Name          Size      VMA               LMA               File off  Algn
  0 .text         00007c70  0000000140001000  0000000140001000  00000400  2**4
                  CONTENTS, ALLOC, LOAD, READONLY, CODE
  1 .data         00000120  0000000140009000  0000000140009000  00008200  2**4
                  CONTENTS, ALLOC, LOAD, DATA
  2 .rdata        00000fc8  000000014000a000  000000014000a000  00008400  2**4
                  CONTENTS, ALLOC, LOAD, READONLY, DATA
  3 .pdata        00000474  000000014000b000  000000014000b000  00009400  2**2
                  CONTENTS, ALLOC, LOAD, READONLY, DATA
  4 .xdata        000003e8  000000014000c000  000000014000c000  00009a00  2**2
                  CONTENTS, ALLOC, LOAD, READONLY, DATA
  5 .bss          00000b90  000000014000d000  000000014000d000  00000000  2**4
                  ALLOC
  6 .idata        000007a8  000000014000e000  000000014000e000  00009e00  2**2
                  CONTENTS, ALLOC, LOAD, READONLY, DATA
  7 .tls          00000010  000000014000f000  000000014000f000  0000a600  2**2
                  CONTENTS, ALLOC, LOAD, DATA
  8 .reloc        00000078  0000000140010000  0000000140010000  0000a800  2**2
                  CONTENTS, LOAD, READONLY, DATA
```

All nine are the usual MinGW sections. Some MinGW builds add a tenth, `.CRT`, a small table of startup routines; whether it appears depends on the compiler version, and both are normal. Sizes and addresses also vary between compiler builds.

Only `.bss` has no `CONTENTS`, so it takes no bytes in the file, which is normal. `CODE` appears only on `.text`, and `.text`, `.rdata`, `.pdata`, `.xdata`, `.idata` and `.reloc` are `READONLY`. The only writable sections are `.data`, `.bss` and `.tls`, and none of them is code.

The entry point (Step 2's start address) is inside `.text`, which runs from `0x140001000` to `0x140001000` plus its size: `0x140008c70` in this build.

In Ghidra, the same list is in Window → Memory Map, after the import in Step 7. Check its flags there: `.text` is R X, and no section is both W and X.

Open the file in `PE-bear.cmd` too (File → Load PEs, or drag it in) and choose **Section Hdrs**. The same nine sections are in a table: the raw address and size (in the file) next to the virtual address and size (in memory), and the characteristics, which hold the R, W and X flags. `.bss` has a raw size of 0. Then drag the file onto `DIE.cmd` and open its **Entropy** view: no section comes close to 8.

Verdict for the notes: **not packed**. The sections are normal, and Steps 4 and 5 find a normal import list and readable strings.

**Background:** [Triage: sections](#triage-sections), [Triage: signs of packing](#triage-signs-of-packing).

### Step 4: Imports and capabilities (7 min)

```bash
objdump -p bin/ch02/sample.exe | sed -n '/Import Tables/,/Function Table/p'
```

`objdump -p` prints all the PE headers; the `sed` keeps only the import tables. Each DLL starts with a `DLL Name:` line, followed by one line per function.

The list has two DLLs, `KERNEL32.dll` and `msvcrt.dll`, and about 50 functions. Most are MinGW runtime: `DeleteCriticalSection`, `TlsGetValue`, `VirtualProtect`, `__getmainargs`, `_initterm`, `malloc` and the like.

Some names, such as `strlen` and `memset`, could belong to the program or to the runtime. The surest first pass is a **baseline**: build a program that does almost nothing, and remove its imports from the list.

```bash
mkdir -p ~/scratch
printf '#include <stdio.h>\nint main(void) { printf("hi"); return 0; }\n' > ~/scratch/base.c
gcc -O0 -s ~/scratch/base.c -o ~/scratch/base.exe
imports() { objdump -p "$1" | sed -n '/Import Tables/,/Function Table/p' | awk '/DLL Name:/ { on = 1; next } on && $1 ~ /^[0-9a-f]+$/ && $NF !~ /^[0-9a-f]+$/ { print $NF }' | sort; }
imports ~/scratch/base.exe > ~/scratch/base.txt
imports bin/ch02/sample.exe > ~/scratch/sample.txt
comm -13 ~/scratch/base.txt ~/scratch/sample.txt
```

The `imports` function prints one function name per line, and `comm -13` keeps the lines found only in the second file. It takes the last word of each import line rather than a fixed column, because different `objdump` versions print a different number of columns before the name.

If it prints nothing, run `objdump -p bin/ch02/sample.exe | sed -n '/DLL Name: msvcrt/,+5p'` and look at what the import lines contain. The baseline calls `printf` because MinGW's own `printf` brings imports of its own.

In the second pass, the five names left say what the program does:

| Import | Suggests |
| --- | --- |
| `fgets` | Reads a line of input |
| `puts` | Prints a line |
| `strchr` | Looks for one character in a string |
| `strcmp` | Compares two strings exactly |
| `strcspn` | Measures up to a set of characters, often to cut the newline |

There are no file, registry, network or debugger-check imports. `printf` is not imported at all, because MinGW links its own copy into the program. Keep `~/scratch/base.txt`; it works for the checkpoint too.

PE-bear's **Imports** tab shows the same two DLLs and their functions, without the baseline. Then ask capa what the code can do:

```bash
capa bin/ch02/sample.exe
```

It takes up to a minute. The table at the end lists the capabilities it recognized; for `sample`, expect a short list, and some entries that come from the MinGW startup code rather than `main`. Look for anything about files, the registry, the network or debuggers: there is none, which agrees with the imports. `capa -v` shows where each match is, if you want to check one in Step 7.

**Background:** [Triage: imports](#triage-imports), [Triage: capabilities](#triage-capabilities), [Imports and the IAT](06-a-program-in-memory.md#imports-and-the-iat).

### Step 5: Strings (5 min)

```bash
strings -n 6 bin/ch02/sample.exe | head -100
```

About 180 lines come out, and most are noise from code bytes and the runtime. The program's own strings sit together, in this order:

```
Config line: 
Bad format: expected key=value.
channel
Unknown key.
stable
Config OK: channel is stable.
Config rejected.
```

In Ghidra, Window → Defined Strings shows the same strings with their addresses in `.rdata`. String literals are stored in about the order the code uses them, so this list is a rough outline of `main`.

FLOSS finds the same strings, plus any the program builds at runtime:

```bash
floss bin/ch02/sample.exe | less
```

Its output has a part for each kind: static strings (ASCII, then UTF-16LE), stack strings, tight strings and decoded strings. For `sample`, the static part holds the seven lines above among the runtime noise, and the other three parts are empty: nothing is hidden. Press `q` to leave `less`. A program that hides its text, such as `ex3` in Chapter 9, is where the other parts matter.

**Background:** [Triage: strings](#triage-strings), [Text in a dump](03-numbers-bytes-and-text.md#text-in-a-dump).

### Step 6: Hypotheses, then a test (7 min)

From Steps 4 and 5, write the hypotheses with their evidence and the cheapest test:

| # | Hypothesis | Evidence | Test |
| --- | --- | --- | --- |
| H1 | Input is one `key=value` line | "Bad format: expected key=value.", `fgets`, `strchr` | Run with `stable`: expect "Bad format" |
| H2 | The key must be `channel` | `channel` next to "Unknown key.", `strcmp` | Run with `mode=stable`: expect "Unknown key." |
| H3 | The value must be `stable` | `stable` next to "Config OK", "channel is stable" | Run with `channel=beta`, then `channel=stable` |

Running is the cheapest test. In the Devkit shell, `echo` sends a line to the program, and `echo $?` prints its exit code:

```bash
echo stable | ./bin/ch02/sample.exe; echo $?
echo mode=stable | ./bin/ch02/sample.exe; echo $?
echo channel=beta | ./bin/ch02/sample.exe; echo $?
echo channel=stable | ./bin/ch02/sample.exe; echo $?
```

Each run gives the message the hypothesis predicted. The last prints "Config OK: channel is stable." with exit code 0, so the candidate answer is `channel=stable`. Mark H1 to H3 confirmed by running, and record the four exit codes.

**What it touches.** One more run shows what the program does to the system. Start `ProcMon.cmd` (Windows asks for administrator rights), then:

1. Filter → Filter (Ctrl+L). Set **Process Name** **is** `sample.exe` → **Include**, click Add, then OK.
2. Clear the display (Ctrl+X). In the Devkit shell, run `echo channel=stable | ./bin/ch02/sample.exe`.
3. Back in Process Monitor, stop capturing (Ctrl+E) and read the events from the top.

You see the process start, the loader mapping DLLs (Load Image: `ntdll.dll`, `kernel32.dll`, `msvcrt.dll` and others), some registry reads the loader makes for every program, and the process exit. There is no file the program opens and no registry key it writes. That confirms the triage from the other side: `sample` only reads input and prints.

**Why it matters.** Four runs settled three hypotheses in under a minute, and one run under Process Monitor showed nothing else is going on. A run only shows what happens, though, not why. Steps 7 and 8 find the code and check that nothing else decides the result.

**Background:** [Form hypotheses](#form-hypotheses), [Static or dynamic?](#static-or-dynamic).

### Step 7: Find and read the code in Ghidra (10 min)

1. Start `Ghidra.cmd`, create a project in the kit's `projects` folder (File → New Project → Non-Shared), and drag `sample.exe` in. The import dialog shows the format, Portable Executable, and the language, `x86:LE:64`.
2. Double-click the program, click Yes to analyze, and wait for the progress bar at the bottom right to finish.
3. Open Window → Defined Strings, find "Config line: ", and follow its reference (Ctrl+Shift+F) to the code that uses it.
4. That function is `main`. Press `L` and rename it. Read it top-down in the decompiler: one `fgets`, one `strchr`, two `strcmp` calls, and a `puts` per outcome.
5. Rename the locals as you learn them: the 64-byte buffer to `line`, the result of `strchr` to `eq`. Add a comment on `0x3d`: it is `'='`.

After renaming, the decompiler shows something like this:

```c
  printf("Config line: ");
  pFVar1 = (FILE *)(*(code *)PTR_FUN_1400080b0)(0);
  pcVar2 = fgets(line,0x40,pFVar1);
  if (pcVar2 == (char *)0x0) {
    return 2;
  }
  sVar3 = strcspn(line,"\r\n");
  line[sVar3] = '\0';
  eq = strchr(line,0x3d);
  if (eq == (char *)0x0) {
    puts("Bad format: expected key=value.");
    return 2;
  }
  *eq = '\0';
  iVar4 = strcmp(line,"channel");
  if (iVar4 != 0) {
    puts("Unknown key.");
    return 1;
  }
  iVar4 = strcmp(eq + 1,"stable");
  ...
```

`*eq = '\0'` is the step no run could show. It overwrites the `=` with a zero byte, so `line` now ends after the key, and `eq + 1` is the value. That explains why both `strcmp` calls compare whole strings.

Write `main` in your Functions table with its offset, "known", and "xref from Config line:".

**What you should see.** Names, casts and the order of the branches vary. The locals start as names like `local_58` and `local_10`. The call through `PTR_FUN_...` gets `stdin`, as [Getting stdin](10-the-stack-and-calling-convention.md#getting-stdin) in Chapter 10 explains.

**Background:** [Find the code that matters](#find-the-code-that-matters), [Locals and how Ghidra names them](10-the-stack-and-calling-convention.md#locals-and-how-ghidra-names-them).

### Step 8: Confirm it in x64dbg (5 min)

1. Start `x64dbg.cmd`, File → Open `sample.exe`, and press F9 once to pass the system breakpoint.
2. Right-click in the disassembly → Search for → Current Module → String references. Double-click "Config OK: channel is stable.".
3. Scroll up to the nearest `call` to `strcmp`, the second of the two, and press F2 on it.
4. Press F9 and type `channel=beta` in the program's console window.
5. When it stops, right-click RCX → Follow in Dump, then do the same for RDX.

On Windows x64, a function's first argument arrives in RCX and its second in RDX. RCX points at `beta` and RDX at `stable`. Scroll the dump back 8 bytes from RCX to see the whole input buffer:

```
63 68 61 6E 6E 65 6C 00 62 65 74 61 00     channel.beta.
```

The `=` (`3D`) has become `00`, just as the decompiler said. The value alone is compared with `stable`, which confirms H3 from inside the program.

**Background:** [The Windows x64 calling convention](10-the-stack-and-calling-convention.md#the-windows-x64-calling-convention), [Little-endian byte order](03-numbers-bytes-and-text.md#little-endian-byte-order).

**If it doesn't match.** If the program seems frozen after F9, it is waiting for input. Its console window may be behind x64dbg.

### Step 9: Finish the notes (2 min)

Fill in the Answer with the run that proves it. Under Open questions, note anything you saw but didn't explain. For `sample`, that might be the first call in `main`, which [Chapter 5](05-reading-assembly.md#patterns-youll-see-a-lot) identifies.

Check your notes against the template: every claim marked known or guessed, and every known claim saying how you checked it. In the Note Atlas, the **Report** tab shows the notes laid out like the template.

## Checkpoint

Triage and solve `checkpoint.exe` without its source, using only the method (45 min). Work alone, and don't open `lab/solutions/ch02` until you have an answer or the time is up.

```bash
cp ../docs/templates/analysis-notes.md ~/notes/checkpoint.md
```

**Goal:** find the input that makes `bin/ch02/checkpoint.exe` print a success message and exit with code 0.

**Deliverable:** your filled-in `checkpoint.md`. It needs the Target and Triage sections and at least three hypotheses with their tests and results. It also needs `main` in the Functions table, and the answer with the run that shows it.

Suggested timing:

| Minutes | Step |
| --- | --- |
| 0–5 | Record the target. Run it three times with different inputs, and note each output and exit code |
| 5–15 | Triage: `diec`, sections, imports, `floss` and `capa` |
| 15–20 | Write your hypotheses, each with its evidence and a test |
| 20–40 | Test them: runs first, then Ghidra or x64dbg for what a run can't settle |
| 40–45 | Finish the notes and the answer |

**Why it matters.** This is the method without a safety net. In every later chapter, and in the final capstone, you start from a program like this one.

**If you get stuck.**

- Test every candidate string you find, and write down what each one does, including its exit code. A refuted guess is a result.
- Ask what each import that is left after the first pass would be used for here.
- Find the code that prints the success message, then look just above it for the decision.
- Constants in Ghidra are usually shown in hex. Right-click one to see it in decimal.

Hints in order, and a model write-up, are in [lab/solutions/ch02/checkpoint.md](../../lab/solutions/ch02/checkpoint.md), which contains spoilers.

## Labs

Two labs put this chapter to work on new programs. Build them with `make ch02`. Treat both as unknown programs: their sources are in `lab/ch02`, but leave them closed and work from the `.exe` with the method.

### Lab 2A: The bus ticket validator (40 min)

The validator on a city bus rejects tickets, and the depot has lost its manual. Drivers want to know which ticket codes this bus accepts, so they can tell passengers what to buy. You have the validator's program and nothing else.

**Program:** `bin/ch02/ticket.exe`.

**Goal:** find every ticket code the validator accepts. A run proves one code works; the full set needs the code that decides.

**Hand in:** a notes file with the Target and Triage parts (the imports and strings that matter), at least three hypotheses with their tests and results, `main` in the Functions table, and the full list of accepted codes with the decompiled line that proves it.

Keep your notes in the Note Atlas (`Atlas.cmd`) with guided analysis on.

<details><summary>Hint 1</summary>

Do Steps 1 to 5 of Exercise 2.1 on `ticket.exe`. Reuse `~/scratch/base.txt` to remove the runtime imports. Which of the imports left over turns text into a number?

</details>

<details><summary>Hint 2</summary>

One string tells you the input's format. Two others look like route names. Write one hypothesis for the format and one for each route.

</details>

<details><summary>Hint 3</summary>

Test the cheapest way: one run per hypothesis, with `echo ... | ./bin/ch02/ticket.exe; echo $?`. Record every message and exit code. The validator has four different exit codes.

</details>

<details><summary>Hint 4</summary>

Once one code works, find the code that prints "Zone out of range for this route." in Ghidra. The test right above it decides which zones pass.

</details>

<details><summary>Hint 5</summary>

The decompiler may write a test backwards, such as `3 < x` for `x > 3`, and join two tests with `||`. Read each half on its own, then ask which numbers pass both.

</details>

**Done when:** every code on your list prints "Ticket valid" with exit code 0, a code one step outside your range prints "Zone out of range for this route." with exit code 1, and your notes give the decompiled test.

### Lab 2B: The museum audio-guide PIN (45 min)

A museum's audio guide asks for the exhibit number, then a PIN printed on a card at that exhibit. A visitor standing at exhibit 12 has lost the card. The museum wants the PIN for exhibit 12, and the rule behind it, so staff can answer the next visitor too.

**Program:** `bin/ch02/audioguide.exe`. It reads two lines; send both with `printf '12\n1234\n' | ./bin/ch02/audioguide.exe; echo $?`.

**Goal:** find the PIN for exhibit 12, and the rule that gives the PIN for any exhibit.

**Hand in:** your notes (Target, Triage, hypotheses with their tests, `main` in the Functions table), the PIN for exhibit 12, and the rule, checked on one more exhibit of your choice.

Keep your notes in the Note Atlas (`Atlas.cmd`) with guided analysis on.

<details><summary>Hint 1</summary>

One string looks like a master PIN. Test it and record what happens. Then ask what the program's number-reading import means for the real PIN.

</details>

<details><summary>Hint 2</summary>

Find the code that prints "Now playing the tour" and read the compare right above it. It uses the exhibit number, and its constant is in hex.

</details>

**Done when:** exhibit `12` with your PIN prints "Now playing the tour for exhibit 12." with exit code 0, and your rule gives a working PIN for another exhibit from 1 to 40.

## Check yourself

1. `objdump -f` prints `file format pei-i386`. Which debugger do you open the program in, and why?
2. A program's imports include `DeleteCriticalSection`, `TlsGetValue`, `fgets`, `strtol` and `puts`. Which of these tell you something about what it does, and what?
3. A program has three sections named `UPX0`, `UPX1` and `.rsrc`, and imports six functions. What do you suspect, and what would you check next?
4. Strings show "Enter PIN:", "Wrong PIN." and "1234". Write one hypothesis and the cheapest test for it.
5. You want to know which string `strcmp` receives as its second argument at runtime. Static or dynamic, and how?
6. You found a function that you think validates a serial, but you haven't read it yet. What do you name it?
7. Why should notes record addresses as offsets rather than as the addresses x64dbg shows?
8. You tested the guess "the password is `admin`" and it was wrong. Should it stay in your notes?
9. Why build a baseline program before reading a target's imports?
10. In `sample`, four runs found the answer. Why read the code in Ghidra and x64dbg afterwards?
11. capa reports "check for debugger via API" in a program. What do you do with that?
12. FLOSS finds no decoded strings, and Detect It Easy names no packer. Can you write "nothing hidden, not packed" in your notes?
13. Which tool tells you whether a program writes to the registry, and how do you keep its output readable?

<details><summary>Answers</summary>

1. x32dbg (`x32dbg.cmd`). `pei-i386` means PE32, a 32-bit program, and x64dbg only debugs 64-bit programs.
2. `fgets` (it reads a line of input), `strtol` (it turns text into a number) and `puts` (it prints a line). `DeleteCriticalSection` and `TlsGetValue` are MinGW runtime noise.
3. It is probably packed with UPX. Check the entropy of `UPX1`, the number of readable strings, and where the entry point is.
4. For example: "the PIN is 1234; evidence: the string next to the prompt and the message". Test: run the program and type 1234. It takes seconds and settles the guess either way.
5. Dynamic. Set a breakpoint on the `call strcmp` in x64dbg, run, and follow RDX in the dump.
6. Something like `maybe_check_serial`. Drop the `maybe_` once a test confirms it.
7. ASLR loads the program at a different base on each run, so x64dbg's addresses change. The offset from the image base stays the same in every run and in both tools.
8. Yes, marked as checked and wrong, with how you tested it. It stops you, or a reader, testing it again.
9. The baseline's imports are the runtime noise from the same compiler. Removing them leaves the imports the target chose, such as `fgets` and `strcmp` in `sample`.
10. A run shows what happens, not why. The code showed that `*eq = '\0'` splits the line at `=`, and that nothing else decides the result.
11. Treat it as a hypothesis: "the program checks for a debugger". Run `capa -v` to get the address of the match, read that code in Ghidra, and check whether it is the program's own code or runtime startup code. Then note how you would get past the check.
12. Not as fact. Both tools only find what they recognize: FLOSS's emulation can miss a decoder, and a custom packer has no signature. Write what you checked ("no decoded strings found by FLOSS; no packer signature; entropy normal") and keep the conclusion as "probably not packed" until the code agrees.
13. Process Monitor (`ProcMon.cmd`). Filter on the process name (Ctrl+L, Process Name is `program.exe`, Include), clear the display before the run, and stop capturing once it ends.

</details>

## Beyond this chapter

These optional challenges go past the chapter's exercises and get harder in turn. Hints and expected results are in [lab/solutions/ch02/extra-credit.md](../../lab/solutions/ch02/extra-credit.md), which contains spoilers.

Never edit the files in `lab/ch02`. For challenges that change a program, copy the source to a scratch folder first:

```bash
mkdir -p ~/scratch && cp ch02/sample.c ~/scratch/
```

### 1. Triage the programs of Chapters 7 and 9 (★)

**Goal:** before Chapter 7, run Steps 1 to 5 of Exercise 2.1 on `bin/ch07/ex1.exe`, `bin/ch07/ex2.exe` and `bin/ch09/ex3.exe`. Build them first with `make ch07 ch09`. Don't solve them; triage only.

**Hand in:** a Triage section for each program, and a prediction: which program checks for a debugger, and which hides its key? Give the evidence for each.

### 2. Measure section entropy (★★)

**Goal:** write a short Python script that lists the sections of a PE file. For each, print its size in memory, its size in the file, and the entropy of its bytes.

**Hand in:** the script and its output for `sample.exe` and `checkpoint.exe`. In one sentence, say what a packed program's output would look like.

### 3. Stripped and unstripped (★★)

**Goal:** build `sample.c` without `-s` in your scratch folder, import both builds into Ghidra, and compare them.

**Hand in:** a list of what the unstripped build shows that the stripped one doesn't, and of what is the same. Say which triage steps depended on names.

### 4. Swap blind programs (★★★)

**Goal:** write a small benign C program with one input check, in the style of `checkpoint`. Build it with `gcc -O0 -s` and swap `.exe` files with a partner. No file, network or registry access.

**Hand in:** your partner's answer and your notes file for their program. Then grade their notes on your program against the template.

## Answer key

Try each step yourself before you look here. Addresses depend on your compiler, so they're left out.

| Part | Answer |
| --- | --- |
| Step 2 | PE32+ (`pei-x86-64`, DIE's `PE64`), a console program; DIE may name no compiler, but the linker version 2.x shows the GNU toolchain; debug it in x64dbg |
| Step 3 | The usual MinGW sections (nine, or ten with `.CRT`), entry point in `.text`, nothing W and X: not packed |
| Step 4 | Telling imports: `fgets`, `strcspn`, `strchr`, `strcmp`, `puts`. The rest is MinGW runtime. capa finds no file, registry, network or debugger capability |
| Step 5 | Seven program strings, from "Config line: " to "Config rejected."; FLOSS finds no stack or decoded strings |
| Step 6 | Exit codes 2 (`stable`), 1 (`mode=stable`), 1 (`channel=beta`) and 0 (`channel=stable`); Process Monitor shows only the loader's work, no file or registry access of the program's own |
| Step 7 | `main` splits the line at `=` by writing a zero byte there, then compares the key with `channel` and the value with `stable` |
| Step 8 | At the second `strcmp`, RCX points at your value and RDX at `stable` |
| Answer | `channel=stable` prints "Config OK: channel is stable." and exits with 0 |
| Checkpoint | See [lab/solutions/ch02/checkpoint.md](../../lab/solutions/ch02/checkpoint.md) |
| Lab 2A | `harbour:1`, `harbour:2` and `harbour:3`. The decompiled test rejects a zone below 1 or above 3; `hillside` is a decoy route (exit 3). [walkthrough](../../lab/solutions/ch02/labs.md#lab-2a-the-bus-ticket-validator) |
| Lab 2B | Exhibit 12 takes PIN `384`. The rule is PIN = exhibit × 7 + 300 (`0x12c`); `museum-staff` is a decoy (exit 3). [walkthrough](../../lab/solutions/ch02/labs.md#lab-2b-the-museum-audio-guide-pin) |

## Key takeaways

A study guide for this chapter. Read it before you move on, and come back to it when a later chapter builds on this one.

### What's important

- **The method.** Record the target, triage, form hypotheses, choose static or dynamic, find the code that matters, read it and name things, and keep notes. You loop through the last five steps many times.
- **PE32 and PE32+.** A Windows program is a PE file. PE32 is 32-bit and goes in x32dbg; PE32+ is 64-bit and goes in x64dbg. Every program in Chapters 1 to 26 is PE32+; Chapter 27's are PE32.
- **Triage before reading.** File kind, sections, imports and strings take minutes and point at the code that matters. Find that code from the clues, not by reading from the entry point.
- **Tools give clues, not proof.** A compiler or packer signature, a capability and a decoded string are each a hypothesis to check in the code. A tool that finds nothing has only found nothing it recognizes.
- **Imports are hints, not proof.** Stripping removes the program's own names but not its imports. Set aside the MinGW runtime noise, then ask what each remaining import suggests.
- **Signs of packing.** Few imports, few readable strings, odd or W and X sections, high entropy and few functions in Ghidra. None of the course programs up to Chapter 23 is packed, but check anyway.
- **A hypothesis is a guess precise enough to test.** Write it with its evidence and the cheapest decisive test. A failed test is a result: it removes a guess.
- **Static and dynamic answer different questions.** Static shows all the paths and what a function does in general. Dynamic shows the value something has right now.
- **Known, guessed, checked and wrong.** Keep the three apart in your notes, and say how you checked each known claim. Record addresses as offsets from the image base.

### What's useful

- **Triage commands.** In the Devkit shell, `diec` names the file kind and, when a signature matches, the compiler, linker or packer; `objdump -h` lists the sections, `objdump -p` the imports, `floss` the strings (stored, built and decoded) and `capa` the capabilities. `PE-bear.cmd` shows sections and imports as tables, and Detect It Easy's Entropy view graphs each section.
- **Watch what it touches.** Process Monitor with a filter on the process name shows every file and registry access of a run. Clear the display before the run and stop capturing after it.
- **A baseline build.** Build a program that does almost nothing with the same compiler, and remove its imports from the target's list with `comm -13`. What is left is the target's own.
- **Run it first.** Running with a chosen input is the cheapest test. `echo input | ./program.exe; echo $?` shows the output and the exit code.
- **From one answer to all of them.** A run proves that one input works. To list every input that passes, read the test that decides, as in Lab 2A.
- **From a string to the code in Ghidra.** Window → Defined Strings, then References → Show References to (Ctrl+Shift+F). The decision is usually right before the message.
- **From a call to its arguments in x64dbg.** Search for → Current Module → String references, F2 on the `call`, F9 to run, then Follow in Dump on RCX and RDX.
- **Naming conventions.** Verb and noun for functions you understand, `maybe_` for guesses, `lib_` for runtime, `g_` for globals. Rename with `L` in Ghidra and `:` in x64dbg.
- **Note Atlas.** One page per program with the template's parts. **Read the file** and **Pick strings** check your triage, and **Export .md** writes the notes in the template's layout.

### The context

This chapter builds on the kit from [Chapter 1](01-setting-up-the-lab.md), and every later chapter uses its method, up to the final capstone. Following the same steps every time makes real reverse engineering faster, and makes your notes something another person can check. Some terms here, such as sections, imports, the IAT and ASLR, are explained in full in [Chapter 6](06-a-program-in-memory.md). [Chapters 7](07-first-steps-in-ghidra.md) and [8](08-first-steps-in-x64dbg.md) go deeper into the two tools, and the checkpoints in Chapters 9, 14, 18, 21 and 23 ask for the same notes.

**If you remember one thing:** triage, guess, test the cheapest way, and write down what you know, what you guess and how you checked.

Chapters 3 to 6 teach the background the tools assume: numbers and bytes, registers, assembly and memory. Chapters 7 to 9 then go deeper into Ghidra and x64dbg. You will rename and retype until decompiled code reads like source, step through code, line up addresses between the tools, and patch a program so a check always passes.

Next: [Chapter 3: Numbers, bytes and text](03-numbers-bytes-and-text.md)
