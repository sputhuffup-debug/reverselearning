#include <stdio.h>
#include <string.h>

/* Chapter 7, Lab 7A: the staff menu of the Lantern Picturehouse booking kiosk.
   SPOILER: solve it in Ghidra first; the walkthrough is in lab/solutions/ch07/labs.md. */

static int staff_code_ok(const char *code) {
    if (strlen(code) != 17)
        return 0;
    if (strncmp(code, "BALCONY", 7) != 0)
        return 0;
    if (code[7] != '#')
        return 0;
    if (strcmp(code + 8, "projector") != 0)
        return 0;
    return 1;
}

int main(void) {
    char code[64];

    puts("Lantern Picturehouse booking kiosk.");
    printf("Staff code: ");
    if (!fgets(code, sizeof code, stdin)) return 1;
    code[strcspn(code, "\r\n")] = 0;
    if (staff_code_ok(code)) {
        puts("Staff menu: all seats unlocked for the late show.");
        return 0;
    }
    puts("Unknown code. Please ask at the box office.");
    return 1;
}
