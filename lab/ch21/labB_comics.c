#include <stdio.h>
#include <string.h>

/* Lab 21B: a comic shop's collection index. The appraiser picks one issue for the showcase. */
enum grade { POOR, FAIR, GOOD, FINE, VERY_FINE, NEAR_MINT, MINT };
enum era   { ERA_GOLDEN, ERA_SILVER, ERA_BRONZE, ERA_MODERN };

/* Flag bits, in bits 8 to 15 of info. */
#define C_SIGNED      0x01
#define C_VARIANT     0x02
#define C_FIRST_PRINT 0x04
#define C_SLABBED     0x08
#define C_RESTORED    0x10
#define C_TORN        0x80

/* info: bits 0-3 grade, bits 4-5 era, bits 8-15 flags. */
struct comic {
    unsigned short catalog;
    unsigned short info;
    char title[20];
};

static const struct comic shelf[] = {
    { 1201, 0x0532, "Captain Comet #4" },
    { 1202, 0x0414, "Moth Queen #1" },
    { 1203, 0x8506, "The Brass Owl #12" },
    { 1204, 0x0525, "Tidewalker #7" },
    { 1205, 0x1415, "Captain Comet #1" },
    { 1206, 0x0C04, "Night Lantern #3" },
    { 1207, 0x0403, "Iron Gardener #2" },
    { 1208, 0x0013, "Moth Queen #9" },
    { 1209, 0x0614, "Starling Squad #5" },
    { 1210, 0x0503, "Tidewalker #1" },
    { 1211, 0x0434, "The Brass Owl #1" },
    { 1212, 0x0715, "Night Lantern #1" },
};

/* Price in credits from the grade, the era and the flags. */
static int appraise(unsigned short info) {
    int value;
    switch (info & 0xf) {
    case POOR:      value = 5;   break;
    case FAIR:      value = 12;  break;
    case GOOD:      value = 30;  break;
    case FINE:      value = 70;  break;
    case VERY_FINE: value = 150; break;
    case NEAR_MINT: value = 320; break;
    case MINT:      value = 700; break;
    default:        return 0;
    }
    switch ((info >> 4) & 3) {
    case ERA_GOLDEN: value *= 8; break;
    case ERA_SILVER: value *= 4; break;
    case ERA_BRONZE: value *= 2; break;
    }
    unsigned char flags = (unsigned char)(info >> 8);
    if (flags & C_SIGNED)  value += 250;
    if (flags & C_VARIANT) value += value / 2;
    return value;
}

/* The showcase takes first prints that were never restored or torn, graded FINE or better,
   and picks the one worth the most. */
static const struct comic *pick_showcase(const struct comic *list, int n, int *best_value) {
    const struct comic *best = NULL;
    *best_value = 0;
    for (int i = 0; i < n; i++) {
        unsigned short info = list[i].info;
        unsigned char flags = (unsigned char)(info >> 8);
        if ((flags & (C_FIRST_PRINT | C_RESTORED | C_TORN)) != C_FIRST_PRINT) continue;
        if ((enum grade)(info & 0xf) < FINE) continue;
        int v = appraise(info);
        if (v > *best_value) {
            *best_value = v;
            best = &list[i];
        }
    }
    return best;
}

static int read_int(const char *prompt, int *out) {
    char line[32];
    printf("%s", prompt);
    if (!fgets(line, sizeof line, stdin)) return 0;
    return sscanf(line, "%d", out) == 1;
}

int main(void) {
    int value, catalog, price;
    const struct comic *pick = pick_showcase(shelf, sizeof shelf / sizeof shelf[0], &value);

    printf("Collection index: %d issues.\n", (int)(sizeof shelf / sizeof shelf[0]));
    if (!read_int("Showcase catalog number: ", &catalog)) return 1;
    if (!read_int("Appraised value: ", &price)) return 1;

    if (pick && catalog == pick->catalog && price == value) {
        printf("Showcase approved: %s at %d credits.\n", pick->title, value);
        return 0;
    }
    puts("Appraisal rejected.");
    return 1;
}
