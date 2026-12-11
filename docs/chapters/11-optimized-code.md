# Chapter 11: Optimized code

Until now every program was built with `-O0`, so the code followed the source line by line. Real programs are built with optimization.

In this chapter you read programs you already solved, rebuilt with `-O2`. You learn what the optimizer does to them: inlined functions, values kept in registers, rewritten arithmetic, reshaped loops and tail calls.

Then you build one small program at three levels and compare them, to see why no listing is "the" answer. You also learn to match functions between an `-O0` and an `-O2` build with Ghidra's Version Tracking. And you see when a tail call hides a step from x64dbg's call stack.

**Time:** about 4 hours 35 minutes (1 hour 10 minutes reading, 3 hours 25 minutes hands-on, including 1 hour 40 minutes of labs). **Before this chapter:** [Chapter 10](10-the-stack-and-calling-convention.md). **Programs:** `lab/ch11`, built with `make ch11`.

## Why am I learning this?

Almost every program you will meet outside this course is a release build. Installers, games, drivers and Windows itself are compiled with optimization, so `-O0` code is the exception. If you can only read `-O0` code, you can only read code built for debugging.

Optimization also explains why decompiled output can look nothing like the source. A function you expect may be gone, a division may show up as a multiply, and a loop may be turned inside out. Once you know these changes by sight, you can see the source's shape through them instead of puzzling over each instruction.

