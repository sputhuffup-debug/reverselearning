# Chapter 5: Reading assembly

This chapter teaches you to read x86-64 instructions as Ghidra's Listing, x64dbg's disassembly and `objdump` show them. You will learn the syntax, compare small C functions with the assembly a compiler makes from them, and learn how memory operands are built and the core instructions. You will trace a function call step by step, learn the patterns that `-O0` code repeats, and then turn a short sequence back into C, first in a worked example and then in `sample`'s `main`.

The decompiler does most of this for you, but not always correctly, and x64dbg shows only assembly. From [Chapter 7](07-first-steps-in-ghidra.md) on you will look past the decompiler often, and in [Chapter 15](15-branches-loops-and-switches.md) you read code without it at all.

**Time:** about 2.25 hours (35 minutes reading, 100 minutes hands-on), plus about 1.25 hours of labs. **Before this chapter:** [Chapter 4](04-registers-flags-and-jumps.md). **Programs:** `bin/ch02/sample.exe` from Chapter 2, small programs you write in `~/scratch`, and the two lab programs in `lab/ch05`, built with `make ch05`.

## Why am I learning this?

The decompiler makes guesses, and x64dbg shows only assembly. When the pseudocode looks wrong, or you are stepping through a program, the instructions are the ground truth. Reading them lets you check the decompiler, see exactly where a value comes from, and plan a patch to a single jump.

Assembly also shows how a function call works: where the arguments go, how the CPU finds its way back, and where the result lands. Your work in x64dbg in Chapter 8, and the stack in Chapter 10, both build on that.

