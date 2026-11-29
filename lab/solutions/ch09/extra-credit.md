# Chapter 9 extra credit: hints and expected results

SPOILERS for the challenges in [Beyond this chapter](../../../docs/chapters/09-capstone-solve-and-patch-ex3.md#beyond-this-chapter). Try each challenge first.

Addresses and stack offsets below come from MinGW GCC at `-O0`. Your build may use different offsets; the shapes stay the same.

## 1. Catch the key as it is written (★★)

**Hints**

- Just before the call to `decode`, the code runs `lea rax, [rbp-0x4f]`, then `mov rcx, rax`, and sets EDX to `0xe`.
- Stop on the `call`, right-click RCX → Follow in Dump, and note the address. Press F8, and the dump shows the change in place.
- The key buffer sits 15 bytes below the input buffer at `[rbp-0x40]`.

**Expected results**

- Offset: `rbp-0x4f` (Ghidra's `local_57`).
- Before `decode`: leftover stack bytes, different on each run.
- After `decode`: `52 33 76 33 72 73 31 6E 67 5F 44 34 79 31 00`, which is `R3v3rs1ng_D4y1` and its terminating zero.
## 2. Make ex3 tell you its key (★★★)

**Hints**

- In the "Bad license key." branch, the code loads the message with `lea rax, [rip+...]` (7 bytes: `48 8D 05` and a 4-byte offset), then `mov rcx, rax` and `call puts`.
- The decoded key is still in `main`'s frame at that point, at the offset you found in challenge 1.
- In x64dbg, press Space on that `lea`, type `lea rax, [rbp-0x4F]`, and tick "Fill with NOPs". Save with Patch File under a new name.

**Expected results**

- Original: `lea rax, [rip+...]`, bytes `48 8D 05 xx xx xx xx`. New: `lea rax, [rbp-0x4F]`, bytes `48 8D 45 B1`, then `90 90 90`.
- Run outside the debugger with a wrong key, the patched copy prints `R3v3rs1ng_D4y1` instead of "Bad license key.".
- Under x64dbg it still prints "Debugger detected. Bye." unless you also patch or bypass the check.
## 3. Write a crackme for a partner (★★★)

**Hints for the author**

- Combine two of: a length check, `strcmp` or `memcmp`, a computed serial, an XOR-hidden secret, `IsDebuggerPresent`.
- If your decoder stops at a zero byte, pick a key that turns no character of the secret into `0x00`.
- Build with `gcc -O0 -s` and test it yourself with the right and a wrong answer before you swap.

**Hints for the solver**

- Start the same way as in Chapters 7 to 9: Defined Strings, then Imports, then the references to the failure message.
- For a hidden secret, find the decoder, then the three facts: where the bytes are, the key, and the count.

**Expected results**

- The solver's secret matches the author's source, and the program accepts it.
- The write-up names each check, how it was found, and the offset of any patched instruction.
