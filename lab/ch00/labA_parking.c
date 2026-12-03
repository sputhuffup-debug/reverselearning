/* Chapter 0, Lab 0A: the parking meter.
 * Read this source and predict what the meter prints for each input, then build it and check.
 * The meter takes coins in cents: every full 25 cents buys 10 minutes, up to 2 hours. */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define CENTS_PER_BLOCK   25
#define MINUTES_PER_BLOCK 10
#define MAX_MINUTES       120

int minutes_for(int cents) {
    int blocks = cents / CENTS_PER_BLOCK;      /* integer division drops the remainder */
    int minutes = blocks * MINUTES_PER_BLOCK;
    if (minutes > MAX_MINUTES) {
        minutes = MAX_MINUTES;
    }
    return minutes;
}

int main(void) {
    char line[32];
    int cents, minutes, change, i;

    printf("Insert coins (cents): ");
    if (!fgets(line, sizeof line, stdin)) return 1;
    line[strcspn(line, "\r\n")] = 0;

    cents = atoi(line);
    minutes = minutes_for(cents);
    if (minutes == 0) {
        printf("Not enough: %d cents returned.\n", cents);
        return 1;
    }

    change = cents - (minutes / MINUTES_PER_BLOCK) * CENTS_PER_BLOCK;
    printf("Paid %d cents: %d minutes, change %d cents.\n", cents, minutes, change);

    printf("Ticket: ");
    for (i = 0; i < minutes; i = i + 30) {     /* one mark per started half hour */
        putchar('#');
    }
    putchar('\n');
    return 0;
}
