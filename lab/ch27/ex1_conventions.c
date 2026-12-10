/* Chapter 27, Exercises 27.1 to 27.3: three helpers, each with a different 32-bit calling
 * convention, combine into one gate code. Built as a 32-bit (PE32) program. Find the code with
 * Ghidra and x32dbg, not here. */
#include <stdio.h>

static int __cdecl mix(int a, int b, int c) { return a * 3 + b - c; }
static int __stdcall weigh(int a, int b) { return a * b + 7; }
static int __fastcall shift(int a, int b) { return (a << 2) ^ b; }

int main(void) {
    int code = 0;
    printf("Gate code: ");
    if (scanf("%d", &code) != 1) {
        puts("Gate code is a number.");
        return 2;
    }
    if (code != shift(weigh(mix(12, 5, 9), 4), 0x55)) {
        puts("Gate stays shut.");
        return 1;
    }
    puts("Gate open.");
    return 0;
}