**New terms:** [optimization level](../glossary.md#optimization-level), [inlining](../glossary.md#inlining), [tail call](../glossary.md#tail-call), [loop rotation](../glossary.md#loop-rotation), [loop unrolling](../glossary.md#loop-unrolling), [magic number](../glossary.md#magic-number), [Version Tracking](../glossary.md#version-tracking), [correlator](../glossary.md#correlator).

## Warm-up

Two questions on earlier chapters that this one builds on. Answer them from memory before you look anything up: the effort of recalling is what makes it stick, and a miss shows you what to look back at first. [How to study with this course](../how-to-study.md) explains why.

<details><summary>Quiz: At `-O0`, where does a local variable live?</summary>

- [x] In a stack slot such as `[rbp-0x4]`
- [ ] In a register for the whole function
- [ ] In `.data`

At `-O0` every local has a slot in the stack frame, and the code loads it into a register to work on it. This chapter shows what changes when the optimizer keeps values in registers. Look back: [Chapter 5](05-reading-assembly.md).

</details>

<details><summary>Quiz: At a function's first instruction, what hex digit does RSP end in?</summary>

Answer: 8

RSP is a multiple of 16 at the `call`, and the `call` pushes an 8-byte return address, so at the first instruction RSP ends in 8. Look back: [Chapter 10](10-the-stack-and-calling-convention.md).

</details>

## The programs

The `lab/ch11` folder holds `levels.c` and the sources of the two [Labs](#labs). Its Makefile builds programs from earlier chapters again with `-O2`, builds `levels.c` at three levels, and builds the labs with `-O2`:

| Program | Source | Built with | What it is |
| --- | --- | --- | --- |
| `ex1o2.exe` | [ex1\_password.c](../../lab/ch07/ex1_password.c) | `-O2` | Chapter 7's password check |
| `ex2o2.exe` | [ex2\_serial.c](../../lab/ch07/ex2_serial.c) | `-O2` | Chapter 7's serial from a name |
| `ex3o2.exe` | [ex3\_crackme.c](../../lab/ch09/ex3_crackme.c) | `-O2` | Chapter 9's hidden key and debugger check |
| `ex4o2.exe` | [ex4\_chain.c](../../lab/ch10/ex4_chain.c) | `-O2` | Chapter 10's access code, checked through a chain of calls |
| `lv0.exe`, `lv1.exe`, `lv2.exe` | [levels.c](../../lab/ch11/levels.c) | `-O0`, `-O1`, `-O2` | A small calculation with a helper and a loop, for [Exercise 11.4](#exercise-114-compare-optimization-levels-30-min) |
| `wristband.exe` | [labA\_wristband.c](../../lab/ch11/labA_wristband.c) | `-O2` | Lab 11A: a gate scanner's rule |
| `dragonegg.exe` | [labB\_dragonegg.c](../../lab/ch11/labB_dragonegg.c) | `-O2` | Lab 11B: a code from a name, for a keygen |

You know what each of the first four does, so every difference from the earlier builds comes from the optimizer. Exercises 11.1 to 11.3 use `ex2o2` and `ex4o2`, Exercise 11.4 uses the `lv` builds, and `ex1o2` and `ex3o2` are for the extra credit.

**Compile** with `make`. Open `RE-Portable\Devkit.cmd`; its shell starts in the repo's `lab` folder. Then run:

```bash
make ch07 ch10   # rebuilds bin/ch07/ and bin/ch10/ if you cleaned them
make ch11        # builds bin/ch11/ex1o2.exe ... ex4o2.exe, lv0.exe, lv1.exe, lv2.exe, wristband.exe and dragonegg.exe
```

Every program gets the usual `-O0 -s -Wall`. For the first four, the Chapter 11 Makefile adds `-O2` after it, and the last `-O` option wins. The `lv` builds get `-O0`, `-O1` or `-O2` the same way, and the two labs get `-O2`. `make` prints each `gcc` command it runs, so you can check that the programs got `-O2`.

Import `ex2o2` and `ex4o2` into your Ghidra project and analyze them with the default options. Keep `ex2.exe` from Chapter 7 and `ex4.exe` from Chapter 10 in the same project, analyzed and renamed.

**Common mistake.** Importing `bin/ch07/ex2.exe` again instead of `bin/ch11/ex2o2.exe` gives you two identical programs. Check the file name in the project window before you analyze.

## What -O2 changes

The optimizer keeps what the program does and changes how it does it. These are the changes you will meet in this chapter:

- **Inlining.** A small function's body is copied into its caller, and the call disappears. A function you renamed in Chapter 7 may not exist at all in the `-O2` build.
- **Registers instead of the stack.** At `-O0` every variable lives in memory, such as `[rbp-0x4]`, and is loaded and stored on each use. At `-O2` values stay in registers, so there are far fewer memory accesses.
- **No frame pointer.** At `-O0` each function starts with `push rbp` and `mov rbp, rsp`. At `-O2` RBP is often a normal register, and locals are addressed from RSP.
- **Cheaper arithmetic.** `h * 31` can become a shift and a subtract: `(h << 5) - h`. Division by a constant becomes a multiply by a large "magic" number and a shift. GCC does the division trick even at `-O0`.
- **Reshaped loops.** The loop test often moves to the bottom, with one extra check before the loop. Counters can turn into pointers that walk the data.
- **Reordering.** Instructions from different source lines are mixed together, and branches can be flipped. The order in the Listing no longer follows the source.
- **Tail calls.** `return g(x);` can become `jmp g` instead of `call` and `ret`. [Inlining and tail calls](#inlining-and-tail-calls) covers them.

This table gives a one-line example of each change that affects control flow:

| Change | What you see | Example at `-O2` |
| --- | --- | --- |
| Values kept in registers | No `[rbp-n]` loads and stores; often no `push rbp` at all | A loop counter lives in ECX the whole time |
| Inlining | A small function's body is copied into its caller; the `call` disappears | `sq(x) + 3` becomes `imul ecx, ecx` and `lea eax, [rcx+3]` |
| Tail calls | `return g(x);` becomes `jmp g` instead of `call` and `ret` | `add ecx, 1` then `jmp check` |
| Reshaped loops | One test before the loop, one at the bottom; counters become pointers | `add rcx, 4`, `cmp rcx, rdx`, `jne` |
| Recursion removed | A simple recursive function can become a loop | `fact` turns into a loop with `imul`, and no `call` |
| Fewer jumps | Short if-else turns into `cmov` or `setcc`, which choose a value without jumping | `cmovg eax, edx` |

The decompiler hides some of this, because it rebuilds C from the instructions either way. The Listing shows all of it. In this chapter you read both.

For the `-O0` frame that `-O2` removes, see [Stack frames](10-the-stack-and-calling-convention.md#stack-frames) in Chapter 10. For `lea` used as arithmetic and for the shift instructions, see the core instructions in [Chapter 5](05-reading-assembly.md).

### How to read optimized code

Start from what you can anchor: string references, calls to known library functions and distinctive constants. Then work outward one register at a time, asking where each value came from.

**Register sizes matter more at `-O2`.** At `-O0`, a variable's size shows in its memory operand, such as `dword ptr`. At `-O2` there is no memory operand, so the register name is your only clue. ECX means a 32-bit value such as an `int`; RCX means a 64-bit value such as a pointer.

[Chapter 4](04-registers-flags-and-jumps.md) covers sub-registers, and what happens to the rest of a register when you write a piece of it.

The worked examples below are not exercise programs; Chapter 10 explains [how to read them](10-the-stack-and-calling-convention.md#how-to-read-the-worked-examples). They show MinGW GCC 13 output at `-O0` and `-O2`, so learn the shapes, not the exact lines.

<details><summary>Quiz: A small function you found at `-O0` is missing from the `-O2` build. What most likely happened?</summary>

- [ ] Stripping removed it
- [x] It was inlined into its caller
- [ ] It moved into a DLL

The optimizer copies small functions into their callers (inlining), so there is no `call` and no separate function. Its code is still there, inside the caller.

</details>

## Worked example: a value kept in a register

This function keeps two values alive across a call.

```c
int print_len(const char *s) {
    size_t n = strlen(s);
    puts(s);
    return (int)n * 2;
}
```

A reverser reading either build would write:

```
n = strlen(s)
puts(s)
return n * 2
```

At `-O0`, both `s` and `n` live in the frame. Every use is a load or a store:

```
push rbp
mov  rbp, rsp
sub  rsp, 0x30
mov  qword ptr [rbp+0x10], rcx     ; s saved in its home slot (shadow space)
mov  rax, qword ptr [rbp+0x10]
mov  rcx, rax
call strlen
mov  qword ptr [rbp-0x8], rax      ; n = strlen(s), stored in the frame
mov  rax, qword ptr [rbp+0x10]     ; s loaded again
mov  rcx, rax
call puts
mov  rax, qword ptr [rbp-0x8]      ; n loaded back after the call
add  eax, eax                      ; n * 2
leave
ret
```

At `-O2`, both values stay in registers. `puts` may destroy RCX and RAX, so GCC moves them into RSI and RBX first:

```
push rsi                           ; RSI and RBX are non-volatile:
mov  rsi, rcx                      ;   save them, then keep s in RSI
push rbx
sub  rsp, 0x28                     ; shadow space for the calls, plus alignment
call strlen                        ; RCX still holds s
mov  rcx, rsi                      ; s again, from RSI
mov  rbx, rax                      ; n kept in RBX across the next call
call puts
add  rsp, 0x28
lea  eax, [rbx+rbx]                ; n * 2, without touching memory
pop  rbx
pop  rsi
ret
```

There is no `push rbp`, so RSP alone addresses the frame. The `push rbx` and `push rsi` at the start name the non-volatile registers the function uses. A value copied into one of them just before a `call` is one the function still needs afterwards.

See [Volatile and non-volatile registers](10-the-stack-and-calling-convention.md#volatile-and-non-volatile-registers) in Chapter 10.

## Worked example: an inlined helper

```c
static int clamp(int v, int lo, int hi) {
    if (v < lo) return lo;
    if (v > hi) return hi;
    return v;
}

int volume_step(int vol, int delta) {
    return clamp(vol + delta, 0, 100);
}
```

Reverser's pseudo-code for the `-O2` build:

```
v = vol + delta
if (v > 100) v = 100
if (v < 0)   v = 0
return v
```

At `-O0`, `volume_step` sets up three arguments and calls `clamp`, which is a separate function with two compares and jumps:

```
volume_step:
push rbp
mov  rbp, rsp
sub  rsp, 0x20
mov  dword ptr [rbp+0x10], ecx     ; vol
mov  dword ptr [rbp+0x18], edx     ; delta
mov  edx, dword ptr [rbp+0x10]
mov  eax, dword ptr [rbp+0x18]
add  eax, edx                      ; vol + delta
mov  r8d, 0x64                     ; hi = 100
mov  edx, 0x0                      ; lo = 0
mov  ecx, eax                      ; v
call clamp
leave
ret
```

At `-O2`, `clamp` is gone. Its body is copied into `volume_step` with the constants filled in, and the jumps became conditional moves:

```
volume_step:
lea   eax, [rcx+rdx]               ; v = vol + delta
mov   edx, 0x64
cmp   eax, edx
cmovg eax, edx                     ; if (v > 100) v = 100
xor   edx, edx
test  eax, eax
cmovs eax, edx                     ; if (v < 0) v = 0
ret
```

The two checks now run in the opposite order to the source, with the same result. This is the reordering from the list above.

Inlining also removes a name. The `-O2` build has no `clamp` to rename, and Version Tracking has nothing to pair with the `-O0` one. When a helper you expect is missing, look for its constants or its shape inside the callers.

[Chapter 10](10-the-stack-and-calling-convention.md) shows how calls and return values look at `-O0`.

## Worked example: multiply and divide by a constant

```c
int      times9(int x)            { return x * 9; }
unsigned minutes(unsigned secs)   { return secs / 60; }
unsigned seconds_left(unsigned s) { return s % 60; }
int      div10(int x)             { return x / 10; }
```

Reverser's pseudo-code, once the tricks below are undone:

```
times9:       return x * 9
minutes:      return secs / 60
seconds_left: return s - (s / 60) * 60      // that is, s % 60
div10:        return x / 10                 // signed: rounds toward zero
```

**A multiply.** At `-O0`, GCC already uses a shift and an add. At `-O2` one `lea` does it:

```
-O0                                   -O2
mov  edx, dword ptr [rbp+0x10]        lea  eax, [rcx+rcx*8]
mov  eax, edx
shl  eax, 0x3
add  eax, edx
```

The `-O0` build computes x × 8 with `shl`, then adds x. The `-O2` build computes x + x × 8 in one `lea`.

`lea` with a scale of 2, 4 or 8 can multiply by 3, 5 or 9 in one step. Larger constants become a short chain of `lea`, `shl`, `add` and `sub`, or an `imul`.

**An unsigned division.** Both builds multiply by a magic number:

```
-O0                                   -O2
mov  eax, dword ptr [rbp+0x10]        mov  eax, ecx
mov  edx, eax                         mov  edx, 0x88888889
mov  eax, 0x88888889                  imul rax, rdx
imul rax, rdx                         shr  rax, 0x25
shr  rax, 0x20
shr  eax, 0x5
```

`imul rax, rdx` gives a 64-bit product. The `-O0` build keeps its high 32 bits with `shr rax, 0x20`, then shifts 5 more. The `-O2` build does both in one shift of `0x25`, which is 37.

To recover the divisor, add up the shifts and divide: 2^37 / `0x88888889` is 60.0000…, so the divisor is 60. In Python, `round(2**37 / 0x88888889)` prints 60. Always check the result: a wrong guess gives a number that is not close to a whole number.

**A remainder.** `seconds_left` is the same divide, followed by a multiply back and a subtract:

```
mov  eax, ecx
mov  edx, 0x88888889
imul rax, rdx
shr  rax, 0x25                     ; q = s / 60
imul edx, eax, 0x3c                ; q * 60
mov  eax, ecx
sub  eax, edx                      ; s - q*60 = s % 60
```

So a magic multiply followed by `imul` with a round number and a `sub` is a `%`. The `imul` constant is the divisor, which confirms your calculation.

**A signed division.** Signed division needs one more step, because C rounds toward zero and a shift rounds down:

```
; -O2
movsx rax, ecx                     ; widen x to 64 bits, keeping its sign
sar   ecx, 0x1f                    ; ECX = -1 if x < 0, else 0
imul  rax, rax, 0x66666667         ; magic for 10
sar   rax, 0x22                    ; 34 = 32 + 2
sub   eax, ecx                     ; adds 1 when x < 0: rounds toward zero
```

The `sar ..., 0x1f` and `sub` pair is the sign fix. `sar` instead of `shr`, and `movsx` instead of `mov`, tell you the value is signed. Here 2^34 / `0x66666667` is 9.99999…, so the divisor is 10.

[Chapter 3](03-numbers-bytes-and-text.md) explains signed and unsigned numbers.

<details><summary>Quiz: A `mul` by `0xCCCCCCCD`, then `shr edx, 3` on the high half. What is the code computing?</summary>

- [x] A division by 10
- [ ] A multiplication by 3
- [ ] An XOR

Compilers replace division by a constant with a multiply by a "magic number" and a shift. 0xCCCCCCCD is about 2^35 / 10, and the shift by 3 on the high 32 bits completes the 2^35: x / 10.

</details>

## Worked example: a loop rotated, then unrolled

```c
int count_char(const char *s, char c) {
    int n = 0;
    for (int i = 0; s[i]; i++)
        if (s[i] == c) n++;
    return n;
}
```

Reverser's pseudo-code for the `-O2` build:

```
n = 0
p = s
if (*p != 0) {
    do {
        n += (*p == c)
        p++
    } while (*p != 0)
}
return n
```

At `-O0` this is the standard shape: jump to the test at the bottom, with `i` and `n` in the frame. [Chapter 15](15-branches-loops-and-switches.md) covers `for` and `while` loops at `-O0`.

```
mov   eax, edx
mov   byte ptr [rbp+0x18], al      ; c, saved in its home slot
mov   dword ptr [rbp-0x4], 0x0     ; n = 0
mov   dword ptr [rbp-0x8], 0x0     ; i = 0
jmp   .Lcond
.Lbody:
mov   eax, dword ptr [rbp-0x8]
movsx rdx, eax
mov   rax, qword ptr [rbp+0x10]
add   rax, rdx
movzx eax, byte ptr [rax]          ; s[i]
cmp   byte ptr [rbp+0x18], al      ; == c ?
jne   .Lnext
add   dword ptr [rbp-0x4], 0x1     ; n++
.Lnext:
add   dword ptr [rbp-0x8], 0x1     ; i++
.Lcond:
mov   eax, dword ptr [rbp-0x8]
movsx rdx, eax
mov   rax, qword ptr [rbp+0x10]
add   rax, rdx
movzx eax, byte ptr [rax]          ; s[i]
test  al, al                       ; end of the string?
jne   .Lbody
mov   eax, dword ptr [rbp-0x4]     ; return n
```

At `-O2` the loop is **rotated**: one test before the loop decides whether to enter it, and the test at the bottom loops back. This is a `do`-`while` inside an `if`. The counter `i` became a pointer in RCX, and the `if` inside the loop became `sete` with no jump:

```
movzx eax, byte ptr [rcx]          ; s[0]
test  al, al
je    .Lempty                      ; the extra test before the loop
add   rcx, 0x1                     ; p = s + 1: the counter is now a pointer
xor   r8d, r8d                     ; n = 0, kept in R8D
.Lloop:
cmp   dl, al                       ; character == c ?
sete  al                           ; AL = 1 if equal, else 0
add   rcx, 0x1
movzx eax, al
add   r8d, eax                     ; n += (character == c)
movzx eax, byte ptr [rcx-0x1]      ; next character
test  al, al
jne   .Lloop                       ; the test is at the bottom
mov   eax, r8d
ret
.Lempty:
xor   r8d, r8d
mov   eax, r8d
ret
```

Note that `c` arrived in EDX, and the loop compares DL, its low byte. Chapter 15 covers `do`-`while` loops, and [Chapter 4](04-registers-flags-and-jumps.md) covers `cmp`, `test` and the conditional jumps.

**Unrolling.** A loop with a small, fixed count can disappear altogether. This one runs exactly four times:

```c
unsigned hash4(const unsigned char *p) {
    unsigned h = 5381;
    for (int i = 0; i < 4; i++)
        h = h * 33 + p[i];
    return h;
}
```

At `-O0` the test is `cmp dword ptr [rbp-0x8], 0x3` and `jle`, the usual `i <= 3` form. At `-O2`, GCC 13 keeps a loop but walks a pointer up to an end address:

```
lea   r8, [rcx+0x4]                ; end = p + 4
mov   eax, 0x1505                  ; h = 5381
.Lloop:
mov   edx, eax
add   rcx, 0x1
shl   edx, 0x5                     ; h << 5
add   eax, edx                     ; h + (h << 5) = h * 33
movzx edx, byte ptr [rcx-0x1]      ; p[i]
add   eax, edx
cmp   rcx, r8                      ; stop when the pointer reaches the end
jne   .Lloop
ret
```

At `-O3` the loop is **unrolled**: the body is repeated four times and the backward jump is gone. GCC even works out the first step at compile time, since 5381 × 33 is 177573 (`0x2b5a5`):

```
movzx eax, byte ptr [rcx]
add   eax, 0x2b5a5                 ; 5381*33 + p[0]
mov   edx, eax
shl   edx, 0x5
add   edx, eax                     ; h * 33
movzx eax, byte ptr [rcx+0x1]
add   eax, edx                     ; + p[1]
...                                ; the same three lines for p[2] and p[3]
```

A run of near-identical blocks with offsets `+0x1`, `+0x2`, `+0x3` is an unrolled loop. An unfamiliar start value may be a known constant already put through the first step.

## Exercise 11.1: Where did make\_serial go? (25 min)

1. Open `ex2o2.exe` in the CodeBrowser and find `main` from "Invalid serial."
2. Open `ex2.exe` from Chapter 7 in the same CodeBrowser with File → Open. Each program gets its own tab above the Listing. In Chapter 7, `main` called `make_serial`. Look for that call in `ex2o2` now. Is there one?
3. Find the loop inside `main` that walks the name. Open the Function Graph and point out the loop.
4. Find the three constants you know from Chapter 7: `0x1337`, 31 and `0xC0FFEE`. One of them may not appear as a number. Work out how the multiply by 31 is done instead.
5. Run your Chapter 7 keygen for a new name and check the serial against `ex2o2.exe`. The code changed; the algorithm did not.

**Write down:** what replaced the call to `make_serial`, and the instructions that do `h * 31`.

**Why this step matters.** Small helpers get inlined, so real algorithms hide inside large functions. Recognizing one by its constants and its loop is how you find hashes, checksums and decoders.

**What to look at.** In the Function Graph, a loop is a block with an arrow back to itself or to a block above it. The constants that survive are your anchors; the arithmetic between them is the loop body. The [multiply and divide worked example](#worked-example-multiply-and-divide-by-a-constant) shows how a multiply by a small constant can turn into shifts and adds.

**Common mistakes.** A search for `0x1f` that finds nothing doesn't mean the multiply is gone. It means it is no longer a multiply instruction. If the keygen disagrees with `ex2o2.exe`, check that you typed the serial in hex, as in Chapter 7.

The decompiler follows the tab you clicked last, so check the tab name above the Listing before you compare.

## Version Tracking

Version Tracking compares two programs and pairs up functions and data that correspond. It carries your renames and comments from one build to another, such as from an old version of a program to a new one.

It pairs things with **correlators**, each of which looks for one kind of evidence. Exact Function Bytes Match pairs functions whose bytes are identical. Exact Data Match pairs identical data, and Data Reference Match pairs functions that use data you have already matched.

### Exercise 11.2: Match ex2 and ex2o2 with Version Tracking (20 min)

1. In the Ghidra project window, open the Version Tracking tool with Tools → Run Tool → Version Tracking.
2. Start a session with File → New Session. Choose `ex2.exe` (Chapter 7) as the source and `ex2o2.exe` as the destination.
3. Add correlators to the session and run **Exact Function Bytes Match** first. Count the matches. Most are MinGW runtime functions, which are the same in both builds because they come precompiled.
4. Look for `main` in the matches. It isn't there, because its bytes changed.
5. Run **Exact Data Match**. It pairs identical data, such as the "Invalid serial." strings. Select those matches and accept them.
6. Run **Data Reference Match**. It pairs functions that use the same accepted data. `main` should now be matched.
7. Open the `main` match and look at its markup items. Apply the function name, so the name you gave `main` in `ex2.exe` appears in `ex2o2.exe`.
8. Look for a match for `make_serial`. There is none. Explain why in your notes.

**Write down:** how many exact byte matches you got, which correlator matched `main`, and why `make_serial` has no partner.

**Why this step matters.** You will often get version 2 of a program you already reversed. Version Tracking moves your work across, so you only study what changed.

**How the correlators build on each other.** Exact byte matches are certain but rare once code is optimized. Data matches are safe because strings don't change with `-O2`. Reference matches then use the accepted data to pair the code around it, so the order of steps 3, 5 and 6 matters.

**Common mistakes.** If you swap source and destination, names flow the wrong way, from the build you haven't renamed. Start a new session with the right order. If Data Reference Match finds nothing, go back to step 5 and check that the data matches were accepted, not just selected.

[Chapter 12](12-library-code-and-stripped-builds.md) has a stretch goal that uses Version Tracking to name the runtime functions in `ex2o2`.

## Inlining and tail calls

**Inlining**, again: a small function's body is copied into the caller. When the helper is short enough, it can shrink to a single instruction. The [inlined helper worked example](#worked-example-an-inlined-helper) showed a helper with two checks turning into two conditional moves inside its caller.

**A tail call** is a call that is the last thing a function does, as in `return other(x);`. At `-O2` the compiler replaces `call other` followed by `ret` with `jmp other`. The current function's frame is gone before the jump, so `other` returns straight to the original caller.

This saves stack space and time, but the middle function leaves no return address behind. A debugger's call stack skips it. [Call and ret](10-the-stack-and-calling-convention.md#call-and-ret) in Chapter 10 explains why: only `call` pushes a return address.

A call can only become a tail call when nothing is left to do after it. For example, the callee must not use the caller's local variables, because that frame no longer exists.

**Why this matters in real RE.** Wrappers that only forward to another function are everywhere, and at `-O2` most of them end in `jmp`. Trust the call stack blindly and you will miss steps in the chain.

**Telling a tail call from an ordinary jump.** Every function has jumps inside it, for `if` and loops. A tail call is a `jmp` to the start of another function, usually as the last instruction of a block. In Ghidra its target is a function name, not a `LAB_` label, and the decompiler shows it as a call whose result is returned.

### Worked example: a tail call

```c
int validate(int v);           /* a separate function */

int check_input(int v) {
    if (v < 0) return 0;
    return validate(v * 2);
}
```

Reverser's pseudo-code, the same for both builds:

```
if (v < 0) return 0
return validate(v * 2)
```

At `-O0`, `check_input` calls `validate` and then returns through its own epilogue:

```
check_input:
push rbp
mov  rbp, rsp
sub  rsp, 0x20                     ; shadow space for the call
mov  dword ptr [rbp+0x10], ecx     ; v
cmp  dword ptr [rbp+0x10], 0x0
jns  .Lcall                        ; v >= 0: go and call validate
mov  eax, 0x0                      ; return 0
jmp  .Lend
.Lcall:
mov  eax, dword ptr [rbp+0x10]
add  eax, eax                      ; v * 2
mov  ecx, eax
call validate                      ; pushes a return address into check_input
.Lend:
leave
ret
```

At `-O2`, there is no frame to undo, so the call and the return become one `jmp`:

```
check_input:
test ecx, ecx
js   .Lneg                         ; v < 0
add  ecx, ecx                      ; v * 2, built in the argument register
jmp  validate                      ; tail call: no return address pushed
.Lneg:
xor  eax, eax                      ; return 0
ret
```

When `validate` runs its `ret`, it pops the return address that `check_input`'s caller pushed. So it returns straight to that caller, with its result already in EAX. In x64dbg's Call Stack tab, `check_input` never appears while `validate` runs.

Two details are worth noting. The `-O0` test `jns` and the `-O2` test `js` jump in opposite directions, because the blocks were swapped. And at `-O2` the argument is computed directly in ECX, since `validate` takes it from there.

**Stepping through a tail call in x64dbg.** F7 and F8 both follow a `jmp`; F8 only differs on a `call`. Ctrl+F9 in the callee runs to its `ret`, and the next step lands in the caller of the function that jumped. That skip is expected, not a mistake.

<details><summary>Quiz: A function ends with `jmp other_function` instead of `call` then `ret`. What is it?</summary>

- [ ] A loop
- [x] A tail call
- [ ] A switch

When a function's last act is to call another, the optimizer jumps there instead: the other function's `ret` returns straight to the original caller. No return address is pushed, so the call stack skips a level.

</details>

## Exercise 11.3: ex4 at -O2 in Ghidra (20 min)

1. Open `ex4o2.exe` and find `main` from "Door open." Follow the calls down, as in Exercise 10.1, and give the functions the same names.
2. Which of the five functions still exist? Find the `rol` instruction in `zone_key` and explain where `rotl` went.
3. Find the last instruction of `check_access` and of `check_zone`. What replaced `call` and `ret`?
4. In `zone_key`, find where arguments 5 and 6 are read now that there is no `push rbp`. Check the offsets against [Chapter 10](10-the-stack-and-calling-convention.md#the-windows-x64-calling-convention).
5. Find the multiply by `0x55e63b89` and the shift after it. Which part of the source line does it implement? Check whether `ex4.exe` has the same trick.

**Write down:** which functions were inlined, which calls became `jmp`, and the offsets of arguments 5 and 6 in each build.

**Why this step matters.** Spotting known jobs in a reshaped build is the core skill of this chapter. With real software, you won't have the `-O0` build to help.

**What to look at.** For step 2, a rotate by a variable amount takes its count in CL, the low byte of RCX. For step 5, use the method from the [multiply and divide worked example](#worked-example-multiply-and-divide-by-a-constant) to recover the divisor, then see what the code does with the quotient.

**Common mistakes.** The functions may sit in a different order than in the `-O0` build, so match them by what they do, not by address. If a `jmp` target shows as a `LAB_` label instead of a function, Ghidra did not create a function there. Check whether the target is the start of a function you already know.

## Why compiler output varies

**Understand.** This chapter shows one compiler at two levels. Many more things change the machine code built from the same source:

| What changes | Example of its effect |
| --- | --- |
| Compiler and version | GCC, Clang and MSVC pick different instructions; GCC 13 and GCC 14 may differ too |
| Target architecture | x64, 32-bit x86 and ARM have different registers, so every listing differs |
| Optimization level | `-O0`, `-O1`, `-O2`, `-O3` and `-Os` each turn on different changes |
| Build configuration | Debug or release, stripped or not, extra flags such as `-march` or `-fno-inline` |
| Calling convention | Windows x64 passes the first argument in RCX; Linux x64 uses RDI |
| Source changes | One added line can change which helpers are inlined or which registers are used |

So no listing is "the" assembly for a piece of C. The listings in this course are representative, not guaranteed. What stays the same is the behaviour: the same input gives the same output.

This is why reverse engineering is not translating assembly back into C line by line. The original lines may be merged, reordered or gone. You recover what the code does: its inputs, its checks, its calculations and its outputs. Your pseudo-code can be correct even if it looks nothing like the original source.

**Observe.** One small function at three levels, from MinGW GCC 13:

```c
int area(int w) {
    int h = 3;
    return w * h;
}
```

```
-O0                                   -O1 and -O2
push rbp                              lea eax, [rcx+rcx*2]
mov  rbp, rsp                         ret
sub  rsp, 0x10
mov  dword ptr [rbp+0x10], ecx        ; w saved in its home slot
mov  dword ptr [rbp-0x4], 0x3         ; h = 3, a local in the frame
mov  eax, dword ptr [rbp+0x10]        ; EAX = w
imul eax, dword ptr [rbp-0x4]         ; EAX = w * h
add  rsp, 0x10
pop  rbp
ret
```

Step by step, for `w` = 7: at `-O0`, the frame slot `[rbp-0x4]` holds 3, EAX becomes 7, then `imul` makes EAX 21. At `-O1`, RCX holds 7 and `lea` computes 7 + 7 × 2 = 21 in one step. The local `h` is gone: the compiler knew it was always 3. The multiply became a `lea`. Both return 21 in EAX.

Here `-O1` and `-O2` give the same two lines. For a larger function they often differ.

## Exercise 11.4: Compare optimization levels (30 min)

**Practice.** [levels.c](../../lab/ch11/levels.c) is a new, short program. `make ch11` builds it three times: `lv0.exe` at `-O0`, `lv1.exe` at `-O1` and `lv2.exe` at `-O2`. The Makefile sets `CFLAGS_lv0 = -O0`, `CFLAGS_lv1 = -O1` and `CFLAGS_lv2 = -O2`. They go after the default `-O0`, and GCC uses the last `-O` it sees.

Read the source first. It has a helper function, `square`, called from a loop in `sum_squares`. It has a calculation with constants, `hours * 60 * 60`, a local `copy` that only repeats `n`, and the expression `copy * 10 / 2`.

1. **Predict first.** Before you look at any listing, write down for each build: does `square` still exist as a function? Does the program compute `hours * 60 * 60` when it runs, or does the number 86400 appear? Where does `copy` live? How is `copy * 10 / 2` done?
2. Run all three with the same input, such as `10`. In the Devkit shell: `echo 10 | bin/ch11/lv0.exe`, then the same for `lv1` and `lv2`. Compare the output and the exit codes.
3. Dump each build's code into a text file: `objdump -d -M intel bin/ch11/lv0.exe > lv0.txt`, and the same for `lv1` and `lv2`. The programs are stripped, so objdump shows no names. Find `main` in Ghidra first (step 4), from the "Out of range." string, and search the text file for its address.
4. Import `lv0`, `lv1` and `lv2` into Ghidra. Compare `main` in the Listing and in the decompiler for each.
5. Check your predictions and answer these questions in your notes:
   - Which instructions changed? Pick one source line and list its instructions in each build.
   - Did any variables disappear? Look for frame slots such as `[rbp-0x8]` at `-O0`, and for the same values at `-O1` and `-O2`.
   - Was a function inlined? Count the `call` instructions in `main` and the functions Ghidra lists.
   - Was a calculation simplified? Look for `0x15180` (86400), and for how the program multiplies by 5.
   - Does the decompiler still show the same structure: the range check, the loop and the three `printf` calls?
   - What behaviour stayed the same?

**Write down:** a table with one row per question and one column per build, and one sentence on what stayed the same.

**Why this step matters.** You will rarely know which compiler, version or flags built a program. Seeing one source change shape three times teaches you to look for behaviour, not for a particular listing.

**What to look at.** At `-O0`, every local gets a frame slot and each helper is a separate function you reach by `call`. At `-O1` and `-O2`, look for constants that the compiler worked out, loops that run in registers, and a range check written as one compare. The [worked examples](#worked-example-an-inlined-helper) above show the shapes. Your own GCC version decides the exact lines, so describe what you see.

**Common mistakes.** Expecting `-O0` to do no simplifying at all. GCC folds some constant arithmetic even at `-O0`, so check before you assume. Comparing the wrong functions: the MinGW runtime adds many functions that are the same in all three builds. Start from `main` in each.

**Apply.** The [optimization ladder](#1-the-optimization-ladder-for-ex2-) and [Which functions survive in ex4?](#2-which-functions-survive-in-ex4-) challenges under Beyond this chapter ask the same questions about a program you have already solved, without the step-by-step help.

## Quick reference

Add this row to your cheat sheet.

| Task | Ghidra | x64dbg |
| --- | --- | --- |
| Compare two builds | Tools → Run Tool → Version Tracking | n/a |

**Remember for `-O2`:** `lea` and shifts are often multiplies; a large constant then a shift is a division; a `push` of RBX or RSI means a value outlives a call; a missing function was probably inlined; a `jmp` at the end of a function is often a tail call.

## In the Note Atlas

On the **Tools** page, **Magic-number division** takes the constant before a `mul` or `imul` and the shift after it, gives the divisor, and checks it against real division on sample values. When the check fails, the explanation tells you what fix-up to look for. Record what an optimized function really does in its Purpose, and keep the old guess with **Revise**.

## Labs

Two labs put this chapter to work on new programs. Build them with `make ch11`. Both are built with `-O2`, so you have no `-O0` build to compare with.

### Lab 11A: The festival wristband rule (40 min)

**Program:** `bin/ch11/wristband.exe`, from [labA\_wristband.c](../../lab/ch11/labA_wristband.c), built with `-O2`. Don't open the source until you have solved it.

A summer festival scans 8-digit wristband IDs at its gates. The machine that prints new wristbands broke, and the organisers need to know which numbers the gate scanner accepts. Only the release build of the scanner is left.

**Goal:** recover the scanner's rule as pseudo-code, with every constant explained. Then make up a valid ID that nobody gave you.

**Hand in:** the rule; each magic number with its shift and divisor; which helper was inlined and which call became a tail call; and two valid IDs.

Keep your notes in the Note Atlas (`Atlas.cmd`), with guided analysis on if you want a checklist.

<details><summary>Hint 1</summary>

Anchor on "Wristband not valid." in `main` and find the one call that decides. The function it calls ends in a `jmp` to another function. Read both.

</details>

<details><summary>Hint 2</summary>

The first test subtracts a constant and compares the result with another. Convert both to decimal: which range of IDs gets past it?

</details>

<details><summary>Hint 3</summary>

A loop with `0xCCCCCCCD` and a multiply back by 10 takes a number apart one digit at a time. What does the loop add up, and what does it pass on?

</details>

<details><summary>Hint 4</summary>

For each magic number, add up the shifts and divide 2 to that power by the magic, as in the worked example. One division uses a longer pattern, with a `sub`, a shift by 1, an `add` and another shift. For that one, read the multiply back right after it (`lea` and `sub`): it names the divisor.

</details>

<details><summary>Hint 5</summary>

Write the rule as a small Python function and loop over a range of IDs to find some that pass. Test one, and test its neighbour, which your rule should reject.

</details>

**Done when:** an ID you made up makes `wristband.exe` print "Wristband valid." and exit with 0, and an ID your rule rejects prints "Wristband not valid.".

### Lab 11B: Hatch the dragon egg (60 min)

**Program:** `bin/ch11/dragonegg.exe`, from [labB\_dragonegg.c](../../lab/ch11/labB_dragonegg.c), built with `-O2`. Don't open the source until you have solved it.

In a fantasy game, every dragon egg has a name, and the incubator only warms an egg when you type its code. Players trade codes, and you want one for any egg. The game ships as a release build, so the code comes from a chain of small functions that no longer look like calls.

**Goal:** write a keygen, in Python or C, that prints the incubator code for any valid egg name. Work it out from the `-O2` code, as in Chapter 7's keygen.

Keep your notes in the Note Atlas (`Atlas.cmd`), with a Hypotheses row for each part of the formula you test.

**Done when:** your keygen's codes for `emberwing` and for a name of your own make `dragonegg.exe` print "A baby dragon named ... hatches!" and exit with 0.

<details><summary>Hint 1</summary>

Two of the functions end in a `jmp` to the next one. Follow the chain to the final compare, and track which value travels in ECX, EDX and R8D across each jump.

</details>

<details><summary>Hint 2</summary>

Before you trust your keygen, check it for one name in x64dbg: break on the final compare and read both values, as in Chapter 8's serial fishing.

</details>

## Check yourself

1. What does `lea eax, [rcx+rcx*4]` compute?
2. You see `mov edx, 0xAAAAAAAB`, `imul rax, rdx` and `shr rax, 0x21` on an unsigned value. What is the divisor?
3. Which instructions tell you that a division by a constant is signed?
4. An `-O2` function starts with `push rbx`, and copies RCX into RBX just before a `call`. What does that tell you?
5. A helper you renamed in the `-O0` build has no match in the `-O2` build. Where do you look for it?
6. A loop has one test before it and another at its bottom that jumps back. What C shape does that make?
7. A function ends with `jmp` to another function instead of `call` and `ret`. What is that called, and what does it mean for the call stack in x64dbg?
8. Why can `return f(x) + 1;` never become a tail call?
9. In Version Tracking, why do you accept the data matches before you run Data Reference Match?
10. Name four things besides the optimization level that change the machine code built from the same source.
11. A classmate's listing of the same function differs from yours. Is one of you wrong?
12. At `-O0`, `int h = 3; return w * h;` keeps `h` in a frame slot. Where is `h` at `-O2`?
13. Why is reverse engineering not translating assembly back into C line by line?

<details><summary>Answers</summary>

1. `rcx + rcx*4`, which is ECX × 5, in 32 bits. No memory is read.
2. The total shift is 32 + 1 = 33, from the `0x21`. 2^33 / `0xAAAAAAAB` is 2.99999…, so the divisor is 3.
3. `movsx` to widen the value, `sar` instead of `shr`, and a `sar ..., 0x1f` with a `sub` that rounds toward zero.
4. RBX is non-volatile, so the value survives the call. The function still needs its first argument after the call.
5. Inside its callers. Look for its constants or its shape there, because it was probably inlined.
6. A `do`-`while` inside an `if`: the loop was rotated. The source may well have been a `for` or `while` loop.
7. A tail call. The middle function leaves no return address behind, so it is missing from the call stack.
8. The add happens after `f` returns, so the function still has work to do. A `jmp` would return straight to the caller and skip it.
9. Reference correlators only use matches you have accepted. Without accepted data, Data Reference Match has nothing to build on.
10. Any four of: the compiler and its version, the target architecture, the build configuration (debug or release, flags, stripping), the calling convention, and changes to the source.
11. Not necessarily. A different compiler, version or flags gives different code. Check that both do the same thing for the same input.
12. Nowhere. The compiler knows it is always 3 and folds it into the multiply, for example `lea eax, [rcx+rcx*2]`.
13. Lines can be merged, reordered, inlined or removed, so there is no one-to-one match. You recover what the code does, not the exact source.

</details>

## Beyond this chapter

These challenges are extra credit. They use this chapter's programs, or your own copies of their sources built with different options. Hints and expected results are in [lab/solutions/ch11/extra-credit.md](../../lab/solutions/ch11/extra-credit.md); it contains spoilers, so try each one first.

**Building your own copies.** Work in the Devkit shell, which starts in the `lab` folder. Build a copy with a different optimization level like this:

```bash
gcc -s -Wall -O1 ch10/ex4_chain.c -o bin/ch11/ex4o1.exe
```

To change a source, copy it into a folder of your own first, such as `lab/mine`, and never edit the course sources. To see GCC's own assembly without Ghidra, add `-S -masm=intel` and name the output `.s` instead of `.exe`.

| # | Challenge | Difficulty |
| --- | --- | --- |
| 1 | The optimization ladder for `ex2` | ★ |
| 2 | Which functions survive in `ex4`? | ★★ |
| 3 | Recover a division from its magic number | ★★ |
| 4 | Break the tail call | ★★★ |
| 5 | `ex4`'s code from the `-O2` Listing alone | ★★★ |
| 6 | `ex1` at `-O2`, side by side | ★ |
| 7 | `ex3` at `-O2` | ★ |
| 8 | The shorter call stack | ★★ |

### 1. The optimization ladder for ex2 (★)

**Goal:** see how each optimization level changes the same function. Build `ch07/ex2_serial.c` at `-O1`, `-O3` and `-Os` as `ex2o1.exe`, `ex2o3.exe` and `ex2os.exe`.

**What to check:** for each build, whether `make_serial` exists as its own function, and which instructions do `h * 31`. Count the instructions in `main` and compare the four builds, including `ex2o2.exe`. Confirm that your Chapter 7 keygen still works for every build.

### 2. Which functions survive in ex4? (★★)

**Goal:** learn which optimizations each level turns on. Build `ch10/ex4_chain.c` at `-O1`, `-O3` and `-Os`, and find the five functions from Exercise 10.1 in each.

**What to check:** make a table with one row per build, from `-O0` to `-O3` and `-Os`. Record which functions exist, which ones end in `jmp`, and how the final remainder is computed. Find the level that keeps every call as `call` and `ret`, and the one that uses no magic number; explain the second choice.

### 3. Recover a division from its magic number (★★)

**Goal:** recover a divisor from the Listing alone, then prove it. Ask a classmate to write a small function that divides by a secret constant, and to build it at `-O2`. Or write three yourself, put them aside for a day, and work from the `.exe`.

**What to check:** for each function, write down the magic number, the total shift and the divisor you calculate. Say whether the division is signed or unsigned, and which instructions told you. Check your answer by running the program on a few inputs, including a negative one for signed code.

### 4. Break the tail call (★★★)

**Goal:** find out exactly what stops GCC from making a tail call. Copy `ex4_chain.c` and make one change at a time to `check_access`, rebuilding at `-O2` after each:

- return `check_zone(code, 7) + 1` instead of `check_zone(code, 7)`;
- return the result of `check_zone` negated with `!`;
- pass the address of a local variable to a new helper and return its result;
- call `zone_key` directly, with all six arguments, and return its result;
- change `check_access` to return `long long` while `check_zone` still returns `int`.

**What to check:** before each build, predict whether the last instruction will be `jmp` or `ret`, and write down why. Then check the Listing. For each case that stays a `call`, explain what prevents the `jmp`.

### 5. ex4's code from the -O2 Listing alone (★★★)

**Goal:** reverse a function from optimized assembly without the decompiler or the `-O0` build. Close the Decompiler window and open only `ex4o2.exe`.

**What to check:** write `zone_key` as pseudo-code from the Listing alone, turning every multiply and shift back into C operators. Turn it into a Python function and check that it prints the code `ex4o2.exe` accepts. Compare it with your Exercise 10.2 notes only at the end.

### 6. ex1 at -O2, side by side (★)

**Goal:** compare the `-O0` and `-O2` builds of the smallest program from Chapter 7.

1. Open `ex1o2.exe` in the CodeBrowser. Open `ex1.exe` from Chapter 7 in the same CodeBrowser with File → Open. Each program gets its own tab above the Listing.
2. Find `main` in `ex1o2` from the "Access granted!" string, as in Chapter 7, and rename it.
3. Compare the two `main` functions in the Listing. How does the `-O2` one set up its frame: does it start with `push rbp`, and does it realign the stack with `and rsp, -16`? Is `strcmp` still called? At `-O2`, GCC may replace it with its own compares against large constants loaded with `movabs`. If you see those, read the constants as text: they are little-endian ([Chapter 3](03-numbers-bytes-and-text.md)).
4. Compare the decompiler output. If `strcmp` is still called, it looks almost the same even though the instructions differ. If GCC inlined the compare, the decompiler shows the comparison as numbers instead of a string; note which you got.

**Write down:** the number of instructions in each `main`, and one difference you can see in the Listing but not in the decompiler.

**What to look at.** Read the first five or six instructions of each `main`. At `-O0`, the arguments for each call are built in RAX and copied, as in Chapter 10's [worked example of ex3's main](10-the-stack-and-calling-convention.md#worked-example-ex3s-main). At `-O2`, look for addresses that are loaded straight into RCX or RDX, or kept in a non-volatile register.

**Common mistakes.** The decompiler follows the tab you clicked last, so you may be reading the wrong program's `main`. Check the tab name above the Listing before you compare. To count instructions, count the instruction lines in the Listing from the first one to the last `ret`.

### 7. ex3 at -O2 (★)

**Goal:** find an inlined decoder. [Chapter 13](13-floating-point.md) introduces the XMM registers that step 4 mentions.

1. Open `ex3o2.exe` and find `main` from "Bad license key."
2. Find the `IsDebuggerPresent` call and the branch to "Debugger detected. Bye."
3. Find the XOR with `0x42`. In Chapter 9 it was in its own `decode` function. Where is it now?
4. If the loop uses XMM registers and `pxor`, the compiler is working on 16 bytes at a time. Find where it handles the bytes that are left over.

**Write down:** whether `decode` still exists, and where the decoded key is written.

**Why this step matters.** Decoders for hidden strings are small, so the optimizer often inlines them. Finding the decode loop and the buffer it writes is the skill you need for string obfuscation in a later chapter.

**What to look at.** The `IsDebuggerPresent` call is still made through the IAT, as in Chapter 9, because a DLL function can't be inlined. [Chapter 6](06-a-program-in-memory.md) explains imports and the IAT. For the XOR, look for `0x42` in `main`'s Listing and read the instructions around it.

**Common mistakes.** A loop that handles 16 bytes at a time is usually followed by a plain loop or a few single-byte steps for the rest. Both parts are the same source loop; don't treat them as two algorithms. If you see no XMM registers at all, your compiler chose a plain loop, and step 4 doesn't apply.

### 8. The shorter call stack (★★)

**Goal:** see in x64dbg which callers a tail call removes. Do Exercise 11.3 first.

1. Open `ex4o2.exe` in x64dbg, line up the addresses, and break on the first instruction of `check_door`.
2. Run it and type any number. Open the Call Stack tab. Compare it with Exercise 10.3. Which callers are missing?
3. Restart it (Ctrl+F2). Break on the call to `check_access` in `main`, and step with F7 until you reach `check_door`. Watch RSP at each `jmp`.
4. Read EDX at `check_door`. It should be the same code as in `ex4.exe`.

**Stretch goal:** run Version Tracking with `ex4.exe` as the source and `ex4o2.exe` as the destination. Which correlators match the functions that survived?

**What to look at.** Write down RSP at each `call` and each `jmp` as you step, in a small table. Compare it with RSP at the same point in `ex4.exe`. The difference is the frames the `-O2` build never built.

**Common mistakes.** Stepping with F8 at the `call` to `check_access` runs the whole chain at once and you miss it. Use F7 there. If you overshoot, restart with Ctrl+F2 and run to your breakpoint again.

## Answer key

Try each exercise for at least 15 minutes before you look here. Addresses and exact instructions depend on your compiler version, so they're left out.

| Exercise | Hint | Answer |
| --- | --- | --- |
| 11.1 | Search `main` for `shl` and `sub`, or `imul` | `make_serial` was inlined into `main`; `h * 31` is done as `(h << 5) - h` or with `imul`; the keygen still works |
| 11.2 | Reference correlators only use matches you have accepted | Exact bytes match the runtime functions; Data Reference Match pairs `main` through its strings; `make_serial` has no partner because it no longer exists in `ex2o2` |
| 11.3 | Look at the last instruction of each small function | `rotl` was inlined as `rol`; `check_access` and `check_zone` end in `jmp`; arguments 5 and 6 are at `[rbp+0x30]` and `[rbp+0x38]` in `ex4`, and `[rsp+0x28]` and `[rsp+0x30]` in `ex4o2`; the multiply implements `% 100000000` in both builds |
| 11.4 | Count the `call` instructions in each `main`, and search for `0x15180` | Representative for MinGW GCC 13; your version may differ. `lv0` keeps `square` and `sum_squares` as functions, gives every local a frame slot, and computes `hours * 60 * 60` at runtime (GCC already turns it into `imul ..., 0xe10`, which is 3600, and `copy * 10 / 2` into a shift and an add, even at `-O0`). In `lv1` and `lv2` both helpers are inlined into `main`, `copy`, `hours` and `seconds` have no storage, 86400 (`0x15180`) is a constant, `* 5` is an `imul` or `lea`, the loop runs in registers with its test at the bottom, and the range check is one `cmp` against 99 after subtracting 1. `lv1` and `lv2` differ only in small choices. The decompiler shows the same range check, loop and three `printf` calls for all three. The output and exit code are the same for every input |
| Lab 11A | Recover each divisor, then read what is compared with what | Valid when 20000000 ≤ ID ≤ 69999999 and `(ID / 1000) % 13 == (digit sum % 7) + 2`, for example **42424242**. Magic numbers: `0xCCCCCCCD` (÷10, the inlined digit sum), `0x10624DD3` (÷1000), `0x4EC4EC4F` (÷13), `0x24924925` with a fix-up (÷7). The function with the range check and the inlined digit sum ends in a tail call to the one that compares. [walkthrough](../../lab/solutions/ch11/labs.md#lab-11a-the-festival-wristband-rule) |
| Lab 11B | `rune` is inlined into the loop; two functions end in `jmp` | `w = 0x1F`; per letter `w = w*29 + (c*7) % 26`; `w = w / 3`; code = `(w ^ (len * 0x9E37)) % 1000000` (32-bit). `emberwing` gives **102930**. Keygen: [dragonegg\_keygen.py](../../lab/solutions/ch11/dragonegg_keygen.py). [walkthrough](../../lab/solutions/ch11/labs.md#lab-11b-hatch-the-dragon-egg) |

## Key takeaways

A study guide for this chapter. Read it before you move on, and come back to it when a later chapter builds on this one.

### What's important

- **Release builds are optimized.** Almost every program outside this course is built with optimization, so `-O0` code is the exception. The optimizer keeps what the program does and changes how it does it.
- **Inlining.** A small function's body is copied into its caller and the call disappears. A helper you expect may not exist, so look for its constants or its shape inside the callers.
- **Registers instead of the stack.** At `-O2` values stay in registers and RBP is often a normal register. A `push` of a non-volatile register such as RBX or RSI marks a value that must outlive a call.
- **Register size is the type clue.** With no memory operand, the register name is your only clue to size. ECX means a 32-bit value such as an `int`; RCX means a 64-bit value such as a pointer.
- **Arithmetic tricks.** `lea` and shifts often do multiplies. A large "magic" constant followed by a shift is a division by a constant, and a multiply back and a `sub` after it make a `%`.
- **Reshaped loops.** A rotated loop has one test before it and one at the bottom, a `do`-`while` inside an `if`. Counters can become pointers, and a run of near-identical blocks is an unrolled loop.
- **Tail calls.** `return g(x);` can become `jmp g`. The middle function leaves no return address, so x64dbg's call stack skips it.
- **Output varies, behaviour doesn't.** Compiler, version, target, optimization level, build configuration, calling convention and source changes all change the code. No listing is "the" answer, so recover what the code does, not the original lines.
- **Anchors first.** Start from string references, calls to known library functions and distinctive constants. Then work outward one register at a time, asking where each value came from.

### What's useful

- **Build the programs.** From the Devkit shell, `make ch11` rebuilds the earlier programs with `-O2` as `ex1o2.exe` to `ex4o2.exe`. Check the file name before you import, so you don't import the `-O0` build twice.
- **Recover a divisor.** Add up the shifts and divide 2 to that power by the magic number, for example `round(2**37 / 0x88888889)` in Python. A wrong guess is not close to a whole number.
- **Confirm a divisor from the multiply back.** When a division uses a longer pattern you don't recognise, the `imul`, `lea` or `sub` that multiplies the quotient back names the divisor.
- **Signed or unsigned.** `movsx`, `sar` instead of `shr`, and a `sar ..., 0x1f` with a `sub` mark a signed division.
- **Spot a tail call.** A tail call is a `jmp` to the start of another function, usually at the end of a block. In Ghidra its target is a function name, not a `LAB_` label.
- **Version Tracking.** Tools → Run Tool → Version Tracking pairs functions between two builds and carries your names across. Run Exact Function Bytes Match, then Exact Data Match, accept the data matches, then run Data Reference Match.
- **Compare builds.** `make ch11` builds `levels.c` as `lv0`, `lv1` and `lv2`. Dump each with `objdump -d -M intel` and compare `main`: count the calls, look for frame slots and for constants the compiler worked out.
- **Two programs in one CodeBrowser.** File → Open puts each program in its own tab above the Listing. The decompiler follows the tab you clicked last, so check the tab name.
- **Step through a tail call.** F7 and F8 both follow a `jmp`. Use F7 at a `call` you want to follow, because F8 runs the whole chain at once.

### The context

This chapter rebuilds the programs of [Chapter 7](07-first-steps-in-ghidra.md), [Chapter 9](09-capstone-solve-and-patch-ex3.md) and [Chapter 10](10-the-stack-and-calling-convention.md) with `-O2`, and leans on Chapter 10's frames, volatile registers and `call`/`ret`. Reading optimized code is what real reverse engineering asks of you, because installers, games, drivers and Windows itself are release builds. [Chapter 12](12-library-code-and-stripped-builds.md) uses Version Tracking to name runtime functions, [Chapter 13](13-floating-point.md) introduces the XMM registers, and [Chapter 15](15-branches-loops-and-switches.md) covers loops at `-O0` in depth.

**If you remember one thing:** the code changed, the algorithm did not, so anchor on what survives and rebuild the rest from there.

Next: [Chapter 12: Library code and stripped builds](12-library-code-and-stripped-builds.md)
