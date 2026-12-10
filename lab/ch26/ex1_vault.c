/* Chapter 26, Exercises 26.1 to 26.4: a vault that needs a door code and a seal number. It uses
 * vault.dll, and finds one of its functions by a hash of its name. Find both answers with
 * PE-bear, Ghidra and x64dbg, not here. */
#include <windows.h>
#include <stdio.h>
#include <string.h>

__declspec(dllimport) const char *vault_name(void);
__declspec(dllimport) int vault_open(const char *code);

typedef int (*seal_fn)(void);

static unsigned name_hash(const char *s) {
    unsigned h = 0;
    while (*s) {
        h = (h >> 13) | (h << 19);
        h += (unsigned char)*s++;
    }
    return h;
}

/* Like GetProcAddress, but it looks for the export whose name has the given hash. */
static void *find_export(HMODULE module, unsigned want) {
    const unsigned char *base = (const unsigned char *)module;
    const IMAGE_NT_HEADERS *nt = (const IMAGE_NT_HEADERS *)(base + ((const IMAGE_DOS_HEADER *)base)->e_lfanew);
    DWORD rva = nt->OptionalHeader.DataDirectory[IMAGE_DIRECTORY_ENTRY_EXPORT].VirtualAddress;
    if (!rva) return NULL;
    const IMAGE_EXPORT_DIRECTORY *ex = (const IMAGE_EXPORT_DIRECTORY *)(base + rva);
    const DWORD *names = (const DWORD *)(base + ex->AddressOfNames);
    const WORD *ordinals = (const WORD *)(base + ex->AddressOfNameOrdinals);
    const DWORD *functions = (const DWORD *)(base + ex->AddressOfFunctions);
    for (DWORD i = 0; i < ex->NumberOfNames; i++)
        if (name_hash((const char *)(base + names[i])) == want)
            return (void *)(base + functions[ordinals[i]]);
    return NULL;
}

int main(void) {
    char code[32];
    int seal = 0;
    printf("%s\nDoor code: ", vault_name());
    if (!fgets(code, sizeof code, stdin)) return 2;
    code[strcspn(code, "\r\n")] = '\0';
    if (!vault_open(code)) {
        puts("Wrong door code.");
        return 1;
    }
    seal_fn fn = (seal_fn)find_export(GetModuleHandleA("vault.dll"), 0xc11c19cfu);
    if (!fn) {
        puts("Seal function not found.");
        return 2;
    }
    printf("Seal number: ");
    if (scanf("%d", &seal) != 1 || seal != fn()) {
        puts("Wrong seal.");
        return 1;
    }
    puts("Vault open and sealed.");
    return 0;
}
