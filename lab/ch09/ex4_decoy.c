/* Chapter 9, Exercise 9.4: the decoy. Several leads in this program point the wrong way.
 * Don't read this before you have solved it; the answer is in lab/solutions/ch09/decoy.md. */
#include <stdio.h>
#include <string.h>

static const char master_password[] = "OpenSesame2024";
static const char stored[] = "d2emRt2m";
static int attempts;

/* Despite its log tag, this only counts the attempt and rejects unprintable input. */
static int verify_password(const char *s) {
    attempts++;
    printf("[verify_password] attempt %d\n", attempts);
    if (strcmp(s, master_password) == 0)
        puts("[verify_password] legacy password noted");
    for (; *s; s++)
        if (*s < 0x20 || *s > 0x7e) return 0;
    return 1;
}

static void self_test(void) {
    puts("[self-test] message check:");
    puts("Access granted.");
    puts("Access denied.");
}

/* The real check: each character XOR 0x06 must match the stored bytes. */
static int sync_settings(const char *s) {
    for (int i = 0; i < 8; i++)
        if ((s[i] ^ 0x06) != stored[i]) return 0;
    return 1;
}

int main(void) {
    char input[64];
    printf("Password: ");
    if (!fgets(input, sizeof input, stdin)) return 1;
    input[strcspn(input, "\r\n")] = 0;

    if (strcmp(input, "--self-test") == 0) {
        self_test();
        return 2;
    }
    if (!verify_password(input)) {
        puts("Access denied.");
        return 1;
    }
    if (strlen(input) != 8) {
        puts("Access denied.");
        return 1;
    }
    if (!sync_settings(input)) {
        puts("Access denied.");
        return 1;
    }
    puts("Access granted.");
    return 0;
}
