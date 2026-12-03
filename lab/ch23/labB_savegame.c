#include <stdio.h>
#include <string.h>

/* Lab 23B: a board game's save slot, kept in memory. Each piece is one 16-bit word, XORed with a
   key that changes from piece to piece. The game resumes only for a player who knows where
   their own flag stands. */
#define KEY_SEED 0x3C5A
#define KEY_STEP 0x0111

enum kind { SCOUT, FRIGATE, TOWER, ADMIRAL, FLAG };
enum side { RED, BLUE };

/* Piece word: bits 0-2 file (a-h), bits 3-5 rank (1-8), bits 6-8 kind, bit 9 side,
   bits 10-14 unused, bit 15 captured. */
struct save_slot {
    char magic[4];
    unsigned char version;
    unsigned char to_move;    /* enum side */
    unsigned short count;
    unsigned short pieces[24];
};

struct piece {
    unsigned char file, rank, kind, side, captured;
};

static struct save_slot slot1 = {
    { 'H', 'S', 'G', '1' }, 2, BLUE, 18,
    {
        0x409E, 0x910F, 0x0E2B, 0xDCB7, 0x6D9D, 0x97B4,
        0x10F0, 0x5DFE, 0x528B, 0x05B9, 0x3F15, 0x7EE9,
        0x7213, 0x7884, 0x5936, 0x5851, 0x7D64, 0x3EF6
    },
};

static int load_slot(const struct save_slot *s, struct piece *out, int max) {
    if (memcmp(s->magic, "HSG1", 4) != 0 || s->count > max) return -1;
    for (int i = 0; i < s->count; i++) {
        unsigned short w = s->pieces[i] ^ (unsigned short)(KEY_SEED + i * KEY_STEP);
        out[i].file = w & 7;
        out[i].rank = (w >> 3) & 7;
        out[i].kind = (w >> 6) & 7;
        out[i].side = (w >> 9) & 1;
        out[i].captured = (w >> 15) & 1;
    }
    return s->count;
}

static int find_flag(const struct piece *p, int n, int side, int *file, int *rank) {
    for (int i = 0; i < n; i++) {
        if (p[i].kind == FLAG && p[i].side == side && !p[i].captured) {
            *file = p[i].file;
            *rank = p[i].rank;
            return 1;
        }
    }
    return 0;
}

int main(void) {
    struct piece board[24];
    char line[32];
    int file, rank;

    int n = load_slot(&slot1, board, 24);
    if (n < 0) {
        puts("Save slot damaged.");
        return 1;
    }
    printf("Harbour Siege: save loaded, %d pieces, %s to move.\n", n, slot1.to_move == BLUE ? "blue" : "red");
    printf("Blue flag square (such as c4): ");
    if (!fgets(line, sizeof line, stdin)) return 1;
    line[strcspn(line, "\r\n")] = 0;

    if (strlen(line) == 2 && find_flag(board, n, BLUE, &file, &rank)
            && line[0] == 'a' + file && line[1] == '1' + rank) {
        puts("Game resumed. Blue to move.");
        return 0;
    }
    puts("Wrong square. The save stays locked.");
    return 1;
}
