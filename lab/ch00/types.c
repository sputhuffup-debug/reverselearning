#include <stdio.h>

/* Chapter 0: the common C types, their sizes on 64-bit Windows, and printf.
   Predict every line before you run it. */
int main(void) {
    char letter = 'A';
    int count = 42;
    int minus_one = -1;
    unsigned int big = 4000000000u;
    char word[] = "Hi";

    printf("sizes: char %d, short %d, int %d, long %d, long long %d, pointer %d\n",
           (int)sizeof(char), (int)sizeof(short), (int)sizeof(int),
           (int)sizeof(long), (int)sizeof(long long), (int)sizeof(char *));
    printf("letter: %c %d %x\n", letter, letter, letter);
    printf("letter + 1: %c\n", letter + 1);
    printf("count: %d %x\n", count, count);
    printf("minus_one: %d %u %x\n", minus_one, (unsigned int)minus_one, (unsigned int)minus_one);
    printf("big: %u, read as an int: %d\n", big, (int)big);
    printf("7 / 2 = %d, 7 %% 2 = %d\n", 7 / 2, 7 % 2);
    printf("word: %s, %d bytes\n", word, (int)sizeof word);
    return 0;
}
