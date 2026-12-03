# Chapter 3 labs: walkthroughs

SPOILERS for the [Labs](../../../docs/chapters/03-numbers-bytes-and-text.md#labs) in Chapter 3. Try each lab first.

The dumps below come from a MinGW GCC 13 build, where `.rdata` starts at `0x140009000`. The kit's GCC puts it at another address, such as `0x14000a000`; the bytes are the same.

## Lab 3A: The lighthouse signal code

**Answer:** `gale-at-midnight`. The key is `0x37`. The lamp prints "The lamp answers: signal accepted. Safe passage." and exits with 0.

The source is [lab/ch03/labA_lighthouse.c](../../ch03/labA_lighthouse.c).

1. **A string is missing.** `strings -n 6 bin/ch03/lighthouse.exe` shows the banner, the prompt and both messages, but no dashed lower-case words. `grep -e gale -e midnight` finds nothing, of course, and neither does any guess.
2. **The stored bytes.** The start of `.rdata`:

   ```
   Contents of section .rdata:
    140009000 50565b52 1a56431a 5a5e5359 5e505f43  PV[R.VC.Z^SY^P_C
    140009010 4e6f7274 6820506f 696e7420 6c696768  North Point ligh
   ```

   The 16 bytes before "North Point lighthouse" read as nonsense: `50 56 5B 52 1A 56 43 1A 5A 5E 53 59 5E 50 5F 43`. `strings` shows the last eight as `Z^SY^P_C`.
3. **The key from the logbook.** Codes are words joined by dashes. `1A` appears twice, between groups of printable bytes, where dashes would sit. If `1A` is `-` (`0x2D`), the key is `0x1A ^ 0x2D = 0x37`.
4. **The key from the code.** Follow "Tonight's signal code: " to its function. The Decompiler shows something like:

   ```c
   for (local_c = 0; local_c < 0x10; local_c = local_c + 1) {
     local_68[local_c] = (&DAT_140009000)[local_c] ^ 0x37;
   }
   local_58 = 0;
   iVar1 = strcmp(local_48,local_68);
   ```

   Sixteen bytes (`0x10`), each XORed with `0x37`, then compared with your input. Both routes agree.
5. **Decode.**

   ```bash
   python -c "print(bytes(b ^ 0x37 for b in bytes.fromhex('50565b521a56431a5a5e53595e505f43')))"
   ```

   It prints `b'gale-at-midnight'`. By hand: `0x50 ^ 0x37 = 0x67`, `g`; `0x56 ^ 0x37 = 0x61`, `a`; and so on.

**Common slips**

- Typing the stored bytes (`PV[R...`). They are the hidden form, and the lamp stays dark.
- Using `0x5A`, the key from Exercise 3.5. Each program picks its own key; find it from a known byte or from the code.

**What this teaches.** A known piece of the original, here the dashes, is enough to find a single-byte XOR key. Then the code confirms it, and the decoding takes one line.

## Lab 3B: The weather station logger

**Answer:** `-43`, which is -4.3 °C. The program prints "Log confirmed. Frost warning issued." and exits with 0.

The source is [lab/ch03/labB_weather.c](../../ch03/labB_weather.c).

1. **Find the loop.** Follow "Lowest reading tonight (tenths of a degree): " to its function. Below the `strtol` call the Decompiler shows a loop like this:

   ```c
   local_10 = 0x7fff;
   for (local_14 = 0; local_14 < 0xc; local_14 = local_14 + 1) {
     if ((&DAT_140009000)[local_14] != -0x8000) {
       if ((short)(&DAT_140009000)[local_14] < local_10) {
         local_10 = (int)(short)(&DAT_140009000)[local_14];
       }
     }
   }
   if (local_18 == local_10) {
     puts("Log confirmed. Frost warning issued.");
   ```

   `0xc` is 12 readings. The `short` casts say each one is 2 bytes and signed. The loop keeps the smallest value, and skips any reading equal to `-0x8000`.
2. **Dump the readings.** They are the first 24 bytes of `.rdata`:

   ```
    140009000 34002f00 1f001200 0400f7ff ebff0080  4./.............
    140009010 deffd5ff e5fff8ff 48696c6c 746f7020  ........Hilltop
   ```

3. **Read each one.** Take two bytes, reverse them, and read the result as a signed 16-bit value:

   | Bytes | Hex | Signed |
   | --- | --- | --- |
   | `34 00` | `0x0034` | 52 |
   | `2F 00` | `0x002F` | 47 |
   | `1F 00` | `0x001F` | 31 |
   | `12 00` | `0x0012` | 18 |
   | `04 00` | `0x0004` | 4 |
   | `F7 FF` | `0xFFF7` | -9 |
   | `EB FF` | `0xFFEB` | -21 |
   | `00 80` | `0x8000` | -32768: the offline marker, skipped |
   | `DE FF` | `0xFFDE` | -34 |
   | `D5 FF` | `0xFFD5` | -43 |
   | `E5 FF` | `0xFFE5` | -27 |
   | `F8 FF` | `0xFFF8` | -8 |

   A value starting with `F` is a small negative number. For `0xFFD5`: flip the bits to `0x002A`, add 1 to get `0x2B`, which is 43, so the value is -43.
4. **The answer.** Skipping `0x8000`, the lowest is -43.

**Common slips**

- `65493`: `0xFFD5` read as unsigned. The code compares the values as `short`, so they are signed.
- `-32768`: the smallest number in the table, but the loop skips it. It is a marker for "no reading", not a temperature.
- `-11520` or similar: the two bytes not reversed (`0xD5FF`).

**What this teaches.** The dump only holds bytes. The code says how many to take (2), how to read them (signed), and which values to leave out. Read it before you trust the numbers.
