/* Lab 18A: a multilingual museum kiosk. Built with -municode (see the Makefile): wmain, wide argv. */
#include <stdio.h>
#include <stdlib.h>
#include <wchar.h>

static const wchar_t *const languages[5] = { L"english", L"francais", L"deutsch", L"suomi", L"espanol" };
static const wchar_t *const welcome[5] = {
    L"Welcome to the museum",
    L"Bienvenue au musée",
    L"Willkommen im Museum",
    L"Tervetuloa museoon",
    L"Bienvenidos al museo"
};
static const int curator_tour[5] = { 0, 1, 0, 0, 0 };

static int find_language(const wchar_t *name) {
    for (int i = 0; i < 5; i++)
        if (wcscmp(name, languages[i]) == 0)
            return i;
    return -1;
}

/* A weighted checksum of the welcome text, one UTF-16 character at a time. */
static int tour_pin(const wchar_t *text) {
    int sum = 0;
    for (int i = 0; text[i] != 0; i++)
        sum += text[i] * (i + 1);
    return sum % 10000;
}

int wmain(int argc, wchar_t **argv) {
    wchar_t *end;
    long pin;
    int lang;

    if (argc != 3) {
        puts("Usage: kiosk <language> <pin>");
        return 2;
    }
    lang = find_language(argv[1]);
    if (lang < 0) {
        puts("Language not available at this kiosk.");
        return 1;
    }
    if (!curator_tour[lang]) {
        puts("Standard audio guide selected. The curator's tour is not recorded in this language.");
        return 1;
    }
    pin = wcstol(argv[2], &end, 10);
    if (*end != 0 || pin != tour_pin(welcome[lang])) {
        puts("Wrong PIN for the curator's tour.");
        return 1;
    }
    puts("Curator's tour unlocked. Please put on your headphones.");
    return 0;
}
