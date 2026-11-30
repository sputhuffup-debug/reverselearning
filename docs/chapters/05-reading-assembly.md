# Chapter 5: Reading assembly

This chapter teaches you to read x86-64 instructions as Ghidra's Listing, x64dbg's disassembly and `objdump` show them. You will learn the syntax, how memory operands are built, the core instructions, and the patterns that `-O0` code repeats. Then you will turn a short sequence back into C, first in a worked example and then in `sample`'s `main`.

The decompiler does most of this for you, but not always correctly, and x64dbg shows only assembly. From [Chapter 7](07-first-steps-in-ghidra.md) on you will look past the decompiler often, and in [Chapter 15](15-branches-loops-and-switches.md) you read code without it at all.

**Time:** about 1.5 hours (20 minutes reading, 70 minutes hands-on). **Before this chapter:** [Chapter 4](04-registers-flags-and-jumps.md). **Programs:** `bin/ch02/sample.exe` from Chapter 2, and small programs you write in `~/scratch`.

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

1. Save `sample`'s disassembly in Intel syntax, if you haven't already in [Exercise 4.4](04-registers-flags-and-jumps.md#exercise-44-the-branches-in-sample-15-min):

   ```bash
   objdump -d -M intel bin/ch02/sample.exe > ~/scratch/sample.dis
   ```

2. Print the instruction that loads the address of "Config line: ", in both syntaxes. Use the address of the first byte of `.rdata` from [Exercise 3.3](03-numbers-bytes-and-text.md#exercise-33-strings-in-samples-read-only-data-15-min) in place of `0x140009000`:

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

Any part can be missing. Some examples:

| Operand | Address | Typical C |
| --- | --- | --- |
| `[rcx]` | RCX | `*p` |
| `[rbp-0x40]` | RBP − 0x40 | a local variable |
| `[rax+0x8]` | RAX + 8 | `p->field` at offset 8 |
| `[rdx+rax*4]` | RDX + RAX × 4 | `a[i]` for an `int` array |
| `[rbp+rax*1-0x40]` | RBP + RAX − 0x40 | `buf[i]` for a local `char` array |

Ghidra writes the same thing with spaces and explicit signs: `[RBP + RAX*0x1 + -0x40]`. It may also show a local variable's name, such as `RAX=>local_48`. [Chapter 19](19-structs-arrays-and-pointers.md) covers arrays and structs in depth.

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

## Exercise 5.2: Memory operands in your own code (20 min)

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

[Chapter 15](15-branches-loops-and-switches.md) adds the shapes of loops and `switch` statements.

## Exercise 5.3: Read sample's main back to C (30 min)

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

## Exercise 5.4: Plan a patch (10 min)

Question 8 in [Check yourself](#check-yourself) patches the worked example. Do the same for `sample`, on paper.

1. In your listing from Exercise 5.3, find the jump that sends a wrong value to "Config rejected.".
2. Write down its address and its two bytes of machine code, from the middle column of `sample.dis`.
3. Say what bytes you would put there so that every value is accepted, and why the result is still the same length.
4. Would that patch also accept a wrong key, such as `mode=stable`? Explain with the other jumps.

**What you should see.** The jump is the `jne` after the second `strcmp`, two bytes starting with `75`. You will make this patch in a copy of the file in [Chapter 6](06-a-program-in-memory.md#beyond-this-chapter), once you know how addresses map to file offsets.

**Why it matters.** A patch is a small edit to the right bytes. Knowing which jump to change, and to what, is most of the work.

## In the Note Atlas

The Note Atlas (`Atlas.cmd`) gains three things with this chapter:

- **Listings**, in a program's notes: paste a listing beside the C you read back from it, with notes. Exercise 5.3's `main` belongs there.
- **Patch plans**, in a program's notes: the bytes now and the new bytes of each patch. A row turns red if the lengths differ. Record Exercise 5.4's plan there.
- On the **Tools** page: **RIP-relative target** works out where `[rip+disp]` points, and **Jump decoder and patches** decodes a conditional jump's bytes and lists the patches of the same length.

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

</details>

## Beyond this chapter

These optional challenges go further and get harder in turn. Hints and expected results are in [lab/solutions/ch05/extra-credit.md](../../lab/solutions/ch05/extra-credit.md), which contains spoilers. Work in `~/scratch`.

### 1. The compiler's own assembly (★)

**Goal:** run `gcc -O0 -S -masm=intel ops.c` to get `ops.s`, the assembly GCC wrote before assembling it. Compare `set_slot` in `ops.s` with the `objdump` output from Exercise 5.2.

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
| 5.2 | `set_slot`: `cdqe` widens `i`, `lea rdx,[rax*4+0x0]` computes `i * 4`, `add rax,rdx` adds it to `a`, and `mov DWORD PTR [rax],0x7` stores: the address is `a + i*4`. `get_price`: `mov rax,QWORD PTR [rax+0x8]`; `price` is at offset 8 because `id` and `count` take 4 bytes each. `times12`: `add eax,eax`, `add eax,edx` (x × 3), then `shl eax,0x2` (× 4). `load_signed`: `movsx eax,al` extends the sign. `load_unsigned`: `movzx` only. `eighth`: `shr eax,0x3`, because x is unsigned |
| 5.3 | See the annotated listing below |
| 5.4 | The `jne` after the second `strcmp` (`75 16` at `0x1400015bb` in the GCC 13 build). Replace both bytes with `90 90` (two NOPs), which keeps the length. A wrong key is still refused: the `je` after the first `strcmp` still sends it to "Unknown key." |
| Beyond | See [lab/solutions/ch05/extra-credit.md](../../lab/solutions/ch05/extra-credit.md) |

Exercise 5.3, `sample`'s `main` with the C it comes from:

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
- **Spot MinGW's `main`.** An `-O0` `main` starts by calling `__main`. Seeing that call early is a hint you are in `main`.
- **Note Atlas.** Paste listings beside your C in **Listings**, and record patches in **Patch plans**. The **Tools** page has **RIP-relative target** and **Jump decoder and patches**.

### The context

This chapter puts the registers, flags and jumps of [Chapter 4](04-registers-flags-and-jumps.md) together into whole functions, and finds the strings from [Chapter 3](03-numbers-bytes-and-text.md) in code. The decompiler does most of this for you, but not always correctly, and x64dbg shows only assembly. From [Chapter 7](07-first-steps-in-ghidra.md) on you often look past the decompiler. [Chapter 6](06-a-program-in-memory.md) maps addresses to file offsets so you can make a patch, [Chapter 10](10-the-stack-and-calling-convention.md) explains the frame and calls, and [Chapter 15](15-branches-loops-and-switches.md) adds loops and `switch` without the decompiler.

**If you remember one thing:** find a function from a string, then read it check by check, turning each `call`, `test` and jump back into C.

Next: [Chapter 6: A program in memory](06-a-program-in-memory.md)
