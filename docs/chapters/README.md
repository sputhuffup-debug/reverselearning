# Chapters

The course in order. Each chapter teaches one topic end to end: the background it needs, then hands-on exercises on practice programs in `lab/`. Each one states how long it takes, has two themed labs that put it to work on new programs, ends with questions to check yourself, extra credit and a **Key takeaways** study guide, and builds on the chapters before it. The last chapter of each group ends with a blind **checkpoint**: a program you solve without its source.

Each chapter also opens with a **warm-up** on earlier chapters and has **quick checks** along the way, and the Note Atlas's **Review** page brings questions back on a schedule. [How to study with this course](../how-to-study.md) explains why and gives a routine for each session; read it first.

New to C? Start with [Chapter 0](00-a-c-refresher.md), a short refresher on the C that decompilers show. Otherwise start with [Chapter 1](01-setting-up-the-lab.md), which sets up the lab and ends with your first reverse-engineered program. The programs for a chapter are in `lab/chNN/`; build them with `make chNN` from `Devkit.cmd` (or `make` for all of them). Spoilers, answer checks and extra-credit hints are in `lab/solutions/chNN/`.

## Part 1: Getting started

| Chapter | What you learn |
| --- | --- |
| [0. A C refresher](00-a-c-refresher.md) (optional) | Types, functions, `if`, loops, arrays, strings, pointers and structs as a decompiler shows them; what a compiler does |
| [1. Setting up the lab](01-setting-up-the-lab.md) | Safety, the VM, the portable kit and its launchers, building the practice programs, and a first password found in Ghidra |
| [2. How to approach an unknown program](02-approaching-an-unknown-program.md) | Triage, hypotheses, naming and notes; a worked triage and the first checkpoint |

## Part 2: Foundations

| Chapter | What you learn |
| --- | --- |
| [3. Numbers, bytes and text](03-numbers-bytes-and-text.md) | Hex and binary, sizes, little-endian, signed values, addresses and pointers by hand, text in a dump, XOR |
| [4. Registers, flags and jumps](04-registers-flags-and-jumps.md) | The x86-64 registers, from C to registers, RIP, RSP and RBP, RFLAGS, predicting conditional jumps |
| [5. Reading assembly](05-reading-assembly.md) | Intel syntax, from C to assembly, memory operands, how a function call runs, the core instructions, common patterns |
| [6. A program in memory](06-a-program-in-memory.md) | Sections, imports, the stack and the heap side by side, DLLs, ASLR, where each variable lives |
| [7. First steps in Ghidra](07-first-steps-in-ghidra.md) | Projects, analysis, strings and references, the decompiler; ex1 and ex2 |
| [8. First steps in x64dbg](08-first-steps-in-x64dbg.md) | Breakpoints, stepping, registers and memory; matching addresses with Ghidra |
| [9. Capstone: solve and patch ex3](09-capstone-solve-and-patch-ex3.md) | Static and dynamic analysis together, defeating a debugger check, patching, a decoy where the first guess is wrong; checkpoint |

## Part 3: Compiled code

| Chapter | What you learn |
| --- | --- |
| [10. The stack and the calling convention](10-the-stack-and-calling-convention.md) | Frames, the Windows x64 calling convention, stack arguments, the call stack |
| [11. Optimized code](11-optimized-code.md) | What `-O2` does, inlining, tail calls, Version Tracking, why compiler output varies, comparing `-O0`, `-O1` and `-O2` |
| [12. Library code and stripped builds](12-library-code-and-stripped-builds.md) | What stripping removes, MinGW's startup and runtime code, Function ID |
| [13. Floating point](13-floating-point.md) | XMM registers, floating-point instructions and arguments |
| [14. Capstone: the boarding pass](14-capstone-the-boarding-pass.md) | Optimized code end to end; checkpoint |

## Part 4: Control flow and data

| Chapter | What you learn |
| --- | --- |
| [15. Branches, loops and switches](15-branches-loops-and-switches.md) | If-else, the three loop shapes, switches and jump tables |
| [16. Recursion](16-recursion.md) | Functions that call themselves, reading code from the Listing alone |
| [17. Global data and strings](17-global-data-and-strings.md) | Globals, tables of strings, `.data`, `.rdata` and `.bss` |
| [18. Wide strings and command-line arguments](18-wide-strings-and-command-line-arguments.md) | UTF-16, the A and W APIs, `argv` and `wmain`; checkpoint |

## Part 5: Data structures

| Chapter | What you learn |
| --- | --- |
| [19. Structs, arrays and pointers](19-structs-arrays-and-pointers.md) | Arrays, pointers, structs and padding, linked lists, recovering types in Ghidra |
| [20. Structs in x64dbg and type archives](20-structs-in-x64dbg-and-type-archives.md) | Watching fields and walking lists at runtime, sharing types with `.gdt` archives |
| [21. Bit flags, enums and equates](21-bit-flags-enums-and-equates.md) | Masks and bit tests, enums, Ghidra's enums and equates; checkpoint |

## Part 6: Scripting

| Chapter | What you learn |
| --- | --- |
| [22. Just enough Java](22-just-enough-java.md) | The Java that Ghidra scripts need |
| [23. Ghidra scripting](23-ghidra-scripting.md) | The Script Manager and the API, guided scripts from skeletons; checkpoint |

## Part 7: Programs and Windows

| Chapter | What you learn |
| --- | --- |
| [24. C++ reversing](24-cpp-reversing.md) | Objects and `this`, vtables and virtual calls, constructors and `new`, RTTI and mangled names, `std::string`, `std::vector` and exceptions |
| [25. The PE format and the loader](25-the-pe-format-and-the-loader.md) | Every header field that matters, data directories, imports to the last byte, relocations, resources, TLS callbacks and what runs before `main` |
| [26. DLLs and the Windows API](26-dlls-and-the-windows-api.md) | Export tables and ordinals, `DllMain`, a program and its DLL together, `LoadLibrary` and `GetProcAddress`, and API hashing |
| [27. 32-bit code](27-32-bit-code.md) | PE32 and x86 registers, stack frames, the cdecl, stdcall, fastcall and thiscall conventions, 64-bit arithmetic in 32-bit code, x32dbg |

## Coming next

The rest of Part 7 (the debugger in depth, scripting II) and Part 8 (Real-world skills: crypto, file formats, anti-debugging, obfuscation, packing, a final capstone) are planned. See the [roadmap](../roadmap.md).

## Also useful

- [How to study with this course](../how-to-study.md): what learning research says works, how the course uses it, and a routine for each study session.
- [The toolbox](../toolbox.md): every program in the kit (Detect It Easy, PE-bear, FLOSS, capa, Process Monitor, Process Explorer, ImHex, Python, ScyllaHide and the side-by-side `Workbench.cmd`), the question each one answers, and the chapter that first uses it.
- [Ghidra reference](../ghidra-reference.md) and [x64dbg reference](../x64dbg-reference.md): every tool feature the course teaches, with the chapter that covers it.
- [Glossary](../glossary.md): short definitions of every term the course uses, with the chapter that teaches it. Also searchable in the Note Atlas.
- [Compiler idioms](../idioms.md): instruction patterns you will see again and again, and what they usually mean.
- [Troubleshooting](../troubleshooting.md): decision trees for when a tool or build misbehaves.
- [Analysis notes template](../templates/analysis-notes.md): copy it for each program you analyze, or keep the same notes in the kit's [Note Atlas](../../atlas/README.md) (`Atlas.cmd`), which also has the course's calculators and a **Manual** page that shows these chapters as a book, with search.
