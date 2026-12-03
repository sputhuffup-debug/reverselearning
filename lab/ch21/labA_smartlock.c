#include <stdio.h>
#include <string.h>

/* Lab 21A: a smart lock reads a key fob code and opens the front door for one combination. */
#define DOOR_ID 0xD7

/* Permission bits in the low 16 bits of the fob code. */
#define PERM_FRONT   0x0001
#define PERM_GARAGE  0x0002
#define PERM_GUEST   0x0004
#define PERM_ADMIN   0x0008
#define PERM_LOG     0x0010
#define PERM_LOCKOUT 0x0100
#define PERM_PETDOOR 0x0200
#define PERM_TAMPER  0x8000

enum lock_mode { MODE_HOME, MODE_AWAY, MODE_NIGHT, MODE_VACATION };

struct fob {
    unsigned char  door;
    unsigned char  slot;     /* user slot, 0 to 15 */
    unsigned short perms;
    enum lock_mode mode;
};

static const char *mode_names[] = { "home", "away", "night", "vacation" };

/* Bitmap of enrolled user slots: bit n set means slot n has a fob. */
static const unsigned short enrolled = 0x0020;

static int unpack(unsigned int code, struct fob *f) {
    f->door = (unsigned char)(code >> 24);
    f->mode = (enum lock_mode)((code >> 20) & 0xf);
    f->slot = (unsigned char)((code >> 16) & 0xf);
    f->perms = (unsigned short)(code & 0xffff);
    return f->door == DOOR_ID && f->mode <= MODE_VACATION;
}

/* Each mode changes the permissions before the door decides. */
static void apply_mode(struct fob *f) {
    switch (f->mode) {
    case MODE_HOME:     f->perms |= PERM_LOG; break;
    case MODE_AWAY:     f->perms &= ~PERM_GUEST; break;
    case MODE_NIGHT:    f->perms ^= PERM_PETDOOR; break;
    case MODE_VACATION: f->perms &= PERM_ADMIN | PERM_LOCKOUT; break;
    }
}

int main(void) {
    char line[32];
    unsigned int code;
    struct fob f;

    printf("Smart lock. Fob code (hex): ");
    if (!fgets(line, sizeof line, stdin) || sscanf(line, "%x", &code) != 1) return 1;
    memset(&f, 0, sizeof f);
    if (!unpack(code, &f)) {
        puts("Unknown fob.");
        return 1;
    }
    if (!((enrolled >> f.slot) & 1)) {
        puts("This user slot has no fob enrolled.");
        return 1;
    }
    apply_mode(&f);
    printf("Mode: %s, user slot %u.\n", mode_names[f.mode], f.slot);

    if (f.perms & PERM_TAMPER) {
        puts("Tamper alarm. Door locked.");
        return 1;
    }
    if (f.mode != MODE_NIGHT) {
        puts("The front door only takes fobs in night mode.");
        return 1;
    }
    if ((f.perms & (PERM_FRONT | PERM_GUEST | PERM_LOCKOUT)) != PERM_FRONT) {
        puts("Access denied.");
        return 1;
    }
    if (f.perms != (PERM_FRONT | PERM_LOG | PERM_PETDOOR)) {
        puts("Access denied: the lock expects a different set of permissions.");
        return 1;
    }
    puts("Front door unlocked. Welcome home.");
    return 0;
}
