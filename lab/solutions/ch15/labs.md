# Chapter 15 labs: walkthroughs

SPOILERS for the labs in [Chapter 15: Branches, loops and switches](../../../docs/chapters/15-branches-loops-and-switches.md#labs). Try each lab first.

The instruction details below come from MinGW-w64 GCC 13 at `-O0`. The kit's GCC may order the case blocks or pick registers differently, so compare the shapes, not the exact lines.

## Lab 15A: Ring-toss scoring

**Answer:** pegs `13`, `14`, `13`, `14`, `12`, one per line. Two other orders work too: `12`, `13`, `14`, `13`, `14` and `13`, `14`, `12`, `13`, `14`. Each pair 13 then 14 scores 45, and 12 scores 10: 45 + 45 + 10 = 100.

**Step by step.**

1. Find `main` from "That's not a peg. Throw again." The input is read with `fgets` and `strtol` inside a loop. The loop's back edge is a `cmp` of the ring count with 4 and a `jle` up to the prompt: `while (thrown < 5)`.
2. Before the indirect jump: `sub eax, 0xb` (11), `cmp eax, 8`, `ja` to the default. So the table has 9 entries, for pegs 11 to 19, and anything else prints "That's not a peg." and goes back to the loop test without counting the ring (a `continue`).
3. Ghidra's `caseD_b` to `caseD_13` labels name the cases in hex: `0xb` is 11 and `0x13` is 19. Each case stores a value into a local that holds the points:

   | Peg | What the case does |
   | --- | --- |
   | 11 | 5 points |
   | 12 | 10 points |
   | 13 | 0 points, sets a second local (the multiplier) to 3, prints "The peg lights up!" |
   | 14 | 15 points |
   | 15 | 0 points, sets the total to 0, prints "Oh no, the bust peg!" |
   | 16 | 0 points |
   | 17 | 12 points |
   | 18 | 7 points |
   | 19 | 0 points |

4. After the switch, the shared code does `if (points > 0) { total += points * multiplier; multiplier = 1; }`, then prints "Clink!" and adds 1 to the ring count. So the multiplier waits for the next ring that scores; a 0-point peg doesn't use it up.
5. After the loop, `main` needs the ring count to be 5 and the total to be `0x64`, 100.
6. Without the multiplier, five rings score at most 5 × 15 = 75, so you need it. 13 then 14 gives 45. Two of those use four rings and give 90, and the fifth ring must add 10: peg 12.
7. Read entry 2 of the table (peg 13) by hand: table address plus the signed entry. Check that it lands on the block that stores 3.

**What this teaches.** A `sub` before the bounds check moves the lowest case to index 0, so Ghidra's `caseD_` numbers, in hex, are the real peg numbers. The cases only set values; the code after the switch decides what they mean, so read both.

## Lab 15B: Potion brewing

**Answer:** `m`, `e`, `n`, `f`, `s`, `5`, `b`, one per line. The stirring can happen at any point after the first ingredient, in one go or several, as long as the turns add up to 5 (for example `m`, `s`, `2`, `e`, `n`, `s`, `3`, `f`, `b`).

**Step by step.**

1. Find `main` from "The cauldron hisses.", the default case. The loop is `for (;;)`: no test at all, only a `jmp` back up after each command. It ends only through a `return` or when `fgets` fails.
2. The switch is on the first character of the line: `movsx eax, al`, then `sub eax, 0x62` ('b'), `cmp eax, 0x15` (21), `ja` to the default. So the table has 22 entries, for 'b' to 'w', and most of them point to the default. The real cases are `b`, `e`, `f`, `m`, `n`, `q`, `s` and `w`.
3. Two globals carry the state. Name them `colour` (starts at 0) and `potency` (starts at 1). Each ingredient case is a state transition:

   | Command | Transition |
   | --- | --- |
   | `m` | `colour` 0 → 1, anything else → 0 |
   | `e` | 1 → 2, anything else → 0 |
   | `n` | 2 → 3, anything else → 0 |
   | `f` | 3 → 4, anything else → 0 |
   | `w` | `colour` = 0 and `potency` = 1: start again |

   They all print the same "Bubble, bubble.", so the output never tells you whether a step worked. Draw the states as boxes: the only path from 0 to 4 is `m`, `e`, `n`, `f`.
4. `s` refuses to stir when `colour` is 0. Otherwise it reads a number from 1 to 9 and calls a function with it in ECX. That function is a `for` loop at `-O0`: the counter is set to 0, a `jmp` goes forward to the test `cmp counter, turns` with `jl` back up. The body computes `potency * 5 + 3` with `sal eax, 2` and `add`, then `% 23` with the magic multiply `-1307163959` (`0xB21642C9`) and `imul ecx, edx, 23`. So each turn is `potency = (potency * 5 + 3) % 23`.
5. `b` checks `colour == 4`, then computes `colour * 4 + 1` with `sal eax, 2` and `lea edx, [rax+1]`, and compares it with `potency`. With `colour` at 4 the condition is `potency == 17`. Any other result prints "The potion fizzles" and returns 1.
6. Run the recurrence from 1: 8, 20, 11, 12, **17**. So the brew needs 5 turns in total. The sequence repeats only every 22 turns, and one stir is at most 9, so 5 is the total that works within a short game.
7. Stirring doesn't change `colour`, and ingredients don't change `potency`. So the turns can be split, as long as the first stir comes after `m`.

**What this teaches.** A menu over letters becomes a jump table with a `sub` of the lowest letter, and most of its entries lead to the default. When every case prints the same message, the state lives in the globals, and a state diagram is the quickest way to the answer. The bottle test's value is computed from the state, so read the arithmetic, not only the compare.
