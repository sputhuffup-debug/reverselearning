# Chapter 18 extra credit: hints and expected results

SPOILERS for the challenge in [Beyond this chapter](../../../docs/chapters/18-wide-strings-and-command-line-arguments.md#beyond-this-chapter) of [Chapter 18: Wide strings and command-line arguments](../../../docs/chapters/18-wide-strings-and-command-line-arguments.md). Try the challenge first, then read the hint, and only then the expected result.

The expected results were checked with MinGW-w64 GCC 13 at the flags given. The kit's w64devkit may ship a newer GCC, so registers, offsets, the order of blocks and sometimes the exact shape can differ. If yours differs, describe what you see and why; that is the point of the exercise.

Build every copy in a folder of your own, outside the repo, with the Makefile's flags:

```bash
gcc -O0 -s -Wall ex5_narrow.c -o ex5_narrow.exe
```

## 1. ex5 without wide strings (★★)

**Hint.** Compare the code builder in the two builds instruction by instruction. Look at the size keyword on each memory operand, and at how the index is turned into an offset.

**Expected result.** With MinGW-w64 GCC 13 at `-O0 -s -Wall`:

| | `ex5` (wide) | Narrow copy |
| --- | --- | --- |
| Strings in Defined Strings | Names and "Badge reader started." are `unicode`, shown as `u"..."`; the messages printed by `puts` stay plain | All plain strings |
| Reading a name character | `movzx eax, word ptr [rax]`, then `movzx eax, ax` | `movzx eax, byte ptr [rax]`, then `movsx eax, al` (plain `char` is signed) |
| Index to offset | `lea rdx, [rax+rax]`: index times 2 | The index is added as it is |
| Storing a code character | `mov word ptr [rax], dx` | `mov byte ptr [rax], dl` |
| The terminator | `mov word ptr [rax], 0` | `mov byte ptr [rax], 0` |
| Imports | `wcscmp`, `wcslen`, `__wgetmainargs`, `OutputDebugStringW` | `strcmp`, `strlen`, `__getmainargs`, `OutputDebugStringA` |
| The code buffer on the stack | 32 bytes (16 `wchar_t`) | 16 bytes |

- The arithmetic is the same in both. `sub eax, 0x5e` comes first; `0x5e` is `'a' - 3` folded into one constant. Then the magic number `0x4EC4EC4F` divides by 26, `imul` by `0x1a` and `sub` make the `%`, and `lea` with `+0x41` adds `'A'`.
- The narrow `main` starts with a `call` to MinGW's `__main` helper, as every course program has so far. GCC adds that call only to a function named `main`, so the wide build's `wmain` has none. MinGW's startup code calls `__main` as well, and the helper does its work only once, so nothing is lost.
- The right answers don't change: `grace JUDFH` and `barbara EDUEDUD`.
