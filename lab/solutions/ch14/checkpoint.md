# Chapter 14 checkpoint: answer and model write-up

SPOILERS for the "Checkpoint" section of [Chapter 14: Capstone: the boarding pass](../../../docs/chapters/14-capstone-the-boarding-pass.md). Solve `checkpoint.exe` first, without reading [checkpoint.c](checkpoint.c).

The instruction details below come from a MinGW-w64 GCC 13 build at `-O2`. The kit's GCC may pick other registers or order, so compare the shapes, not the exact lines.

## The answer

`checkpoint.exe` asks for a locker number from 1 to 99, then a six-digit PIN. Each locker has its own PIN, so a single value is not a full answer. The full answer is the formula, and a keygen that prints the PIN for any locker.

| Locker | PIN |
| --- | --- |
| 7 | 748026 |
| 17 | 967829 |
| 42 | 578266 |
| 99 | 157906 |

The formula, with all arithmetic on 32-bit unsigned values:

```
scramble(x):  x ^= x >> 13;  x *= 0x5BD1E995;  x ^= x >> 15;  return x

h   = scramble(0x1F2E3D4C + locker * 0x9E3779B1)
h   = scramble(h ^ (3 << 16 | (locker / 10) << 8 | (locker % 10)))
PIN = h % 1000000
```

[checkpoint\_pin.py](checkpoint_pin.py) computes it: `python checkpoint_pin.py 42` prints 578266. CI runs it for locker 17.

## Grading notes

A solution passes when it has all of these:

- A working PIN for at least two lockers, checked against the program.
- The formula or a keygen that reproduces it, including both rounds of `scramble`.
- The call chain from `main` to the function that computes the PIN.
- Where arguments 5 and 6 travel, at the call and inside the callee.
- That `scramble` was inlined, and how the student could tell.
- How `/ 10`, `% 10` and `% 1000000` are done without a `div`.

A PIN read from a register in x64dbg is a good check, but on its own it is not the answer. The write-up must explain where the value comes from.

## Model write-up

**Summary.** `checkpoint.exe` opens a locker when the PIN matches a value computed from the locker number. The value is a hash of the locker number with fixed constants, reduced to six digits. I recovered the formula and wrote a keygen; locker 42 opens with 578266.

**How I found the check.** Defined Strings had "Locker open." and "Wrong PIN."; both are referenced from one function, which is `main`. `main` calls one function twice, with a prompt in RCX, a low and high limit in EDX and R8D, and a pointer in R9. That function prints the prompt, reads a line with `fgets` and converts it with `strtol`, so I named it `read_number`.

After the two reads, `main` loads the locker into ECX and the PIN into EDX and calls a function I named `pin_ok`. Its result goes to `test eax, eax`, which picks "Locker open." or "Wrong PIN.".

**Call chain.** `main` → `read_number` (twice), then `main` → `pin_ok` → `locker_pin`. x64dbg's Call Stack tab showed the same chain with a breakpoint on `locker_pin`'s first instruction.

**pin\_ok.** It saves EBX with `push rbx` and keeps the PIN in EBX across the call, since EBX is non-volatile. It multiplies the locker by `0xCCCCCCCD` and shifts the product right by 35. 2^35 / `0xCCCCCCCD` is 9.99999…, so that is `locker / 10`.

The next lines compute q × 10 with `lea eax, [r8+r8*4]` and `add eax, eax`, then subtract it from the locker. That is `locker % 10`. So `pin_ok` calls `locker_pin(locker, 3, locker / 10, locker % 10, 0x1F2E3D4C, 0x9E3779B1)`.

The four register arguments go in ECX, EDX, R8D and R9D. `0x1F2E3D4C` is written to `[rsp+0x20]` and `0x9E3779B1` to `[rsp+0x28]`, which are arguments 5 and 6. I set the signature to `uint locker_pin(uint locker, uint bank, uint row, uint col, uint seed, uint mult)`.

**Not a tail call.** After `locker_pin` returns, `pin_ok` still compares the result with the PIN (`cmp eax, ebx`, `sete al`). Work is left after the call, so it stays a `call`.

**locker\_pin.** It has no frame of its own and reads arguments 5 and 6 at `[rsp+0x28]` and `[rsp+0x30]`. It computes `seed + locker * mult`, then runs the same three steps twice: `shr` by 13 and `xor`, `imul` by `0x5BD1E995`, `shr` by 15 and `xor`. The same constant and shifts twice in a row is a helper that was inlined twice, so I called it `scramble`.

Between the two rounds it builds `bank << 16 | row << 8 | col` with two `shl` and two `or`, and XORs it in. At the end, `imul` by `0x431BDE83` and a total shift of 50 is a divide by 1000000, since 2^50 / `0x431BDE83` is 999999.9998…. The `imul` by 1000000 and `sub` that follow make it `% 1000000`.

**Verification.** My Python version prints 578266 for locker 42 and 748026 for locker 7, and the program accepts both. A PIN that is one off is rejected. In x64dbg, with a breakpoint on the `cmp eax, ebx` in `pin_ok`, EAX held the expected PIN in hex: `0x8D2DA` is 578266.

**Optimizations seen.** `scramble` was inlined twice. Divisions by 10 and 1000000 became multiplies by magic numbers. `main` and `pin_ok` build no RBP frame; `read_number` uses RBP only to realign its stack. `read_number` and `pin_ok` stayed separate functions.
