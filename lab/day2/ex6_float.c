#include <stdio.h>
#include <stdlib.h>
#include <string.h>

/* noipa keeps a function a separate, real call even at -O2. */
#define KEEP __attribute__((noipa))

/* How far a full tank gets you, keeping 10% of the fuel in reserve.
   An int and a double argument: the int travels in ECX, the double in XMM1. */
KEEP static double range_km(int litres, double per_100km) {
    double usable = litres * 0.9;
    return usable / per_100km * 100.0;
}

/* Whole rest stops on the way, one every 250 km (the fraction is dropped). */
KEEP static int rest_stops(double km) {
    return (int)(km / 250.0);
}

int main(void) {
    char line[64];
    char *end;
    long litres;
    printf("Fuel to load (litres): ");
    if (!fgets(line, sizeof line, stdin)) return 1;
    line[strcspn(line, "\r\n")] = 0;
    litres = strtol(line, &end, 10);
    if (end == line || *end != 0 || litres < 1 || litres > 500) {
        puts("Please enter a whole number of litres from 1 to 500.");
        return 1;
    }

    double km = range_km((int)litres, 6.4);
    int stops = rest_stops(km);
    /* The trip is 812 km; arriving with more than 8 km to spare wastes fuel. */
    if (km >= 812.0 && km < 820.0 && stops == 3) {
        puts("Trip plan accepted. Enjoy the drive!");
        return 0;
    }
    puts("Trip plan rejected: wrong amount of fuel.");
    return 1;
}
