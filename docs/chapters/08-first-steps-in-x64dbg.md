# Chapter 8: First steps in x64dbg

x64dbg runs the program and lets you pause it at any instruction (dynamic analysis). Ghidra tells you what the code could do; x64dbg shows what it actually does with real values. In this chapter you set breakpoints, step through code, and read registers, the stack and memory.

You also change a program's behavior while it runs, and match the same address in both tools so you can switch between them.

**Time:** about 3 hours 10 minutes (20 minutes reading, 2 hours 50 minutes hands-on, including 1 hour 15 minutes of labs). **Before this chapter:** [Chapter 7](07-first-steps-in-ghidra.md). **Programs:** `lab/ch07` (`ex1` and `ex2` again), built with `make ch07`, and the labs in `lab/ch08` (`recycle` and `bikedock`), built with `make ch08`.

## Why am I learning this?

Ghidra shows you what the code could do. It can't show you the value in a register at one moment of one run. A debugger can. You pause the program at the instruction you care about, then read the real arguments, results and memory.

That speeds up your work. Instead of tracing a long calculation by hand, you stop after it and read the answer from RAX. Instead of decoding hidden data yourself, you let the program decode it and read it from memory. You can also change a register or a flag and see the effect in seconds. Real analysis moves back and forth like this all the time: Ghidra to read and name, the debugger to test a theory.

