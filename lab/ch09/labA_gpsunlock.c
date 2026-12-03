/* Chapter 9, Lab 9A: a chart plotter's unlock key, hidden with a XOR key that changes per byte,
 * behind a debugger check. Don't read this before you have solved it; the walkthrough is in
 * lab/solutions/ch09/labs.md. */
#include <stdio.h>
#include <string.h>
#include <windows.h>

static const unsigned char packed[] = {
    0x72, 0x4C, 0x17, 0x1E, 0x41, 0x1D, 0x64, 0x02, 0x4D, 0x59, 0x4D
};

static void unpack(char *out, size_t n) {
    for (size_t i = 0; i < n; i++) out[i] = (char)(packed[i] ^ (unsigned char)(0x21 + 3 * i));
    out[n] = 0;
}

int main(void) {
    char input[64];
    char key[sizeof packed + 1];

    if (IsDebuggerPresent()) {
        puts("GPS signal lost. The plotter is restarting.");
        return 2;
    }
    puts("TideLine 5 chart plotter, boat 'Marlow Bay'. Offshore charts are locked.");
    printf("Unlock key: ");
    if (!fgets(input, sizeof input, stdin)) return 1;
    input[strcspn(input, "\r\n")] = 0;

    unpack(key, sizeof packed);
    if (strcmp(input, key) == 0) {
        puts("Offshore charts unlocked. Tight lines!");
        return 0;
    }
    puts("Unlock key rejected. Coastal charts only.");
    return 1;
}
