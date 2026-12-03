/* Chapter 11, Lab 11A: a festival gate's wristband rule, built with -O2.
 * Don't read this before you have solved it; the walkthrough is in lab/solutions/ch11/labs.md. */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

/* noipa keeps a function a separate, real call even at -O2. */
#define KEEP __attribute__((noipa))

/* Small enough that -O2 inlines it. */
static unsigned digit_sum(unsigned n) {
    unsigned s = 0;
    while (n) {
        s += n % 10;
        n /= 10;
    }
    return s;
}

KEEP static int batch_ok(unsigned id, unsigned sum) {
    unsigned batch = (id / 1000) % 13;
    unsigned day = sum % 7;
    return batch == day + 2;
}

KEEP static int scan_band(unsigned id) {
    if (id < 20000000 || id > 69999999) return 0;
    return batch_ok(id, digit_sum(id));
}

int main(void) {
    char line[64];
    char *end;
    unsigned long id;

    puts("Meadowlight Festival, gate scanner 3.");
    printf("Wristband ID: ");
    if (!fgets(line, sizeof line, stdin)) return 1;
    line[strcspn(line, "\r\n")] = 0;
    id = strtoul(line, &end, 10);
    if (end != line && *end == 0 && scan_band((unsigned)id)) {
        printf("Wristband valid. Gate %c: the main stage is straight ahead.\n", 'A' + (int)(id % 4));
        return 0;
    }
    puts("Wristband not valid. Please see the box office.");
    return 1;
}
