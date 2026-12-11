# Chapter 3: Numbers, bytes and text

This chapter shows how numbers, text and raw bytes look inside a program, and how to read them in a hex dump. You will convert between hex, binary and decimal, and read multi-byte values in little-endian order. You will tell signed from unsigned values, follow a pointer by hand through a dump, and undo a simple XOR.

Every later chapter uses this. Addresses, constants, x64dbg's dump pane and the XOR that hides the key in [Chapter 9](09-capstone-solve-and-patch-ex3.md)'s `ex3` are all hex and bytes. Reading them without a calculator makes every other step faster.

**Time:** about 2 hours (35 minutes reading, 85 minutes hands-on), plus 70 minutes of labs. **Before this chapter:** [Chapter 2](02-approaching-an-unknown-program.md). **Programs:** `bin/ch02/sample.exe` from Chapter 2, small programs you write in `~/scratch`, and the labs' programs in `lab/ch03`, built with `make ch03`.

All the exercises run in the Devkit shell (`RE-Portable\Devkit.cmd`), which starts in the repo's `lab` folder. The exercises never change the files in `lab/`; anything you write goes in `~/scratch`, as in Chapter 2.

## Why am I learning this?

Reverse engineering tools show you bytes, not variables. A hex dump, a debugger's memory pane and a string table are all rows of hex. Without this chapter, a value such as `FF FF FF FF` or `2C FE 14 00` means nothing. With it, you can read a number, a negative value, an address or a piece of text straight from the bytes.

This is also how you follow a pointer through memory, and how you recover text that a program hides with XOR. Both come up in almost every debugger session.

