/* Chapter 2, Lab 2A: the bus ticket validator.
 * SPOILER: triage the built ticket.exe without reading this source. */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

int main(void) {
    char line[64];
    char *sep;
    char *end;
    long zone;

    printf("Ticket code: ");
    if (!fgets(line, sizeof line, stdin)) return 2;
    line[strcspn(line, "\r\n")] = 0;

    sep = strchr(line, ':');
    if (!sep) {
        puts("Bad ticket: expected ROUTE:ZONE.");
        return 2;
    }
    *sep = 0;                                   /* line is the route, sep + 1 the zone */

    if (strcmp(line, "hillside") == 0) {
        puts("Route hillside is not served by this bus today.");
        return 3;
    }
    if (strcmp(line, "harbour") != 0) {
        puts("Unknown route.");
        return 3;
    }

    zone = strtol(sep + 1, &end, 10);
    if (end == sep + 1 || *end != 0) {
        puts("Bad ticket: the zone must be a number.");
        return 2;
    }
    if (zone < 1 || zone > 3) {
        puts("Zone out of range for this route.");
        return 1;
    }
    printf("Ticket valid for zone %ld. Doors opening.\n", zone);
    return 0;
}
