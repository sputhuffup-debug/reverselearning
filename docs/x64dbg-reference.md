# x64dbg reference

Every x64dbg feature the course teaches, grouped by task, with the chapter that covers it. It grows as chapters are added; see the [chapter list](chapters/README.md).

Menu paths and shortcuts were written for x64dbg 2026.x and are still to be checked against the version the kit installs.

## Opening programs

| Task | How | Shortcut | Chapter |
| --- | --- | --- | --- |
| Open a program | Start `x64dbg.cmd` and use File → Open. | | [Chapter 8](chapters/08-first-steps-in-x64dbg.md) |
| Reach the program's entry point | It pauses first at a system breakpoint inside Windows. Press F9 once. | F9 | [Chapter 8](chapters/08-first-steps-in-x64dbg.md) |
| Restart the program | | Ctrl+F2 | [Chapter 8](chapters/08-first-steps-in-x64dbg.md) |
| Run a program with command-line arguments | At the system breakpoint, File → Change Command Line. Keep the program's path first, type the arguments after it, then press F9. | | [Chapter 18](chapters/18-wide-strings-and-command-line-arguments.md) |

## Running and stepping

| Task | How | Shortcut | Chapter |
| --- | --- | --- | --- |
| Run until the next breakpoint | | F9 | [Chapter 8](chapters/08-first-steps-in-x64dbg.md) |
| Step over | Runs one instruction and doesn't follow calls inside it. | F8 | [Chapter 8](chapters/08-first-steps-in-x64dbg.md) |
| Step into | Follows calls. | F7 | [Chapter 8](chapters/08-first-steps-in-x64dbg.md) |
| Run until the function returns | | Ctrl+F9 | [Chapter 8](chapters/08-first-steps-in-x64dbg.md) |
| Return to the program's own code | Run to user code. Use it after stopping inside a DLL. | Alt+F9 | [Chapter 10](chapters/10-the-stack-and-calling-convention.md) |

## Breakpoints

| Task | How | Shortcut | Chapter |
| --- | --- | --- | --- |
| Debug a 32-bit program | Use `x32dbg.cmd`: same layout and keys, registers EAX to EDI and EIP. x64dbg refuses PE32 files. | | [Chapter 27](chapters/27-32-bit-code.md) |
| Read a 32-bit call's arguments | Pause on the `call`: `[esp]` is the first argument, `[esp+4]` the second, in the stack pane. Inside the callee after `push ebp`, they are at `[ebp+8]` and up. | | [Chapter 27](chapters/27-32-bit-code.md) |
| See `ret N` at work | Note ESP before a call to a stdcall function and after it (F8): it grows by N, the bytes of arguments the callee removed. | F8 | [Chapter 27](chapters/27-32-bit-code.md) |
| Stop when a DLL loads or at its DllMain | Options → Preferences → Events: **DLL Load** and **DLL Entry**. | | [Chapter 26](chapters/26-dlls-and-the-windows-api.md) |
| Stop on an API | Command line: `bp LoadLibraryA`, `bp GetProcAddress`. RCX and RDX hold the arguments; Ctrl+F9, then F8, returns with the result in RAX. | | [Chapter 26](chapters/26-dlls-and-the-windows-api.md) |
| See a DLL's exports | Symbols tab: select the module on the left; its exports are on the right. Right-click → Follow in Disassembler. | | [Chapter 26](chapters/26-dlls-and-the-windows-api.md) |
| Stop on TLS callbacks | Options → Preferences → Events: tick **TLS Callbacks**, then restart. x64dbg stops at each callback before the entry point; EDX is the reason (1 for process attach). | | [Chapter 25](chapters/25-the-pe-format-and-the-loader.md) |
| Stop at the entry point, not `main` | Options → Preferences → Events: **Entry Breakpoint** (on by default) stops at AddressOfEntryPoint, the C runtime's startup. | | [Chapter 25](chapters/25-the-pe-format-and-the-loader.md) |
| Set or clear a breakpoint | Select the instruction and press F2. | F2 | [Chapter 8](chapters/08-first-steps-in-x64dbg.md) |
| Break on a DLL function | Symbols tab → select the DLL (for example `msvcrt.dll`) → find the function, such as `strcmp`, and press F2. | F2 | [Chapter 10](chapters/10-the-stack-and-calling-convention.md) |
| Stop only when a condition is true | Breakpoints tab, right-click the breakpoint → Edit, and fill in Break Condition, such as `eax == 7`. | | [Chapter 15](chapters/15-branches-loops-and-switches.md) |
| Count how often a breakpoint is hit | Read the hit count in the Breakpoints tab. A condition of `0` counts hits without stopping. | | [Chapter 15](chapters/15-branches-loops-and-switches.md) |

