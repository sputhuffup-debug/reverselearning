#include <stdio.h>
#include <string.h>

/* Marathon split timer. The wristband for a 3:30:00 runner shows the halfway split,
   and the timer checks the split a runner types against its own plan. */

/* noipa keeps a function a separate, real call even at -O2. */
#define KEEP __attribute__((noipa))

/* The club's pacing rule: run the first half 1.2% slower than even pace,
   the second half 1.2% faster. Small and static, so -O2 copies it into its caller. */
static double pace_factor(int half) {
    return half == 1 ? 1.012 : 0.988;
}

/* Seconds to run `km` kilometres at `even_pace` seconds per km, in the given half. */
KEEP static double split_seconds(double km, double even_pace, int half) {
    return km * even_pace * pace_factor(half);
}

/* Write a time in seconds as h:mm:ss. */
KEEP static void format_clock(char *out, int secs) {
    sprintf(out, "%d:%02d:%02d", secs / 3600, secs / 60 % 60, secs % 60);
}

KEEP static int same(const char *a, const char *b) {
    return strcmp(a, b) == 0;
}

KEEP static int check_split(const char *typed) {
    char want[16];
    double even_pace = 12600.0 / 42.195;         /* 3:30:00 over the marathon distance */
    int secs = (int)split_seconds(42.195 / 2.0, even_pace, 1);
    format_clock(want, secs);
    return same(typed, want);
}

int main(void) {
    char typed[64];
    printf("Halfway split for a 3:30:00 plan (h:mm:ss): ");
    if (!fgets(typed, sizeof typed, stdin)) return 1;
    typed[strcspn(typed, "\r\n")] = 0;
    if (check_split(typed)) {
        puts("Split matches the plan. Pace band printed.");
        return 0;
    }
    puts("Split doesn't match the plan.");
    return 1;
}
