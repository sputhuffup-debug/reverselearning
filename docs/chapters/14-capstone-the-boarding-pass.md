# Chapter 14: Capstone: the boarding pass

This chapter brings Chapters 10 to 13 together on two programs built only at `-O2`. First you recover a boarding pass that is put together on the stack at runtime and never stored as one string. You use Ghidra to find how it is built, then x64dbg to read it from memory.

Then comes the checkpoint: a program you haven't seen, which you solve on your own with the method from [Chapter 2](02-approaching-an-unknown-program.md). It needs the calling convention, optimized code and the call stack, so it shows whether the last four chapters have stuck.

**Time:** about 1 hour 45 minutes (10 minutes reading, 1 hour 35 minutes hands-on). **Before this chapter:** [Chapter 13](13-floating-point.md), and Chapters 10 to 12. **Programs:** `lab/ch14`, built with `make ch14`.

## Why am I learning this?

This chapter adds few new ideas. It asks you to use Chapters 10 to 13 together, on optimized code, with no step-by-step help at the checkpoint. That is what real work looks like: no single skill solves a program, but the right mix does.

You also practice two techniques you will use on large programs. Some programs build a string on the stack so that a strings search misses it, and you learn to read it from the stores. And when you can't find the check, you break on the library function it must call. Then you walk back up the call stack to the code that called it.

