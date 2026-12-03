/* Chapter 8, Lab 8A: the deposit machine's service PIN. The PIN is worked out from the machine's
 * calibration table each time it starts. Don't read this before you have solved it; the walkthrough
 * is in lab/solutions/ch08/labs.md. */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

/* Container sizes the RB-9 accepts, in millilitres. */
static const unsigned short calibration[] = { 330, 500, 750, 1000, 1500, 2000, 250, 440 };

static unsigned service_pin(void) {
    unsigned pin = 7;
    for (size_t i = 0; i < sizeof calibration / sizeof calibration[0]; i++)
        pin = (pin * 13 + calibration[i]) % 1000003;
    return pin % 1000000;
}

int main(void) {
    char line[64];
    char *end;
    unsigned long pin;

    puts("RB-9 deposit machine: 0.25 tokens per bottle, 0.10 per can.");
    printf("Service PIN: ");
    if (!fgets(line, sizeof line, stdin)) return 1;
    line[strcspn(line, "\r\n")] = 0;
    pin = strtoul(line, &end, 10);
    if (end == line || *end != 0 || pin != service_pin()) {
        puts("Wrong PIN. The service hatch stays closed.");
        return 1;
    }
    puts("Service menu open. Coin box: 412 tokens. Bottle bin: 87% full.");
    return 0;
}