## Reading state

| Task | How | Shortcut | Chapter |
| --- | --- | --- | --- |
| See the current instruction | Disassembly (top left of the CPU tab). It is highlighted and RIP points at it. | | [Chapter 8](chapters/08-first-steps-in-x64dbg.md) |
| Read registers and flags | Registers (top right). Values that just changed turn red. | | [Chapter 8](chapters/08-first-steps-in-x64dbg.md) |
| See what a register points at | Right-click the register → Follow in Dump. | | [Chapter 8](chapters/08-first-steps-in-x64dbg.md) |
| Read local variables and return addresses | Stack (bottom right). | | [Chapter 8](chapters/08-first-steps-in-x64dbg.md) |
| Read a call's arguments | Pause on the `call`. The first four arguments are in RCX, RDX, R8 and R9. | | [Chapter 8](chapters/08-first-steps-in-x64dbg.md) |
| Read a return value | Step over the call and read RAX. | F8 | [Chapter 8](chapters/08-first-steps-in-x64dbg.md) |
| Find the image base | Open the Symbols tab and note the program's base address. | | [Chapter 8](chapters/08-first-steps-in-x64dbg.md) |
| Read arguments 5 and up | Pause on the `call`. Argument 5 is at `[rsp+0x20]` and argument 6 at `[rsp+0x28]`. Inside the callee they are 8 bytes higher. | | [Chapter 10](chapters/10-the-stack-and-calling-convention.md) |
| See how you got here | Call Stack tab. It lists the return addresses on the stack; a tail call (`jmp`) leaves no line. | | [Chapter 10](chapters/10-the-stack-and-calling-convention.md) |
| Go to a caller | Double-click a line in the Call Stack tab. | | [Chapter 10](chapters/10-the-stack-and-calling-convention.md) |
| See a function as a graph | Press `G` in the disassembly. Press it again to go back to the list. | `G` | [Chapter 15](chapters/15-branches-loops-and-switches.md) |
| Read `main`'s arguments | At `main`'s first instruction, ECX is `argc` and RDX is `argv`. `[rdx+8]` is `argv[1]`; follow it in the dump. | | [Chapter 18](chapters/18-wide-strings-and-command-line-arguments.md) |
| Read wide (UTF-16) text in the dump | Right-click the dump and switch its text view from ASCII to Unicode. In ASCII view, wide text shows a dot between letters. | | [Chapter 18](chapters/18-wide-strings-and-command-line-arguments.md) |
| See text sent with `OutputDebugString` | Log tab. | | [Chapter 18](chapters/18-wide-strings-and-command-line-arguments.md) |
| Read memory in an expression | `[rax]` reads 8 bytes; `dword:[rax+0x14]`, `word:[rax+4]` and `byte:[rax+0x10]` read 4, 2 and 1. Brackets nest: `[[rcx+8]+8]`. | | [Chapter 20](chapters/20-structs-in-x64dbg-and-type-archives.md) |
| Follow a struct in the dump | Click in the dump, press Ctrl+G and enter the struct's address or an expression such as `rax`. Read each field at its offset. | Ctrl+G | [Chapter 20](chapters/20-structs-in-x64dbg-and-type-archives.md) |
| Follow a pointer field | In the dump, press Ctrl+G and enter the field as an expression, such as `[rcx+8]` for a list node's `next`. Repeat until it is 0. | Ctrl+G | [Chapter 20](chapters/20-structs-in-x64dbg-and-type-archives.md) |
| Match the dump to a field's size | Right-click the dump and switch between hex bytes, 16-bit or 32-bit integers, and addresses. | | [Chapter 20](chapters/20-structs-in-x64dbg-and-type-archives.md) |
| Follow `this` through a virtual call | Pause on the indirect `call`. RCX is the object: Follow in Dump. Its first qword is the vtable pointer; Ctrl+G in the dump to it, and the qword at the call's offset is the function it will reach. F7 steps in. | Ctrl+G, F7 | [Chapter 24](chapters/24-cpp-reversing.md) |
| Read a virtual call's target | The expression `[[rcx]+0x10]` (with the call's offset) is the address of the function that slot holds. | | [Chapter 24](chapters/24-cpp-reversing.md) |
| Read floating-point registers | Register pane, below the general-purpose registers, in its FPU section. XMM0 to XMM3 hold arguments 1 to 4 by position, and XMM0 holds a `double` result. Values show in hex by default. | | [Chapter 13](chapters/13-floating-point.md) |

