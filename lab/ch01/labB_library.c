/* Chapter 1, Lab 1B: the library card checker.
 * Asks for a card number and a branch code. Find both with Ghidra, not here. */
#include <stdio.h>
#include <string.h>

int main(void) {
    char card[64];
    char branch[64];

    puts("Town library: self-service loans");
    printf("Card number: ");
    if (!fgets(card, sizeof card, stdin)) return 1;
    card[strcspn(card, "\r\n")] = 0;

    if (strcmp(card, "LC-0000") == 0) {
        puts("Demo card: borrowing is switched off.");
        return 1;
    }
    if (strcmp(card, "LC-2417") != 0) {
        puts("Card not recognised.");
        return 1;
    }

    printf("Branch code: ");
    if (!fgets(branch, sizeof branch, stdin)) return 1;
    branch[strcspn(branch, "\r\n")] = 0;

    if (strcmp(branch, "north-wing") != 0) {
        puts("This card belongs to another branch.");
        return 1;
    }
    puts("Welcome back! You may borrow up to 6 books.");
    return 0;
}
