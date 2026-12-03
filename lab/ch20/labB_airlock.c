#include <stdio.h>
#include <stdlib.h>

/* Lab 20B, program 2: the airlock override. Same crew record as roster; different crew. */
struct crew {
    int   id;
    char  rank;
    unsigned char deck;
    short clearance;
    char  name[12];
    struct crew *relief;
    int   shifts;
    unsigned short pin;      /* airlock PIN, scrambled with the clearance */
};

/* One slot of tonight's watch, built on the heap. */
struct watch {
    struct crew  *member;
    int           hour;      /* 0 to 23 */
    struct watch *next;
};

static struct crew crew[] = {
    { 4201, 'C', 1, 5, "Abara",    NULL,     230, 0x3A5C },
    { 4202, 'O', 2, 4, "Brandt",   &crew[6], 187, 0x6E01 },
    { 4203, 'E', 5, 2, "Castillo", NULL,     201, 0x1290 },
    { 4204, 'O', 2, 4, "Dubois",   &crew[0], 149, 0x4B37 },
    { 4205, 'S', 4, 3, "Eriksen",  NULL,     166, 0x0F4E },
    { 4206, 'E', 5, 3, "Farouk",   &crew[2], 224, 0x77A2 },
    { 4207, 'O', 3, 4, "Gallo",    NULL,     178, 0x2D19 },
    { 4208, 'S', 4, 1, "Hollis",   NULL,     240, 0x5508 },
};

/* The duty board: the crew members who could stand a watch tonight. */
static struct crew *duty[] = {
    &crew[4], &crew[1], &crew[7], &crew[3], &crew[5], &crew[2],
};

/* Builds tonight's watch, sorted by hour, from members with clearance 3 or more. */
static struct watch *plan_watch(struct crew **board, int n) {
    struct watch *head = NULL;
    for (int i = 0; i < n; i++) {
        struct crew *c = board[i];
        if (c->clearance < 3) continue;
        struct watch *w = calloc(1, sizeof *w);
        if (!w) exit(3);
        w->member = c;
        w->hour = (c->shifts * 5 + c->deck) % 24;
        struct watch **pp = &head;
        while (*pp && (*pp)->hour <= w->hour)
            pp = &(*pp)->next;
        w->next = *pp;
        *pp = w;
    }
    return head;
}

static int read_int(const char *prompt, int *out) {
    char line[32];
    printf("%s", prompt);
    if (!fgets(line, sizeof line, stdin)) return 0;
    return sscanf(line, "%d", out) == 1;
}

int main(void) {
    struct watch *w = plan_watch(duty, sizeof duty / sizeof duty[0]);
    int id, pin;

    if (!w) return 1;
    while (w->next) w = w->next;               /* the last watch of the night */
    struct crew *on_duty = w->member;
    if (on_duty->relief) on_duty = on_duty->relief;   /* the relief takes over that post */

    puts("Airlock control. Night override.");
    if (!read_int("Crew ID: ", &id)) return 1;
    if (!read_int("PIN: ", &pin)) return 1;

    if (id == on_duty->id && pin == (on_duty->pin ^ on_duty->clearance)) {
        printf("Override accepted. Airlock cycling for %s.\n", on_duty->name);
        return 0;
    }
    puts("Override refused.");
    return 1;
}
