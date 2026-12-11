# Chapter 12: Library code and stripped builds

Most of a small program is not its author's code. MinGW links in startup code, which runs before and after `main`, and parts of the C runtime, such as `printf`. So far you skipped all of it by starting from a string.

In this chapter you learn to tell the startup and library code from the program's own code, both with symbol names and without them.

**Time:** about 2 hours (15 minutes reading, 30 minutes for the exercise and 1 hour 15 minutes of labs). **Before this chapter:** [Chapter 11](11-optimized-code.md). **Programs:** `lab/ch12`, built with `make ch12`.

## Why am I learning this?

In a real stripped program, most functions are library code, and none of them has a name. If you can't tell them from the program's own code, you can spend an hour reversing `printf` by mistake. Recognizing library code quickly lets you skip it and spend your time on the few functions that matter.

Strings won't always lead you in, either. Some programs hide every message or build it at runtime. Once you know the startup chain, you can find `main` from the entry point, with no names and no useful strings.

**New terms:** [symbol table](../glossary.md#symbol-table), [stripped binary](../glossary.md#stripped-program), [startup code](../glossary.md#startup-code), [library code](../glossary.md#library-code), [Function ID](../glossary.md#function-id), [analyzer](../glossary.md#analyzer).

## Warm-up

Two questions on earlier chapters that this one builds on. Answer them from memory before you look anything up: the effort of recalling is what makes it stick, and a miss shows you what to look back at first. [How to study with this course](../how-to-study.md) explains why.

<details><summary>Quiz: What does `lea eax, [rax+rax*4]` compute?</summary>

- [x] EAX = RAX × 5
- [ ] EAX = RAX × 4
- [ ] EAX = the value at address RAX × 5

`lea` does arithmetic without reading memory: RAX + RAX × 4 = RAX × 5. Optimized code uses this for small multiplies. Look back: [Chapter 11](11-optimized-code.md).

</details>

<details><summary>Quiz: Why do imports such as `strcmp` keep their names in a stripped program?</summary>

- [x] Windows needs the names to load the program
- [ ] Ghidra looks them up online
- [ ] `-s` forgets to remove them

The import table lists each function by name so the loader can find it in its DLL. Stripping removes only the program's own symbols. Look back: [Chapter 7](07-first-steps-in-ghidra.md).

</details>

## The program

The exercise program has no source of its own: the Makefile builds Chapter 7's serial check again, keeping its symbol names. The folder also holds the two [labs](#labs)' programs.

| Program | Source | Built with | What it is |
| --- | --- | --- | --- |
| `ex2sym.exe` | [ex2\_serial.c](../../lab/ch07/ex2_serial.c) | `-O0`, no `-s` | Chapter 7's serial check, with its symbol names kept |
| `orchard.exe`, `orchardsym.exe` | `labA_orchard.c` | `-O0`; with and without `-s` | Lab 12A: an orchard's harvest planner |
| `railway.exe` | `labB_railway.c` | `-O2` | Lab 12B: a model railway's timetable |

**Compile** with `make`. Open `RE-Portable\Devkit.cmd`; its shell starts in the repo's `lab` folder. Then run:

```bash
make ch07     # rebuilds bin/ch07/ex2.exe if you cleaned it
make ch12     # builds bin/ch12/ex2sym.exe and the lab programs
```

Every program normally gets `-O0 -s -Wall`. For `ex2sym` and `orchardsym`, the Makefile leaves out `-s`, so the symbol names stay in the file. `make` prints the `gcc` command it runs, so you can check.

Run `ex2sym.exe` once; it behaves exactly like `ex2.exe`. Then import it into your Ghidra project and analyze it. Leave the analysis options at their defaults for now; Exercise 12.1 looks at them.

## What -s removes

A PE file can carry a symbol table: the names and addresses of functions and globals. `-s` strips it, and any debug sections too.

The code doesn't change. `ex2.exe` and `ex2sym.exe` come from the same source and options, so every function sits at the same address in both.

<details><summary>Quiz: What does building with `-s` (stripping) remove?</summary>

- [x] The names of the program's own functions and globals
- [ ] The names of imported functions
- [ ] The strings

Stripping removes the symbol table. Imports keep their names, because the loader needs them, and strings are data the program uses.

</details>

## The startup chain

The entry point is not `main`. In a MinGW console program it is `mainCRTStartup`, which calls `__tmainCRTStartup` to set up the runtime. That function calls `__main`, then calls `main` with `argc`, `argv` and `envp`, and finally passes `main`'s result to `exit`.

![mainCRTStartup, __tmainCRTStartup, __main, main and exit, in order](../images/startup-chain.svg)

GCC also puts a call to `__main` at the start of `main` itself. Chapter 10 shows it in [ex3's main](10-the-stack-and-calling-convention.md#the-hidden-call-__main).

<details><summary>Quiz: In a stripped MinGW program, how do you find `main` from the startup code?</summary>

- [ ] It is the first call after the entry point
- [x] It is the call right after the call to `__main`
- [ ] It is the last function in `.text`

The C runtime's startup calls `__main` (which runs constructors) just before it calls `main` with `argc`, `argv` and `envp`.

</details>

## Spotting library code without names

These signs help in a stripped build:

- **Strings.** The program's own functions use the strings you see in its messages. Runtime functions use few strings, mostly error messages such as "Mingw-w64 runtime failure:".
- **Calls into DLLs.** A one-instruction `jmp` through the IAT is an import stub, not code to reverse. [Chapter 6](06-a-program-in-memory.md) explains imports and the IAT.
- **Position.** In MinGW builds the program's own functions sit close together near the start of `.text`, just after the startup code.
- **The path from the entry point.** A function that runs before `main` is startup code.
- **The compiler's name.** Knowing it is MinGW's GCC tells you which runtime to expect, and so which functions to set aside. Detect It Easy (`diec program.exe`) names the compiler when a signature matches; on the kit's stripped builds it often doesn't, while an unstripped build, with its symbol table at the end of the file, matches more often. Try both builds of Exercise 12.1. By hand, `objdump -p` shows linker version 2.x, the GNU linker.
- **Exact matches.** Functions that stay byte-for-byte the same between an `-O0` and an `-O2` build are almost always runtime code, which comes precompiled. [Exercise 11.2](11-optimized-code.md#exercise-112-match-ex2-and-ex2o2-with-version-tracking-20-min) used this.

## Function ID

Ghidra's Function ID analyzer hashes each function and looks the hash up in databases of known library functions. On a match it gives the function the library name. The databases that come with Ghidra are built from Microsoft Visual Studio's libraries, so MinGW's runtime may get few names or none.

Treat Function ID as "see what it finds". A short function can match a wrong name, so check each name against what the function does.

<details><summary>Quiz: Function ID gave a short function a library name. What do you do?</summary>

- [ ] Trust it: the hash matched
- [x] Check the name against what the function does
- [ ] Remove every Function ID name

Short functions can match the wrong library function, and Ghidra's databases come from Microsoft's libraries, not MinGW's. Treat each name as a hypothesis to check.

</details>

## Analyzer options

When Ghidra asks to analyze a program, it shows a list of analyzers with a tick box each. You can come back to the list at any time with Analysis → Auto Analyze, and re-run analysis after you change something. Analysis → One Shot runs a single analyzer once.

## Exercise 12.1: ex2 with its symbols (15 min)

1. Open `ex2sym.exe` in the CodeBrowser. If Ghidra reports debug information during import or analysis, accept the defaults.
2. In the Symbol Tree, open Functions. Estimate how many functions there are, and find `main` and `make_serial`.
3. Note `main`'s address. Open `ex2.exe` from Chapter 7 in the same CodeBrowser and go to that address with `G`. Is it the function you renamed `main` in Chapter 7?
4. In `ex2sym`, start at the entry point (the `entry` function, under Exports in the Symbol Tree) and follow the calls down to `main`. Note what is loaded into ECX, EDX and R8 just before the call.
5. In `ex2.exe`, find the call to `main` the same way, from the entry point, without using any string.
6. Open Window → Memory Map and note the size of `.text`. Compare it with the size of `main` and `make_serial` together.
7. In `ex2.exe`, open Analysis → Auto Analyze and read the list of analyzers. Find **Function ID** and **Decompiler Parameter ID**, which uses the decompiler to work out each function's parameters. If Decompiler Parameter ID is not ticked, tick it and click Analyze.
8. Function ID normally runs during auto-analysis, so `ex2.exe` may already have its results. Run it once more with Analysis → One Shot → Function ID. Then look in the Symbol Tree for function names that are not `FUN_` names or imports. For each one, look at the function and decide whether you believe the name.

**Write down:** roughly how many functions `ex2sym` has, the chain from the entry point to `main`, and the registers loaded for `main`. Add how much of `.text` is the program's own code, and what Function ID named.

**Why this step matters.** In a real stripped program, most functions are library code. Recognizing them quickly keeps you from reversing `printf` by mistake.

**What to look at.** The call to `main` is the next call after the one to `__main`, and its arguments are loaded from global variables. Library names in `ex2sym` often start with `_` or `__`, or name a C runtime function.

**Common mistakes.** Addresses only line up between builds made with the same options, so don't compare `ex2sym` with `ex2o2` this way. If Function ID finds nothing, that is a normal result for MinGW code, not a mistake.

**Stretch goal:** start a Version Tracking session, as in [Exercise 11.2](11-optimized-code.md#exercise-112-match-ex2-and-ex2o2-with-version-tracking-20-min), with `ex2sym.exe` as the source and `ex2o2.exe` as the destination. Run Exact Function Bytes Match and apply the function names from the runtime matches. The stripped `-O2` build now has names for much of its library code, taken from a build that kept them.

## Quick reference

Add these rows to your cheat sheet.

| Task | Ghidra | x64dbg |
| --- | --- | --- |
| Re-run analysis or change analyzers | Analysis → Auto Analyze | n/a |
| Run one analyzer | Analysis → One Shot | n/a |
| Name library functions | Analysis → One Shot → Function ID; check every name | n/a |

**Remember for stripped programs:** the entry point is startup code; `main` is the next call after `__main`, with `argc`, `argv` and `envp` loaded from globals; most functions belong to the runtime.

## In the Note Atlas

Functions gain a **Code** column: *own code*, *library* or *runtime*. Mark what Function ID or a symbols build tells you, so you spend your time on the program's own code. The **Connections** tab and the Report show the column too.

## Labs

Two labs put this chapter to work on new programs. Build them with `make ch12`.

### Lab 12A: Harvest planner (30 min)

**Programs:** `orchard.exe` and `orchardsym.exe`, built from the same source, without and with symbols.

An orchard cooperative plans each day's picking with a small program. It asks which row to pick first, as a crate count, and only accepts one answer. The farmer who wrote it has moved away, and nobody remembers the rule. You have the stripped program, and a build with its symbols from the farmer's old laptop.

**Goal:** sort every function `main` calls into library code and the program's own code, and find the crate count the planner accepts. Work in `orchard.exe`, and use `orchardsym.exe` only to check yourself.

**Hand in:** a list of the functions `main` calls. Mark each one "library" or "own", with the sign that told you. Add the crate count and the reason it is right.

Keep your notes in the Note Atlas (`Atlas.cmd`), with one Functions row per call and its confidence.

<details><summary>Hint 1</summary>

Start from the "No row in the orchard" message, which you see with a wrong number. List every `call` in `main`. Imports keep their names even in a stripped build, so some of the list sorts itself out.

</details>

<details><summary>Hint 2</summary>

Two library functions get the address of a function as their last argument, loaded with `lea`. The library calls that function back, but the program wrote it. Go to that address and decide what it returns for two numbers.

</details>

<details><summary>Hint 3</summary>

One unnamed function has the same shape as a library search: it gets an array, a count and a value. Note its address and go there with `G` in `orchardsym.exe`. Do the same for any function you are unsure about.

</details>

<details><summary>Hint 4</summary>

Find the nine numbers `main` stores in a local array. Sort them in the order the callback decides, then read which position the program's own search must return.

</details>

**Done when** `orchard.exe` prints `Plan accepted` for your crate count, and every call on your list is marked with a reason.

### Lab 12B: The silent timetable (45 min)

**Program:** `railway.exe`, built at `-O2` and stripped.

A model-railway club runs its layout from a timetable program. A visitor wants to catch the evening express at Fernhill Junction, and asks which departure from Elmbrook Halt to take. The program prints its messages, but a strings search finds none of them.

**Goal:** find `main` without the program's strings, sort its calls into library and own code, and recover the rule that decides the departure. Then find the departure time.

Record the timetable and the rule as Hypotheses in the Note Atlas (`Atlas.cmd`), and confirm each with a run.

<details><summary>Hint 1</summary>

At `-O2`, `main` doesn't sit near the program's other functions, so use the startup chain. A Version Tracking session with `orchardsym.exe` as the source names much of the runtime and leaves the program's own functions unnamed.

</details>

<details><summary>Hint 2</summary>

One helper turns bytes in `.rdata` into text before it prints them. Another reads the time with the same shape as `strtol`. The departure times are a table, and the travel time comes from a small rule the optimizer copied into `main`.

</details>

**Done when** `railway.exe` prints `Connection made`.

## Check yourself

1. What does `-s` remove from a program, and what does it leave unchanged?
2. Name the functions on the path from the entry point to `main` in a MinGW console program.
3. In a stripped program, how do you recognize the call to `main` from the entry point?
4. You find a function that is a single `jmp` through a pointer in the IAT. Should you reverse it?
5. Function ID names a short function `memcpy`. What do you do before you trust the name?
6. Why do functions that are byte-for-byte the same in an `-O0` and an `-O2` build usually belong to the runtime?

<details><summary>Answers</summary>

1. The symbol table, with the names and addresses of functions and globals, and any debug sections. The code is unchanged, so every function keeps its address.
2. `mainCRTStartup` calls `__tmainCRTStartup`, which calls `__main` and then `main`. `main`'s result goes to `exit`.
3. It is the next call after the call to `__main`. Its three arguments, `argc`, `argv` and `envp`, are loaded from globals into ECX, RDX and R8.
4. No. It is an import stub that jumps into a DLL. Name it after the import and move on.
5. Read the function and check that it does what `memcpy` does. A short function can match a wrong name.
6. The runtime comes precompiled, so its code doesn't change with the options you pass. Only the program's own code is compiled again.

</details>

## Beyond this chapter

These challenges are extra credit. Hints and expected results are in [lab/solutions/ch12/extra-credit.md](../../lab/solutions/ch12/extra-credit.md); it contains spoilers, so try each one first.

| # | Challenge | Difficulty |
| --- | --- | --- |
| 1 | Find `main` in a stripped `-O2` build | ★ |
| 2 | What `-s` saves | ★ |

### 1. Find main in a stripped -O2 build (★)

**Goal:** use the startup chain where the program's own code has moved. Open `ex2o2.exe` and `ex4o2.exe` from Chapter 11, and find `main` in each from the entry point, without using any string.

**What to check:** the chain of calls you followed, how `main` starts, and where `main` sits in `.text` compared with the program's other functions. Does the "Position" sign from [Spotting library code without names](#spotting-library-code-without-names) still hold?

### 2. What -s saves (★)

**Goal:** see what the symbol table costs. Compare `bin/ch07/ex2.exe` with `bin/ch12/ex2sym.exe`.

**What to check:** the two file sizes, and the sections each one has. You can list sections with `objdump -h` in the Devkit shell, or read them in Ghidra's Memory Map. Check that `.text` has the same size in both.

## Answer key

Try each exercise for at least 15 minutes before you look here. Addresses and exact instructions depend on your compiler version, so they're left out.

| Exercise | Hint | Answer |
| --- | --- | --- |
| 12.1 | Follow the calls from `entry` until one gets three values loaded from globals | With MinGW-w64 GCC 13, `ex2sym` has about 180 named functions, about 55 of them one-instruction import stubs. `main` is at the same address in `ex2` and `ex2sym`. The chain is `mainCRTStartup` → `__tmainCRTStartup` → `__main`, then `main(argc, argv, envp)` with ECX, RDX and R8 loaded from globals; the result goes to `exit`. `main` and `make_serial` take under 400 bytes of a `.text` of about 55 KB, under 1%. Function ID's bundled databases target Visual Studio, so expect few or no names on MinGW code, and check any it gives |
| 12.1 stretch | Exact Function Bytes Match only pairs identical code | The runtime functions match and take their names from `ex2sym`; `main` does not, because its bytes changed with `-O2` |
| Lab 12A | The callback passed to `qsort` decides the order | The crate count is **57**: the rows sorted from most crates down, position 4. [walkthrough](../../lab/solutions/ch12/labs.md#lab-12a-harvest-planner) |
| Lab 12B | Follow the startup chain, then decode one message to check you are in the right place | The departure is **17:13**. [walkthrough](../../lab/solutions/ch12/labs.md#lab-12b-the-silent-timetable) |

## Key takeaways

A study guide for this chapter. Read it before you move on, and come back to it when a later chapter builds on this one.

### What's important

- **Most of a program is not its author's code.** MinGW links in startup code and parts of the C runtime. Recognizing them quickly keeps you from reversing `printf` by mistake.
- **What `-s` removes.** It strips the symbol table and any debug sections. The code doesn't change, so every function sits at the same address with or without `-s`.
- **The startup chain.** The entry point is not `main`. In a MinGW console program, `mainCRTStartup` calls `__tmainCRTStartup`, which calls `__main`, then `main(argc, argv, envp)`, and passes the result to `exit`.
- **Finding `main` without strings.** `main` is the next call after `__main`, with `argc`, `argv` and `envp` loaded from globals into ECX, RDX and R8. This works even when the program has no useful strings.
- **Signs of library code.** Few or no program strings, a one-instruction `jmp` through the IAT, a place outside the program's own cluster in `.text`, or running before `main` all point to library or startup code.
- **Exact matches mean runtime.** Functions that stay byte-for-byte the same between an `-O0` and an `-O2` build are almost always runtime code, because it comes precompiled.
- **Function ID is a hint.** It looks up function hashes in databases of known library code, built from Visual Studio's libraries. MinGW code may get few names or none, and a short function can match a wrong name.

### What's useful

- **Build the program.** From the Devkit shell, `make ch12` builds `bin/ch12/ex2sym.exe`, Chapter 7's serial check without `-s`.
- **Start from `entry`.** In the Symbol Tree, the `entry` function under Exports is the entry point. Follow its calls down to `main`.
- **Import stubs.** A function that is a single `jmp` through the IAT is an import stub. Name it after the import and move on.
- **Analysis → Auto Analyze.** It shows the list of analyzers with a tick box each, and re-runs analysis. Decompiler Parameter ID uses the decompiler to work out each function's parameters.
- **Analysis → One Shot.** It runs a single analyzer once, such as Analysis → One Shot → Function ID. Check every name it gives against what the function does.
- **Borrow names with Version Tracking.** Exact Function Bytes Match between a build with symbols and a stripped build carries the runtime names across.
- **List sections.** `objdump -h` in the Devkit shell, or Ghidra's Window → Memory Map, shows each section and its size.
- **Follow the callbacks.** A function whose address is passed to a library function, such as `qsort`'s comparator, is the program's own code even though no `call` in the program reaches it.

### The context

This chapter builds on the imports and IAT of [Chapter 6](06-a-program-in-memory.md), the stripped builds of [Chapter 7](07-first-steps-in-ghidra.md), the `__main` call in [Chapter 10](10-the-stack-and-calling-convention.md) and Version Tracking from [Chapter 11](11-optimized-code.md). So far you skipped the runtime by starting from a string; in a real stripped program most functions are library code, and you need to set them aside fast. The capstone in [Chapter 14](14-capstone-the-boarding-pass.md) meets the runtime's startup code on the call stack, [Chapter 18](18-wide-strings-and-command-line-arguments.md) shows how the startup code builds `argv`, and [Chapter 23](23-ghidra-scripting.md) lists every function in a program, most of them startup code.

**If you remember one thing:** the entry point is startup code, and `main` is the next call after `__main`.

Next: [Chapter 13: Floating point](13-floating-point.md)
