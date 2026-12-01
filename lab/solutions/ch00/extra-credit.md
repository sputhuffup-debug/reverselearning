# Chapter 0 extra credit: hints and expected results

SPOILERS for the challenges in [Beyond this chapter](../../../docs/chapters/00-a-c-refresher.md#beyond-this-chapter). Try each challenge first. They need the kit from Chapter 1; work in `~/scratch` in the Devkit shell.

## 1. Count the vowels with a pointer (★)

**Hints**

- Loop while `*s != 0`, and move on with `s++`. The zero byte ends the string.
- Read the character once into a `char c`, then compare it with each vowel using `||`.

**Expected results**

```c
#include <stdio.h>

int count_vowels(const char *s) {
    int n = 0;
    while (*s != 0) {
        char c = *s;
        if (c == 'a' || c == 'e' || c == 'i' || c == 'o' || c == 'u') {
            n++;
        }
        s++;
    }
    return n;
}

int main(void) {
    printf("%d\n", count_vowels("reverse engineering"));   /* 8 */
    return 0;
}
```

It prints `8`. The loop knows where the string ends because the string stores a zero byte after its last character, and the loop stops when `*s` is 0.

## 2. Swap that works, swap that doesn't (★★)

**Hints**

- A plain `int` parameter is a copy of the caller's value. Changing the copy changes nothing outside the function.
- A pointer parameter holds the address of the caller's variable, so `*a = ...` writes into it.

**Expected results**

```c
void swap_copy(int a, int b) { int t = a; a = b; b = t; }
void swap_ptr(int *a, int *b) { int t = *a; *a = *b; *b = t; }

/* in main: int x = 1, y = 2; swap_copy(x, y); ... swap_ptr(&x, &y); ... */
```

Output with `x = 1` and `y = 2`:

```
after swap_copy: x 1, y 2
after swap_ptr: x 2, y 1
```

`swap_copy` swaps its own copies, which vanish when it returns. `swap_ptr` receives the addresses of `x` and `y` and writes through them. In decompiled code, a function that writes through `*param_1` is often returning a result this way.

## 3. Watch the compiler change check_password (★★)

**Hints**

- Search each `.s` file for the line `check_password:`. The function's instructions follow it, up to `ret`. Lines starting with `.seh_` are notes for Windows, not instructions.
- Search for `1234` and for `call	check_password` (a tab separates `call` from the name).

**Expected results** (MinGW GCC 13; the kit's newer GCC may differ in detail)

- `-O0`: about ten instructions. The function sets up a frame (`push rbp`, `mov rbp, rsp`), stores `ecx` (the parameter) in memory, compares it with 1234, and uses `jne` and `jmp` to put 1 or 0 in `eax`, then `pop rbp` and `ret`.
- `-O2`: four instructions: `xor eax, eax`, `cmp ecx, 1234`, `sete al`, `ret`. `sete` sets `al` to 1 when the compare found them equal: the function became `return input == 1234;`.
- At `-O2`, `main` no longer calls `check_password`. The compiler copied the comparison into `main` (`cmp eax, 1234` right after `call atoi`), which is called **inlining**. The function still exists in the file because it is not `static`, but nothing calls it. [Chapter 11](../../../docs/chapters/11-optimized-code.md) covers inlining.