**New terms:** [breakpoint](../glossary.md#breakpoint), [step over](../glossary.md#step-over), [step into](../glossary.md#step-into), [system breakpoint](../glossary.md#system-breakpoint), [volatile register](../glossary.md#volatile-register), [serial fishing](../glossary.md#serial-fishing).

You need the Ghidra project from Chapter 7, with `main` and `make_serial` renamed. Keep your notes from Chapter 7 open; this chapter adds runtime values to them.

## Warm-up

Two questions on earlier chapters that this one builds on. Answer them from memory before you look anything up: the effort of recalling is what makes it stick, and a miss shows you what to look back at first. [How to study with this course](../how-to-study.md) explains why.

<details><summary>Quiz: In a stripped program, how does Ghidra show `main`?</summary>

- [ ] As `main`
- [x] As a name such as `FUN_140001450`
- [ ] As `entry`

Stripping removes the function names, so Ghidra names each function after its address. `entry` is the entry point, which is startup code, not `main`. Look back: [Chapter 7](07-first-steps-in-ghidra.md).

</details>

<details><summary>Quiz: Which registers may any call overwrite on Windows x64? (Choose all that apply.)</summary>

- [x] RAX
- [x] RCX
- [ ] RBX
- [x] RDX

RAX, RCX, RDX and R8 to R11 are volatile. RBX is nonvolatile: a function that uses it saves and restores it. Look back: [Chapter 4](04-registers-flags-and-jumps.md).

</details>

## A tour of x64dbg (55 min)

1. **Open a program.** Start `x64dbg.cmd` and use File → Open on `ex1.exe`. It pauses first at a system breakpoint inside Windows. Press F9 once to reach the program's own entry point.

Most of your work happens in the CPU tab. This drawing shows its default layout, paused on a breakpoint in `ex1`. It is a simplified sketch, not a screenshot; your addresses and some details will differ.

![x64dbg CPU tab, simplified layout](../images/x64dbg-cpu.svg)

- **1. Toolbar.** Run (F9), Pause (F12), Step into (F7), Step over (F8) and Run to return (Ctrl+F9). The circular arrow is Restart (Ctrl+F2). Hover over any button to see its name.
- **2. Tab row.** CPU is where you work. Breakpoints lists your breakpoints, Memory Map the loaded modules and their sections, Call Stack how you got here, and Symbols each module's base address (Exercise 8.3).
- **3. Disassembly.** The highlighted row marked RIP is the next instruction to run. A red address marks a breakpoint, set or cleared with F2.
- **4. Info box.** Details of the selected line, such as its section and `ex1.exe:$1490`, the offset from the module's base.
- **5. Registers and flags.** Values that changed at the last step turn red. Double-click a value to edit it.
- **6. Arguments.** x64dbg reads the first four arguments from RCX, RDX, R8 and R9 for you. "x64 fastcall" is its name for the 64-bit Windows convention. The values only mean something while you are paused on a `call`.
- **7. Dump.** Raw memory, in five Dump tabs. Right-click a register → Follow in Dump to fill one.
- **8. Stack.** The top row is where RSP points. x64dbg adds a "return to" comment next to each return address.
- **9. Command box and status bar.** "Paused" means you can read and change the state. "Running" means the program has control, and may be waiting for you to type in its console. The message beside it says why it stopped.

2. **Learn the CPU tab:**
   - **Disassembly** (top left): the current instruction is highlighted and RIP points at it.
   - **Registers** (top right): RAX, RCX, RDX and the rest, plus flags like ZF. Values that just changed turn red.
   - **Dump** (bottom left): raw memory. Right-click a register → Follow in Dump to see what it points at.
   - **Stack** (bottom right): local variables and return addresses.
3. **Control execution:**
   - F9 runs until the next breakpoint.
   - F8 steps over one instruction and doesn't follow calls inside it.
   - F7 steps into calls.
   - Ctrl+F9 runs until the current function returns.
   - F2 sets or clears a breakpoint.
   - Ctrl+F2 restarts the program.
4. **Find code by its strings.** Right-click in the disassembly → Search for → Current Module → String references. Double-click a result to jump to the code that uses it.
5. **Know the calling convention.** On 64-bit Windows, a function receives its first four arguments in **RCX, RDX, R8 and R9**, and returns its result in **RAX**. When you pause on a `call`, those registers tell you what is being passed.
6. **Change things while it runs.** Double-click a register to edit it, or double-click a flag like ZF to flip it. Press Space on an instruction to rewrite it.

Windows loads the program at a random address each run (ASLR), so x64dbg's addresses won't match Ghidra's `0x140000000` base. Exercise 8.3 fixes that.

**Why it matters.** Most debugging is this loop: find code, set a breakpoint, run, read the state, step. The argument registers at a `call` often explain a function faster than its code.

**What you should see.**

- Addresses are long, such as `00007FF6A1B21500`. The low digits match Ghidra's offsets; the high digits are the random base.
- x64dbg writes hex without `0x`, in lower case, and says `je`/`jne` where Ghidra says `JZ`/`JNZ`. They are the same instructions.
- The Registers pane shows full 64-bit registers. For an `int`, read only the low 8 hex digits.

**Reading the dump.** Each line shows an address, 16 bytes in hex, and the same bytes as text on the right. Text is easy to spot on the right; numbers are stored little-endian, so reverse a value's bytes to read it.

**Registers a call may change.** RAX, RCX, RDX and R8 to R11 are volatile: any call may overwrite them. So an argument is only in RCX while you are paused on the `call` itself. Chapter 10 covers which registers survive a call and why.

**Background:**

- Registers pane: [The 16 general-purpose registers](04-registers-flags-and-jumps.md#the-16-general-purpose-registers), [RIP, the instruction pointer](04-registers-flags-and-jumps.md#rip-the-instruction-pointer), [RFLAGS](04-registers-flags-and-jumps.md#rflags).
- Step 5: [The Windows x64 calling convention](10-the-stack-and-calling-convention.md#the-windows-x64-calling-convention) and [Volatile and non-volatile registers](10-the-stack-and-calling-convention.md#volatile-and-non-volatile-registers), in Chapter 10.
- Stack pane: [Call and ret](10-the-stack-and-calling-convention.md#call-and-ret), also in Chapter 10. For now, know that each `call` pushes the address to return to.
- Dump: [Little-endian byte order](03-numbers-bytes-and-text.md#little-endian-byte-order), [Text in a dump](03-numbers-bytes-and-text.md#text-in-a-dump).

**If it doesn't match.**

- If F7 takes you into a DLL such as `ntdll.dll`, press Ctrl+F9 to run to its end, then F8 to return. Use F8 on calls you don't need to see inside.
- If the program seems frozen, it is probably waiting for input in its own console window, which may be behind x64dbg.

### Practice: find the four panes (5 min)

**Practice.** Before Exercise 8.1, open `ex1.exe` and press F9 until the status bar says "Paused" at the program's entry point. For each step, write down your prediction first, then check it.

1. **Disassembly and registers.** Predict: the highlighted row's address equals which register? Compare them.
2. **Step once.** Before you press F8, predict which register must turn red. Press F8 and check. Others may change too.
3. **Stack.** Predict: the top row's address equals which register? Compare them.
4. **Dump.** Right-click RSP → Follow in Dump. Predict how the first 8 bytes in the dump relate to the value in the top row of the Stack pane. Check, then press Ctrl+F2 to restart.

The answer key has the expected results.

<details><summary>Quiz: Which key runs the program until the next breakpoint?</summary>

- [ ] F2
- [ ] F7
- [ ] F8
- [x] F9

F9 runs; F2 sets or clears a breakpoint; F7 steps into a call; F8 steps over it.

</details>

<details><summary>Quiz: You stepped into a call and landed in `ntdll.dll`. How do you get back to your program?</summary>

- [x] Ctrl+F9 to run to the end of the function, then F8
- [ ] F2
- [ ] Restart the program

Ctrl+F9 runs until the current function returns; one F8 then steps over the `ret` back into the caller. Use F8 on calls you don't need to see inside.

</details>

<details><summary>Quiz: At a `call`, which register holds the first argument on Windows x64?</summary>

- [ ] RAX
- [x] RCX
- [ ] RDI
- [ ] RDX

The first four integer or pointer arguments go in RCX, RDX, R8 and R9. RDI is the first argument on Linux, not Windows. RAX holds the return value afterwards.

</details>

## Exercise 8.1: Watch the password check in ex1 (20 min)

1. Use String references to find "Access denied." and jump to it.
2. Scroll up to the `call` to `strcmp` and press F2 on it.
3. Press F9, then type a wrong password in the program's console window.
4. When it pauses, follow RCX and RDX in the dump. One is your input; the other is the real password.
5. Press F8 to step over the call and read the result in RAX. Step to the conditional jump just after it, flip ZF, and press F9. Check that you see "Access granted!" with the wrong password.

**Why it matters.** Data a program hides on disk must sit in memory, readable, when it is used. The debugger shows it to you.

**What you should see.**

- The two pointers look different. Your input is on the stack, at a low address such as `000000xxxxxxxxxx`. The password is in `.rdata`, near the module's base.
- In the dump, both are readable text in the right-hand column, each ending with a `00` byte.
- After F8, EAX is nonzero for a wrong password, often 1 or `FFFFFFFF` (-1). Only zero means equal.

**Background:** [Flipping ZF to take the other branch](04-registers-flags-and-jumps.md#flipping-zf-to-take-the-other-branch) walks through step 5. [Signed and unsigned numbers](03-numbers-bytes-and-text.md#signed-and-unsigned-numbers) explains why -1 shows as `FFFFFFFF`.

**If it doesn't match.**

- Flip ZF while paused on the jump itself. If you flip it on the `test`, running the `test` resets it.
- If RCX doesn't point at text, you are past the `call`. RCX and RDX are volatile, so restart and stop exactly on the `call`.

### Another example: three arguments at a call

Pause the door-code checker from [Chapter 7's extra example](07-first-steps-in-ghidra.md#another-example-a-length-check-then-memcmp) on its `call memcmp`, with the input "swordfiss". You would see something like:

```
RCX = 000000000061FDF0   dump: 73 77 6F 72 64 66 69 73 73 00   swordfiss.
RDX = 00007FF7E5C1A000   dump: 73 77 6F 72 64 66 69 73 68 00   swordfish.
R8  = 0000000000000009   a count, not a pointer
```

Your note: "arg1 = my input (stack), arg2 = secret (`.rdata`), arg3 = 9 = length". Following R8 in the dump would show nothing useful. Small values like this are usually counts or sizes.

## Exercise 8.2: Fish a valid serial from ex2 (20 min)

1. Find the call to `make_serial`, the function you renamed in Exercise 7.2, by searching for its strings.
2. Set a breakpoint on the instruction right after that call.
3. Run it, enter your name and any serial.
4. Read RAX when it stops. That is the correct serial for your name, in hex. Run the program again without the debugger and check it, then compare it with what your keygen prints.

**Why it matters.** Sometimes you only need an algorithm's output, not its details. Letting the program compute the answer is called serial fishing, and it is a quick way to test a keygen.

**What you should see.** The breakpoint stops on the instruction that uses the result, usually a `mov` from EAX. RAX's top 8 hex digits are zero, because the function returns a 32-bit value and writing EAX clears the top half.

**Background:** [Writing a piece: what happens to the rest](04-registers-flags-and-jumps.md#writing-a-piece-what-happens-to-the-rest) explains the zeroed top half.

**If it doesn't match.**

- With the breakpoint on the `call` itself, RAX holds an old value. Press F8 once.
- If your keygen and RAX disagree, trust RAX. Look for a missing mask, a wrong start value, or a constant read in decimal instead of hex.

## Exercise 8.3: Line up the addresses in both tools (20 min)

Put the two tools side by side first, so you can read one while you type in the other. Close them, then start `Workbench.cmd` with the full path of `ex2.exe`, such as:

```bat
RE-Portable\Workbench.cmd C:\RE\reverselearning\lab\bin\ch07\ex2.exe
```

Ghidra opens on the left and x64dbg, with `ex2.exe` loaded, on the right. Open `ex2.exe` from your `ch07` project in Ghidra; the CodeBrowser takes the left half when it appears. (Without the launcher: click a window and press Win+Left or Win+Right.)

1. In x64dbg, open the Symbols tab and note the base address of `ex2.exe`.
2. In Ghidra, open Window → Memory Map, click the house icon (Set Image Base), and enter that base.
3. Pick an instruction in `make_serial` in Ghidra, press Ctrl+G in x64dbg, and go to the same address. Check that it's the same instruction.
4. Without changing the base: offset = Ghidra address − `0x140000000`, and the x64dbg address = base + offset. Work out one address this way and check it.

Restart the program and the base changes. Redo step 2 or use the offset method.

**Why it matters.** You will switch tools all the time: Ghidra to read and name, x64dbg to test. Address mapping saves searching for strings at every switch, and the two tools side by side save hunting for windows. Analysts usually work this way, often on two monitors; plugins such as ret-sync can even move Ghidra's cursor as you step in the debugger, but the base and the offset are what make any of it work.

**What you should see.** After step 2, every Ghidra address changes to match x64dbg, and your renames and comments stay on the right instructions.

**Another conversion.** Ghidra shows `0x140001A7C`, and the base is `00007FF7E5C10000`. The offset is `0x1A7C`, so x64dbg shows `00007FF7E5C11A7C`. In reverse, x64dbg's `00007FF7E5C1162B` is offset `0x162B`, which is `0x14000162B` in Ghidra.

**Background:** [ASLR: why x64dbg's addresses differ](06-a-program-in-memory.md#aslr-why-x64dbgs-addresses-differ) works through the sum. [In x64dbg](06-a-program-in-memory.md#in-x64dbg) describes the Memory Map and Symbols tabs.

**If it doesn't match.**

- Use the base of `ex2.exe`, not of `ntdll.dll` or `kernel32.dll`. A base always ends in `0000`; one ending in `1000` is the start of `.text`.
- If the instructions differ, check that both tools have the same `.exe`. A rebuild with `make` makes a new file.

## In the Note Atlas

Two things in the Note Atlas (`Atlas.cmd`) help with Exercise 8.3:

- In a program's **Target**, enter **x64dbg base (this run)**: the `.exe`'s base from x64dbg's Symbols tab. Every RVA in your notes then shows its x64dbg address too, the Address map gains an x64dbg column, and you can paste an x64dbg address into any RVA field: the Atlas subtracts the base. Restart the program and the base changes, so update this one field; your notes stay the same.
- On the **Tools** page, **Ghidra and x64dbg addresses** converts between a Ghidra address, an x64dbg address and the RVA, and explains the sum. Work Exercise 8.3 step 4 by hand first, then check it there.

When a debugger session changes your mind, take a snapshot first (**Sessions** tab, "Take a snapshot now"), then edit. Comparing it with now later shows what the session taught you: confidence raised, a purpose rewritten, a hypothesis refuted.

## Labs

Two labs put this chapter to work on new programs. Build them with `make ch08`.

### Lab 8A: A service PIN for the deposit machine (30 min)

**Program:** `bin/ch08/recycle.exe`, from [labA\_recycle.c](../../lab/ch08/labA_recycle.c). Don't open the source until you have solved it.

The RB-9 deposit machine at the community centre pays out tokens for bottles and cans. Its service hatch opens with a PIN, and the technician who knew it has moved away. The machine works the PIN out from its calibration table every time it starts, so the PIN is not stored anywhere as text.

**Goal:** read the PIN from a register at a breakpoint. Don't work out the arithmetic by hand; let the program do it.

**Hand in:** the PIN in decimal, the offset of the instruction where you read it, and the register value you saw there in hex.

Keep your notes in the Note Atlas (`Atlas.cmd`), and enter this run's x64dbg base in the program's Target so your offsets convert for you.

<details><summary>Hint 1</summary>

Start from the strings, as in Exercise 8.1. "Wrong PIN." leads you into `main`. Just above it, find the `call` whose result `main` compares with the number you typed.

</details>

<details><summary>Hint 2</summary>

Read the branches before that `call`. Some inputs make `main` skip the call altogether, and then your breakpoint never fires. Make sure what you type reaches it.

</details>

<details><summary>Hint 3</summary>

Set the breakpoint on the instruction right after the `call`, as in Exercise 8.2. That instruction compares EAX with a stack slot. Check which side holds your number and which holds the machine's.

</details>

<details><summary>Hint 4</summary>

The register shows the PIN in hex, and the program reads it in decimal. Convert it with the Atlas's Number converter (Tools page) or `int('...', 16)` in Python, then run `recycle.exe` outside the debugger.

</details>

**Done when:** outside x64dbg, `recycle.exe` accepts your PIN, prints "Service menu open." and exits with 0 (`echo $?` in the Devkit shell).

### Lab 8B: Two codes for the bike dock (45 min)

**Program:** `bin/ch08/bikedock.exe`, from [labB\_bikedock.c](../../lab/ch08/labB_bikedock.c). Don't open the source until you have solved it.

A city-bike dock asks for a member name, then an unlock code, then a ride token. Both codes are worked out from the name. A member called `velo-fan` has lost the card that lists their codes, and the dock's owner wants to know whether you can get the codes for any name.

**Goal:** get both codes for `velo-fan`, then for a name of your own, by reading them at runtime. In Ghidra, find the two functions that compute them and say what each one takes as input.

Keep your notes in the Note Atlas (`Atlas.cmd`), with guided analysis on if you want a checklist.

**Done when:** outside x64dbg, `bikedock.exe` prints "Ride started. Have a good trip!" and exits with 0, both for `velo-fan` and for your own name.

<details><summary>Hint 1</summary>

The token is only checked after the unlock code passes, so one breakpoint is not enough. Set one after each call that computes a code. To reach the second, either restart and type the first code, or flip ZF on the jump after the first compare.

</details>

<details><summary>Hint 2</summary>

The two prompts read numbers differently. Look at what reads each one, and remember how `ex2` read its serial in Chapter 7.

</details>

## Check yourself

1. You flip ZF while paused on `test eax, eax`, press F9, and still see "Access denied.". Why?
2. You stop on the instruction after `call strcmp` and RCX no longer points at your input. Why not?
3. After `strcmp` returns, EAX is `FFFFFFFF`. What value is that, and what does it tell you?
4. At a `call`, R8 is `0000000000000009`. Is it worth following in the dump?
5. RAX is `00000000CFB71247` after `make_serial` returns. Why are the top 8 hex digits zero?
6. x64dbg's Symbols tab gives `ex2.exe` a base of `00007FF6A1B20000`. Which Ghidra address (default base) matches x64dbg's `00007FF6A1B21500`?
7. You find a "base" ending in `1000`. What have you found instead?
8. The status bar says "Running", and nothing happens for a minute. What is the likely cause?

<details><summary>Answers</summary>

1. Running the `test` recomputes ZF and undoes your flip. Flip it while paused on the jump itself.
2. RCX is volatile: `strcmp` was free to overwrite it. Arguments are only reliable while paused on the `call`.
3. -1, read as a signed `int`. Any nonzero result means the strings differ.
4. No. A small value like 9 is a count or size, not a pointer; here it is the number of bytes to compare.
5. The function returns a 32-bit value in EAX, and writing EAX clears the top half of RAX.
6. The offset is `0x1500`, so `0x140001500`.
7. The start of `.text`, one page above the real base. A base always ends in `0000`.
8. The program is waiting for input in its own console window, which may be hidden behind x64dbg. Find that window and type your input.

</details>

## Beyond this chapter

These optional challenges go past the chapter's exercises and are outside its time estimate. Hints and expected results are in [lab/solutions/ch08/extra-credit.md](../../lab/solutions/ch08/extra-credit.md), which contains spoilers.

Never edit the files in `lab/ch07` or `bin/ch07`; save each patched program under a new name. To save a patch, use File → Patch file (Ctrl+P) → Patch File. [Exercise 9.3](09-capstone-solve-and-patch-ex3.md#exercise-93-patch-the-program-30-min) covers patching in full, including when to NOP a jump and when to make it a `jmp`.

### 1. Two ways to break ex1 (★)

**Goal:** make two patched copies of `ex1.exe`. In one, NOP the jump after `strcmp`; in the other, reverse it (`jne` to `je`, or the other way round).

**Hand in:** both files, and a table of what each prints for the right password and two wrong ones. Explain the difference in one sentence.

### 2. Let short names into ex2 (★)

**Goal:** `ex2.exe` refuses names shorter than 4 characters. Find that check in Ghidra, patch it in x64dbg so a 2-character name passes, and save the copy.

**Hand in:** the offset of the check and the instruction before and after your patch. Add a serial for the name `ab` from your keygen, accepted by your patched copy.

## Answer key

Try each exercise for at least 15 minutes before you look here. Addresses depend on your compiler, so they're left out.

| Exercise | Hint | Answer |
| --- | --- | --- |
| Practice | Every pane shows the same moment in the run | The highlighted row's address is RIP, and RIP turns red after F8. The Stack's top row is at RSP. The dump's first 8 bytes are the top stack value with its bytes in reverse order (little-endian). |
| 8.1 | At -O0, the result goes into EAX and is followed by `test eax, eax` and `jne`/`jnz` | RCX holds your input and RDX the password; flipping ZF takes the granted branch |
| 8.2 | Break on the instruction straight after the `call` | RAX holds the serial; for "alice" it's `0xCFB71247` |
| 8.3 | Use the base of `ex2.exe` from the Symbols tab | The instruction at base + offset in x64dbg is the one at `0x140000000` + offset in Ghidra |
| Lab 8A | Type digits only, and break on the instruction after the `call` that `main` compares your number with | The PIN is **110674**: EAX is `0x1B052` after the call. [walkthrough](../../lab/solutions/ch08/labs.md#lab-8a-a-service-pin-for-the-deposit-machine) |
| Lab 8B | One breakpoint after each code's `call`; the token prompt reads hex | For `velo-fan`, the unlock code is **729803** and the ride token is **2e080374** (hex). [walkthrough](../../lab/solutions/ch08/labs.md#lab-8b-two-codes-for-the-bike-dock) |

## Key takeaways

A study guide for this chapter. Read it before you move on, and come back to it when a later chapter builds on this one.

### What's important

- **Dynamic analysis.** x64dbg runs the program and pauses it at any instruction. Ghidra tells you what the code could do; the debugger shows what it actually does with real values.
- **Arguments and return value.** On 64-bit Windows the first four arguments go in RCX, RDX, R8 and R9, and the result comes back in RAX. Paused on a `call`, these registers tell you what is being passed.
- **Volatile registers.** RAX, RCX, RDX and R8 to R11 may be overwritten by any call. An argument is only reliable while you are paused on the `call` itself.
- **Hidden data is visible in memory.** Data a program hides on disk must sit in memory, readable, when it is used. Follow a pointer in the dump to read it.
- **Flags decide branches.** Flipping ZF on a conditional jump takes the other branch. Flip it on the jump itself, because running a `test` recomputes ZF.
- **Serial fishing.** Sometimes you only need an algorithm's output. Break right after the call and read the result in RAX, then check your keygen against it.
- **ASLR and offsets.** Windows loads the program at a random base each run. The offset from the base is the same in both tools, so offset = Ghidra address − `0x140000000`, and x64dbg address = base + offset.

### What's useful

- **Execution keys.** F9 runs, F8 steps over, F7 steps into, Ctrl+F9 runs until the function returns, F2 toggles a breakpoint, and Ctrl+F2 restarts.
- **The CPU tab.** Disassembly, Registers, Dump and Stack show the current instruction, register values (red when changed), raw memory, and locals with return addresses.
- **Around the panes.** The info box under the disassembly details the selected line, the Arguments pane under the registers reads RCX, RDX, R8 and R9 for you, and the status bar says "Paused" or "Running".
- **String references.** Right-click in the disassembly → Search for → Current Module → String references, then double-click a result to reach the code.
- **Follow in Dump.** Right-click a register → Follow in Dump to see what it points at. Small values such as 9 are counts or sizes, not pointers.
- **Edit while it runs.** Double-click a register to edit it, double-click a flag to flip it, and press Space to rewrite an instruction.
- **Set Image Base.** In Ghidra, Window → Memory Map → the house icon sets the base to the one from x64dbg's Symbols tab. A real base ends in `0000`.
- **Side by side.** `Workbench.cmd` starts Ghidra on the left and x64dbg on the right (`/32` for x32dbg, `/atlas` adds your notes, a full path opens that program in the debugger). Win+Left and Win+Right do the same by hand.
- **One breakpoint per value.** When a second value is only computed after a first check passes, break after each `call`. Flip ZF to get past the first check without its answer.
- **Escape a DLL.** If F7 lands in `ntdll.dll`, press Ctrl+F9, then F8 to return. Use F8 on calls you don't need to see inside.

### The context

This chapter adds the debugger to the Ghidra work of [Chapter 7](07-first-steps-in-ghidra.md), and uses the registers and flags of [Chapter 4](04-registers-flags-and-jumps.md) and the image base and ASLR of [Chapter 6](06-a-program-in-memory.md). Real analysis moves back and forth like this all the time: Ghidra to read and name, the debugger to test a theory. [Chapter 9](09-capstone-solve-and-patch-ex3.md) uses both tools to beat an anti-debugging check and patch a program. [Chapter 10](10-the-stack-and-calling-convention.md) explains the calling convention, the volatile registers and the return addresses on the Stack pane in full.

**If you remember one thing:** pause on the `call`, read RCX, RDX, R8 and R9, step over it, and read RAX.

Next: [Chapter 9: Capstone: solve and patch ex3](09-capstone-solve-and-patch-ex3.md)
