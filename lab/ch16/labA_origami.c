/* Lab 16A: an origami fold counter. Every fold doubles the creases; every third fold is a reverse fold. */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

static int creases(int folds) {
    if (folds <= 0) return 0;
    return 2 * creases(folds - 1) + (folds % 3 == 0 ? 2 : 1);
}

int main(void) {
    char line[32];
    const int crane = 11;

    printf("Paper crane: %d folds.\n", crane);
    printf("How many creases will the unfolded sheet show? ");
    if (!fgets(line, sizeof line, stdin)) return 1;
    line[strcspn(line, "\r\n")] = 0;
    if (atoi(line) == creases(crane)) {
        puts("Perfect crane! The fold counter agrees.");
        return 0;
    }
    puts("The fold counter disagrees. Unfold and count again.");
    return 1;
}
