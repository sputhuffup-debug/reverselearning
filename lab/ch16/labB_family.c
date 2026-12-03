/* Lab 16B: a family-tree explorer. The tree lives in global arrays; -1 means "nobody". */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define PEOPLE 12

static const char *names[PEOPLE] = {
    "anwen", "bartholomew", "cressida", "dorian", "elowen", "fennick",
    "gwendolyn", "hollis", "isolde", "jasper", "kestrel", "linnea"
};
static int first_child[PEOPLE]  = { 4, -1, 1, -1, 9, -1, 11, 2, -1, -1, -1, -1 };
static int next_sibling[PEOPLE] = { 10, 8, 0, -1, 3, -1, 5, -1, 6, -1, -1, -1 };
static int founder = 7;

/* Each person counts one more than their generation, plus everyone below them. */
static int lineage(int person, int generation) {
    int total = generation + 1;
    for (int c = first_child[person]; c != -1; c = next_sibling[c])
        total += lineage(c, generation + 1);
    return total;
}

static int find_person(const char *name) {
    for (int i = 0; i < PEOPLE; i++)
        if (strcmp(name, names[i]) == 0)
            return i;
    return -1;
}

int main(void) {
    char line[64];
    int who;

    printf("Family member: ");
    if (!fgets(line, sizeof line, stdin)) return 1;
    line[strcspn(line, "\r\n")] = 0;
    who = find_person(line);
    if (who < 0) { puts("Nobody by that name in the archive."); return 1; }
    if (who != founder) { puts("The archive opens only for the founder of the line."); return 1; }
    printf("Lineage score: ");
    if (!fgets(line, sizeof line, stdin)) return 1;
    if (atoi(line) != lineage(who, 0)) { puts("The archive stays sealed."); return 1; }
    puts("The family archive opens. Welcome, keeper of the line.");
    return 0;
}
