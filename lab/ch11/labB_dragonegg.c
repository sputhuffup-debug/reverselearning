/* Chapter 11, Lab 11B: a fantasy game's dragon-egg incubator. Each egg's name gives its incubator
 * code; the code is worked out by a chain of small functions built with -O2.
 * Don't read this before you have solved it; the walkthrough is in lab/solutions/ch11/labs.md. */
#include <ctype.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

/* noipa keeps a function a separate, real call even at -O2. */
#define KEEP __attribute__((noipa))

/* Small enough that -O2 inlines it. */
static unsigned rune(unsigned char c) {
    return (c * 7u) % 26;
}

KEEP static int hatch(unsigned code, unsigned warmth) {
    return code == warmth;
}

KEEP static int turn_egg(unsigned code, unsigned warmth, unsigned len) {
    warmth = (warmth ^ (len * 0x9E37u)) % 1000000;
    return hatch(code, warmth);
}

KEEP static int incubate(const char *name, unsigned code) {
    unsigned warmth = 0x1F;
    unsigned len = 0;
    for (; name[len]; len++)
        warmth = warmth * 29 + rune((unsigned char)name[len]);
    warmth /= 3;
    return turn_egg(code, warmth, len);
}

int main(void) {
    char name[64];
    char line[64];
    char *end;
    unsigned long code;
    size_t len;

    puts("Emberhold Keep: the incubator hums beside the hearth.");
    printf("Egg name: ");
    if (!fgets(name, sizeof name, stdin)) return 1;
    name[strcspn(name, "\r\n")] = 0;
    len = strlen(name);
    if (len < 3 || len > 12) {
        puts("Egg names have 3 to 12 letters.");
        return 1;
    }
    for (size_t i = 0; i < len; i++) {
        if (!islower((unsigned char)name[i])) {
            puts("Egg names use lowercase letters only.");
            return 1;
        }
    }
    printf("Incubator code: ");
    if (!fgets(line, sizeof line, stdin)) return 1;
    line[strcspn(line, "\r\n")] = 0;
    code = strtoul(line, &end, 10);
    if (end != line && *end == 0 && incubate(name, (unsigned)code)) {
        printf("The shell cracks. A baby dragon named %s hatches!\n", name);
        return 0;
    }
    puts("The egg stays cold.");
    return 1;
}