**New terms:** [stack string](../glossary.md#stack-string), [run to user code](../glossary.md#run-to-user-code).

## The programs

| Program | Source | Built with | What it is |
| --- | --- | --- | --- |
| `ex5.exe` | [ex5\_boarding.c](../../lab/ch14/ex5_boarding.c) | `-O2` | A boarding pass that is never stored as a string |
| `checkpoint.exe` | not shown | `-O2` | The chapter's checkpoint |

Don't open `ex5_boarding.c` yet. The aim is to recover it with the tools. The checkpoint's source is in the answer folder, `lab/solutions/ch14`; don't open it at all.

**Compile** with `make`. Open `RE-Portable\Devkit.cmd`; its shell starts in the repo's `lab` folder, then run `make ch14`.

Both executables go into `bin/ch14`. The Chapter 14 Makefile adds `-O2` after the usual `-O0 -s -Wall`, and the last `-O` option wins.

Run `ex5.exe` once with a wrong answer; it asks for a boarding pass. Import `checkpoint.exe` only when you reach the checkpoint.

You will also want the notes template from Chapter 2, [analysis-notes.md](../templates/analysis-notes.md), for the checkpoint.

## The boarding pass in ex5

`ex5.exe` is built only at `-O2`. Its boarding pass is put together on the stack at runtime and is never stored as one string. Use Ghidra to find how it is built, then x64dbg to read it from memory.

**Why this matters in real RE.** Programs sometimes build strings on the stack so that a strings search misses them, and compilers do it on their own for short copies. Either way, you have to read the stores.

### Exercise 14.1: Static analysis in Ghidra (20 min)

1. Import and analyze `ex5.exe`. Search Defined Strings for anything that looks like a pass. You won't find the whole pass.
2. Find `main` from "Boarding pass rejected." Follow the call that receives your input, and rename the functions you find.
3. In the function that builds the pass, find the local buffer on the stack and every value written into it. Some writes put several characters at once, as one large number. A value may first be loaded from a constant in `.rdata`; follow the reference to read it.
4. Turn those numbers into characters. x86 is little-endian, so the lowest byte of each number is the first character in memory. Right-click a number in the Listing and use Convert to see it as characters, or decode it with Python.
5. The function that builds the pass then calls a function that calls `strcmp`. Why is that not a tail call, even at `-O2`? Look at what it passes.

For step 4, [Chapter 3](03-numbers-bytes-and-text.md) explains little-endian byte order. For step 3, [Chapter 5](05-reading-assembly.md) explains how a RIP-relative load from `.rdata` is encoded.

**What to look at.** Sort the writes by their stack offset, not by their order in the Listing; the optimizer may write the second part first. Each write's size tells you how many characters it holds: a `qword` holds 8, a `dword` 4, a `word` 2 and a `byte` 1. The size is in the memory operand, such as `dword ptr`, or in the register name.

In Python, `(0x34333231).to_bytes(4, "little")` prints `b'1234'`; use the same pattern for each value you find.

**Common mistakes.** Reading the hex digits from left to right gives the characters in reverse order. Missing one write leaves a gap, so check that the offsets cover the whole pass with no holes. The zero byte at the end is the terminator, not part of the pass.

### Exercise 14.2: Dynamic analysis in x64dbg (20 min)

1. Open `ex5.exe` in x64dbg and press F9 to reach the entry point.
2. Open the Symbols tab, select the C runtime DLL (`msvcrt.dll`), find `strcmp`, and press F2 on it.
3. Press F9 and type any pass. If it stops before you have typed anything, press F9 again.
4. Now you are inside the DLL. Open the Call Stack tab and read the chain back to `main`.
5. Follow RCX and RDX in the dump. One is your input. The other is the pass, in a buffer close to RSP: it lives in a caller's frame. Which caller?
6. Use Run to user code (Alt+F9). x64dbg stops back in `ex5.exe`, right after the call to `strcmp`. Label the functions with `:`.
7. Run `ex5.exe` without the debugger and enter the pass.

**Why this step matters.** Breaking on a library function and walking back up is how you find the interesting code in a large program. You only need to know which API the check must use.

**What to look at.** A breakpoint on a DLL function stops for every caller, including the C runtime's own startup code. Check the Call Stack tab each time it stops; only continue when the chain leads back to `ex5.exe`. To decide which caller's frame holds the pass, compare its address with RSP at each level of the call stack.

### Deliverable (5 min)

Write a short write-up. Cover the pass, how and where it is built, and which functions were inlined. Add the call chain from `main` to `strcmp`, and why the last call is not a tail call.

## Checkpoint

Allow about 45 minutes. `checkpoint.exe` is a program you haven't seen. Solve it on your own, without its source, the answer key or a classmate. It needs only the skills from Chapters 7 to 13.

Work the way [Chapter 2](02-approaching-an-unknown-program.md) describes, and keep your notes in the [notes template](../templates/analysis-notes.md). Its source and the answer are in `lab/solutions/ch14`, so keep that folder closed until you have written up your result.

**The task.** The program asks for a locker number, then a PIN. Find out how the right PIN is decided, and show that you can open any locker.

**Deliverable:** a write-up of about a page, with:

- the PIN for at least two lockers, checked against the program;
- how the PIN is computed, as pseudo-code or a short Python keygen;
- the call chain from `main` to the check, and how each argument travels;
- what the optimizer did: which helpers were inlined, and how any division was done.

**A suggested split.** Spend about 5 minutes running the program and finding your anchors, and 25 minutes on the static analysis. Then take 10 minutes to check your result in x64dbg and with your keygen, and 5 minutes to finish the write-up.

**When you are done,** compare your write-up with the answer and model write-up in [lab/solutions/ch14/checkpoint.md](../../lab/solutions/ch14/checkpoint.md). It also lists what a complete answer covers. If you ran out of time, note where you got stuck and which method step would have helped.

## Quick reference

Add this row to your cheat sheet.

| Task | Ghidra | x64dbg |
| --- | --- | --- |
| Return to the program's own code | n/a | Alt+F9 (Run to user code) |

## Check yourself

1. A function runs `mov dword ptr [rsp+0x28], 0x34333231`. Which four characters does that write, in memory order?
2. Why should you sort the writes into a stack buffer by offset rather than by their order in the Listing?
3. You set a breakpoint on `strcmp` in `msvcrt.dll`, and it stops before you have typed anything. Why?
4. `strcmp` gets a pointer to a buffer close to RSP. How do you tell which caller's frame holds it?
5. Why can't a function that passes a pointer to its own local buffer end in a tail call?
6. In the checkpoint, why is a PIN read from a register in x64dbg not a full answer on its own?

<details><summary>Answers</summary>

1. `1234`. The lowest byte, `0x31`, is the first character in memory.
2. The optimizer may write the parts in any order. Sorting by offset puts the characters in memory order and shows any gaps.
3. A breakpoint on a DLL function stops for every caller, including the C runtime's own startup code. Check the Call Stack tab and continue until the chain leads back to the program.
4. Compare the buffer's address with RSP at each level of the call stack. The buffer belongs to the frame whose range contains it.
5. The callee uses memory in the caller's frame, so that frame must stay alive until the call returns. A tail call would give the frame up before the jump.
6. It shows one value for one locker, but not how the value is computed. The write-up must explain where the value comes from, so it works for any locker.

</details>

## Beyond this chapter

These challenges are extra credit. Hints and expected results are in [lab/solutions/ch14/extra-credit.md](../../lab/solutions/ch14/extra-credit.md); it contains spoilers, so try each one first. Do it after Exercises 14.1 and 14.2, because its results show how `ex5` is built.

To build your own copies, work in the Devkit shell, which starts in the `lab` folder. Put any changed sources in a folder of your own, such as `lab/mine`.

| # | Challenge | Difficulty |
| --- | --- | --- |
| 1 | `ex5` at `-O0` | ★ |

### 1. ex5 at -O0 (★)

**Goal:** see how the pass is built before the optimizer merges the writes. Build `ex5_boarding.c` at `-O0` as `ex5o0.exe`, with `gcc -s -Wall -O0 ch14/ex5_boarding.c -o bin/ch14/ex5o0.exe`.

**What to check:** which functions exist that `ex5.exe` didn't have, and how the characters of the pass travel to them. Find a stack argument among them, and where the callee reads it. Compare the number and size of the writes into the buffer with Exercise 14.1.

## Answer key

Try each exercise for at least 15 minutes before you look here. Addresses and exact instructions depend on your compiler version, so they're left out.

| Exercise | Hint | Answer |
| --- | --- | --- |
| 14.1 | Read the bytes of each number from lowest to highest | The pass is built in a local buffer of the function that `main` calls, as a few large values plus a zero byte. The pass is `FR4ME-W4LK3R` |
| 14.1 tail call | Where does the second `strcmp` argument live? | The callee gets a pointer into the caller's own frame, so that frame must stay alive until the call returns |
| 14.2 | `strcmp` gets the input in RCX and the pass in RDX | The chain is `main` → `check_pass` → `same` → `strcmp`; the pass is in `check_pass`'s frame |
| Checkpoint | Solve it before you look | The answer, grading notes and a model write-up are in [lab/solutions/ch14/checkpoint.md](../../lab/solutions/ch14/checkpoint.md) |

Hints and expected results for the extra-credit challenges of Chapters 10 to 14 are in each chapter's `lab/solutions/chNN/extra-credit.md`.

## Key takeaways

A study guide for this chapter. Read it before you move on, and come back to it when a later chapter builds on this one.

### What's important

- **Stack strings.** A program can build a string on the stack at runtime, so a strings search misses it. Compilers also do this on their own for short copies, so you have to read the stores.
- **Little-endian characters.** In a value written to memory, the lowest byte is the first character. Reading the hex digits from left to right gives the characters in reverse order.
- **The write size is the character count.** A `qword` write holds 8 characters, a `dword` 4, a `word` 2 and a `byte` 1. The size is in the memory operand or the register name.
- **Sort writes by offset.** The optimizer may write the parts of a buffer in any order. Sort them by stack offset, check there are no gaps, and leave out the zero terminator.
- **No tail call through a local buffer.** A function that passes a pointer to its own local buffer must keep its frame alive until the call returns. So it can't end with a tail call, even at `-O2`.
- **Break on the API, then walk back up.** Put a breakpoint on the library function the check must use, then read the call stack back to the program. This finds the interesting code in a large program.
- **A value is not an explanation.** A result read from a register shows one case. A full answer explains how the value is computed, so it works for any input.

### What's useful

- **Turn numbers into characters.** In the Listing, right-click a number and use Convert to see it as characters. In Python, `(0x...).to_bytes(4, "little")` does the same for a 4-byte value.
- **Break on a DLL function.** Open the Symbols tab, select `msvcrt.dll`, find the function such as `strcmp`, and press F2 on it.
- **Check the Call Stack tab on every stop.** A breakpoint on a DLL function also stops for the C runtime's startup code. Continue until the chain leads back to the program.
- **Run to user code.** Alt+F9 takes you out of the DLL and stops right after the call, back in the program's own code. Label what you find with `:`.
- **Find which frame owns a buffer.** Compare the buffer's address with RSP at each level of the call stack. The buffer belongs to the frame whose range contains it.
- **Work a checkpoint with a plan.** Use the method from Chapter 2 and the [analysis notes template](../templates/analysis-notes.md). Split the time between anchors, static analysis, a check in x64dbg and the write-up.

### The context

This capstone brings together the calling convention from [Chapter 10](10-the-stack-and-calling-convention.md), optimized code from [Chapter 11](11-optimized-code.md), stripped builds from [Chapter 12](12-library-code-and-stripped-builds.md) and floating point from [Chapter 13](13-floating-point.md). It also leans on little-endian bytes from [Chapter 3](03-numbers-bytes-and-text.md) and the method from [Chapter 2](02-approaching-an-unknown-program.md). Static analysis to find how something is built, and the debugger to read it from memory, is the pairing you will use on every real target. Part 4 starts in [Chapter 15](15-branches-loops-and-switches.md) and ends with the next checkpoint in [Chapter 18](18-wide-strings-and-command-line-arguments.md).

**If you remember one thing:** when a strings search finds nothing, read the stores, and let the library call show you where to look.

**Coming next.** Chapters 15 to 18 cover control flow and data: a menu program with a `switch`, loops of each kind, recursion and global data. You will recover jump tables, recognize loop shapes in assembly, and read code without the decompiler. In x64dbg you add conditional breakpoints, the command line and the graph view.

Next: [Chapter 15: Branches, loops and switches](15-branches-loops-and-switches.md)
