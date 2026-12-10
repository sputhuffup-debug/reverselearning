/* Chapter 27, Lab 27A: the parking garage's exit barrier. A 32-bit program. Find the exit code
 * with Ghidra and x32dbg, not here. */
#include <stdio.h>

static int __cdecl fee(int hours, int rate, int discount_pct, int cap, int night) {
    int total = hours * rate;
    total -= total * discount_pct / 100;
    if (night) total += 300;
    return total > cap ? cap : total;
}

static int __stdcall barrier(int typed, int due) { return typed == due; }

int main(void) {
    int typed = 0;
    printf("Ticket 7731: parked 5 hours, out after midnight.\nExit code: ");
    if (scanf("%d", &typed) != 1) return 2;
    if (!barrier(typed, fee(5, 260, 15, 1500, 1))) {
        puts("Wrong exit code. Please see the attendant.");
        return 1;
    }
    puts("Barrier up. Drive safely.");
    return 0;
}
