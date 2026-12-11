# Chapter 27: 32-bit code

Every program so far has been 64-bit. Plenty of Windows software is still 32-bit: older programs, games, plugins, and many crackmes. It runs on 64-bit Windows through a compatibility layer, and it looks different in the disassembly: eight smaller registers, arguments on the stack, absolute addresses in the code, and several calling conventions where 64-bit Windows has one.

This chapter teaches the 32-bit differences by putting them next to what you know. One of its programs is Chapter 10's `ex4` rebuilt for 32-bit, so you can compare the same source in both forms.

**Time:** about 2 hours 45 minutes (35 minutes reading, 2 hours 10 minutes hands-on), plus about 1 hour 30 minutes of [labs](#labs). **Before this chapter:** [Chapter 10](10-the-stack-and-calling-convention.md) (the stack and the 64-bit calling convention) and [Chapter 25](25-the-pe-format-and-the-loader.md) (PE32 headers). **Programs:** `lab/ch27`, built with `make ch27`; all of them are 32-bit.

## Why am I learning this?

A 32-bit program won't open in x64dbg, decompiles with a different calling convention in Ghidra, and reads its arguments from places that make no sense if you expect RCX and RDX. Once you know the 32-bit conventions, a function's last instruction (`ret` or `ret 8`) tells you how it was called, and a call's setup tells you how many arguments it takes. Everything else you have learned, from strings and XREFs to structs and vtables, works the same.

**New terms:** [x86](../glossary.md#x86), [cdecl](../glossary.md#cdecl), [stdcall](../glossary.md#stdcall), [fastcall](../glossary.md#fastcall), [thiscall](../glossary.md#thiscall), [name decoration](../glossary.md#name-decoration), [WoW64](../glossary.md#wow64)

By the end of this chapter you can:

1. Tell a 32-bit program from a 64-bit one in every tool, and open it in the right debugger.
2. Read 32-bit registers, stack frames and argument slots.
3. Recognize cdecl, stdcall, fastcall and thiscall from a call and from a function's `ret`.
4. Follow 64-bit arithmetic done with 32-bit registers.

## Warm-up

Two questions on earlier chapters that this one builds on. Answer them from memory before you look anything up: the effort of recalling is what makes it stick, and a miss shows you what to look back at first. [How to study with this course](../how-to-study.md) explains why.

<details><summary>Quiz: How many bytes of shadow space does a caller reserve on Windows x64?</summary>

Answer: 32
Answer: 0x20

The caller always reserves 32 bytes above the return address. This chapter's 32-bit code has no shadow space: its arguments are on the stack. Look back: [Chapter 10](10-the-stack-and-calling-convention.md).

</details>

<details><summary>Quiz: Writing a 16-bit value to AX changes which part of EAX?</summary>

- [x] Only the low 16 bits; the rest stay as they were
- [ ] All 32 bits: the top half is zeroed
- [ ] The top 16 bits

Writing an 8-bit or 16-bit piece leaves the other bits unchanged. Only a 32-bit write zeroes the top half of the 64-bit register. Look back: [Chapter 4](04-registers-flags-and-jumps.md).

</details>

## Build the practice programs

This chapter's sources are in the repo's `lab/ch27` folder. Every program here is built with the kit's 32-bit GCC, from `w64devkit32`. You don't need to open `Devkit32.cmd`: `Devkit.cmd` tells `make` where the 32-bit compiler is (as `CC32DIR`), and the chapter's Makefile marks each program as 32-bit. As before, don't read the sources once they are built.

[**ex1\_conventions.c**](../../lab/ch27/ex1_conventions.c): a gate code built from three helpers, each with a different calling convention

The build also makes `ex4x86.exe`, which is [Chapter 10](10-the-stack-and-calling-convention.md)'s `ex4` built for 32-bit, and `garage.exe` and `arcade.exe` for the [Labs](#labs).

```bash
make ch27     # builds bin/ch27/ex1.exe, ex4x86.exe, garage.exe and arcade.exe, all PE32
```

If `make` says it is skipping the 32-bit programs, the kit has no 32-bit compiler, or you built from an older `Devkit.cmd`. Run the build script again (it adds `w64devkit32` and updates the launchers), and open a new `Devkit.cmd`. The listings in this chapter come from MinGW-w64 GCC 13 for i686; your addresses and some instruction choices may differ.

## 32-bit in every tool

| | 32-bit (x86, PE32) | 64-bit (x86-64, PE32+) |
| --- | --- | --- |
| `objdump -f` | `file format pei-i386` | `pei-x86-64` |
| Detect It Easy | `PE32` | `PE64` |
| Header | Machine 0x14c, Magic 0x10b | Machine 0x8664, Magic 0x20b |
| Image base | 0x400000 | 0x140000000 |
| Debugger | `x32dbg.cmd` | `x64dbg.cmd` |
| Ghidra language | `x86:LE:32` | `x86:LE:64` |
| Pointer and `long` | 4 bytes and 4 bytes | 8 bytes and 4 bytes |

On 64-bit Windows, 32-bit programs run under **WoW64** (Windows 32-bit on Windows 64-bit). They get the 32-bit versions of the system DLLs, from `C:\Windows\SysWOW64` (which, despite its name, holds the 32-bit ones), and x32dbg shows those in its Symbols tab. Process Explorer marks them as 32-bit.

<details><summary>Quiz: An optional header's Magic is `0x10b`. What is the file?</summary>

- [x] PE32: a 32-bit program
- [ ] PE32+: a 64-bit program
- [ ] A DLL

0x10b is PE32 and 0x20b PE32+. Whether it is a DLL is in the file header's Characteristics (0x2000).

</details>

## Registers and frames

**Understand.** x86 has eight general registers of 32 bits: EAX, EBX, ECX, EDX, ESI, EDI, EBP and ESP. They are the low halves of the 64-bit registers you know; R8 to R15 don't exist. EIP is the instruction pointer. The 16-bit and 8-bit pieces (AX, AL, AH and so on) work as in [Chapter 4](04-registers-flags-and-jumps.md).

With so few registers, 32-bit code keeps more on the stack. A function at `-O0` sets up a frame the way you know, with 4-byte slots:

```text
            ...
 [ebp+0x10]  argument 3
 [ebp+0x0c]  argument 2
 [ebp+0x08]  argument 1          <- arguments start here
 [ebp+0x04]  return address
 [ebp]       saved EBP           <- EBP points here after push ebp / mov ebp, esp
 [ebp-0x04]  first local
            ...
```

There is no shadow space and no register arguments in the default convention: every argument is on the stack, the first one lowest. So in 32-bit code, `[ebp+8]` is the first argument, `[ebp+0xc]` the second, and so on in 4-byte steps (an 8-byte argument, such as a `long long` or `double`, takes two slots). Negative offsets are locals.

**No RIP-relative addressing.** 32-bit code reaches globals and strings with absolute addresses: `mov dword ptr [esp], 0x410044` passes the address of a string directly. Ghidra and x32dbg show these as addresses near 0x400000. Every such address in the code needs a base relocation ([Chapter 25](25-the-pe-format-and-the-loader.md#base-relocations)), type 3 (HIGHLOW), so a 32-bit program's `.reloc` is much larger than a 64-bit one's.

**Return values.** EAX holds the result; a 64-bit result comes back in EDX:EAX (high half in EDX); a `float` or `double` in ST(0), the top of the x87 floating-point register stack, not in XMM0.

<details><summary>Quiz: In a 32-bit function, after `push ebp` / `mov ebp, esp`, where is its second argument?</summary>

Answer: [ebp+0xc]
Answer: ebp+0xc
Answer: [ebp+12]

`[ebp]` is the saved EBP, `[ebp+4]` the return address, `[ebp+8]` the first argument and `[ebp+0xc]` the second.

</details>

## The calling conventions

**Understand.** 64-bit Windows has one calling convention. 32-bit Windows has four in common use. They differ in where arguments go and who removes them from the stack afterwards:

| Convention | Arguments | Who removes them | The callee ends with | Used for | GCC symbol name |
| --- | --- | --- | --- | --- | --- |
| **cdecl** | All on the stack, right to left | The caller (`add esp, N`, or GCC reuses its area) | `ret` | C functions by default, `printf` | `_name` |
| **stdcall** | All on the stack, right to left | The callee | `ret N` | The Windows API (`WINAPI`) | `_name@N` |
| **fastcall** | First two 4-byte ones in ECX and EDX, the rest on the stack | The callee | `ret N` (or `ret` if all fit in registers) | Some speed-sensitive code | `@name@N` |
| **thiscall** | `this` in ECX, the rest on the stack | The callee | `ret N` | C++ member functions | the C++ mangled name |

N is the number of bytes of arguments: 4 per `int` or pointer, 8 per `long long` or `double`. The symbol names, called **name decoration**, appear only when a program has symbols, or in its exports and imports, such as `_MessageBoxA@16` in an import library.

The most useful single clue is the callee's last instruction. `ret 0xc` means "I remove 12 bytes of arguments": the function is stdcall, fastcall or thiscall, and takes 12 bytes on the stack, often three arguments. A plain `ret` with arguments read from `[ebp+8]` and up means cdecl. Ghidra uses the same clue during analysis, and you can set the convention by hand in Edit Function Signature.

![The 32-bit stack in a callee, then after ret (cdecl) and after ret 8 (stdcall)](../images/conventions32.svg)

**Observe.** `ex1`'s `main` calls its three helpers like this (from a build with symbols, so the names show):

```nasm
mov     dword ptr [esp+0x8], 0x9        ; cdecl: third argument
mov     dword ptr [esp+0x4], 0x5        ; second
mov     dword ptr [esp], 0xc            ; first, lowest
call    _mix                            ; _mix: plain C name
mov     dword ptr [esp+0x4], 0x4        ; stdcall: second argument
mov     dword ptr [esp], eax            ; first: mix's result
call    _weigh@8                        ; 8 bytes of arguments
sub     esp, 0x8                        ; put back the 8 bytes weigh removed
mov     edx, 0x55                       ; fastcall: second argument in EDX
mov     ecx, eax                        ; first in ECX: weigh's result
call    @shift@8
```

GCC doesn't `push` arguments one by one. It reserves an area once, at the start of the function, and writes each call's arguments into it with `mov [esp+N]`, which looks different but means the same thing: `[esp]` is the first argument at the call. Other compilers `push` them, right to left, so the last `push` before a `call` is the first argument. After a stdcall call, GCC has to put back the bytes the callee removed (`sub esp, 0x8`), because it keeps its area at a fixed place.

The callees end differently:

```nasm
_mix:        ...  mov edx, [ebp+0x8] ... sub eax, [ebp+0x10]   pop ebp   ret         ; cdecl
_weigh@8:    ...  mov eax, [ebp+0x8] / imul eax, [ebp+0xc] / add eax, 7   ret 0x8     ; stdcall
@shift@8:    ...  mov [ebp-0x4], ecx / mov [ebp-0x8], edx ... shl / xor   ret         ; fastcall: both in registers
```

`shift` takes its two arguments in ECX and EDX, so nothing is on the stack and it ends with a plain `ret`, like cdecl. Its first instructions, saving ECX and EDX into locals before anything has set them, give it away.

**Practice** is Exercise 27.1, with a prediction first. **Apply** is Lab 27A.

<details><summary>Quiz: A 32-bit function ends with `ret 0x8`. Which conventions could it use?</summary>

- [x] stdcall
- [x] fastcall
- [ ] cdecl
- [x] thiscall

`ret N` means the callee removes its own stack arguments, which stdcall, fastcall and thiscall do. A cdecl function ends with a plain `ret`, and its caller cleans up.

</details>

## 64-bit numbers on a 32-bit CPU

A `long long` doesn't fit in one 32-bit register, so 32-bit code keeps it in two: a low half and a high half, usually EAX and EDX, or two neighbouring stack slots (low first, little-endian). Arithmetic becomes several instructions:

- **Add and subtract:** `add` on the low halves, then `adc` (add with carry) on the high halves; `sub` then `sbb`.
- **Multiply:** `mul` multiplies two 32-bit values into a 64-bit result in EDX:EAX; the cross terms are added into EDX with `imul`. Three multiplies and two adds make one 64-bit multiply.
- **Divide and remainder:** there is no single instruction, so GCC calls a helper from its runtime library: `__divdi3` and `__moddi3` (signed), `__udivdi3` and `__umoddi3` (unsigned). Each takes two 64-bit values as four stack slots and returns EDX:EAX.

In a stripped program the helpers have no names. Recognize them by their shape: a call with four 4-byte arguments, the two halves of each number, and a result used as EDX:EAX. Its body is long, with loops and shifts; don't read it, test it: run with known values, or compare with Python.

**Practice** is Lab 27B.

## 32-bit in Ghidra and x32dbg (10 min)

1. **Import.** Ghidra detects PE32 and chooses `x86:LE:32` with the `windows` compiler spec. Analysis then guesses each function's convention from its `ret` and its register use.
2. **Fix a convention.** If the decompiler shows a parameter that is "never used" while the function reads ECX, set its convention: Edit Function Signature → Calling Convention → `__fastcall` or `__thiscall`; for `ret N` functions with stack arguments, `__stdcall`.
3. **Stack slots in the decompiler.** Ghidra names stack arguments `param_1`, `param_2` from `[ebp+8]` up, and locals `local_8` and so on by their distance below the return address.
4. **x32dbg.** Same layout and keys as x64dbg; the registers are EAX to EDI and EIP. At a `call`, `[esp]`, `[esp+4]` and up are the arguments: the stack pane (bottom right) shows them, and x32dbg's info box often names them for known APIs. After a `ret N`, ESP is N bytes higher than you might expect.
5. **The Atlas.** The **32-bit arguments** tool lists where each argument is and who removes it, for each convention.

### Exercise 27.1: Three conventions in one program (30 min)

1. Check what `ex1.exe` is: `objdump -f bin/ch27/ex1.exe`, or `diec`. Import it into a new Ghidra project `ch27`.
2. Find `main` from "Gate code: ". Find the three calls after the `scanf` and before the compare.
3. **Predict first:** for each call, from the setup alone (the `mov [esp+N]` and the registers set just before), write down how many arguments it takes and which convention it might be.
4. Open each callee. Note how it reads its arguments (`[ebp+8]` and up, or ECX and EDX) and how it ends (`ret` or `ret N`). Settle each convention, and set it in Ghidra.
5. Write each helper's formula with its arguments, and the values `main` passes. Note which call's result feeds which.
6. Work out the gate code and run `ex1.exe` with it.
7. Record the three in the Atlas's **Calling conventions (32-bit)** part.

**Write down:** each helper's convention, arguments, cleanup and formula, and the gate code.

**What you should see.** One plain C function, one that ends with `ret 0x8` and one that takes ECX and EDX. The gate code is in the [Answer key](#answer-key).

**If it doesn't match.** If a callee's decompiled code seems to ignore its parameters, Ghidra has the wrong convention: read the Listing, and fix the signature.

### Exercise 27.2: The same program, 32-bit and 64-bit (30 min)

`ex4x86.exe` is [Chapter 10](10-the-stack-and-calling-convention.md)'s `ex4`, built for 32-bit. Open your notes from Exercise 10.2.

1. Import `ex4x86.exe` and find the call to the function you named `zone_key` in Chapter 10, from the same strings and call chain.
2. **Predict first:** `zone_key` takes six `int` arguments. Write down where each one is at the call, and where `zone_key` reads each, in the 32-bit build.
3. Check your prediction in the Listing. How many argument slots does `main`'s caller set up, and how does `zone_key` end?
4. Compare the two builds' `zone_key` side by side: registers, stack offsets, and the length of the function.
5. In x32dbg, break on the call and read the six arguments on the stack (the stack pane, from `[esp]` up).
6. Check that the access code from Chapter 10 opens the door here too.

**Write down:** a table with each argument's place in both builds, and the differences you see in the function.

### Exercise 27.3: Read stdcall arguments in x32dbg (20 min)

1. Open `ex1.exe` in `x32dbg.cmd` (not x64dbg: check the title bar).
2. Put a breakpoint on the call to the stdcall helper. Run, and type any number.
3. When it stops, read `[esp]` and `[esp+4]` in the stack pane, and ESP's value.
4. Step over the call (F8). Read ESP again: how much did it change, and why? Then step over the next instruction.
5. Step into the fastcall helper (F7) and read ECX and EDX at its first instruction.

**Write down:** ESP before and after the stdcall call and after the next instruction, and the two registers at the fastcall helper.

## In the Note Atlas

From this chapter, a program's notes have a **Calling conventions (32-bit)** part: for each 32-bit function you study, its convention, its arguments, who removes them (`ret N` or the caller) and its decorated name if you saw one. **Read the file** fills in the Target with PE32 values: image base 0x400000, Machine x86.

On the Tools page, **32-bit arguments** shows where each argument of a 32-bit function is, at the call and in the callee, who removes them, and the decorated name, for cdecl, stdcall, fastcall and thiscall.

## Labs

Two labs put this chapter to work. Build them with `make ch27`; both are 32-bit.

### Lab 27A: The parking garage's exit barrier (40 min)

**Program:** `bin/ch27/garage.exe`.

It is past midnight, the parking garage's pay station is broken, and the exit barrier wants an exit code for your ticket. The code is the fee, worked out from your ticket by the barrier's own program.

**Goal:** find the exit code that prints "Barrier up.".

**Hand in:** the two helpers' conventions and arguments, the fee formula with the values the program passes, and the code.

<details><summary>Hint 1</summary>

`main` calls two helpers after the `scanf`. One sets up five argument slots; one ends with `ret 0x8`.

</details>

<details><summary>Hint 2</summary>

The five-argument helper is cdecl: read its arguments from `[ebp+8]` up, in 4-byte steps. Write down which constant `main` stores in each slot: `[esp]` is the first argument.

</details>

<details><summary>Hint 3</summary>

The helper subtracts a percentage (a multiply, then a division by 100 as a multiply by a magic number, [Chapter 11](11-optimized-code.md)), adds a night fee if one argument is non-zero, and caps the result.

</details>

<details><summary>Hint 4</summary>

The stdcall helper only compares your number with the fee. Its two arguments are your number and the cdecl helper's result.

</details>

**Done when** `garage.exe` prints "Barrier up. Drive safely."

### Lab 27B: The arcade's hall of fame (50 min)

**Program:** `bin/ch27/arcade.exe`.

An old arcade cabinet keeps a hall of fame, and adding a name needs a checksum of the score, which the cabinet's owner has lost. The top score is 4,812,377,640: too big for 32 bits.

**Goal:** find the checksum that prints "Hall of fame updated".

Record it in the Note Atlas, with the helper's convention.

<details><summary>Hint 1</summary>

The checksum function takes the initials in a register and the score on the stack, as two halves. Follow the 64-bit multiply (`mul`, `imul` and `adc`), then the call to an unnamed helper with four stack arguments: a 64-bit remainder. Python does the arithmetic once you have the formula.

</details>

**Done when** `arcade.exe` prints "Hall of fame updated: KAT is immortal."

## Check yourself

1. How do you tell a PE32 file from a PE32+ file in `objdump`, PE-bear and Detect It Easy?
2. A function reads `[ebp+0x8]`, `[ebp+0xc]` and `[ebp+0x10]` and ends with `ret`. What is its convention, and how many arguments does it take?
3. A function ends with `ret 0x10`. What does that tell you?
4. A function's first instructions store ECX and EDX into locals before it reads anything else. Which convention is it, most likely?
5. In a 32-bit build, where is a function's fourth argument in the callee after `push ebp` / `mov ebp, esp`?
6. GCC writes arguments with `mov dword ptr [esp+0x4], 5` instead of `push 5`. Which argument is that?
7. Why does a 32-bit program have many more base relocations than a 64-bit one?
8. A 32-bit function returns a `long long`. Where is the result?
9. A call takes four 4-byte stack arguments and its result is used as EDX:EAX, and the function it calls is long and full of shifts. What might it be?

<details><summary>Answers</summary>

1. `objdump -f` prints `pei-i386` (32-bit) or `pei-x86-64`; PE-bear shows Machine 0x14c and Magic 0x10b for PE32; Detect It Easy says `PE32` or `PE64`.
2. cdecl, with three 4-byte arguments: the plain `ret` leaves them for the caller to remove.
3. The callee removes 16 bytes of arguments: it is stdcall, fastcall (with arguments beyond the registers) or thiscall, with four 4-byte stack arguments (or two 8-byte ones, or a mix).
4. fastcall (or thiscall, if only ECX): those registers hold arguments.
5. At `[ebp+0x14]`: the first is at `[ebp+8]`, and each is 4 bytes further.
6. The second: `[esp]` is the first argument at the call.
7. 32-bit code reaches globals and strings with absolute addresses in its instructions, and each needs a relocation if the image moves. 64-bit code reaches them relative to RIP.
8. In EDX:EAX: the high 32 bits in EDX, the low 32 bits in EAX.
9. A 64-bit division or remainder helper from GCC's runtime (`__divdi3`, `__udivdi3`, `__moddi3`, `__umoddi3`): two 64-bit arguments as four slots, a 64-bit result in EDX:EAX. Test it with known values rather than reading it.

</details>

## Beyond this chapter

These challenges are extra credit. Hints and expected results are in [lab/solutions/ch27/extra-credit.md](../../lab/solutions/ch27/extra-credit.md).

Never edit the files in `lab/ch27`. For challenges that change a program, copy its source to a scratch folder first.

### 1. Another of your programs, in 32-bit (★)

**Goal:** build a program from an earlier chapter as 32-bit with `Devkit32.cmd` (or the 32-bit GCC by its path), and solve it again from your notes.

**Hand in:** which program, three differences you saw in its code, and whether your answer still worked.

### 2. A Windows API call in 32-bit (★★)

**Goal:** write a short 32-bit program that calls `MessageBoxA`, build it with `-O0 -s`, and find the call in x32dbg.

**Hand in:** the four arguments on the stack at the call, ESP before and after it, and the decorated name of `MessageBoxA` in the import table or in Ghidra.

### 3. The x87 return value (★★★)

**Goal:** write a 32-bit function that returns a `double`, call it, and find where the result is in x32dbg and how the caller stores it.

**Hand in:** the instructions that leave the result in ST(0) and that store it, and the register view where you read it.

## Answer key

Try each exercise for at least 15 minutes before you look here. Conventions and argument slots are fixed; addresses depend on your build.

| Exercise | Hint | Answer |
| --- | --- | --- |
| 27.1 conventions | Look at each callee's `ret` and first instructions | `mix(12, 5, 9)`: cdecl, three stack arguments, plain `ret`, `a * 3 + b - c` = 32. `weigh(32, 4)`: stdcall, `ret 0x8`, `a * b + 7` = 135. `shift(135, 0x55)`: fastcall, ECX and EDX, plain `ret`, `(a << 2) ^ b` = 540 ^ 85 |
| 27.1 answer | 540 is 0x21c and 0x55 is 85 | Gate code `585` (0x249) |
| 27.2 | All six arguments are on the stack | `zone_key(7, 4, 12, 5, 0xC0DE, 0x2026)`: at the call `[esp]`, `[esp+4]`, ... `[esp+0x14]`; inside at `[ebp+8]` to `[ebp+0x1c]`. With GCC's default, it ends with a plain `ret` (cdecl). In the 64-bit build the first four were in ECX, EDX, R8D and R9D. The code is still `25039268` |
| 27.3 | `ret 0x8` removes the two arguments | ESP grows by 4 for the return address during the call and by 8 when `ret 0x8` removes the arguments, so after the call it is 8 higher than before it; the `sub esp, 0x8` that follows puts it back. At the fastcall helper, ECX is 135 and EDX is 0x55 |
| Lab 27A | `fee(5, 260, 15, 1500, 1)` | 5 × 260 = 1300; minus 15 % (195) = 1105; plus the night fee 300 = 1405, under the cap 1500. Exit code `1405`. [walkthrough](../../lab/solutions/ch27/labs.md#lab-27a-the-parking-garages-exit-barrier) |
| Lab 27B | `score * 2654435761 + initials`, then `% 1000003` | The initials are 0x4b4154 ("KAT"); the checksum is `773774`. [walkthrough](../../lab/solutions/ch27/labs.md#lab-27b-the-arcades-hall-of-fame) |

## Key takeaways

A study guide for this chapter. Read it before you move on, and come back to it when a later chapter builds on this one.

### What's important

- **Recognize 32-bit first.** `pei-i386`, PE32, Machine 0x14c, Magic 0x10b, image base 0x400000. Use x32dbg, and Ghidra's `x86:LE:32`.
- **Eight 32-bit registers.** EAX to EDI, ESP, EBP and EIP; no R8 to R15, no RIP-relative addressing.
- **Arguments live on the stack.** The first at `[esp]` at the call and at `[ebp+8]` in the callee, then 4-byte steps; 8-byte values take two slots.
- **Four conventions.** cdecl (the caller cleans up, plain `ret`), stdcall (the callee cleans up, `ret N`, the Windows API), fastcall (ECX and EDX first), thiscall (`this` in ECX).
- **The `ret` tells.** `ret N` means N bytes of stack arguments removed by the callee; a plain `ret` with `[ebp+8]` reads means cdecl.
- **Results.** EAX, EDX:EAX for 64-bit values, ST(0) for floating point.
- **64-bit math in pieces.** `add`/`adc`, `sub`/`sbb`, three multiplies for one, and runtime helpers for division and remainder.

### What's useful

- **Build 32-bit programs.** `make chNN` from `Devkit.cmd` builds the programs marked `M32_` with the kit's 32-bit GCC; `Devkit32.cmd` opens a shell where `gcc` is the 32-bit one.
- **Read GCC's call setup.** `mov [esp+N]` into a reserved area instead of `push`: `[esp]` is the first argument. A `sub esp, N` after a call puts back what a stdcall callee removed.
- **Fix conventions in Ghidra.** Edit Function Signature → Calling Convention, when the decompiler ignores a parameter or misreads ECX.
- **Read arguments in x32dbg.** At the `call`, the stack pane from `[esp]` up; step over and watch ESP to see `ret N` at work.
- **Decorated names.** `_name` cdecl, `_name@N` stdcall, `@name@N` fastcall, where N is the bytes of arguments; they show in symbols and in imports and exports.
- **Spot the 64-bit helpers.** Four stack arguments, an EDX:EAX result and a long body of shifts: `__divdi3` and its relatives. Test them, don't read them.
- **The Atlas.** The **32-bit arguments** tool and the **Calling conventions (32-bit)** part.

### The context

This chapter puts [Chapter 10](10-the-stack-and-calling-convention.md)'s stack and calling convention in their 32-bit form, uses the PE32 headers from [Chapter 25](25-the-pe-format-and-the-loader.md), and the `this` pointer from [Chapter 24](24-cpp-reversing.md) now arrives in ECX. Everything else carries over unchanged. Many crackmes, older games and plugins are 32-bit, and so is much of the malware analysts meet, so you will use this whenever a file says `PE32`.

**If you remember one thing:** in 32-bit code, read the call's setup and the callee's `ret`: together they tell you how many arguments there are and who removes them.

The rest of Part 7, the debugger in depth and Ghidra scripting II, is planned in the [roadmap](../roadmap.md).

Next: Chapter 28: The debugger in depth (see the [roadmap](../roadmap.md))
