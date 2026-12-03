/* Chapter 9, Lab 9B: an observatory scheduler with an expired trial, a hidden key and a disguised
 * debugger check. Don't read this before you have solved it; the walkthrough is in
 * lab/solutions/ch09/labs.md. */
#include <stdio.h>
#include <string.h>
#include <windows.h>

/* The trial's nights, counted from the start of the year. */
static int first_night = 212;
static int tonight = 254;
static int trial_nights = 30;

static const unsigned char sealed[] = {
    0x1B, 0xAD, 0xB4, 0x63, 0x66, 0xC2, 0x09, 0x79, 0xF3, 0xF6, 0x7B, 0x58
};

static int nights_left(void) {
    return first_night + trial_nights - tonight;
}

static void unseal(char *out, size_t n) {
    unsigned char k = 0x5A;
    for (size_t i = 0; i < n; i++) {
        out[i] = (char)(sealed[i] ^ k);
        k = (unsigned char)(k * 5 + 1);
    }
    out[n] = 0;
}

static int same_key(const char *a, const char *b, size_t n) {
    for (size_t i = 0; i < n; i++)
        if (a[i] != b[i]) return 0;
    return 1;
}

static int unlock(void) {
    char input[64];
    char key[sizeof sealed + 1];

    printf("Observatory key: ");
    if (!fgets(input, sizeof input, stdin)) return 0;
    input[strcspn(input, "\r\n")] = 0;
    if (strlen(input) != sizeof sealed) return 0;
    unseal(key, sizeof sealed);
    return same_key(input, key, sizeof sealed);
}

static void run_schedule(void) {
    puts("Tonight: M42 at 22:40, M45 at 23:55, M31 at 01:10.");
    puts("Dome opening. Clear skies!");
}

int main(void) {
    int left;

    if (IsDebuggerPresent()) {
        puts("Mount calibration failed. Park the telescope and try again.");
        return 3;
    }
    puts("Nightglass observatory scheduler (trial edition)");
    left = nights_left();
    if (left <= 0) {
        printf("Trial ended %d nights ago.\n", -left);
        if (!unlock()) {
            puts("Invalid observatory key. Scheduling is locked.");
            return 1;
        }
        puts("Key accepted. Full version unlocked.");
    } else {
        printf("Trial: %d nights left.\n", left);
    }
    run_schedule();
    return 0;
}
