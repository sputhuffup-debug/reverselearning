# Chapter 10: The stack and the calling convention

This chapter explains how functions use the stack, and how they pass arguments and results on 64-bit Windows. You learn to read a stack frame: the return address, saved registers, local variables and the shadow space. You follow arguments five and up, which travel on the stack, and you set function signatures in Ghidra so the decompiler shows the right arguments.

**Time:** about 3 hours 40 minutes (55 minutes reading, 2 hours 45 minutes hands-on, including 1 hour 25 minutes of labs). **Before this chapter:** [Chapter 9](09-capstone-solve-and-patch-ex3.md). **Programs:** `lab/ch10`, built with `make ch10`.

## Why am I learning this?

Every function you reverse takes arguments and returns a result. Without the calling convention, a `call` is a black box: you can't tell what goes in or what comes out. With it, you read the arguments in RCX, RDX, R8, R9 and on the stack, and the result in RAX.

The stack holds the rest of the story. Reading a frame tells you what a function stores and what its caller handed it. The return addresses on the stack are the history of calls that a debugger shows you. Real checks are rarely in `main`; they sit several calls deep. This chapter teaches you to follow them there, and to correct Ghidra when it guesses the arguments wrong.

**New terms:** [stack](../glossary.md#stack), [stack frame](../glossary.md#stack-frame), [frame pointer](../glossary.md#frame-pointer), [calling convention](../glossary.md#calling-convention), [shadow space](../glossary.md#shadow-space), [stack argument](../glossary.md#stack-argument), [non-volatile register](../glossary.md#non-volatile-register), [stack alignment](../glossary.md#stack-alignment), [function signature](../glossary.md#function-signature), [call stack](../glossary.md#call-stack).

## Warm-up

Two questions on earlier chapters that this one builds on. Answer them from memory before you look anything up: the effort of recalling is what makes it stick, and a miss shows you what to look back at first. [How to study with this course](../how-to-study.md) explains why.

<details><summary>Quiz: After `push rax`, RSP is...</summary>

- [x] 8 lower
- [ ] 8 higher
- [ ] unchanged

The stack grows down: `push` moves RSP down by 8, then stores the value at the new top. Look back: [Chapter 6](06-a-program-in-memory.md).

</details>

<details><summary>Quiz: You want execution always to take a conditional jump's fall-through path. What do you patch?</summary>

- [x] NOP out the jump
- [ ] Turn it into an unconditional `jmp`

If the jump never happens, the code falls through every time. A `jmp` would always go to the target instead. Look back: [Chapter 9](09-capstone-solve-and-patch-ex3.md).

</details>

## The program

This chapter uses one new program, plus two for the [Labs](#labs). Their sources are in the repo's `lab/ch10` folder.

| Program | Source | Built with | What it is |
| --- | --- | --- | --- |
| `ex4.exe` | [ex4\_chain.c](../../lab/ch10/ex4_chain.c) | `-O0` | An access code checked through a chain of calls |
| `hutbook.exe` | [labA\_hutbook.c](../../lab/ch10/labA_hutbook.c) | `-O0` | Lab 10A: a booking reference built from seven arguments |
| `chessclock.exe` | [labB\_chessclock.c](../../lab/ch10/labB_chessclock.c) | `-O0` | Lab 10B: preset codes from out-parameters |

Don't open `ex4_chain.c` or the lab sources yet. The aim is to recover it with the tools.

**Compile** with `make`. Open `RE-Portable\Devkit.cmd`; its shell starts in the repo's `lab` folder. Then run:

```bash
make ch09     # rebuilds bin/ch09/ex3.exe if you cleaned it; the worked example below uses it
make ch10     # builds bin/ch10/ex4.exe, hutbook.exe and chessclock.exe
```

The executables go into `bin/ch10`, built with the usual `-O0 -s -Wall`. Plain `make` builds every chapter at once.

As in every chapter, work in your Windows VM, take a snapshot before you start, and only analyze the course's practice programs.

Run `ex4.exe` once with a wrong answer; it asks for an access code. Then import it into the Ghidra project you used in Chapters 7 to 9, and analyze it with the default options.

### How to read the worked examples

This chapter and the next three have worked examples that are not exercise programs. Each one shows a small C snippet, the pseudo-code a reverser would write, and MinGW GCC output. They were built with MinGW-w64 GCC 13 and printed in Intel syntax.

The kit's GCC may be newer and pick other registers, offsets and instruction order, so learn the shapes, not the exact lines. Comments after `;` are annotations, and labels such as `.Lloop` stand for addresses. In Ghidra you see real addresses and names like `LAB_1400015a3` instead.

Some examples also show the same code built with `-O2`, the optimization level of release builds. [Chapter 11](11-optimized-code.md) covers `-O2` in depth. Here, read only where the values travel and skip the arithmetic tricks.

## What the stack is

The **stack** is a region of memory where functions keep short-lived data: local variables, saved registers and the addresses to return to. Each thread has one. [Chapter 6](06-a-program-in-memory.md) shows where it sits among the other regions.

It works like a pile of plates: you add to the top and take from the top. On x86-64 the top is at the lowest address, so the stack **grows down**. Adding an item moves the top to a lower address.

The register **RSP** (the stack pointer) holds the address of the top. Everything at RSP and above is in use; everything below it is free. [Chapter 4](04-registers-flags-and-jumps.md) introduces RSP with the other registers.

## Push and pop

`push` and `pop` add and remove 8 bytes at a time:

| Instruction | What it does |
| --- | --- |
| `push rbp` | RSP = RSP − 8, then write RBP to `[rsp]` |
| `pop rbp` | Read `[rsp]` into RBP, then RSP = RSP + 8 |
| `sub rsp, 0x70` | Reserve 0x70 bytes at once, without writing anything |
| `add rsp, 0x70` | Release those 0x70 bytes |

Popped memory isn't wiped. The old values stay there until something overwrites them, which is why you sometimes see stale data below RSP in x64dbg.

## Call and ret

`call` and `ret` use the stack to remember where to come back to.

- `call target` pushes the **return address**, the address of the instruction right after the `call`. Then it jumps to `target`.
- `ret` pops the return address into RIP, so execution continues right after the `call`.

So `call` is a `push` plus a `jmp`, and `ret` is a `pop` into RIP. If a function leaves RSP anywhere else when it reaches `ret`, it returns to the wrong place and usually crashes.

Only `call` pushes a return address; a plain `jmp` pushes nothing. [Chapter 11](11-optimized-code.md) shows why that matters for tail calls.

<details><summary>Quiz: What does a `call` instruction push onto the stack?</summary>

- [ ] The function's arguments
- [x] The return address
- [ ] The caller's RBP

`call` pushes the address of the instruction after it and jumps; `ret` pops that address back into RIP. Arguments are placed by the caller before the call, and RBP is saved by the callee.

</details>

## Stack frames

A function's **frame** is the part of the stack it owns while it runs: saved registers, local variables, and space for the arguments of the calls it makes. At `-O0`, GCC builds every frame the same way. The first instructions, the **prologue**, set it up:

```
push rbp           ; save the caller's RBP
mov  rbp, rsp      ; RBP now marks this frame
sub  rsp, 0x70     ; reserve space for locals and for calls this function makes
```

The last instructions, the **epilogue**, take it down again:

```
add  rsp, 0x70     ; release the space        (or: leave, which does
pop  rbp           ; restore the caller's RBP  mov rsp, rbp then pop rbp)
ret                ; return to the caller
```

MinGW GCC usually writes `add rsp` and `pop rbp`. Other compilers, and some GCC builds, use `leave` instead; it does the same job.

**RBP** (the frame pointer) stays fixed for the whole function, while RSP can still move. That makes RBP a steady reference point: locals are at negative offsets from it, such as `[rbp-0x4]`, and the caller's data at positive ones.

Here is the stack right after a `call`, before the prologue runs. Higher addresses are at the top; the stack grows down the page.

```
        higher addresses
          |  caller's frame                |
          |  arguments 5, 6, ... (if any)  |  rsp+0x28, rsp+0x30 ...
          |  shadow space, 32 bytes        |  rsp+0x08 to rsp+0x27
 rsp -->  |  return address                |  rsp+0x00
        lower addresses
```

The shadow space is explained under the calling convention below. Here is the same stack after `push rbp`, `mov rbp, rsp` and `sub rsp, 0x70`:

```
        higher addresses
          |  arguments 5, 6, ... (if any)  |  rbp+0x30, rbp+0x38 ...
          |  shadow space, 32 bytes        |  rbp+0x10 to rbp+0x2f
          |  return address                |  rbp+0x08
 rbp -->  |  caller's saved RBP            |  rbp+0x00
          |  local variables               |  rbp-0x01 and down
          |  ...                           |
          |  space for calls this function |
          |  makes (their shadow space and |
          |  stack arguments)              |
 rsp -->  |                                |  rbp-0x70
        lower addresses
```

The same layout as a table, for a function built at `-O0`, after its `push rbp` and `mov rbp, rsp`:

| Address | Holds |
| --- | --- |
| `[rbp+0x38]` | argument 6 |
| `[rbp+0x30]` | argument 5 |
| `[rbp+0x10]` to `[rbp+0x28]` | shadow space: where `-O0` code saves RCX, RDX, R8 and R9 |
| `[rbp+0x8]` | return address |
| `[rbp]` | the caller's RBP |
| `[rbp-0x4]` and below | local variables |

## Locals and how Ghidra names them

At `-O0` every local variable has a fixed slot in the frame, at a negative offset from RBP. An `int` might be `[rbp-0x4]` and a 64-byte buffer `[rbp-0x40]`, which covers `rbp-0x40` to `rbp-0x1`. The compiler picks the order, so it may not match the source.

Ghidra measures stack offsets from a different point: the value RSP had when the function started. At that moment `[rsp]` is the return address, which is `Stack[0x0]`. The `push rbp` puts RBP 8 bytes lower, so `rbp-0x40` is `Stack[-0x48]`.

Ghidra names each stack variable from that offset:

| Listing operand | Ghidra's stack offset | Default name |
| --- | --- | --- |
| `[RBP + -0x40]` | `Stack[-0x48]` | `local_48` |
| `[RBP + -0x4]` | `Stack[-0xc]` | `local_c` |
| `[RBP + 0x10]` | `Stack[0x8]` | `local_res8` (the first shadow-space slot) |

The list of variables sits at the top of each function in the Listing. In instructions, Ghidra shows both forms, for example `LEA RAX=>local_48,[RBP + -0x40]`. Rename a local with `L` and the new name appears everywhere it's used.

Because Ghidra counts from RSP at entry, not from RBP or the current RSP, a stack argument gets the same `Stack[...]` offset in every build. That holds whatever register the code uses to reach it.

## The Windows x64 calling convention

A **calling convention** is the set of rules a caller and a callee agree on. It says where arguments go, where the result comes back, and which registers survive a call. All 64-bit Windows code uses one convention, so these rules hold for your code, MinGW's runtime and Windows DLLs alike.

**Arguments.** The first four integer or pointer arguments go in registers, by position:

| Argument | 64-bit | 32-bit (an `int`) | Floating-point |
| --- | --- | --- | --- |
| 1 | RCX | ECX | XMM0 |
| 2 | RDX | EDX | XMM1 |
| 3 | R8 | R8D | XMM2 |
| 4 | R9 | R9D | XMM3 |
| 5 and up | stack | stack | stack |

The slot is chosen by position, not by type. In `f(int a, double b)`, `a` goes in ECX and `b` goes in XMM1, and RDX and XMM0 go unused. [Chapter 13](13-floating-point.md) covers floating-point arguments.

Writing a 32-bit register such as EDX also clears the top half of RDX. So `mov edx, 0xe` sets the full RDX to 14, which is how GCC often passes a small `size_t`.

**Stack arguments.** Arguments 5 and up are written to the stack before the `call`. At the `call`, argument 5 is at `[rsp+0x20]` and argument 6 at `[rsp+0x28]`. Inside the callee the return address sits on top, so they appear 8 bytes higher, at `[rsp+0x28]` and `[rsp+0x30]`.

**Shadow space.** The caller always reserves 32 bytes just above the return address, even if the callee takes fewer than four arguments. This is the **shadow space** (also called home space). The callee may use it freely; GCC at `-O0` stores RCX, RDX, R8 and R9 there:

```
mov dword ptr [rbp+0x10], ecx     ; argument 1 goes to its home slot
mov dword ptr [rbp+0x18], edx     ; argument 2
```

That is why stack arguments start at `[rsp+0x20]`: the 32 bytes below them are the shadow space.

**Return value.** The result comes back in RAX, or EAX for an `int`. A `double` comes back in XMM0. A caller that tests a result uses `test eax, eax` right after the `call`.

<details><summary>Quiz: Where is the fifth integer argument when the `call` runs?</summary>

- [ ] In R10
- [x] At `[rsp+0x20]`
- [ ] At `[rsp+0x28]`
- [ ] In R8

The first four go in RCX, RDX, R8 and R9. The caller reserves 32 bytes of shadow space above the return address, so the fifth sits at `[rsp+0x20]` at the call, and at `[rsp+0x28]` inside the callee, after the return address is pushed.

</details>

## Volatile and non-volatile registers

A call can destroy some registers and must keep others. **Volatile** registers (caller-saved) may hold anything after a call; if the caller needs a value in one, it saves it first. **Non-volatile** registers (callee-saved) must hold the same value after the call; a callee that uses one pushes it first and pops it before `ret`.

| Kind | Registers |
| --- | --- |
| Volatile (caller-saved) | RAX, RCX, RDX, R8, R9, R10, R11, XMM0 to XMM5 |
| Non-volatile (callee-saved) | RBX, RBP, RDI, RSI, RSP, R12 to R15, XMM6 to XMM15 |

This explains two patterns you will see. A function that starts with `push rbx` and `push rsi` uses those registers and must restore them. And a value that must outlive a call is kept in a non-volatile register or on the stack, never in RCX.

<details><summary>Quiz: Which registers must a function give back unchanged to its caller on Windows x64?</summary>

- [x] RBX
- [x] RSI
- [ ] RAX
- [ ] RCX
- [x] R12

RBX, RBP, RDI, RSI, RSP and R12 to R15 are non-volatile: a function that uses them saves and restores them. RAX, RCX, RDX and R8 to R11 are volatile: any call may change them.

</details>

## Stack alignment

RSP must be a multiple of 16 at every `call` instruction. The `call` then pushes 8 bytes, so at a function's first instruction RSP ends in `8` in hex. Some instructions that move 16 bytes at a time crash on misaligned data, so the rule matters.

The pushes and the `sub rsp` that follow restore the multiple of 16. In the `-O0` prologue above, `push rbp` brings RSP back to a multiple of 16, and `sub rsp, 0x70` keeps it there. The compiler rounds each frame up to keep the rule.

That also explains odd frame sizes in optimized code, such as `sub rsp, 0x28` after two pushes. The return address, the pushes and 0x28 make 8 + 16 + 0x28 = 0x40.

Some functions that keep arrays on the stack start with `push rbp`, `mov rbp, rsp` and `and rsp, -16`. The `and` rounds RSP down to a multiple of 16, and RBP keeps the old value so the epilogue can undo it. Such a function uses RBP even at `-O2`, but its locals are still addressed from RSP.

## The same frame without RBP

At `-O2` there is often no RBP frame, so the same slots are addressed from RSP. RSP moves with every `push` and `sub rsp`, so one stack slot can appear at different RSP offsets in different parts of a function.

Work out each offset from the instructions above it, counting 8 bytes per `push` plus the `sub rsp` amount. Ghidra does this for you: its `Stack[...]` names stay the same in both builds.

## Worked example: seven arguments

This is not an exercise program. It shows how arguments beyond the fourth travel, in both an `-O0` and an `-O2` build.

```c
int mix7(int a, int b, int c, int d, int e, int f, int g) {
    return a + b*2 + c*3 + d*4 + e*5 + f*6 + g*7;
}

int call_mix(void) {
    return mix7(1, 2, 3, 4, 5, 6, 7) + 1;
}
```

Reverser's pseudo-code for the caller, read from the argument setup:

```
r = mix7(1, 2, 3, 4, 5, 6, 7)   // 1-4 in ECX, EDX, R8D, R9D; 5-7 on the stack
return r + 1
```

**The caller.** At `-O0`, `call_mix` writes the stack arguments from the last to the first, then the registers:

```
push rbp
mov  rbp, rsp
sub  rsp, 0x40                     ; 32 bytes of shadow space + 3 stack arguments, rounded up
mov  dword ptr [rsp+0x30], 0x7     ; argument 7
mov  dword ptr [rsp+0x28], 0x6     ; argument 6
mov  dword ptr [rsp+0x20], 0x5     ; argument 5
mov  r9d, 0x4                      ; argument 4
mov  r8d, 0x3                      ; argument 3
mov  edx, 0x2                      ; argument 2
mov  ecx, 0x1                      ; argument 1
call mix7
add  eax, 0x1
leave
ret
```

At `-O2` the same writes are mixed together, but each argument lands in the same place:

```
sub  rsp, 0x48                     ; 8 (call) + 0x48 = 0x50: aligned, no push needed
mov  r9d, 0x4
mov  r8d, 0x3
mov  edx, 0x2
mov  dword ptr [rsp+0x30], 0x7     ; argument 7
mov  ecx, 0x1
mov  dword ptr [rsp+0x28], 0x6     ; argument 6
mov  dword ptr [rsp+0x20], 0x5     ; argument 5
call mix7
add  rsp, 0x48
add  eax, 0x1
ret
```

The rule to remember: at the `call`, argument *n* (for *n* ≥ 5) is at `[rsp + 0x20 + 8*(n-5)]`. Each slot is 8 bytes, even for an `int`.

**The callee.** At `-O0`, `mix7` saves its four register arguments in the shadow space, as in the frame table above. It reads `e`, `f` and `g` from `[rbp+0x30]`, `[rbp+0x38]` and `[rbp+0x40]`.

At `-O2`, `mix7` has no frame at all. RSP is still where `call` left it. The arguments are 8 bytes above where the caller wrote them:

```
mov  r11d, edx                     ; b
mov  eax, ecx                      ; a
mov  r10d, dword ptr [rsp+0x28]    ; e, argument 5
lea  r8d, [r8+r8*2]                ; c * 3
lea  eax, [rax+r11*2]              ; a + b*2
mov  edx, dword ptr [rsp+0x30]     ; f, argument 6
mov  ecx, dword ptr [rsp+0x38]     ; g, argument 7
add  eax, r8d
lea  r8d, [r10+r10*4]              ; e * 5
lea  eax, [rax+r9*4]               ; + d*4
lea  edx, [rdx+rdx*2]              ; f * 3
add  eax, r8d
lea  eax, [rax+rdx*2]              ; + f*3*2 = f*6
lea  edx, [rcx*8]
sub  edx, ecx                      ; g*8 - g = g*7
add  eax, edx
ret
```

Notice that no `-O2` instruction saves the register arguments; the shadow space goes unused. Every multiply here is a `lea` or a shift, which [Chapter 11](11-optimized-code.md) explains. In Ghidra, both builds should show `e`, `f` and `g` as `Stack[0x28]`, `Stack[0x30]` and `Stack[0x38]`.

## Function signatures in Ghidra

Ghidra guesses each function's parameters. When it guesses wrong, the decompiler shows missing or extra arguments. Right-click the function name in the Decompiler → Edit Function Signature, and type the prototype as C, for example `int check(char *name, int len)`.

The same dialog has a Calling Convention setting. For 64-bit Windows code it should be `__fastcall`, Ghidra's name for the convention above.

Two signs show a wrong guess. The call shows fewer arguments than the registers loaded before it, or the callee reads stack slots named `in_stack_...`. Either one tells you to set the signature yourself.

## The call stack in x64dbg

The Call Stack tab lists the return addresses on the stack. That is the chain of calls that led to the current instruction.

Double-click a line to go to that place in the caller. Labels you add with `:` show up in it.

x64dbg builds that list by walking return addresses on the stack, so it only knows about calls that left one. [Chapter 11](11-optimized-code.md) shows a kind of call that leaves none.

**Watching a frame being built.** Set a breakpoint on a function's `push rbp` and run to it. Line up the addresses first, as in [Chapter 8](08-first-steps-in-x64dbg.md) (Exercise 8.3).

The stack pane shows the return address at RSP. Step with F8 over the prologue and watch RSP drop by 8, then by the `sub rsp` amount.

On any `call`, read RCX, RDX, R8 and R9 for the arguments, and step over it to read RAX. To see a local buffer, right-click RBP → Follow in Dump, then scroll up by the buffer's offset, such as 0x40 bytes.

## Worked example: ex3's main

This is the Listing Ghidra 12.2 produced for `main` in `ex3.exe` from [Chapter 9](09-capstone-solve-and-patch-ex3.md), built with `gcc -O0 -s`. The comments in parentheses are annotations added here. The addresses will differ on your build, and so may the `FUN_` names; the shape will be the same.

The source is [ex3\_crackme.c](../../lab/ch09/ex3_crackme.c). You solved this program in Chapter 9, so read the source alongside if you like.

```
1400014f3 PUSH RBP
1400014f4 MOV RBP,RSP
1400014f7 SUB RSP,0x70
1400014fb CALL 0x1400016a0
140001500 MOV RAX,qword ptr [0x14000e238]
140001507 CALL RAX                          (IsDebuggerPresent)
140001509 TEST EAX,EAX
14000150b JZ 0x140001526
14000150d LEA RAX,[0x14000a00e]             ("Debugger detected. Bye.")
140001514 MOV RCX,RAX
140001517 CALL 0x140008bc8                  (puts)
14000151c MOV EAX,0x2
140001521 JMP 0x1400015c8
140001526 LEA RAX,[0x14000a026]             ("License key: ")
14000152d MOV RCX,RAX
140001530 CALL 0x140002850                  (printf)
140001535 MOV ECX,0x0
14000153a MOV RAX,qword ptr [0x1400090f0]
140001541 CALL RAX                          (returns stdin)
140001543 MOV RDX,RAX
140001546 LEA RAX,[RBP + -0x40]
14000154a MOV R8,RDX
14000154d MOV EDX,0x40
140001552 MOV RCX,RAX
140001555 CALL 0x140008b90                  (fgets)
14000155a TEST RAX,RAX
14000155d JNZ 0x140001566
14000155f MOV EAX,0x1
140001564 JMP 0x1400015c8
140001566 LEA RDX,[0x14000a034]             ("\r\n")
14000156d LEA RAX,[RBP + -0x40]
140001571 MOV RCX,RAX
140001574 CALL 0x140008be8                  (strcspn)
140001579 MOV byte ptr [RBP + RAX*0x1 + -0x40],0x0
14000157e LEA RAX,[RBP + -0x4f]
140001582 MOV EDX,0xe
140001587 MOV RCX,RAX
14000158a CALL 0x140001490                  (decode)
14000158f LEA RDX,[RBP + -0x4f]
140001593 LEA RAX,[RBP + -0x40]
140001597 MOV RCX,RAX
14000159a CALL 0x140008be0                  (strcmp)
14000159f TEST EAX,EAX
1400015a1 JNZ 0x1400015b4
1400015a3 LEA RAX,[0x14000a037]             ("License OK. Welcome!")
1400015aa MOV RCX,RAX
1400015ad CALL 0x140008bc8                  (puts)
1400015b2 JMP 0x1400015c3
1400015b4 LEA RAX,[0x14000a04c]             ("Bad license key.")
1400015bb MOV RCX,RAX
1400015be CALL 0x140008bc8                  (puts)
1400015c3 MOV EAX,0x0
1400015c8 ADD RSP,0x70
1400015cc POP RBP
1400015cd RET
```

### The prologue and the frame

`PUSH RBP`, `MOV RBP,RSP` and `SUB RSP,0x70` build the frame. The source has two locals: `char input[64]` and `char key[15]`. The code puts `input` at `RBP-0x40` and `key` at `RBP-0x4f`, which Ghidra names `local_48` and `local_57`.

The 0x70 bytes hold those 79 bytes of locals plus 32 bytes of shadow space for the calls `main` makes. 0x4f + 0x20 = 0x6f, rounded up to 0x70 for alignment. This is `main`'s frame after the prologue:

```
        higher addresses
          |  shadow space from main's caller |  rbp+0x10 to rbp+0x2f
          |  return address into MinGW start |  rbp+0x08
 rbp -->  |  saved RBP                       |  rbp+0x00
          |  input[64]                       |  rbp-0x40 to rbp-0x01
          |  key[15]                         |  rbp-0x4f to rbp-0x41
          |  1 unused byte                   |  rbp-0x50
          |  shadow space for main's calls   |  rbp-0x70 to rbp-0x51
 rsp -->  |                                  |  rsp = rbp-0x70
        lower addresses
```

### The hidden call: \_\_main

`CALL 0x1400016a0` has no match in the source. It is MinGW's `__main`, which GCC inserts at the start of every `main`. It runs static initializers (code that must run before `main`, such as C++ constructors of globals) once.

In a C program it does almost nothing, and you can step over it. [Chapter 12](12-library-code-and-stripped-builds.md) uses this call to find `main` in a stripped program.

### IsDebuggerPresent through the IAT

`windows.h` declares `IsDebuggerPresent` with `dllimport`, which tells GCC it lives in a DLL. So GCC reads its address from the IAT slot at `0x14000e238` and calls through RAX. [Chapter 6](06-a-program-in-memory.md) explains the IAT.

The result comes back in EAX. `TEST EAX,EAX` sets ZF when it is 0, and `JZ` skips ahead when no debugger is found. Note the inverted test: the source says "if a debugger is present", while the jump says "if not, skip this block".

If the jump is not taken, `puts` prints the message, `MOV EAX,0x2` sets the return value, and `JMP 0x1400015c8` goes straight to the epilogue. That is `return 2;`.

### printf, and calls through stubs

`LEA RAX,[0x14000a026]` loads the address of "License key: " in `.rdata`, and `MOV RCX,RAX` makes it argument 1. At `-O0`, GCC often builds a value in RAX first and then copies it, so expect that extra `MOV`.

`FUN_140002850` is `printf`. MinGW links its own `printf` into the program, so this is real code in `.text`. `puts`, `fgets`, `strcspn` and `strcmp` are different: their calls go to small stubs between `0x140008b90` and `0x140008be8`. Each stub is one `JMP` through an IAT slot into the C runtime DLL.

### Getting stdin

`stdin` looks like a variable in C, but MinGW defines it as a function call: `__acrt_iob_func(0)`. That's why `MOV ECX,0x0` sets argument 1 to 0, and the call goes through a pointer at `0x1400090f0`. In this build the pointer holds `FUN_140008580`, which returns the `FILE *` for stdin in RAX.

### fgets(input, sizeof input, stdin)

The result of the stdin call is moved to RDX, then to R8 as argument 3. RCX gets the address of `input` (`RBP-0x40`), and EDX gets `0x40`, which is 64. The stdin call came first because any call would destroy RCX, RDX and R8.

`fgets` returns a pointer, so the test is `TEST RAX,RAX`, the full 64 bits. When it returns NULL, the jump is not taken and `main` returns 1. That is `if (!fgets(...)) return 1;`.

### Removing the newline

`strcspn(input, "\r\n")` gets RCX = `input` and RDX = the string at `0x14000a034`. It returns a count in RAX. The next line, `MOV byte ptr [RBP + RAX*0x1 + -0x40],0x0`, writes a zero at `input + RAX`. That is `input[strcspn(input, "\r\n")] = 0;`.

### decode(key, 14)

`FUN_140001490` is `decode`. RCX gets the address of `key` (`RBP-0x4f`) and EDX gets `0xe`, which is 14, the size of `secret`. `decode` writes the key into `main`'s frame through that pointer and returns nothing useful.

### strcmp and the result

`strcmp(input, key)` gets RCX = `input` and RDX = `key`. This is where Chapter 9 has you read RCX and RDX in the dump. It returns 0 when the strings match.

`TEST EAX,EAX` and `JNZ 0x1400015b4` jump to "Bad license key." when the result isn't 0. Otherwise the code prints "License OK. Welcome!" and jumps over the bad branch. Both paths meet at `MOV EAX,0x0`, which is `return 0;`.

### The epilogue

All three returns reach `0x1400015c8` with the value already in EAX: 2, 1 or 0. `ADD RSP,0x70` releases the frame, `POP RBP` restores the caller's RBP, and `RET` returns to MinGW's startup code. It passes EAX on as the program's exit code.

## Exercises

### Exercise 10.1: Map the call chain in ex4 (20 min)

1. Open `ex4.exe` in the CodeBrowser and find `main` from "Door open."
2. Find the call that receives the number you typed. Follow it, then keep following calls until you reach the function that makes the final comparison.
3. Rename each function by what it does. Suggested names, from the top: `check_access`, `check_zone`, `zone_key`, `check_door`, and a small helper `rotl`.
4. In `check_zone`, read the prologue and epilogue in the Listing. Find `push rbp`, `mov rbp, rsp`, the `sub rsp`, and the epilogue: `leave`, or `add rsp` and `pop rbp`.
5. Find where `check_zone` saves ECX and EDX in the shadow space.

**Write down:** the chain of calls from `main` to the comparison, and the frame size each function reserves with `sub rsp`.

**Why this step matters.** Real checks are rarely in `main`. They sit several calls deep, behind wrappers that each add a little. Mapping the chain first, before reading any one function in detail, tells you where to spend your time.

**What to look at.** Calls to library functions such as `printf`, `fgets` or `puts` go through stubs or the IAT; they are not part of the chain. A `call` whose target is a `FUN_` address inside `.text` is one of the program's own functions. A function with no `sub rsp` makes no calls of its own and needs no call area.

**Common mistakes.** It is easy to lose your place after following several calls. Use Alt+← to go back, and rename each function as soon as you leave it.

### Exercise 10.2: Six arguments (20 min)

1. In `check_zone`, find the call to `zone_key`. Just before it, find the four values moved into ECX, EDX, R8D and R9D.
2. Find the two values written to `[rsp+0x20]` and `[rsp+0x28]`. These are arguments 5 and 6.
3. Go into `zone_key` and find where it reads arguments 5 and 6. Check the offsets against the frame table in [Stack frames](#stack-frames).
4. Edit `zone_key`'s signature to `uint zone_key(uint zone, uint floor, uint door, uint shift, uint salt, uint pepper)`. Go back to `check_zone` and check that the decompiler shows six arguments in the call.
5. Edit `rotl`'s signature too. Work out what it does to its first argument.
6. Read `zone_key` in the decompiler and work out the access code from the six values. Python is fine for the arithmetic. Run `ex4.exe` with your answer.

**Write down:** the six argument values in order, where each one travels, and the access code.

**Why this step matters.** Many Windows API calls take more than four arguments; `CreateFileW` takes seven. Fixing a signature also fixes every caller in the decompiler at once.

**What to look at.** Compare `check_zone`'s argument setup with the [seven-argument worked example](#worked-example-seven-arguments). The values written to the stack can be small numbers that the Listing shows in hex; right-click them to see them in decimal. Inside `zone_key`, follow each argument from its home slot to where it is used.

**Common mistakes.** Doing the arithmetic in Python without wrapping to 32 bits gives a wrong code, because `uint` overflows at 2^32. Mask each step with `& 0xFFFFFFFF`, as in the Chapter 7 keygen. If the call in `check_zone` still shows the old arguments, check that you edited `zone_key` and not `check_zone`.

### Exercise 10.3: The call stack in x64dbg (20 min)

1. Open `ex4.exe` in x64dbg. Line up the addresses with Ghidra as in Exercise 8.3 ([Chapter 8](08-first-steps-in-x64dbg.md)), then set a breakpoint on the first instruction of `check_door`.
2. Put labels on the five functions you renamed: go to each start address and press `:`.
3. Press F9 and type any number in the console window.
4. When it stops, open the Call Stack tab. Read the chain of callers and compare it with your notes from Exercise 10.1.
5. Double-click each line to see the instruction after each `call`. Add a comment with `;` on the comparison in `check_door`.
6. Read ECX and EDX. One is the number you typed; the other is the right code, in hex. Convert it to decimal and check it against Exercise 10.2.
7. In the stack pane, find the return address into `check_zone` and the shadow space above it.

**Why this step matters.** The call stack is the fastest way to answer "how did I get here?" in a program you don't know. The capstone in [Chapter 14](14-capstone-the-boarding-pass.md) relies on it.

**What to look at.** At the first instruction of a function, `[rsp]` is the return address and the 32 bytes above it are the caller's shadow space. Compare what you see with the first diagram in [Stack frames](#stack-frames). At `-O0`, a callee only writes its home slots once its prologue has run, so step a few instructions to see them filled.

**Common mistakes.** Windows loads the program at a new base on each run, so line up the addresses again after every restart. [Chapter 6](06-a-program-in-memory.md) explains why (ASLR). If nothing happens after F9, the program is waiting for input in its console window, which may be behind x64dbg.

## Quick reference

Add these rows to your cheat sheet.

| Task | Ghidra | x64dbg |
| --- | --- | --- |
| Set a function's prototype | Right-click the name in the Decompiler → Edit Function Signature | n/a |
| See how you got here | n/a | Call Stack tab |
| Label an address | `L` | `:` |
| Comment an instruction | `;` | `;` |

**Remember for x64:** arguments 1 to 4 in RCX, RDX, R8, R9; arguments 5 and 6 at `[rsp+0x20]` and `[rsp+0x28]` at the call; 32 bytes of shadow space; the result in RAX; RBX, RBP, RDI, RSI and R12 to R15 survive calls.

## In the Note Atlas

The **Stack frames** part keeps one card per function you study: its frame size, each argument (type, name, and where it arrives), its locals (where on the stack, size, type, name) and what it returns. **Fill in where each argument is** writes RCX, RDX, R8, R9 (XMM0 to XMM3 for doubles) and the stack slots `[rbp+0x30]` and up for you. On the **Tools** page, **Where an argument lives** explains the slot for any argument number, at the call and inside the callee.

## Labs

Two labs put this chapter to work on new programs. Build them with `make ch10`.

### Lab 10A: Find a lost hut booking (35 min)

**Program:** `bin/ch10/hutbook.exe`, from [labA\_hutbook.c](../../lab/ch10/labA_hutbook.c). Don't open the source until you have solved it.

Kestrel Hut sits high on a mountain ridge and takes bookings by reference number. A group of four booked two nights in August, but the email with their reference never arrived. The hut's program builds each reference from the booking's details, all passed to one function.

**Goal:** recover every argument of that function and where each one travels, then compute the reference.

**Hand in:** a table with one row per argument (its position, the register or stack slot at the `call`, and its value), the formula as pseudo-code, and the reference.

Keep your notes in the Note Atlas (`Atlas.cmd`), with guided analysis on if you want a checklist.

<details><summary>Hint 1</summary>

Map the chain first, as in Exercise 10.1. Start from "No booking with that reference." in `main` and follow the program's own calls until you reach the one with the most arguments. Rename each function as you leave it.

</details>

<details><summary>Hint 2</summary>

Count the registers and stack slots written right before that `call`. Arguments 5 and up are at `[rsp+0x20]` and the slots above it. Right-click each constant to see it in decimal.

</details>

<details><summary>Hint 3</summary>

One argument is not a number but an address. Double-click it to see what it points at, and look for how the callee loops over it.

</details>

<details><summary>Hint 4</summary>

Set the callee's signature with Edit Function Signature, with as many parameters as you counted. Then read the formula in the decompiler, and compute it in Python, masking each step with `& 0xFFFFFFFF`. To check it, break in x64dbg on the small function that receives your number and the expected one, and read ECX and EDX.

</details>

**Done when:** `hutbook.exe` prints "Booking confirmed: 4 bunks, 2 nights." and exits with 0 for your reference.

### Lab 10B: Unlock the tournament presets (50 min)

**Program:** `bin/ch10/chessclock.exe`, from [labB\_chessclock.c](../../lab/ch10/labB_chessclock.c). Don't open the source until you have solved it.

A chess club's tournament clock keeps five presets locked behind a code per slot. The arbiter needs slot 4, the classical setting, before Saturday's match. The clock fills in a preset's settings through pointers, then turns them into the slot's code.

**Goal:** get the code for slot 4. Write down the four settings the helper writes through its pointers, where each pointer travels at the `call`, and the six arguments that turn them into the code.

Keep your notes in the Note Atlas (`Atlas.cmd`), with one function entry for each function in the chain.

**Done when:** with slot 4 and your code, `chessclock.exe` prints "Preset 4 loaded" and exits with 0, and the settings it prints match your notes.

<details><summary>Hint 1</summary>

A pointer to one of the caller's locals is an out-parameter when the callee writes through it. Paused on the `call`, follow each pointer argument in the dump, step over the call with F8, and read what was written there.

</details>

<details><summary>Hint 2</summary>

A pointer can be a fifth argument too. At the `call`, `[rsp+0x20]` then holds an address, not a value, so follow it in the dump like the others.

</details>

## Check yourself

1. Before a `call`, RSP is `0x5FF900`. What is RSP at the callee's first instruction, and what is stored there?
2. What three instructions make GCC's `-O0` prologue, and what does each one do?
3. A function calls `f(a, b, c, d, e)`. Where does each argument go?
4. What is the shadow space, who reserves it, and how big is it?
5. Ghidra shows a local named `local_28`. What is its offset from RBP in a GCC `-O0` function?
6. A function puts a value in RCX, calls `puts`, then reads RCX again. Why is that a bug, and where should the value be kept instead?
7. In `ex3`'s `main`, why is `decode`'s second argument loaded into EDX and not RDX?
8. Why is `IsDebuggerPresent` called with `CALL RAX` while `puts` is called with `CALL 0x140008bc8`?
9. At a `call`, where is argument 7? Where does the callee find it at its first instruction?
10. A function starts with `push rbx`, `push rsi` and `sub rsp, 0x28`. Why 0x28 and not 0x20?
11. The decompiler shows a call with two arguments, but the Listing loads ECX, EDX and R8D just before it. What do you do?

<details><summary>Answers</summary>

1. `0x5FF8F8`. `call` pushes 8 bytes: the return address, the address of the instruction after the `call`.
2. `push rbp` saves the caller's RBP. `mov rbp, rsp` makes RBP point at this frame. `sub rsp, N` reserves space for locals and for the calls the function makes.
3. `a` in RCX, `b` in RDX, `c` in R8 and `d` in R9, or their 32-bit halves. `e` goes on the stack, at `[rsp+0x20]` at the `call`.
4. 32 bytes just above the return address, reserved by the caller for every call. The callee may store its four register arguments there.
5. `Stack[-0x28]` is measured from RSP at entry. RBP is 8 below that, so it's `[rbp-0x20]`.
6. RCX is volatile, so `puts` may change it. Keep the value in a non-volatile register such as RBX, or on the stack.
7. Writing EDX also clears the top half of RDX, so RDX becomes 14. The 32-bit instruction is shorter.
8. `IsDebuggerPresent` is declared `dllimport`, so GCC reads its address from the IAT and calls it directly. `puts` isn't, so the call goes to a stub that jumps through the IAT.
9. At the `call` it is at `[rsp+0x30]`, by `[rsp + 0x20 + 8*(n-5)]`. At the callee's first instruction the return address sits on top, so it is at `[rsp+0x38]`.
10. RSP ended in `8` at entry. The two pushes add 16, so RSP still ends in `8`. Subtracting 0x28 makes it a multiple of 16, and leaves 0x20 for the shadow space of its calls.
11. Ghidra guessed the callee's parameters wrong. Set the callee's signature with Edit Function Signature, with three parameters.

</details>

## Beyond this chapter

These challenges are extra credit. Hints and expected results are in [lab/solutions/ch10/extra-credit.md](../../lab/solutions/ch10/extra-credit.md); it contains spoilers, so try each one first.

To build your own copies, work in the Devkit shell, which starts in the `lab` folder. Put your own sources in a folder of your own, such as `lab/mine`, and never edit the course sources. To see GCC's own assembly without Ghidra, add `-S -masm=intel` and name the output `.s` instead of `.exe`.

| # | Challenge | Difficulty |
| --- | --- | --- |
| 1 | Catch the stack arguments in x64dbg | ★ |
| 2 | Seven arguments in your own build | ★★ |

### 1. Catch the stack arguments in x64dbg (★)

**Goal:** see arguments 5 and 6 move as the call and the prologue run. In `ex4.exe`, break on the `call zone_key` in `check_zone`.

**What to check:** read `[rsp+0x20]` and `[rsp+0x28]` in the stack pane at the `call`. Step in with F7 and read them again at `zone_key`'s first instruction, then once more after its prologue, relative to RBP. Write down the three pairs of offsets and explain each move.

### 2. Seven arguments in your own build (★★)

**Goal:** check the seven-argument worked example against your own compiler. Type `mix7` and `call_mix` into a file in `lab/mine`, and build it with `-S -masm=intel` at `-O0` and at `-O2`.

**What to check:** where each of the seven arguments goes in `call_mix`, and where `mix7` reads `e`, `f` and `g` in each build. If the `-O2` build has no `call` at all, find out why, and change the source so the call stays.

## Answer key

Try each exercise for at least 15 minutes before you look here. Addresses and exact instructions depend on your compiler version, so they're left out.

| Exercise | Hint | Answer |
| --- | --- | --- |
| 10.1 | Start from the call that gets the result of `strtoul` | `main` → `check_access` → `check_zone` → `zone_key`, then `check_zone` → `check_door`; `zone_key` calls `rotl` |
| 10.2 | `0xc0de` is 49374 and `0x2026` is 8230 | `zone_key(7, 4, 12, 5, 0xC0DE, 0x2026)`: 7, 4, 12, 5 in ECX, EDX, R8D, R9D; `0xC0DE` at `[rsp+0x20]` and `0x2026` at `[rsp+0x28]`. Inside `zone_key` they are read at `[rbp+0x30]` and `[rbp+0x38]`. The code is **25039268** |
| 10.2 formula | `rotl(x, n)` rotates `x` left by `n` bits | `k = zone*1000003 + floor*7919 + door`, then `k = rotl(k, shift) ^ salt`, then the code is `(k + pepper) % 100000000` (32-bit) |
| 10.3 | ECX is the first argument of `check_door` | ECX holds your number and EDX the code, `0x17E11A4` = 25039268 |
| Lab 10A | Seven arguments: four in registers, three at `[rsp+0x20]`, `[rsp+0x28]` and `[rsp+0x30]` | `booking_ref("Kestrel Hut", 8, 14, 4, 2, 2731, 0x1D5)`; the reference is **84771822**. [walkthrough](../../lab/solutions/ch10/labs.md#lab-10a-find-a-lost-hut-booking) |
| Lab 10B | Step over the helper and read the locals its pointers point at | Slot 4 holds 90 min, 30 s increment, 0 s delay and 40 moves; `preset_code(90, 30, 0, 40, 4, 0x7A11)` gives **519525**. [walkthrough](../../lab/solutions/ch10/labs.md#lab-10b-unlock-the-tournament-presets) |

A script that computes the access code for Exercise 10.2 is in [lab/solutions/ch10/ex4\_code.py](../../lab/solutions/ch10/ex4_code.py).

## Key takeaways

A study guide for this chapter. Read it before you move on, and come back to it when a later chapter builds on this one.

### What's important

- **The stack grows down.** The stack holds locals, saved registers and return addresses. RSP points at the top, which is the lowest address in use.
- **Call and ret.** `call` pushes the return address and jumps; `ret` pops it into RIP. Only `call` pushes a return address; a plain `jmp` pushes nothing.
- **The `-O0` frame.** The prologue is `push rbp`, `mov rbp, rsp`, `sub rsp, N`. RBP stays fixed, so locals sit at negative offsets from it and the caller's data at positive ones.
- **The Windows x64 calling convention.** Arguments 1 to 4 go in RCX, RDX, R8 and R9 by position, and arguments 5 and up go on the stack. The result comes back in RAX, or EAX for an `int`.
- **Shadow space.** The caller always reserves 32 bytes above the return address. That is why argument 5 is at `[rsp+0x20]` at the `call`, and GCC at `-O0` saves the register arguments there.
- **Volatile and non-volatile registers.** RAX, RCX, RDX and R8 to R11 may change across a call. RBX, RBP, RDI, RSI and R12 to R15 survive, so a value that must outlive a call lives there or on the stack.
- **Stack alignment.** RSP must be a multiple of 16 at every `call`, so at a function's first instruction it ends in `8`. This explains frame sizes such as `sub rsp, 0x28` after two pushes.
- **Follow the chain.** Real checks are rarely in `main`; they sit several calls deep. Map the chain of calls before you read any one function in detail.

### What's useful

- **Stack argument formula.** At the `call`, argument *n* (for *n* ≥ 5) is at `[rsp + 0x20 + 8*(n-5)]`. Inside the callee, before its prologue, add 8 for the return address.
- **Ghidra's local names.** Ghidra counts stack offsets from RSP at entry, so in a GCC `-O0` function `[rbp-0x40]` is `Stack[-0x48]`, named `local_48`. These names stay the same at `-O0` and `-O2`.
- **Edit Function Signature.** Right-click the function name in the Decompiler → Edit Function Signature and type the prototype as C. Do it when a call shows fewer arguments than the registers loaded, or the callee reads `in_stack_...` slots.
- **Out-parameters.** A pointer to a caller's local is an out-parameter when the callee writes through it. Follow the pointer at the `call`, step over it, and read what was written.
- **The Call Stack tab.** In x64dbg it lists the return addresses that led to the current instruction. Double-click a line to go to that place in the caller.
- **Labels and comments in x64dbg.** Press `:` to label an address and `;` to add a comment. Labels show up in the Call Stack tab.
- **Watch a frame being built.** Break on a function's `push rbp` and step with F8 over the prologue. Watch RSP drop by 8, then by the `sub rsp` amount.
- **See GCC's own assembly.** Add `-S -masm=intel` and name the output `.s` to see the compiler's assembly without Ghidra.

### The context

This chapter explains the stack and the `call` instructions you stepped over in Chapters [7](07-first-steps-in-ghidra.md) to [9](09-capstone-solve-and-patch-ex3.md), building on RSP from [Chapter 4](04-registers-flags-and-jumps.md) and the memory regions of [Chapter 6](06-a-program-in-memory.md). Reading a frame tells you what a function stores and what its caller handed it, and the return addresses are the history of calls. [Chapter 11](11-optimized-code.md) shows frames without RBP, and tail calls that leave no return address. [Chapter 12](12-library-code-and-stripped-builds.md) uses the `__main` call to find `main`, [Chapter 13](13-floating-point.md) covers floating-point arguments, and the capstone in [Chapter 14](14-capstone-the-boarding-pass.md) relies on the call stack. [Chapter 27](27-32-bit-code.md) shows the 32-bit conventions, where every argument is on the stack.

**If you remember one thing:** at every `call`, arguments are in RCX, RDX, R8, R9 and then the stack above the shadow space, and the result comes back in RAX.

Next: [Chapter 11: Optimized code](11-optimized-code.md)
