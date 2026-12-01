# Chapter 3 extra credit: hints and expected results

SPOILERS for the challenges in [Beyond this chapter](../../../docs/chapters/03-numbers-bytes-and-text.md#beyond-this-chapter). Try each challenge first.

## 1. Dump any variable (★)

**Hints**

- Cast the pointer to `const unsigned char *` and print each byte with `%02x`.
- Pass the size with `sizeof`: `dump(&x, sizeof x)`.

**Expected results**

```c
#include <stdio.h>

void dump(const void *p, int n) {
    const unsigned char *b = p;
    for (int i = 0; i < n; i++)
        printf("%02x ", b[i]);
    printf("\n");
}

int main(void) {
    int i = 0x12345678;
    long long q = 0x1122334455667788LL;
    short s = -5;
    const char *ptr = "x";
    dump(&i, sizeof i);       /* 78 56 34 12 */
    dump(&q, sizeof q);       /* 88 77 66 55 44 33 22 11 */
    dump(&s, sizeof s);       /* fb ff */
    dump(&ptr, sizeof ptr);   /* 8 bytes, the low byte first, ending in 00 00 */
    return 0;
}
```

The lowest byte of each value is printed first, at the lowest address: that is little-endian order.

## 2. Your own hidden string (★★)

**Hints**

- Loop over the text and print `0x%02X, ` for `text[i] ^ key`.
- To recover a partner's text, guess one character. Programs often print text that starts with a capital letter or ends in `.` or `!`. Then `key = stored ^ guess`, and check the key on the other bytes.
- If every byte decodes to a letter or space, the key is right.

**Expected results**

```c
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

int main(int argc, char **argv) {
    if (argc != 3) { puts("usage: xorhide TEXT KEY"); return 1; }
    unsigned key = (unsigned)strtoul(argv[2], NULL, 0);
    for (size_t i = 0; i < strlen(argv[1]); i++)
        printf("0x%02X, ", (unsigned char)(argv[1][i] ^ key));
    printf("\n");
    return 0;
}
```

`./xorhide.exe "hidden green" 0x5A` prints the array from Exercise 3.5.

## 3. A key that changes (★★)

**Hints**

- Change the loop to `text[i] = hidden[i] ^ (0x5A + i);` and make the stored bytes with the same rule.
- Each byte still uses one key value; only the value differs from byte to byte.

**Expected results**

For `hidden` with key `0x5A + i`, the stored bytes start `32 32 38 39`: `0x68 ^ 0x5A`, `0x69 ^ 0x5B`, `0x64 ^ 0x5C`, `0x64 ^ 0x5D`. Decoding uses the same keys. `key = stored ^ original` still works for each byte, because XOR undoes itself whatever the key is; knowing one original byte gives that byte's key, and the rule `key + i` gives the rest.
