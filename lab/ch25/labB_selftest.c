/* Chapter 25, Lab 25B: the factory sensor's self-test. The unlock code is worked out from the
 * program's own headers, as Windows loaded them. Find it with PE-bear, not here. */
#include <windows.h>
#include <stdio.h>

int main(void) {
    const unsigned char *base = (const unsigned char *)GetModuleHandleA(NULL);
    const unsigned char *nt = base + *(const LONG *)(base + 0x3c);           /* e_lfanew */
    unsigned machine   = *(const WORD *)(nt + 4);                             /* FileHeader.Machine */
    unsigned magic     = *(const WORD *)(nt + 0x18);                          /* OptionalHeader.Magic */
    unsigned subsystem = *(const WORD *)(nt + 0x18 + 0x44);                   /* OptionalHeader.Subsystem */
    unsigned dirs      = *(const DWORD *)(nt + 0x18 + 0x6c);                  /* NumberOfRvaAndSizes */
    unsigned expected  = ((machine ^ magic) + subsystem * dirs) & 0xffff;

    unsigned typed = 0;
    printf("Self-test unlock code (hex): ");
    if (scanf("%x", &typed) != 1) return 2;
    if (*(const WORD *)base != 0x5a4d || *(const DWORD *)nt != 0x4550) {
        puts("Header damaged.");
        return 3;
    }
    if (typed != expected) {
        puts("Self-test locked.");
        return 1;
    }
    puts("Self-test unlocked: calibration mode.");
    return 0;
}
