/* Chapter 10, Lab 10A: a mountain hut's booking reference, built from seven arguments.
 * Don't read this before you have solved it; the walkthrough is in lab/solutions/ch10/labs.md. */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

/* Seven arguments: four travel in registers, the last three on the stack. */
static unsigned booking_ref(const char *hut, unsigned month, unsigned day, unsigned beds,
                            unsigned nights, unsigned altitude, unsigned salt) {
    unsigned h = 0;
    for (; *hut; hut++)
        h = h * 31 + (unsigned char)*hut;
    h ^= (month << 24) | (day << 16) | (beds << 8) | nights;
    h += altitude * salt;
    return h % 90000000 + 10000000;
}

static int reference_matches(unsigned typed, unsigned expected) {
    return typed == expected;
}

static int verify_booking(unsigned typed) {
    unsigned expected = booking_ref("Kestrel Hut", 8, 14, 4, 2, 2731, 0x1D5);
    return reference_matches(typed, expected);
}

int main(void) {
    char line[64];
    char *end;
    unsigned long ref;

    puts("Kestrel Hut, 2731 m. Bookings for August.");
    printf("Booking reference: ");
    if (!fgets(line, sizeof line, stdin)) return 1;
    line[strcspn(line, "\r\n")] = 0;
    ref = strtoul(line, &end, 10);
    if (end != line && *end == 0 && verify_booking((unsigned)ref)) {
        puts("Booking confirmed: 4 bunks, 2 nights. Dinner is at 18:30.");
        return 0;
    }
    puts("No booking with that reference.");
    return 1;
}
