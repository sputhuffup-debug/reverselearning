# Chapter 13: Floating point

`float` and `double` values live in their own registers, XMM0 to XMM15, and use their own instructions. In this chapter you learn to read floating-point code. That means the XMM registers, the scalar instructions, how `double` arguments travel, and the jumps after a `comisd`.

**Time:** about 2 hours 30 minutes (35 minutes reading, 40 minutes for the exercise and 1 hour 15 minutes of labs). **Before this chapter:** [Chapter 12](12-library-code-and-stripped-builds.md); the calling convention from [Chapter 10](10-the-stack-and-calling-convention.md) and the `-O2` reading skills from [Chapter 11](11-optimized-code.md) are used throughout. **Programs:** `lab/ch13`, built with `make ch13`.

## Why am I learning this?

Prices, physics, sensor readings and game logic all use floating point. A `double` lives in an XMM register, not RAX, and its compares set the flags in their own way. If you only watch the general-purpose registers, you miss the argument, the result and the decision.

The instructions look unfamiliar, but the method doesn't change: find where each value comes from, and read the compare that decides the branch. This chapter shows you where to look. You read the XMM registers in x64dbg and decode a constant from its 8 bytes. You also read the jump after a floating-point compare the right way.

**New terms:** [floating point](../glossary.md#floating-point), [XMM register](../glossary.md#xmm-register), [scalar instruction](../glossary.md#scalar-instruction), [packed instruction](../glossary.md#packed-instruction), [truncation](../glossary.md#truncation), [NaN](../glossary.md#nan), [variadic function](../glossary.md#variadic-function).

## Warm-up

Two questions on earlier chapters that this one builds on. Answer them from memory before you look anything up: the effort of recalling is what makes it stick, and a miss shows you what to look back at first. [How to study with this course](../how-to-study.md) explains why.

<details><summary>Quiz: What is the entry point of a MinGW console program?</summary>

- [ ] `main`
- [x] `mainCRTStartup`, the runtime's startup code
- [ ] `WinMain`

The entry point is the C runtime's startup, which sets things up and then calls `main`. Look back: [Chapter 12](12-library-code-and-stripped-builds.md).

</details>

<details><summary>Quiz: A function needs a value to survive a call it makes. Which register is it likely to keep it in?</summary>

- [ ] RCX
- [ ] RAX
- [x] RBX

RBX is nonvolatile: a callee must give it back unchanged. RAX and RCX are volatile and may change across any call. Look back: [Chapter 10](10-the-stack-and-calling-convention.md).

</details>

## The program

This chapter uses one new program for its exercise, and two more for its [labs](#labs). Their sources are in the repo's `lab/ch13` folder.

| Program | Source | Built with | What it is |
| --- | --- | --- | --- |
| `ex6.exe` | [ex6\_float.c](../../lab/ch13/ex6_float.c) | `-O2` | A fuel calculator that works in `double` |
| `solar.exe` | `labA_solar.c` | `-O0` | Lab 13A: a solar-panel output monitor |
| `tide.exe` | `labB_tide.c` | `-O2` | Lab 13B: a tide-table calculator |

Don't open `ex6_float.c` yet. The aim is to recover it with the tools.

**Compile** with `make`. Open `RE-Portable\Devkit.cmd`; its shell starts in the repo's `lab` folder, then run `make ch13`.

The executables go into `bin/ch13`. For `ex6` and `tide`, the Chapter 13 Makefile adds `-O2` after the usual `-O0 -s -Wall`, and the last `-O` option wins.

Run `ex6.exe` once with a wrong answer; it asks for a fuel load. Then import it into your Ghidra project and analyze it with the default options.

## Floating point at a glance

These are the rules you need for this chapter. The sections after this one explain each of them.

- **Registers.** Scalar code uses the low 64 bits of an XMM register for a `double` and the low 32 bits for a `float`.
- **Instructions.** The suffix gives the type: `sd` for `double`, `ss` for `float`. `movsd` loads or stores, and `addsd`, `subsd`, `mulsd` and `divsd` do the arithmetic.
- **Conversions.** `cvtsi2sd` turns an `int` into a `double`. `cvttsd2si` turns a `double` into an `int` and drops the fraction, like a C cast.
- **Constants.** There is no instruction that loads a floating-point constant directly. Each constant sits in `.rdata` and is read RIP-relative, and Ghidra's decompiler shows its value.
- **Compares.** `comisd` and `ucomisd` set ZF, PF and CF the way an unsigned compare does. So the jumps after them are `ja`, `jae`, `jb` and `jbe`, never `jg` or `jl`.
- **Arguments.** Floating-point arguments 1 to 4 go in XMM0 to XMM3, by position. In `f(int a, double b)`, `a` is in ECX and `b` in XMM1. The result comes back in XMM0.
- **Saved registers.** XMM6 to XMM15 are non-volatile. A function that keeps a `double` across a call saves one of them with `movups` or `movaps` at its start.

## The XMM registers

`float` and `double` values don't use the general-purpose registers. x86-64 has 16 more registers for them, **XMM0** to **XMM15**, each 128 bits (16 bytes) wide.

Most C code uses only the low part of an XMM register. A `double` takes the low 64 bits, and a `float` the low 32 bits. Instructions that work on one value this way are **scalar** instructions.

**Packed** (SIMD) instructions treat the full 128 bits as several values at once. Compilers use them to speed up loops over arrays.

```
 bit 127                          64 63              32 31             0
+-----------------------------------+------------------+----------------+
|                          XMM0 (128 bits)                              |
+-----------------------------------+------------------+----------------+
                                    |       a double (64 bits)          |
                                    +------------------+----------------+
                                                       | a float (32)   |
                                                       +----------------+
```

The last two letters of each instruction give the type: `sd` is scalar double, `ss` is scalar single (a `float`). `pd` and `ps` are the packed forms. These are the ones you will meet most:

| Instruction | What it does |
| --- | --- |
| `movsd xmm0, qword ptr [rcx]` | Load a `double` (8 bytes). With the operands the other way round, it stores one |
| `movss xmm0, dword ptr [rcx]` | Load a `float` (4 bytes) |
| `movapd`, `movupd`, `movaps`, `movups` | Copy a whole XMM register. Compilers also use them to save XMM registers on the stack |
| `addsd`, `subsd`, `mulsd`, `divsd` | Add, subtract, multiply and divide `double` values. The `ss` forms do the same for `float` |
| `cvtsi2sd xmm0, ecx` | Convert an `int` to a `double`: `(double)i` |
| `cvttsd2si eax, xmm0` | Convert a `double` to an `int`, dropping the fraction: `(int)d` |
| `cvtss2sd`, `cvtsd2ss` | Convert a `float` to a `double`, and back |
| `pxor xmm0, xmm0` | Set the whole register to zero, like `xor eax, eax` |
| `movq rax, xmm0` | Copy 64 bits between an XMM register and a general-purpose one, without converting them |
| `comisd`, `ucomisd` | Compare two `double` values and set the flags; see the next section |

The second `t` in `cvttsd2si` means truncate: it rounds toward zero, as a C cast does, so 3.9 becomes 3 and -3.9 becomes -3. `cvtsd2si`, without it, rounds to the nearest whole number and is rare in compiled C.

`cvtsi2sd` writes only the low 64 bits of its register. GCC often clears the register with `pxor` just before it, so the result doesn't depend on whatever was there.

One name clash: `movsd` is also an old string instruction that copies a dword. With XMM operands it is always the `double` move.

**Constants.** No instruction puts a floating-point constant straight into an XMM register. So the compiler stores each constant in `.rdata` and loads it RIP-relative, as in `mulsd xmm0, qword ptr [rip+0x2b1c]`. [Chapter 5](05-reading-assembly.md) explains RIP-relative operands.

Ghidra's decompiler shows such a constant as a number, such as `0.9`. In the Listing or a dump you see its 8 bytes, which as a 64-bit number are `0x3FECCCCCCCCCCCCD`. In Python, `struct.unpack("<d", (0x3FECCCCCCCCCCCCD).to_bytes(8, "little"))[0]` prints 0.9, after `import struct`.

Some patterns are worth knowing on sight: 1.0 is `0x3FF0000000000000`, 0.5 is `0x3FE0000000000000` and 100.0 is `0x4059000000000000`. A qword that starts with `3F` or `40` and ends in many zeros is probably a `double`.

**Kept across calls?** XMM0 to XMM5 are volatile, and XMM6 to XMM15 are non-volatile. [Keeping a double across a call](#keeping-a-double-across-a-call) shows how a function saves the ones it uses.

**In x64dbg.** The register pane shows the XMM registers below the general-purpose ones, in its FPU section. You may need to scroll down or show that section first. They are shown in hex by default, so a `double` reads as a 64-bit pattern such as `0x3FF0000000000000`, which is 1.0.

<details><summary>Quiz: Where does a function return a `double` on Windows x64?</summary>

- [ ] RAX
- [x] XMM0
- [ ] ST(0)
- [ ] XMM1

Floating-point results come back in XMM0. ST(0), the top of the x87 stack, is where 32-bit code returns them (Chapter 27).

</details>

## Floating-point compares and jumps

`comisd a, b` compares two `double` values and sets ZF, PF and CF. It always clears OF and SF. So the result looks like an unsigned compare. Compiled code follows it with the unsigned jumps `ja`, `jae`, `jb` and `jbe`, or with `je` and `jne`.

| Result of `comisd a, b` | ZF | PF | CF | Jumps that are taken |
| --- | --- | --- | --- | --- |
| a > b | 0 | 0 | 0 | `ja`, `jae`, `jne` |
| a < b | 0 | 0 | 1 | `jb`, `jbe`, `jne` |
| a == b | 1 | 0 | 0 | `je`, `jae`, `jbe` |
| unordered | 1 | 1 | 1 | `jb`, `jbe`, `je`, `jp` |

"Unordered" means at least one value is NaN, "not a number", the result of something like 0.0 / 0.0. PF, the parity flag, is 1 only in that case, and `jp` jumps when PF is 1.

So don't expect `jl` or `jg` after a floating-point compare. They read SF and OF, which `comisd` always clears. A `ja` or `jb` after `comisd` is "greater" or "less", and says nothing about signed or unsigned types.

`ucomisd` sets the flags the same way. The two differ only in which NaN values raise an "invalid operation" exception, and programs normally leave that exception switched off. GCC uses `comisd` for `<`, `<=`, `>` and `>=`, and `ucomisd` for `==` and `!=`.

An `==` test needs one more jump, because NaN also sets ZF:

```
ucomisd xmm6, qword ptr [rip+...]  ; compare with a constant
jp      .Lnot_equal                ; PF = 1: unordered, so not equal
je      .Lequal                    ; ZF = 1 and PF = 0: equal
```

The `float` versions are `comiss` and `ucomiss`. They set the flags in the same way.

<details><summary>Quiz: After `comisd xmm0, xmm1`, which jump means "jump if XMM0 is less than XMM1"?</summary>

- [ ] `jl`
- [x] `jb`
- [ ] `js`

`comisd` sets the flags the way an unsigned compare does, so "below" (`jb`) and "above" (`ja`) mean less and greater for doubles.

</details>

## Floating-point arguments and return values

`float` and `double` arguments travel in XMM registers. The table in [the Windows x64 calling convention](10-the-stack-and-calling-convention.md#the-windows-x64-calling-convention) already gives the rule: the slot is chosen by position, not by type.

So in `double area(int w, double h)`, `w` arrives in ECX and `h` in XMM1. RDX and XMM0 go unused, because each position has one integer slot and one XMM slot, and only one of them is used. The result comes back in XMM0, not RAX.

**Arguments five and up.** A `double` beyond the fourth argument goes on the stack, in an 8-byte slot, exactly like an integer. A `float` also gets a full 8-byte slot.

**printf and other variadic functions.** A function with `...` in its prototype can't know where to look for a `double`. So the convention says a caller passes it in both places: the XMM register and the integer register of the same position. For `printf("%.2f\n", x)`, GCC copies `x` into XMM1 and into RDX with `movq rdx, xmm0`.

**In the tools.** When Ghidra guesses a function's parameters wrong, set the signature with `double` where it belongs. Ghidra then assigns the XMM registers by position. In x64dbg, read XMM0 to XMM3 at a `call` for the arguments, and XMM0 after it for the result.

### Keeping a double across a call

XMM0 to XMM5 are volatile, and XMM6 to XMM15 are non-volatile. A function that needs a `double` after a call keeps it in XMM6 or above, and saves that register first. There is no `push` for XMM registers, so it uses a 16-byte store into its frame:

```c
double twice_area(int w, double h) {
    double a = area(w, h);       /* inlined at -O2 */
    normal();                    /* some other call */
    return a + a;
}
```

```
sub      rsp, 0x38
movups   xmmword ptr [rsp+0x20], xmm6 ; save XMM6: it is non-volatile
pxor     xmm6, xmm6
cvtsi2sd xmm6, ecx
mulsd    xmm6, xmm1
mulsd    xmm6, qword ptr [rip+...]    ; a = w * h * 0.5, kept in XMM6
call     normal
addsd    xmm6, xmm6                   ; a + a
movupd   xmm0, xmm6                   ; the result goes in XMM0
movups   xmm6, xmmword ptr [rsp+0x20] ; restore XMM6 for the caller
add      rsp, 0x38
ret
```

Look for a `movups` or `movaps` of XMM6 or higher into the frame at a function's start, and a matching load before `ret`. That pair is the XMM version of `push rbx` and `pop rbx`.

<details><summary>Quiz: A function takes `(int a, double b)`. Where does `b` arrive?</summary>

- [ ] XMM0
- [x] XMM1
- [ ] RDX

On Windows x64 arguments use slots by position: the second argument goes in the second slot, which is RDX for an integer and XMM1 for a double.

</details>

## Worked example: a double argument and a compare

This is not an exercise program; Chapter 10 explains [how to read the worked examples](10-the-stack-and-calling-convention.md#how-to-read-the-worked-examples).

```c
double area(int w, double h) { return w * h * 0.5; }

void check_temp(double t) {
    if (t > 37.5) fever();
}
```

Reverser's pseudo-code:

```
area:        return (double)w * h * 0.5
check_temp:  if (t > 37.5) fever()
```

At `-O0`, `area` saves both arguments in their home slots. `h` is the second argument, so it uses the second slot, `[rbp+0x18]`, even though it arrived in XMM1 rather than RDX:

```
push     rbp
mov      rbp, rsp
mov      dword ptr [rbp+0x10], ecx    ; w, home slot 1
movsd    qword ptr [rbp+0x18], xmm1   ; h, home slot 2
pxor     xmm0, xmm0                   ; clear XMM0 before the conversion
cvtsi2sd xmm0, dword ptr [rbp+0x10]   ; (double)w
movupd   xmm1, xmm0
mulsd    xmm1, qword ptr [rbp+0x18]   ; w * h
movsd    xmm0, qword ptr [.Lhalf]     ; 0.5, read from .rdata
mulsd    xmm0, xmm1                   ; the result, in XMM0
pop      rbp
ret
```

At `-O2` the arguments stay in their registers:

```
pxor     xmm0, xmm0
cvtsi2sd xmm0, ecx                    ; (double)w
mulsd    xmm0, xmm1                   ; * h, the second argument
mulsd    xmm0, qword ptr [.Lhalf]     ; * 0.5; the bytes are 0x3FE0000000000000
ret                                   ; the result is in XMM0
```

`check_temp` at `-O2` is a compare and an unsigned-style jump:

```
comisd   xmm0, qword ptr [.Ltemp]     ; t compared with 37.5 from .rdata
ja       .Lfever                      ; CF = 0 and ZF = 0: t > 37.5
ret
.Lfever:
jmp      fever                        ; a tail call, as in Chapter 11
```

`ja` reads CF and ZF. When `t` is NaN, `comisd` sets CF and ZF, so `ja` is not taken. That matches C, where every compare with NaN is false.

## Exercise 13.1: The fuel calculator in ex6 (20 min)

`ex6.exe` asks how much fuel to load for a trip. One whole number of litres is accepted.

1. Open `ex6.exe` in the CodeBrowser and find `main` from "Trip plan accepted."
2. Find the two calls that come after the input is checked. For the first, find what is loaded into ECX and into XMM1. Follow the XMM1 load into `.rdata` and read its value.
3. Go into the first function. Edit its signature to `double range_km(int litres, double per_100km)`. Read its instructions: which one converts `litres`, and which constants does it use?
4. Go into the second function. What does its `cvttsd2si` do to the result? Give it a name and a signature.
5. Back in `main`, find each `comisd` and the jump after it. Write the accept condition as one line of C.
6. Which register keeps the first result while the second function runs? Find where `main` saves that register at its start.
7. Work out which fuel load passes, and run `ex6.exe` with it. Python is fine for the arithmetic.
8. In x64dbg, break on the first `comisd`, run with your answer, and read the register it compares. Check its hex value against your result.

**Write down:** the constants and their values, the accept condition, the register that survives the call and why, and the fuel load.

**Why this step matters.** Prices, physics, sensor readings and game logic all use floating point. The instructions look unfamiliar, but the reading is the same as for integer code.

**What to look at.** Read `comisd a, b` followed by `jb` as "jump if a is below b". In Ghidra, a value in `.rdata` that is used by `mulsd` or `comisd` is an 8-byte `double`. If the Listing shows it as a large hex number, decode it with Python: `struct.unpack("<d", (0x3FF0000000000000).to_bytes(8, "little"))[0]` prints 1.0, after `import struct`.

**Common mistakes.** XMM1 holds the second argument even when XMM0 is unused, because the slot depends on the position. A double's bytes read as an integer are meaningless; always decode them as a `double`. Don't forget the truncation: `cvttsd2si` turns 3.9 into 3.

## Quick reference

Add this row to your cheat sheet.

| Task | Ghidra | x64dbg |
| --- | --- | --- |
| Read a `double` argument or result | Edit Function Signature with a `double` parameter | XMM registers in the register pane |

**Remember for floating point:** arguments in XMM0 to XMM3 by position, the result in XMM0; `sd` is `double` and `ss` is `float`; after `comisd`, read `ja` and `jb` as greater and less; constants come from `.rdata`; XMM6 to XMM15 survive calls.

## In the Note Atlas

On the **Tools** page, **Floating-point bits** turns a double or float into its bytes, sign, exponent and fraction, and back. Use it when you find a constant in `.rdata` that a `movsd` loads, or to recognize a double in a dump.

## Labs

Two labs put this chapter to work on new programs. Build them with `make ch13`.

### Lab 13A: Solar monitor (30 min)

**Program:** `solar.exe`, built at `-O0`.

A rooftop solar array reports its output through an inverter, and a monitor program checks each reading. A neighbour types in today's reading, and the monitor keeps flagging it. You want to know what reading the monitor expects for these panels on this day.

**Goal:** recover how the monitor computes the output it expects, and the test it applies to a reading. Then find the whole number of watts it accepts.

**Hand in:** each `double` constant with its value, and each function's arguments with their registers. Add the accept condition as one line of C, and the reading.

Keep your notes in the Note Atlas (`Atlas.cmd`) with guided analysis on, and record each constant as an Address.

<details><summary>Hint 1</summary>

Find `main` from the message for a wrong reading. After the input checks, `main` calls two functions. For each call, note what goes into ECX and into each XMM register just before it.

</details>

<details><summary>Hint 2</summary>

Each constant is read from `.rdata`. Decode its 8 bytes as a `double` with Python, as in the chapter. Edit each function's signature so that the decompiler shows `double` parameters in the right positions.

</details>

<details><summary>Hint 3</summary>

One result has to survive the second call. Find the register that keeps it, and the instruction that saves that register at the start of `main`.

</details>

<details><summary>Hint 4</summary>

Your reading is converted with `cvtsi2sd` and subtracted. Two `comisd` instructions follow, each with a jump. Read each pair as "jump if below" or "jump if below or equal", then write the condition that reaches the success message.

</details>

**Done when** `solar.exe` prints `Reading OK`.

### Lab 13B: Crossing the bar (45 min)

**Program:** `tide.exe`, built at `-O2`.

A harbour's tide-table calculator tells skippers when they can cross the sandbar at the harbour mouth. It accepts only one answer: the first minute after low water when the boat has enough water under it. The harbour master wants to check the tool against her own tables.

**Goal:** recover how the program computes the height of the tide and decides whether the boat can cross. Then find the first safe minute, as `HH:MM`.

Record each function's signature and constants in the Note Atlas (`Atlas.cmd`), and test your result with a Hypothesis.

<details><summary>Hint 1</summary>

One function takes five `double` arguments. Find where the fifth one is stored before the call, and where the callee reads it. The height function reads a small table of whole numbers; look up the "rule of twelfths" for tides if its shape puzzles you.

</details>

<details><summary>Hint 2</summary>

`main` calls each function twice, once for your minute and once for the minute before. Work out the height the boat needs first, then the minute the tide reaches it. Python is fine for the arithmetic.

</details>

**Done when** `tide.exe` prints `Clear to cross`.

## Check yourself

1. The code runs `comisd xmm0, xmm1` and then `jb .Lsmall`. When does the jump go to `.Lsmall`, and why would a `jl` there be wrong?
2. A function is declared `double scale(char *name, int n, double f)`. Where does each argument arrive, and where is the result?
3. What does `cvttsd2si eax, xmm0` put in EAX when XMM0 holds -3.9?
4. You find the qword `0x4059000000000000` in `.rdata`, used by a `mulsd`. What is it?
5. A function starts with `movups xmmword ptr [rsp+0x20], xmm6`. What does that tell you?
6. Why does an `==` test on `double` values need a `jp` as well as a `je`?
7. In `f(double x, int y)`, which registers hold `x` and `y`?

<details><summary>Answers</summary>

1. It jumps when XMM0 is less than XMM1, and also when either is NaN, because an unordered result sets CF. `comisd` always clears SF and OF, so `jl` would never see the result of the compare.
2. `name` in RCX, `n` in EDX and `f` in XMM2, because `f` is the third argument. The result comes back in XMM0.
3. -3, which is `0xFFFFFFFD`. The extra `t` means truncate: it rounds toward zero, as a C cast does.
4. The `double` 100.0.
5. XMM6 is non-volatile, so the function saves it before using it. It probably keeps a `double` in XMM6 across a call, and restores XMM6 before `ret`.
6. A NaN compare is unordered and sets ZF as well as PF. Without the `jp`, NaN would count as equal to everything.
7. `x` in XMM0 and `y` in EDX. Each position has one integer slot and one XMM slot, so RCX and XMM1 go unused.

</details>

## Beyond this chapter

These challenges are extra credit. They use your own copies of `ex6_float.c` built with different options. Hints and expected results are in [lab/solutions/ch13/extra-credit.md](../../lab/solutions/ch13/extra-credit.md); it contains spoilers, so try each one first.

**Building your own copies.** Work in the Devkit shell, which starts in the `lab` folder. To change a source, copy it into a folder of your own first, such as `lab/mine`, and never edit the course sources. To see GCC's own assembly without Ghidra, add `-S -masm=intel` and name the output `.s` instead of `.exe`.

| # | Challenge | Difficulty |
| --- | --- | --- |
| 1 | `ex6` at `-O0` | ★ |
| 2 | `float` instead of `double`, and an equality test | ★★ |

### 1. ex6 at -O0 (★)

**Goal:** see the same floating-point code without optimization. Build `ex6_float.c` at `-O0` as `ex6o0.exe`, with `gcc -s -Wall -O0 ch13/ex6_float.c -o bin/ch13/ex6o0.exe`.

**What to check:** where `range_km` saves its two arguments, and with which instructions. How `main` keeps the first result while it calls the second function. Whether the three tests in `main` come in the same order as in `ex6.exe`, and which jumps they use.

### 2. float instead of double, and an equality test (★★)

**Goal:** tell `float` code from `double` code, and see how `==` handles NaN. Copy `ex6_float.c` to `lab/mine`, replace every `double` with `float`, and build it at `-O2`. Then make a second copy of the original that accepts only `km == 815.625`.

**What to check:** which instructions now end in `ss`, which still end in `sd`, and where `cvtss2sd` or `cvtsd2ss` appear. Explain why some `double` instructions remain. In the second copy, find the compare and the two jumps after it, and explain the one that tests PF.

## Answer key

Try each exercise for at least 15 minutes before you look here. Addresses and exact instructions depend on your compiler version, so they're left out.

| Exercise | Hint | Answer |
| --- | --- | --- |
| 13.1 | 14.0625 km per litre is `0.9 / 6.4 * 100` | `range_km(litres, 6.4)`: `litres` in ECX, 6.4 in XMM1. It returns `litres * 0.9 / 6.4 * 100.0` in XMM0. `rest_stops(km)` is `(int)(km / 250.0)`, by `cvttsd2si`. The condition is `km >= 812.0 && stops == 3 && km < 820.0`, from `comisd` with `jb` and `ja`. `km` stays in XMM6 across the second call; `main` saves XMM6 with `movups` because it is non-volatile. The fuel load is **58** litres: 815.625 km, `0x40897D0000000000` in XMM6 |
| Lab 13A | The expected output is the product of both results | The reading is **3406**: 12 × 375.0 × 0.83 × (1.0 - 0.004 × (47.0 - 25.0)) = 3406.32, and the gap must be at least 0 and below 1. [walkthrough](../../lab/solutions/ch13/labs.md#lab-13a-solar-monitor) |
| Lab 13B | The boat needs a tide of 2.65 m | The first safe minute is **09:04**, 3 hours 17 minutes after low water. [walkthrough](../../lab/solutions/ch13/labs.md#lab-13b-crossing-the-bar) |

## Key takeaways

A study guide for this chapter. Read it before you move on, and come back to it when a later chapter builds on this one.

### What's important

- **The XMM registers.** `float` and `double` values live in XMM0 to XMM15, each 128 bits wide. Scalar code uses the low 64 bits for a `double` and the low 32 bits for a `float`.
- **The suffix gives the type.** `sd` means scalar double and `ss` means scalar single, a `float`. `movsd` loads or stores, and `addsd`, `subsd`, `mulsd` and `divsd` do the arithmetic.
- **Conversions truncate.** `cvtsi2sd` turns an `int` into a `double`, often after a `pxor` that clears the register. `cvttsd2si` drops the fraction toward zero, like a C cast.
- **Constants come from `.rdata`.** No instruction loads a floating-point constant directly. Each one is an 8-byte value read RIP-relative, and the decompiler shows it as a number.
- **`comisd` looks like an unsigned compare.** It sets ZF, PF and CF and always clears SF and OF. So read `ja` and `jb` after it as greater and less, and never expect `jg` or `jl`.
- **NaN is unordered.** A compare with NaN sets ZF, PF and CF. That is why an `==` test on doubles needs a `jp` as well as a `je`.
- **Arguments go by position.** Floating-point arguments 1 to 4 use XMM0 to XMM3, and each position has one integer slot and one XMM slot. In `f(int a, double b)`, `b` is in XMM1, and the result comes back in XMM0.
- **XMM6 to XMM15 survive calls.** A function that keeps a `double` across a call saves one of them with `movups` or `movaps` at its start. The matching load before `ret` is the XMM version of `push rbx` and `pop rbx`.

### What's useful

- **Decode a double with Python.** After `import struct`, `struct.unpack("<d", (0x3FF0000000000000).to_bytes(8, "little"))[0]` prints 1.0. Never read a double's bytes as an integer.
- **Know common doubles on sight.** 1.0 is `0x3FF0000000000000`, 0.5 is `0x3FE0000000000000` and 100.0 is `0x4059000000000000`. A qword that starts with `3F` or `40` and ends in many zeros is probably a `double`.
- **Fix the signature in Ghidra.** When Ghidra guesses the parameters wrong, use Edit Function Signature with `double` where it belongs. Ghidra then assigns the XMM registers by position.
- **Read XMM registers in x64dbg.** They are in the register pane's FPU section, in hex by default. Read XMM0 to XMM3 at a `call` for the arguments, and XMM0 after it for the result.
- **Read a compare as a sentence.** `comisd a, b` followed by `jb` means "jump if a is below b". Write each test as one line of C before you work out an answer.
- **Watch variadic calls.** For `printf` and other functions with `...`, the caller passes a `double` in both the XMM register and the integer register of the same position, for example with `movq rdx, xmm0`.

### The context

This chapter extends the calling convention from [Chapter 10](10-the-stack-and-calling-convention.md) to the XMM registers, and reads `-O2` code as in [Chapter 11](11-optimized-code.md). The compares rest on the flags from [Chapter 4](04-registers-flags-and-jumps.md), and the constants on RIP-relative loads from [Chapter 5](05-reading-assembly.md). Prices, physics, sensor readings and game logic all use floating point, and the method stays the same: find where each value comes from and read the compare that decides the branch. [Chapter 14](14-capstone-the-boarding-pass.md) tests Chapters 10 to 13 together, and [Chapter 19](19-structs-arrays-and-pointers.md) meets `movsd` and `movss` again on struct fields.

**If you remember one thing:** after `comisd`, `ja` and `jb` mean greater and less, and the values come from XMM registers and `.rdata`.

Next: [Chapter 14: Capstone: the boarding pass](14-capstone-the-boarding-pass.md)
