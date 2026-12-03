# Chapter 13 labs: walkthroughs

SPOILERS for the labs in [Chapter 13: Floating point](../../../docs/chapters/13-floating-point.md#labs). Try each lab first.

The instruction details below come from MinGW-w64 GCC 13. The kit's GCC may pick other registers or order the instructions differently, so compare the shapes, not the exact lines.

## Lab 13A: Solar monitor

**Answer:** `3406`. The monitor expects 3406.32 W and accepts a reading that is at most 1 W below it, never above.

**Step by step.**

1. Find `main` from "Reading flagged: check the array." The input is read with `fgets` and turned into a number with `strtol`, then range-checked against 0 and 20000.
2. The first call after the check loads `ecx = 12`, XMM1 with a constant and XMM2 with another. Follow each `movsd` into `.rdata`: `0x4077700000000000` is 375.0 and `0x3FEA8F5C28F5C28F` is 0.83. The call is `array_watts(12, 375.0, 0.83)`: the second and third arguments travel in XMM1 and XMM2, by position.
3. `array_watts` (at `-O0`, with home slots) does `cvtsi2sd` on the panel count, then two `mulsd`: it returns `panels * rated * sky`, 3735.0, in XMM0.
4. `main` copies that result into XMM6 before the next call, because XMM0 is volatile. XMM6 is non-volatile, so `main` saved it with `movups` at its start and restores it before `ret`.
5. The second call loads XMM0 with `0x4047800000000000`, 47.0. In that function, the constants are 25.0, 0.004 and 1.0: it returns `1.0 - 0.004 * (t - 25.0)`, 0.912 for 47 degrees.
6. `main` multiplies the two results: 3735.0 × 0.912 = 3406.32. It converts your reading with `cvtsi2sd` and computes `gap = expected - reading`.
7. Two compares decide: `comisd gap, 0.0` followed by `jb` to the "flagged" message, then `comisd 1.0, gap` followed by `jbe` to the same place. So the accept condition is `gap >= 0.0 && gap < 1.0`.
8. The only whole number with `3406.32 - reading` from 0 up to (but not including) 1 is 3406. In x64dbg, break on the first `comisd` and read XMM0: `0x40AA9CA3D70A3D71` is 3406.32.

**What this teaches.** Each `double` argument goes in the XMM register of its position, the result comes back in XMM0, and a value kept across a call lives in a saved XMM6. Reading `jb` and `jbe` after `comisd` as "below" turns two compares into one line of C.

## Lab 13B: Crossing the bar

**Answer:** `09:04`. That is 3 hours 17 minutes after low water at 05:47, when the tide first reaches 2.65 m.

**Step by step.**

1. Find `main` from "Not that minute: check the tide table again." It reads `HH:MM` with `sscanf`, checks the hours and minutes, and computes `hh * 60 + mm`. A `lea ecx, [rbx-0x15b]` subtracts 347 minutes, 05:47: the call gets minutes after low water. At `-O2` the subtraction is folded into the argument, so there is no separate local.
2. `main` calls one function twice and another function twice. The first gets the minutes in ECX and two doubles in XMM1 and XMM2: `0x3FE3333333333333`, 0.6, and `0x4010CCCCCCCCCCCD`, 4.2. That is `tide_height(after, 0.6, 4.2)`: low and high water in metres.
3. `tide_height` divides `high - low` by 12.0. It reads a table of six `int` values in `.rdata`, 1, 2, 3, 3, 2, 1, the rule of twelfths. A loop adds `table[i] * twelfth` for each whole hour, with `cvtsi2sd` on each entry. Then it adds `table[hour] * twelfth * (after % 60) / 60.0` for the part hour. The `/ 60` and `% 60` are a magic multiply (`-2004318071`, `0x88888889`) and shifts, as in Chapter 11. It returns 0.6 before low water and 4.2 from the sixth hour on.
4. The second function gets the height in XMM0, 0.8 in XMM1, 1.35 in XMM2 and 0.3 in XMM3. Its fifth argument, 0.4, goes on the stack at `[rsp+0x20]` in `main`, and the callee reads it at `[rsp+0x28]`, past its return address. It computes `tide - 0.8 - 0.4 * 0.5` (the optimizer turned `/ 2.0` into `* 0.5`), compares it with `1.35 + 0.3` by `comisd`, and returns the result with `setnb`. So it is `can_cross(tide, bar, draft, clearance, swell)`, true when `tide >= 2.65`.
5. `main` accepts only if `can_cross` is true at your minute and false at the minute before: the first safe minute.
6. Work out the height. The twelfth is 3.6 / 12 = 0.3 m. After 3 hours the tide has risen 1 + 2 + 3 = 6 twelfths, to 2.4 m. In the fourth hour it rises 3 twelfths, 0.9 m, which is 0.015 m a minute. It needs 0.25 m more, which takes 16.7 minutes, so the first whole minute is 17. 3 hours 17 minutes after 05:47 is 09:04.
7. A few lines of Python confirm it: loop over the minutes and print the first one where the height reaches 2.65.

**What this teaches.** Floating-point arguments past the fourth go on the stack like integers, and the callee finds them past its return address and the shadow space. At `-O2`, constants and simple sums get folded into the call site, so read where each argument is loaded rather than looking for locals.
