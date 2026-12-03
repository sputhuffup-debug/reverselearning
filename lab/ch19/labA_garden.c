/* Lab 19A: a botanical garden's plant database. One bed record per plant. */
#include <stdio.h>
#include <string.h>

struct plant {
    char  name[13];
    char  zone;
    short tag;
    int   water_ml;
    unsigned char access;     /* 1 public, 2 staff, 3 keeper only */
    short keeper_code;
    char  latin[18];
};

static struct plant beds[9] = {
    { "sunflower",  'A', 1104,  900, 1,    0, "Helianthus" },
    { "lavender",   'A', 1187,  250, 1,    0, "Lavandula" },
    { "moon orchid",'D', 2731,  120, 2, 4410, "Phalaenopsis" },
    { "foxglove",   'B', 1342,  400, 2, 1975, "Digitalis" },
    { "ghost fern", 'D', 2768,   80, 3, 6083, "Hymenophyllum" },
    { "tea rose",   'C', 1415,  600, 1,    0, "Rosa odorata" },
    { "pitcher",    'D', 2790,  150, 2, 3307, "Nepenthes" },
    { "bluebell",   'B', 1356,  300, 1,    0, "Hyacinthoides" },
    { "titan arum", 'E', 3001, 2500, 2, 8112, "Amorphophallus" },
};

static int read_int(const char *prompt, int *out) {
    char line[32];
    printf("%s", prompt);
    if (!fgets(line, sizeof line, stdin)) return 0;
    return sscanf(line, "%d", out) == 1;
}

static struct plant *find_plant(struct plant *list, int n, int tag) {
    for (int i = 0; i < n; i++)
        if (list[i].tag == tag) return &list[i];
    return NULL;
}

int main(void) {
    int tag, code;
    struct plant *p;

    if (!read_int("Plant tag: ", &tag)) return 1;
    p = find_plant(beds, sizeof beds / sizeof beds[0], tag);
    if (!p) { puts("No plant with that tag."); return 1; }
    printf("Bed %c: %s (%s), %d ml a day.\n", p->zone, p->name, p->latin, p->water_ml);
    if (p->access < 3) { puts("This bed is open to visitors. No keeper code needed."); return 1; }
    if (!read_int("Keeper code: ", &code)) return 1;
    if (code != p->keeper_code) { puts("Wrong keeper code. The glasshouse stays locked."); return 1; }
    puts("Keeper glasshouse unlocked.");
    return 0;
}