**New terms:** [disassembly](../glossary.md#disassembly), [mnemonic](../glossary.md#mnemonic), [operand](../glossary.md#operand), [Intel syntax](../glossary.md#intel-syntax), [memory operand](../glossary.md#memory-operand), [LEA](../glossary.md#lea), [RIP-relative addressing](../glossary.md#rip-relative-addressing), [return address](../glossary.md#return-address), [shadow space](../glossary.md#shadow-space), [prologue](../glossary.md#prologue)

## Warm-up

Two questions on earlier chapters that this one builds on. Answer them from memory before you look anything up: the effort of recalling is what makes it stick, and a miss shows you what to look back at first. [How to study with this course](../how-to-study.md) explains why.

<details><summary>Quiz: EAX is 0. Which flag does `test eax, eax` set?</summary>

- [x] ZF
- [ ] CF
- [ ] SF
- [ ] OF

`test` ANDs the value with itself and sets the flags from the result. A zero result sets ZF, the zero flag; the top bit is 0, so SF is clear. Look back: [Chapter 4](04-registers-flags-and-jumps.md).

</details>

<details><summary>Quiz: Which jump compares unsigned values?</summary>

- [ ] `jl`
- [x] `jb`
- [ ] `jg`

"Below" and "above" (`jb`, `ja`) are unsigned; "less" and "greater" (`jl`, `jg`) are signed. Look back: [Chapter 4](04-registers-flags-and-jumps.md).

</details>

## Intel syntax

**Assembly** is the human-readable form of machine code: one line per instruction. Each line has a **mnemonic**, the instruction's name, followed by its **operands**, the values it works on. Ghidra and x64dbg both use **Intel syntax**, where the destination comes first:

```
mov  eax, 5          ; eax = 5
add  eax, ecx        ; eax = eax + ecx
```

Read the comma as "gets": `add eax, ecx` means EAX gets EAX + ECX. Text after `;` is a comment.

Tools differ only in style. Ghidra writes mnemonics and registers in capitals (`MOV EAX,0x5`). x64dbg uses lower case and writes numbers in hex without `0x` (`mov eax,5`). `objdump -M intel` uses lower case with `0x`, and capitals for size keywords (`DWORD PTR`).

Some tools and websites use **AT&T syntax** instead, which puts the source first and adds `%` and `$`: `movl $5, %eax`. If operands look backwards, check which syntax you are reading. `objdump` uses AT&T syntax unless you pass `-M intel`.

## Exercise 5.1: Two syntaxes, one instruction (5 min)

1. Save `sample`'s disassembly in Intel syntax, if you haven't already in [Exercise 4.5](04-registers-flags-and-jumps.md#exercise-45-the-branches-in-sample-15-min):

   ```bash
   objdump -d -M intel bin/ch02/sample.exe > ~/scratch/sample.dis
   ```

2. Print the instruction that loads the address of "Config line: ", in both syntaxes. Use the address of the first byte of `.rdata` from [Exercise 3.4](03-numbers-bytes-and-text.md#exercise-34-strings-in-samples-read-only-data-15-min) in place of `0x140009000`:

   ```bash
   grep "# 0x140009000" ~/scratch/sample.dis
   objdump -d bin/ch02/sample.exe | grep "# 0x140009000"
   ```

3. Say which operand is the destination in each line.

**What you should see.** From a MinGW GCC 13 build:

```
   1400014e1:	48 8d 05 18 7b 00 00 	lea    rax,[rip+0x7b18]        # 0x140009000
   1400014e1:	48 8d 05 18 7b 00 00 	lea    0x7b18(%rip),%rax        # 0x140009000
```

The address, the 7 bytes of machine code and the comment are the same. Only the text of the instruction changes.

**If it doesn't match.** If `grep` prints nothing, check the address in your `objdump -s -j .rdata` output; it is the first address of the dump.

## From C to assembly

The fastest way to learn to read assembly is to compare it with C you already know. This section does that in four rounds, and each round follows the same pattern. Use the pattern on any C you want to understand later.

1. **Read the C.** A few lines you understand fully.
2. **Predict.** Before you look, write down the instructions you expect, and where each variable will be.
3. **Read the assembly.** A representative listing for that C.
4. **Explain each instruction.** Say what it does in C terms.
5. **Track the values.** Write down the registers and memory after each line, for one input.
6. **Change the C and predict again.** Change one thing, predict how the assembly changes, then check in Exercise 5.2.

The listings are MinGW GCC 13 output at `-O0`, with the prologue and epilogue left out; [Patterns you'll see a lot](#patterns-youll-see-a-lot) covers those. Treat them as **representative, not guaranteed**. Output varies with the compiler, its version, the optimization level and the target. The kit's GCC may pick other offsets or registers for the same C.

Two things you need before you start. At `-O0`, GCC gives every local variable a slot in memory, in the function's stack frame, and RBP points into that frame. `[rbp-0x4]` means "the memory at address RBP − 4", so it is a local variable. `[rbp+0x10]` is where an `-O0` function saves its first argument. [Memory operands](#memory-operands) below explains the brackets in full.

### Round 1: assignment and arithmetic

```c
int add_two(void) {
    int a = 5;
    int b = 10;
    int result = a + b;
    return result;
}
```

Predict: how many instructions does `int a = 5;` need? In which register does the return value end up? [Chapter 4](04-registers-flags-and-jumps.md#from-c-to-registers) showed the same C kept in registers.

```
mov  DWORD PTR [rbp-0x4],0x5     ; a = 5
mov  DWORD PTR [rbp-0x8],0xa     ; b = 10
mov  edx,DWORD PTR [rbp-0x4]     ; EDX = a
mov  eax,DWORD PTR [rbp-0x8]     ; EAX = b
add  eax,edx                     ; EAX = b + a
mov  DWORD PTR [rbp-0xc],eax     ; result = EAX
mov  eax,DWORD PTR [rbp-0xc]     ; return result: EAX holds the return value
```

Each assignment of a constant is one `mov` into the variable's slot: `a` at RBP − 4, `b` at RBP − 8, `result` at RBP − 0xc. The CPU can't add two memory slots directly, so GCC loads both into registers first. It then stores the sum, and loads it again into EAX to return it. `-O0` code does a lot of this storing and reloading.

| After | EAX | EDX | `a` `[rbp-0x4]` | `b` `[rbp-0x8]` | `result` `[rbp-0xc]` |
| --- | --- | --- | --- | --- | --- |
| `mov [rbp-0x4],0x5` | ? | ? | 5 | ? | ? |
| `mov [rbp-0x8],0xa` | ? | ? | 5 | 10 | ? |
| `mov edx,[rbp-0x4]` | ? | 5 | 5 | 10 | ? |
| `mov eax,[rbp-0x8]` | 10 | 5 | 5 | 10 | ? |
| `add eax,edx` | 15 | 5 | 5 | 10 | ? |
| `mov [rbp-0xc],eax` | 15 | 5 | 5 | 10 | 15 |
| `mov eax,[rbp-0xc]` | 15 | 5 | 5 | 10 | 15 |

**Change it.** Make the third line `int result = a * b;`. Which instruction replaces `add`, and what does EAX hold at the end?

### Round 2: an if

```c
int cap(int x) {
    if (x > 100)
        x = 100;
    return x;
}
```

Predict: the C says `x > 100`. Which conditional jump do you expect, and where does it go? [Chapter 4](04-registers-flags-and-jumps.md#cmp-test-and-conditional-jumps) has the jump table.

```
mov  DWORD PTR [rbp+0x10],ecx    ; save x, which arrived in ECX
cmp  DWORD PTR [rbp+0x10],0x64   ; compare x with 100
jle  .Lskip                      ; x <= 100: skip the body
mov  DWORD PTR [rbp+0x10],0x64   ; x = 100
.Lskip:
mov  eax,DWORD PTR [rbp+0x10]    ; return x
```

`objdump` shows an address where this listing has the label `.Lskip`. The jump tests the opposite of the C condition: it skips the body when `x > 100` is false. `jle` is a signed jump, because `x` is an `int`.

| After | x = 150 | x = 42 |
| --- | --- | --- |
| `mov [rbp+0x10],ecx` | x's slot holds 150 | x's slot holds 42 |
| `cmp [rbp+0x10],0x64` | 150 − 100 = 50: ZF = 0, SF = OF = 0 | 42 − 100 = −58: ZF = 0, SF = 1, OF = 0 |
| `jle .Lskip` | not taken: 150 is not <= 100 | taken: SF ≠ OF |
| `mov [rbp+0x10],0x64` | x's slot holds 100 | (skipped) |
| `mov eax,[rbp+0x10]` | EAX = 100 | EAX = 42 |

**Change it.** Make the condition `x >= 100`. Predict the constant in the `cmp` and the jump. Then put `x > 100` back and make `x` an `unsigned int`, in the return type too. Which jump do you expect now?

### Round 3: a loop

```c
int sum_to(int n) {
    int sum = 0;
    for (int i = 1; i <= n; i++)
        sum += i;
    return sum;
}
```

Predict: where do you expect the test `i <= n`, before the body or after it? Which jump goes back to repeat the body?

```
mov  DWORD PTR [rbp+0x10],ecx    ; save n
mov  DWORD PTR [rbp-0x4],0x0     ; sum = 0
mov  DWORD PTR [rbp-0x8],0x1     ; i = 1
jmp  .Ltest                      ; go to the test first
.Lbody:
mov  eax,DWORD PTR [rbp-0x8]     ; EAX = i
add  DWORD PTR [rbp-0x4],eax     ; sum += i
add  DWORD PTR [rbp-0x8],0x1     ; i++
.Ltest:
mov  eax,DWORD PTR [rbp-0x8]     ; EAX = i
cmp  eax,DWORD PTR [rbp+0x10]    ; compare i with n
jle  .Lbody                      ; i <= n: run the body again
mov  eax,DWORD PTR [rbp-0x4]     ; return sum
```

GCC puts the test at the bottom and jumps down to it once at the start. The `jle` at the bottom goes back up to the body: a jump to a lower address closes a loop. This time the jump is not inverted, because it jumps when the loop should go on.

Here is each pass through the test, with n = 3:

| At `.Ltest` | i | sum | `jle .Lbody` |
| --- | --- | --- | --- |
| 1st time | 1 | 0 | taken: 1 <= 3 |
| 2nd time | 2 | 1 | taken |
| 3rd time | 3 | 3 | taken |
| 4th time | 4 | 6 | not taken: 4 > 3, so EAX = 6 is returned |

**Change it.** Make the condition `i < n`. Which jump do you expect at the bottom, and what does `sum_to(3)` return now?

### Round 4: an array access through a pointer

```c
int third(int *a) {
    return a[2];
}
```

Predict: `a` is a pointer. How many bytes is it, and which register does it arrive in? How far from `a` is `a[2]`?

```
mov  QWORD PTR [rbp+0x10],rcx    ; save a: a pointer, so all 8 bytes of RCX
mov  rax,QWORD PTR [rbp+0x10]    ; RAX = a
mov  eax,DWORD PTR [rax+0x8]     ; EAX = the 4 bytes at a + 8, which is a[2]
```

The pointer travels in the full 64-bit RCX, and `QWORD PTR` moves all 8 bytes. `a[2]` is 2 × 4 = 8 bytes past `a`, because an `int` is 4 bytes. The index is a constant, so GCC folds it into the displacement `+0x8`. `DWORD PTR` reads 4 bytes, one `int`. A plain `*a` would be `[rax]`, with no displacement.

Suppose `a` points at the `scores` array from [Exercise 3.3](03-numbers-bytes-and-text.md#exercise-33-follow-a-pointer-by-hand-15-min), at `0x14FE10`:

| After | RCX | RAX | Memory read |
| --- | --- | --- | --- |
| `mov [rbp+0x10],rcx` | `0x14FE10` | ? | |
| `mov rax,[rbp+0x10]` | `0x14FE10` | `0x14FE10` | the saved pointer |
| `mov eax,[rax+0x8]` | `0x14FE10` | `0x1E` (30) | 4 bytes at `0x14FE18`: `1E 00 00 00` |

**Change it.** Make the function `long long third(long long *a)`. Predict the displacement, the size keyword and the register that receives the value.

## Exercise 5.2: Compile and compare (20 min)

You will build the four functions from the rounds above, check them against the listings, then make each "Change it" edit and test your predictions.

1. Create the file and disassemble the object file:

   ```bash
   cd ~/scratch
   cat > bridge.c <<'EOF'
   int add_two(void) {
       int a = 5;
       int b = 10;
       int result = a + b;
       return result;
   }

   int cap(int x) {
       if (x > 100)
           x = 100;
       return x;
   }

   int sum_to(int n) {
       int sum = 0;
       for (int i = 1; i <= n; i++)
           sum += i;
       return sum;
   }

   int third(int *a) {
       return a[2];
   }
   EOF
   gcc -O0 -c bridge.c -o bridge.o
   objdump -d -M intel --no-show-raw-insn bridge.o
   ```

2. In each function, skip the prologue (`push rbp`, `mov rbp,rsp`, maybe `sub rsp,...`) and the epilogue. Match the rest line by line to the listings above.
3. Write down your predictions for all five "Change it" edits first: `a * b`, `x >= 100`, `unsigned int` in `cap`, `i < n`, and `long long` in `third`.
4. Make the edits one at a time in `bridge.c`, rebuild with the same two commands, and check each prediction.
5. Put the file back as it was, then build it once at `-O2`: `gcc -O2 -c bridge.c -o bridge2.o`, then `objdump -d -M intel --no-show-raw-insn bridge2.o`. What is left of `add_two`, `cap` and `third`?

**What you should see.** Step 1 shows the same instructions as the rounds, with addresses in place of `.Lskip`, `.Lbody` and `.Ltest`. The answers to Steps 3 and 5 are in the [Answer key](#answer-key).

**If it doesn't match.**

- Another GCC version may use other stack offsets, load the two operands of `add` in the other order, or compare with the operands swapped and the opposite jump. The meaning is the same; check it with one input.
- `-O2` output often contains `nop` lines of various lengths after `ret`. They are padding and never run.

**Why it matters.** Most of the code you will read was compiled from C much like this. Predicting the assembly for C you know trains you to see the C behind assembly you don't.

## Operand sizes

Operand sizes must match. A register name sets its own size: EAX is 4 bytes, AL is 1. When an instruction reads or writes memory and no register fixes the size, a size keyword does:

```
mov  dword ptr [rbp-0x4], 0x0     ; store a 4-byte zero
mov  byte ptr  [rcx], 0x41        ; store one byte, 'A'
mov  rax, qword ptr [rdx]         ; load 8 bytes (RAX already says 8)
```

The keywords are `byte ptr` (1), `word ptr` (2), `dword ptr` (4) and `qword ptr` (8), as in [Chapter 3](03-numbers-bytes-and-text.md#bits-bytes-and-the-c-types-behind-them). x64dbg also adds a segment such as `ss:` or `ds:` before the brackets. On 64-bit Windows you can ignore it, except `gs:`, which reaches per-thread data that [Chapter 18](18-wide-strings-and-command-line-arguments.md) uses.

## Memory operands

Square brackets mean "the memory at this address". The address can be built from up to four parts:

```
[ base + index*scale + displacement ]
```

- **base**: a register, often RBP, RSP or a pointer.
- **index**: a register, often a loop counter.
- **scale**: 1, 2, 4 or 8, usually the size of an array element.
- **displacement**: a signed constant, such as a field offset or a local variable's offset.

![A memory operand split into its base, index, scale and displacement](../images/memory-operand.svg)

Any part can be missing. Some examples:

| Operand | Address | Typical C |
| --- | --- | --- |
| `[rcx]` | RCX | `*p` |
| `[rbp-0x40]` | RBP − 0x40 | a local variable |
| `[rax+0x8]` | RAX + 8 | `p->field` at offset 8 |
| `[rdx+rax*4]` | RDX + RAX × 4 | `a[i]` for an `int` array |
| `[rbp+rax*1-0x40]` | RBP + RAX − 0x40 | `buf[i]` for a local `char` array |

Ghidra writes the same thing with spaces and explicit signs: `[RBP + RAX*0x1 + -0x40]`. It may also show a local variable's name, such as `RAX=>local_48`. [Chapter 19](19-structs-arrays-and-pointers.md) covers arrays and structs in depth.

<details><summary>Quiz: What does `mov eax, dword ptr [rbx+0x8]` do?</summary>

- [ ] Puts the number RBX + 8 into EAX
- [x] Loads 4 bytes from the address RBX + 8 into EAX
- [ ] Stores EAX at the address RBX + 8

Square brackets mean memory: the address is RBX + 8, and `dword ptr` says 4 bytes are read. In Intel syntax the destination comes first.

</details>

## RIP-relative addressing

64-bit code reaches global data and strings relative to RIP. The displacement is counted from the address of the next instruction, because RIP has already moved there when the instruction runs.

```
14000153d   lea  rdx,[rip+0x7acb]
140001544   ...                    ; next instruction
```

The address is `0x140001544 + 0x7acb = 0x14000900f`. Because the offset between the code and its data never changes, this works wherever Windows loads the program. That is how 64-bit code copes with ASLR without fixing up every address; see [Chapter 6](06-a-program-in-memory.md#aslr-why-x64dbgs-addresses-differ).

You rarely do this sum yourself. Ghidra computes the target and shows the absolute address or a label, such as `LEA RDX,[s_open-sesame_14000900f]`. `objdump` adds it as a comment, `# 0x14000900f`. x64dbg shows the address at runtime, which differs on each run because of ASLR.

## The core instructions

Each line below is one instruction with an example. "d" is the destination and "s" the source.

**Moving data**

| Instruction | Meaning | Example |
| --- | --- | --- |
| `mov d, s` | Copy s into d. Both can't be memory. | `mov eax, dword ptr [rbp-0x4]` |
| `movzx d, s` | Copy a smaller value, filling with zeros (unsigned) | `movzx eax, byte ptr [rcx]` |
| `movsx d, s` | Copy a smaller value, extending the sign (signed) | `movsx eax, byte ptr [rcx]` |
| `movsxd d, s` | Sign-extend a dword into a 64-bit register | `movsxd rax, dword ptr [rbp-0x8]` |
| `cdqe` | Sign-extend EAX into RAX | `cdqe` (often before using an `int` as an index) |
| `lea d, [addr]` | Put the address itself in d. Reads no memory. | `lea rax, [rbp-0x40]` |
| `push s` | RSP −= 8, then store s at [RSP] | `push rbp` |
| `pop d` | Load [RSP] into d, then RSP += 8 | `pop rbp` |

`lea` only does address arithmetic. `lea rax, [rbp-0x40]` puts the address RBP − 0x40 in RAX, which is `&buf` in C. Compilers also use it for plain maths: `lea eax, [rcx+rcx*2]` computes ECX × 3 without touching memory or flags.

**Arithmetic**

| Instruction | Meaning | Example |
| --- | --- | --- |
| `add d, s` | d = d + s | `add dword ptr [rbp-0x8], 0x1` (i++ at `-O0`) |
| `sub d, s` | d = d − s | `sub rsp, 0x60` |
| `inc d` / `dec d` | d = d + 1 / d = d − 1 | `inc ecx` |
| `neg d` | d = −d (two's complement) | `neg eax` |
| `imul d, s` | d = d × s (signed; the low bits are the same for unsigned) | `imul eax, edx` |
| `imul d, s, n` | d = s × n | `imul eax, ecx, 0xc` |
| `div s` / `idiv s` | Unsigned / signed divide of EDX:EAX by s. Quotient in EAX, remainder in EDX. | `cdq` then `idiv ecx` |

Before `idiv`, `cdq` sign-extends EAX into EDX; before `div`, the code zeroes EDX. The 64-bit forms use RDX:RAX and `cqo`. GCC rarely divides by a constant this way: it multiplies by a "magic" number instead, as [Chapter 11](11-optimized-code.md) shows.

**Bit operations**

| Instruction | Meaning | Example |
| --- | --- | --- |
| `and d, s` | Bitwise AND: keep only bits set in both | `and eax, 0xff` (keep the low byte) |
| `or d, s` | Bitwise OR: set bits | `or eax, 0x20` |
| `xor d, s` | Bitwise XOR: flip bits | `xor eax, eax` (set EAX, and so RAX, to 0) |
| `not d` | Flip every bit | `not eax` |
| `shl d, n` | Shift left: d × 2ⁿ | `shl eax, 0x2` (× 4) |
| `shr d, n` | Shift right, filling with zeros: unsigned ÷ 2ⁿ | `shr eax, 0x1f` (move the top bit to bit 0) |
| `sar d, n` | Shift right, copying the sign bit: signed ÷ 2ⁿ, rounded down | `sar eax, 0x2` |

**Compares and control flow**

| Instruction | Meaning | Example |
| --- | --- | --- |
| `cmp a, b` | Compute a − b, set flags, discard the result | `cmp eax, 0x9` |
| `test a, b` | Compute a AND b, set flags, discard the result | `test eax, eax` |
| `jmp target` | Always jump | `jmp 0x14000157a` |
| `jcc target` | Jump if a condition holds (`je`, `jl`, `ja` and the rest) | `jne 0x140001566` |
| `call target` | Push the return address (the next instruction), then jump | `call strcmp` |
| `ret` | Pop the return address into RIP | `ret` |
| `nop` | Do nothing | `nop` (also longer forms such as `nop dword ptr [rax]`) |

The full list of conditional jumps and their flags is in [Chapter 4](04-registers-flags-and-jumps.md#cmp-test-and-conditional-jumps). Padding between functions is often `nop` or `int3` bytes; they never run.

<details><summary>Quiz: What does `lea rax, [rcx+rcx*2]` set RAX to?</summary>

- [ ] The value stored at the address RCX × 3
- [x] RCX × 3
- [ ] RCX + 2

`lea` computes the address expression but reads no memory, so compilers use it for quick arithmetic: RCX + RCX × 2 = RCX × 3.

</details>

## Exercise 5.3: Memory operands in your own code (20 min)

You will compile small functions whose C you know, and match each one to its instructions.

1. Create the file and disassemble the object file. `--no-show-raw-insn` hides the machine-code bytes:

   ```bash
   cd ~/scratch
   cat > ops.c <<'EOF'
   struct item {
       int id;
       int count;
       long long price;
   };

   void set_slot(int *a, int i) {
       a[i] = 7;
   }

   long long get_price(struct item *p) {
       return p->price;
   }

   int times12(int x) {
       return x * 12;
   }

   int load_signed(char *s) {
       return s[0];
   }

   int load_unsigned(unsigned char *s) {
       return s[0];
   }

   unsigned int eighth(unsigned int x) {
       return x / 8;
   }
   EOF
   gcc -O0 -c ops.c -o ops.o
   objdump -d -M intel --no-show-raw-insn ops.o
   ```

2. Every function starts with `push rbp`, `mov rbp,rsp` and a store of its arguments at `[rbp+0x10]` and `[rbp+0x18]`. Skip those lines; the work is after them.
3. In `set_slot`, find where `i` is widened to 64 bits, where it is multiplied by 4, and the store of 7. Write the address of the store as `[base + index*scale]` in your own words.
4. In `get_price`, which memory operand reads `p->price`? Why is its displacement 8?
5. In `times12`, `load_signed`, `load_unsigned` and `eighth`, name the instruction that does the real work. None of them uses `imul` or `div`; say what replaced each.

**What you should see.** A MinGW GCC 13 build shows `set_slot` like this:

```
   b:	mov    eax,DWORD PTR [rbp+0x18]
   e:	cdqe
  10:	lea    rdx,[rax*4+0x0]
  18:	mov    rax,QWORD PTR [rbp+0x10]
  1c:	add    rax,rdx
  1f:	mov    DWORD PTR [rax],0x7
```

At `-O0`, GCC spells out the address arithmetic: it computes `i * 4` with `lea`, adds the pointer, then stores through the result. An optimized build folds all of it into one `[rdx+rax*4]` operand.

**If it doesn't match.** Another GCC version may choose other instructions for `times12`, such as `imul eax,eax,0xc` or a `lea` and a shift. Each is still x × 12. Check the result for one value, such as 2.

**Why it matters.** Recognizing `cdqe` and a scale of 4 tells you an `int` index into an `int` array. A fixed displacement on a pointer tells you a struct field. You will rebuild whole structs from these clues in [Chapter 19](19-structs-arrays-and-pointers.md).

## How the CPU runs a function call

Every program is a web of calls, and you will meet a `call` in almost every listing. This section follows one call step by step, so you can see where the arguments go, how the CPU knows where to come back to, and where the result ends up.

**Understand.** A call on 64-bit Windows follows a simple flow, set by the Windows x64 calling convention from [Chapter 4](04-registers-flags-and-jumps.md#the-16-general-purpose-registers):

```
caller                                         callee
------                                         ------
put arguments in RCX, RDX, R8, R9
call callee   -- pushes the return address -->  works on ECX, EDX, ...
                 (the next instruction)         puts the result in EAX (RAX)
              <-- ret pops it into RIP -------  ret
use the result in EAX
```

The first four integer or pointer arguments go in RCX, RDX, R8 and R9, in that order; an `int` uses ECX, EDX, R8D and R9D. The result comes back in RAX, or EAX for an `int`. `call` pushes the address of the instruction after it, the **return address**, onto the stack. `ret` pops that address into RIP, so the caller carries on where it left off.

**Observe.** Here is the C:

```c
int add(int a, int b) { return a + b; }
int main() { int result = add(5, 10); return result; }
```

And a simplified listing, with illustrative addresses. It keeps only the instructions that do the call:

```
add:
140001500   mov   eax, ecx        ; EAX = a
140001502   add   eax, edx        ; EAX = a + b
140001504   ret                   ; return to the caller
main:
140001510   mov   edx, 10         ; 2nd argument, b
140001515   mov   ecx, 5          ; 1st argument, a
14000151a   call  add             ; push 0x14000151f, jump to 0x140001500
14000151f   ...                   ; the result is in EAX
```

GCC often loads the arguments last to first, as here. Each row of the trace shows the registers after the instruction has run, in hex. RSP starts at `0x14FE40`, an illustrative stack address. "Top of stack" is the 8 bytes at RSP, and `?` is whatever was there before.

| Step | Instruction | RIP | RSP | RCX | RDX | RAX | Top of stack |
| --- | --- | --- | --- | --- | --- | --- | --- |
| start | | `140001510` | `14FE40` | ? | ? | ? | ? |
| 1 | `mov edx, 10` | `140001515` | `14FE40` | ? | `A` | ? | ? |
| 2 | `mov ecx, 5` | `14000151a` | `14FE40` | `5` | `A` | ? | ? |
| 3 | `call add` | `140001500` | `14FE38` | `5` | `A` | ? | `14000151f` |
| 4 | `mov eax, ecx` | `140001502` | `14FE38` | `5` | `A` | `5` | `14000151f` |
| 5 | `add eax, edx` | `140001504` | `14FE38` | `5` | `A` | `F` | `14000151f` |
| 6 | `ret` | `14000151f` | `14FE40` | `5` | `A` | `F` | ? |

1. Steps 1 and 2 put the arguments in place. Writing EDX and ECX clears the top halves, so RDX is `0xA` and RCX is `5` in full.
2. Step 3, `call`, does two things. It subtracts 8 from RSP and stores the return address `0x14000151f` there. Then it sets RIP to `add`'s first instruction.
3. Steps 4 and 5 are the body. `add` reads its arguments from ECX and EDX and builds the result in EAX. It never touches the stack.
4. Step 6, `ret`, loads the 8 bytes at RSP into RIP and adds 8 to RSP. RIP is now the instruction after the `call`, and RSP is back where it started.
5. `main` finds `add(5, 10)` = 15 in EAX, and stores it in `result`.

**What real output adds.** The listing above is simplified. MinGW GCC 13 at `-O0` builds the same `main` like this:

```
push   rbp                       ; save the caller's RBP
mov    rbp,rsp
sub    rsp,0x30                  ; locals, plus 32 bytes of shadow space for calls
call   __main                    ; MinGW's startup hook
mov    edx,0xa                   ; 2nd argument
mov    ecx,0x5                   ; 1st argument
call   add
mov    DWORD PTR [rbp-0x4],eax   ; result = EAX
mov    eax,DWORD PTR [rbp-0x4]   ; return result
add    rsp,0x30
pop    rbp
ret
```

Its `add` also saves ECX and EDX to `[rbp+0x10]` and `[rbp+0x18]` before it adds them. The extra lines are stack alignment (RSP must be a multiple of 16 at each `call`), **shadow space** (32 bytes the caller reserves for the callee to store its register arguments), saved registers and local variables. [Chapter 10](10-the-stack-and-calling-convention.md) explains each one, and how arguments five and up travel on the stack. At `-O2`, the same GCC makes `add` a single `lea eax,[rcx+rdx*1]` and has `main` return 15 without calling it at all. As always, output varies with the compiler, its version, the optimization level and the target.

**Practice.** Exercise 5.4 is a trace of your own, on paper. **Apply.** In Exercise 5.5 you read the arguments of every `call` in `sample`'s `main`, and in [Chapter 8](08-first-steps-in-x64dbg.md) you watch them in x64dbg.

<details><summary>Quiz: At the first instruction of a function, just after the `call`, what is at `[rsp]`?</summary>

- [ ] The first argument
- [x] The return address
- [ ] The caller's RBP

`call` pushes the address of the next instruction, so it is on top of the stack. `ret` pops it. The first argument is in RCX on Windows x64.

</details>

## Exercise 5.4: Trace a call on paper (10 min)

```c
int mul_add(int a, int b, int c) { return a * b + c; }
/* in main: */ int r = mul_add(3, 4, 5);
```

```
mul_add:
140001520   mov   eax, ecx
140001522   imul  eax, edx
140001525   add   eax, r8d
140001528   ret
main:
140001540   mov   r8d, 5
140001546   mov   edx, 4
14000154b   mov   ecx, 3
140001550   call  mul_add
140001555   mov   dword ptr [rbp-0x4], eax
```

1. Copy the trace table from the section above, with an R8 column added. Start with RIP = `140001540` and RSP = `14FE20`.
2. Before you fill it in, predict three things: the value `call` pushes, RSP right after the `call`, and EAX at the `ret`.
3. Fill in one row per instruction, from `mov r8d, 5` to `ret`. Check your three predictions against the table.
4. What does the instruction at `140001555` do with the result?
5. Change the call to `mul_add(-2, 4, 5)`. Predict EAX at the `ret`, in decimal and in hex, and RAX in full.

**What you should see.** Eight rows. RSP moves twice: down by 8 at the `call` and back up by 8 at the `ret`. The full table is in the [Answer key](#answer-key).

**If it doesn't match.** If your RIP values jump around, remember that RIP after an instruction is the address of the next one to run. After a `call`, that is the callee's first instruction, and after `ret`, the instruction after the `call`.

**Why it matters.** In x64dbg you stop at a `call` and read RCX, RDX, R8 and R9 for its arguments. After it returns, you read RAX. Knowing exactly when each value is there tells you when to look.

## Worked example: a string check at -O0

This program asks for a door code, compares it with a fixed string and prints the result. It was built with MinGW GCC at `-O0`, like the programs in Chapters 7 to 9. Here is the end of `main` as Ghidra's Listing shows it, with addresses and simplified labels:

```
140001534   MOV   byte ptr [RBP + RAX*0x1 + -0x40],0x0
140001539   LEA   RAX,[RBP + -0x40]
14000153d   LEA   RDX,[s_open-sesame_14000900f]
140001544   MOV   RCX,RAX
140001547   CALL  strcmp
14000154c   TEST  EAX,EAX
14000154e   JNZ   LAB_140001566
140001550   LEA   RAX,[s_Welcome._14000901b]
140001557   MOV   RCX,RAX
14000155a   CALL  puts
14000155f   MOV   EAX,0x0
140001564   JMP   LAB_14000157a
          LAB_140001566
140001566   LEA   RAX,[s_Denied._140009024]
14000156d   MOV   RCX,RAX
140001570   CALL  puts
140001575   MOV   EAX,0x1
          LAB_14000157a
14000157a   ADD   RSP,0x60
14000157e   POP   RBP
14000157f   RET
```

Line by line:

1. `MOV byte ptr [RBP + RAX*0x1 + -0x40],0x0`: a 64-byte buffer starts at RBP − 0x40. RAX holds a result from the previous call (`strcspn`), used as an index. This stores a zero byte there: `input[n] = 0`.
2. `LEA RAX,[RBP + -0x40]`: RAX gets the buffer's address, `input`. No memory is read.
3. `LEA RDX,[s_open-sesame_...]`: RDX gets the address of the string `"open-sesame"`. RDX is the second argument.
4. `MOV RCX,RAX`: RCX gets `input`, the first argument. At `-O0` GCC often goes through RAX like this.
5. `CALL strcmp`: `strcmp(input, "open-sesame")`. Its `int` result comes back in EAX.
6. `TEST EAX,EAX`: ZF becomes 1 if the result is 0, that is, if the strings are equal.
7. `JNZ LAB_140001566`: jump if ZF is 0, meaning the strings differ. That target prints "Denied.".
8. Lines `140001550` to `140001564` run when the jump is not taken: `puts("Welcome.")`, then EAX = 0 (the return value), then a jump to the end.
9. Lines `140001566` to `140001575`: `puts("Denied.")`, then EAX = 1.
10. `ADD RSP,0x60`, `POP RBP`, `RET`: the function frees its stack space, restores RBP and returns. EAX is `main`'s return value.

Read back to C:

```c
input[n] = 0;
if (strcmp(input, "open-sesame") == 0) {
    puts("Welcome.");
    return 0;
}
puts("Denied.");
return 1;
```

Notice that the source says `== 0` but the jump is `JNZ`. The compiler jumps past the "then" block when the condition is false, so the jump's condition is the opposite of the `if`. [Chapter 7](07-first-steps-in-ghidra.md)'s `ex1` has the same shape.

## Patterns you'll see a lot

- **Zeroing a register:** `xor eax, eax`, or `mov eax, 0x0` at `-O0`. Both clear all of RAX.
- **Stack frame setup** (the **prologue**) at the start of an `-O0` function: `push rbp`, `mov rbp, rsp`, `sub rsp, N`. N is the space for locals plus the call area; see [Chapter 10](10-the-stack-and-calling-convention.md).
- **Teardown** (the **epilogue**) at the end: `add rsp, N` and `pop rbp`, or `leave`, then `ret`. `leave` does `mov rsp, rbp` and `pop rbp` in one instruction.
- **Passing a string:** `lea rax, [string]` then `mov rcx, rax` before a `call`. The string is the first argument; with RDX it is the second.
- **Setting up arguments:** values moved into ECX/RCX, EDX/RDX, R8 and R9 just before a `call`.
- **Return value:** `mov eax, N` just before the jump to the epilogue means `return N`.
- **Checking a result:** `test eax, eax` or `test rax, rax`, then `je`/`jne`. For a pointer, this is a NULL check.
- **A local `int`:** `mov dword ptr [rbp-0x4], 0x0` is `int x = 0;`, and `add dword ptr [rbp-0x4], 0x1` is `x++`.
- **An `int` used as an index:** `mov eax, dword ptr [rbp-0x8]`, `cdqe`, then a memory operand with `rax*4`. `cdqe` widens the signed index to 64 bits.
- **MinGW's `main`:** an `-O0` `main` built with MinGW starts by calling `__main`, which runs startup code. Seeing that call early is a hint you are in `main`.

[Chapter 15](15-branches-loops-and-switches.md) adds the shapes of loops and `switch` statements. The [compiler idioms](../idioms.md) reference collects these patterns and the ones later chapters add, with what each usually means and what to watch out for.

## Exercise 5.5: Read sample's main back to C (30 min)

You know `sample`'s source from Chapter 2. Now you will read its `main` in assembly and match every part to the C, using the patterns above. The program is stripped, so `objdump` shows no names; you find `main` from a string it uses.

1. Find the line that loads "Config line: " (the address from Exercise 5.1), and print `main` from four lines above it:

   ```bash
   n=$(grep -n "# 0x140009000" ~/scratch/sample.dis | cut -d: -f1)
   sed -n "$((n-4)),$((n+66))p" ~/scratch/sample.dis
   ```

2. Mark the prologue, the call to `__main`, and the epilogue. How many bytes does `sub rsp` reserve?
3. Do the RIP-relative sum for the first `lea` by hand: the address of the next instruction plus the displacement. Check it against the comment.
4. For each `call`, write down the arguments in RCX, RDX and R8 and name the function from the C source. The stubs are called by address, so match them by their arguments. One call is `call rax`; [Chapter 10](10-the-stack-and-calling-convention.md) explains it. Its result is `stdin`.
5. Find the C line for each of these: `mov BYTE PTR [rbp+rax*1-0x50],0x0`, `mov edx,0x3d`, `cmp QWORD PTR [rbp-0x8],0x0`, `mov BYTE PTR [rax],0x0` and `add rax,0x1`.
6. Find every `mov eax,N` that sets a return value. Check that each matches a `return` in the source.

**What you should see.** About 70 lines, from `push rbp` to `ret`. Every `call` to a string function is preceded by `mov rcx,rax`, and each check ends in a `test` or `cmp` and a jump. The [Answer key](#answer-key) has the whole listing from a MinGW GCC 13 build, annotated.

**If it doesn't match.**

- If the listing starts or ends in the middle of a function, adjust the two numbers in the `sed` line. `main` starts at `push rbp` and ends at the first `ret`.
- The kit's GCC may reserve a different amount with `sub rsp` and place the buffer at another offset, such as `[rbp-0x60]`. Use your offsets in Step 5.

**Why it matters.** This is the skill behind every later chapter: find a function from a string, then read it check by check. With the source beside you, you can confirm each guess.

## Exercise 5.6: Plan a patch (10 min)

Question 8 in [Check yourself](#check-yourself) patches the worked example. Do the same for `sample`, on paper.

1. In your listing from Exercise 5.5, find the jump that sends a wrong value to "Config rejected.".
2. Write down its address and its two bytes of machine code, from the middle column of `sample.dis`.
3. Say what bytes you would put there so that every value is accepted, and why the result is still the same length.
4. Would that patch also accept a wrong key, such as `mode=stable`? Explain with the other jumps.

**What you should see.** The jump is the `jne` after the second `strcmp`, two bytes starting with `75`. You will make this patch in a copy of the file in [Chapter 6](06-a-program-in-memory.md#beyond-this-chapter), once you know how addresses map to file offsets.

**Why it matters.** A patch is a small edit to the right bytes. Knowing which jump to change, and to what, is most of the work.

## In the Note Atlas

The Note Atlas (`Atlas.cmd`) gains these things with this chapter:

- **Listings**, in a program's notes: paste a listing beside the C you read back from it, with notes. Exercise 5.5's `main` belongs there.
- **Patch plans**, in a program's notes: the bytes now and the new bytes of each patch. A row turns red if the lengths differ. Record Exercise 5.6's plan there.
- On the **Tools** page: **RIP-relative target** works out where `[rip+disp]` points, **Jump decoder and patches** decodes a conditional jump's bytes and lists the patches of the same length, and **Zero and sign extension** shows what `movzx` and `movsx` make of a byte or word, and what that says about the C type.

## Labs

Two labs put this chapter to work on new programs. Build them with `make ch05`.

```bash
make ch05     # builds bin/ch05/oven.exe and vacuum.exe
```

Both programs are stripped. Find `main` from a string, as in Exercise 5.5, and leave the `.c` files in `lab/ch05` closed. To print a function that a `call` goes to, `grep` its address at the start of a line in your saved listing, such as `grep -A40 "^   140001589:" ~/scratch/oven.dis`.

### Lab 5A: The pizza oven's bake timer (35 min)

**Program:** `bin/ch05/oven.exe`.

The brick oven at the Corner Slice pizzeria asks the cook to confirm the bake time before it lights. The oven works the time out itself and starts only if you type the same number. The timer's manual is lost, and nobody can start a 30 cm pizza with 4 toppings.

**Goal:** read the function that works out the bake time, write it back as C, and use your C to start the oven for a 30 cm pizza with 4 toppings, then for a 40 cm pizza with 8.

**Hand in:** the function's address, your C for it with a comment for each group of instructions, a trace table for one small input, and the two bake times.

Paste the function's listing beside your C in **Listings** in the Note Atlas (`Atlas.cmd`), with guided analysis on.

<details><summary>Hint 1</summary>

In `main`, three calls go to the same address, each with a prompt string in RCX. That helper reads a number. After the three, one more call gets two of the numbers in ECX and EDX, and its result in EAX is compared with the third.

</details>

<details><summary>Hint 2</summary>

Print that function from your listing. Skip the prologue, then find where ECX and EDX are saved: those slots are the diameter and the number of toppings. Give every other `[rbp-...]` slot a name as you meet it.

</details>

<details><summary>Hint 3</summary>

There is no `imul`. One group is `shl eax,0x2` and then `add eax,edx`; another is `shl eax,0x4` and then `sub eax,edx`, with EDX holding the original value. Work each out for the values 1 and 2 to find the multiplier.

</details>

<details><summary>Hint 4</summary>

The function has a loop shaped like Round 3's `sum_to` and an ending like Round 2's `cap`. Fill in a trace table for a 20 cm pizza with 1 topping before you do 30 and 4. Check the constants in decimal.

</details>

**Done when:** `oven.exe` prints `Oven started` for both pizzas.

### Lab 5B: The robot vacuum's secret route (45 min)

**Program:** `bin/ch05/vacuum.exe`.

An RV-8 robot vacuum takes a cleaning route typed as zone letters, then refuses almost every route. Its owner wants the one route it will accept. The rule, and the map of the zones, are both inside the program.

**Goal:** recover the rule a route must follow and the data it uses, then find the route. Explain why each other order of the same letters is refused.

Record the zone map and the rule in the program's notes in the Note Atlas (`Atlas.cmd`), and the deciding jumps in **Branches**.

<details><summary>Hint 1</summary>

The function that checks the route reads a table through a RIP-relative `lea`. Take the table's address from `objdump`'s comment and dump it with `objdump -s`, as in [Exercise 3.4](03-numbers-bytes-and-text.md#exercise-34-strings-in-samples-read-only-data-15-min). The scale in the memory operand tells you the size of each entry.

</details>

<details><summary>Hint 2</summary>

The first call inside the function takes the route, and its 64-bit result is compared with a small number. Then trace the loop on paper, one row per pass: the letter, the index after `sub eax,0x41`, the table entry, and every local. Read each jump with the table in [Chapter 4](04-registers-flags-and-jumps.md#cmp-test-and-conditional-jumps).

</details>

**Done when:** `vacuum.exe` prints `Route accepted. Cleaning started.`

## Check yourself

1. In Intel syntax, which operand of `sub rsp, 0x28` changes?
2. What is the difference between `mov rax, qword ptr [rbp-0x10]` and `lea rax, [rbp-0x10]`?
3. Write `mov dword ptr [rdx+rax*4], 0x7` as C, assuming RDX points to an `int` array and RAX is `i`.
4. An instruction at `0x140001600` is 7 bytes long: `lea rcx, [rip+0x100]`. What address goes into RCX?
5. Why does a function sometimes use `movzx` and sometimes `movsx` to load a byte?
6. What does `shl eax, 0x3` do to the value in EAX, in arithmetic terms?
7. Just before a `call`, you see `mov edx, 0x40` and `lea rcx, [rbp-0x50]`. What are the first two arguments?
8. In the worked example, which instruction would you patch to make every code print "Welcome.", and how?
9. `objdump` without `-M intel` shows `mov %rax,%rcx`. Which register changes?
10. An `-O0` function contains `mov DWORD PTR [rbp-0x8],0x0` and, later, `add DWORD PTR [rbp-0x8],0x1`. What C do these two lines probably come from?
11. Just before a `call`, RSP is `0x14FE60`. What is RSP at the callee's first instruction, and what is stored there?
12. A function's last instructions are `mov eax, 0x1` and `ret`. What does it return, and where does the caller find it?

<details><summary>Answers</summary>

1. RSP, the destination. The line means RSP = RSP − 0x28.
2. `mov` loads the 8 bytes stored at RBP − 0x10. `lea` puts the address RBP − 0x10 itself in RAX and reads no memory.
3. `a[i] = 7;`. Scale 4 is the size of an `int`.
4. The next instruction is at `0x140001607`, so RCX gets `0x140001607 + 0x100 = 0x140001707`.
5. It depends on the C type. `movzx` loads an `unsigned char`, filling with zeros. `movsx` loads a signed `char`, copying the sign bit.
6. It multiplies EAX by 2³, which is 8.
7. The first argument (RCX) is the address RBP − 0x50, probably a local buffer. The second (EDX) is the number 0x40, which is 64.
8. The `JNZ` at `14000154e`. Replace it with NOPs so execution always falls through to the "Welcome." code.
9. RCX. AT&T syntax puts the source first, so this is `mov rcx, rax` in Intel syntax.
10. A local `int` set to 0, then incremented: `int i = 0;` and `i++` (or `i += 1`).
11. `0x14FE58`. `call` pushed 8 bytes: the return address, the address of the instruction after the `call`.
12. It returns 1. The caller finds it in EAX (RAX) right after the `call`.

</details>

## Beyond this chapter

These optional challenges go further and get harder in turn. Hints and expected results are in [lab/solutions/ch05/extra-credit.md](../../lab/solutions/ch05/extra-credit.md), which contains spoilers. Work in `~/scratch`.

### 1. The compiler's own assembly (★)

**Goal:** run `gcc -O0 -S -masm=intel ops.c` to get `ops.s`, the assembly GCC wrote before assembling it. Compare `set_slot` in `ops.s` with the `objdump` output from Exercise 5.3.

**Hand in:** two things `ops.s` shows that `objdump` doesn't, and two things `objdump` shows that `ops.s` doesn't.

### 2. Build the worked example (★★)

**Goal:** write the door-code program from the worked example in C: a 64-byte buffer, `fgets`, `strcspn` to cut the newline, `strcmp` with `"open-sesame"`, and the two `puts` calls. Build it with `gcc -O0 -s` and find the same sequence in `objdump`'s output.

**Hand in:** your source and the matching lines of disassembly. Note any differences from the worked example, such as the buffer offset.

### 3. Assembly to C without the source (★★★)

**Goal:** a partner writes a function of 5 to 10 lines with one `if` and one array access, compiles it with `gcc -O0 -c`, and gives you only the `objdump -d -M intel` output. Write C that compiles to the same instructions.

**Hand in:** your C, and the `objdump` output of your version next to theirs.

## Answer key

Try each exercise before you look here. Addresses come from a MinGW GCC 13 build; yours differ.

| Exercise | Answer |
| --- | --- |
| 5.1 | In Intel syntax, `rax` (first) is the destination. In AT&T syntax, `%rax` (last) is the destination |
| 5.2 | `a * b`: `mov eax,DWORD PTR [rbp-0x4]` then `imul eax,DWORD PTR [rbp-0x8]`, and EAX ends at 50 (`0x32`). `x >= 100`: GCC 13 writes `cmp DWORD PTR [rbp+0x10],0x63` and keeps `jle`: it tests `x > 99`, the same thing for whole numbers. `unsigned int`: `jbe` replaces `jle`. `i < n`: `jl` replaces `jle`, and `sum_to(3)` returns 3 (1 + 2). `long long`: `mov rax,QWORD PTR [rax+0x10]`: displacement 0x10 (2 × 8), `QWORD PTR`, and the value comes back in RAX. At `-O2`: `add_two` is `mov eax,0xf` and `ret`; `cap` is `mov eax,0x64`, `cmp ecx,eax` and `cmovle eax,ecx`, with no jump at all ([Chapter 11](11-optimized-code.md) covers `cmov`); `third` is `mov eax,DWORD PTR [rcx+0x8]`, read straight through RCX. `sum_to` changes shape completely |
| 5.3 | `set_slot`: `cdqe` widens `i`, `lea rdx,[rax*4+0x0]` computes `i * 4`, `add rax,rdx` adds it to `a`, and `mov DWORD PTR [rax],0x7` stores: the address is `a + i*4`. `get_price`: `mov rax,QWORD PTR [rax+0x8]`; `price` is at offset 8 because `id` and `count` take 4 bytes each. `times12`: `add eax,eax`, `add eax,edx` (x × 3), then `shl eax,0x2` (× 4). `load_signed`: `movsx eax,al` extends the sign. `load_unsigned`: `movzx` only. `eighth`: `shr eax,0x3`, because x is unsigned |
| 5.4 | See the trace below. `call` pushes `0x140001555`, RSP after it is `0x14FE18`, and EAX at the `ret` is `0x11` (17). The instruction at `140001555` stores 17 in the local `r`. With `mul_add(-2, 4, 5)`, EAX is −3, `0xFFFFFFFD`, and RAX is `0x00000000FFFFFFFD` |
| 5.5 | See the annotated listing below |
| 5.6 | The `jne` after the second `strcmp` (`75 16` at `0x1400015bb` in the GCC 13 build). Replace both bytes with `90 90` (two NOPs), which keeps the length. A wrong key is still refused: the `je` after the first `strcmp` still sends it to "Unknown key." |
| Lab 5A | `secs = diameter * 5 + 90`, then `secs += i * 15` for `i` from 1 to the toppings, capped at 600. 30 cm with 4 toppings: `390`; 40 cm with 8: `600` ([walkthrough](../../lab/solutions/ch05/labs.md#lab-5a-the-pizza-ovens-bake-timer)) |
| Lab 5B | `HFCG`: four letters A to H, each zone's area larger than the last, areas adding up to 66 ([walkthrough](../../lab/solutions/ch05/labs.md#lab-5b-the-robot-vacuums-secret-route)) |
| Beyond | See [lab/solutions/ch05/extra-credit.md](../../lab/solutions/ch05/extra-credit.md) |

Exercise 5.4's trace, with values in hex and `?` for a value left over from before:

| Instruction | RIP | RSP | RCX | RDX | R8 | RAX | Top of stack |
| --- | --- | --- | --- | --- | --- | --- | --- |
| (start) | `140001540` | `14FE20` | ? | ? | ? | ? | ? |
| `mov r8d, 5` | `140001546` | `14FE20` | ? | ? | `5` | ? | ? |
| `mov edx, 4` | `14000154b` | `14FE20` | ? | `4` | `5` | ? | ? |
| `mov ecx, 3` | `140001550` | `14FE20` | `3` | `4` | `5` | ? | ? |
| `call mul_add` | `140001520` | `14FE18` | `3` | `4` | `5` | ? | `140001555` |
| `mov eax, ecx` | `140001522` | `14FE18` | `3` | `4` | `5` | `3` | `140001555` |
| `imul eax, edx` | `140001525` | `14FE18` | `3` | `4` | `5` | `C` | `140001555` |
| `add eax, r8d` | `140001528` | `14FE18` | `3` | `4` | `5` | `11` | `140001555` |
| `ret` | `140001555` | `14FE20` | `3` | `4` | `5` | `11` | ? |

Exercise 5.5, `sample`'s `main` with the C it comes from:

```
1400014d4: push   rbp                               ; prologue
1400014d5: mov    rbp,rsp
1400014d8: sub    rsp,0x70                          ; 0x70 = 112 bytes for locals and calls
1400014dc: call   0x1400016c0                       ; __main
1400014e1: lea    rax,[rip+0x7b18]  # 0x140009000   ; 0x1400014e8 + 0x7b18: "Config line: "
1400014e8: mov    rcx,rax
1400014eb: call   0x140001480                       ; printf("Config line: ")
1400014f0: mov    ecx,0x0
1400014f5: mov    rax,QWORD PTR [rip+0x6bb4]  # 0x1400080b0
1400014fc: call   rax                               ; gets stdin
1400014fe: mov    rdx,rax
140001501: lea    rax,[rbp-0x50]                    ; line
140001505: mov    r8,rdx                            ; 3rd: stdin
140001508: mov    edx,0x40                          ; 2nd: 64 = sizeof line
14000150d: mov    rcx,rax                           ; 1st: line
140001510: call   0x140007b48                       ; fgets(line, 64, stdin)
140001515: test   rax,rax                           ; NULL?
140001518: jne    0x140001524
14000151a: mov    eax,0x2                           ; return 2
14000151f: jmp    0x1400015e7
140001524: lea    rax,[rbp-0x50]
140001528: lea    rdx,[rip+0x7adf]  # 0x14000900e   ; "\r\n"
14000152f: mov    rcx,rax
140001532: call   0x140007bb0                       ; strcspn(line, "\r\n")
140001537: mov    BYTE PTR [rbp+rax*1-0x50],0x0     ; line[n] = 0
14000153c: lea    rax,[rbp-0x50]
140001540: mov    edx,0x3d                          ; '='
140001545: mov    rcx,rax
140001548: call   0x140007ba0                       ; strchr(line, '=')
14000154d: mov    QWORD PTR [rbp-0x8],rax           ; eq = ...
140001551: cmp    QWORD PTR [rbp-0x8],0x0           ; if (!eq)
140001556: jne    0x14000156e
140001558: lea    rax,[rip+0x7ab9]  # 0x140009018   ; "Bad format: expected key=value."
14000155f: mov    rcx,rax
140001562: call   0x140007b90                       ; puts
140001567: mov    eax,0x2                           ; return 2
14000156c: jmp    0x1400015e7
14000156e: mov    rax,QWORD PTR [rbp-0x8]
140001572: mov    BYTE PTR [rax],0x0                ; *eq = 0
140001575: lea    rax,[rbp-0x50]
140001579: lea    rdx,[rip+0x7ab8]  # 0x140009038   ; "channel"
140001580: mov    rcx,rax
140001583: call   0x140007ba8                       ; strcmp(line, "channel")
140001588: test   eax,eax
14000158a: je     0x1400015a2                       ; equal: go on to the value
14000158c: lea    rax,[rip+0x7aad]  # 0x140009040   ; "Unknown key."
140001593: mov    rcx,rax
140001596: call   0x140007b90                       ; puts
14000159b: mov    eax,0x1                           ; return 1
1400015a0: jmp    0x1400015e7
1400015a2: mov    rax,QWORD PTR [rbp-0x8]
1400015a6: add    rax,0x1                           ; eq + 1
1400015aa: lea    rdx,[rip+0x7a9c]  # 0x14000904d   ; "stable"
1400015b1: mov    rcx,rax
1400015b4: call   0x140007ba8                       ; strcmp(eq + 1, "stable")
1400015b9: test   eax,eax
1400015bb: jne    0x1400015d3                       ; differ: rejected
1400015bd: lea    rax,[rip+0x7a90]  # 0x140009054   ; "Config OK: channel is stable."
1400015c4: mov    rcx,rax
1400015c7: call   0x140007b90                       ; puts
1400015cc: mov    eax,0x0                           ; return 0
1400015d1: jmp    0x1400015e7
1400015d3: lea    rax,[rip+0x7a98]  # 0x140009072   ; "Config rejected."
1400015da: mov    rcx,rax
1400015dd: call   0x140007b90                       ; puts
1400015e2: mov    eax,0x1                           ; return 1
1400015e7: add    rsp,0x70                          ; epilogue
1400015eb: pop    rbp
1400015ec: ret
```

The `if (!eq)` check is a `cmp` with 0 rather than a `test`, because GCC at `-O0` compares the saved local in memory. Both `strcmp` calls go to the same stub, `0x140007ba8`, and all four `puts` calls go to `0x140007b90`.

## Key takeaways

A study guide for this chapter. Read it before you move on, and come back to it when a later chapter builds on this one.

### What's important

- **Intel syntax puts the destination first.** Read the comma as "gets": `add eax, ecx` means EAX gets EAX + ECX. AT&T syntax puts the source first and adds `%` and `$`.
- **Operand sizes must match.** A register name sets its own size. For memory, a size keyword such as `byte ptr` or `dword ptr` does.
- **Memory operands.** Square brackets mean "the memory at this address", built as `[base + index*scale + displacement]`. A scale is often an element size, and a fixed displacement on a pointer is often a struct field.
- **C to assembly, one step at a time.** At `-O0`, every local variable has a slot in the stack frame, such as `[rbp-0x4]`, and code loads it into a register to work on it. Compiler output is representative, not guaranteed: it varies with the compiler, its version, the optimization level and the target.
- **A call in four moves.** Arguments go in RCX, RDX, R8 and R9. `call` pushes the return address and jumps. The callee leaves its result in RAX (EAX for an `int`). `ret` pops the return address into RIP.
- **`lea` reads no memory.** It puts the address itself in the destination, which is `&buf` in C. Compilers also use it for plain arithmetic.
- **RIP-relative addressing.** 64-bit code reaches globals and strings as `[rip+disp]`, counted from the next instruction. This works wherever Windows loads the program.
- **Signed and unsigned show in the instructions.** `movsx` and `sar` keep the sign; `movzx` and `shr` fill with zeros. `cdqe` widens a signed `int` before it is used as an index.
- **The jump is the opposite of the `if`.** The compiler jumps past the "then" block when the condition is false. So `== 0` in C often becomes `jnz` in assembly.
- **A patch is a small edit to the right bytes.** Knowing which jump to change, and keeping the same length, is most of the work.

### What's useful

- **Disassemble in Intel syntax.** `objdump -d -M intel program.exe > ~/scratch/name.dis` saves a listing you can `grep`. Add `--no-show-raw-insn` to hide the machine-code bytes.
- **Find code from a string address.** `objdump` adds a comment such as `# 0x140009000` to each RIP-relative `lea`. `grep` for the string's address to reach the code that uses it.
- **Read arguments before a `call`.** Look at what goes into RCX, RDX, R8 and R9 right before it. A string argument is often `lea rax, [string]`, then `mov rcx, rax`.
- **The `-O0` frame.** The prologue is `push rbp`, `mov rbp, rsp`, `sub rsp, N`. The epilogue is `add rsp, N` and `pop rbp`, or `leave`, then `ret`.
- **Return values.** `mov eax, N` right before a jump to the epilogue means `return N`.
- **Predict, then check.** For C you know, write down the assembly you expect, then compile with `gcc -O0 -c` and compare with `objdump -d -M intel --no-show-raw-insn`. Change one thing and predict again.
- **Compiler idioms.** The [compiler idioms](../idioms.md) reference lists the patterns you meet again and again, what each usually means, and the chapter that teaches it.
- **Follow a `call` into your own code.** `grep -A40 "^   <address>:"` on a saved listing prints the function a `call` goes to. Name its arguments from the slots where it saves ECX and EDX.
- **Spot MinGW's `main`.** An `-O0` `main` starts by calling `__main`. Seeing that call early is a hint you are in `main`.
- **Note Atlas.** Paste listings beside your C in **Listings**, and record patches in **Patch plans**. The **Tools** page has **RIP-relative target** and **Jump decoder and patches**.

### The context

This chapter puts the registers, flags and jumps of [Chapter 4](04-registers-flags-and-jumps.md) together into whole functions, starting from small C functions you can read ([Chapter 0](00-a-c-refresher.md) refreshes the C), and finds the strings from [Chapter 3](03-numbers-bytes-and-text.md) in code. The decompiler does most of this for you, but not always correctly, and x64dbg shows only assembly. From [Chapter 7](07-first-steps-in-ghidra.md) on you often look past the decompiler. [Chapter 6](06-a-program-in-memory.md) maps addresses to file offsets so you can make a patch, [Chapter 10](10-the-stack-and-calling-convention.md) explains the frame and calls, and [Chapter 15](15-branches-loops-and-switches.md) adds loops and `switch` without the decompiler.

**If you remember one thing:** find a function from a string, then read it check by check, turning each `call`, `test` and jump back into C.

Next: [Chapter 6: A program in memory](06-a-program-in-memory.md)
