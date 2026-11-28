# Day 2 extra credit: hints and expected results

SPOILERS for the "Beyond this lesson" challenges in [docs/day2-training.md](../../../docs/day2-training.md). Try each challenge first.

The expected results below come from MinGW-w64 GCC 13 builds. The kit's w64devkit GCC may be newer, so instruction choice, register names and counts can differ. Where they do, the pattern still holds: check what you see against the reasoning, not against the exact numbers.

Build commands, from the Devkit shell in the `lab` folder:

```bash
gcc -s -Wall -O1 day1/ex2_serial.c -o bin/day2/ex2o1.exe
gcc -s -Wall -O3 day1/ex2_serial.c -o bin/day2/ex2o3.exe
gcc -s -Wall -Os day1/ex2_serial.c -o bin/day2/ex2os.exe
gcc -s -Wall -O2 -S -masm=intel day2/ex4_chain.c -o bin/day2/ex4o2.s   # GCC's own assembly
```

## 1. The optimization ladder for ex2 (★)

**Hints.** Find `main` from "Invalid serial." in each build, as in Exercise 1.2. Look for `0x1337` (4919) and `0xC0FFEE` first; the multiply sits between them.

**Expected results.**

| Build | `make_serial` separate? | `h * 31` done with | Instructions in `main` (GCC 13) |
| --- | --- | --- | --- |
| `-O0` (`ex2.exe`) | Yes | `shl` by 5, then `sub` | about 66, plus `make_serial` |
| `-O1` | No, inlined | `shl` by 5, then `sub` | about 70 |
| `-O2` (`ex2o2.exe`) | No, inlined | `shl` by 5, then `sub` | about 63 |
| `-O3` | No, inlined | `shl` by 5, then `sub` | about 63; identical to `-O2` here |
| `-Os` | No, inlined | `imul eax, eax, 0x1f` | about 51 |

`make_serial` is `static` and called once, so GCC inlines it from `-O1` up. `-Os` optimizes for size, and one `imul` is shorter than a shift and a subtract. That is why 31 shows up as a number again only in the `-Os` build. In some builds `0x1337` appears twice, because the compiler copied the loop's start onto two paths.

The keygen works for every build: the algorithm never changes, only its encoding.

## 2. Which functions survive in ex4? (★★)

**Hints.** Follow the chain from `main`, as in Exercises 2.1 and 3.1. For the remainder, look at the end of `zone_key` for `imul` with `0x55e63b89`, or for a `div`.

**Expected results.**

| Build | `rotl` | `zone_key`, `check_door`, `check_zone`, `check_access` | Last instruction of `check_access` and `check_zone` | Remainder |
| --- | --- | --- | --- | --- |
| `-O0` | Separate function | All separate | `call` then `leave`/`ret` | Magic multiply, `shr rax, 0x20` then `shr eax, 0x19` |
| `-O1` | Inlined as `rol` | All separate | `call` then `ret`: no tail calls | Magic multiply, `shr rax, 0x39` |
| `-O2` | Inlined as `rol` | All separate | `jmp` | Magic multiply, `shr rax, 0x39` |
| `-O3` | Inlined as `rol` | All separate | `jmp` | Same as `-O2` |
| `-Os` | Inlined as `rol` | All separate | `jmp` | `div ecx` with ECX = 100000000 |

- The four larger functions survive at every level because the source marks them `noipa`, which forbids inlining. Without it, `-O2` would fold most of the chain into `main`.
- GCC turns tail calls into `jmp` from `-O2` up (`-foptimize-sibling-calls`). `-O1` keeps every `call`.
- `-Os` uses `div`, because one divide instruction is shorter than the multiply, shift, multiply-back and subtract. It is slower, but `-Os` trades speed for size.

## 3. Recover a division from its magic number (★★)

**Hints.**

- Unsigned: `mov` or `movzx` to widen, `imul` by the magic number, then `shr`. Signed: `movsx`, `imul`, `sar`, and a `sar ..., 0x1f` and `sub` pair that rounds toward zero.
- Add every shift that follows the multiply. A high-half multiply (`mul` or `imul` that leaves the result in EDX or the top of RAX) counts as a shift of 32.
- The divisor is about 2^(total shift) / magic. In Python: `round(2**37 / 0x88888889)` gives 60.
- If the result is not close to a whole number, you missed a shift, or the code adds the dividend back (see below).

