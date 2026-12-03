/* Chapter 2, Lab 2B: the museum audio-guide PIN.
 * SPOILER: triage the built audioguide.exe without reading this source. */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

int main(void) {
    char line[64];
    char *end;
    long exhibit, pin;

    printf("Exhibit number: ");
    if (!fgets(line, sizeof line, stdin)) return 2;
    line[strcspn(line, "\r\n")] = 0;
    exhibit = strtol(line, &end, 10);
    if (end == line || *end != 0 || exhibit < 1 || exhibit > 40) {
        puts("Exhibit numbers run from 1 to 40.");
        return 2;
    }

    printf("Guide PIN: ");
    if (!fgets(line, sizeof line, stdin)) return 2;
    line[strcspn(line, "\r\n")] = 0;

    /* A decoy: it looks like a master PIN in a strings search. */
    if (strcmp(line, "museum-staff") == 0) {
        puts("Staff guides are handed out at the front desk.");
        return 3;
    }

    pin = strtol(line, &end, 10);
    if (end == line || *end != 0) {
        puts("A PIN is digits only.");
        return 2;
    }
    if (pin == exhibit * 7 + 300) {
        printf("Now playing the tour for exhibit %ld.\n", exhibit);
        return 0;
    }
    puts("Wrong PIN for this exhibit.");
    return 1;
}