**New terms:** [hexadecimal](../glossary.md#hexadecimal), [hex dump](../glossary.md#hex-dump), [little-endian](../glossary.md#endianness), [two's complement](../glossary.md#twos-complement), [sign extension](../glossary.md#sign-extension), [dword](../glossary.md#dword), [dereference](../glossary.md#dereference), [ASCII](../glossary.md#ascii), [wide string](../glossary.md#wide-string), [XOR](../glossary.md#xor), [hex editor](../glossary.md#hex-editor), [data inspector](../glossary.md#data-inspector)

## Warm-up

Two questions on earlier chapters that this one builds on. Answer them from memory before you look anything up: the effort of recalling is what makes it stick, and a miss shows you what to look back at first. [How to study with this course](../how-to-study.md) explains why.

<details><summary>Quiz: You record a new target. What is the next step of the method?</summary>

- [ ] Read the code from the entry point
- [x] Triage: file kind, sections, imports and strings
- [ ] Run it in the debugger

Triage takes minutes and points at the code that matters, so you don't have to read thousands of functions to find it. Look back: [Chapter 2](02-approaching-an-unknown-program.md).

</details>

<details><summary>Quiz: A function calls `strcmp` near the text "Access denied", but you haven't tested anything yet. How do you record that it checks the password?</summary>

- [ ] As known
- [x] As guessed, with the evidence and the cheapest test
- [ ] Not at all until you are sure

Keep known, guessed and checked apart. A guess with its evidence and a test is a hypothesis, and testing it is the next step. Look back: [Chapter 2](02-approaching-an-unknown-program.md).

</details>

## Three ways to write a number

A number is the same value however you write it. Only the notation changes.

- **Decimal** (base 10) uses the digits 0 to 9. It is what people use day to day.
- **Binary** (base 2) uses only 0 and 1. Each digit is a **bit**, the smallest unit a computer stores.
- **Hexadecimal**, or **hex** (base 16), uses 0 to 9 and then A to F for 10 to 15. Hex numbers start with `0x` so you can tell them apart: `0x10` is 16, not ten.

| Decimal | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Hex | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | A | B | C | D | E | F |
| Binary | 0000 | 0001 | 0010 | 0011 | 0100 | 0101 | 0110 | 0111 | 1000 | 1001 | 1010 | 1011 | 1100 | 1101 | 1110 | 1111 |

To convert hex to decimal, multiply each digit by its place value: 1, 16, 256, 4096 and so on. For example, `0xB6` is 11 × 16 + 6 = 182.

To convert hex to binary, replace each hex digit with its four bits from the table. `0xB6` is `1011 0110`. To go back, split the bits into groups of four from the right.

You don't need to do this by hand often. Windows Calculator has a Programmer mode, and in Python, which the kit has in the Devkit shell, `hex(182)` gives `'0xb6'` and `int("b6", 16)` gives `182`. In Ghidra, right-click a number to switch between hex and decimal. The Devkit shell can do it too, as the next exercise shows.

<details><summary>Quiz: What is `0xB6` in decimal?</summary>

Answer: 182

0xB6 is 11 × 16 + 6 = 182. In the Devkit shell, `echo $((0xB6))` checks it.

</details>

## Exercise 3.1: Hex in the shell (10 min)

The Devkit shell's arithmetic understands hex, and its `printf` prints in hex. Work out each answer on paper first, then check it:

```bash
echo $((0xB6))
printf '%x\n' 182
echo $((2#00101010))
printf '0x%X\n' 3405644031
echo $((0x41 ^ 0x20))
printf '%x\n' $((0x41 ^ 0x20))
```

`$(( ))` evaluates a number and prints it in decimal. `printf '%x'` prints a number in hex, and `%X` in capitals. `2#` marks a binary number, and `^` is XOR, which this chapter explains at the end.

**What you should see.** One answer per line: `182`, `b6`, `42`, `0xCAFE00FF`, `97` and `61`.

**If it doesn't match.** "Syntax error" or "command not found" means you are in an ordinary Command Prompt, not the Devkit shell. Open `Devkit.cmd`.

**Why it matters.** You will convert numbers many times a day. A shell is always open, and checking one value takes seconds.

**The same in Python.** The Devkit shell also runs the kit's Python. Type `python` to get its prompt (`>>>`), and try the same conversions:

```python
0xB6              # 182
hex(182)          # '0xb6'
0b00101010        # 42
hex(0x41 ^ 0x20)  # '0x61'
exit()
```

`python -c "print(hex(182))"` runs one line without the prompt. Python's numbers never overflow, which matters later: to copy a 32-bit register, mask with `& 0xFFFFFFFF`. The course uses Python for sums, decoding and keygens from here on.

## Why reverse engineering uses hex

One hex digit is exactly four bits, so one byte is always exactly two hex digits. That makes the bytes inside a value visible. In decimal, 3,405,644,031 tells you nothing; in hex it is `0xCAFE00FF`, and you can see its four bytes `CA`, `FE`, `00` and `FF`.

Addresses, dumps and machine code are all shown in hex. Some values worth knowing on sight:

| Hex | Decimal | Where you see it |
| --- | --- | --- |
| `0xFF` | 255 | The largest byte value |
| `0x100` | 256 | One more than a byte can hold |
| `0x1000` | 4096 | The size of a memory page on Windows |
| `0xFFFF` | 65535 | The largest 2-byte value |
| `0xFFFFFFFF` | 4294967295 | The largest 4-byte value, or -1 (see below) |
| `0x140000000` | | The default image base Ghidra shows for a 64-bit program |

Tools write hex in slightly different ways. Ghidra's instructions use `0x40`, and its data lines use a suffix, such as `40h`. x64dbg's disassembly usually leaves the prefix out, so `sub rsp,60` means `0x60`. `objdump` and `hexdump` leave it out in their byte columns too.

## Bits, bytes and the C types behind them

A **byte** is 8 bits and holds 0 to 255. Memory is a long row of bytes, and each byte has a number called its **address**. Larger values take several bytes in a row.

The x86 names for these sizes come from the 16-bit era, so a **word** is 2 bytes, not 4.

| Name | Bytes | Bits | C types on Windows x64 | Size keyword in assembly |
| --- | --- | --- | --- | --- |
| byte | 1 | 8 | `char`, `unsigned char`, `bool` | `byte ptr` |
| word | 2 | 16 | `short`, `unsigned short`, `wchar_t` | `word ptr` |
| dword (double word) | 4 | 32 | `int`, `unsigned int`, `long`, `float`, `DWORD`, `BOOL` | `dword ptr` |
| qword (quad word) | 8 | 64 | `long long`, `size_t`, `double`, every pointer | `qword ptr` |

Two of these catch people out:

- On 64-bit Windows, `long` is 4 bytes, the same as `int`. On 64-bit Linux it is 8. Use `long long` when you mean 8 bytes.
- Every pointer is 8 bytes, whatever it points to. A `char *` and an `int *` are the same size.

When Ghidra doesn't know a value's type yet, it calls it `undefined1`, `undefined2`, `undefined4` or `undefined8`. The number is the size in bytes. Retyping it (Ctrl+L) is part of the cleanup you do in [Chapter 7](07-first-steps-in-ghidra.md). [Chapter 19](19-structs-arrays-and-pointers.md) covers arrays, structs and pointers built from these types.

## Little-endian byte order

A value of more than one byte has to be stored in some order. x86-64 is **little-endian**: the lowest byte (the "little end") comes first, at the lowest address.

So the 4-byte value `0x12345678` is stored as the bytes `78 56 34 12`. To read a value out of a dump, take its bytes in order and reverse them.

![The bytes of 0x12345678 as written and as stored, lowest byte first](../images/little-endian.svg)

Here is one line of a stack dump, as x64dbg's dump pane shows it. The address is on the left, then 16 bytes, then the same bytes as text.

```
000000000014FE20  2A 00 00 00 FF FF FF FF 00 90 00 40 01 00 00 00  *..........@....
```

Read it as one dword, another dword, then a qword:

1. Bytes 0 to 3 are `2A 00 00 00`. Reversed: `00 00 00 2A`, so the dword is `0x0000002A`, which is 42.
2. Bytes 4 to 7 are `FF FF FF FF`. Reversed they are the same: `0xFFFFFFFF`. As an `int` that is -1, as the next section explains.
3. Bytes 8 to 15 are `00 90 00 40 01 00 00 00`. Reversed: `00 00 00 01 40 00 90 00`, so the qword is `0x0000000140009000`.

The last value looks like an address inside the program (near `0x140000000`). That is a strong hint it is a pointer. Following it would lead to whatever it points at, such as a string.

The dump can't tell you where one value ends and the next starts. You decide that from the code that reads the memory, for example a `dword ptr` operand. Ghidra does the reversing for you once you give the bytes a type, and x64dbg can show the dump as dwords or qwords (right-click in the dump).

<details><summary>Quiz: The 4-byte value `0x12345678` is stored at an address. Which bytes are in memory, lowest address first?</summary>

- [ ] `12 34 56 78`
- [x] `78 56 34 12`
- [ ] `87 65 43 21`

x86-64 is little-endian: the lowest byte (0x78) comes first. Reverse the bytes to read a value out of a dump. Each byte stays the same; only their order changes.

</details>

## Signed and unsigned numbers

The same bits can mean two different numbers. **Unsigned** values are never negative: a dword holds 0 to 4,294,967,295. **Signed** values use the top bit to mark negative numbers, so the range is split around zero.

| Size | Unsigned range | Signed range |
| --- | --- | --- |
| byte | 0 to 255 | -128 to 127 |
| word | 0 to 65,535 | -32,768 to 32,767 |
| dword | 0 to 4,294,967,295 | -2,147,483,648 to 2,147,483,647 |
| qword | 0 to 18,446,744,073,709,551,615 | about -9.2 × 10^18 to 9.2 × 10^18 |

Signed numbers use **two's complement**. To negate a value, flip every bit and add 1. For example, 1 is `0x00000001`; flipped it is `0xFFFFFFFE`; add 1 and you get `0xFFFFFFFF`. So -1 as an `int` is `0xFFFFFFFF`.

A few more to recognize: -2 is `0xFFFFFFFE`, -5 is `0xFFFFFFFB`, and the most negative `int` is `0x80000000`. A large hex value that starts with `F` is often a small negative number.

![The 256 byte values read as unsigned and as signed](../images/signed-unsigned.svg)

Two's complement means addition and subtraction work the same for signed and unsigned values. The CPU doesn't store which one a value is. The code that uses it decides, by its choice of instruction: for example `jl` compares signed and `jb` unsigned. [Chapter 4](04-registers-flags-and-jumps.md) shows how.

The same applies when a small value is widened. **Sign extension** copies the top bit into the new bytes, so the byte `0xFF` (-1) becomes the dword `0xFFFFFFFF` (still -1). **Zero extension** fills with zeros, so `0xFF` (255) becomes `0x000000FF`. GCC on Windows treats plain `char` as signed.

<details><summary>Quiz: Read as a 32-bit `int`, what is `0xFFFFFFFB`?</summary>

Answer: -5

The top bit is set, so as a signed value it is negative: 0xFFFFFFFB − 2^32 = −5. Flip the bits (0x00000004) and add 1 to check: 5.

</details>

## Exercise 3.2: Sizes, byte order and signs in your own program (30 min)

You will write globals with known values, then find their bytes in the built program. `objdump -s` prints a section's raw bytes in the same layout as a dump pane. The same program prints a few bit patterns both as signed and as unsigned numbers.

1. Create the program:

   ```bash
   mkdir -p ~/scratch && cd ~/scratch
   cat > bytes.c <<'EOF'
   #include <stdio.h>

   unsigned int magic = 0x12345678;
   int minus_one = -1;
   short small = -5;
   long long big = 0x1122334455667788LL;
   const char *where = "here";

   int main(void) {
       unsigned int b = 0xFFFFFFFE;
       signed char c = (signed char)0x80;
       unsigned char d = 0x80;

       printf("char %d, short %d, int %d, long %d, long long %d, pointer %d\n",
              (int)sizeof(char), (int)sizeof(short), (int)sizeof(int),
              (int)sizeof(long), (int)sizeof(long long), (int)sizeof(char *));
       printf("minus_one: %d %u %x\n", minus_one, (unsigned int)minus_one, (unsigned int)minus_one);
       printf("b: %d %u %x\n", (int)b, b, b);
       printf("c widened: %d %x\n", c, (unsigned int)c);
       printf("d widened: %d %x\n", d, (unsigned int)d);
       return 0;
   }
   EOF
   gcc -O0 -Wall bytes.c -o bytes.exe
   ```

2. Before you run it, predict every number it prints, on paper. `%d` reads the bits as signed, `%u` as unsigned and `%x` shows them in hex. Then run `./bytes.exe` and compare.
3. Write down the bytes you expect for each global, in the order they are stored. Then dump the section that holds initialized globals, and the read-only data where the string literal lives:

   ```bash
   objdump -s -j .data bytes.exe | head -6
   objdump -s -j .rdata bytes.exe | head -5
   ```

4. Find each global's bytes and read each value back, reversing the bytes. Then read the 8 bytes of `where` as a qword and find that address in the `.rdata` dump.
5. In the shell, negate 2 by hand with two's complement: flip every bit of a dword, then add 1. Then negate the result again.

   ```bash
   printf '%x\n' $(( (2 ^ 0xFFFFFFFF) + 1 ))
   echo $(( (0xFFFFFFFE ^ 0xFFFFFFFF) + 1 ))
   ```

6. Now check your readings in a hex editor. Start `ImHex.cmd` and open `bytes.exe` from your scratch folder (`echo ~/scratch` in the Devkit shell prints where it is). Search for the hex bytes `78 56 34 12` (Ctrl+F), and click the first of them. The **Data Inspector** panel reads the bytes at the cursor every way at once. Find the 32-bit unsigned value, and switch its byte order between little and big endian. Then click the first `FF` after it, and compare the signed and unsigned 32-bit values.

**What you should see.** The first line printed is `char 1, short 2, int 4, long 4, long long 8, pointer 8`. The next two show one bit pattern printed two ways. The last two show sign extension and zero extension of the same byte, `0x80`. The full output is in the [Answer key](#answer-key).

The `.data` dump starts with your globals. This is a MinGW GCC 13 build; the kit's GCC 16.2 puts the sections at other addresses, so yours differ:

```
Contents of section .data:
 140008000 78563412 ffffffff fbff0000 00000000  xV4.............
 140008010 88776655 44332211 00900040 01000000  .wfUD3"....@....
```

`objdump` groups the bytes in fours but does not reverse them; they are in memory order. The 8 bytes of `where` read as the address of the first byte of `.rdata`. The `.rdata` dump shows `68657265 00` there, which is `here` and its terminating zero. Step 5 prints `fffffffe`, which is -2, then `2`.

**If it doesn't match.**

- If the globals are not at the start of `.data`, look for `78563412` further down. The order of the runtime's own data can change between compiler versions.
- `long 8` means you built with a Linux compiler. The Devkit's `gcc` targets Windows.
- The shell's arithmetic is 64-bit, so `echo $((0xFFFFFFFE))` prints 4294967294, never -2. Only a 32-bit type such as `int` makes that pattern negative.

In ImHex (step 6), the Data Inspector shows `305419896` (`0x12345678`) for the little-endian 32-bit value, and `2018915346` (`0x78563412`) once you switch to big endian. At the `FF FF FF FF`, the signed 32-bit value is `-1` and the unsigned one `4294967295`. ImHex's panel names change a little between versions; look for `uint32_t` and `int32_t`.

**Why it matters.** A value like `0xFFFFFFFB` in Ghidra or x64dbg is usually -5, a count or an error code, not a huge number. The program's instructions tell you which reading is right. A hex editor's data inspector shows every reading side by side, so you can pick the one the code uses.

Gaps of zeros between values are normal too. `small` takes 2 bytes, and then the compiler leaves zeros so that `big` starts at an address divisible by 8. You will see this padding in every struct in [Chapter 19](19-structs-arrays-and-pointers.md).

## Addresses and pointers

In Exercise 3.2, the 8 bytes of `where` were an address. A variable that holds an address is a **pointer**, and reading one by hand is a skill you will use in every debugger session. This section draws it out. If C itself is rusty, the optional [Chapter 0](00-a-c-refresher.md) refreshes it.

**Understand.** Memory is a long row of bytes, and each byte has a number: its **address**. A variable's address is the address of its first byte. A **pointer** is a variable whose value is an address. It is 8 bytes on 64-bit Windows, whatever it points at, and it is stored little-endian like any other qword.

Take these two lines of C, inside a function:

```c
int health = 100;
int *ptr = &health;     /* & gives the address of health */
```

Here is how they might sit in memory. The addresses are made up for the picture. Real ones differ on every run, as [Chapter 6](06-a-program-in-memory.md) explains.

```
 address     bytes                        variable
           +----+----+----+----+
 14FE2C    | 64 | 00 | 00 | 00 |          health = 0x00000064 = 100
           +----+----+----+----+
             ^
             |  ptr holds 0x14FE2C, the address of health's first byte
             |
           +----+----+----+----+----+----+----+----+
 14FE30    | 2C | FE | 14 | 00 | 00 | 00 | 00 | 00 |   ptr = 0x000000000014FE2C
           +----+----+----+----+----+----+----+----+
```

`health` takes 4 bytes, because it is an `int`. 100 is `0x64`, so its bytes are `64 00 00 00`, lowest byte first. `ptr` takes 8 bytes. Reversed, they read `0x000000000014FE2C`: the address of `health`.

**Dereferencing** a pointer means going to the address it holds and reading or writing the value there. In C it is the `*` operator: `*ptr` is 100, and `*ptr = 50;` changes `health` to 50. The pointer's type says how many bytes to read at that address:

| Pointer type | `*p` reads | `p + 1` adds to the address |
| --- | --- | --- |
| `char *` | 1 byte | 1 |
| `short *` | 2 bytes | 2 |
| `int *` | 4 bytes | 4 |
| `long long *`, `double *` | 8 bytes | 8 |
| any pointer to a pointer, such as `char **` | 8 bytes (another address) | 8 |

The last column is **pointer arithmetic**. Adding 1 to a pointer moves it to the next element, so the address grows by the size of the type it points at. If `ptr` is `0x14FE2C`, then `ptr + 1` is `0x14FE30`, not `0x14FE2D`.

**Arrays** are values of one type stored back to back, with no gaps. `int scores[3] = {10, 20, 30};` is 12 bytes:

```
 address   14FE10       14FE14       14FE18
           0A 00 00 00  14 00 00 00  1E 00 00 00
           scores[0]    scores[1]    scores[2]
```

Element `i` is at the array's address plus `i` × the element size. In C, `scores[i]` and `*(scores + i)` mean the same thing, which is why pointer arithmetic scales.

A **struct** works the same way with fields of different types. Each field sits at a fixed offset from the struct's address, so `p->field` reads at `p` plus that offset. [Chapter 19](19-structs-arrays-and-pointers.md) recovers structs from code.

**Observe.** Here is a dump of the same memory, as x64dbg's dump pane would show it. Follow `ptr` to `health` step by step:

```
000000000014FE20  00 00 00 00 00 00 00 00 00 00 00 00 64 00 00 00  ............d...
000000000014FE30  2C FE 14 00 00 00 00 00 00 00 00 00 00 00 00 00  ,...............
```

1. You know `ptr` is at `0x14FE30` and is a pointer, so read 8 bytes there: `2C FE 14 00 00 00 00 00`.
2. Reverse them: `00 00 00 00 00 14 FE 2C`. `ptr` holds the address `0x14FE2C`.
3. Find `0x14FE2C` in the dump. Its line starts at `0x14FE20`, so it is byte `0xC` (12) of that line.
4. `ptr` is an `int *`, so read 4 bytes there: `64 00 00 00`.
5. Reverse them: `0x00000064`, which is 100. That is `*ptr`, the value of `health`.

The dump has no names or types. You knew `ptr`'s address and type from the code that uses it. In later chapters, a `qword ptr` load followed by a load through the result tells you the same thing.

**Practice.** Exercise 3.3 gives you a dump with several pointers to follow on paper. **Apply.** Its last step has no step-by-step help, and in [Chapter 8](08-first-steps-in-x64dbg.md) you follow pointers the same way in x64dbg's dump.

## Exercise 3.3: Follow a pointer by hand (15 min)

This is a paper exercise: no Ghidra, no debugger. The dump below shows 64 bytes of a function's local variables, at illustrative addresses. The comments under it give each variable's address and type, which you would normally learn from the code.

```
000000000014FE00  1C FE 14 00 00 00 00 00 30 FE 14 00 00 00 00 00  ........0.......
000000000014FE10  0A 00 00 00 14 00 00 00 1E 00 00 00 39 05 00 00  ............9...
000000000014FE20  14 FE 14 00 00 00 00 00 00 FE 14 00 00 00 00 00  ................
000000000014FE30  41 64 61 00 FF FF FF FF 00 00 00 00 00 00 00 00  Ada.............
```

| Variable | Address | Type |
| --- | --- | --- |
| `p` | `0x14FE00` | `int *` |
| `name` | `0x14FE08` | `char *` |
| `scores` | `0x14FE10` | `int[3]` |
| `q` | `0x14FE20` | `int *` |
| `pp` | `0x14FE28` | `int **` |

For each step, write your prediction down before you work it out. Then check each multi-byte value with the shell, for example `echo $((0x539))`, or with the Note Atlas's **Byte order** tool.

1. What address does `p` hold? Find it in the dump, and say what `*p` is, in hex and in decimal.
2. What address does `name` hold? Read bytes from there up to the terminating zero. What string does `name` point at?
3. What is `scores[2]`? Give its address as `scores` + `i` × size, then its value.
4. What address does `q` hold, and which element of `scores` is that? What are `*q` and `*(q + 1)`?
5. Suppose `p` were a `char *` instead, holding the same address. What would `*p` read, as a number and as a character?
6. Follow `pp` all the way: what are `pp`, `*pp` and `**pp`? Work this one out without help.

**What you should see.** Every pointer in this dump is an address inside the same 64 bytes, starting `0x14FE`. Each multi-byte answer comes from reversing bytes, as in the walkthrough above. The answers are in the [Answer key](#answer-key).

**If it doesn't match.**

- If you get an address such as `0x1CFE1400`, you read the bytes without reversing them, or took only 4 of the 8.
- If `*p` comes out as a huge number, you read 8 bytes. An `int *` reads 4.
- If `q + 1` lands at `0x14FE15`, you added 1 byte. Pointer arithmetic adds the size of an `int`.

**Why it matters.** In x64dbg you often stop on an instruction that reads through a register, such as `mov eax, dword ptr [rcx]`. Following RCX in the dump and reversing the bytes, exactly as here, shows you the value the program is about to use.

## Text in a dump

Text is stored as numbers too. **ASCII** gives each common character a number from 0 to 127, one byte each. Some to know:

| Character | Hex | Character | Hex |
| --- | --- | --- | --- |
| `0` to `9` | `30` to `39` | space | `20` |
| `A` to `Z` | `41` to `5A` | newline `\n` | `0A` |
| `a` to `z` | `61` to `7A` | carriage return `\r` | `0D` |

A C string is its characters followed by a single zero byte, the **terminating zero** (written `\0`). Functions like `strcmp` and `puts` stop at that zero; the string has no stored length.

Here is the start of the read-only data in a small program that asks for a door code:

```
0000000140009000  44 6F 6F 72 20 63 6F 64 65 3A 20 00 0D 0A 00 6F  Door code: ....o
0000000140009010  70 65 6E 2D 73 65 73 61 6D 65 00 57 65 6C 63 6F  pen-sesame.Welco
```

Three strings sit next to each other. `Door code: ` ends with the `00` at `0x14000900B`. Then `0D 0A 00` is `"\r\n"`. Then `open-sesame` starts at `0x14000900F` and ends at the `00` at `0x14000901A`. The right-hand column shows non-printable bytes, like `00`, as dots.

Windows also uses **wide strings** (`wchar_t`, used by API functions whose names end in `W`). Each character takes 2 bytes, so plain English text looks like `44 00 6F 00 6F 00 72 00` (`D.o.o.r.`) and ends with `00 00`. Ghidra's Defined Strings lists both kinds. [Chapter 18](18-wide-strings-and-command-line-arguments.md) covers wide strings in detail.

## Exercise 3.4: Strings in sample's read-only data (15 min)

You found `sample`'s strings with `strings` in Chapter 2. Now you will see them as bytes, with their addresses and terminating zeros.

1. Make the same bytes yourself first. `printf` writes them and `hexdump -C` shows them in the dump layout, with offsets from 0:

   ```bash
   printf 'Door code: \0\r\n\0open-sesame\0' | hexdump -C
   ```

2. Dump the start of `sample`'s read-only data:

   ```bash
   objdump -s -j .rdata bin/ch02/sample.exe | head -12
   ```

3. Answer from the dump: where does "Config line: " end? What are the 3 bytes straight after its zero, and which C string do they make?
4. Find the first byte of `channel` and of `stable`, and write their addresses down. You will meet these addresses again in [Chapter 5](05-reading-assembly.md).
5. Pick one string and spell its first four bytes from the ASCII table, without looking at the text column.

**What you should see.** Step 1 prints the two lines of the door-code dump above, with offsets `00000000` and `00000010` instead of addresses. Step 2, from a MinGW GCC 13 build, starts like this; the kit's build starts `.rdata` at another address, such as `0x14000a000`:

```
Contents of section .rdata:
 140009000 436f6e66 6967206c 696e653a 20000d0a  Config line: ...
 140009010 00000000 00000000 42616420 666f726d  ........Bad form
 140009020 61743a20 65787065 63746564 206b6579  at: expected key
 140009030 3d76616c 75652e00 6368616e 6e656c00  =value..channel.
 140009040 556e6b6e 6f776e20 6b65792e 00737461  Unknown key..sta
 140009050 626c6500 436f6e66 6967204f 4b3a2063  ble.Config OK: c
```

**If it doesn't match.** The zeros between strings vary: the compiler may pad a string so the next one starts at a round address. Count addresses from the start of a line: each line holds 16 bytes, so the third group starts at `+8`.

**Why it matters.** A string's address is how code refers to it. In Chapter 5 you will find the instruction that loads each of these addresses, which leads straight to the code that uses the string.

## XOR

**XOR** (exclusive or, written `^` in C) compares two values bit by bit. A result bit is 1 when the two input bits differ, and 0 when they match.

```
  0x48   0100 1000    'H'
^ 0x5A   0101 1010    the key
= 0x12   0001 0010
```

XOR has three properties you will use again and again:

- `a ^ 0 = a`. XOR with zero changes nothing.
- `a ^ a = 0`. XOR with itself gives zero. That is why `xor eax, eax` sets EAX to zero.
- `a ^ k ^ k = a`. XOR with the same key twice gives back the original. Above, `0x12 ^ 0x5A` is `0x48` again.

The last property makes XOR a cheap way to hide text. A program stores each byte XORed with a key, so the text doesn't show up in a strings search. At runtime it XORs each byte with the same key and gets the text back.

To undo it yourself, you need the stored bytes and the key; both are in the program. In Python:

```python
data = bytes([0x12, 0x33, 0x7B])
print(bytes(b ^ 0x5A for b in data))   # b'Hi!'
```

If you know one original byte, you can also find the key: `key = stored ^ original`. [Chapter 9](09-capstone-solve-and-patch-ex3.md)'s `ex3` hides its key this way, and Exercise 9.1 asks you to undo it.

<details><summary>Quiz: A program stores the byte `0x2B` where the text has `a` (`0x61`). What is the XOR key, in hex?</summary>

Answer: 0x4a
Answer: 74

XOR undoes itself, so key = stored ^ original = 0x2B ^ 0x61 = 0x4A. Every other byte decodes with the same key.

</details>

## Exercise 3.5: Hide a string, then find it again (20 min)

You will build a program that hides two words with XOR, check that a strings search misses them, and recover them from the bytes.

1. Create and build it:

   ```bash
   cd ~/scratch
   cat > xor.c <<'EOF'
   #include <stdio.h>

   static const unsigned char hidden[] = { 0x32, 0x33, 0x3E, 0x3E, 0x3F, 0x34, 0x7A, 0x3D, 0x28, 0x3F, 0x3F, 0x34 };

   int main(void) {
       char text[sizeof hidden + 1];
       for (int i = 0; i < (int)sizeof hidden; i++)
           text[i] = hidden[i] ^ 0x5A;
       text[sizeof hidden] = 0;
       puts(text);
       return 0;
   }
   EOF
   gcc -O0 -s -Wall xor.c -o xor.exe
   ```

2. Don't run it yet. Search it for the words, then look at the odd strings and the start of `.rdata`:

   ```bash
   strings -n 6 xor.exe | grep -i -e hidden -e green
   strings -n 6 xor.exe | grep -F '??'
   objdump -s -j .rdata xor.exe | head -5
   ```

3. Decode the first three stored bytes by hand with the key `0x5A`, using the shell and the ASCII table: `printf '%x\n' $((0x32 ^ 0x5A))`.
4. Pretend you don't know the key. The text starts with `h` (`0x68`). Work out the key from the first stored byte alone.
5. Run `./xor.exe` to check your decoding.
6. Decode all 12 bytes at once in Python, as in [XOR](#xor) above: `python -c "print(bytes(b ^ 0x5A for b in bytes.fromhex('32333e3e3f347a3d283f3f34')))"`.
7. Run `floss xor.exe`. Its static strings show the same odd `23>>?4z=(??4` as `strings`. Then look in its stack, tight and decoded parts: FLOSS emulates the loop in `main`, and may recover the hidden text without running the program.

**What you should see.** The first search prints nothing. The second prints `23>>?4z=(??4`: the stored bytes happen to be printable, but they mean nothing. The `.rdata` dump shows the same 12 bytes, `32333e3e 3f347a3d 283f3f34`. Step 4 gives `0x32 ^ 0x68 = 0x5a`. Step 6 prints the decoded text as a Python `bytes` value, `b'...'`. In step 7, FLOSS usually lists the decoded text as a tight or stack string, because the loop builds it in a buffer on the stack; whether it does depends on the FLOSS version and the compiler's code, so check by hand either way. The decoded text is in the [Answer key](#answer-key).

**If it doesn't match.** If the second search finds nothing, look in the `objdump` output instead. With another compiler the bytes may sit elsewhere in `.rdata`; search for `3e3e`.

**Why it matters.** "A string I expected is missing" is a common first clue in triage. A short run of odd printable bytes in `.rdata`, and a loop with an XOR in the code, are the next two. FLOSS automates the search for the third; when it finds nothing, the decoder is still yours to find.

## In the Note Atlas

The Note Atlas's **Tools** page (`Atlas.cmd`) has a calculator for each idea in this chapter. Work each exercise by hand first, then use them to check yourself:

- **Number converter:** one number as hex, unsigned and signed decimal, binary, and the bytes it takes in memory, at 8, 16, 32 or 64 bits.
- **Byte order:** bytes copied from a dump, read as a little-endian (and big-endian) value, such as the pointers in Exercise 3.3.
- **Text and bytes:** the ASCII and UTF-16LE bytes of a string, and the text in a run of bytes.
- **XOR:** data XORed with a repeating key, as in Exercise 3.5.

Two kit tools do the same work on real files: **ImHex** (`ImHex.cmd`) shows any file's bytes with a Data Inspector that reads the bytes at the cursor as every size, sign and byte order at once, and **Python** (`python` in the Devkit shell) does the sums and the decoding when there are too many bytes to do by hand.

## Labs

Two labs put this chapter to work on new programs. Build them with `make ch03`. Their sources are in `lab/ch03`; leave them closed, and work from the bytes in the `.exe`.

### Lab 3A: The lighthouse signal code (30 min)

Ships approaching North Point flash a code word to the lighthouse, and its lamp program answers only the right one. The keeper is ill, and the stand-in keeper can't find tonight's code. The keeper's logbook says only that codes are lower-case words joined by dashes.

**Program:** `bin/ch03/lighthouse.exe`.

**Goal:** recover tonight's signal code from the program's bytes.

**Hand in:** the stored bytes as they appear in the dump, the key and how you found it, and the decoded code.

Record it in the Note Atlas (`Atlas.cmd`): a program page for `lighthouse`, with the stored bytes and the key as evidence.

<details><summary>Hint 1</summary>

Run it once, then search its strings for a word like `signal` and for dashed words. The prompt and the messages are there; the code is not. Exercise 3.5 showed what that usually means.

</details>

<details><summary>Hint 2</summary>

Dump the start of the read-only data: `objdump -s -j .rdata bin/ch03/lighthouse.exe | head -6`. Look right before the lamp's first message for a short run of bytes that reads as nonsense in the text column. Count them.

</details>

<details><summary>Hint 3</summary>

Use the logbook. A dash is `0x2D`. Which stored byte appears where dashes would sit, between groups of letters? If that byte is a dash, `key = stored ^ original` gives you the key.

</details>

<details><summary>Hint 4</summary>

Check the key another way. Follow the prompt "Tonight's signal code: " to its code with the route from Exercise 1.6. The Decompiler shows a loop that XORs each stored byte with a constant.

</details>

<details><summary>Hint 5</summary>

XOR every stored byte with the key, in the shell, in Python as in [XOR](#xor), or with the Note Atlas's **XOR** tool. Then read the result as ASCII.

</details>

**Done when:** `./bin/ch03/lighthouse.exe` prints "The lamp answers: signal accepted. Safe passage." for your code, and `echo $?` prints `0`.

### Lab 3B: The weather station logger (40 min)

A hilltop weather station logs one temperature reading per hour overnight. Its display broke, and the forecaster needs tonight's lowest reading before issuing a frost warning. The station's program checks the number you type against its log. The readings are stored in tenths of a degree Celsius, so `-12` means -1.2 °C.

**Program:** `bin/ch03/weather.exe`.

**Goal:** read the night's log from the program's bytes and find the lowest reading.

**Hand in:** every reading as stored bytes, as hex and as a signed decimal number, the reading the program ignores and why, and the answer.

Record it in the Note Atlas (`Atlas.cmd`): a program page for `weather`, with the readings table under Evidence. The **Byte order** and **Number converter** tools check your work.

<details><summary>Hint 1</summary>

The log is not text. Find the loop that reads it from the code that prints the prompt, as in Exercise 1.6. The Decompiler shows how many readings there are and how many bytes each takes. The bytes sit right before the station's first message in `.rdata`.

</details>

<details><summary>Hint 2</summary>

One stored value is not a temperature at all. Read how the loop treats it before you decide which reading is lowest, and read every value as signed.

</details>

**Done when:** the program prints "Log confirmed. Frost warning issued." and exits with code 0.

## Check yourself

1. What is `0x2A` in decimal, and what is it in binary?
2. How many bytes is a `long` in a 64-bit Windows program? How many is a `char *`?
3. A dump shows the bytes `EF BE AD DE`. What dword value is that?
4. What is `0xFFFFFFFE` as an `int`? As an `unsigned int`?
5. The byte `0x80` is sign-extended to a dword. What is the result, in hex?
6. In a dump you see `68 69 00`. What is it?
7. What is `0x37 ^ 0x37`? What is `0x41 ^ 0x20`?
8. A program stores the byte `0x3C` and you know the original was `'a'` (`0x61`). What was the XOR key?
9. `objdump -s` shows the bytes `00a00040 01000000` at the address of a `const char *` global. What does the global hold?
10. An `int *p` holds `0x14FE40`. What address is `p + 2`? What would it be if `p` were a `char *`?
11. A dump shows `48 FE 14 00 00 00 00 00` at the address of a `short *s`. At `0x14FE48` the bytes are `FE FF 07 00`. What is `*s`?
12. What is the difference between `ptr` and `*ptr` for `int *ptr = &health;`?

<details><summary>Answers</summary>

1. 2 × 16 + 10 = 42. In binary it is `0010 1010`.
2. A `long` is 4 bytes on 64-bit Windows. A `char *`, like every pointer, is 8 bytes.
3. Reverse the bytes: `0xDEADBEEF`.
4. As an `int` it is -2. As an `unsigned int` it is 4,294,967,294.
5. `0xFFFFFF80`. The top bit of `0x80` is 1, so the new bytes are filled with 1s. The value stays -128.
6. The C string `"hi"`: `h` is `0x68`, `i` is `0x69`, and `00` is the terminating zero.
7. `0x37 ^ 0x37` is `0`. `0x41 ^ 0x20` is `0x61`: `'A'` becomes `'a'`, because ASCII upper and lower case differ only in the `0x20` bit.
8. `0x3C ^ 0x61` = `0x5D`.
9. The address `0x14000A000`. Reversed, the bytes are `00 00 00 01 40 00 A0 00`. It is the address of the string the pointer points at, probably the start of `.rdata`.
10. `0x14FE48`: each step adds the size of an `int`, so `p + 2` adds 8. For a `char *` it would be `0x14FE42`.
11. `s` holds `0x14FE48`. A `short *` reads 2 bytes, `FE FF`, which reversed is `0xFFFE`: -2 as a signed `short`.
12. `ptr` is the address of `health`, an 8-byte value. `*ptr` is the value stored at that address, the `int` 100.

</details>

## Beyond this chapter

These optional challenges go further and get harder in turn. Hints and expected results are in [lab/solutions/ch03/extra-credit.md](../../lab/solutions/ch03/extra-credit.md), which contains spoilers. Work in `~/scratch`.

### 1. Dump any variable (★)

**Goal:** write a C function `void dump(const void *p, int n)` that prints `n` bytes from `p` in hex. Use it on an `int`, a `long long`, a negative `short` and a pointer.

**Hand in:** the function and its output. Say how the output proves the machine is little-endian.

### 2. Your own hidden string (★★)

**Goal:** write a small C program that prints the bytes of any text XORed with a key, as a C array initializer. Use it to make a copy of `xor.c` with your own text and key. Swap `.exe` files with a partner and recover each other's text from the bytes alone.

**Hand in:** your partner's text and key, and how you found the key.

### 3. A key that changes (★★)

**Goal:** change your copy of `xor.c` so that byte `i` is XORed with `key + i` instead of a fixed key. Check that `strings` still shows nothing readable, then decode the bytes by hand for the first four characters.

**Hand in:** the stored bytes, your decoding of the first four, and one sentence on why `key = stored ^ original` still works for each byte.

## Answer key

Try each exercise before you look here. Addresses depend on your compiler, so they're given only where the exercise needs them.

| Exercise | Answer |
| --- | --- |
| 3.1 | `182`, `b6`, `42`, `0xCAFE00FF`, `97`, `61`. 97 is `0x61`, the letter `a` |
| 3.2 | Output: `char 1, short 2, int 4, long 4, long long 8, pointer 8`, then `minus_one: -1 4294967295 ffffffff`, `b: -2 4294967294 fffffffe`, `c widened: -128 ffffff80` and `d widened: 128 80`. `magic` is `78 56 34 12`, `minus_one` is `ff ff ff ff`, `small` (-5) is `fb ff` followed by padding, `big` is `88 77 66 55 44 33 22 11`, and `where` holds the 8-byte address of `"here"` in `.rdata` (`0x140009000` in the GCC 13 build, read from `00 90 00 40 01 00 00 00`). Step 5 prints `fffffffe` and `2`. In ImHex, `78 56 34 12` reads as `305419896` (`0x12345678`) little-endian and `0x78563412` big-endian; `FF FF FF FF` is `-1` signed and `4294967295` unsigned |
| 3.3 | 1. `p` holds `0x14FE1C`; `*p` is `39 05 00 00`, `0x539`, which is 1337. 2. `name` holds `0x14FE30`, where `41 64 61 00` is the string `"Ada"`. 3. `scores[2]` is at `0x14FE10 + 2 × 4 = 0x14FE18` and holds `0x1E`, 30. 4. `q` holds `0x14FE14`, the address of `scores[1]`; `*q` is 20 and `*(q + 1)` is `scores[2]`, 30. 5. A `char *` reads one byte, `0x39`: 57, the character `'9'`. 6. `pp` holds `0x14FE00`, the address of `p`; `*pp` is `p` itself, `0x14FE1C`; `**pp` is 1337 |
| 3.4 | "Config line: " ends with the `00` 13 bytes in (offset `+0xd` from the start of `.rdata`). The next bytes, `0d 0a 00`, are `"\r\n"`, the set of characters `strcspn` cuts at. In the GCC 13 build, `channel` starts at `0x140009038` and `stable` at `0x14000904d`. Your build may place them at other addresses |
| 3.5 | The key from Step 4 is `0x68 ^ 0x32 = 0x5A`. The first three bytes decode to `0x68 0x69 0x64`, `hid`. The program prints `hidden green`, and Step 6 prints `b'hidden green'` |
| Lab 3A | The 16 stored bytes start `50 56 5B 52 1A`; the key is `0x37` (`0x1A ^ 0x2D`), and the code is `gale-at-midnight`. [walkthrough](../../lab/solutions/ch03/labs.md#lab-3a-the-lighthouse-signal-code) |
| Lab 3B | Twelve 2-byte readings; `00 80` (-32768) marks an offline hour and is skipped. The lowest reading is `D5 FF`, `0xFFD5`, which is `-43` (not 65493). [walkthrough](../../lab/solutions/ch03/labs.md#lab-3b-the-weather-station-logger) |
| Beyond | See [lab/solutions/ch03/extra-credit.md](../../lab/solutions/ch03/extra-credit.md) |

## Key takeaways

A study guide for this chapter. Read it before you move on, and come back to it when a later chapter builds on this one.

### What's important

- **Hex shows the bytes.** One hex digit is four bits, so one byte is always two hex digits. That is why addresses, dumps and machine code are all shown in hex.
- **Sizes and their names.** A byte is 1, a word 2, a dword 4 and a qword 8 bytes. On 64-bit Windows, `long` is 4 bytes like `int`, and every pointer is 8.
- **Little-endian.** x86-64 stores the lowest byte first. To read a value from a dump, take its bytes in order and reverse them.
- **A pointer is an address.** It is an 8-byte value, stored little-endian. Dereferencing it reads as many bytes at that address as the pointed-to type takes, and adding 1 moves it by that size.
- **The dump has no types.** It can't tell you where one value ends and the next starts. The code that reads the memory decides, for example with a `dword ptr` operand.
- **Two's complement.** To negate, flip every bit and add 1. A large hex value that starts with `F`, such as `0xFFFFFFFB`, is often a small negative number.
- **Signed or unsigned is chosen by the code.** The CPU doesn't store which one a value is. The instruction that uses it decides, such as `jl` for signed and `jb` for unsigned.
- **Strings are bytes.** ASCII gives each common character one byte. A C string ends with a terminating zero and has no stored length. Wide strings take 2 bytes per character.
- **XOR undoes itself.** `a ^ k ^ k = a`, so the same key hides and recovers text. If you know one original byte, `key = stored ^ original`.

### What's useful

- **Hex in the Devkit shell.** `echo $((0xB6))` prints decimal, `printf '%x\n' 182` prints hex, `2#` marks binary and `^` is XOR.
- **Values to know on sight.** `0xFF` is 255, `0x1000` is a 4096-byte page, `0xFFFFFFFF` is -1 as an `int`, and `0x140000000` is the usual 64-bit image base.
- **Raw section bytes.** `objdump -s -j .rdata program.exe` dumps a section in memory order, and `hexdump -C` shows any bytes in the same layout.
- **ASCII landmarks.** `0` to `9` are `30` to `39`, `A` is `41`, `a` is `61`, space is `20`, and `0D 0A` is `"\r\n"`. Upper and lower case differ only in the `0x20` bit.
- **Follow a pointer by hand.** Read its 8 bytes, reverse them, find that address in the dump, then read as many bytes as the type says and reverse those.
- **Arrays and fields are sums.** Element `i` is at the array's address + `i` × the element size, and a struct field is at the struct's address + its offset.
- **Spot a pointer.** An 8-byte value near `0x140000000` is likely an address inside the program. Follow it to see what it points at, such as a string.
- **Hidden text clues.** An expected string missing from `strings`, a short run of odd printable bytes in `.rdata`, and a loop with an XOR in the code.
- **Note Atlas Tools page.** The **Number converter**, **Byte order**, **Text and bytes** and **XOR** calculators check what you work out by hand.
- **ImHex's Data Inspector.** Click a byte in `ImHex.cmd` and read it as every integer size, signed and unsigned, little- and big-endian, at once. Ctrl+F finds a byte pattern, Ctrl+G jumps to an offset.
- **Python in the Devkit shell.** `python` for a prompt, `python -c "..."` for one line. `hex()`, `int(text, 16)`, `bytes.fromhex()` and `bytes(b ^ key for b in data)` cover this chapter; mask with `& 0xFFFFFFFF` to act like a 32-bit register.
- **FLOSS for hidden text.** `floss program.exe` lists stored strings, then stack, tight and decoded strings it recovers by emulating the code. A hit is a lead to the decoder, not the end of the search.

### The context

This chapter builds on the strings and dumps you met in triage in [Chapter 2](02-approaching-an-unknown-program.md), and it is the first of the background chapters. Every later chapter reads hex, bytes and strings, so doing it without a calculator makes every other step faster. [Chapter 4](04-registers-flags-and-jumps.md) uses signed and unsigned values to explain the flags and jumps, and [Chapter 5](05-reading-assembly.md) finds the code that loads the string addresses from Exercise 3.4. [Chapter 8](08-first-steps-in-x64dbg.md) follows pointers in x64dbg's dump, [Chapter 9](09-capstone-solve-and-patch-ex3.md) asks you to undo an XOR, [Chapter 18](18-wide-strings-and-command-line-arguments.md) covers wide strings, and [Chapter 19](19-structs-arrays-and-pointers.md) builds structs and arrays from these sizes.

**If you remember one thing:** the same bytes can mean many values, and the code that uses them decides which one is right.

Next: [Chapter 4: Registers, flags and jumps](04-registers-flags-and-jumps.md)
