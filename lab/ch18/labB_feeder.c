/* Lab 18B: a command-line pet feeder. Usage: feeder <pet> <HH:MM> <HH:MM> ... */
#include <ctype.h>
#include <stdio.h>
#include <string.h>

static const char *const pets[4] = { "biscuit", "sir whiskers", "pepper", "noodle" };
static const int meals_per_day[4] = { 2, 3, 4, 2 };
static const int min_gap[4] = { 360, 270, 180, 300 };   /* minutes between meals */

static int find_pet(const char *name) {
    for (int i = 0; i < 4; i++)
        if (strcmp(name, pets[i]) == 0)
            return i;
    return -1;
}

/* "HH:MM" to minutes after midnight, or -1. */
static int parse_time(const char *s) {
    if (strlen(s) != 5 || s[2] != ':') return -1;
    if (!isdigit((unsigned char)s[0]) || !isdigit((unsigned char)s[1]) ||
        !isdigit((unsigned char)s[3]) || !isdigit((unsigned char)s[4])) return -1;
    int h = (s[0] - '0') * 10 + (s[1] - '0');
    int m = (s[3] - '0') * 10 + (s[4] - '0');
    if (h > 23 || m > 59) return -1;
    return h * 60 + m;
}

int main(int argc, char **argv) {
    int pet, prev = -1;

    if (argc < 2) {
        puts("Usage: feeder <pet> <HH:MM> <HH:MM> ...");
        return 2;
    }
    pet = find_pet(argv[1]);
    if (pet < 0) {
        puts("No such pet in the feeder's memory.");
        return 1;
    }
    if (argc - 2 != meals_per_day[pet]) {
        puts("Schedule rejected.");
        return 1;
    }
    for (int i = 2; i < argc; i++) {
        int t = parse_time(argv[i]);
        if (t < 0 || t < 6 * 60 || t > 21 * 60 + 30) { puts("Schedule rejected."); return 1; }
        if (prev >= 0 && t - prev < min_gap[pet]) { puts("Schedule rejected."); return 1; }
        prev = t;
    }
    printf("Schedule saved for %s: %d meals a day.\n", argv[1], argc - 2);
    return 0;
}