## Watching values

| Task | How | Shortcut | Chapter |
| --- | --- | --- | --- |
| Watch a value | Open the Watch 1 tab next to the dump tabs, right-click → Add, and enter an expression. It updates every time the program pauses. | | [Chapter 20](chapters/20-structs-in-x64dbg-and-type-archives.md) |
| Watch a struct field through a local | Add an expression that reads the local's stack slot, then the field: `word:[[rbp-0x10]+4]`. Use your own slot and offset. | | [Chapter 20](chapters/20-structs-in-x64dbg-and-type-archives.md) |
| Watch one flag bit | Add an expression that masks the field, such as `byte:[[rbp-0x10]+0x10]&4`. It shows 0 while the bit is clear. | | [Chapter 21](chapters/21-bit-flags-enums-and-equates.md) |

## Finding code

| Task | How | Shortcut | Chapter |
| --- | --- | --- | --- |
| Find code by its strings | Right-click in the disassembly → Search for → Current Module → String references. Double-click a result to jump to it. | | [Chapter 8](chapters/08-first-steps-in-x64dbg.md) |
| Go to an address | | Ctrl+G | [Chapter 8](chapters/08-first-steps-in-x64dbg.md) |
| Go back | | `-` (minus) | [Chapter 8](chapters/08-first-steps-in-x64dbg.md) |
| Find references to the selection | | `X` | [Chapter 8](chapters/08-first-steps-in-x64dbg.md) |

## Annotating

| Task | How | Shortcut | Chapter |
| --- | --- | --- | --- |
| Add a label | | `:` | [Chapter 8](chapters/08-first-steps-in-x64dbg.md) |
| Add a comment | | `;` | [Chapter 8](chapters/08-first-steps-in-x64dbg.md) |
| Name functions in the call stack | Go to each function's start and press `:`. The Call Stack tab shows the labels. | `:` | [Chapter 10](chapters/10-the-stack-and-calling-convention.md) |

## Changing and patching

| Task | How | Shortcut | Chapter |
| --- | --- | --- | --- |
| Edit a register | Double-click it, for example to set RAX to `0`. | | [Chapter 8](chapters/08-first-steps-in-x64dbg.md) |
| Flip a flag | Double-click the flag, such as ZF. | | [Chapter 8](chapters/08-first-steps-in-x64dbg.md) |
| Rewrite an instruction | Select it and press Space. To remove a jump, enter `nop` with "Fill with NOPs" ticked, or reverse the jump. | Space | [Chapter 9](chapters/09-capstone-solve-and-patch-ex3.md) |
| Save a patched copy | File → Patch file → Patch File. Save under a new name and never overwrite the original. | Ctrl+P | [Chapter 9](chapters/09-capstone-solve-and-patch-ex3.md) |
| Hide the debugger from `IsDebuggerPresent` | Debug → Advanced → Hide debugger (PEB). | | [Chapter 9](chapters/09-capstone-solve-and-patch-ex3.md) |

## Command line and expressions

| Task | How | Shortcut | Chapter |
| --- | --- | --- | --- |
| Run a command | Type it in the Command box at the bottom of the window and press Enter. Output goes to the Log tab. | | [Chapter 15](chapters/15-branches-loops-and-switches.md) |
| Work out an expression | Type it in the Command box, such as `rsp+0x20`. Numbers are hex. | | [Chapter 15](chapters/15-branches-loops-and-switches.md) |
| Read memory in an expression | `[address]` reads 8 bytes; `byte:[address]` reads one. | | [Chapter 15](chapters/15-branches-loops-and-switches.md) |
| Set a breakpoint from the command line | `bp address`. `bpcnd address, condition` gives it a condition. | | [Chapter 15](chapters/15-branches-loops-and-switches.md) |
| Show an address in the dump | `dump address`, such as `dump rbp-0x11`. | | [Chapter 15](chapters/15-branches-loops-and-switches.md) |
| Find the command line in memory | `peb()` is the PEB's address. `dump [[peb()+0x20]+0x78]` shows the command line, as UTF-16. | | [Chapter 18](chapters/18-wide-strings-and-command-line-arguments.md) |