**Expected results.** You should get a whole number every time, and the program's output should match `x / d` on your test inputs.

Some divisors need a 33-bit magic number, and unsigned division by 7 is the usual example. GCC takes the high half of x × magic as q, then computes `(((x - q) >> 1) + q) >> 2`. In that case add 2^32 to the magic number: divisor ≈ 2^(total shift) / (2^32 + magic).

For `x / 7`, GCC 13 emits `imul rax, rax, 0x24924925`, `shr rax, 0x20`, `sub`, `shr ecx`, `add` and `shr eax, 2`. The total shift is 32 + 1 + 2 = 35, and 2^35 / (2^32 + `0x24924925`) is 7.0.

For signed code, test a negative input. C rounds toward zero, so `-7 / 2` is `-3`, not `-4`. The `sub` of the sign mask is what makes that happen.

## 4. Break the tail call (★★★)

**Hints.** A `jmp` is only possible when the caller has nothing left to do and its frame is no longer needed. The callee must also fit its stack arguments into the space the caller itself received.

**Expected results** with GCC 13 at `-O2`. The unchanged `check_access` ends in `jmp`.

| Change to `check_access` | Ends in | Why |
| --- | --- | --- |
| `return check_zone(code, 7) + 1;` | `call`, then `add eax, 1` and `ret` | Work is left after the call: the add |
| `return !check_zone(code, 7);` | `call`, then `test`, `sete`, `movzx` and `ret` | Work is left: the result must be turned into 0 or 1 |
| Pass `&local` to a helper | `call` | The helper receives a pointer into `check_access`'s frame, so the frame must outlive the call. This is the same reason as `check_pass` in `ex5` |
| `return zone_key(code, 4, 12, 5, 0xC0DE, 0x2026);` | `call` | `zone_key` needs two stack arguments. `check_access` received only the 32-byte shadow space, so it has nowhere to put them once its own frame is gone |
| Return `long long` from `check_access` | `call`, then `cdqe` and `ret` | Work is left: the `int` result must be sign-extended to 64 bits |

The fourth case surprises most people, because nothing is done after the call. Look at where arguments 5 and 6 would have to go after a `jmp`: at `[rsp+0x28]` and `[rsp+0x30]` on entry to the callee. Those slots belong to the caller's caller, which never reserved them.

## 5. ex4's code from the -O2 Listing alone (★★★)

**Hints.**

- List the inputs first: ECX, EDX, R8D, R9D, and the two stack slots at `[rsp+0x28]` and `[rsp+0x30]`.
- `imul edx, edx, 0x1eef` is `floor * 7919`; `imul eax, ecx, 0xf4243` is `zone * 1000003`.
- `rol edx, cl` rotates left by CL, and CL was loaded from R9D.
- The tail end is a remainder, as in worked example 3: magic `0x55e63b89`, total shift 57, then `imul` by the divisor and `sub`.

**Expected pseudo-code:**

```
k = zone * 1000003 + floor * 7919 + door    // two imul, two add
k = rotl(k, shift)                          // mov ecx, r9d; rol edx, cl
k = k ^ salt                                // xor edx, [rsp+0x28]
k = k + pepper                              // add edx, [rsp+0x30]
q = (k * 0x55e63b89) >> 57                  // q = k / 100000000
return k - q * 100000000                    // k % 100000000
```

2^57 / `0x55e63b89` is 100000000.0…, which confirms the divisor. With `zone_key(7, 4, 12, 5, 0xC0DE, 0x2026)` the code is 25039268, the same as in the answer key and in [ex4\_code.py](ex4_code.py).

GCC may order the first three lines differently; any order that computes the same sum is right. All arithmetic is 32-bit, so mask with `& 0xFFFFFFFF` in Python after each step.

## 6. ex1 at -O2, side by side (★)

This was Exercise 1.1 in earlier versions of the guide.

**Hints.** Look at the first few instructions of each `main`, and look for `movabs`.

