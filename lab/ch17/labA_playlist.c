/* Lab 17A: a radio station's request dial. Three turns of the dial must play the midnight set. */
#include <stdio.h>
#include <string.h>

static const char *const songs[10] = {
    "Velvet Lighthouse", "Paper Comets", "Saltwater Waltz", "The Owl Shift", "Neon Tidepool",
    "Gravel Lullaby", "Ten Thousand Kites", "Static Orchard", "Moth Radio", "Last Tram Home"
};
static const int midnight_set[3] = { 8, 4, 9 };
static int dial = 3;      /* where the dial starts */
static int played;        /* songs played so far */

static void turn_dial(int step) {
    dial = (dial + step) % 10;
}

static const char *pick_song(void) {
    const char *song = songs[(dial * 3 + 1) % 10];
    played++;
    return song;
}

int main(void) {
    char line[32];
    const char *song;

    puts("Night owl radio: request line open.");
    while (played < 3) {
        printf("Turn the dial by (0-9): ");
        if (!fgets(line, sizeof line, stdin)) return 1;
        line[strcspn(line, "\r\n")] = 0;
        if (strlen(line) != 1 || line[0] < '0' || line[0] > '9') { puts("The dial only turns 0 to 9 clicks."); return 1; }
        turn_dial(line[0] - '0');
        song = pick_song();
        if (strcmp(song, songs[midnight_set[played - 1]]) != 0) {
            puts("Static on the line... that song is not in the midnight set.");
            return 1;
        }
        puts("On air.");
    }
    puts("Midnight set complete. The phones light up.");
    return 0;
}
