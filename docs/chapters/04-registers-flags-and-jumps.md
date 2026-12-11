# Chapter 4: Registers, flags and jumps

This chapter covers the CPU's own storage: the general-purpose registers, their smaller parts, the instruction pointer, and the flags that decide every branch. You will see how a few lines of C become register work, run tiny assembly functions to watch a register change piece by piece, and predict which way a compare and jump will go before you check it.

Almost every check a reverser cares about ends in a compare and a conditional jump. In [Chapter 8](08-first-steps-in-x64dbg.md) you will read RCX, RDX and RAX at a `call` in x64dbg and flip ZF to change a branch. Knowing which flag each jump reads, and whether it compares signed or unsigned values, is what makes that work.

**Time:** about 1.5 hours (20 minutes reading, 70 minutes hands-on), plus about an hour of labs. **Before this chapter:** [Chapter 3](03-numbers-bytes-and-text.md). **Programs:** `bin/ch02/sample.exe` from Chapter 2, small programs you write in `~/scratch`, and the two lab programs in `lab/ch04`, built with `make ch04`.

The exercises run in the Devkit shell. Two of them use a few lines of assembly in a `.s` file, which `gcc` assembles and links with a small C program. You don't need to know assembly yet: each file is given in full, and you change only the line the step names.

## Why am I learning this?

Compiled code does its work in registers. The variable names are gone, so registers are where you follow arguments, calculations and return values. In a debugger, RCX and RDX at a `call` show what a function receives, and RAX shows what it returns.

Every check a program makes, such as a password compare, ends in flags and a conditional jump. Once you know which flag each jump reads, you can predict a branch before you run it, and change it in a debugger.

