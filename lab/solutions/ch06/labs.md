# Chapter 6 labs: walkthroughs

SPOILERS for the [Labs](../../../docs/chapters/06-a-program-in-memory.md#labs) in Chapter 6. Try each lab first.

Addresses, offsets and section layouts below come from a MinGW GCC 13 build at `-O0`. They are representative, not guaranteed: the kit's build may start `.rdata` at `0x14000a000` with another file offset, for example. Use your own `objdump -h` numbers in every sum; the method stays the same.

## Lab 6A: The airlock override code

**Answer:** `13418`.

| Global | Address | RVA | Section | File offset | Bytes | Value |
| --- | --- | --- | --- | --- | --- | --- |
| airlock number (the index) | `0x140008000` | `0x8000` | `.data` | `0x7200` | `02 00 00 00` | 2 |
| stored code | `0x140008004` | `0x8004` | `.data` | `0x7204` | `67 2b 00 00` | `0x2B67` = 11111 |
| salt table, start | `0x140009000` | `0x9000` | `.rdata` | `0x7400` | `17 5a 00 00 3b 0c 00 00 0d 1f 00 00 21 7e 00 00` | `0x5A17`, `0x0C3B`, `0x1F0D`, `0x7E21` |
| salt table, entry 2 | `0x140009008` | `0x9008` | `.rdata` | `0x7408` | `0d 1f 00 00` | `0x1F0D` |
| failed-cycles counter | `0x14000c030` | `0xc030` | `.bss` | none | (not in the file) | 0 at start |

The code is `0x2B67 ^ 0x1F0D = 0x346A`, which is 13418 in decimal.

**Step by step**

1. Find `main` from "Kestrel station" (the first string in `.rdata` after the table) or from "Pressure equalized. Outer door open.". In the GCC 13 build the check is:

   ```
   14000159a:	8b 05 60 6a 00 00    	mov    eax,DWORD PTR [rip+0x6a60]        # 0x140008000
   1400015a0:	48 98                	cdqe
   1400015a2:	48 8d 14 85 00 00 00 	lea    rdx,[rax*4+0x0]
   1400015aa:	48 8d 05 4f 7a 00 00 	lea    rax,[rip+0x7a4f]        # 0x140009000
   1400015b1:	8b 04 02             	mov    eax,DWORD PTR [rdx+rax*1]
   1400015b4:	33 45 fc             	xor    eax,DWORD PTR [rbp-0x4]
   1400015b7:	89 c2                	mov    edx,eax
   1400015b9:	8b 05 45 6a 00 00    	mov    eax,DWORD PTR [rip+0x6a45]        # 0x140008004
   1400015bf:	39 c2                	cmp    edx,eax
   1400015c1:	75 16                	jne    0x1400015d9
   1400015c3:	48 8d 05 a6 7a 00 00 	lea    rax,[rip+0x7aa6]        # 0x140009070   "Pressure equalized..."
   ...
   1400015d9:	8b 05 51 aa 00 00    	mov    eax,DWORD PTR [rip+0xaa51]        # 0x14000c030
   1400015df:	83 c0 01             	add    eax,0x1
   1400015e2:	89 05 48 aa 00 00    	mov    DWORD PTR [rip+0xaa48],eax        # 0x14000c030
   ```

   Read back to C: `if ((code ^ table[index]) == stored) open(); else counter++;`, where `code` is your number at `[rbp-0x4]`.
2. `objdump -h bin/ch06/airlock.exe` gives the sections:

   ```
     1 .data   000000d0  0000000140008000  0000000140008000  00007200  2**4
     2 .rdata  00000e40  0000000140009000  0000000140009000  00007400  2**4
     5 .bss    00000ba0  000000014000c000  000000014000c000  00000000  2**4
   ```

   `0x140008000` and `0x140008004` are in `.data`, `0x140009000` is in `.rdata`, and `0x14000c030` is in `.bss`.
3. File offsets, with file offset = section file offset + (address − section VMA):
   - index: `0x7200 + (0x140008000 − 0x140008000) = 0x7200`
   - stored code: `0x7200 + 0x4 = 0x7204`
   - table entry 2: the index is 2 and each entry is 4 bytes, so the address is `0x140009000 + 2 × 4 = 0x140009008`, and the offset is `0x7400 + 0x8 = 0x7408`
4. Read them from the file:

   ```bash
   hexdump -C -s 0x7200 -n 8 bin/ch06/airlock.exe     # 02 00 00 00 67 2b 00 00
   hexdump -C -s 0x7400 -n 16 bin/ch06/airlock.exe    # 17 5a 00 00 3b 0c 00 00 0d 1f 00 00 21 7e 00 00
   ```

5. The counter is in `.bss`, whose file offset is 0: it has no bytes in the file. The loader gives it zeroed memory, so it starts at 0 and counts the wrong codes in one run (the program prints it).
6. XOR undoes itself: `code ^ 0x1F0D == 0x2B67` means `code = 0x2B67 ^ 0x1F0D = 0x346A`. The program reads decimal, so type `13418`. Typing the stored value 11111 fails, and so does `10076`, the answer with entry 1 instead of entry 2.

**What this teaches:** where a global lives tells you what it is: `.data` for values that start set, `.rdata` for constants, `.bss` for ones that start at zero. A RIP-relative address converts to a file offset with the section table, which is how you would patch the stored code in a copy of the file.

## Lab 6B: The signal box lever code

**Answer:** `5274`. The stored number is 2748 (`0xABC`). The input goes through `strtol(line, &end, 8)`, so the program reads it in octal, and 2748 in octal is 5274.

**Step by step**

1. Find a message's file offset and turn it into an address:

   ```bash
   strings -t x bin/ch06/signalbox.exe | grep -i lever
   objdump -h bin/ch06/signalbox.exe | grep -A1 rdata
   ```

   In the GCC 13 build, "Lever 7 pulled. Signal shows clear." is at file offset `0x7460`. `.rdata` starts at file offset `0x7400` and address `0x140009000`, so the string is at `0x140009000 + (0x7460 − 0x7400) = 0x140009060`.
2. `grep -B12 "# 0x140009060"` in the saved disassembly shows the decision:

   ```
   14000154b:	lea    rdx,[rbp-0x38]                ; 2nd: &end
   14000154f:	lea    rax,[rbp-0x30]
   140001553:	mov    r8d,0x8                       ; 3rd: 8
   140001559:	mov    rcx,rax                       ; 1st: the line
   14000155c:	call   0x140007ba0
   140001561:	mov    DWORD PTR [rbp-0x4],eax       ; code = result
   ...                                               ; end == line or *end != 0: "Lever jammed"
   140001592:	mov    eax,DWORD PTR [rip+0x6a68]  # 0x140008000
   140001598:	cmp    DWORD PTR [rbp-0x4],eax
   14000159b:	jne    0x1400015b3                   ; differ: "Lever locked"
   14000159d:	lea    rax,[rip+0x7abc]  # 0x140009060   ; "Lever 7 pulled..."
   ```

3. The stored number: `0x140008000` is the first byte of `.data`, at file offset `0x7200`. `hexdump -C -s 0x7200 -n 4 bin/ch06/signalbox.exe` shows `bc 0a 00 00`, which is `0xABC` = 2748. Typing 2748 prints "Lever jammed: bad code.".
4. Name the stub at `0x140007ba0`:

   ```
   140007ba0:	ff 25 ca 57 00 00    	jmp    QWORD PTR [rip+0x57ca]        # 0x14000d370
   ```

   `0x14000d370` is in `.idata`. Its 8 bytes are `3c d6 00 00 00 00 00 00`, so the slot points at `0x14000d63c`, where the dump shows the hint `49 04` and the name `strtol`. (The `fgets` and `puts` stubs can be named the same way.)
5. `strtol(const char *s, char **end, int base)` converts text to a `long` in the given base, and sets `end` to the first character it didn't use. Here the base, in R8D, is 8. In octal, `8` is not a digit, so "2748" stops at the `8`, `*end` is not zero and the lever jams.
6. Convert: `printf '%o\n' 2748` prints `5274`. Typing `5274` pulls the lever.

**What this teaches:** a stripped program still names its imports, and the IAT leads from any stub to its name. Knowing the library function, and reading its arguments from RCX, RDX and R8 before the `call`, can change what the answer means. Going from `strings -t x` to an address is the same sum as Exercise 6.2, the other way round.
