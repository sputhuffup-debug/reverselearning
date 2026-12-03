# Chapter 23 labs: walkthroughs

SPOILERS for the two labs in [Chapter 23](../../../docs/chapters/23-ghidra-scripting.md#labs). Try each lab first. Offsets don't depend on the compiler; addresses, `FUN_` names and the exact instructions are representative of MinGW GCC at `-O0`. The complete scripts are [Ch23LabFerry.java](Ch23LabFerry.java) and [Ch23LabSaveGame.java](Ch23LabSaveGame.java); CI runs them headless (see [scripts.psd1](scripts.psd1)).

## Lab 23A: The ferry's booking manifest

**Answer:** booking `MZ4-61` (record 11, deck 1, flags 0x06) is held. `ferry.exe` prints "Booking MZ4-61 released. Board at deck 1."

**By hand.**

1. "No such booking." leads to `main`. Its loop computes `i * 12` as `add rax, rax`, `add rax, rdx`, `shl rax, 2` (i × 3 × 4), adds the manifest's address from a `LEA` into `.data`, and calls a small function with that record and a local buffer. Then it calls `strcmp` with the buffer and your line.
2. The small function is the decoder: a loop of 6 (`cmp dword ptr [rbp-4], 5`, `jle`) that XORs each byte with a constant (`xor edx, 0x5c`), then writes a 0 at position 6.
3. After a match, `main` takes another `LEA` to the manifest plus 8, reads that byte, and tests `and eax, 4`: the held flag. The message prints the byte at offset 7: the deck.
4. The record, 12 bytes: `char ref[7]` 0x00 (six encoded characters and a zero), `byte deck` 0x07, `byte flags` 0x08, `byte passengers` 0x09, `ushort fare` 0x0A. The prompt gives the count, 16.
5. By hand, record 1 starts `17 04 68`; XOR 0x5C gives `K`, `X`, `4`.

**The script.** `TODO 1` holds the layout (12, 16, 0, 6, 7, 8, 0x04). `TODO 2` is Exercise 23.3's search, from "No such booking". `TODO 3` keeps the lowest `.data` address among `main`'s `LEA`s: the second `LEA` (manifest + 8) is higher, and taking the first one seen works too here, but not in general. `TODO 4` takes the first call after that `LEA` and reads the `XOR`'s scalar, as Exercise 23.3 does. `TODO 5` loops as in Exercise 23.4.

**Output** (addresses and names vary):

```text
main is FUN_140001528 at 140001528
Manifest at 140008000
decoder is FUN_1400014d4 at 1400014d4, key 0x5c
 1 KX4-19 deck 4 flags 0x01
 ...
11 MZ4-61 deck 1 flags 0x06 HELD
 ...
16 NB6-17 deck 2 flags 0x01
Bookings: 16
Held booking: MZ4-61
```

Any other reference gives "is not on hold." (for example `KX4-19`), and a made-up one "No such booking.".

**What this teaches:** a script can take its constants from the code (the key, the table) and its layout from your notes. The parts it finds itself survive a rebuild with a new key.

## Lab 23B: The board game's save slot

**Answer:** the blue flag stands on `f7`. `savegame.exe` prints "Game resumed. Blue to move."

**By hand.**

1. "Wrong square. The save stays locked." leads to `main`. Its first call passes a `LEA` into `.data` (the save slot), a local array and 24: `load_slot`. It later calls `find_flag` with the array, the count, 1 and two out parameters, and compares your two characters with `'a' + file` and `'1' + rank`.
2. `load_slot` compares the first 4 bytes with "HSG1" (`memcmp`), and the 2-byte field at 0x06 with 24. The slot: `char magic[4]` 0x00, `byte version` 0x04, `byte to_move` 0x05, `ushort count` 0x06 (18), `ushort pieces[24]` 0x08. `main` prints "blue to move" when `to_move` is 1.
3. In the loop, word i is XORed with a key made from the counter: `imul ax, ax, 0x111`, then `add ax, 0x3c5a`. So key(i) = 0x3C5A + i × 0x111, kept to 16 bits.
4. The decoded word is split five times: `and 7` (file, bits 0–2), `shr 3`, `and 7` (rank, bits 3–5), `shr 6`, `and 7` (kind, bits 6–8), `shr 9`, `and 1` (side, bit 9) and `shr 0xf`, `and 1` (captured, bit 15). Bits 10–14 are noise. Each goes into a 5-byte `piece` record.
5. `find_flag` returns the first piece with kind 4, side 1 and captured 0. So kind 4 is the flag and side 1 is blue. Kinds 0 to 3 are named by the board, not the code; the script calls them scout, frigate, tower and admiral.
6. By hand: word 3 is 0xDCB7 and its key is 0x3C5A + 3 × 0x111 = 0x3F8D. 0xDCB7 ^ 0x3F8D = 0xE33A: file 2, rank 7 (counting from 0), kind 4, side 1, captured. That is a blue flag on `c8`, taken. Word 12, 0x7213 ^ 0x4926 = 0x3B35 with noise bits: file 5, rank 6, kind 4, side 1, not captured: `f7`.

**The script.** `TODO 1` holds the offsets, the key's seed and step, and the kind names. `TODO 3` finds the slot as in Lab 23A. `TODO 4` checks "HSG1" and reads the count as two bytes, low byte first. `TODO 5` decodes and unpacks each word, and `TODO 6` fills an 8 × 8 `char` array and prints it from rank 8 down.

**Output** (end):

```text
8 ....a.f.
7 s..t.x..
6 .f.....s
5 ........
4 ........
3 .S.....F
2 S.F..TS.
1 ...XA...
  abcdefgh   (blue lower case, red upper case; s scout, f frigate, t tower, a admiral, x flag)
Pieces: 18, captured: 3
Blue flag: f7
```

**Traps:** `c8` is a blue flag that was captured; a script that ignores bit 15 finds it first. `d1` is red's flag. Using 0x3C5A for every word decodes word 0 only.

**What this teaches:** a save file or a packet is a header plus records. Check the header before you trust the records, and work out the key's formula from the code that builds it, by hand, on two words.
