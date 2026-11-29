# Chapter 21 extra credit: hints and expected results

SPOILERS for the challenges in [Beyond this chapter](../../../docs/chapters/21-bit-flags-enums-and-equates.md#beyond-this-chapter). This file also repeats answers from Chapters 19 to 21, so finish them first.

Offsets are for Windows x64 with MinGW-w64 GCC. Instruction choices and registers can differ with your GCC version; offsets and sizes don't. The full layouts are in [structs.h](../ch19/structs.h).

## Challenge 1: Name the part flags in every program (★★)

**Hints**

- The enum must be 1 byte, the size of `item.flags`. A 4-byte enum won't fit the row without overwriting the padding byte and `reorder`.
- `ex1` tests 0x04 and `ex3` tests 0x01. Bit 0x02 is never tested, but it is set in the data, so give it a name too.
- Update a program's copy from the archive by right-clicking `item` under the program → Update from Archive. If the option isn't offered, see "If the archive and the program disagree" in [Chapter 20](../../../docs/chapters/20-structs-in-x64dbg-and-type-archives.md#exercise-203-apply-it-in-ex3-and-solve-it-35-min).
- The count that `main` passes to `find_item` is a plain `mov edx, 8`. In the Listing, put the cursor on the 8 and press `E`.

**Expected results**

| Name (yours may differ) | Value | Seen in |
| --- | --- | --- |
| `TRACKED` | 0x01 | `ex3`'s `worst_shortfall` |
| `FRAGILE` | 0x02 | the data only |
| `RESERVED` | 0x04 | `ex1`'s `main` |

With the enum applied, the decompiler shows the tests as `it->flags & RESERVED` and `it->flags & TRACKED`, or close to it. Entries whose flags combine two bits may show as names joined with `|`, or as a plain number. Examples are `gasket` (0x03) and `keystone` (0x06). Which one depends on the Ghidra version; note what yours does.

An equate suits the count 8: it is a one-off number, not a value a variable holds. An enum suits `flags`, because every use of the field gets the names at once.
