#include <stdio.h>
#include <string.h>

/* Chapter 5, Lab 5B: the route planner of a robot vacuum, model RV-8.
   SPOILER: solve it with objdump first; the walkthrough is in lab/solutions/ch05/labs.md. */

static const int zone_area[8] = { 14, 9, 22, 6, 17, 11, 25, 8 };

static int route_ok(const char *route) {
    int total = 0;
    int last = 0;
    if (strlen(route) != 4)
        return 0;
    for (int i = 0; i < 4; i++) {
        int z = route[i] - 'A';
        if (z < 0 || z > 7)
            return 0;
        if (zone_area[z] <= last)
            return 0;
        last = zone_area[z];
        total += last;
    }
    if (total != 66)
        return 0;
    return 1;
}

int main(void) {
    char route[32];

    puts("RV-8 robot vacuum. Zones A to H are mapped.");
    printf("Cleaning route: ");
    if (!fgets(route, sizeof route, stdin)) return 1;
    route[strcspn(route, "\r\n")] = 0;
    if (route_ok(route)) {
        puts("Route accepted. Cleaning started.");
        return 0;
    }
    puts("Route rejected. Returning to dock.");
    return 1;
}
