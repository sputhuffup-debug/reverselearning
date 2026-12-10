/* Chapter 26, Lab 26B: radio.dll, the station's tuner library. Find what its exports do with
 * Ghidra, not here. */
#include <windows.h>

static int offset;
static const int bands[4] = { 881, 935, 1012, 1047 };

BOOL WINAPI DllMain(HINSTANCE dll, DWORD reason, LPVOID reserved) {
    (void)dll; (void)reserved;
    if (reason == DLL_PROCESS_ATTACH) offset = 7;
    return TRUE;
}

__declspec(dllexport) int tune_legacy(int band) { return band >= 0 && band < 4 ? bands[band] : 0; }
__declspec(dllexport) int tune(int band) { return band >= 0 && band < 4 ? bands[band] + offset : 0; }
