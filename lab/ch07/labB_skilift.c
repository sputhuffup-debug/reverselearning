#include <ctype.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

/* Chapter 7, Lab 7B: the pass check at the Pinecrest chairlift gate.
   SPOILER: solve it in Ghidra first; the walkthrough and a keygen are in lab/solutions/ch07. */

static unsigned int pass_number(const char *name, unsigned int day) {
    unsigned int h = 0x5EED + day * 0x101;
    for (int i = 0; name[i]; i++) {
        unsigned int c = (unsigned int)toupper((unsigned char)name[i]);
        h = ((h << 5) | (h >> 27)) ^ c;
    }
    return h;
}

static int read_line(const char *prompt, char *buf, int size) {
    printf("%s", prompt);
    if (!fgets(buf, size, stdin)) return 0;
    buf[strcspn(buf, "\r\n")] = 0;
    return 1;
}

int main(void) {
    char name[64], line[32];
    char *end;
    unsigned long day, pass;

    puts("Pinecrest chairlift, gate 1.");
    if (!read_line("Skier name: ", name, sizeof name)) return 1;
    if (strlen(name) < 3) { puts("Name must be at least 3 letters."); return 1; }
    if (!read_line("Day of season (1 to 120): ", line, sizeof line)) return 1;
    day = strtoul(line, &end, 10);
    if (end == line || *end != 0 || day < 1 || day > 120) { puts("No lift runs on that day."); return 1; }
    if (!read_line("Pass number: ", line, sizeof line)) return 1;
    pass = strtoul(line, &end, 10);
    if (end == line || *end != 0) { puts("Pass numbers are digits only."); return 1; }
    if ((unsigned int)pass == pass_number(name, (unsigned int)day)) {
        puts("Gate open. Enjoy the slopes!");
        return 0;
    }
    puts("Pass not valid today.");
    return 1;
}
