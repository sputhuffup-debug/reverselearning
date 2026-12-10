# Glossary

Short, practical definitions of the terms the course uses, in alphabetical order. Each entry names the chapter that teaches the term, so you can go back to it. The Note Atlas has the same glossary with a search box (**Glossary** in its sidebar).

Terms are added as the chapters introduce them. Each chapter's "Why am I learning this?" section lists its new terms.

## A

### A and W functions

The two versions of a Windows API function that takes text. The A version, such as `MessageBoxA`, takes 8-bit text in the ANSI code page; the W version, such as `MessageBoxW`, takes UTF-16. The imports always show which one a program calls. Taught in [Chapter 18](chapters/18-wide-strings-and-command-line-arguments.md).

### Address space

The private range of addresses a process gets. Two programs can both use address `0x140001000` without clashing, because each has its own. Taught in [Chapter 6](chapters/06-a-program-in-memory.md).

### Alignment

The rule that a value starts at an address that is a multiple of some number. On Windows x64 each basic type is aligned to its own size: a `short` to 2, an `int` to 4, a pointer to 8. Taught in [Chapter 19](chapters/19-structs-arrays-and-pointers.md).

### Analyzer

One of the passes Ghidra runs during auto-analysis, such as finding functions, strings or switch tables. You pick them in the analysis options, or run one with Analysis → One Shot. Taught in [Chapter 12](chapters/12-library-code-and-stripped-builds.md).

### ANSI code page

The system's 8-bit character set that Windows A functions use for text. Its first 128 characters match ASCII; the rest depend on the system's language settings. Taught in [Chapter 18](chapters/18-wide-strings-and-command-line-arguments.md).

### Anti-debugging

Code that tries to notice a debugger and then refuses to run or behaves differently. A call to `IsDebuggerPresent` followed by a branch to an exit is the simplest form. It is ordinary code, so you can change its answer or patch its branch. Taught in [Chapter 9](chapters/09-capstone-solve-and-patch-ex3.md).

### API hashing

Finding a function by a hash of its name instead of the name: the code walks a DLL's export table, hashes each name (for example rotate right by 13 and add each character) and compares with a stored constant, so the name never appears in the file. Hash the DLL's export names with the same algorithm to find which function a constant stands for. Taught in [Chapter 26](chapters/26-dlls-and-the-windows-api.md).

### argc and argv

The arguments `main` receives: `argc` counts the command-line arguments, including the program's name, and `argv` is an array of pointers to them. Run as `ex5.exe alice 1234`, a program sees `argc == 3`, and `argv[1]` points at "alice". Taught in [Chapter 18](chapters/18-wide-strings-and-command-line-arguments.md).

### ASCII

The standard numbering of common characters, one byte each: `A` is `0x41`, `a` is `0x61`, `0` is `0x30` and space is `0x20`. Taught in [Chapter 3](chapters/03-numbers-bytes-and-text.md).

### ASLR

Address Space Layout Randomization: Windows loads each image at a random base instead of its preferred one. Offsets from the image base don't change, so you convert addresses between Ghidra and x64dbg with them. Taught in [Chapter 6](chapters/06-a-program-in-memory.md).

### Auto Create Structure

A Decompiler command (right-click a pointer variable) that builds a struct from every offset one function reads or writes through that pointer. It sees only that function, so its size is usually too small and its fields need real names. Taught in [Chapter 19](chapters/19-structs-arrays-and-pointers.md).

## B

### Back edge

A jump to a lower address that sends execution back to the start of a loop. Every loop has at least one, so finding back edges is the quickest way to find loops in the Listing. Taught in [Chapter 15](chapters/15-branches-loops-and-switches.md).

### Base case

The test in a recursive function that returns without calling itself, such as `if (n <= 1) return 1;`. Find it first: it tells you when the recursion stops. Taught in [Chapter 16](chapters/16-recursion.md).

### Base relocation

An entry in a PE file's `.reloc` table naming an absolute address stored in the image, which the loader must fix if the image is loaded away from its preferred base. Entries come in blocks per 4 KB page; each is 2 bytes, a type (10, DIR64, for an 8-byte address) and an offset in the page. Taught in [Chapter 25](chapters/25-the-pe-format-and-the-loader.md).

### Baseline

A program that does almost nothing, built with the same compiler as the target. Its imports and strings are runtime noise, so whatever the target has beyond them is its own. Taught in [Chapter 2](chapters/02-approaching-an-unknown-program.md).

### Bit flag

One yes-or-no setting stored as a single bit of an integer, with a constant such as `0x01`, `0x02` or `0x04`. OR sets it, AND tests it, AND with the inverted mask clears it, and XOR toggles it. Taught in [Chapter 21](chapters/21-bit-flags-enums-and-equates.md).

### Bounds check

A compare that makes sure a value is in range before it is used as an index. Before a jump table, it compares the value with the highest case and sends anything larger to `default`, usually with `ja`. Taught in [Chapter 15](chapters/15-branches-loops-and-switches.md).

### Breakpoint

A place where the debugger pauses the program, so you can look at its registers and memory. In x64dbg, F2 sets one on the selected instruction. Taught in [Chapter 8](chapters/08-first-steps-in-x64dbg.md).

## C

### Callee

The function being called; the function that makes the call is the caller. The calling convention says what each side must do, such as which registers the callee must restore. Taught in [Chapter 10](chapters/10-the-stack-and-calling-convention.md).

### Calling convention

The rules for how a function receives its arguments, which registers it must preserve, and where it returns its result. On 64-bit Windows the first four integer or pointer arguments go in RCX, RDX, R8 and R9, and the result comes back in RAX. Taught in [Chapter 10](chapters/10-the-stack-and-calling-convention.md).

### Call stack

The chain of calls that led to the current instruction, read from the return addresses on the stack. x64dbg shows it in its Call Stack tab. Taught in [Chapter 10](chapters/10-the-stack-and-calling-convention.md).

### Call tree

A drawing of the calls a function makes for one input, one line per call, indented by depth, with each return value. Writing it on paper for a tiny input keeps you from getting lost in recursion. Taught in [Chapter 16](chapters/16-recursion.md).

### Capability

A behavior a tool recognizes in a program's code, such as "read file" or "check for a debugger". capa reports capabilities by matching rules (patterns of API calls, constants and instructions) against the code. Like an import, a capability is a clue to check in the code, not proof. Taught in [Chapter 2](chapters/02-approaching-an-unknown-program.md).

### cdecl

The default 32-bit C calling convention: all arguments on the stack, pushed right to left, and the caller removes them afterwards, so the callee ends with a plain `ret`. GCC names such functions `_name`. Taught in [Chapter 27](chapters/27-32-bit-code.md).

### Class

A named bundle of code and data, and the blueprint for objects. In Java, each public class lives in a file of the same name, and a Ghidra script is a class that extends `GhidraScript` ([Chapter 22](chapters/22-just-enough-java.md)). In C++, a class compiles to a struct for its data plus functions that receive `this`; a class with virtual functions also has a vtable pointer at offset 0 ([Chapter 24](chapters/24-cpp-reversing.md)).

