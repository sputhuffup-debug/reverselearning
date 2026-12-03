# Chapter 9 labs: walkthroughs

SPOILERS for the [Labs](../../../docs/chapters/09-capstone-solve-and-patch-ex3.md#labs) in Chapter 9. Try each lab first.

Addresses, offsets and bytes below come from MinGW GCC 13 at `-O0`. They are representative, not guaranteed: your build may differ, but the shapes stay the same.

## Lab 9A: Unlock the offshore charts

**Answer:** the key is **`Sh04l-W4ter`**. It is stored as 11 bytes in `.rdata`; byte *i* is XORed with `(0x21 + 3*i) & 0xFF`.

**Static analysis.**

1. Imports: `IsDebuggerPresent` stands out. Its reference in `main` is a `CALL RAX` after a load from the IAT, then `TEST EAX,EAX` and `JZ`. The not-taken path prints "GPS signal lost. The plotter is restarting." and returns 2. The message hides what the check is; the API name doesn't.
2. `main` calls a function with RCX = a stack buffer (such as `RBP-0x4c`) and EDX = `0xb` (11), right before `strcmp`. Rename it `unpack`.
3. In `unpack`'s loop, the byte comes from a global array (`DAT_140009000` or similar). The key is built from the counter: `mov ecx, eax`, `add eax, eax`, `add eax, ecx` (i × 3), then `add eax, 0x21`. Then `xor ecx, eax` and only DL is stored, so the low 8 bits count.
4. The stored bytes are `72 4C 17 1E 41 1D 64 02 4D 59 4D`. Decode them:

```python
data = bytes.fromhex("724C171E411D64024D594D")
print(bytes(b ^ ((0x21 + 3 * i) & 0xFF) for i, b in enumerate(data)))   # b'Sh04l-W4ter'
```

XORing every byte with `0x21` alone gives `Sm6?` and nonsense after the first character: Hint 3's mistake.

**Dynamic confirmation.** Break on the instruction after `CALL RAX` (`IsDebuggerPresent`), set RAX to 0, then break on the `strcmp` call. RCX points at your input and RDX at the decoded key in `main`'s frame.

**The patch.**

| Jump | Original | Where it goes | Patch |
| --- | --- | --- | --- |
| After `IsDebuggerPresent` | `74 19` (`je`) | Past the "GPS signal lost" exit: the path you want | `EB 19` (`jmp`) |
| After `strcmp` | `75 16` (`jne`) | To "Unlock key rejected": the path you don't want | `90 90` (NOP) |

Save with Ctrl+P → Patch File as `gpsunlock_patched.exe`. It prints "Offshore charts unlocked. Tight lines!" for any key, with or without x64dbg, and exits with 0 because the success path sets EAX to 0.

**What this teaches.** The same three layers as `ex3`, with a disguised message and a key that changes per byte. For any XOR decoder you still need where the bytes are, the key (here a formula), and how many bytes.

## Lab 9B: The observatory's expired trial

**Answer:** the key is **`Andr0meda-31`**. Patched copy: change the `je` after `IsDebuggerPresent` to `jmp`, and the `jg` after the trial compare to `jmp` (or patch the stored nights instead).

**A model hypothesis log** (shortened):

| | H1 | H2 | H3 |
| --- | --- | --- | --- |
| Hypothesis | "Mount calibration failed" is a hardware check | The key is compared with `strcmp`, so I can break there | The decoder only runs for 12-character input |
| Evidence | Message seen only under x64dbg | Chapter 9's `ex3` | H2's test |
| Test | Imports; references to the message | Break on `strcmp` | Read the code before the decoder call; run with 12 characters |
| What the test showed | `IsDebuggerPresent` → `JZ` → the message, return 3 | The program imports no `strcmp`; there is nothing to break on | `strlen(input)` is compared with `0xc`; with 12 characters the decoder runs and writes the key |
| Revised conclusion | Refuted: it is a debugger check | Refuted: compare is a byte loop in its own function | Confirmed |

**Finding the key.**

1. `main` calls a small function that returns `first_night + trial_nights - tonight`, three globals in `.data`: 212, 30 and 254. That is -12, so "Trial ended 12 nights ago." prints.
2. The key path is in its own function (call it `unlock`). It reads a line, strips the newline, and returns 0 at once unless `strlen` is 12 (`cmp rax, 0xc`). Only then does it call the decoder with RCX = a stack buffer and EDX = 12, and then a compare function with RCX = input, RDX = the decoded buffer, R8 = 12.
3. The decoder keeps a byte key in a local, starting at `0x5a`. After each byte it computes `k*4 + k + 1` (often a `lea` or `shl` and `add`), which is `k*5 + 1`, kept to 8 bits.
4. Statically:

```python
data = bytes.fromhex("1BADB46366C20979F3F67B58")
k, out = 0x5A, []
for b in data:
    out.append(b ^ k)
    k = (k * 5 + 1) & 0xFF
print(bytes(out))   # b'Andr0meda-31'
```

5. Dynamically: bypass the debugger check as in Lab 9A, type any 12 characters, break on the call to the compare function and follow RDX in the dump. The key is there as text.

**The patch.** In `main` (representative bytes):

| Jump | Original | Patch | Effect |
| --- | --- | --- | --- |
| After `IsDebuggerPresent` | `74 19` (`je`) | `EB 19` (`jmp`) | Never reaches "Mount calibration failed" |
| After `cmp dword ptr [rbp-0x4], 0x0` | `7F 46` (`jg`) | `EB 46` (`jmp`) | Always takes the "trial still running" path |

The second patch prints "Trial: -12 nights left." because the number is still -12; then it prints the schedule and "Dome opening. Clear skies!". Patching the data is the cleaner fix: in the Dump, change `tonight` (254, `FE 00 00 00`) to a smaller value such as 200 (`C8 00 00 00`), and the copy prints "Trial: 42 nights left." Both are valid answers; the lab asks you to say which you chose.

**What this teaches.** When there is no library compare to break on, read the decoder's output buffer after it returns. Check what input reaches the code you want to watch. A check on stored data can be beaten in the code or in the data, and the two can print different things.
