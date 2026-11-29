# Chapter 13 extra credit: hints and expected results

SPOILERS for the "Beyond this chapter" challenges in [Chapter 13: Floating point](../../../docs/chapters/13-floating-point.md). Try each challenge first.

The expected results below come from MinGW-w64 GCC 13 builds. The kit's w64devkit GCC may be newer, so instruction choice, register names and counts can differ. Where they do, the pattern still holds: check what you see against the reasoning, not against the exact numbers.

## 1. ex6 at -O0 (★)

**Build:** `gcc -s -Wall -O0 ch13/ex6_float.c -o bin/ch13/ex6o0.exe`

**Hints.** Start at `range_km`'s prologue. Look for `movsd` with a memory operand at `[rbp+0x18]`.

**Expected results** with GCC 13:

- `range_km` saves ECX at `[rbp+0x10]` and XMM1 at `[rbp+0x18]` with `movsd`. Those are the home slots of arguments 1 and 2: a `double` uses the second slot because it is the second argument.
- `cvtsi2sd xmm1, dword ptr [rbp+0x10]` converts the `int` straight from memory, after a `pxor` that clears XMM1.
- `main` stores the result of `range_km` in its frame with `movq rax, xmm0` and a `mov` to the stack. It loads it back the same way to pass it to `rest_stops`. That round trip through RAX moves the 8 bytes without converting them.
- The three tests come in source order: `comisd` and `jb` for `km >= 812`, then `comisd` with the operands swapped and `jbe` for `km < 820`, then `cmp ..., 3`. At `-O2` the `stops == 3` test moves between the two compares, and the last jump becomes `ja` into the accept block.

The accepted input does not change: 58 litres.

## 2. float instead of double, and an equality test (★★)

**Hints.** The suffix tells you the type: `ss` for `float`, `sd` for `double`. A constant written as `0.9` without an `f` is a `double` in C, even in a `float` expression.

**Expected results** with GCC 13 at `-O2`, after replacing every `double` with `float` in a copy of `ex6_float.c`:

- `range_km` still starts with `cvtsi2sd` and `mulsd`, because `litres * 0.9` is a `double` expression. It then converts with `cvtsd2ss` and finishes with `divss` and `mulss`.
- `rest_stops` converts its `float` back with `cvtss2sd` before the `divsd` by 250.0, then uses `cvttsd2si`.
- `main`'s compares become `comiss`, with 4-byte constants in `.rdata`. 812.0 as a `float` is `0x444B0000`.

The mix of `ss` and `sd` instructions with `cvtss2sd` and `cvtsd2ss` between them is the sign of a `float` program using `double` constants. Adding `f` to every constant (`0.9f`) removes the conversions.

For the equality test, a copy that accepts only `km == 815.625` compiles to `ucomisd`. Then `jp` goes to the reject block and `je` to the accept block. The `jp` handles NaN: an unordered compare sets ZF, PF and CF, so ZF alone would call NaN equal to everything. GCC uses `ucomisd` for `==` and `!=`, and `comisd` for `<`, `<=`, `>` and `>=`.
