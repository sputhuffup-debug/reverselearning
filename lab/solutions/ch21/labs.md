# Chapter 21 labs: walkthroughs

SPOILERS for the two labs in [Chapter 21](../../../docs/chapters/21-bit-flags-enums-and-equates.md#labs). Try each lab first. Offsets and bit ranges don't depend on the compiler; the instructions quoted are representative of MinGW GCC at `-O0` and can differ on your build.

## Lab 21A: The smart lock's fob code

**Answer:** fob code `D7250011` (`0xd7250011` works too).

**The path.**

1. "Front door unlocked." leads to `main`. It reads the code with `sscanf` and `%x`, calls `memset` on an 8-byte local, and passes the code and the local's address to `unpack`.
2. `unpack` has three `shr`/`and` pairs and one plain store:

   | Bits of the code | Instructions | Stored at | Field |
   | --- | --- | --- | --- |
   | 24–31 | `shr eax, 0x18` | 0x00, 1 byte | `door` |
   | 20–23 | `shr eax, 0x14`, `and eax, 0xf` | 0x04, 4 bytes | `mode` (enum) |
   | 16–19 | `shr eax, 0x10`, `and eax, 0xf` | 0x01, 1 byte | `slot` |
   | 0–15 | a word store of the low half | 0x02, 2 bytes | `perms` |

   It returns true only if `door` is 0xD7 (`cmp al, 0xd7`; an equate `DOOR_ID`) and `mode` is at most 3 (`cmp eax, 3`, `ja`: unsigned, so an enum).
3. `main` prints the mode with a table of four string pointers: "home", "away", "night", "vacation". So `enum lock_mode { MODE_HOME, MODE_AWAY, MODE_NIGHT, MODE_VACATION }`, 4 bytes.
4. Before that, `main` loads the constant 0x20, shifts it right by the slot (`sar edx, cl`) and tests bit 0. 0x20 is binary 100000: only slot 5 is enrolled.
5. `apply_mode` is a `switch` on `mode` (a compare tree at `-O0`, not a jump table, with only four cases):
   - home: `or eax, 0x10`, sets 0x0010
   - away: `and eax, 0xfffffffb`, clears 0x0004
   - night: `xor ah, 2`, toggles 0x0200
   - vacation: `and ax, 0x108`, keeps only 0x0008 and 0x0100
6. The checks in `main`, in order:
   - `test ax, ax`, `jns`: bit 15 (0x8000) must be clear, or "Tamper alarm."
   - `cmp eax, 2`: the mode must be night.
   - `and eax, 0x105`, `cmp eax, 1`: 0x0001 set, 0x0004 and 0x0100 clear.
   - `cmp ax, 0x211`: the final word must be exactly 0x0211.
7. Name the bits in a 2-byte enum `perms`: 0x0001 `PERM_FRONT`, 0x0004 `PERM_GUEST`, 0x0008 `PERM_ADMIN`, 0x0010 `PERM_LOG`, 0x0100 `PERM_LOCKOUT`, 0x0200 `PERM_PETDOOR`, 0x8000 `PERM_TAMPER` (0x0002 is never tested; any name is fine).
8. Night mode flips 0x0200, so you type 0x0211 ^ 0x0200 = 0x0011. The code is 0xD7 << 24 | 2 << 20 | 5 << 16 | 0x0011 = `D7250011`.

**Traps:** `D7250211` types the final word, and the toggle turns the pet door off again. Another mode (`D7150011`) or slot (`D7240011`) fails earlier, with its own message.

**What this teaches:** read every check, not only the last one, and run the program's own change backwards. A bitmap constant such as 0x20 is a set of flags too.

## Lab 21B: The comic shop's showcase

**Answer:** catalog `1212` ("Night Lantern #1"), value `2295`.

**The path.**

1. "Appraisal rejected." leads to `main`. The first call passes an address in `.data`, the count 12 and the address of a local (an out parameter): `pick_showcase`. `main` accepts your numbers only if the catalog matches the returned record and the value matches the local.
2. The loop's stride is 0x18. The record: `ushort catalog` 0x00, `ushort info` 0x02, `char title[20]` 0x04.
3. In `pick_showcase`, `info` is split:
   - `shr ax, 8` then `and eax, 0x94`, `cmp eax, 4`, `jne` skip: of the flags in bits 8–15, 0x04 must be set and 0x10 and 0x80 clear.
   - `and eax, 0xf`, `cmp eax, 2`, `jbe` skip: the grade in bits 0–3 must be above 2 (unsigned, so an enum).
   It then calls `appraise(info)` and keeps the highest value, writing it through the out parameter.
4. `appraise` starts with a jump table on `info & 0xf` (`cmp eax, 6`, `ja` default 0): grades 0 to 6 give 5, 12, 30, 70, 150, 320, 700. Then a small `switch` on `(info >> 4) & 3` multiplies by 8, 4 or 2 for eras 0, 1, 2; era 3 has no case, so it stays. Then flag 0x01 adds 250 (`add ..., 0xfa`), and flag 0x02 adds half the value so far (`sar eax, 1` after a sign fix).
5. Name them: grades POOR, FAIR, GOOD, FINE, VERY_FINE, NEAR_MINT, MINT; eras GOLDEN, SILVER, BRONZE, MODERN (8x, 4x, 2x, 1x); flags SIGNED 0x01, VARIANT 0x02, FIRST_PRINT 0x04, SLABBED 0x08, RESTORED 0x10, TORN 0x80.
6. Decode the table:

   | Catalog | info | Grade | Era | Flags | Showcase? | Value |
   | --- | --- | --- | --- | --- | --- | --- |
   | 1201 | 0x0532 | GOOD | modern | signed, first | no (grade) | 280 |
   | 1202 | 0x0414 | VERY_FINE | silver | first | yes | 600 |
   | 1203 | 0x8506 | MINT | golden | signed, first, torn | no (torn) | 5850 |
   | 1204 | 0x0525 | NEAR_MINT | bronze | signed, first | yes | 890 |
   | 1205 | 0x1415 | NEAR_MINT | silver | first, restored | no (restored) | 1280 |
   | 1206 | 0x0C04 | VERY_FINE | golden | first, slabbed | yes | 1200 |
   | 1207 | 0x0403 | FINE | golden | first | yes | 560 |
   | 1208 | 0x0013 | FINE | silver | none | no (not a first print) | 280 |
   | 1209 | 0x0614 | VERY_FINE | silver | variant, first | yes | 900 |
   | 1210 | 0x0503 | FINE | golden | signed, first | yes | 810 |
   | 1211 | 0x0434 | VERY_FINE | modern | first | yes | 150 |
   | 1212 | 0x0715 | NEAR_MINT | silver | signed, variant, first | yes | 2295 |

7. For 1212: 320 × 4 = 1280, plus 250 = 1530, plus 1530 / 2 = 765, gives 2295.

**Traps:** 1203 is worth the most but is torn. 1212 at 1530 misses the variant bonus, and adding the half before the signature gives 2170. Slabbed (0x08) isn't in the mask, so 1206 stays in the running, but it is only second.

**What this teaches:** name the enums and flags first, and the decompiler turns a page of shifts and masks into a rule you can apply to a table by hand.
