#include <stdio.h>
#include <string.h>

/* Tide-table calculator for the harbour at Gullstone Bar. It answers one question:
   what is the first minute a boat can cross the sandbar after low water? */

/* noipa keeps a function a separate, real call even at -O2. */
#define KEEP __attribute__((noipa))

/* The rule of twelfths: in each hour after low water the tide rises by this many
   twelfths of its range. */
static const int TWELFTHS[6] = { 1, 2, 3, 3, 2, 1 };

/* Height of the tide in metres, `after` minutes after low water. */
KEEP static double tide_height(int after, double low_m, double high_m) {
    double twelfth = (high_m - low_m) / 12.0;
    double height = low_m;
    int hour = after / 60;
    int i;
    if (after <= 0) return low_m;
    if (hour >= 6) return high_m;
    for (i = 0; i < hour; i++)
        height += TWELFTHS[i] * twelfth;
    return height + TWELFTHS[hour] * twelfth * (after % 60) / 60.0;
}

/* Is there enough water over the bar? The bar dries `bar_m` above chart datum,
   and half the swell height is taken off the depth. */
KEEP static int can_cross(double tide_m, double bar_m, double draft_m,
                          double clearance_m, double swell_m) {
    double depth = tide_m - bar_m - swell_m / 2.0;
    return depth >= draft_m + clearance_m;
}

int main(void) {
    char line[32];
    char more;
    int hh, mm, low_water, t, after;

    low_water = 5 * 60 + 47;            /* low water today is at 05:47 */
    printf("Gullstone Bar tide table. Low water 05:47, 0.6 m.\n");
    printf("First time to cross the bar (HH:MM): ");
    if (!fgets(line, sizeof line, stdin)) return 1;
    line[strcspn(line, "\r\n")] = 0;
    if (sscanf(line, "%d:%d%c", &hh, &mm, &more) != 2
        || hh < 0 || hh > 23 || mm < 0 || mm > 59) {
        puts("Please type the time as HH:MM.");
        return 1;
    }
    t = hh * 60 + mm;
    after = t - low_water;

    /* The skipper wants the first minute it is safe, not any safe minute. */
    if (can_cross(tide_height(after, 0.6, 4.2), 0.8, 1.35, 0.3, 0.4)
        && !can_cross(tide_height(after - 1, 0.6, 4.2), 0.8, 1.35, 0.3, 0.4)) {
        puts("Clear to cross: that is the first safe minute.");
        return 0;
    }
    puts("Not that minute: check the tide table again.");
    return 1;
}
