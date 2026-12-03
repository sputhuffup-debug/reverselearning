/* Chapter 3, Lab 3A: the lighthouse signal code.
 * SPOILER: recover the code from the bytes in lighthouse.exe, not from this source. */
#include <stdio.h>
#include <string.h>

/* The signal code, each byte XORed with 0x37, so a strings search can't find it. */
static const unsigned char signal_code[] = {
    0x50, 0x56, 0x5B, 0x52, 0x1A, 0x56, 0x43, 0x1A, 0x5A, 0x5E, 0x53, 0x59, 0x5E, 0x50, 0x5F, 0x43
};

int main(void) {
    char input[64];
    char code[sizeof signal_code + 1];
    int i;

    puts("North Point lighthouse: signal lamp");
    printf("Tonight's signal code: ");
    if (!fgets(input, sizeof input, stdin)) return 1;
    input[strcspn(input, "\r\n")] = 0;

    for (i = 0; i < (int)sizeof signal_code; i++) {
        code[i] = signal_code[i] ^ 0x37;
    }
    code[sizeof signal_code] = 0;

    if (strcmp(input, code) == 0) {
        puts("The lamp answers: signal accepted. Safe passage.");
        return 0;
    }
    puts("The lamp stays dark.");
    return 1;
}
