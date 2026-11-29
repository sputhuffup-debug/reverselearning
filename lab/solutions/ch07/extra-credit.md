# Chapter 7 extra credit: hints and expected results

SPOILERS for the challenge in [Beyond this chapter](../../../docs/chapters/07-first-steps-in-ghidra.md#beyond-this-chapter). Try it first.

Addresses and stack offsets below come from MinGW GCC at `-O0`. Your build may use different offsets; the shapes stay the same.

## 1. Swap serial algorithms (★★)

**Hints**

- The start value is the first `mov dword ptr [rbp-0x4], N` in the function. At `-O0`, GCC writes it in decimal in its own output, so convert to hex if you need to.
- A small multiplier often compiles to shifts and adds instead of `imul`. For example, `h * 33` becomes `shl eax, 5` then an `add`; a large one such as 131 stays `imul eax, edx, 0x83`. The decompiler folds both back into `*`.
- The final XOR is one `xor eax, <constant>` just before the epilogue. Right-click it in Ghidra to see it in hex.
- Keep the `& 0xFFFFFFFF` after each step in your keygen, as in `keygen_ex2.py`.

**Expected results**

- The keygen's output, in lower-case hex without `0x`, makes the partner's program print "Valid serial." for each of the three names.
- If only long names fail, the 32-bit mask is missing. If every name fails, recheck the start value and XOR constant in hex.
