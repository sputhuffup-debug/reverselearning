#include <stdio.h>
#include <stdlib.h>
#include <string.h>

/* Chapter 6, Lab 6A: the override panel of airlock 2 on the orbital station Kestrel.
   SPOILER: solve it with objdump and hexdump first; the walkthrough is in lab/solutions/ch06/labs.md. */

int airlock_number = 2;                                         /* initialized global: .data */
unsigned int outer_code = 0x2B67;                               /* initialized global: .data */
const unsigned int crew_salt[4] = { 0x5A17, 0x0C3B, 0x1F0D, 0x7E21 }; /* const table: read-only data */
int failed_cycles;                                              /* zeroed global: .bss */

int main(void) {
    char line[32];
    char *end;
    unsigned int code;

    printf("Kestrel station, airlock %d. Inner door sealed.\n", airlock_number);
    printf("Override code: ");
    if (!fgets(line, sizeof line, stdin)) return 1;
    line[strcspn(line, "\r\n")] = 0;
    code = (unsigned int)strtoul(line, &end, 10);
    if (end == line || *end != 0) { puts("Codes are digits only."); return 1; }

    if ((code ^ crew_salt[airlock_number]) == outer_code) {
        puts("Pressure equalized. Outer door open.");
        return 0;
    }
    failed_cycles++;
    printf("Wrong code. Failed cycles: %d.\n", failed_cycles);
    return 1;
}
