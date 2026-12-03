/* Chapter 10, Lab 10B: a chess clock's tournament presets. A helper fills four out-parameters,
 * and a six-argument function turns them into the preset's code.
 * Don't read this before you have solved it; the walkthrough is in lab/solutions/ch10/labs.md. */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

/* Each row: base time, increment, delay and moves, stored scrambled. */
static const unsigned short presets[5][4] = {
    { 0x020E, 0x0006, 0x005A, 0x0052 },
    { 0x022C, 0x000F, 0x005A, 0x0052 },
    { 0x024A, 0x000F, 0x005F, 0x0052 },
    { 0x030F, 0x001B, 0x005A, 0x007A },
    { 0x0208, 0x0007, 0x0058, 0x0052 },
};

static void load_preset(unsigned slot, unsigned *base_min, unsigned *inc_sec,
                        unsigned *delay_sec, unsigned *moves) {
    const unsigned short *p = presets[slot - 1];
    *base_min  = (p[0] ^ 0x0201) / 3;
    *inc_sec   = (p[1] ^ 0x00A5) - 160;
    *delay_sec = p[2] ^ 0x005A;
    *moves     = p[3] ^ 0x0052;
}

static unsigned preset_code(unsigned base_min, unsigned inc_sec, unsigned delay_sec,
                            unsigned moves, unsigned slot, unsigned club) {
    unsigned c = base_min * 3600 + inc_sec * 60 + delay_sec;
    c = c * 33 + moves;
    c ^= slot * 0x10101;
    c += club;
    return c % 1000000;
}

static int code_matches(unsigned typed, unsigned expected) {
    return typed == expected;
}

static int unlock_preset(unsigned slot, unsigned typed, unsigned *base_min, unsigned *inc_sec,
                         unsigned *moves) {
    unsigned delay_sec;
    load_preset(slot, base_min, inc_sec, &delay_sec, moves);
    return code_matches(typed, preset_code(*base_min, *inc_sec, delay_sec, *moves, slot, 0x7A11));
}

int main(void) {
    char line[64];
    char *end;
    unsigned long slot, code;
    unsigned base_min, inc_sec, moves;

    puts("Tempo clock: tournament presets are locked.");
    printf("Preset slot (1-5): ");
    if (!fgets(line, sizeof line, stdin)) return 1;
    slot = strtoul(line, &end, 10);
    if (end == line || slot < 1 || slot > 5) {
        puts("No such preset slot.");
        return 1;
    }
    printf("Preset code: ");
    if (!fgets(line, sizeof line, stdin)) return 1;
    line[strcspn(line, "\r\n")] = 0;
    code = strtoul(line, &end, 10);
    if (end == line || *end != 0 ||
        !unlock_preset((unsigned)slot, (unsigned)code, &base_min, &inc_sec, &moves)) {
        puts("Wrong preset code. The clock stays in casual mode.");
        return 1;
    }
    printf("Preset %lu loaded: %u min + %u s per move", slot, base_min, inc_sec);
    if (moves) printf(", %u moves to the first control", moves);
    puts(". Clock ready.");
    return 0;
}
