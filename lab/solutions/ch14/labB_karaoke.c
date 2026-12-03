/* SPOILER: Chapter 14, Lab 14B (a mini checkpoint). Solve karaoke.exe without reading this file.
   See labs.md for the answer and karaoke_code.py for a code generator. */
#include <ctype.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

/* Karaoke scoring machine at the Lantern Lounge: a singer who knows the encore code
   for their name and song gets an encore. */

/* noipa keeps a function a separate, real call even at -O2. */
#define KEEP __attribute__((noipa))

/* One step of the voice-print hash. Small and static, so -O2 copies it into its caller. */
static unsigned mix(unsigned h, int c) {
    return (h ^ (unsigned)c) * 16777619u;
}

/* A star rating from 1.000 to 5.000, worked out from the singer's name (case ignored). */
KEEP static double star_rating(const char *name) {
    unsigned h = 2166136261u;
    size_t i;
    for (i = 0; name[i]; i++)
        h = mix(h, name[i] | 0x20);
    return 1.0 + (h % 4001) / 1000.0;
}

/* House rule: songs 40 to 49 are duets (+0.5 stars), and the first 19 are warm-ups (+0.25). */
static double song_bonus(int song) {
    if (song >= 40 && song <= 49) return 0.5;
    if (song < 20) return 0.25;
    return 0.0;
}

KEEP static int encore_code(double stars, int song) {
    return (int)((stars + song_bonus(song)) * 997.0) * 100 + song;
}

/* Read one line and turn it into a number from lo to hi; -1 if it isn't one. */
KEEP static long read_number(const char *prompt, long lo, long hi) {
    char line[32];
    char *end;
    long v;
    printf("%s", prompt);
    if (!fgets(line, sizeof line, stdin)) return -1;
    line[strcspn(line, "\r\n")] = 0;
    v = strtol(line, &end, 10);
    if (end == line || *end != 0 || v < lo || v > hi) return -1;
    return v;
}

int main(void) {
    char name[32];
    size_t i, len;
    long song, code;

    puts("Lantern Lounge karaoke. Encore codes on request.");
    printf("Singer's name: ");
    if (!fgets(name, sizeof name, stdin)) return 1;
    name[strcspn(name, "\r\n")] = 0;
    len = strlen(name);
    for (i = 0; i < len; i++)
        if (!isalpha((unsigned char)name[i])) len = 0;
    if (len < 3 || len > 15) {
        puts("Names are 3 to 15 letters.");
        return 1;
    }
    song = read_number("Song number (1-99): ", 1, 99);
    if (song < 0) {
        puts("No such song in the book.");
        return 1;
    }
    code = read_number("Encore code: ", 0, 999999);
    if (code >= 0 && code == encore_code(star_rating(name), (int)song)) {
        puts("Encore unlocked! Take it from the top.");
        return 0;
    }
    puts("No encore tonight.");
    return 1;
}
