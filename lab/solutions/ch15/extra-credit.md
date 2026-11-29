# Chapter 15 extra credit: hints and expected results

SPOILERS for the challenges in [Beyond this chapter](../../../docs/chapters/15-branches-loops-and-switches.md#beyond-this-chapter) of [Chapter 15: Branches, loops and switches](../../../docs/chapters/15-branches-loops-and-switches.md). Try each challenge first, then read the hint, and only then the expected result.

The expected results were checked with MinGW-w64 GCC 13 at the flags given. The kit's w64devkit may ship a newer GCC, so registers, offsets, the order of blocks and sometimes the exact shape can differ. If yours differs, describe what you see and why; that is the point of the exercise.

Build every copy in a folder of your own, outside the repo, with the Makefile's flags:

```bash
gcc -O0 -s -Wall ex1_sparse.c -o ex1_sparse.exe
```

## 1. The table that disappears (★)

**Hint.** Search the Listing for `switchD` and for a `jmp` through a register. If neither is there, look for a run of `cmp eax, <constant>` with a `je` after each one. GCC decides per switch, so try more than one layout.

**Expected result.**

- With every label far apart, for example 10, 200, 3000, 40, 500, 6000, 77, 800 and 9999 for cases 1 to 9, the table is gone. There is no `switchD`, no `switchdataD` and no indirect `jmp`.
- In its place is a small search tree. GCC tests the largest value first: `cmp eax, 0x270f` (9999), `je`, then the same `cmp` with `jg` to the default, then the next value down. The last few values get a plain `cmp` and `je`. Our build used about 20 compares for 10 cases.
- Case 0 is tested near the end of the chain, with `test eax, eax` and `je`.
- The decompiler still shows a `switch` or a chain of `if`s; it rebuilds the C either way.
- With only one label moved, for example case 9 to 90 or to 200, GCC 13 kept a table for cases 0 to 8 (9 entries) and tested the moved case with its own compare. The code checks `cmp eax, 8` and `jg` to that compare first, then `js` and `ja` to the default, then the table.
- The rule of thumb: when most entries of a table would point to `default`, GCC compares instead. The exact threshold depends on the GCC version.
- The vault still opens, with the new labels in the old order. With the labels above, that is `40`, `10`, `6000`, `3000`, `77`.

## 2. ex1 at -O2 (★★)

**Hint.** The range check and the indirect `jmp` are still close together, but the table's address may be loaded much earlier, before the menu loop starts. Look for a `lea` of a `.rdata` address into a register that survives calls (RBX, RSI, RDI, R12 to R15).

**Expected result.**

- The jump table is still there, with 10 entries for cases 0 to 9.
- The range check reads the option from the stack, because `sscanf` writes it through a pointer: `cmp dword ptr [rsp+0x2c], 9` and `ja` to the default.
- In our build, `lea rsi, [table]` sits in `main`'s prologue, once, before the loop. The lookup is then `movsx rax, dword ptr [rsi+rax*4]`, `add rax, rsi`, `jmp rax`. [Chapter 11](../../../docs/chapters/11-optimized-code.md)'s "values kept in registers" in action.
- Ghidra should still recover the switch and name the cases; check this on Windows. If it doesn't, read the table by hand as in [Switches in Ghidra](../../../docs/chapters/15-branches-loops-and-switches.md#switches-in-ghidra).
- The case bodies lose their `if`s. `stage = (stage == 2) ? 3 : 0` becomes `cmp`, `sete al` and `lea eax, [rax+rax*2]`: a 0 or 1 times 3. The other cases use `add eax, eax` (times 2) and `sal eax, 2` (times 4) the same way.
- `main` may sit in a section called `.text.startup` in the object file; in the `.exe` it is part of `.text`.
- The vault answer is unchanged: `4`, `1`, `6`, `3`, `7`.

## 3. ex2 from x64dbg alone (★★★)

**Hint.** Find "Wrong code." in the string references; the `call` just above the `test eax, eax` before it is `check`. In graph view, each loop is a block with an arrow back up. Put a breakpoint on the instruction just after the second loop's back edge: by then the expected array is built and reversed.

**Expected result.**

- A command such as `bpcnd <address>, dl != al` on the compare in the third loop works as in Exercise 15.5. Any address works with `bp`, then `bpcnd` to add the condition.
- With a breakpoint after the second loop, one `dump` of the array's address, such as `dump rbp-0x16` in our build, shows all eight digits in the text column of the dump before any compare runs.
- So one run with one wrong guess is enough. The door code is `11389730`.
- If the dump shows `03798311`, the breakpoint is between the first and second loops: those are the digits before they are reversed.
