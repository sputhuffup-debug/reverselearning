#include <stdio.h>
#include <stdlib.h>
#include <string.h>

/* Orchard harvest planner. Each row's crate count from last week's picking. */

/* Comparator for qsort and bsearch: the row with more crates comes first. */
static int by_crates(const void *a, const void *b) {
    int x = *(const int *)a;
    int y = *(const int *)b;
    return (x < y) - (x > y);
}

/* The planner's own search: the same shape as bsearch, but it returns a position. */
static int row_rank(const int *rows, int count, int crates) {
    int lo = 0, hi = count - 1;
    while (lo <= hi) {
        int mid = (lo + hi) / 2;
        if (rows[mid] == crates) return mid;
        if (rows[mid] > crates) lo = mid + 1;
        else hi = mid - 1;
    }
    return -1;
}

int main(void) {
    int rows[9] = { 34, 81, 57, 12, 66, 49, 93, 25, 70 };
    char line[32];
    char *end;
    long value;
    int crates;

    puts("Orchard harvest planner");
    printf("Crate count of the row to pick first today: ");
    if (!fgets(line, sizeof line, stdin)) return 1;
    line[strcspn(line, "\r\n")] = 0;
    value = strtol(line, &end, 10);
    if (end == line || *end != 0 || value < 1 || value > 999) {
        puts("Please enter a crate count from 1 to 999.");
        return 1;
    }
    crates = (int)value;

    qsort(rows, 9, sizeof rows[0], by_crates);
    if (!bsearch(&crates, rows, 9, sizeof rows[0], by_crates)) {
        puts("No row in the orchard has that many crates.");
        return 1;
    }
    /* The rota rests the busiest rows: today it is this place in the list. */
    if (row_rank(rows, 9, crates) == 4) {
        puts("Plan accepted: the pickers are on their way to that row.");
        return 0;
    }
    puts("Plan rejected: that row is not on today's rota.");
    return 1;
}
