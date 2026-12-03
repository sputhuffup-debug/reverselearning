#include <stdio.h>
#include <stdlib.h>
#include <string.h>

/* Potion brewing, from a small fantasy game. You work a cauldron one command per line:
   add an ingredient, stir, or bottle the brew. Only one recipe makes a Silver Draught. */

enum { CLEAR, GREEN, AMBER, VIOLET, SILVER };

static int colour = CLEAR;
static int potency = 1;

/* Each turn of the spoon changes the potency. */
static void stir(int turns) {
    int i;
    for (i = 0; i < turns; i++)
        potency = (potency * 5 + 3) % 23;
}

int main(void) {
    char line[32];
    char *end;
    long turns;

    puts("The cauldron bubbles. Commands: one letter per line.");
    for (;;) {
        printf("cauldron> ");
        if (!fgets(line, sizeof line, stdin)) break;
        line[strcspn(line, "\r\n")] = 0;
        if (line[0] == 0 || line[1] != 0) {
            puts("One letter, please.");
            continue;
        }
        switch (line[0]) {
        case 'm':                                   /* moonwort */
            colour = (colour == CLEAR) ? GREEN : CLEAR;
            puts("Bubble, bubble.");
            break;
        case 'e':                                   /* ember salt */
            colour = (colour == GREEN) ? AMBER : CLEAR;
            puts("Bubble, bubble.");
            break;
        case 'n':                                   /* nightshade petal */
            colour = (colour == AMBER) ? VIOLET : CLEAR;
            puts("Bubble, bubble.");
            break;
        case 'f':                                   /* frost crystal */
            colour = (colour == VIOLET) ? SILVER : CLEAR;
            puts("Bubble, bubble.");
            break;
        case 'w':                                   /* well water: start again */
            colour = CLEAR;
            potency = 1;
            puts("You tip the cauldron out and start again.");
            break;
        case 's':
            if (colour == CLEAR) {
                puts("Nothing to stir.");
                break;
            }
            printf("Turns of the spoon (1-9): ");
            if (!fgets(line, sizeof line, stdin)) return 1;
            line[strcspn(line, "\r\n")] = 0;
            turns = strtol(line, &end, 10);
            if (end == line || *end != 0 || turns < 1 || turns > 9) {
                puts("The spoon slips.");
                break;
            }
            stir((int)turns);
            puts("Round and round.");
            break;
        case 'b':
            /* The draught is ready when it is silver and its potency matches its colour. */
            if (colour == SILVER && potency == colour * 4 + 1) {
                puts("The potion glows silver. A perfect Silver Draught!");
                return 0;
            }
            puts("The potion fizzles and goes flat.");
            return 1;
        case 'q':
            puts("You leave the cauldron to cool.");
            return 1;
        default:
            puts("The cauldron hisses.");
            break;
        }
    }
    return 1;
}
