#include <stdio.h>
#include <stdlib.h>
#include <string.h>

/* Chapter 6, Lab 6B: the lever frame in Hollow Fen signal box.
   SPOILER: solve it with objdump and hexdump first; the walkthrough is in lab/solutions/ch06/labs.md. */

int lever_code = 2748;                      /* initialized global: .data */

int main(void) {
    char line[32];
    char *end;
    long code;

    puts("Hollow Fen signal box. Lever 7: main line, clear.");
    printf("Lever code: ");
    if (!fgets(line, sizeof line, stdin)) return 1;
    line[strcspn(line, "\r\n")] = 0;
    code = strtol(line, &end, 8);
    if (end == line || *end != 0) { puts("Lever jammed: bad code."); return 1; }

    if (code == lever_code) {
        puts("Lever 7 pulled. Signal shows clear.");
        return 0;
    }
    puts("Lever locked. Signal stays at danger.");
    return 1;
}
