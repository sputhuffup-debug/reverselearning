/* Chapter 25, Exercises 25.1 to 25.4: a license check whose key lives in the program's resources,
 * and whose decoding is set up before main runs. Find the key with PE-bear, Ghidra and x64dbg,
 * not here. */
#include <windows.h>
#include <stdio.h>
#include <string.h>

static unsigned char g_mask;            /* 0 in the file; set before main */
static const char *const editions[] = { "basic", "standard", "observatory" };

/* A TLS callback: the loader calls it for the process, before the entry point and main. */
static void NTAPI prepare(PVOID module, DWORD reason, PVOID reserved) {
    (void)module; (void)reserved;
    if (reason == DLL_PROCESS_ATTACH) g_mask = 0x5A ^ 0x0F;
}
PIMAGE_TLS_CALLBACK tls_prepare __attribute__((section(".CRT$XLB"), used)) = prepare;

int main(void) {
    HRSRC res = FindResourceA(NULL, MAKEINTRESOURCEA(101), MAKEINTRESOURCEA(10));   /* RT_RCDATA */
    if (!res) { puts("License data missing."); return 2; }
    const unsigned char *data = (const unsigned char *)LockResource(LoadResource(NULL, res));
    DWORD size = SizeofResource(NULL, res);
    char expected[32];
    DWORD n = size < sizeof expected - 1 ? size : sizeof expected - 1;
    for (DWORD i = 0; i < n; i++) expected[i] = (char)(data[i] ^ g_mask);
    expected[n] = '\0';

    char line[64];
    printf("License key: ");
    if (!fgets(line, sizeof line, stdin)) return 2;
    line[strcspn(line, "\r\n")] = '\0';
    if (strcmp(line, expected) != 0) {
        puts("License rejected.");
        return 1;
    }
    printf("License accepted: %s edition.\n", editions[strlen(line) % 3]);
    return 0;
}
