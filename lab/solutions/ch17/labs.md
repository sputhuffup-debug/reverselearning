# Chapter 17 labs: walkthroughs

SPOILERS for the [Labs](../../../docs/chapters/17-global-data-and-strings.md#labs) of [Chapter 17: Global data and strings](../../../docs/chapters/17-global-data-and-strings.md). Try each lab first.

Addresses and registers are from our build with MinGW-w64 GCC 13 at `-O0 -s -Wall`. Your compiler may choose other registers, addresses or block order; the shapes, constants and sections should match.

## Lab 17A: The midnight set

**Answer:** turn the dial `6`, then `2`, then `5`.

```text
> playlist.exe
Night owl radio: request line open.
Turn the dial by (0-9): 6
On air.
Turn the dial by (0-9): 2
On air.
Turn the dial by (0-9): 5
On air.
Midnight set complete. The phones light up.
```

### The path

1. **Find `main`** from "Midnight set complete.". It loops while a global is below 3. Each pass reads a line, checks that it is one digit, and calls two functions: the first with the digit minus `'0'`, the second with nothing. Rename them `turn_dial` and `pick_song`.
2. **`turn_dial`.** It loads a global, adds the argument, and stores the remainder by 10 back. The remainder is the Chapter 15 pattern: `imul rax, rax, 0x66666667`, `shr rax, 0x20`, `sar edx, 2`, a sign fix, then `shl eax, 2; add eax, edx; add eax, eax` (times 10) and `sub`. Rename the global `dial`.

   ```c
   void turn_dial(int step) { dial = (dial + step) % 10; }
   ```

3. **`pick_song`.** It loads `dial`, makes `dial * 3 + 1` (`add eax, eax; add eax, edx; lea ecx, [rax+1]`), and takes the remainder by 10. It reads an 8-byte entry of a table with that index (`lea rdx, [rax*8]`, then `mov rax, qword ptr [rdx+rax]`). Then it adds 1 to a second global and returns the pointer. Make the table an array of 10 `char *` and rename it `songs`; rename the counter `played`.

   ```c
   const char *pick_song(void) { const char *s = songs[(dial * 3 + 1) % 10]; played++; return s; }
   ```

4. **The compare in `main`.** After `pick_song`, `main` reads `played`, subtracts 1, and uses it as an index into a 4-byte table. That value indexes `songs` again, and `strcmp` compares the two strings. Make the 4-byte table an array of 3 `int`s and rename it `midnight_set`. It holds 8, 4 and 9: "Moth Radio", "Neon Tidepool" and "Last Tram Home".
5. **The sections.** In the Memory Map, or the Listing's left margin:

   | Global | Starts at | Section | Why |
   | --- | --- | --- | --- |
   | `songs` | 10 pointers | `.rdata` | The table itself is `const`, so it is read-only |
   | `midnight_set` | 8, 4, 9 | `.rdata` | `const int` |
   | `dial` | 3 | `.data` | Has a starting value and changes |
   | `played` | 0 | `.bss` | Starts at zero and changes |

   In `ex4`, the word table was in `.data` because only the strings were `const`. Here the pointers are `const` too.
6. **Invert the formula.** You need `(dial * 3 + 1) % 10` to be 8, then 4, then 9. So `dial * 3` ends in 7, 3 and 8, which gives `dial` = 9, 1 and 6. Check: 9 × 3 + 1 = 28, 1 × 3 + 1 = 4, 6 × 3 + 1 = 19.
7. **Turn by turn.** The dial starts at 3. From 3 to 9 is 6 clicks. From 9 to 1 is 2 clicks, because 11 % 10 is 1. From 1 to 6 is 5 clicks.

   ```python
   songs_needed, dial, turns = [8, 4, 9], 3, []
   for want in songs_needed:
       step = next(s for s in range(10) if ((dial + s) % 10 * 3 + 1) % 10 == want)
       dial = (dial + step) % 10
       turns.append(step)
   print(turns)   # [6, 2, 5]
   ```

**Common mistakes.** Typing the song indexes 8, 4, 9 instead of turns. Forgetting that the dial keeps its position between turns, so the second and third turns are relative.

### What this teaches

Two functions share state through globals: one writes `dial`, the other reads it and changes `played`. The string table is indexed by a computed value, so its stored order says nothing about the play order. Whether a table is in `.data` or `.rdata` depends on whether the table itself is `const`, not only its strings.

## Lab 17B: The departure board

**Answer:** `252`. Any sequence of six keys or fewer that ends with service mode on and the test card on screen works; `25116` is another.

```text
> departures.exe
Departure board keypad: 252
Test card on screen. Technician mode verified.
```

### The path

1. **Find `main`** from "Technician mode verified.". It reads one line, rejects more than 6 characters with "Too many key presses.", and passes each character to a function. A return of 0 prints "unknown key". After the loop, it tests a global, calls a second function, and compares the string it returns with "TECHNICIAN TEST CARD" using `strcmp`.
2. **The keypad switch.** In the first function, `sub eax, 0x31` and `cmp eax, 5` with `ja` start a jump table for the keys `'1'` to `'6'`. Rename the function `press`. Each case writes one global:

   | Key | Effect | Global and start value |
   | --- | --- | --- |
   | `1` | `row = (row + 1) % 4` | `row`, `.bss`, 0 |
   | `2` | `row = (row + 3) % 4`, one row back | `row` |
   | `3` | `page = (page + 1) % 3` | `page`, `.data`, 1 |
   | `4` | `page = (page + 2) % 3`, one page back | `page` |
   | `5` | `service = (row == 3)` | `service`, `.bss`, 0 |
   | `6` | `flipped = !flipped` | `flipped`, `.bss`, 0 |

   The `% 4` is written as `sar`, `shr eax, 0x1e`, `and edx, 3` and `sub`: the signed remainder by a power of two. The `% 3` uses `0x55555556`.
3. **The screen.** The second function computes `page * 4 + row` (`lea edx, [rax*4]` then `add`). If `flipped` is set, it uses `11 - index`. It returns `screens[index]` from a table of 12 pointers in `.rdata`. Make it an array and rename it `screens`.
4. **The target.** "TECHNICIAN TEST CARD" is entry 6: page 1, row 2. With `flipped` set, entry 6 needs index 5 instead: page 1, row 1.
5. **Service mode.** `main` tests `service` before the compare, and key `5` sets it only while `row` is 3. Any key `5` pressed later on another row clears it again.
6. **Plan the moves.** Start: row 0, page 1. Press `2`: row 3. Press `5`: service on. Press `2`: row 2. The screen index is 1 × 4 + 2 = 6.

   With `flipped`: `2`, `5`, `1`, `1` (row 1), `6` gives index 11 - 5 = 6. That is the `25116` route.

You can also confirm in x64dbg: break on the `strcmp` after the loop and read the string in RCX.

### What this teaches

A handful of globals make a state machine, and a `switch` decides which global each key changes. The answer comes from drawing the machine: start values from the sections, each key as an arrow, and the success condition as the target state. Visible strings tell you what the target is, but only the code tells you how to get there.
