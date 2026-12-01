#include <stdio.h>
#include <string.h>

/* Chapter 0: C strings are char arrays that end in a zero byte.
   strcmp returns 0 when two strings are equal. */
int main(void) {
    char secret[] = "apple";
    char word[32];
    int i;
    int n;
    int r;

    printf("secret is %d bytes:", (int)sizeof secret);
    for (i = 0; i < (int)sizeof secret; i++) {
        printf(" %d", secret[i]);
    }
    printf("\n");

    printf("Type a word: ");
    if (!fgets(word, sizeof word, stdin)) return 1;
    word[strcspn(word, "\r\n")] = 0;

    n = 0;
    while (word[n] != 0) {                   /* count characters up to the zero byte */
        n++;
    }
    printf("you typed %d characters\n", n);
    if (n > 0) {
        printf("first character: '%c' is %d\n", word[0], word[0]);
    }

    r = strcmp(word, secret);
    if (r == 0) {
        printf("strcmp returned 0\n");
    } else if (r < 0) {
        printf("strcmp returned a negative number\n");
    } else {
        printf("strcmp returned a positive number\n");
    }

    if (strcmp(word, secret) == 0) {
        puts("Match.");
        return 0;
    }
    puts("No match.");
    return 1;
}
