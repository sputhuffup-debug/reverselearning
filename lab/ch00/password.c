#include <stdio.h>
#include <stdlib.h>
#include <string.h>

/* Chapter 0: a function with a parameter and a return value.
   check_password returns 1 (true) for the right number and 0 (false) otherwise. */
int check_password(int input) {
    if (input == 1234) {
        return 1;
    }
    return 0;
}

int main(void) {
    char line[32];
    int number;
    int result;

    printf("Enter the PIN: ");
    if (!fgets(line, sizeof line, stdin)) return 1;
    line[strcspn(line, "\r\n")] = 0;

    number = atoi(line);                     /* text to int; stops at the first non-digit */
    result = check_password(number);
    printf("check_password(%d) returned %d\n", number, result);

    if (result) {
        puts("Access granted.");
        return 0;
    }
    puts("Access denied.");
    return 1;
}
