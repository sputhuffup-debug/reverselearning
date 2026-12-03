/* Lab 19B: a tabletop RPG character sheet. Usage: party <hero> <vault code> */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

enum { FIGHTER = 1, WIZARD = 2, ROGUE = 3, BARD = 4 };

struct weapon {
    char name[12];
    unsigned char dice;     /* sides of the damage die */
    signed char   bonus;
    short weight;
};

struct hero {
    char  name[10];
    unsigned char cls;
    unsigned char level;
    short hp;
    int   xp;
    const struct weapon *weapon;
    struct hero *next;
};

static const struct weapon armory[5] = {
    { "longsword",  8,  1, 30 },
    { "oak staff",  6,  0, 40 },
    { "twin knives", 4, 3, 10 },
    { "crossbow",   6,  2, 30 },
    { "lute blade", 4,  1, 20 },
};

/* name, class, level, constitution, weapon */
static const struct { const char *name; unsigned char cls, level, con, weapon; } roster[6] = {
    { "brannoc",  FIGHTER, 5, 9, 0 },
    { "quillith", ROGUE,   3, 6, 2 },
    { "maelis",   WIZARD,  6, 4, 1 },
    { "tobble",   BARD,    4, 5, 4 },
    { "vexa",     ROGUE,   5, 7, 3 },
    { "orrin",    FIGHTER, 2, 8, 0 },
};

static struct hero *build_party(void) {
    struct hero *head = NULL;
    for (int i = 0; i < 6; i++) {
        struct hero *h = calloc(1, sizeof *h);
        if (!h) exit(3);
        strcpy(h->name, roster[i].name);
        h->cls = roster[i].cls;
        h->level = roster[i].level;
        h->hp = (short)(10 + roster[i].con * roster[i].level);
        h->xp = roster[i].level * roster[i].level * 100;
        h->weapon = &armory[roster[i].weapon];
        h->next = head;
        head = h;
    }
    return head;
}

static struct hero *find_hero(struct hero *h, const char *name) {
    for (; h; h = h->next)
        if (strcmp(h->name, name) == 0)
            return h;
    return NULL;
}

static int vault_code(const struct hero *h) {
    return h->hp * 10 + h->weapon->dice * h->weapon->bonus + h->level;
}

int main(int argc, char **argv) {
    struct hero *party, *h;

    if (argc != 3) {
        puts("Usage: party <hero> <vault code>");
        return 2;
    }
    party = build_party();
    h = find_hero(party, argv[1]);
    if (!h) { puts("No hero by that name in the party."); return 1; }
    if (h->cls != ROGUE || h->level < 4) { puts("Only a seasoned rogue can pick the vault lock."); return 1; }
    if (atoi(argv[2]) != vault_code(h)) { puts("The lock clicks, but the vault stays shut."); return 1; }
    printf("The vault door swings open for %s.\n", h->name);
    return 0;
}
