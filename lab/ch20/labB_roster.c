#include <stdio.h>
#include <string.h>

/* Lab 20B, program 1: the starship's crew lookup terminal. It shares its crew record with airlock. */
struct crew {
    int   id;
    char  rank;              /* 'C' captain, 'O' officer, 'E' engineer, 'S' specialist */
    unsigned char deck;
    short clearance;         /* 1 to 5 */
    char  name[12];
    struct crew *relief;     /* who takes over this post, or NULL */
    int   shifts;            /* shifts served this voyage */
    unsigned short pin;      /* airlock PIN, scrambled */
};

static struct crew roster[] = {
    { 3101, 'C', 1, 5, "Okonkwo",  &roster[1], 212, 0x2C41 },
    { 3102, 'O', 1, 4, "Lindqvist", NULL,      198, 0x7A13 },
    { 3107, 'E', 6, 3, "Haddad",   &roster[3], 240, 0x1E2F },
    { 3110, 'E', 6, 2, "Marsh",     NULL,      175, 0x0B66 },
    { 3115, 'S', 3, 3, "Tanaka",   &roster[0], 160, 0x51D0 },
};

static const char *rank_name(char r) {
    switch (r) {
    case 'C': return "Captain";
    case 'O': return "Officer";
    case 'E': return "Engineer";
    default:  return "Specialist";
    }
}

static const struct crew *find_crew(const struct crew *list, int n, int id) {
    for (int i = 0; i < n; i++)
        if (list[i].id == id) return &list[i];
    return NULL;
}

static void print_card(const struct crew *c) {
    printf("%s %s, deck %u, clearance %d, %d shifts.\n",
           rank_name(c->rank), c->name, c->deck, c->clearance, c->shifts);
    printf("Relief: %s\n", c->relief ? c->relief->name : "none");
}

int main(void) {
    char line[32];
    int id;

    printf("Crew lookup. ID: ");
    if (!fgets(line, sizeof line, stdin) || sscanf(line, "%d", &id) != 1) return 1;
    const struct crew *c = find_crew(roster, sizeof roster / sizeof roster[0], id);
    if (!c) {
        puts("No crew member with that ID.");
        return 1;
    }
    print_card(c);
    return 0;
}
