/* Chapter 26, Lab 26B: the community radio's night-shift console. It finds its tuner library and
 * function by names it builds while it runs. Find the frequency it wants, not here. */
#include <windows.h>
#include <stdio.h>

typedef int (*tune_fn)(int band);

int main(void) {
    char dll[16], fn[8];
    const unsigned char stored[] = { 0x2e, 0x2f, 0x34, 0x3f, 0 };    /* the function's name, XORed */
    for (int i = 0; stored[i]; i++) fn[i] = (char)(stored[i] ^ 0x5a);
    fn[4] = '\0';
    lstrcpyA(dll, "rad");
    lstrcatA(dll, "io.dll");

    HMODULE lib = LoadLibraryA(dll);
    tune_fn tune = lib ? (tune_fn)GetProcAddress(lib, fn) : NULL;
    if (!tune) { puts("Tuner offline."); return 2; }

    int freq = 0;
    printf("Night shift: tune the transmitter.\nFrequency: ");
    if (scanf("%d", &freq) != 1) return 2;
    if (freq != tune(2)) {
        puts("Off frequency: dead air.");
        return 1;
    }
    puts("On air: night shift started.");
    return 0;
}
