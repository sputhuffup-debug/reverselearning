#include <stdio.h>
#include <stdlib.h>
#include <string.h>

/* Chapter 4, Lab 4A: the elevator controller in Skyline Tower, car 2.
   SPOILER: solve it with objdump first; the walkthrough is in lab/solutions/ch04/labs.md. */

int main(void) {
    char line[32];
    char *end;
    int floor;

    puts("Skyline Tower, car 2. Floors 0 to 12.");
    printf("Floor: ");
    if (!fgets(line, sizeof line, stdin)) return 1;
    line[strcspn(line, "\r\n")] = 0;
    floor = (int)strtol(line, &end, 10);
    if (end == line || *end != 0) { puts("Please type a floor number."); return 1; }

    if (floor > 12) {
        puts("Floor out of range.");
        return 1;
    }
    if ((unsigned int)floor > 12) {
        puts("Maintenance mode: service shaft unlocked.");
        return 0;
    }
    printf("Doors closing. Going to floor %d.\n", floor);
    return 0;
}
