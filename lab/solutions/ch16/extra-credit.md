# Chapter 16 extra credit: hints and expected results

SPOILERS for the challenges in [Beyond this chapter](../../../docs/chapters/16-recursion.md#beyond-this-chapter) of [Chapter 16: Recursion](../../../docs/chapters/16-recursion.md). Try each challenge first, then read the hint, and only then the expected result.

The expected results were checked with MinGW-w64 GCC 13 at the flags given. The kit's w64devkit may ship a newer GCC, so registers, offsets, the order of blocks and sometimes the exact shape can differ. If yours differs, describe what you see and why; that is the point of the exercise.

Build every copy in a folder of your own, outside the repo, with the Makefile's flags:

```bash
gcc -O0 -s -Wall ex3_loop.c -o ex3_loop.exe
```

## 1. See the recursion in both tools (★)

**Hint.** Count the calls for small levels first: level 1 makes 1 call, level 2 makes 3. For the stops with `ecx == 1`, count how many times `weave(1)` appears in the call tree for level 5.

**Expected result.**

- Function Call Trees shows `weave` among its own outgoing calls, and it can be expanded without end. Its only incoming call is from `main`.
- `main` calls `printf`, `scanf`, `puts` and `weave`. It also calls MinGW's `__main` helper, which may show as a `FUN_` name.
- `weave(1)` returns 3 (`n + 2`), in RAX after Ctrl+F9.
- With level 5 the breakpoint stops 5 times. `weave(1)` is reached once for each path down the tree that ends at 1. For levels 1 to 5 that is 1, 1, 2, 3 and 5 times: the Fibonacci numbers.
- The stretch goal: calls for level `n` = calls for `n-1` + calls for `n-2` + 1, so level 10 makes 177 calls. The hit count in the Breakpoints tab is 177.

## 2. Recursion versus a loop (★★)

**Hint.** Keep the two previous values in two variables and move them along on each step. The Python in [solve\_day3.py](../ch15/solve_day3.py) does exactly this.

**Expected result.** One way to write it:

```c
static unsigned long long weave(int n) {
    unsigned long long a = 2, b = 3;     /* weave(0), weave(1) */
    if (n < 2) return (unsigned long long)n + 2;
    for (int k = 2; k <= n; k++) {
        unsigned long long c = a + b + k;
        a = b;
        b = c;
    }
    return b;
}
```

- Level `19` is still the one that matches `0xA4B5`.
- Function Call Trees no longer list `weave` among its own outgoing calls; it calls nothing.
- The new `weave` is called once per level, where the recursive one makes 177 calls for level 10 (challenge 1's stretch goal). For level 30 the recursive version makes 2,692,537 calls.
- At `-O0` the `for` loop has the usual shape: counter set, `jmp` forward to the test, body, `add` to the counter, `cmp` and `jle` back up.
- The base case is now a test before the loop, not a test at the top of each call.

## 3. Where did the recursion go? (★★★)

**Hint.** Count the `call` instructions in `weave` whose target is `weave` itself, and look at the registers saved with `push` at the start. Then look for back edges: loops that weren't in the source.

**Expected result.**

- At `-O2`, GCC 13 left only one self-call in `weave`. It turned the rest of the recursion into loops and unrolled them, so the function grew from about 25 instructions to about 380.
- It saves eight registers (R15, R14, R13, R12, RBP, RDI, RSI, RBX) and reserves a large frame. That is the sign of a function doing a lot of work in registers.
- `main` still calls `weave` once, and the answer is unchanged: level `19`.
- The decompiler's version is long and hard to match to the three lines of C. This is why [Chapter 11](../../../docs/chapters/11-optimized-code.md) recommends finding the same function at `-O0` first and comparing.
- A newer GCC may keep both calls, keep neither, or unroll differently. Whatever you get, the base case (`n < 2` returning `n + 2`) should still be visible near the start.
