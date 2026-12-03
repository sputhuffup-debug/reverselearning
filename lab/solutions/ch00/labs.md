# Chapter 0 labs: walkthroughs

SPOILERS for the [Labs](../../../docs/chapters/00-a-c-refresher.md#labs) in Chapter 0. Make your predictions first, then compare.

## Lab 0A: The parking meter

**Answer:**

| Input | Output | Exit code |
| --- | --- | --- |
| `60` | `Paid 60 cents: 20 minutes, change 10 cents.` then `Ticket: #` | 0 |
| `1000` | `Paid 1000 cents: 120 minutes, change 700 cents.` then `Ticket: ####` | 0 |
| `24` | `Not enough: 24 cents returned.` | 1 |
| `75p` | `Paid 75 cents: 30 minutes, change 0 cents.` then `Ticket: #` | 0 |
| `-50` | `Paid -50 cents: -20 minutes, change 0 cents.` then `Ticket: ` with no marks | 0 |

The meter wrongly accepts a negative payment. Changing `if (minutes == 0)` to `if (minutes <= 0)` in `main` refuses it.

**The path.** The source is [lab/ch00/labA_parking.c](../../ch00/labA_parking.c).

1. **`minutes_for(60)`.** `blocks` is `60 / 25`, which is 2: integer division drops the 10 left over. `minutes` is `2 * 10`, 20. It is not over 120, so 20 comes back.
2. **`change` for 60.** `minutes / 10` is 2 blocks, worth `2 * 25 = 50` cents, so the change is `60 - 50 = 10`.
3. **The ticket loop for 20 minutes.** Pass 1: `i` is 0, `0 < 20`, print `#`, `i` becomes 30. Pass 2: `30 < 20` is false. One mark.
4. **`1000`.** 40 blocks give 400 minutes, and the `if` caps it at 120. The change uses the capped value: `120 / 10 = 12` blocks, 300 cents, so 700 cents come back. The loop runs for `i` = 0, 30, 60 and 90: four marks.
5. **`24`.** `24 / 25` is 0, so `minutes` is 0, and `main` prints the "Not enough" line and returns 1.
6. **`75p`.** `atoi` reads `75` and stops at `p`. Three blocks, 30 minutes, no change. The loop runs once (`30 < 30` is false).
7. **`-50`.** C division truncates toward zero, so `-50 / 25` is -2 and `minutes` is -20. That is not over 120, so the cap does nothing. In `main`, `minutes == 0` is false, so the payment passes. `change` is `-50 - (-2 * 25)`, which is 0. The loop test `0 < -20` is false at once, so no marks are printed, and the exit code is 0.

**What this teaches.** A check does exactly what its condition says. `== 0` catches "too little" only for small positive amounts; a negative number slips past it. Trying the edges (zero, a negative, the limit and one past it) finds this kind of gap, in source now and in decompiled code later.

## Lab 0B: The arcade high-score table

**Answer.** An entry is 8 bytes: `char initials[4]` at offset 0 and `int score` at offset 4. New scores tie in below existing equal scores.

| Score | Message | Table after | Exit code |
| --- | --- | --- | --- |
| `9001` | `New high score! Rank 1.` | YOU 9001, ACE 9000, BOB 7500, CAT 7500, DOT 4000 | 0 |
| `7500` | `New high score! Rank 4.` | ACE 9000, BOB 7500, CAT 7500, YOU 7500, DOT 4000 | 0 |
| `1200` | `No new high score.` | unchanged | 1 |
| `99999` | `New high score! Rank 1.` | YOU 99999, ACE 9000, BOB 7500, CAT 7500, DOT 4000 | 0 |
| `100000` | `Score too high: the machine logs a glitch.` | not printed | 2 |

**The path.** The source, to check your reading afterwards, is [lab/ch00/labB_arcade.c](../../ch00/labB_arcade.c).

1. **The layout.** Every access is `param_1 + index * 8`, so an entry is 8 bytes and `param_1` is the address of the first one. `strcpy` writes the initials at offset 0. The `int` at offset 4 is compared with the new score and later set to it, so it is the score. Initials take 4 bytes: three letters and the terminating zero.
2. **The guard.** `0x1869f` is 99999 (`echo $((0x1869f))`). `0x1869f < param_2` returns -1 only for scores above 99999, so `99999` passes and `100000` doesn't. `main` turns -1 into the "glitch" message and exit code 2.
3. **The search loop.** It has no body. It moves on while `local_c < 5` and `param_2 <= score`, so it stops at the first entry whose score is less than the new one. For `7500`: ACE (9000) and BOB (7500) and CAT (7500) all satisfy `7500 <= score`, and DOT (4000) doesn't, so `local_c` stops at 3. A tie goes below.
4. **No place.** For `1200`, every entry satisfies `1200 <= score`, EVE's 1200 included, so the loop runs off the end with `local_c` equal to 5 and the function returns 0. `main` prints "No new high score." and returns 1.
5. **The shift.** The second loop copies each entry 8 bytes down, from the bottom up, so the last entry falls off and a gap opens at `local_c`. Then `strcpy` writes `"YOU"` and the score goes in at offset 4.
6. **The return.** `local_c + 1` turns the index into a rank from 1 to 5.

Rewritten with names:

```c
struct entry { char initials[4]; int score; };

int insert_score(struct entry *table, int score, char *who) {
    int i, j;
    if (score > 99999) return -1;
    for (i = 0; i < 5 && score <= table[i].score; i++) { }
    if (i == 5) return 0;
    for (j = 4; j > i; j--) table[j] = table[j - 1];
    strcpy(table[i].initials, who);
    table[i].score = score;
    return i + 1;
}
```

**What this teaches.** A decompiled function is plain C once you name the offsets. `param_1 + i * 8 + 4` is "field at offset 4 of entry `i`", a hex constant is a number to convert, and `<=` against `<` decides where a tie lands. The player who complained had tied a score: the machine put them below it, as the code says.
