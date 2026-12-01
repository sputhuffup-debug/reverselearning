/* Chapter 11, Exercise 11.4: one source, built three times as lv0 (-O0), lv1 (-O1) and lv2 (-O2).
 * Compare the builds to see what each optimization level changes and what stays the same. */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

/* A small helper: a candidate for inlining. */
static int square(int x) {
    return x * x;
}

/* A loop that calls the helper. */
static int sum_squares(int n) {
    int total = 0;
    for (int i = 1; i <= n; i++)
        total += square(i);
    return total;
}

int main(void) {
    char line[32];
    printf("Number (1-100): ");
    if (!fgets(line, sizeof line, stdin)) return 1;
    line[strcspn(line, "\r\n")] = 0;

    int n = atoi(line);
    if (n < 1 || n > 100) {
        puts("Out of range.");
        return 1;
    }

    int hours = 24;                   /* a calculation the compiler can work out in advance */
    int seconds = hours * 60 * 60;
    int copy = n;                     /* a local the optimizer can drop */
    int scaled = copy * 10 / 2;       /* arithmetic the compiler can simplify */
    int total = sum_squares(copy);

    printf("Sum of squares 1..%d: %d\n", n, total);
    printf("Scaled: %d\n", scaled);
    printf("Seconds per day: %d\n", seconds);
    return 0;
}
