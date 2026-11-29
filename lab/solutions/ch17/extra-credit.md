# Chapter 17 extra credit: hints and expected results

SPOILERS for the challenges in [Beyond this chapter](../../../docs/chapters/17-global-data-and-strings.md#beyond-this-chapter) of [Chapter 17: Global data and strings](../../../docs/chapters/17-global-data-and-strings.md). Try each challenge first, then read the hint, and only then the expected result.

The expected results were checked with MinGW-w64 GCC 13 at the flags given. The kit's w64devkit may ship a newer GCC, so registers, offsets, the order of blocks and sometimes the exact shape can differ. If yours differs, describe what you see and why; that is the point of the exercise.

Build every copy in a folder of your own, outside the repo, with the Makefile's flags:

```bash
gcc -O0 -s -Wall ex4_const.c -o ex4_const.exe
```

## 1. Moving the word table (★)

**Hint.** Open the Memory Map in both builds and look up the address of each `DAT_` label. The Listing's left margin also names the section.

**Expected result.**

| Global | Original `ex4` | With `const` added |
| --- | --- | --- |
| `words` (8 pointers) | `.data` | `.rdata` |
| `order` (4 ints) | `.data` | `.rdata` |
| The word strings | `.rdata` | `.rdata` |
| `tries` | `.data` | `.data` |
| `phrase` | `.bss` | `.bss` |

- The code that reads the tables is the same: RIP-relative `lea` and `mov` with scales of 4 and 8. Only the target addresses change.
- `const char *words[]` makes the strings constant but not the table. The second `const` in `const char *const words[]` makes the table itself constant.
- The pointers in `.rdata` still need fixing up when ASLR moves the program. The loader does this through `.reloc`, before the program runs.
- The passphrase is unchanged: `meadow-falcon-tundra-amber`.

## 2. Read ex4's globals at runtime (★)

**Hint.** Each table entry is 8 bytes, because it is a pointer. The word-compare function calls `strcmp(token, expected)`, so the arguments are in that order.

**Expected result.**

- RCX holds the current word from your input (`aaa` on the first stop). RDX holds the expected word, `meadow` for the first one.
- `[address+8*5]` reads entry 5 of `words`, the pointer to `meadow`. `dump` with that pointer shows the text. Reading an entry of `order` needs `dword:[address]`, because those entries are 4 bytes.
- With a wrong first word the breakpoint stops once per try, three times in all, before "Locked out.".
- The passphrase is unchanged: `meadow-falcon-tundra-amber`.
