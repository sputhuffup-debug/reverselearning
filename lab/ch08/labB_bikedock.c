/* Chapter 8, Lab 8B: a bicycle-share dock with two codes, each worked out from the member name.
 * Don't read this before you have solved it; the walkthrough is in lab/solutions/ch08/labs.md. */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

static unsigned unlock_code(const char *name) {
    unsigned h = 0x2F;
    for (size_t i = 0; name[i]; i++)
        h = (h * 37) ^ (unsigned char)name[i];
    return h % 1000000;
}

static unsigned ride_token(unsigned code, size_t len) {
    unsigned t = code ^ 0x5EED;
    for (size_t i = 0; i < len; i++)
        t = (t << 3) | (t >> 29);
    return t ^ (unsigned)(len * 0x01010101u);
}

int main(void) {
    char name[64];
    char line[64];
    char *end;
    unsigned long code;
    unsigned expected, token;
    size_t len;

    puts("Spokes city bikes: dock 14, Harbour Square.");
    printf("Member name: ");
    if (!fgets(name, sizeof name, stdin)) return 1;
    name[strcspn(name, "\r\n")] = 0;
    len = strlen(name);
    if (len < 4 || len > 16) {
        puts("Member names have 4 to 16 characters.");
        return 1;
    }

    printf("Unlock code: ");
    if (!fgets(line, sizeof line, stdin)) return 1;
    line[strcspn(line, "\r\n")] = 0;
    code = strtoul(line, &end, 10);
    expected = unlock_code(name);
    if (end == line || *end != 0 || code != expected) {
        puts("Code rejected. The dock stays locked.");
        return 1;
    }
    puts("Lock released. Lift the bike out, then confirm your ride.");

    printf("Ride token (hex): ");
    if (scanf("%x", &token) != 1) return 1;
    if (token != ride_token(expected, len)) {
        puts("Token rejected. The dock locks the bike again.");
        return 1;
    }
    puts("Ride started. Have a good trip!");
    return 0;
}
