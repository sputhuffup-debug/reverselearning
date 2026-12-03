#include <stdio.h>
#include <stdlib.h>
#include <string.h>

/* Chapter 5, Lab 5A: the bake timer of the brick oven at the Corner Slice pizzeria.
   SPOILER: solve it with objdump first; the walkthrough is in lab/solutions/ch05/labs.md. */

static int read_number(const char *prompt, int *out) {
    char line[32];
    char *end;
    printf("%s", prompt);
    if (!fgets(line, sizeof line, stdin)) return 0;
    line[strcspn(line, "\r\n")] = 0;
    *out = (int)strtol(line, &end, 10);
    return end != line && *end == 0;
}

static int bake_seconds(int diameter, int toppings) {
    int secs = diameter * 5 + 90;
    for (int i = 1; i <= toppings; i++)
        secs += i * 15;
    if (secs > 600)
        secs = 600;
    return secs;
}

int main(void) {
    int diameter, toppings, confirm;

    puts("Corner Slice brick oven. Bake timer ready.");
    if (!read_number("Diameter (cm, 20 to 40): ", &diameter) || diameter < 20 || diameter > 40) {
        puts("The oven does not take that size.");
        return 1;
    }
    if (!read_number("Toppings (0 to 8): ", &toppings) || toppings < 0 || toppings > 8) {
        puts("Too many toppings for this oven.");
        return 1;
    }
    if (!read_number("Confirm bake time (seconds): ", &confirm)) return 1;
    if (confirm == bake_seconds(diameter, toppings)) {
        printf("Oven started: %d seconds. Enjoy your pizza!\n", confirm);
        return 0;
    }
    puts("Wrong bake time. The oven stays cold.");
    return 1;
}
