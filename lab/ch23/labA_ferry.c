#include <stdio.h>
#include <string.h>

/* Lab 23A: a ferry's booking manifest. The booking references are XORed with one key, so they
   don't show up as strings. The port has put one booking on hold; the desk can release it. */
#define REF_KEY 0x5C

#define B_CHECKED_IN 0x01
#define B_VEHICLE    0x02
#define B_HELD       0x04
#define B_CABIN      0x08

struct booking {
    char ref[7];             /* six characters, XORed with REF_KEY */
    unsigned char deck;
    unsigned char flags;
    unsigned char passengers;
    unsigned short fare;     /* in cents */
};

static struct booking manifest[] = {
    { "\x17\x04\x68\x71\x6D\x65", 4, 0x01, 1, 2580 },
    { "\x1E\x0E\x6B\x71\x6C\x6E", 3, 0x00, 1, 2340 },
    { "\x08\x11\x6D\x71\x69\x69", 2, 0x02, 5, 1820 },
    { "\x0D\x1D\x65\x71\x6F\x6D", 1, 0x00, 5, 1450 },
    { "\x10\x1A\x6E\x71\x64\x64", 2, 0x0B, 5,  790 },
    { "\x0B\x18\x6A\x71\x6D\x68", 2, 0x01, 3, 1980 },
    { "\x0C\x12\x6F\x71\x6B\x6C", 2, 0x03, 2,  320 },
    { "\x0F\x1F\x64\x71\x6E\x6A", 4, 0x00, 5, 1660 },
    { "\x14\x0A\x69\x71\x68\x6F", 2, 0x0B, 3, 1750 },
    { "\x16\x0E\x6C\x71\x65\x6B", 4, 0x0B, 4, 1730 },
    { "\x11\x06\x68\x71\x6A\x6D", 1, 0x06, 5, 1330 },
    { "\x19\x1B\x6E\x71\x6C\x65", 2, 0x02, 3, 1830 },
    { "\x09\x05\x6B\x71\x6F\x64", 3, 0x01, 2, 2300 },
    { "\x13\x1F\x6D\x71\x64\x68", 1, 0x01, 2, 1980 },
    { "\x18\x17\x65\x71\x69\x6C", 1, 0x02, 3, 2060 },
    { "\x12\x1E\x6A\x71\x6D\x6B", 2, 0x01, 2, 2250 },
};

#define COUNT ((int)(sizeof manifest / sizeof manifest[0]))

static void decode_ref(const struct booking *b, char *out) {
    for (int i = 0; i < 6; i++) out[i] = (char)(b->ref[i] ^ REF_KEY);
    out[6] = 0;
}

int main(void) {
    char line[32];
    char ref[8];

    printf("Ferry manifest: %d bookings. Booking reference: ", COUNT);
    if (!fgets(line, sizeof line, stdin)) return 1;
    line[strcspn(line, "\r\n")] = 0;

    for (int i = 0; i < COUNT; i++) {
        decode_ref(&manifest[i], ref);
        if (strcmp(ref, line) != 0) continue;
        if (!(manifest[i].flags & B_HELD)) {
            printf("Booking %s is not on hold.\n", ref);
            return 1;
        }
        printf("Booking %s released. Board at deck %d.\n", ref, manifest[i].deck);
        return 0;
    }
    puts("No such booking.");
    return 1;
}
