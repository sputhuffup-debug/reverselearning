#include <stdio.h>
#include <stdlib.h>
#include <string.h>

/* Solar-panel output monitor: flags the inverter when its reading doesn't match the panels. */

/* What the whole array should give in full sun: panels x rated watts x the sky's share. */
static double array_watts(int panels, double rated, double sky) {
    return panels * rated * sky;
}

/* Hot cells give less: 0.4% per degree above 25 C. */
static double heat_loss(double cell_temp) {
    return 1.0 - 0.004 * (cell_temp - 25.0);
}

int main(void) {
    char line[32];
    char *end;
    long reading;
    double expected, gap;

    puts("Rooftop array monitor: 12 panels, light haze, cells at 47 C.");
    printf("Inverter reading (whole watts): ");
    if (!fgets(line, sizeof line, stdin)) return 1;
    line[strcspn(line, "\r\n")] = 0;
    reading = strtol(line, &end, 10);
    if (end == line || *end != 0 || reading < 0 || reading > 20000) {
        puts("Please enter a whole number of watts from 0 to 20000.");
        return 1;
    }

    expected = array_watts(12, 375.0, 0.83) * heat_loss(47.0);
    gap = expected - (double)reading;
    /* The inverter rounds down, so a healthy reading is just below the expected output. */
    if (gap >= 0.0 && gap < 1.0) {
        puts("Reading OK: the panels are working as expected.");
        return 0;
    }
    puts("Reading flagged: check the array.");
    return 1;
}
