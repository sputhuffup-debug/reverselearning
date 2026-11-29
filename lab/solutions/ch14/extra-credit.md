# Chapter 14 extra credit: hints and expected results

SPOILERS for the "Beyond this chapter" challenges in [Chapter 14: Capstone: the boarding pass](../../../docs/chapters/14-capstone-the-boarding-pass.md). Try each challenge first.

The extra-credit challenges for the other chapters of this part are in [ch10](../ch10/extra-credit.md), [ch11](../ch11/extra-credit.md), [ch12](../ch12/extra-credit.md) and [ch13](../ch13/extra-credit.md).

The expected results below come from MinGW-w64 GCC 13 builds. The kit's w64devkit GCC may be newer, so instruction choice, register names and offsets can differ. Where they do, the pattern still holds: check what you see against the reasoning, not against the exact numbers.

## 1. ex5 at -O0 (★)

**Build:** `gcc -s -Wall -O0 ch14/ex5_boarding.c -o bin/ch14/ex5o0.exe`

**Hints.** Find `main` from "Boarding pass rejected." and follow the calls, as in Exercise 14.1. The function that builds the pass now makes calls of its own. Read the values loaded into ECX, EDX, R8D, R9D and `[rsp+0x20]` before each of them.

**Expected results** with GCC 13:

- Two functions exist that `ex5.exe` doesn't have: `build_pass` and a helper `put4`. At `-O2` both were inlined into `check_pass`.
- `check_pass` passes the address of its local buffer, `[rbp-0x10]`, to `build_pass` in RCX, then calls `same` with your input and the buffer.
- `build_pass` calls `put4` three times. Each call gets the buffer address in RCX (plus 0, 4 and 8), and four characters as four separate arguments.
- The first three characters go in EDX, R8D and R9D, and the fourth is argument 5, written with `mov dword ptr [rsp+0x20], ...`. `put4` reads it at `[rbp+0x30]`, as in the Chapter 10 frame table.
- The characters are small decimal numbers, one per argument: 70, 82, 52 and 77 are `F`, `R`, `4` and `M`. There is nothing in `.rdata` for the pass.
- `put4` writes one byte at a time, so the buffer gets 12 single-byte writes, plus `mov byte ptr [rax], 0` from `build_pass` for the terminator.

At `-O2` the same pass took three writes: an 8-byte value loaded from `.rdata` (`FR4ME-W4`), a 4-byte value (`LK3R`) and a zero byte. Inlining let GCC see all the constant characters at once and merge them.
