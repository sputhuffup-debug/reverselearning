/* Chapter 1, Exercise 1.6: your first reverse-engineered program.
 * Asks for a password and says whether it is right. Find the password with Ghidra, not here. */
#include <stdio.h>
#include <string.h>

int main(void) {
    char input[64];
    printf("Password: ");
    if (!fgets(input, sizeof input, stdin)) return 1;
    input[strcspn(input, "\r\n")] = 0;
    if (strcmp(input, "first-light") == 0) {
        puts("Unlocked: you reversed your first program!");
        return 0;
    }
    puts("Wrong password. Try again.");
    return 1;
}
