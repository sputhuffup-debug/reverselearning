#include <stdio.h>
#include <stdlib.h>
#include <string.h>

/* Chapter 4, Lab 4B: the tag reader at Northgate toll plaza, lane 3.
   SPOILER: solve it with objdump first; the walkthrough is in lab/solutions/ch04/labs.md. */

int main(void) {
    char line[32];
    char *end;
    unsigned int tag;
    int credit;

    puts("Northgate toll plaza, lane 3. Toll: 350 cents.");
    printf("Tag code (hex): ");
    if (!fgets(line, sizeof line, stdin)) return 1;
    line[strcspn(line, "\r\n")] = 0;
    tag = (unsigned int)strtoul(line, &end, 16);
    if (end == line || *end != 0) { puts("Tag not read. Please pay at the booth."); return 1; }

    if (tag > 0xFFFFFF00u) {
        puts("Staff tag. Barrier open.");
        return 0;
    }
    credit = (int)tag;
    if (credit < 350) {
        printf("Insufficient credit: %d cents. Please pay at the booth.\n", credit);
        return 1;
    }
    printf("Toll paid. Credit left: %d cents. Have a safe trip.\n", credit - 350);
    return 0;
}