### CodeBrowser

Ghidra's main analysis window, which opens when you double-click a program in a project. It holds the Listing, the Decompiler, the Symbol Tree and other panes. Taught in [Chapter 7](chapters/07-first-steps-in-ghidra.md).

### Collection

A Java object that holds a group of values and can grow, such as a `List` (keeps order) or a `Set` (keeps each value once). Collections hold objects, so use `Long` and `Integer` rather than `long` and `int`. Taught in [Chapter 22](chapters/22-just-enough-java.md).

### Commit to Archive

The Data Type Manager command that sends a program's change to a type back to the type archive it came from. Save the archive afterwards, or the change is lost; Update from Archive goes the other way. Taught in [Chapter 20](chapters/20-structs-in-x64dbg-and-type-archives.md).

### Compare chain

A run of compares and conditional jumps, one per case, that a compiler makes from an else-if ladder or a small `switch`. In a graph view it looks like a staircase. Taught in [Chapter 15](chapters/15-branches-loops-and-switches.md).

### Compiler

A program, such as the kit's `gcc`, that turns source code into machine code in an `.exe`. On the way it drops names and may rewrite the code. Taught in [Chapter 0](chapters/00-a-c-refresher.md).

### Conditional breakpoint

A breakpoint that stops only when a condition you give is true, such as `eax == 7`. It saves pressing F9 through every pass of a busy loop. Taught in [Chapter 15](chapters/15-branches-loops-and-switches.md).

### Conditional jump

An instruction such as `je`, `jne`, `jl` or `jb` that jumps only if the flags meet its condition, and otherwise falls through. `jl` and `jg` compare signed values; `jb` and `ja` compare unsigned ones. Taught in [Chapter 4](chapters/04-registers-flags-and-jumps.md).

### Confidence level

