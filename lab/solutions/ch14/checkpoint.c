/* SPOILER: Chapter 14 checkpoint program. Solve checkpoint.exe without reading this file.
   See checkpoint.md for the answer and a model write-up. */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

/* noipa keeps a function a separate, real call even at -O2. */
#define KEEP __attribute__((noipa))

/* Small and static, so -O2 copies it into its caller. */
static unsigned scramble(unsigned x) {
    x ^= x >> 13;
    x *= 0x5BD1E995u;
    x ^= x >> 15;
    return x;
}

/* Six arguments: the last two travel on the stack. */
KEEP static unsigned locker_pin(unsigned locker, unsigned bank, unsigned row,
                                unsigned col, unsigned seed, unsigned mult) {
    unsigned h = scramble(seed + locker * mult);
    h = scramble(h ^ (bank << 16 | row << 8 | col));
    return h % 1000000u;
}

KEEP static int pin_ok(unsigned locker, unsigned pin) {
    unsigned want = locker_pin(locker, 3, locker / 10, locker % 10, 0x1F2E3D4Cu, 0x9E3779B1u);
    return pin == want;
}

static int read_number(const char *prompt, long lo, long hi, long *out) {
    char line[64];
    char *end;
    printf("%s", prompt);
    if (!fgets(line, sizeof line, stdin)) return 0;
    line[strcspn(line, "\r\n")] = 0;
    *out = strtol(line, &end, 10);
    return end != line && *end == 0 && *out >= lo && *out <= hi;
}

int main(void) {
    long locker, pin;
    if (!read_number("Locker number (1-99): ", 1, 99, &locker)) {
        puts("No such locker.");
        return 1;
    }
    if (!read_number("PIN: ", 0, 999999, &pin)) {
        puts("Wrong PIN.");
        return 1;
    }
    if (pin_ok((unsigned)locker, (unsigned)pin)) {
        puts("Locker open.");
        return 0;
    }
    puts("Wrong PIN.");
    return 1;
}
