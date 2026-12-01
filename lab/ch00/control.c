#include <stdio.h>

/* Chapter 0: if/else, the C truth rule, and the three loops.
   Predict every line before you run it. */
int main(void) {
    int tests[4] = {0, 1, -1, 42};
    int scores[5] = {7, 3, 9, 4, 6};
    int total = 0;
    int best = 0;
    int i;
    int n;
    int steps;
    int k;

    /* The truth rule: 0 is false, anything else is true. */
    for (i = 0; i < 4; i++) {
        if (tests[i]) {
            printf("truth: %d is true\n", tests[i]);
        } else {
            printf("truth: %d is false\n", tests[i]);
        }
    }
    printf("compare: (3 > 2) is %d, (3 == 2) is %d, (1 && 0) is %d, (1 || 0) is %d, !5 is %d\n",
           3 > 2, 3 == 2, 1 && 0, 1 || 0, !5);

    /* for: visit every element of an array. */
    for (i = 0; i < 5; i++) {
        total = total + scores[i];
        if (scores[i] > best) {
            best = scores[i];
        }
    }
    printf("for: total %d, best %d\n", total, best);

    /* while: repeat until a condition fails. */
    n = 10;
    steps = 0;
    while (n != 1) {
        if (n % 2 == 0) {
            n = n / 2;
        } else {
            n = 3 * n + 1;
        }
        steps++;
    }
    printf("while: %d steps\n", steps);

    /* while checks first; do-while runs the body once before it checks. */
    k = 100;
    while (k < 5) {
        k = k + 1;
    }
    printf("while: k is %d\n", k);
    k = 100;
    do {
        k = k + 1;
    } while (k < 5);
    printf("do-while: k is %d\n", k);
    return 0;
}
