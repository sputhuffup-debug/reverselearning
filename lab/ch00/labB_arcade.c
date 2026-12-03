/* Chapter 0, Lab 0B: the arcade high-score table.
 * SPOILER: the lab gives you a decompiled listing of insert_score instead of this source.
 * Predict from the listing first; open this file only to check your reading afterwards. */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

struct entry {
    char initials[4];   /* offset 0: three letters and the terminating zero */
    int score;          /* offset 4 */
};

static struct entry table[5] = {
    {"ACE", 9000}, {"BOB", 7500}, {"CAT", 7500}, {"DOT", 4000}, {"EVE", 1200}
};

/* Returns the new rank (1 to 5), 0 when the score doesn't make the table, -1 for an impossible score. */
static int insert_score(struct entry *t, int score, const char *who) {
    int i, j;
    if (score > 99999) {
        return -1;
    }
    for (i = 0; i < 5; i++) {
        if (t[i].score < score) {
            break;
        }
    }
    if (i == 5) {
        return 0;
    }
    for (j = 4; j > i; j--) {
        t[j] = t[j - 1];
    }
    strcpy(t[i].initials, who);
    t[i].score = score;
    return i + 1;
}

int main(void) {
    char line[32];
    int score, rank, i;

    printf("Your score: ");
    if (!fgets(line, sizeof line, stdin)) return 1;
    line[strcspn(line, "\r\n")] = 0;
    score = atoi(line);

    rank = insert_score(table, score, "YOU");
    if (rank < 0) {
        puts("Score too high: the machine logs a glitch.");
        return 2;
    }
    if (rank == 0) {
        puts("No new high score.");
    } else {
        printf("New high score! Rank %d.\n", rank);
    }
    for (i = 0; i < 5; i++) {
        printf("%d. %s %d\n", i + 1, table[i].initials, table[i].score);
    }
    if (rank > 0) {
        return 0;
    }
    return 1;
}
