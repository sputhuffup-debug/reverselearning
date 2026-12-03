/* Chapter 1, Lab 1A: the bakery order counter.
 * Asks for a pickup code. Find the code with Ghidra, as in Exercise 1.6, not here. */
#include <stdio.h>
#include <string.h>

int main(void) {
    char code[64];
    puts("Little Oven bakery: order pickup");
    puts("Today's bakes: sourdough, rye, seeded loaf, apple turnover.");
    printf("Pickup code: ");
    if (!fgets(code, sizeof code, stdin)) return 1;
    code[strcspn(code, "\r\n")] = 0;
    if (strcmp(code, "golden-crust-12") == 0) {
        puts("Order ready: two sourdough loaves and an apple turnover.");
        return 0;
    }
    puts("No order with that code. Please ask at the counter.");
    return 1;
}
