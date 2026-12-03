#include <stdio.h>
#include <stdlib.h>
#include <string.h>

/* Carnival ring-toss booth. You throw five rings at pegs 11 to 19. The bell rings and
   you win the giant teddy only when the five rings score exactly 100 points. */

int main(void) {
    char line[32];
    char *end;
    long peg;
    int thrown = 0, total = 0, multiplier = 1, points;

    puts("Step right up! Five rings, pegs 11 to 19. Score exactly 100 to win the giant teddy.");
    while (thrown < 5) {
        printf("Ring %d, peg: ", thrown + 1);
        if (!fgets(line, sizeof line, stdin)) break;
        line[strcspn(line, "\r\n")] = 0;
        peg = strtol(line, &end, 10);
        if (end == line || *end != 0) peg = 0;

        switch (peg) {
        case 11: points = 5;  break;
        case 12: points = 10; break;
        case 13: points = 0; multiplier = 3; puts("The peg lights up!"); break;
        case 14: points = 15; break;
        case 15: points = 0; total = 0; puts("Oh no, the bust peg!"); break;
        case 16: points = 0;  break;
        case 17: points = 12; break;
        case 18: points = 7;  break;
        case 19: points = 0;  break;
        default:
            puts("That's not a peg. Throw again.");
            continue;
        }
        /* Only a scoring ring uses up the lit peg's bonus. */
        if (points > 0) {
            total += points * multiplier;
            multiplier = 1;
        }
        puts("Clink!");
        thrown++;
    }

    if (thrown == 5 && total == 100) {
        puts("DING DING DING! The giant teddy is yours.");
        return 0;
    }
    puts("So close! Better luck next time.");
    return 1;
}
