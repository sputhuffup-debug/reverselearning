# Chapter 12 labs: walkthroughs

SPOILERS for the labs in [Chapter 12: Library code and stripped builds](../../../docs/chapters/12-library-code-and-stripped-builds.md#labs). Try each lab first.

The details below come from MinGW-w64 GCC 13 builds. The kit's w64devkit GCC may order functions differently, pick other registers or link different runtime pieces. Compare the shapes, not the exact addresses.

## Lab 12A: Harvest planner

**Answer:** `57`. The planner sorts the nine rows from most crates to fewest and accepts the row in position 4 (the fifth row, counting from 0).

**Step by step.**

1. Run `orchard.exe` once with any number, such as `50`. It prints "No row in the orchard has that many crates." Search Defined Strings for it and follow the reference to `main`.
2. List every `call` in `main`. With GCC 13 they are, in order: `__main`, `puts`, `printf`, the `__acrt_iob_func` call that gets `stdin`, `fgets`, `strcspn`, `strtol`, `qsort`, `bsearch` and one function with no name.
3. Sort them into library and own code:
   - `puts`, `fgets`, `strcspn`, `strtol`, `qsort` and `bsearch` are named even in the stripped build. They are imports from the C runtime DLL, reached through one-instruction `jmp` stubs.
   - `printf` can be a small function compiled into the program from MinGW's headers, which forwards to the runtime (to `__mingw_vfprintf` in our build). It sits just before the program's own functions in `.text`. It uses no program strings and is named in `orchardsym.exe`, so it is library code even though it is not an import.
   - `__main` is startup code, as in the chapter.
   - The unnamed function called last, with `rows`, 9 and your number, is the program's own. It is `row_rank` in `orchardsym.exe`.
4. Look at the last argument of `qsort` and `bsearch`. Both load the same address with `lea` (into R9 for `qsort`, into the fifth argument's stack slot for `bsearch`). That address is a function the library calls back: the comparator, `by_crates` in `orchardsym.exe`. It is the program's own code, even though no `call` in `main` reaches it.
5. Read the comparator. The decompiler shows something like `return (uint)(x < y) - (uint)(y < x);`. It returns a positive number when `x < y`, so the larger number sorts first: the order is descending.
6. Read `row_rank`. It is a binary search with `lo`, `hi` and `mid = (lo + hi) / 2`, the same shape as `bsearch`. It returns the position `mid` where it finds the number, and moves `lo` up when `rows[mid] > crates`, which fits a descending array.
7. Find the array. `main` stores nine values into a local array: 34, 81, 57, 12, 66, 49, 93, 25, 70. Sorted from largest: 93, 81, 70, 66, **57**, 49, 34, 25, 12.
8. `main` compares `row_rank`'s result with 4. Position 4 holds 57.
9. In `orchardsym.exe`, go to the addresses you noted with `G`. `main`, `by_crates` and `row_rank` sit at the same addresses as in `orchard.exe`, because `-s` changes no code.
10. Run Analysis → One Shot → Function ID on `orchard.exe`. Its bundled databases target Visual Studio, so expect few or no names on MinGW code, and none on the program's own functions. Check any name it gives against what the function does.

**What this teaches.** A stripped program still names its imports, so most library calls sort themselves out. The hard cases are library code compiled into the program, such as a header's `printf` wrapper, and program code reached only through a pointer, such as a comparator. A symbols build of the same source settles both, because every function keeps its address.

## Lab 12B: The silent timetable

**Answer:** `17:13`. It is train 14 in the timetable, which also stops at Bramble Siding, so it arrives at Fernhill Junction at 17:57 and leaves 7 minutes to change for the 18:04 express.

**Step by step.**

1. Defined Strings shows the runtime's messages and none of the program's. Every message is stored as bytes XOR-ed with `0x2D`.
2. Start at `entry` and follow the chain: `mainCRTStartup` → `__tmainCRTStartup` → `__main`, then the call with ECX, RDX and R8 loaded from globals. That is `main`. At `-O2` it sits near the end of `.text`, after the runtime, as Chapter 12's first extra-credit challenge shows.
3. Optional: a Version Tracking session with `orchardsym.exe` or `ex2sym.exe` as the source names much of the runtime through Exact Function Bytes Match. That leaves a short list of unnamed functions close together near the start of `.text`: the program's own.
4. `main` calls three functions of its own, plus a few library ones:
   - **`say(msg, newline)`**: copies bytes from a pointer in `.rdata`, XORs each with `0x2D`, stops at a zero, and prints with `fputs`. Decode the first array with Python: `bytes(b ^ 0x2D for b in data)`. It reads "Departure from Elmbrook Halt (HH:MM): ".
   - **`parse_clock(s, &end)`**: the program's own parser, with the same shape as `strtol`: a string in, a value back and an end pointer through RDX. It checks `HH:MM` digit by digit and returns `hh * 60 + mm`, minutes after midnight.
   - **`train_at(minute)`**: a loop over a table of 17 `int` values in `.rdata`, returning the index that matches, or -1. The values are 375, 422, 469, 520, 575, 620, 665, 730, 780, 827, 874, 921, 965, 1000, 1033, 1078 and 1145: 06:15, 07:02, and so on.
   - `fgets` and `strcspn` are library calls, and `say` calls `fputs` and `fputc`.
5. After `train_at`, `main` works out the arrival with an inlined rule. Our build computes `train % 3` (with `idiv` in our build, or a magic multiply), then picks 38 or 44 (`0x26` or `0x2c`) with a `cmove`: every third train, index 2, 5, 8 and so on, takes 6 minutes longer.
6. It subtracts the arrival from `0x43c` (1084, 18:04) and tests `spare - 4 <= 6` with one unsigned compare, the range check from Chapter 11. So the spare time must be 4 to 10 minutes.
7. Check each train: only index 14, 17:13 (1033), works: 1033 + 44 = 1077, and 1084 - 1077 = 7. Without the Bramble Siding rule it would arrive at 17:51 with 13 minutes to spare and fail; 16:40 arrives at 17:18 and fails too.

**What this teaches.** When no string leads in, the startup chain still finds `main`. A Version Tracking session with any symbols build names the runtime, and what stays unnamed is the program's own code. The program's own helpers can look like library ones, so a parser shaped like `strtol` still needs reading.