**New terms:** [register](../glossary.md#register), [sub-register](../glossary.md#sub-register), [volatile register](../glossary.md#volatile-register), [RIP](../glossary.md#rip), [RSP](../glossary.md#rsp), [RBP](../glossary.md#rbp), [RFLAGS](../glossary.md#rflags), [zero flag](../glossary.md#zero-flag), [conditional jump](../glossary.md#conditional-jump), [fall through](../glossary.md#fall-through)

## Warm-up

Two questions on earlier chapters that this one builds on. Answer them from memory before you look anything up: the effort of recalling is what makes it stick, and a miss shows you what to look back at first. [How to study with this course](../how-to-study.md) explains why.

<details><summary>Quiz: How many hex digits does one byte take?</summary>

Answer: 2

One hex digit is four bits, so a byte (eight bits) is always two hex digits, from `00` to `FF`. Look back: [Chapter 3](03-numbers-bytes-and-text.md).

</details>

<details><summary>Quiz: How many bytes is a dword?</summary>

Answer: 4

A byte is 1, a word 2, a dword 4 and a qword 8 bytes. Look back: [Chapter 3](03-numbers-bytes-and-text.md).

</details>

## What a register is

A **register** is a small storage slot inside the CPU. An x86-64 CPU has 16 general-purpose registers of 64 bits (8 bytes) each. Instructions work on registers far faster than on memory, so compiled code loads values into registers, works on them, and stores the results back.

Registers have no type. A register holds 64 bits, and the instruction that uses it decides whether they are a number, a character or an address.

## The 16 general-purpose registers

The names are historical, and most registers can hold anything. Compiled code still follows conventions, mostly set by the **Windows x64 calling convention**: the rules for how functions pass arguments and results. [Chapter 10](10-the-stack-and-calling-convention.md) covers it in full.

| Register | Usual role in Windows x64 code | Kept across calls? |
| --- | --- | --- |
| RAX | Return value of a function; scratch work | No |
| RBX | General use | Yes |
| RCX | 1st argument | No |
| RDX | 2nd argument; high half of a multiply or divide | No |
| RSI | General use (on Linux it is an argument; not on Windows) | Yes |
| RDI | General use (on Linux it is an argument; not on Windows) | Yes |
| RBP | Frame pointer at `-O0`; general use at `-O2` | Yes |
| RSP | Stack pointer: the address of the top of the stack | Yes |
| R8 | 3rd argument | No |
| R9 | 4th argument | No |
| R10, R11 | Scratch | No |
| R12 to R15 | General use | Yes |

"Kept across calls" says whether a function must preserve the register for its caller. Registers marked No are **volatile**: any call may change them, so the caller can't rely on them afterwards. Registers marked Yes are **nonvolatile**: a function that uses one saves it first, usually with `push`, and restores it before it returns.

This is why, in [Chapter 8](08-first-steps-in-x64dbg.md), you pause on a `call` and read RCX and RDX: they hold the first two arguments. After the call returns, RAX holds the result.

## Sub-registers

Each register can also be used in smaller pieces. Writing to a piece uses the low part of the full register; they are not separate storage.

```
 bit 63                          32 31            16 15      8 7       0
+----------------------------------+----------------+---------+---------+
|                              RAX (64 bits)                            |
+----------------------------------+----------------+---------+---------+
                                   |          EAX (32 bits)             |
                                   +----------------+---------+---------+
                                                    |    AX (16 bits)   |
                                                    +---------+---------+
                                                    | AH (8)  | AL (8)  |
                                                    +---------+---------+
```

| 64-bit | 32-bit | 16-bit | High 8 bits of the 16 | Low 8 bits |
| --- | --- | --- | --- | --- |
| RAX | EAX | AX | AH | AL |
| RBX | EBX | BX | BH | BL |
| RCX | ECX | CX | CH | CL |
| RDX | EDX | DX | DH | DL |
| RSI | ESI | SI | | SIL |
| RDI | EDI | DI | | DIL |
| RBP | EBP | BP | | BPL |
| RSP | ESP | SP | | SPL |
| R8 | R8D | R8W | | R8B |
| R9 to R15 | R9D to R15D | R9W to R15W | | R9B to R15B |

The R8 to R15 pieces end in D (dword), W (word) and B (byte). Intel's manuals also call the byte piece R8L. Only the first four registers have a high-byte piece like AH.

Compiled code uses the 32-bit pieces all the time, because `int` is 32 bits. So an `int` argument arrives in ECX, not RCX, and an `int` result comes back in EAX.

<details><summary>Quiz: Which register is the low 8 bits of RCX?</summary>

- [ ] CH
- [x] CL
- [ ] CX
- [ ] ECX

ECX is the low 32 bits, CX the low 16, CL the low 8 and CH bits 8 to 15.

</details>

## From C to registers

Here is a first look at how C becomes register work. Take three lines of C:

```c
int a = 5;
int b = 10;
int result = a + b;
```

A compiler that keeps all three variables in registers could turn them into this:

```
mov  eax, 5        ; a lives in EAX
mov  ecx, 10       ; b lives in ECX
add  eax, ecx      ; EAX = EAX + ECX: result, in the same register as a
```

Read the comma as "gets": `mov eax, 5` means EAX gets 5. Here are the two registers after each line. A `?` is whatever the register held before.

| After | RAX | RCX |
| --- | --- | --- |
| (start) | `?` | `?` |
| `mov eax, 5` | `0x0000000000000005` | `?` |
| `mov ecx, 10` | `0x0000000000000005` | `0x000000000000000A` |
| `add eax, ecx` | `0x000000000000000F` | `0x000000000000000A` |

Three things to notice. The variables have no names any more, only registers. `result` reuses `a`'s register, because `a` is not needed after the add. And each `mov` to a 32-bit piece clears the top half of the full register, as the next section explains.

This listing is representative, not guaranteed. Real output varies with the compiler, its version, the optimization level and the target. At `-O0`, GCC keeps each variable in memory on the stack and loads it into a register to work on it. At `-O2`, it adds 5 and 10 itself and writes `mov eax, 15`. [Chapter 5](05-reading-assembly.md) compares C with real compiler output, step by step.

## Writing a piece: what happens to the rest

The rule differs by size, and it matters when you read register values in x64dbg:

- Writing a **32-bit** register sets the top 32 bits of the full register to zero.
- Writing an **8-bit or 16-bit** register leaves the other bits unchanged.

Start with RAX = `0x1122334455667788` and run each line on its own:

```
mov eax, 0xAABBCCDD    ; RAX = 0x00000000AABBCCDD  (top half zeroed)
mov ax,  0x1234        ; RAX = 0x1122334455661234  (rest unchanged)
mov al,  0xFF          ; RAX = 0x11223344556677FF  (rest unchanged)
mov ah,  0x00          ; RAX = 0x1122334455660088  (only bits 8 to 15 change)
```

So `mov ecx, 1` sets all of RCX to 1, and `xor eax, eax` clears all of RAX. Compilers use the 32-bit forms for this because their encodings are shorter.

Tools sometimes report the full register when an instruction names a piece. In a Ghidra script, `getRegister(0)` on `MOV EDX,0xe` returns `RDX`, as you see in [Chapter 23](23-ghidra-scripting.md). x64dbg's register pane lists the full 64-bit registers, so for an `int` read only the low 8 hex digits.

<details><summary>Quiz: RAX holds `0x1122334455667788`. After `mov eax, 1`, what does RAX hold?</summary>

- [ ] `0x1122334400000001`
- [x] `0x0000000000000001`
- [ ] `0x1122334455667701`

Writing a 32-bit register clears the top 32 bits of the 64-bit register. Writing an 8-bit or 16-bit piece (`mov al, 1`) would leave the rest unchanged.

</details>

## Exercise 4.1: Write a piece, read the whole (15 min)

You will check the four lines above on a real CPU. The assembly function `piece` sets RAX, runs one more `mov`, and returns RAX to C, which prints it.

1. Create the two files:

   ```bash
   mkdir -p ~/scratch && cd ~/scratch
   cat > pieces.s <<'EOF'
           .intel_syntax noprefix
           .text
           .globl  piece
   piece:
           mov     rax, 0x1122334455667788
           mov     eax, 0xAABBCCDD
           ret
   EOF
   cat > pieces.c <<'EOF'
   #include <stdio.h>

   unsigned long long piece(void);

   int main(void) {
       printf("RAX = 0x%016llx\n", piece());
       return 0;
   }
   EOF
   gcc pieces.c pieces.s -o pieces.exe
   ./pieces.exe
   ```

2. Change the second `mov` line in `pieces.s` to `mov ax, 0x1234`, rebuild with the same `gcc` line, and run it again. Predict the result before each run.
3. Repeat with `mov al, 0xFF`, then `mov ah, 0x00`.
4. Look at what the assembler made of your function: `objdump -d -M intel pieces.exe | grep -A4 "<piece>:"`.

**What you should see.** The four runs print the four values in the comments above, such as `RAX = 0x00000000aabbccdd` for the first. In Step 4, `objdump` shows the first line as `movabs rax,0x1122334455667788`: `movabs` is its name for a `mov` with a full 64-bit number.

**If it doesn't match.**

- "undefined reference to `piece`" means the `.globl piece` line or the `piece:` label is missing or misspelled.
- An error such as "operand type mismatch" or "invalid instruction suffix" usually means the `.intel_syntax noprefix` line is missing. Without it the assembler expects AT&T syntax, which [Chapter 5](05-reading-assembly.md) describes.

**Why it matters.** In x64dbg you often see RAX hold a large value after a function returns an `int`. Only EAX, the low 8 hex digits, is the result.

## RIP, the instruction pointer

**RIP** holds the address of the next instruction the CPU will run. You can't write it with `mov`. It changes on its own after each instruction, and `jmp`, conditional jumps, `call` and `ret` set it to a new address.

In x64dbg, the highlighted line in the disassembly is the instruction at RIP: it has not run yet. Right-clicking a line and choosing "Set New Origin Here" moves RIP there, which skips or repeats code.

Code can also address memory relative to RIP. [Chapter 5](05-reading-assembly.md#rip-relative-addressing) explains how that works and why Ghidra shows those addresses as absolute ones.

## RSP and RBP

**RSP** is the **stack pointer**. It holds the address of the top of the stack, the memory area where functions keep return addresses, saved registers and local variables. `push`, `pop`, `call` and `ret` move it.

**RBP** is the **frame pointer** in `-O0` code. Each function sets RBP once at its start, then reaches its locals at fixed offsets such as `[rbp-0x40]`. At `-O2` it is often an ordinary register. [Chapter 10](10-the-stack-and-calling-convention.md) covers both in detail, and [Chapter 6](06-a-program-in-memory.md#the-stack) shows where the stack sits.

## RFLAGS

**RFLAGS** is a special register whose bits, the **flags**, describe the result of the last arithmetic or logic instruction. Conditional jumps read them. Four matter most:

| Flag | Name | Set to 1 when the result... |
| --- | --- | --- |
| ZF | Zero flag | is zero |
| SF | Sign flag | has its top bit set (is negative, read as signed) |
| CF | Carry flag | carried out of or borrowed past the top bit (unsigned overflow) |
| OF | Overflow flag | doesn't fit as a signed number (signed overflow) |

There are others, such as PF, AF, DF and TF; you will rarely need them. x64dbg shows each flag as 0 or 1 below the registers.

Not every instruction changes the flags. This table covers the common ones:

| Instructions | Effect on the flags |
| --- | --- |
| `add`, `sub`, `cmp`, `neg` | Set ZF, SF, CF and OF from the result |
| `inc`, `dec` | Set ZF, SF and OF; leave CF unchanged |
| `and`, `or`, `xor`, `test` | Set ZF and SF; clear CF and OF to 0 |
| `shl`, `shr`, `sar` | CF gets the last bit shifted out; ZF and SF from the result (a shift by 0 changes nothing) |
| `imul`, `mul` | Set CF and OF if the full result didn't fit; ZF and SF are undefined |
| `div`, `idiv` | All four undefined |
| `mov`, `lea`, `push`, `pop`, `not`, `movzx`, `movsx`, `jmp`, `call`, `ret` | No change |

"Undefined" means the CPU may leave any value there, so code never relies on it.

## cmp, test and conditional jumps

A branch in compiled code is almost always two instructions: one that sets the flags and a **conditional jump** that reads them.

- `cmp a, b` subtracts b from a, sets the flags, and throws the result away. Neither operand changes.
- `test a, b` ANDs a and b, sets the flags, and throws the result away. `test eax, eax` is the usual way to ask "is EAX zero?" ZF is 1 only if EAX is zero.

**Understand.** The two instructions talk only through the flags:

```
cmp  eax, 5        computes EAX - 5, keeps only the flags
       |
       v
   ZF  SF  CF  OF  (in RFLAGS)
       |
       v
je   success       reads ZF: jumps if ZF = 1, falls through if ZF = 0
```

A conditional jump goes to its target if its condition holds. Otherwise it **falls through** to the next instruction. After `cmp a, b`, the common jumps mean:

| Jump | Also written | Jumps if | Flags it reads | Kind |
| --- | --- | --- | --- | --- |
| `je` | `jz` | a == b (result zero) | ZF = 1 | Either |
| `jne` | `jnz` | a != b | ZF = 0 | Either |
| `jl` | `jnge` | a < b | SF ≠ OF | Signed |
| `jle` | `jng` | a <= b | ZF = 1 or SF ≠ OF | Signed |
| `jg` | `jnle` | a > b | ZF = 0 and SF = OF | Signed |
| `jge` | `jnl` | a >= b | SF = OF | Signed |
| `jb` | `jc`, `jnae` | a < b | CF = 1 | Unsigned |
| `jbe` | `jna` | a <= b | CF = 1 or ZF = 1 | Unsigned |
| `ja` | `jnbe` | a > b | CF = 0 and ZF = 0 | Unsigned |
| `jae` | `jnb`, `jnc` | a >= b | CF = 0 | Unsigned |
| `js` | | result negative | SF = 1 | Signed |
| `jns` | | result not negative | SF = 0 | Signed |

The names in each row are the same instruction. Tools pick different ones: Ghidra writes `JZ` and `JNZ`, and x64dbg and `objdump` write `je` and `jne`. Remember "less/greater" for signed and "below/above" for unsigned.

The signed or unsigned choice comes from the C types. Suppose EAX is `0xFFFFFFFF` and EBX is 1, and the code runs `cmp eax, ebx`:

- Read as signed, EAX is -1, which is less than 1. `jl` jumps; `jg` doesn't.
- Read as unsigned, EAX is 4,294,967,295, which is above 1. `ja` jumps; `jb` doesn't.

So the jump tells you the type: `jl` or `jg` after a compare means the variables are signed, like `int`. `jb` or `ja` means unsigned, like `unsigned int`, `size_t` or a pointer.

**Observe.** Here is one compare and jump, run twice: once with EAX = 5 and once with EAX = 4.

```
        cmp  eax, 5
        je   success
        ...              ; fall-through: the "not equal" code
success:
        ...              ; the "equal" code
```

| Step | EAX = 5 | EAX = 4 |
| --- | --- | --- |
| `cmp eax, 5` computes | 5 − 5 = 0 | 4 − 5 = −1, which is `0xFFFFFFFF` |
| ZF | 1: the result is zero | 0 |
| SF | 0 | 1: the top bit is set |
| CF | 0: no borrow | 1: 4 is below 5, so the unsigned subtraction borrowed |
| OF | 0 | 0: −1 fits as a signed number |
| EAX afterwards | 5: `cmp` changes no register | 4 |
| `je success` reads ZF | ZF = 1: jumps to `success` | ZF = 0: falls through |

With EAX = 4, other jumps would go too: `jne` (ZF = 0), `jl` (SF ≠ OF) and `jb` (CF = 1). All three agree that 4 is less than 5, because both values are small and positive. They disagree only when a value has its top bit set.

**Practice.** Exercise 4.2 gives you values and a jump; you predict the flags and whether it jumps. **Apply.** Exercise 4.5 asks the same questions about two real jumps in `sample`, with no table to guide you.

Compilers often reverse the condition: they jump past the "then" block when the `if` is false. [Chapter 15](15-branches-loops-and-switches.md) shows how `if`, loops and `switch` turn into these jumps.

<details><summary>Quiz: `cmp eax, 5` is followed by `jl`. EAX holds -1. Does it jump?</summary>

- [x] Yes
- [ ] No

`jl` is a signed jump, and -1 is less than 5. The unsigned `jb` would not jump: as unsigned, 0xFFFFFFFF is larger than 5. The jump's name tells you how the values are meant.

</details>

## Exercise 4.2: Predict the jump (10 min)

This is a paper exercise. Each row gives register values, a compare and a jump. For each row, write down the flags the jump reads, then "taken" or "not taken". Predict every row before you check any.

| Row | Values | Instructions | Jump |
| --- | --- | --- | --- |
| a | EAX = 7 | `cmp eax, 7` | `jne` |
| b | EAX = 3 | `cmp eax, 10` | `jl` |
| c | EAX = 10 | `cmp eax, 10` | `jg` |
| d | EAX = 10 | `cmp eax, 10` | `jge` |
| e | EAX = 0 | `test eax, eax` | `je` |
| f | ECX = 200 | `cmp ecx, 100` | `jbe` |
| g | EAX = `0xFFFFFFFF`, EBX = 2 | `cmp eax, ebx` | `jl` |
| h | EAX = `0xFFFFFFFF`, EBX = 2 | `cmp eax, ebx` | `jb` |
| i | EAX = `0x80000000` | `cmp eax, 1` | `jg` |
| j | EAX = `0x80000000` | `cmp eax, 1` | `ja` |
| k | EAX = `0xFFFFFFFE`, EDX = `0xFFFFFFFF` | `cmp eax, edx` | `jl`, then `jb` |

1. Work out each row on paper. For the signed jumps, read the values as signed numbers first; for the unsigned ones, as unsigned. Use the tables above for which flags each jump reads.
2. Check each row with the Note Atlas's **Flags and jumps** tool on the **Tools** page: enter the two values and the instruction, and read the jump list.
3. Rows g and h use the same values. Say in one sentence why the answers differ. Then explain why both jumps in row k agree.

**What you should see.** Six of the eleven rows jump; in row k, both jumps do. The answers are in the [Answer key](#answer-key).

**If it doesn't match.** Most wrong answers come from reading `0xFFFFFFFF` or `0x80000000` the wrong way. As a signed `int`, `0xFFFFFFFF` is -1 and `0x80000000` is the most negative value; as unsigned, both are huge. Go back to "Signed and unsigned numbers" in [Chapter 3](03-numbers-bytes-and-text.md#signed-and-unsigned-numbers).

**Why it matters.** In a debugger you see the register values at a jump. Predicting the jump from them, before you press a key, is how you check that you understand the code.

## Exercise 4.3: Watch the flags (20 min)

The assembly function `flags_after_cmp(a, b)` runs `cmp ecx, edx` on its two `int` arguments. Then it copies RFLAGS into RAX with `pushfq` and `pop rax`, and returns it. The C program picks out CF (bit 0), ZF (bit 6), SF (bit 7) and OF (bit 11).

1. Create the files and build:

   ```bash
   cd ~/scratch
   cat > flags.s <<'EOF'
           .intel_syntax noprefix
           .text
           .globl  flags_after_cmp
   flags_after_cmp:
           cmp     ecx, edx
           pushfq
           pop     rax
           ret
   EOF
   cat > flags.c <<'EOF'
   #include <stdio.h>

   unsigned long long flags_after_cmp(int a, int b);

   static void show(int a, int b) {
       unsigned long long f = flags_after_cmp(a, b);
       printf("cmp %11d, %11d:  CF=%d ZF=%d SF=%d OF=%d\n", a, b,
              (int)(f & 1), (int)((f >> 6) & 1), (int)((f >> 7) & 1), (int)((f >> 11) & 1));
   }

   int main(void) {
       show(5, 5);
       show(3, 7);
       show(7, 3);
       show(-1, 1);
       show(1, -1);
       show(-2147483647 - 1, 1);
       return 0;
   }
   EOF
   gcc flags.c flags.s -o flags.exe
   ```

   The first argument arrives in ECX and the second in EDX, as the register table says.

2. Before you run it, predict the four flags for each line. `cmp` computes a − b; work out the 32-bit result, then ask if it is zero, if its top bit is set, if the unsigned subtraction borrowed, and if the signed result fits.
3. Run `./flags.exe` and compare.
4. For each line, use the jump table to say whether `jl` and `jb` would jump. Find the two lines where they disagree, and explain why with the values read as unsigned.

**What you should see.** One line per call, such as `cmp           5,           5:  CF=0 ZF=1 SF=0 OF=0` for the first. The full output is in the [Answer key](#answer-key).

**If it doesn't match.** If every line shows the same flags, check the `cmp ecx, edx` line: comparing a register with itself always gives ZF = 1.

**Why it matters.** `-1` compared with `1` is "less" for `jl` but "above" for `jb`. When you meet a jump in a listing, this is how you work out which inputs take it.

## Exercise 4.4: Signed or unsigned? (15 min)

You will compile the same `if` with signed and unsigned arguments, and read the jump the compiler chose.

1. Create the file and compile it to an object file. `-c` stops before linking, so the functions keep their names and start at address 0:

   ```bash
   cd ~/scratch
   cat > compare.c <<'EOF'
   int less_signed(int a, int b) {
       if (a < b)
           return 1;
       return 0;
   }

   int less_unsigned(unsigned int a, unsigned int b) {
       if (a < b)
           return 1;
       return 0;
   }

   int is_zero(int x) {
       if (x == 0)
           return 1;
       return 0;
   }
   EOF
   gcc -O0 -c compare.c -o compare.o
   objdump -d -M intel compare.o
   ```

2. In each function, find the `cmp` and the conditional jump after it. Which jump does each function use?
3. Each `if` tests "less than" or "equal", but the jumps test something else. Say what each jump really tests, and where it goes.
4. Change `a < b` in `less_unsigned` to `a <= b`, rebuild and disassemble again. Which way round are the operands of `cmp` now, and which jump follows? Check that it skips `return 1` exactly when a > b.

**What you should see.** Each function starts by storing ECX and EDX in its stack frame, which [Chapter 10](10-the-stack-and-calling-convention.md) explains. Then comes a load, a compare and the jump. For `less_signed`, a MinGW GCC 13 build shows this:

```
   a:	8b 45 10             	mov    eax,DWORD PTR [rbp+0x10]
   d:	3b 45 18             	cmp    eax,DWORD PTR [rbp+0x18]
  10:	7d 07                	jge    19 <less_signed+0x19>
  12:	b8 01 00 00 00       	mov    eax,0x1
```

**If it doesn't match.** Another GCC version may use different offsets, or put the compare the other way round with the opposite jump (`cmp` of b with a, then `jle`). The kind of jump, signed or unsigned, does not change.

**Why it matters.** Ghidra's decompiler picks `int` or `uint` from these jumps. When it guesses wrong, the jump in the Listing tells you the truth.

## Flipping ZF to take the other branch

At `-O0`, the checks in [Chapters 7 to 9](07-first-steps-in-ghidra.md) follow the same shape: a call, then `test eax, eax`, then `jne` or `je`. For a string check, the code looks like this:

```
call  strcmp
test  eax, eax         ; ZF = 1 if strcmp returned 0 (strings equal)
jne   <denied>         ; jumps if ZF = 0 (strings differ)
```

With a wrong password, `strcmp` returns a nonzero value, so `test` sets ZF to 0 and `jne` jumps to the "denied" code. If you pause on the `jne` in x64dbg and double-click ZF to make it 1, the jump falls through to the "granted" code instead.

Flipping a flag changes one run only. To make the change permanent, you patch the jump itself, as in Exercise 9.3 in [Chapter 9](09-capstone-solve-and-patch-ex3.md). Setting RAX to 0 after `IsDebuggerPresent` works the same way: it changes what `test eax, eax` sees.

## Exercise 4.5: The branches in sample (15 min)

`sample` from Chapter 2 has this shape twice. You will find both checks without a debugger and work out each jump from the flags.

1. Save the disassembly of `sample` to a file. `-M intel` asks for the syntax this course uses:

   ```bash
   objdump -d -M intel bin/ch02/sample.exe > ~/scratch/sample.dis
   ```

2. `objdump` adds a comment with the address that each `lea rdx,[rip+...]` loads. Search for the addresses of `channel` and `stable` that you wrote down in [Exercise 3.4](03-numbers-bytes-and-text.md#exercise-34-strings-in-samples-read-only-data-15-min). Replace the addresses below with yours:

   ```bash
   grep -A4 "# 0x140009038" ~/scratch/sample.dis
   grep -A4 "# 0x14000904d" ~/scratch/sample.dis
   ```

3. Each search shows a `call` (to `strcmp`), `test eax,eax` and a jump. For each check, write down the jump and its target.
4. For the input `channel=beta`, say what each `strcmp` returns (zero or not), the value of ZF after each `test`, and whether each jump is taken.
5. Which flag would you flip, at which jump, to make `channel=beta` print "Config OK: channel is stable."?

**What you should see.** From a MinGW GCC 13 build (your addresses differ):

```
   140001579:	48 8d 15 b8 7a 00 00 	lea    rdx,[rip+0x7ab8]        # 0x140009038
   140001580:	48 89 c1             	mov    rcx,rax
   140001583:	e8 20 66 00 00       	call   0x140007ba8
   140001588:	85 c0                	test   eax,eax
   14000158a:	74 16                	je     0x1400015a2
```

The second search shows the same five lines for `stable`, ending in a `jne`. Both calls go to the same address, because both call `strcmp`.

**If it doesn't match.** If `grep` prints nothing, the address is wrong. Check it against your own `objdump -s -j .rdata` output, and type it in lower case with `0x` in front.

**Why it matters.** You can predict a branch from the flags before you ever start a debugger. In [Chapter 8](08-first-steps-in-x64dbg.md) you will stop on a jump like this and check your prediction.

## Later: the XMM registers

`float` and `double` values live in another set of registers, XMM0 to XMM15, and their compares set the flags in their own way. [Chapter 13](13-floating-point.md) covers both, when you first meet floating-point code.

## In the Note Atlas

Three new things in the Note Atlas (`Atlas.cmd`) go with this chapter:

- On the **Tools** page: **Sub-registers** shows what writing EAX, AX, AH or AL does to RAX (Exercise 4.1). **Flags and jumps** shows the flags `cmp`, `test`, `sub` or `add` sets for two values, and which jumps are taken (Exercises 4.2 to 4.4). **RFLAGS decoder** splits an RFLAGS value from x64dbg into its flags. The conditional jump table is at the bottom of the page.
- In a program's notes: the **Branches** part. Record each jump that decides something, with what happens on each side; choosing the jump fills in its condition. Record the two branches you find in Exercise 4.5 there.
- In a program's notes: **Control-flow diagrams**. Draw the boxes and arrows of a decision in your own words (Start, Read the input, Compare it, then one arrow per outcome) and give each box its RVA. Explaining the flow is the point; Ghidra's graph view shows every instruction. Before you trust a jump on the Tools page, predict it with the **Practice** card first: it explains which flags decided it.

## Labs

Two labs put this chapter to work on new programs. Build them with `make ch04`.

```bash
make ch04     # builds bin/ch04/elevator.exe and toll.exe
```

Both programs are stripped, like `sample`. You find the code the way you did in Exercise 4.5: a string's address in `.rdata`, then the `lea` that loads it. Don't open the `.c` files in `lab/ch04`; the aim is to read the answer from the jumps.

### Lab 4A: The elevator that goes below zero (30 min)

**Program:** `bin/ch04/elevator.exe`.

A building manager calls you about car 2 in Skyline Tower. Its panel takes floors 0 to 12, but a contractor says he reached the locked service shaft by typing a floor number. The source is lost, so you have only the program.

**Goal:** find which floor numbers unlock the service shaft, and explain why from the jumps that decide it.

**Hand in:** the address of each `cmp` and jump that decides the outcome, and whether each jump is signed or unsigned. Add a table for the inputs 5, 13 and your answer, with the flags each jump reads and whether it is taken. End with one sentence on how the programmer should have written the check.

Record the two jumps in the **Branches** part of the program's notes in the Note Atlas (`Atlas.cmd`), with guided analysis on.

<details><summary>Hint 1</summary>

Run the program with a few ordinary floors and with 13, and write down each message. Then find the addresses of "Floor out of range." and the maintenance message in `.rdata`, as in [Exercise 3.4](03-numbers-bytes-and-text.md#exercise-34-strings-in-samples-read-only-data-15-min).

</details>

<details><summary>Hint 2</summary>

Save the disassembly with `objdump -d -M intel` and `grep -B4` for the address of "Floor out of range.", as in Exercise 4.5. The `cmp` and the jump right above the `lea` decide whether you see that message.

</details>

<details><summary>Hint 3</summary>

Two compares use the same constant, one after the other. Look up the jump after each in the jump table: which column, signed or unsigned, is it in? Write down where each jump goes, and what it skips.

</details>

<details><summary>Hint 4</summary>

For each jump, ask which values make it fall through to the message below it. Then try -1 on paper: it is `0xFFFFFFFF`. Work out the flags of each `cmp`, and read them with each jump's rule. Predict the message before you run it.

</details>

**Done when:** the program prints `Maintenance mode: service shaft unlocked.`, and you predicted it from the two jumps before you ran it.

### Lab 4B: The toll tag that pays nothing (35 min)

**Program:** `bin/ch04/toll.exe`.

Northgate toll plaza reads a 32-bit code from each car's tag; for testing, you type it in hex. The operator has seen the barrier open for tags with no credit on them. Find out which tag codes open the barrier, and why.

**Goal:** list every range of tag codes that opens the barrier, in hex. For the first and last code of each range, give the credit the program sees, in decimal. Then open the barrier with a tag that pays nothing.

Keep your notes in the Note Atlas (`Atlas.cmd`): each deciding jump in **Branches**, and the ranges as answers.

<details><summary>Hint 1</summary>

Two compares decide. Convert their constants to decimal, and check each jump in the jump table. A compare can be one off from the number you expect: `cmp x, 349` and then a jump on "greater" means x >= 350.

</details>

<details><summary>Hint 2</summary>

After the first jump, the program treats the same 32 bits as a signed `int`. Read the codes from `0x80000000` up as signed numbers, as in [Signed and unsigned numbers](03-numbers-bytes-and-text.md#signed-and-unsigned-numbers).

</details>

**Done when:** `toll.exe` prints `Barrier open.` for a tag that pays no toll, and the code right outside each of your ranges is refused.

## Check yourself

1. Which registers hold the first four integer arguments in Windows x64 code? Which holds the return value?
2. RCX is `0xFFFFFFFFFFFFFFFF`. What is RCX after `mov ecx, 5`? What would it be after `mov cl, 5` instead?
3. What is the difference between a volatile and a nonvolatile register? Name two of each.
4. What does `cmp eax, 10` change, apart from the flags?
5. After `test eax, eax`, EAX is 0. What is ZF, and does `jnz` jump?
6. A loop ends with `cmp eax, edx` and `jb` back to the top. Are the values signed or unsigned?
7. EAX is `0xFFFFFFFE` and the code runs `cmp eax, 3`. Does `jg` jump? Does `ja` jump?
8. You are paused on a `je` in x64dbg, and ZF is 0. What happens when you press F8, and what changes if you set ZF to 1 first?
9. EAX is 5, and the code runs `inc eax` right after an instruction that set CF to 1. What is CF after the `inc`?
10. After `mov eax, 5`, `mov ecx, 10` and `add eax, ecx`, the code runs `sub ecx, eax`. What are ECX and RCX, in hex?
11. EAX is 4 and the code runs `cmp eax, 5`. Which of `je`, `jne`, `jl` and `jb` jump?

<details><summary>Answers</summary>

1. RCX, RDX, R8 and R9, in that order (ECX, EDX, R8D and R9D for 32-bit values). The result comes back in RAX (EAX for an `int`).
2. `mov ecx, 5` gives `0x0000000000000005`, because writing a 32-bit register zeroes the top half. `mov cl, 5` gives `0xFFFFFFFFFFFFFF05`, because writing an 8-bit register leaves the rest unchanged.
3. A volatile register may be changed by any call, so the caller can't rely on it afterwards. A nonvolatile one must be the same after a call, so a function that uses it saves and restores it. Volatile: RAX, RCX, RDX, R8 to R11. Nonvolatile: RBX, RBP, RSI, RDI, R12 to R15 (and RSP).
4. Nothing. `cmp` throws away the result of its subtraction; only the flags change.
5. ZF is 1. `jnz` jumps only when ZF is 0, so it falls through.
6. Unsigned. `jb` means "below", the unsigned less-than.
7. As signed, EAX is -2, which is not greater than 3, so `jg` doesn't jump. As unsigned, it is 4,294,967,294, which is above 3, so `ja` jumps.
8. With ZF = 0, `je` doesn't jump and execution falls through to the next instruction. With ZF set to 1, `je` jumps to its target.
9. Still 1. `inc` and `dec` leave CF unchanged; EAX becomes 6, ZF and SF are 0.
10. ECX = 10 − 15 = −5, which is `0xFFFFFFFB`. Writing ECX zeroes the top half, so RCX is `0x00000000FFFFFFFB`.
11. `jne`, `jl` and `jb`. The result is −1, so ZF = 0, SF = 1, OF = 0 and CF = 1; only `je` falls through.

</details>

## Beyond this chapter

These optional challenges go further and get harder in turn. Hints and expected results are in [lab/solutions/ch04/extra-credit.md](../../lab/solutions/ch04/extra-credit.md), which contains spoilers. Work in `~/scratch`.

### 1. test instead of cmp (★)

**Goal:** copy `flags.s` to `test.s`, rename the function, and replace `cmp ecx, edx` with `test ecx, edx`. Call it with the same six pairs.

**Hand in:** the output, and one sentence on which flags `test` never sets, with the rule from the RFLAGS table that explains it.

### 2. A jump in assembly (★★)

**Goal:** write two assembly functions, `below_signed(a, b)` and `below_unsigned(a, b)`, that return 1 in EAX when a < b and 0 otherwise. Use `cmp` and one conditional jump each. Call both from C with the six pairs from Exercise 4.3.

**Hand in:** the two functions and a table of their results. Mark the rows where they disagree.

### 3. inc and the carry flag (★★)

**Goal:** write an assembly function that clears CF with `clc`, sets EAX to `0xFFFFFFFF`, runs `inc eax`, and returns RFLAGS. Then do the same with `add eax, 1` instead of `inc eax`.

**Hand in:** both sets of flags and the value of EAX after each, and one sentence on why compilers can still use `inc` in loops.

## Answer key

Try each exercise before you look here.

| Exercise | Answer |
| --- | --- |
| 4.1 | `0x00000000aabbccdd`, `0x1122334455661234`, `0x11223344556677ff`, `0x1122334455660088` |
| 4.2 | a: ZF = 1, not taken. b: 3 < 10 (SF = 1, OF = 0), taken. c: ZF = 1, so `jg` is not taken. d: SF = OF = 0, taken. e: ZF = 1, taken. f: 200 is above 100 (CF = 0, ZF = 0), not taken. g: as signed, -1 < 2 (SF = 1, OF = 0), taken. h: as unsigned, 4,294,967,295 is not below 2 (CF = 0), not taken. i: `0x80000000` is the most negative `int`, not greater than 1 (SF = 0, OF = 1), not taken. j: as unsigned, 2,147,483,648 is above 1 (CF = 0, ZF = 0), taken. k: both taken: SF = 1, OF = 0 and CF = 1. g and h differ because `0xFFFFFFFF` is -1 signed but the largest value unsigned. In k both values have the top bit set, so -2 < -1 and 4,294,967,294 < 4,294,967,295 give the same answer |
| 4.3 | See the output below. `jl` and `jb` disagree on `-1, 1` (`jl` jumps, `jb` doesn't: as unsigned, -1 is 4,294,967,295) and on `1, -1` (`jb` jumps, `jl` doesn't: 1 is below 4,294,967,295). On `-2147483648, 1` the result overflows, so SF is 0 but OF is 1; SF ≠ OF, so `jl` still jumps correctly |
| 4.4 | `less_signed` uses `jge` and `less_unsigned` uses `jae`: each jumps to the `return 0` code when a < b is false. `is_zero` compares with 0 and uses `jne`, which jumps past `return 1` when x is not zero. With `a <= b`, MinGW GCC 13 swaps the operands: `cmp DWORD PTR [rbp+0x18],eax` computes b − a, and `jb` jumps to `return 0` when b < a, that is, when a > b. Another version may keep `cmp eax, b` and use `ja`; both mean the same |
| 4.5 | The first check (`channel`) ends in `je` to the code after "Unknown key."; the second (`stable`) ends in `jne` to the "Config rejected." code. With `channel=beta`, the first `strcmp` returns 0, so ZF = 1 and `je` jumps past "Unknown key.". The second returns nonzero, so ZF = 0 and `jne` jumps to "Config rejected.". Set ZF to 1 at the second jump (the `jne`) and it falls through to "Config OK" |
| Lab 4A | Any negative floor, such as `-1`: the first check (`jle`) is signed and lets it through, the second (`jbe`) is unsigned and sends it to the service shaft ([walkthrough](../../lab/solutions/ch04/labs.md#lab-4a-the-elevator-that-goes-below-zero)) |
| Lab 4B | Staff tags `ffffff01` to `ffffffff` (credit -255 to -1) open the barrier for free; `15e` to `7fffffff` pay the toll; everything else is refused ([walkthrough](../../lab/solutions/ch04/labs.md#lab-4b-the-toll-tag-that-pays-nothing)) |
| Beyond | See [lab/solutions/ch04/extra-credit.md](../../lab/solutions/ch04/extra-credit.md) |

Exercise 4.3's output:

```
cmp           5,           5:  CF=0 ZF=1 SF=0 OF=0
cmp           3,           7:  CF=1 ZF=0 SF=1 OF=0
cmp           7,           3:  CF=0 ZF=0 SF=0 OF=0
cmp          -1,           1:  CF=0 ZF=0 SF=1 OF=0
cmp           1,          -1:  CF=1 ZF=0 SF=0 OF=0
cmp -2147483648,           1:  CF=0 ZF=0 SF=0 OF=1
```

## Key takeaways

A study guide for this chapter. Read it before you move on, and come back to it when a later chapter builds on this one.

### What's important

- **C variables become registers.** A compiler keeps a variable in a register while it works on it, and names vanish. Real output varies with the compiler, its version and the optimization level.
- **Registers have no type.** x86-64 has 16 general-purpose registers of 64 bits. The instruction that uses one decides whether it holds a number, a character or an address.
- **Arguments and results.** In Windows x64 code, RCX, RDX, R8 and R9 hold the first four arguments, and RAX holds the return value. An `int` uses the 32-bit pieces, such as ECX and EAX.
- **Volatile and nonvolatile.** Any call may change a volatile register, such as RAX, RCX or RDX. A function that uses a nonvolatile one, such as RBX or RSI, saves and restores it.
- **Writing a piece.** Writing a 32-bit register zeroes the top half of the full register. Writing an 8-bit or 16-bit piece leaves the other bits unchanged.
- **RIP, RSP and RBP.** RIP holds the address of the next instruction. RSP points at the top of the stack, and RBP is the frame pointer in `-O0` code.
- **The four flags.** ZF is set when the result is zero, SF when its top bit is set, CF on unsigned overflow and OF on signed overflow.
- **A branch is two instructions.** `cmp` or `test` sets the flags and throws its result away, and no register changes. A conditional jump then reads the flags and jumps or falls through.
- **The jump tells you the type.** "Less" and "greater" (`jl`, `jg`) compare signed values. "Below" and "above" (`jb`, `ja`) compare unsigned ones.

### What's useful

- **Predict before you step.** From the register values at a `cmp`, work out the flags and say which way the jump goes. Then check it, in the Note Atlas or in the debugger.
- **`test eax, eax`.** The usual way to ask "is EAX zero?" ZF is 1 only if EAX is zero, so `je` jumps when it is zero and `jne` when it is not.
- **The check shape.** At `-O0` a check is often `call`, then `test eax, eax`, then `je` or `jne`. Work out each jump from the flags before you start a debugger.
- **Flip a flag in x64dbg.** Pause on the jump and double-click ZF to take the other branch. It changes one run only; patching the jump makes it permanent.
- **Read only EAX for an `int`.** x64dbg's register pane shows full 64-bit registers. For an `int` result, read only the low 8 hex digits.
- **Disassemble your own code.** `gcc -O0 -c file.c -o file.o`, then `objdump -d -M intel file.o`, shows which jump the compiler chose. A `.s` file with `.intel_syntax noprefix` lets you test single instructions.
- **Same jump, different names.** `je` and `jz` are one instruction, as are `jne` and `jnz`. Ghidra writes `JZ` and `JNZ`; x64dbg and `objdump` write `je` and `jne`.
- **Note Atlas.** The **Tools** page has **Sub-registers**, **Flags and jumps** and the **RFLAGS decoder**. Record each deciding jump in the **Branches** part of a program's notes.

### The context

This chapter builds on the signed and unsigned values of [Chapter 3](03-numbers-bytes-and-text.md), and it explains the checks you saw in `sample` in [Chapter 2](02-approaching-an-unknown-program.md). Almost every check a reverser cares about ends in a compare and a conditional jump. [Chapter 5](05-reading-assembly.md) reads whole functions built from these instructions, and in [Chapter 8](08-first-steps-in-x64dbg.md) you read RCX, RDX and RAX at a `call` and flip ZF. [Chapter 9](09-capstone-solve-and-patch-ex3.md) patches a jump, [Chapter 10](10-the-stack-and-calling-convention.md) covers the calling convention in full, [Chapter 13](13-floating-point.md) adds the XMM registers and [Chapter 15](15-branches-loops-and-switches.md) shows how `if`, loops and `switch` become jumps.

**If you remember one thing:** a compare sets the flags, the jump reads them, and the jump's name tells you whether the values are signed or unsigned.

Next: [Chapter 5: Reading assembly](05-reading-assembly.md)