How sure you are of a conclusion. The Note Atlas uses three levels: hypothesis (a plausible idea, not yet backed), supported (evidence backs it but you haven't tested it), and verified (you tested it). Taught in [Chapter 2](chapters/02-approaching-an-unknown-program.md).

### Constructor

A C++ member function that sets up a new object. In machine code it receives the new memory as `this` (RCX), calls the base class's constructor first, then stores its class's vtable pointer at offset 0 and fills in the members. `new` compiles to `operator new` with the object's size, then the constructor. Taught in [Chapter 24](chapters/24-cpp-reversing.md).

### Control-flow graph

A drawing of a function's code as blocks of instructions joined by arrows for the jumps between them. Ghidra's Function Graph draws one; the Note Atlas lets you draw a simplified one by hand to explain a program's decisions. Taught in [Chapter 15](chapters/15-branches-loops-and-switches.md).

### Correlator

One of the matching methods Version Tracking runs, each looking for one kind of evidence. Exact Function Bytes Match pairs identical functions, and Data Reference Match pairs functions that use matched data. Taught in [Chapter 11](chapters/11-optimized-code.md).

### Crackme

A small program written on purpose to be reverse engineered, usually by finding a password or key. The course's practice programs are crackmes. Taught in [Chapter 1](chapters/01-setting-up-the-lab.md).

### C string

A row of `char` values that ends with a zero byte (`\0`). C stores no length, so code finds the end by looking for the zero: `"apple"` takes 6 bytes, 5 letters and the 0. Taught in [Chapter 0](chapters/00-a-c-refresher.md) and [Chapter 3](chapters/03-numbers-bytes-and-text.md).

## D

### Data directory

One of 16 RVA-and-size pairs at the end of a PE file's optional header, saying where the imports, resources, exception data, relocations, TLS and other tables are. An RVA of 0 means that table isn't there. Taught in [Chapter 25](chapters/25-the-pe-format-and-the-loader.md).

### Data inspector

A hex editor's panel that reads the bytes at the cursor in every common way at once: signed and unsigned integers of each size, little- and big-endian, floating point and text. ImHex has one. Taught in [Chapter 3](chapters/03-numbers-bytes-and-text.md).

### Data Type Manager

The Ghidra window (Window → Data Type Manager) that lists the types Ghidra knows, grouped in archives. Types you create go into the archive named after your program. Taught in [Chapter 19](chapters/19-structs-arrays-and-pointers.md).

### Decoded string

Text a program stores in a hidden form (XORed, for example) and decodes only when it runs, so a strings search misses it. FLOSS tries to recover decoded strings by emulating the functions that look like decoders. Taught in [Chapter 2](chapters/02-approaching-an-unknown-program.md) and [Chapter 3](chapters/03-numbers-bytes-and-text.md).

### Decompiler

A tool that tries to rebuild C-like source from machine code. Ghidra's decompiler guesses names and types, so its output is a starting point, not the original source. Taught in [Chapter 7](chapters/07-first-steps-in-ghidra.md).

### Defined Strings

Ghidra's table of every string it found (Window → Defined Strings), with a filter box. Double-clicking a row jumps to the string in the Listing; it is usually the fastest way into a program. Taught in [Chapter 7](chapters/07-first-steps-in-ghidra.md).

### Delay-load import

An import whose DLL is loaded on the first call to one of its functions, not at start. Data directory 13 lists them; the IAT slot first points to a stub that calls a helper, which loads the DLL and patches the slot. Taught in [Chapter 25](chapters/25-the-pe-format-and-the-loader.md).

### Dereference

To follow a pointer: go to the address it holds and read or write the value there. In C it is `*p`; in assembly it is a memory operand such as `[rcx]`. Taught in [Chapter 3](chapters/03-numbers-bytes-and-text.md).

### Destructor

A C++ member function that cleans up an object, written `~Name`. With a virtual destructor, GCC puts two in the vtable: D1 destroys the object and D0 also frees its memory, which is what `delete p` calls. Taught in [Chapter 24](chapters/24-cpp-reversing.md).

### Disassembly

Machine code shown as human-readable assembly instructions, such as `mov eax, 5`. Taught in [Chapter 5](chapters/05-reading-assembly.md).

### DLL

Dynamic-link library: a file of code that many programs share, such as `kernel32.dll`. It is loaded into a program's address space at runtime. Taught in [Chapter 6](chapters/06-a-program-in-memory.md). A DLL lists the functions it offers in its export table and runs `DllMain` when it loads ([Chapter 26](chapters/26-dlls-and-the-windows-api.md)).

### DllMain

The function a DLL's entry point calls when the DLL is loaded into a process (reason 1, `DLL_PROCESS_ATTACH`), when threads start and end, and when it is unloaded. It runs before any export is called, so it can set up data the exports rely on. Taught in [Chapter 26](chapters/26-dlls-and-the-windows-api.md).

### DOS header

The first 64 bytes of a PE file, starting with `MZ`. Only one field still matters: e_lfanew, at offset 0x3c, the file offset of the PE header. Taught in [Chapter 25](chapters/25-the-pe-format-and-the-loader.md).

### Dword

A double word: 4 bytes (32 bits), the size of an `int`. x86 names come from the 16-bit era, so a word is 2 bytes and a qword is 8. Taught in [Chapter 3](chapters/03-numbers-bytes-and-text.md).

### Dynamic analysis

Studying a program while it runs, in a debugger such as x64dbg or by running it with chosen inputs. It shows the values things have right now, but only on the path that runs. Taught in [Chapter 2](chapters/02-approaching-an-unknown-program.md).

## E

### Endianness

The order in which the bytes of a multi-byte value are stored. x86-64 is little-endian: the lowest byte comes first, so the 32-bit value 100 (`0x64`) is stored as `64 00 00 00`. Taught in [Chapter 3](chapters/03-numbers-bytes-and-text.md).

### Entropy

A measure of how random a block of bytes looks, from 0 to 8 bits per byte. Machine code is usually 5 to 6.5; compressed or encrypted data is close to 8. Taught in [Chapter 2](chapters/02-approaching-an-unknown-program.md).

### Enum

A C type that gives names to integer constants, such as `enum color { RED, GREEN, BLUE };` for 0, 1 and 2. The compiled code keeps only the numbers; in Ghidra you create an enum to show the names again. Taught in [Chapter 21](chapters/21-bit-flags-enums-and-equates.md).

### Equate

A name Ghidra shows in the Listing in place of one constant, set by pressing `E` on the operand. Use it for a lone magic number; use an enum for the values a field can hold. Taught in [Chapter 21](chapters/21-bit-flags-enums-and-equates.md).

### Evidence

Something you actually observed, such as an instruction in Ghidra, a register value in x64dbg or a program's output, kept apart from what you think it means. Good notes link each conclusion to the evidence that supports or contradicts it. Taught in [Chapter 2](chapters/02-approaching-an-unknown-program.md).

### Exception

A way to report an error that stops the current function and travels up to a handler. In Java, such as a `NullPointerException`; in a script, Ghidra catches it and prints its name and a stack trace ([Chapter 22](chapters/22-just-enough-java.md)). In C++, `throw` compiles to `__cxa_allocate_exception` and `__cxa_throw` with the thrown type's typeinfo, and a `catch` handler is found through the unwind tables, so it looks unreachable in Ghidra ([Chapter 24](chapters/24-cpp-reversing.md)).

### Export

A function (or variable) a DLL offers to other programs, listed in its export table with an ordinal and usually a name. The export directory's tables map names to indexes and indexes to RVAs. Taught in [Chapter 26](chapters/26-dlls-and-the-windows-api.md).

## F

### Fall through

What a conditional jump does when its condition is false: the CPU carries on with the next instruction instead of jumping. Taught in [Chapter 4](chapters/04-registers-flags-and-jumps.md).

### fastcall

A 32-bit calling convention that passes the first two 4-byte arguments in ECX and EDX and the rest on the stack; the callee removes the stack ones with `ret N`. GCC names it `@name@N`. Taught in [Chapter 27](chapters/27-32-bit-code.md).

### File offset

The position of a byte inside the `.exe` file on disk, counted from the start of the file. It is usually not the same number as the RVA, because sections are laid out differently on disk and in memory; you work it out from the section table. You need it to patch a file. Taught in [Chapter 6](chapters/06-a-program-in-memory.md).

### FlatProgramAPI

The Ghidra class that provides most of the helper methods a script uses, such as `getFunctionContaining` and `getBytes`. A script can call them directly, without a dot in front. Taught in [Chapter 22](chapters/22-just-enough-java.md).

### Floating point

The way computers store numbers with a fraction, such as 0.9, in C's `float` (4 bytes) and `double` (8 bytes). On x86-64 these values live in the XMM registers and use their own instructions. Taught in [Chapter 13](chapters/13-floating-point.md).

### Forwarder

An export whose entry in the address table points to a string such as `NTDLL.RtlAllocateHeap` instead of code: the function lives in another DLL, and the loader follows the forward. Taught in [Chapter 26](chapters/26-dlls-and-the-windows-api.md).

### Frame pointer

A register that stays fixed for the whole function and marks its stack frame, so locals and arguments have steady offsets. At `-O0` it is RBP, set by `push rbp` and `mov rbp, rsp`; at `-O2` it is often left out. Taught in [Chapter 10](chapters/10-the-stack-and-calling-convention.md).

### Function Call Trees

A Ghidra window (Window → Function Call Trees) that lists who calls the function under the cursor (Incoming Calls) and what it calls (Outgoing Calls). A recursive function shows up among its own outgoing calls. Taught in [Chapter 16](chapters/16-recursion.md).

### Function Graph

A Ghidra view (Window → Function Graph) that draws a function as boxes of instructions joined by arrows, one for each jump. Loops show up as arrows that point back up. Taught in [Chapter 7](chapters/07-first-steps-in-ghidra.md).

### Function ID

A Ghidra analyzer that hashes each function and looks it up in databases of known library functions, naming the ones it matches. A match is a hint to check, not proof. Taught in [Chapter 12](chapters/12-library-code-and-stripped-builds.md).

### Function signature

A function's prototype: its return type, and the number and types of its parameters, such as `int check(char *code, int n)`. When Ghidra guesses it wrong, set it with Edit Function Signature so the decompiler shows the right arguments. Taught in [Chapter 10](chapters/10-the-stack-and-calling-convention.md).

## G

### Ghidra script

A Java class that extends `GhidraScript` and runs inside the CodeBrowser on the open program. Ghidra compiles it each time you run it, and its `run()` method does the work. Taught in [Chapter 23](chapters/23-ghidra-scripting.md).

### Graph view

A display that draws a function as blocks of instructions joined by arrows for the jumps. Loops and switches are easy to see in it. In x64dbg press `G` in the disassembly to switch to it. Taught in [Chapter 15](chapters/15-branches-loops-and-switches.md).

## H

### Heap

Memory a program asks for while it runs, for example with `malloc`. It holds data that must outlive one function call. Taught in [Chapter 6](chapters/06-a-program-in-memory.md).

### Hex editor

A program that shows a file as bytes in hex, next to the same bytes as text, and lets you search, jump to an offset and change bytes. The kit's is ImHex (`ImHex.cmd`). Taught in [Chapter 3](chapters/03-numbers-bytes-and-text.md).

### Hexadecimal

Base 16, written with the digits 0 to 9 and A to F and usually a `0x` prefix: `0xB6` is 182. One hex digit is 4 bits, so one byte is always two hex digits. Taught in [Chapter 3](chapters/03-numbers-bytes-and-text.md).

### Hex dump

A view of raw bytes as rows of hex: an address or offset, then 16 bytes, then the same bytes as text. x64dbg's dump pane and `hexdump -C` both show one. Taught in [Chapter 3](chapters/03-numbers-bytes-and-text.md).

### Hypothesis

A guess about a program that is precise enough to test, written with its evidence. "It compares the whole input line with `hunter2-ghidra`" is one; "it checks a password" is too vague. Taught in [Chapter 2](chapters/02-approaching-an-unknown-program.md).

### Hypothesis log

A table of your guesses about a program, each with its evidence, the test you ran, what the test showed, and your revised conclusion. Keeping what you saw apart from what you think it means lets you spot a wrong lead early. Taught in [Chapter 9](chapters/09-capstone-solve-and-patch-ex3.md).

## I

### IAT

The Import Address Table: a table of pointers in `.idata` that the loader fills with the real addresses of imported functions. Code calls imports through it, as in `call qword ptr [IAT slot]`. Taught in [Chapter 6](chapters/06-a-program-in-memory.md).

### Image base

The address where a program's image starts in memory, where its PE header sits. MinGW's preferred base is `0x140000000`, which Ghidra shows; with ASLR, x64dbg shows another. Taught in [Chapter 6](chapters/06-a-program-in-memory.md).

### Import

A function a program uses from a DLL, such as `strcmp` from `msvcrt.dll`. Imports keep their names in a stripped program, so they hint at what it does. Taught in [Chapter 6](chapters/06-a-program-in-memory.md).

### Import descriptor

A 20-byte entry in a PE file's import table, one per imported DLL: the RVA of its lookup table (which functions, by name or ordinal), its name, and its part of the IAT, which the loader fills with the functions' addresses. Taught in [Chapter 25](chapters/25-the-pe-format-and-the-loader.md).

### Inheritance

Building a C++ class on another one. The derived class's object starts with the base class's members, so a pointer to it works wherever a base-class pointer is expected; it can override the base class's virtual functions. Taught in [Chapter 24](chapters/24-cpp-reversing.md).

### Inlining

An optimization that copies a small function's body into its caller, so the `call` and often the function itself disappear. Taught in [Chapter 11](chapters/11-optimized-code.md).

### Intel syntax

The assembly style Ghidra and x64dbg use, with the destination first: `mov eax, 5` puts 5 in EAX. AT&T syntax, `objdump`'s default, puts the source first. Taught in [Chapter 5](chapters/05-reading-assembly.md).

### Iterable

A Java object that hands out its elements one by one, so a for-each loop (`for (Type x : collection)`) can visit them. Lists, sets and many Ghidra results are `Iterable`. Taught in [Chapter 22](chapters/22-just-enough-java.md).

## J

### Jump table

An array of code addresses (or offsets) with one entry per case, that a compiler builds for a `switch` with many close cases. One indirect `jmp` uses the case value to pick an entry. Taught in [Chapter 15](chapters/15-branches-loops-and-switches.md).

## K

### Keygen

A small program you write that computes the right key or serial for any input, using the algorithm you recovered. A working keygen proves you understood every step. Taught in [Chapter 7](chapters/07-first-steps-in-ghidra.md).

## L

### Launcher

One of the kit's `.cmd` files, such as `Ghidra.cmd` or `Devkit.cmd`. It sets up a tool's environment from the kit's folder, starts it, and writes a log in `logs\`; `/check` runs its checks without starting anything. Taught in [Chapter 1](chapters/01-setting-up-the-lab.md).

### LEA

Load effective address: an instruction that computes an address and puts the address itself in a register, reading no memory. `lea rax, [rbp-0x40]` is `&buf`; compilers also use it for plain arithmetic. Taught in [Chapter 5](chapters/05-reading-assembly.md).

### Library code

Code in a program that comes from a library, such as the C runtime's `printf`, rather than from the program's author. In a stripped program most functions are library code, and you usually skip them. Taught in [Chapter 12](chapters/12-library-code-and-stripped-builds.md).

### Linked list

A chain of structs, called nodes, where each node holds a pointer to the next one and the last holds `NULL`. Walking it shows up as a loop that loads `next` into the same pointer it reads from, until that pointer is zero. Taught in [Chapter 19](chapters/19-structs-arrays-and-pointers.md).

### Listing

The CodeBrowser's center pane: the program's disassembly and data, one line per item with its address. XREF annotations appear here. Taught in [Chapter 7](chapters/07-first-steps-in-ghidra.md).

### LLP64

The data model Windows x64 uses: only `long long` and pointers are 64 bits, and `long` stays 4 bytes. Linux x86-64 makes `long` 8 bytes, so struct offsets copied from Linux code can be wrong on Windows. Taught in [Chapter 19](chapters/19-structs-arrays-and-pointers.md).

### Load-time linking

Using a DLL through the import table: the loader loads the DLL and fills the IAT before the program's entry point runs. The opposite of run-time linking. Taught in [Chapter 26](chapters/26-dlls-and-the-windows-api.md).

### Loader

The part of Windows that reads a PE file's header, maps it into memory, fills in the IAT and starts the program. It also applies the base relocations, runs each DLL's `DllMain` and calls the TLS callbacks before the entry point. Taught in [Chapter 6](chapters/06-a-program-in-memory.md) and [Chapter 25](chapters/25-the-pe-format-and-the-loader.md).

### Loop rotation

An optimization that moves a loop's test to the bottom, with one extra check before the loop. The result looks like a `do`-`while` inside an `if`, even if the source had a `for` or `while`. Taught in [Chapter 11](chapters/11-optimized-code.md).

### Loop unrolling

An optimization that repeats a loop's body several times so the loop jumps back less often, or not at all. A run of near-identical blocks with offsets `+0x1`, `+0x2`, `+0x3` is a sign of it. Taught in [Chapter 11](chapters/11-optimized-code.md).

## M

### Magic constant

A constant whose value tells you what the code does: a single bit is a flag, a run of ones is a mask, and printable bytes may be text. Famous values, such as the start values of a hash, often name an algorithm when you search for them. Taught in [Chapter 21](chapters/21-bit-flags-enums-and-equates.md).

### Magic number

A large constant that the compiler multiplies by, then shifts, to divide by a constant without a slow `div`. For example, `0x66666667` means division by 10. Taught in [Chapter 11](chapters/11-optimized-code.md).

### Mask

A constant used with AND to keep some bits and clear the rest. `0xff` keeps the low 8 bits; an inverted mask such as `0xfffffffb` clears one bit (here bit 2). Taught in [Chapter 21](chapters/21-bit-flags-enums-and-equates.md).

### Member function

A function that belongs to a C++ class. It receives a pointer to the object, `this`, as a hidden first argument: RCX on Windows x64, so its visible arguments start in RDX. Taught in [Chapter 24](chapters/24-cpp-reversing.md).

### Memory leak

A heap block that a program allocates and never frees. The memory stays in use until the program exits. Taught in [Chapter 6](chapters/06-a-program-in-memory.md).

### Memory operand

An operand in square brackets that means "the memory at this address", built as `[base + index*scale + displacement]`. `[rbp-0x40]` is often a local variable, and `[rdx+rax*4]` an `int` array element. Taught in [Chapter 5](chapters/05-reading-assembly.md).

### Method

Java's word for a function that belongs to a class. You call it on an object with a dot, such as `name.length()`; Ghidra calls a script's `run()` method when you run it. Taught in [Chapter 22](chapters/22-just-enough-java.md).

### Mnemonic

The name of an instruction in assembly, such as `mov`, `cmp` or `jne`. Taught in [Chapter 5](chapters/05-reading-assembly.md).

## N

### Name decoration

The extra characters 32-bit compilers add to a C function's symbol name to show its calling convention and argument bytes: `_name` (cdecl), `_name@8` (stdcall), `@name@8` (fastcall). Seen in symbols, imports and exports. Taught in [Chapter 27](chapters/27-32-bit-code.md).

### Name mangling

How a C++ compiler encodes a function's class, name and parameter types into one symbol name, such as `_ZNK9Barometer4readEi` for `Barometer::read(int) const` (GCC) or `?read@Barometer@@...` (Microsoft). `c++filt` and Ghidra's Demangler analyzers turn them back into readable names (demangling). Taught in [Chapter 24](chapters/24-cpp-reversing.md).

### NaN

"Not a number": a special floating-point value, the result of something like 0.0 / 0.0. A compare with NaN is unordered and sets the parity flag, which `jp` tests. Taught in [Chapter 13](chapters/13-floating-point.md).

### Non-volatile register

A register that must hold the same value after a call as before it, also called callee-saved. On 64-bit Windows these are RBX, RBP, RDI, RSI, RSP, R12 to R15 and XMM6 to XMM15. A function that uses one pushes it at the start and pops it before `ret`. Taught in [Chapter 10](chapters/10-the-stack-and-calling-convention.md).

### NOP

The "no operation" instruction, byte `90`, which does nothing. Overwriting a conditional jump with NOPs makes execution always fall through to the next instruction. Taught in [Chapter 9](chapters/09-capstone-solve-and-patch-ex3.md).

### Null

Java's value for "no object". Many Ghidra lookups return `null` when they find nothing, and calling a method on it throws a `NullPointerException`, so check first. Taught in [Chapter 22](chapters/22-just-enough-java.md).

## O

### Object

A value built from a class. In Java, such as a `String` or a Ghidra `Function`; a variable of a class type holds a reference to an object, like a C pointer without arithmetic ([Chapter 22](chapters/22-just-enough-java.md)). In C++, a block of memory laid out like a struct, which member functions receive as `this` ([Chapter 24](chapters/24-cpp-reversing.md)).

### Offset

A distance from a starting point. The course records addresses as offsets from the image base (Ghidra's address minus `0x140000000`), because those don't change between runs or tools. Taught in [Chapter 2](chapters/02-approaching-an-unknown-program.md).

### Opcode

The part of an instruction that says which operation to perform. In the bytes `75 0e`, `75` is the opcode of `jne`. Taught in [Chapter 5](chapters/05-reading-assembly.md).

### Operand

A value an instruction works on: a register, a constant or a memory location. In `add eax, ecx`, EAX and ECX are the operands. Taught in [Chapter 5](chapters/05-reading-assembly.md).

### Optimization

Changes a compiler makes so code runs faster or is smaller, while behaving the same. With `-O2` it can merge, move or delete whole functions; the lab builds with `-O0`, which keeps the code close to the source. Taught in [Chapter 0](chapters/00-a-c-refresher.md).

### Optimization level

The compiler option that sets how much it rewrites code to run faster or be smaller: `-O0` (none), `-O1`, `-O2`, `-O3` and `-Os` for GCC. The same source gives very different machine code at each level. Taught in [Chapter 11](chapters/11-optimized-code.md).

### Optional header

The part of a PE header after the file header, despite its name required for programs: the entry point, image base, alignments, size of the image, subsystem, DLL characteristics (ASLR, DEP) and the data directories. Magic 0x20b marks PE32+, 0x10b PE32. Taught in [Chapter 25](chapters/25-the-pe-format-and-the-loader.md).

### Ordinal

An export's number: the export directory's Base plus its index in the address table. A function can be exported by ordinal only, and then `GetProcAddress` receives the number, a small value where a name pointer would be. Taught in [Chapter 26](chapters/26-dlls-and-the-windows-api.md).

### Out parameter

A function argument that the function writes a result through, rather than reads from. The caller passes the address of one of its locals, which shows up as a `lea` from `[rbp-...]` into an argument register right before the call. Taught in [Chapter 20](chapters/20-structs-in-x64dbg-and-type-archives.md).

## P

### Packed field

A small field that shares one integer with other fields, at a fixed bit range. Code pulls it out with a shift and a mask: `shr eax, 8` then `and eax, 0xff` reads bits 8 to 15. Taught in [Chapter 21](chapters/21-bit-flags-enums-and-equates.md).

### Packed instruction

An instruction that treats an XMM register as several values and works on all of them at once (SIMD). Names end in `pd` or `ps`, such as `addpd`. Compilers use them to speed up loops over arrays. Taught in [Chapter 13](chapters/13-floating-point.md).

### Packing

Storing a program's real code compressed or encrypted, with a small unpacker that restores it at runtime. Signs are few imports, few readable strings, odd sections and high entropy. Taught in [Chapter 2](chapters/02-approaching-an-unknown-program.md).

### Padding

Unused bytes the compiler adds inside or at the end of a struct so each field stays aligned. In `struct { char c; int i; }`, three padding bytes follow `c` so that `i` starts at offset 4. Code never reads them. Taught in [Chapter 19](chapters/19-structs-arrays-and-pointers.md).

### Patch

A change to a program's bytes, saved to a copy of the file, so the change lasts beyond one run. Turning a `je` (`74`) into a `jmp` (`EB`) is a typical one-byte patch. Taught in [Chapter 9](chapters/09-capstone-solve-and-patch-ex3.md).

### PE header

The `PE\0\0` signature, the file header (Machine, NumberOfSections, time stamp, Characteristics) and the optional header that follow it, at the file offset e_lfanew gives. Also called the NT headers. Taught in [Chapter 25](chapters/25-the-pe-format-and-the-loader.md).

### PE32+

The 64-bit kind of Portable Executable, for x86-64 CPUs. `objdump -f` reports it as `pei-x86-64`, and it opens in x64dbg; the 32-bit kind, PE32, opens in x32dbg. Taught in [Chapter 2](chapters/02-approaching-an-unknown-program.md).

### PEB

The Process Environment Block: Windows' own record of a process, kept in the process's memory. On 64-bit Windows its address is at `gs:[0x60]`, and in x64dbg `peb()` gives it. It points to the process parameters, which hold the command line. Taught in [Chapter 18](chapters/18-wide-strings-and-command-line-arguments.md).

### Pointer

A value that holds a memory address. Following the pointer (dereferencing it) reads or writes the value at that address. On 64-bit Windows every pointer is 8 bytes. Taught in [Chapter 3](chapters/03-numbers-bytes-and-text.md) and [Chapter 19](chapters/19-structs-arrays-and-pointers.md).

### Pointer arithmetic

Adding to or subtracting from a pointer, which moves it by whole elements, not bytes. For an `int *p`, `p + 1` is 4 bytes further on; for a `char *` it is 1 byte. Taught in [Chapter 0](chapters/00-a-c-refresher.md).

### Pointer table

An array of 8-byte addresses, each pointing at a string or other data stored elsewhere. Code reads it with a scale of 8, such as `qword ptr [rdx+rax*8]`; in a dump its bytes look like gibberish until Ghidra shows them as pointers. Taught in [Chapter 17](chapters/17-global-data-and-strings.md).

### Pointer to pointer

A value that holds the address of a pointer, written `T **` in C. It shows up as two loads in a row, where the first result is the address of the second. It is either an array of pointers or a way for a function to change the caller's pointer. Taught in [Chapter 19](chapters/19-structs-arrays-and-pointers.md).

### Portable Executable

The file format of Windows programs and DLLs, PE for short. A PE file starts with the bytes `4D 5A` (`MZ`) and holds a header, then sections of code and data. Taught in [Chapter 2](chapters/02-approaching-an-unknown-program.md).

### Process Monitor

A Sysinternals tool (`ProcMon.cmd`) that records every file, registry, process and thread operation on the machine as it happens. Filter it to one process name to see what a program touches while it runs. Taught in [Chapter 2](chapters/02-approaching-an-unknown-program.md).

### Process parameters

A block of memory, pointed to by the PEB, that holds a process's command line, environment variables, current folder and program path. On 64-bit Windows the command line's text pointer is at offset `0x78` in it. Taught in [Chapter 18](chapters/18-wide-strings-and-command-line-arguments.md).

### Prologue

The instructions at the start of a function that set up its stack frame, at `-O0` usually `push rbp`, `mov rbp, rsp`, `sub rsp, N`. The epilogue at the end undoes them before `ret`. Taught in [Chapter 5](chapters/05-reading-assembly.md).

### Pseudocode

The C-like code Ghidra's decompiler shows for a function, with invented names such as `param_1` and `local_c`. You rename and retype it until it reads like source. Taught in [Chapter 7](chapters/07-first-steps-in-ghidra.md).

## R

### RBP

The frame pointer in `-O0` code. A function sets it at its start, then reaches its locals at fixed offsets such as `[rbp-0x40]`. Taught in [Chapter 4](chapters/04-registers-flags-and-jumps.md).

### Recursion

A function calling itself. In the Listing it is a `call` whose target is the start of the function it sits in, and each call gets its own stack frame. Taught in [Chapter 16](chapters/16-recursion.md).

### Recursive case

The part of a recursive function that calls itself on a smaller input and combines the results, such as `return n * fact(n - 1);`. Taught in [Chapter 16](chapters/16-recursion.md).

### Reference type

The kind of a Ghidra reference, shown next to each arrow in Show References to. A script asks it questions such as `isCall()`, `isJump()` and `isData()` to keep only the references it needs. Taught in [Chapter 23](chapters/23-ghidra-scripting.md).

### Register

A small, fast storage place inside the CPU, such as RAX or RCX. Instructions do their work in registers. Taught in [Chapter 4](chapters/04-registers-flags-and-jumps.md).

### Resource

Data a Windows program carries in its `.rsrc` section: icons, version information, a manifest, string tables, dialogs and raw data (RCDATA). Stored as a tree of type, ID and language, and read with `FindResource`, `LoadResource` and `LockResource`, or `LoadString`. Taught in [Chapter 25](chapters/25-the-pe-format-and-the-loader.md).

### Return address

The address of the instruction after a `call`. `call` pushes it onto the stack, and `ret` pops it into RIP, so the caller carries on where it left off. Taught in [Chapter 5](chapters/05-reading-assembly.md).

### RFLAGS

The register that holds the flags: single bits that describe the result of the last arithmetic or logic instruction. The four that matter most are ZF (zero), SF (sign), CF (carry) and OF (overflow). Taught in [Chapter 4](chapters/04-registers-flags-and-jumps.md).

### RIP

The instruction pointer: it holds the address of the next instruction to run. Jumps, `call` and `ret` change it, and x64dbg highlights the instruction at RIP. Taught in [Chapter 4](chapters/04-registers-flags-and-jumps.md).

### RIP-relative addressing

Reaching data at a fixed distance from the next instruction, as in `lea rdx, [rip+0x7acb]`. 64-bit code reaches strings and globals this way, so it works wherever Windows loads it. Ghidra shows the computed address. Taught in [Chapter 5](chapters/05-reading-assembly.md).

### RSP

The stack pointer: it holds the address of the top of the stack. `push`, `pop`, `call` and `ret` move it, and the stack grows toward lower addresses. Taught in [Chapter 4](chapters/04-registers-flags-and-jumps.md).

### RTTI

Run-time type information: the typeinfo objects a C++ program keeps for `dynamic_cast`, `typeid` and exceptions. Each holds the class's name as a string such as `9Barometer` and, for a derived class, a pointer to its base class's typeinfo. Stripping keeps it, so it names the classes of a stripped program. Taught in [Chapter 24](chapters/24-cpp-reversing.md).

### Run to user code

An x64dbg command (Alt+F9) that runs until execution returns to the program's own code. Use it after stopping inside a DLL function to land right after the call that got there. Taught in [Chapter 14](chapters/14-capstone-the-boarding-pass.md).

### Run-time linking

Loading a DLL and finding its functions while the program runs, with `LoadLibraryA` and `GetProcAddress` (or by walking the export table). The functions don't appear in the import table; the program calls them through pointers it stored. Taught in [Chapter 26](chapters/26-dlls-and-the-windows-api.md).

### RVA

Relative Virtual Address: an address measured from the image base, such as `0x14d4`. It stays the same however the program is loaded, so the course's notes record addresses as RVAs. VA = image base + RVA. Taught in [Chapter 2](chapters/02-approaching-an-unknown-program.md) and [Chapter 6](chapters/06-a-program-in-memory.md).

## S

### Scalar

Ghidra's name for a plain number inside an instruction's operand, such as the `0xe` in `MOV EDX,0xe`. In a script, `getScalar(n)` returns it, or `null` when operand `n` is a register or memory. Taught in [Chapter 23](chapters/23-ghidra-scripting.md).

### Scalar instruction

An instruction that works on one value in an XMM register, such as `addsd` (add one `double`) or `addss` (add one `float`). Taught in [Chapter 13](chapters/13-floating-point.md).

### Script Manager

The Ghidra window (Window → Script Manager) where you find, edit and run scripts. Script Directories adds a folder of your own scripts, and the console shows their output. Taught in [Chapter 23](chapters/23-ghidra-scripting.md).

### Section

A named block of a PE file with its own permissions, such as `.text` for code (R X), `.rdata` for read-only data and strings (R) and `.data` for initialized globals (R W). Taught in [Chapter 6](chapters/06-a-program-in-memory.md).

### Serial fishing

Letting the program compute the right answer and reading it from memory or a register, instead of working out the algorithm. For example, break right after the function that makes the serial and read RAX. Taught in [Chapter 8](chapters/08-first-steps-in-x64dbg.md).

### Shadow space

32 bytes of stack that a caller reserves on 64-bit Windows before each `call`, so the callee can store its four register arguments there. It is why `-O0` code subtracts more from RSP than its locals need. Taught in [Chapter 5](chapters/05-reading-assembly.md) and [Chapter 10](chapters/10-the-stack-and-calling-convention.md).

### Short-circuiting

C's rule that `&&` and `||` stop as soon as the answer is known. In machine code each part of the condition becomes its own compare and jump. Taught in [Chapter 15](chapters/15-branches-loops-and-switches.md).

### Sign extension

Widening a signed value by copying its top bit into the new bytes, so it keeps its value. The byte `0xFF` (-1) becomes the dword `0xFFFFFFFF`; zero extension would give `0x000000FF` (255). Taught in [Chapter 3](chapters/03-numbers-bytes-and-text.md).

### Signature

A pattern of bytes that identifies a compiler, a linker, a packer or a known piece of code. Detect It Easy names a file's compiler and packer by their signatures. A signature can miss (a custom packer has none) or be faked, so treat a match as a strong clue. Taught in [Chapter 1](chapters/01-setting-up-the-lab.md) and [Chapter 2](chapters/02-approaching-an-unknown-program.md).

### Sized read

An x64dbg expression with a size prefix, such as `byte:`, `word:` or `dword:`, that reads only that many bytes. A plain `[rax+4]` reads 8 bytes, so on a 2-byte field you need `word:[rax+4]`. Taught in [Chapter 20](chapters/20-structs-in-x64dbg-and-type-archives.md).

### Snapshot

A saved state of a virtual machine that you can roll back to in minutes. Take one before a risky step, such as "clean" before building the kit. Taught in [Chapter 1](chapters/01-setting-up-the-lab.md).

### Stack

Memory used for function calls: return addresses, saved registers and often local variables. It grows toward lower addresses, and RSP points at its top. Taught in [Chapter 10](chapters/10-the-stack-and-calling-convention.md).

### Stack alignment

The rule that RSP must be a multiple of 16 at every `call`. It explains odd frame sizes such as `sub rsp, 0x28`. Taught in [Chapter 10](chapters/10-the-stack-and-calling-convention.md).

### Stack argument

An argument passed on the stack instead of in a register. On 64-bit Windows arguments five and up go there: at the `call`, argument 5 is at `[rsp+0x20]` and argument 6 at `[rsp+0x28]`. Taught in [Chapter 10](chapters/10-the-stack-and-calling-convention.md).

### Stack frame

The part of the stack that one function owns while it runs: its saved registers, local variables and space for the calls it makes. At `-O0` locals sit at fixed offsets from RBP, such as `[rbp-0x4]`. Taught in [Chapter 10](chapters/10-the-stack-and-calling-convention.md).

### Stack string

A string the program builds on the stack at runtime with a series of stores, instead of keeping it as one string in the file. A strings search misses it. For example, `mov dword ptr [rsp+0x28], 0x34333231` writes "1234". Taught in [Chapter 14](chapters/14-capstone-the-boarding-pass.md).

### Startup code

Code the compiler links in that runs before and after `main`. In MinGW, the entry point `mainCRTStartup` sets up the runtime, calls `main`, and passes its result to `exit`. Taught in [Chapter 12](chapters/12-library-code-and-stripped-builds.md).

### State machine

Code whose behaviour depends on a stored state, often a global, that moves from one value to another as events arrive. Draw each value as a box and each write as an arrow, such as IDLE → RUNNING → DONE. Taught in [Chapter 17](chapters/17-global-data-and-strings.md).

### Static analysis

Studying a program without running it, for example in Ghidra or with `objdump` and `strings`. It shows every path through the code. Taught in [Chapter 2](chapters/02-approaching-an-unknown-program.md).

### stdcall

The 32-bit calling convention of the Windows API: all arguments on the stack, right to left, and the callee removes them with `ret N`, where N is the bytes of arguments. GCC names it `_name@N`. Taught in [Chapter 27](chapters/27-32-bit-code.md).

### Step into

A debugger command that runs one instruction and, on a `call`, stops at the first instruction of the called function. In x64dbg it is F7. Taught in [Chapter 8](chapters/08-first-steps-in-x64dbg.md).

### Step over

A debugger command that runs one instruction, and runs a whole `call` as one step without showing what happens inside it. In x64dbg it is F8. Taught in [Chapter 8](chapters/08-first-steps-in-x64dbg.md).

### Stride

The distance in bytes from one array element to the next. For an array of structs it equals the struct's size, padding included, so the multiplier on the index in the code tells you the size. Taught in [Chapter 19](chapters/19-structs-arrays-and-pointers.md).

### String loop

A loop that walks a string one character at a time until it reaches the zero terminator. In assembly it reads with `movzx eax, byte ptr [...]` and stops on `test al, al`; a wide-string loop reads `word ptr` instead. Taught in [Chapter 17](chapters/17-global-data-and-strings.md).

### Stripped program

A program built without its own symbol names, for example with `gcc -s`. Its functions show up in Ghidra as `FUN_140001450`, but its imports keep their names because Windows needs them. Taught in [Chapter 0](chapters/00-a-c-refresher.md) and [Chapter 7](chapters/07-first-steps-in-ghidra.md).

### Struct

A C type that groups named fields into one block of memory, each at a fixed offset from the start. In decompiled code, "the `int` at `param_1 + 8`" is often a struct field. Taught in [Chapter 0](chapters/00-a-c-refresher.md).

### Structure Editor

The Ghidra editor where you build a struct one row per field: offset, length, data type, name and comment. Open it from the Data Type Manager with right-click → New → Structure. Taught in [Chapter 19](chapters/19-structs-arrays-and-pointers.md).

### Sub-register

A smaller piece of a 64-bit register, such as EAX (low 32 bits of RAX), AX (16) or AL (8). Writing a 32-bit piece clears the top half of the full register; writing an 8- or 16-bit piece leaves the rest alone. Taught in [Chapter 4](chapters/04-registers-flags-and-jumps.md).

### Symbol table

A list inside an executable of the names and addresses of its functions and globals. With it, Ghidra shows `main` instead of `FUN_140001450`. Taught in [Chapter 12](chapters/12-library-code-and-stripped-builds.md).

### System breakpoint

The first stop x64dbg makes when it opens a program, inside Windows' own loader code, before the program's code runs. Press F9 once to go on to the program's entry point. Taught in [Chapter 8](chapters/08-first-steps-in-x64dbg.md).

## T

### Tagged union

A struct holding a tag field and a union, where the tag says how to read the union. In code, one offset is read three ways, as an `int`, a `double` or a pointer, depending on a value at another offset. Taught in [Chapter 19](chapters/19-structs-arrays-and-pointers.md).

### Tail call

A call that is a function's last action, compiled as `jmp` instead of `call` and `ret`. Because `jmp` pushes no return address, the function that made it is missing from the call stack. Taught in [Chapter 11](chapters/11-optimized-code.md).

### Template

C++ code written once for many types, such as `std::vector<T>`. The compiler generates a separate copy of each function for each type it is used with, so a stripped program has many small, similar functions. Taught in [Chapter 24](chapters/24-cpp-reversing.md).

### This pointer

The hidden first argument of a C++ member function: a pointer to the object it works on. On Windows x64 it arrives in RCX, and member accesses are `this` plus an offset. Taught in [Chapter 24](chapters/24-cpp-reversing.md).

### thiscall

The 32-bit calling convention for C++ member functions: `this` in ECX, the other arguments on the stack, removed by the callee. Taught in [Chapter 27](chapters/27-32-bit-code.md).

### Thunk

A small stub function whose only job is to jump somewhere else, such as a 6-byte `jmp` through the IAT to `strcmp` in a DLL. Ghidra marks these as thunks and names them after their target. Taught in [Chapter 23](chapters/23-ghidra-scripting.md).

### TLS callback

A function listed in a PE file's TLS directory, which the loader calls before the entry point (and for each new thread), with the reason in EDX. Nothing in the code calls it, so it can change data before `main` runs; x64dbg can stop on it. Taught in [Chapter 25](chapters/25-the-pe-format-and-the-loader.md).

### Triage

The quick first look at an unknown program: what kind of file it is, its sections, imports and strings, and whether it is packed. It takes minutes and points you at the code that matters. Taught in [Chapter 2](chapters/02-approaching-an-unknown-program.md).

### Truncation

Dropping the fractional part of a number, rounding toward zero, as a C cast to `int` does: 3.9 becomes 3 and -3.9 becomes -3. The instruction `cvttsd2si` does it. Taught in [Chapter 13](chapters/13-floating-point.md).

### Two's complement

The way CPUs store signed integers: to negate a value, flip every bit and add 1. So -1 as an `int` is `0xFFFFFFFF`, and a large hex value starting with `F` is often a small negative number. Taught in [Chapter 3](chapters/03-numbers-bytes-and-text.md).

### Type archive

A `.gdt` file that holds Ghidra types outside any program, so several programs can share them. Applying one of its types copies it into the program, and the copy remembers which archive it came from. Taught in [Chapter 20](chapters/20-structs-in-x64dbg-and-type-archives.md).

## U

### UTF-16

The text encoding Windows uses inside, where each common character is a 16-bit number. A string stored this way is a wide string: ASCII text in it shows `00` in every other byte, as in `44 00 6F 00` for "Do". Taught in [Chapter 18](chapters/18-wide-strings-and-command-line-arguments.md).

## V

### VA

Virtual Address: an address in the running process, such as `0x1400014d4` in Ghidra or a `00007FF6...` address in x64dbg. It is the image base plus the RVA, so it changes when ASLR moves the image. Taught in [Chapter 6](chapters/06-a-program-in-memory.md).

### Variadic function

A function that takes a variable number of arguments, written with `...` in its prototype, such as `printf`. On 64-bit Windows a `double` passed to one goes in both an XMM register and the matching integer register. Taught in [Chapter 13](chapters/13-floating-point.md).

### Version Tracking

A Ghidra tool that pairs up the functions and data of two builds of a program, so names and comments can be carried from one to the other. Taught in [Chapter 11](chapters/11-optimized-code.md).

### Virtual function

A C++ member function a derived class can override, called through the object's vtable so that the call reaches the object's own version: load the vtable pointer, load the function from a slot, call it with the object in RCX. Taught in [Chapter 24](chapters/24-cpp-reversing.md).

### Virtual machine

A complete computer simulated in software, such as a Windows VM in VirtualBox or Hyper-V. You run unfamiliar programs there, not on your own machine. Taught in [Chapter 1](chapters/01-setting-up-the-lab.md).

### Volatile register

A register any function call may change, so the caller can't rely on it afterwards: RAX, RCX, RDX and R8 to R11 on Windows x64. Nonvolatile registers, such as RBX, must be saved and restored by a function that uses them. Taught in [Chapter 4](chapters/04-registers-flags-and-jumps.md).

### Vtable

A table of function pointers, one per virtual function of a C++ class, in declaration order (destructors first). With GCC, the 16 bytes before the first slot hold the offset-to-top and a pointer to the class's typeinfo. Every object of the class points to it. Taught in [Chapter 24](chapters/24-cpp-reversing.md).

### Vtable pointer

The hidden pointer at offset 0 of a C++ object whose class has virtual functions (also vptr). It points to the first function slot of the class's vtable, and the constructor stores it. Taught in [Chapter 24](chapters/24-cpp-reversing.md).

## W

### Watch view

An x64dbg tab (Watch 1, next to the dump tabs) that shows the values of expressions you add, such as `word:[rax+4]`. It updates every time the program pauses, so you see fields change as you step. Taught in [Chapter 20](chapters/20-structs-in-x64dbg-and-type-archives.md).

### Wide string

A string of 2-byte characters (`wchar_t`), used by Windows API functions whose names end in `W`. English text looks like `44 00 6F 00` (`D.o.`) in a dump and ends with `00 00`. Taught in [Chapter 3](chapters/03-numbers-bytes-and-text.md) and [Chapter 18](chapters/18-wide-strings-and-command-line-arguments.md).

### wmain

The wide version of `main`, used by programs built with `-municode`. Each `argv[i]` points at a UTF-16 string, and the program imports `__wgetmainargs` instead of `__getmainargs`. Taught in [Chapter 18](chapters/18-wide-strings-and-command-line-arguments.md).

### WoW64

Windows 32-bit on Windows 64-bit: the layer that runs 32-bit programs on 64-bit Windows, with 32-bit system DLLs from `C:\Windows\SysWOW64`. Debug such programs with x32dbg. Taught in [Chapter 27](chapters/27-32-bit-code.md).

## X

### x86

The 32-bit Intel instruction set and its registers EAX to EDI, ESP, EBP and EIP; x86-64 extends it to 64 bits. 32-bit Windows programs are PE32 files for x86 (Machine 0x14c). Taught in [Chapter 27](chapters/27-32-bit-code.md).

### XMM register

One of 16 registers, XMM0 to XMM15, each 128 bits wide, used for `float` and `double` values. A `double` uses the low 64 bits. XMM0 to XMM3 carry floating-point arguments, and XMM0 the result. Taught in [Chapter 13](chapters/13-floating-point.md).

### XOR

Exclusive or (`^` in C): each result bit is 1 when the two input bits differ. XOR with the same key twice gives back the original, so programs use it to hide text, and `xor eax, eax` sets a register to 0. Taught in [Chapter 3](chapters/03-numbers-bytes-and-text.md).

### XREF

A cross-reference: a note in Ghidra's Listing that shows where an address is used, such as which code reads a string. Following XREFs is how you get from a string to the code that matters. Taught in [Chapter 7](chapters/07-first-steps-in-ghidra.md).

## Z

### Zero flag

ZF, the flag set to 1 when an instruction's result is zero. After `cmp a, b` it is 1 when a equals b, and after `test eax, eax` when EAX is 0; `je` and `jne` read it. Taught in [Chapter 4](chapters/04-registers-flags-and-jumps.md).
