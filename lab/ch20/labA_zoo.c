#include <stdio.h>
#include <stdlib.h>
#include <string.h>

/* Lab 20A: the zoo's feeding rounds. The day's feedings are built into a list on the heap,
   sorted by time, and one animal is taken off the rounds for a vet visit before the check. */
struct feeding {
    unsigned short time;     /* 24-hour clock, such as 1330 */
    unsigned char  portion;  /* kilograms of food */
    unsigned char  pen;
    char  animal[12];
    struct feeding *next;
};

#define VET_PEN 9            /* the animal in this pen goes to the vet today */

/* Names are XORed with 0x40 + pen + position; portions with the low 3 bits of the time. */
static const struct { unsigned short time; unsigned char enc_portion; unsigned char pen; char enc_name[12]; } board[] = {
    { 1430, 0x02, 3, "\x37\x25\x35\x2F\x35" },
    {  815, 0x05, 1, "\x2E\x36\x37\x21\x37" },
    { 1100, 0x02, 5, "\x22\x2F\x35\x29\x2F\x2C\x2E" },
    {  930, 0x03, 2, "\x32\x26\x2A\x22\x33\x2E\x26" },
    { 1600, 0x03, 9, "\x2A\x2B\x3B\x35\x2F\x2F\x3D\x31" },
    { 1245, 0x02, 6, "\x32\x28\x3A\x3D\x25\x22\x3F\x28" },
    { 1015, 0x02, 4, "\x22\x29\x27\x2A\x21\x27\x2D\x24" },
    { 1715, 0x0A, 7, "\x2B\x2D\x24\x3F\x39" },
    { 1330, 0x0A, 8, "\x3A\x2C\x2E\x6B\x3C\x2C\x20\x2B\x31" },
};

/* Keeps the rounds sorted by time. */
static void add_feeding(struct feeding **head, struct feeding *f) {
    struct feeding **pp = head;
    while (*pp && (*pp)->time < f->time)
        pp = &(*pp)->next;
    f->next = *pp;
    *pp = f;
}

/* Takes the animal in the given pen off the rounds. */
static void vet_hold(struct feeding **head, unsigned char pen) {
    for (struct feeding **pp = head; *pp; pp = &(*pp)->next) {
        if ((*pp)->pen == pen) {
            struct feeding *gone = *pp;
            *pp = gone->next;
            free(gone);
            return;
        }
    }
}

/* The keeper code is each portion, as one digit, in feeding order. */
static int check_code(const struct feeding *f, const char *s) {
    for (; f; f = f->next, s++)
        if (*s - '0' != f->portion) return 0;
    return *s == 0;
}

int main(void) {
    struct feeding *rounds = NULL;
    char line[64];
    int count = 0;

    for (size_t i = 0; i < sizeof board / sizeof board[0]; i++) {
        struct feeding *f = calloc(1, sizeof *f);
        if (!f) return 3;
        f->time = board[i].time;
        f->pen = board[i].pen;
        f->portion = (unsigned char)(board[i].enc_portion ^ (board[i].time & 7));
        for (int k = 0; k < 11 && board[i].enc_name[k]; k++)
            f->animal[k] = (char)(board[i].enc_name[k] ^ (0x40 + f->pen + k));
        add_feeding(&rounds, f);
    }
    vet_hold(&rounds, VET_PEN);
    for (struct feeding *f = rounds; f; f = f->next) count++;
    printf("Feeding rounds: %d stops today.\n", count);

    printf("Keeper code: ");
    if (!fgets(line, sizeof line, stdin)) return 1;
    line[strcspn(line, "\r\n")] = 0;

    if (check_code(rounds, line)) {
        puts("Rounds confirmed. The keepers can start.");
        return 0;
    }
    puts("Wrong keeper code.");
    return 1;
}