**Expected results.** It depends on the compiler build. `ex1o2`'s `main` has fewer instructions; it may still use RBP, because GCC realigns `main`'s stack with `and rsp, -16`. GCC may inline `strcmp` as 8-byte compares against `movabs` constants that hold the password in little-endian chunks; then the decompiler shows numbers, not a string. Either way the password is still `hunter2-ghidra`.

## 7. ex3 at -O2 (★)

This was Exercise 1.3 in earlier versions of the guide.

**Hints.** The XOR is no longer in a function of its own. Search `main`'s Listing for `0x42`.

**Expected results.** `decode` was inlined into `main`; the key is decoded into a buffer on `main`'s stack; it is still `R3v3rs1ng_D4y1`.

GCC 13 kept a plain byte loop, with `xor edx, 0x42` in it. If your build's loop uses XMM registers and `pxor` instead, it XORs 16 bytes at once. That is the packed form of the XMM instructions from Module 2B; the bytes left over are handled one at a time after it.

## 8. The shorter call stack (★★)

This was Exercise 3.2 in earlier versions of the guide.

**Hints.** A `jmp` pushes nothing.

**Expected results.** Only `main` (and the runtime) is above `check_door`; `check_access` and `check_zone` left no return address. RSP doesn't change at the `jmp` instructions. EDX at `check_door` holds `0x17E11A4`, which is 25039268, the same code as in `ex4.exe`.

For the stretch goal, expect Exact Function Bytes Match to pair mostly runtime functions, since the five changed shape. Data Reference Match should pair `main` once its strings are accepted, as in Exercise 1.3. The other functions use no strings of their own. Check which correlators, if any, pair them, and match the rest by hand from your notes.

## 9. ex6 at -O0 (★)

**Build:** `gcc -s -Wall -O0 day2/ex6_float.c -o bin/day2/ex6o0.exe`

**Hints.** Start at `range_km`'s prologue. Look for `movsd` with a memory operand at `[rbp+0x18]`.

**Expected results** with GCC 13:

- `range_km` saves ECX at `[rbp+0x10]` and XMM1 at `[rbp+0x18]` with `movsd`. Those are the home slots of arguments 1 and 2: a `double` uses the second slot because it is the second argument.
- `cvtsi2sd xmm1, dword ptr [rbp+0x10]` converts the `int` straight from memory, after a `pxor` that clears XMM1.
- `main` stores the result of `range_km` in its frame with `movq rax, xmm0` and a `mov` to the stack. It loads it back the same way to pass it to `rest_stops`. That round trip through RAX moves the 8 bytes without converting them.
- The three tests come in source order: `comisd` and `jb` for `km >= 812`, then `comisd` with the operands swapped and `jbe` for `km < 820`, then `cmp ..., 3`. At `-O2` the `stops == 3` test moves between the two compares, and the last jump becomes `ja` into the accept block.

The accepted input does not change: 58 litres.

## 10. float instead of double, and an equality test (★★)

**Hints.** The suffix tells you the type: `ss` for `float`, `sd` for `double`. A constant written as `0.9` without an `f` is a `double` in C, even in a `float` expression.

**Expected results** with GCC 13 at `-O2`, after replacing every `double` with `float` in a copy of `ex6_float.c`:

- `range_km` still starts with `cvtsi2sd` and `mulsd`, because `litres * 0.9` is a `double` expression. It then converts with `cvtsd2ss` and finishes with `divss` and `mulss`.
- `rest_stops` converts its `float` back with `cvtss2sd` before the `divsd` by 250.0, then uses `cvttsd2si`.
- `main`'s compares become `comiss`, with 4-byte constants in `.rdata`. 812.0 as a `float` is `0x444B0000`.

The mix of `ss` and `sd` instructions with `cvtss2sd` and `cvtsd2ss` between them is the sign of a `float` program using `double` constants. Adding `f` to every constant (`0.9f`) removes the conversions.

For the equality test, a copy that accepts only `km == 815.625` compiles to `ucomisd`. Then `jp` goes to the reject block and `je` to the accept block. The `jp` handles NaN: an unordered compare sets ZF, PF and CF, so ZF alone would call NaN equal to everything. GCC uses `ucomisd` for `==` and `!=`, and `comisd` for `<`, `<=`, `>` and `>=`.
