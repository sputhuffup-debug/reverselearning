/* Lab 17B: an airport departure board with a hidden technician screen. */
#include <stdio.h>
#include <string.h>

static const char *const screens[12] = {
    "ON TIME", "DELAYED", "BOARDING", "GATE CHANGE",
    "FINAL CALL", "DEPARTED", "TECHNICIAN TEST CARD", "CANCELLED",
    "SEE AGENT", "DIVERTED", "CLOSED", "LANDED"
};
static int row;            /* 0 to 3 */
static int page = 1;       /* 0 to 2 */
static int service;        /* set by key 5 */
static int flipped;        /* toggled by key 6 */

static int press(char key) {
    switch (key) {
    case '1': row = (row + 1) % 4; break;
    case '2': row = (row + 3) % 4; break;
    case '3': page = (page + 1) % 3; break;
    case '4': page = (page + 2) % 3; break;
    case '5': service = (row == 3); break;
    case '6': flipped = !flipped; break;
    default:  return 0;
    }
    return 1;
}

static const char *current_screen(void) {
    int index = page * 4 + row;
    if (flipped) index = 11 - index;
    return screens[index];
}

int main(void) {
    char keys[32];

    printf("Departure board keypad: ");
    if (!fgets(keys, sizeof keys, stdin)) return 1;
    keys[strcspn(keys, "\r\n")] = 0;
    if (strlen(keys) > 6) { puts("Too many key presses. The board resets."); return 1; }
    for (char *k = keys; *k; k++)
        if (!press(*k)) { puts("The keypad beeps: unknown key."); return 1; }
    if (service && strcmp(current_screen(), "TECHNICIAN TEST CARD") == 0) {
        puts("Test card on screen. Technician mode verified.");
        return 0;
    }
    puts("The board flickers and goes back to the timetable.");
    return 1;
}
