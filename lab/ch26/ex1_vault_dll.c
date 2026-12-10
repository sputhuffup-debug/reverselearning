/* Chapter 26: vault.dll, the DLL that ex1.exe uses. It exports the door check and three seal
 * functions. Find what they do with Ghidra, not here. */
#include <windows.h>
#include <string.h>

static unsigned char table[8];

BOOL WINAPI DllMain(HINSTANCE dll, DWORD reason, LPVOID reserved) {
    (void)dll; (void)reserved;
    if (reason == DLL_PROCESS_ATTACH)
        for (int i = 0; i < 8; i++) table[i] = (unsigned char)(i * 37 + 11);
    return TRUE;
}

__declspec(dllexport) const char *vault_name(void) { return "North Quay vault"; }

__declspec(dllexport) int vault_open(const char *code) {
    if (strlen(code) != 6) return 0;
    for (int i = 0; i < 6; i++)
        if (code[i] != 'A' + table[i] % 26) return 0;
    return 1;
}

__declspec(dllexport) int vault_seal_amber(void) { return 1207; }
__declspec(dllexport) int vault_seal_cobalt(void) { return 7342; }
__declspec(dllexport) int vault_seal_ivory(void) { return 5116; }
