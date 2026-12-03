# Chapter 7 labs: walkthroughs

SPOILERS for the [Labs](../../../docs/chapters/07-first-steps-in-ghidra.md#labs) in Chapter 7. Try each lab first.

Addresses come from a MinGW GCC 13 build at `-O0`, and the pseudocode is what Ghidra's decompiler typically shows. Both are representative, not guaranteed: your addresses, the `local_` names and the order of the `if`s may differ.

## Lab 7A: The cinema staff code

**Answer:** `BALCONY#projector`.

**Step by step**

1. Defined Strings, filter `Staff`: "Staff menu: all seats unlocked for the late show." Its XREF leads to `main` (`FUN_140001560` in the GCC 13 build). Rename it `main`.
2. `main` reads a line with `fgets`, cuts the newline, and then does `if (FUN_1400014d4(local_48) == 0) puts("Unknown code...")`. Double-click `FUN_1400014d4`.
3. Before cleanup, the decompiler shows something like:

   ```c
   undefined8 FUN_1400014d4(char *param_1)
   {
     int iVar1;
     size_t sVar2;

     sVar2 = strlen(param_1);
     if (sVar2 == 0x11) {
       iVar1 = strncmp(param_1,"BALCONY",7);
       if ((iVar1 == 0) && (param_1[7] == '#')) {
         iVar1 = strcmp(param_1 + 8,"projector");
         if (iVar1 == 0) {
           return 1;
         }
       }
     }
     return 0;
   }
   ```

   If the parameter shows as `longlong param_1` with casts such as `*(char *)(param_1 + 7)`, retype it to `char *` with Ctrl+L. Rename the function `staff_code_ok` and the parameter `code`. Right-click `0x11` to see 17; `'#'` may show as `0x23` until you choose Char.
4. The four tests:
   - `strlen(code) == 17`: the whole code is 17 characters.
   - `strncmp(code, "BALCONY", 7) == 0`: characters 0 to 6 are `BALCONY`.
   - `code[7] == '#'`: character 7 is `#`.
   - `strcmp(code + 8, "projector") == 0`: from character 8 to the end, the code is `projector` (9 characters; 7 + 1 + 9 = 17).
5. Together: `BALCONY#projector`. `BALCONYprojector` fails the length and the `#` tests, and `BALCONY-projector` fails only the `#` test.

In the Listing, the tests are the shape from Chapter 5: `CMP RAX,0x11` and `JZ` after `strlen`, `MOV R8D,0x7` before `strncmp`, `CMP AL,0x23` after `MOVZX EAX,byte ptr [RAX]` with RAX = code + 7, and `ADD RAX,0x8` before `strcmp`.

**What this teaches:** strings give you pieces; the code tells you how they fit. `strncmp`'s count, a single-character compare and pointer arithmetic such as `code + 8` are easy to miss in the strings but plain in the decompiler after one retype.

## Lab 7B: The ski-lift pass

**Answer:** for a name and a day,

```
h = 0x5EED + day * 0x101
for each character c of the name:
    h = rotate_left(h, 5) ^ toupper(c)        (32-bit)
pass number = h, typed in decimal
```

For example, `anna` (or `Anna`) on day 1 has pass number `4274106756`, and `reverser` on day 42 has `3908129139`. A keygen is in [keygen_skilift.py](keygen_skilift.py): `python keygen_skilift.py anna 1`.

**Step by step**

1. Defined Strings, filter `Gate`: "Gate open. Enjoy the slopes!" leads to `main`. It reads three lines: a name (at least 3 characters), a day, and a pass number. Each goes through a small helper that prints a prompt and calls `fgets`.
2. The day and the pass number are both read with `strtoul(line, &end, 10)`: base 10, so decimal. The day check is `if (day == 0 || day > 0x78)`, that is 1 to 120; in the Listing, `CMP dword ptr [RBP + -0x4],0x78` is followed by `JBE`, an unsigned jump, as Chapter 4 predicts for an `unsigned long`.
3. The decision is `if (local_10 == FUN_1400014d4(name, day))`: the pass number you typed against a function of the name and the day. Rename it `pass_number`.
4. Before cleanup, the function looks something like:

   ```c
   uint FUN_1400014d4(longlong param_1,int param_2)
   {
     uint uVar1;
     uint local_c;
     int local_10;

     local_c = param_2 * 0x101 + 0x5eed;
     for (local_10 = 0; *(char *)(param_1 + local_10) != '\0'; local_10 = local_10 + 1) {
       uVar1 = toupper((uint)*(byte *)(param_1 + local_10));
       local_c = (local_c << 5 | local_c >> 0x1b) ^ uVar1;
     }
     return local_c;
   }
   ```

   Retype `param_1` to `char *` and call it `name`; call `param_2` `day` (an `uint`), `local_c` `h` and `local_10` `i`. The loop becomes `h = (h << 5 | h >> 0x1b) ^ toupper(name[i]);`.
5. The constants: `0x5eed` is the start value, and `day * 0x101` is built from `SHL EAX,0x8` and `ADD EAX,EDX` (day × 256 + day). `0x1b` is 27, so `h << 5 | h >> 27` moves the top 5 bits to the bottom: a rotate left by 5, which the Listing shows as `ROL EAX,0x5`.
6. `toupper` is an import, called through its IAT pointer (`CALL RAX` after `MOV RAX,qword ptr [...]`). It makes the name case-insensitive, so `anna`, `Anna` and `ANNA` share a pass.
7. The keygen, masked to 32 bits after the shift:

   ```python
   def pass_number(name: str, day: int) -> int:
       h = (0x5EED + day * 0x101) & 0xFFFFFFFF
       for c in name.upper().encode():
           h = (((h << 5) | (h >> 27)) & 0xFFFFFFFF) ^ c
       return h
   ```

   Print the result in decimal, without leading zeros or `0x`.

**What this teaches:** the same recipe as `ex2`, with three new parts to read: a start value that depends on a second input, a rotate written as two shifts and an OR, and a library call that changes the input before it is used. Checking the base of each `strtoul` call tells you how to type the answer.
