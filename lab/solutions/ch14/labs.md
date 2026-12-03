# Chapter 14 labs: walkthroughs

SPOILERS for the labs in [Chapter 14: Capstone: the boarding pass](../../../docs/chapters/14-capstone-the-boarding-pass.md#labs). Try each lab first. Lab 14B is a mini checkpoint: solve `karaoke.exe` without reading [labB\_karaoke.c](labB_karaoke.c).

The instruction details below come from MinGW-w64 GCC 13 builds at `-O2`. The kit's GCC may pick other registers, order or inlining choices, so compare the shapes, not the exact lines.

## Lab 14A: Marathon pace band

**Answer:** `1:46:15`. Even pace for 3:30:00 is 298.61 seconds per km, and the first half is run 1.2% slower. So 21.0975 km take 6375.53 seconds, truncated to 6375: 1 hour 46 minutes 15 seconds.

**Step by step.**

1. Find `main` from "Split doesn't match the plan." `main` passes your input to one function and tests its result with `test eax, eax`. Name it `check_split`.
2. **The quick route: break on the API.** In x64dbg, set a breakpoint on `strcmp` in the C runtime DLL, run, and type any split. When the Call Stack tab leads back to `marathon.exe`, read RDX in the dump: it is the expected split as text, `1:46:15`. The chain is `main` → `check_split` → `same` → `strcmp`, and the buffer sits in `check_split`'s frame, just above RSP at that level.
3. **The static route, which the hand-in asks for.** `check_split` calls three functions:
   - The first gets XMM0 = `0x403518F5C28F5C29` (21.0975, half the marathon), XMM1 = `0x4072A9D1390F8FE1` (298.6135..., which is 12600.0 / 42.195, folded by the compiler), and R8D = 1. It multiplies the two and then picks a third constant with a compare on R8D: `0x3FF03126E978D4FE` (1.012) for half 1, `0x3FEF9DB22D0E5604` (0.988) otherwise. That compare and the two constants are the inlined pacing rule: a small function copied into its caller.
   - `check_split` truncates the result with `cvttsd2si`, then passes a pointer to its own local buffer in RCX and the seconds in EDX to the second function.
   - The second function divides the seconds by 3600 and 60 with magic multiplies (`-2004318071` is `0x88888889`, the magic for 60) and calls `sprintf` with five arguments: the buffer, the format `%d:%02d:%02d`, and the hours, minutes and seconds. The fifth goes on the stack at `[rsp+0x20]`.
   - The third function calls `strcmp` on your input and the buffer, and turns the result into 0 or 1 with `sete`.
4. Compute it: 21.0975 × 298.6136 × 1.012 = 6375.53, so 6375 seconds. 6375 / 3600 = 1 hour, (6375 / 60) % 60 = 46 minutes, 6375 % 60 = 15 seconds.
5. The format has no leading zero for the hours, so `01:46:15` fails.
6. `check_split` can't end in a tail call to `same`: `same` reads `check_split`'s buffer, so that frame must stay alive until the call returns.

**What this teaches.** Breaking on the library call gets the value in a minute; the static route explains it. A rule the optimizer inlined shows up as a compare and two constants inside another function, not as a call.

## Lab 14B: Karaoke encore codes (mini checkpoint)

**Answer:** each singer and song has its own code, so a single code is not a full answer. The full answer is the formula and a generator. [karaoke\_code.py](karaoke_code.py) prints the code: `python karaoke_code.py Mira 12` prints 318512. CI runs it for Oskar, song 77.

| Singer | Song | Code |
| --- | --- | --- |
| Mira | 12 | 318512 |
| Mira | 42 | 343442 |
| Oskar | 42 | 289542 |
| Bea | 77 | 110477 |

The formula, with the hash on 32-bit unsigned values and the rest in `double`:

```
h = 2166136261
for each letter c of the name:  h = (h ^ (c | 0x20)) * 16777619      (case is ignored)
stars = 1.0 + (h % 4001) / 1000.0                                      (1.000 to 5.000)
bonus = 0.5 if 40 <= song <= 49, else 0.25 if song < 20, else 0.0
code  = (int)((stars + bonus) * 997.0) * 100 + song
```

### Grading notes

A solution passes when it has all of these:

- A working code for at least two singers or songs, checked against the program.
- The formula or a generator that reproduces it, including the case folding, the bonus rule and the truncation.
- The call chain from `main` to the functions that compute the code, and how each argument and result travels (the name in RCX, the stars returned in XMM0 and passed on in XMM0, the song in EDX, the code returned in EAX).
- What the optimizer did: the hash step inlined into its loop, the bonus rule inlined into the code function as a range check, and `% 4001` done with a magic multiply.

### Model path

1. `main` prints the prompts and reads the name with `fgets`. A loop calls `isalpha` through the IAT on each character, and the length must be 3 to 15. A helper called twice reads the song (1 to 99) and the code (0 to 999999) with `fgets` and `strtol`; its arguments are a prompt in RCX and the limits in EDX and R8D.
2. `main` calls one function with the name in RCX. Its loop ORs each byte with `0x20`, XORs it into a value that starts at `0x811C9DC5` (shown as `-2128831035`), and multiplies by `16777619` (`0x01000193`). Those two constants are the FNV-1a hash. After the loop, a magic multiply and `imul eax, eax, 4001` with a `sub` compute `h % 4001`. `cvtsi2sd`, `divsd` by 1000.0 and `addsd` of 1.0 give a `double` in XMM0.
3. `main` passes that `double` in XMM0 and the song in EDX to a second function: arguments by position, so XMM0 and RDX. That function does `lea eax, [rdx-40]`, `cmp eax, 9`, `jbe`: a range check for songs 40 to 49, with 0.5. Otherwise `cmp edx, 19`, `jle` picks 0.25, and anything else adds 0.0 (a `pxor`). It adds the bonus, multiplies by 997.0, truncates with `cvttsd2si`, multiplies by 100 and adds the song.
4. `main` compares EAX with the code you typed and prints "Encore unlocked!" when they match.
5. Check one case in x64dbg: break after the second function returns and read EAX, then compare it with the generator's output.

**What this teaches.** The mini checkpoint uses every Part 3 skill at once: the calling convention with mixed integer and `double` arguments, `-O2` inlining and magic division, and reading constants from `.rdata`. As in the chapter's checkpoint, a value read from a register is a check, not the answer.
