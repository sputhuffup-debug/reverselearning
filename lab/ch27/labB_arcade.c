/* Chapter 27, Lab 27B: the old arcade cabinet's high-score board. 32-bit code doing 64-bit
 * arithmetic. Find the checksum it wants with Ghidra and x32dbg, not here. */
#include <stdio.h>

static unsigned long long __fastcall board_checksum(unsigned int initials, unsigned long long score) {
    unsigned long long h = score * 2654435761ULL + initials;
    return h % 1000003ULL;
}

int main(void) {
    const unsigned long long top = 4812377640ULL;     /* the score at the top of the board */
    const unsigned int initials = ('K' << 16) | ('A' << 8) | 'T';
    unsigned long long typed = 0;
    printf("Top score: KAT %llu\nChecksum to enter it in the hall of fame: ", top);
    if (scanf("%llu", &typed) != 1) return 2;
    if (typed != board_checksum(initials, top)) {
        puts("Checksum rejected. The board resets at midnight.");
        return 1;
    }
    puts("Hall of fame updated: KAT is immortal.");
    return 0;
}
