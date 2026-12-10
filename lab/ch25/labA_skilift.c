/* Chapter 25, Lab 25A: the ski lift's service menu. The service code is in the program's
 * resources. Find it with the resource tools, not here. */
#include <windows.h>
#include <stdio.h>
#include <string.h>

#define SERVICE_BASE 0x7d0      /* string IDs 2000 and up */

int main(void) {
    char motd[96], code[48], line[64];
    if (!LoadStringA(GetModuleHandleA(NULL), SERVICE_BASE + 1, motd, sizeof motd)) motd[0] = '\0';
    printf("%s\nService code: ", motd);
    if (!fgets(line, sizeof line, stdin)) return 2;
    line[strcspn(line, "\r\n")] = '\0';
    if (!LoadStringA(GetModuleHandleA(NULL), SERVICE_BASE + 25, code, sizeof code)) {
        puts("Service data missing.");
        return 2;
    }
    /* Entries are stored as "svc:<code>"; the menu wants the code without the prefix. */
    if (strncmp(code, "svc:", 4) != 0 || strcmp(line, code + 4) != 0) {
        puts("Wrong service code. The lift stays in public mode.");
        return 1;
    }
    puts("Service menu unlocked: lift speed and heating controls enabled.");
    return 0;
}
