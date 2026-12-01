#include <stdio.h>
#include <stddef.h>

/* Chapter 0: pointers, pointer arithmetic, and a struct used through a pointer.
   Addresses change between runs; the other numbers don't. */
struct player {
    char name[8];
    int level;
    int score;
};

static void level_up(struct player *p) {
    p->level = p->level + 1;
    p->score = p->score + 100;
}

int main(void) {
    int x = 5;
    int *p = &x;
    int nums[4] = {10, 20, 30, 40};
    int *q = nums;
    long long bigs[2] = {1, 2};
    long long *b = bigs;
    char text[] = "abc";
    char *c = text;
    int total = 0;
    struct player hero = {"ada", 3, 250};

    printf("address of x: %p (yours differs)\n", (void *)p);
    *p = 7;
    printf("after *p = 7: x is %d, *p is %d\n", x, *p);

    printf("*q is %d, *(q + 1) is %d, q[2] is %d\n", *q, *(q + 1), q[2]);
    printf("int *: q + 1 is %d bytes after q\n", (int)((char *)(q + 1) - (char *)q));
    printf("long long *: b + 1 is %d bytes after b\n", (int)((char *)(b + 1) - (char *)b));
    printf("char *: c + 1 is %d byte after c, and *(c + 1) is '%c'\n",
           (int)((c + 1) - c), *(c + 1));

    for (q = nums; q < nums + 4; q++) {      /* walk the array with a pointer */
        total = total + *q;
    }
    printf("walk: total %d\n", total);

    printf("struct player: %d bytes, level at offset %d, score at offset %d\n",
           (int)sizeof(struct player), (int)offsetof(struct player, level),
           (int)offsetof(struct player, score));
    level_up(&hero);
    printf("after level_up: %s has level %d and score %d\n", hero.name, hero.level, hero.score);
    return 0;
}
