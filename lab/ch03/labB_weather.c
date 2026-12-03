/* Chapter 3, Lab 3B: the weather station logger.
 * SPOILER: read the readings from the bytes in weather.exe, not from this source. */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define OFFLINE (-32768)        /* 0x8000: the sensor was offline for that hour */

/* Tonight's log: one reading per hour, in tenths of a degree Celsius. */
static const short readings[12] = {
    52, 47, 31, 18, 4, -9, -21, OFFLINE, -34, -43, -27, -8
};

int main(void) {
    char line[64];
    char *end;
    long answer;
    int lowest = 32767;
    int i;

    puts("Hilltop weather station: night log check");
    printf("Lowest reading tonight (tenths of a degree): ");
    if (!fgets(line, sizeof line, stdin)) return 2;
    line[strcspn(line, "\r\n")] = 0;

    answer = strtol(line, &end, 10);
    if (end == line || *end != 0) {
        puts("Readings are whole numbers, such as -12.");
        return 2;
    }

    for (i = 0; i < 12; i++) {
        if (readings[i] == OFFLINE) {
            continue;
        }
        if (readings[i] < lowest) {
            lowest = readings[i];
        }
    }

    if (answer == lowest) {
        puts("Log confirmed. Frost warning issued.");
        return 0;
    }
    puts("That does not match the log.");
    return 1;
}
