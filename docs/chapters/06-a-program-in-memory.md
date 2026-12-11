# Chapter 6: A program in memory

This chapter shows how Windows lays out a 64-bit program once it is loaded. It covers sections, imports, the heap, the stack and DLLs, and why the same code has a different address in Ghidra and in x64dbg. You will find where each kind of C variable ends up, map file offsets to addresses, and follow a call into the import table.

You need this every time you switch tools. In [Chapter 8](08-first-steps-in-x64dbg.md) you line up addresses between Ghidra and x64dbg, and in [Chapter 17](17-global-data-and-strings.md) you look for globals in their sections. The command line and environment, which also live in this memory, come in [Chapter 18](18-wide-strings-and-command-line-arguments.md).

**Time:** about 1.75 hours (30 minutes reading, 80 minutes hands-on), plus about 1.25 hours of labs. **Before this chapter:** [Chapter 5](05-reading-assembly.md). **Programs:** `bin/ch02/sample.exe` from Chapter 2, small programs you write in `~/scratch`, and the two lab programs in `lab/ch06`, built with `make ch06`.

## Why am I learning this?

The same function has one address in Ghidra and another in x64dbg. Without this chapter, that mismatch stops you from moving between the tools. With it, you can convert any address in seconds, using its offset from the image base.

The memory map also tells you where to look. Globals sit in sections, strings in read-only data, locals on the stack and `malloc` blocks on the heap. Calls into Windows go through the import table, so even a stripped program shows you the system functions it uses.

**New terms:** [image base](../glossary.md#image-base), [section](../glossary.md#section), [import](../glossary.md#import), [IAT](../glossary.md#iat), [loader](../glossary.md#loader), [address space](../glossary.md#address-space), [DLL](../glossary.md#dll), [heap](../glossary.md#heap), [memory leak](../glossary.md#memory-leak), [ASLR](../glossary.md#aslr)

## Warm-up

Two questions on earlier chapters that this one builds on. Answer them from memory before you look anything up: the effort of recalling is what makes it stick, and a miss shows you what to look back at first. [How to study with this course](../how-to-study.md) explains why.

<details><summary>Quiz: In Intel syntax, what does `mov ecx, eax` do?</summary>

- [x] Copies EAX into ECX
- [ ] Copies ECX into EAX
- [ ] Swaps them

Intel syntax puts the destination first: read the comma as "gets". ECX gets EAX. Look back: [Chapter 5](05-reading-assembly.md).

</details>

<details><summary>Quiz: A dump shows the 8 bytes `00 00 00 40 01 00 00 00`, a little-endian pointer. What is its value, in hex?</summary>

Answer: 0x140000000

Reverse the bytes: `00 00 00 01 40 00 00 00`, which is 0x140000000. You will meet this number in this chapter: it is MinGW's image base. Look back: [Chapter 3](03-numbers-bytes-and-text.md).

</details>

## From file to memory

A Windows program is stored in the **PE** (Portable Executable) format. The `.exe` file holds code, data and a header that tells Windows how to load them. The **loader** is the part of Windows that reads that header, maps the file into memory and starts it.

Each running program is a **process**, and each process gets its own **address space**. That is a private range of addresses, so two programs can both use address `0x140001000` without clashing. Everything in this chapter lives inside that one address space.

Addresses are 64 bits wide but written in hex, so they look like `0x140001500` or `00007FF6A1B21500`. If hex is new to you, go back to [Chapter 3](03-numbers-bytes-and-text.md).

## The map at a glance

This is a typical layout for one of the course programs while it runs. The exact addresses change from run to run; the order and the kinds of region stay the same.

```
high addresses
  00007FFx xxxxxxxx   DLLs: ntdll.dll, kernel32.dll, msvcrt.dll ...
  00007FF6 xxxx0000   the program itself (the "image"), in sections:
                        Headers   the PE header
                        .text     code
                        .data     initialized globals
                        .rdata    read-only data and string literals
                        .bss      zeroed globals
                        .idata    imports and the IAT
  000001xx xxxxxxxx   heap: memory from malloc and calloc
  000000xx xxxxxxxx   stack of the main thread (grows down)
low addresses
```

The regions are not touching. There are large gaps between them, and reading a gap crashes the program with an access violation.

## The image and its base

The **image** is the program file as mapped into memory. The **image base** is the address of its first byte, where the PE header sits. MinGW's linker writes a preferred base of `0x140000000` into every 64-bit program it builds.

Ghidra reads the file without running it, so it uses that preferred base. That is why every address you see in Ghidra starts with `0x14000`. For example, `main` in [Chapter 9](09-capstone-solve-and-patch-ex3.md)'s `ex3` starts near `0x1400014f3`.

Everything inside the image keeps the same distance from the base. That distance is the **offset**: offset = address − image base. The `main` above is at offset `0x14f3` in Ghidra, in x64dbg and on any run.

## Sections

The image is split into **sections**: named blocks that each hold one kind of content. Each section has its own permissions: readable (R), writable (W) and executable (X). A typical MinGW build has these, in this order:

| Section | Holds | Permissions | Example from `ex3` |
| --- | --- | --- | --- |
| `.text` | Machine code: your functions and MinGW's runtime | R X | `main`, `decode`, `printf` |
| `.data` | Global and static variables that start with a value | R W | `static int tries = 3;` in [Chapter 17](17-global-data-and-strings.md)'s `ex4` |
| `.rdata` | Read-only data: `const` globals, string literals, jump tables | R | `"License key: "`, the `secret` array |
| `.pdata`, `.xdata` | Tables that describe each function's stack frame for exception handling | R | (not used by your code directly) |
| `.bss` | Global and static variables with no starting value; Windows fills them with zeros | R W | `static char phrase[64];` in [Chapter 17](17-global-data-and-strings.md)'s `ex4` |
| `.idata` | The import tables, including the IAT | R W | the pointer to `IsDebuggerPresent` |
| `.CRT`, `.tls` | Small MinGW startup tables (`.CRT` appears only with some compiler versions) | R W | (runtime only) |
| `.reloc` | The places to fix up if the image is loaded somewhere else | R | (used by the loader) |

`.bss` takes no space in the file. The header only records its size, and the loader hands out zeroed memory for it. Ghidra marks it as uninitialized for the same reason.

<details><summary>Quiz: Which section usually holds a MinGW program's string literals?</summary>

- [ ] `.text`
- [ ] `.data`
- [x] `.rdata`
- [ ] `.bss`

String literals are read-only data, in `.rdata`. `.text` is code, `.data` changeable globals with a start value, `.bss` globals that start at zero.

</details>

## Where each kind of variable lives

Here is one small program with every kind of variable:

```c
#include <stdio.h>
#include <stdlib.h>

int counter = 7;                   // global, with a starting value
int total;                         // global, no starting value
static const int limits[] = {1, 2, 3};

int main(void) {
    static int calls = 0;          // static local
    char name[16];                 // local
    const char *msg = "hello";     // msg is local; "hello" is a string literal
    int *nums = malloc(4 * sizeof(int));  // nums is local; the 16 bytes are on the heap

    calls++;
    snprintf(name, sizeof name, "%s %d", msg, counter + total + limits[0]);
    free(nums);
    return 0;
}
```

| Variable | Kind | Where it lives | How it shows up in Ghidra |
| --- | --- | --- | --- |
| `counter` | Global, initialized | `.data` | `DAT_140008010`, holds 7 |
| `total` | Global, uninitialized | `.bss` | `DAT_14000c030`, no value in the file |
| `limits` | `const` global | `.rdata` | `DAT_...` in `.rdata` |
| `calls` | Static local, starts at 0 | `.bss` (a static that starts at 0 counts as uninitialized) | `DAT_...`, like any global |
| `name` | Local array | Stack, in `main`'s frame | `local_28`, or `[RBP + -0x20]` |
| `msg` | Local pointer | Stack (or a register at `-O2`) | `local_10` |
| `"hello"` | String literal | `.rdata` | `s_hello_14000a000` in Defined Strings |
| `*nums` | Heap block | Heap | Nothing; only the pointer `nums` exists in the code |

The addresses and offsets in the table are made up; yours will differ. A **static local** works like a global: it lives in `.data` or `.bss` and keeps its value between calls. Only the C compiler limits which code may use its name, and a stripped program has no names anyway.

<details><summary>Quiz: A global `static int count;` with no start value: where does it live?</summary>

- [ ] `.data`
- [x] `.bss`
- [ ] `.rdata`
- [ ] On the stack

Globals that start at zero go in `.bss`, which takes no bytes in the file: the loader just gives it zeroed memory. A global with a non-zero start value goes in `.data`.

</details>

## Exercise 6.1: Find each variable's section (15 min)

You will build the program above without `-s`, so it keeps its symbol names, and ask `nm` where each name went. This copy also prints each address when it runs, which Exercise 6.4 uses.

1. Create and build it:

   ```bash
   mkdir -p ~/scratch && cd ~/scratch
   cat > where.c <<'EOF'
   #include <stdio.h>
   #include <stdlib.h>
   #include <stdint.h>

   int counter = 7;
   int total;
   static const int limits[] = {1, 2, 3};

   static void show(const char *what, const void *p) {
       printf("%-8s %016llx\n", what, (unsigned long long)(uintptr_t)p);
   }

   int main(void) {
       static int calls = 0;
       char name[32];
       const char *msg = "hello";
       int *nums = malloc(4 * sizeof(int));

       calls++;
       snprintf(name, sizeof name, "%s %d", msg, counter + total + limits[0]);
       show("main", (const void *)main);
       show("counter", &counter);
       show("total", &total);
       show("limits", limits);
       show("calls", &calls);
       show("hello", msg);
       show("name", name);
       show("nums", nums);
       free(nums);
       return 0;
   }
   EOF
   gcc -O0 -Wall where.c -o where.exe
   ```

2. List the symbols for the program's own names, and the sections with their address ranges:

   ```bash
   nm where.exe | grep -E " (main|counter|total|limits|calls)"
   objdump -h where.exe
   ```

3. `nm` prints an address, a letter and a name. The letter says the section: `T` is `.text`, `D` is `.data`, `B` is `.bss` and `R` is read-only data. Lower case means the name is local to its file, as `static` makes it. Check each address against the section ranges from `objdump -h`.
4. Two variables from the table have no line in `nm`'s output. Which, and why not?

**What you should see.** From a MinGW GCC 13 build:

```
000000014000c034 b calls.0
0000000140008000 D counter
0000000140009000 r limits
0000000140001552 T main
0000000140001410 T mainCRTStartup
000000014000c010 b mainret
000000014000c030 B total
```

`mainCRTStartup` and `mainret` belong to MinGW's startup code; the `grep` catches them because their names start with `main`. GCC gives the static local a new name, `calls.0`, so it can't clash with another function's `calls`.

**If it doesn't match.** The suffix after `calls.` varies between GCC versions. `objdump -h` may also list `.debug_` sections after `.reloc`, if your runtime libraries carry debug information; ignore them.

**Why it matters.** A stripped program has no names, but the sections remain. A `DAT_` address in `.bss` is a global that starts at zero; one in `.rdata` is a constant.

## Exercise 6.2: File offsets and addresses (20 min)

A section's bytes sit at one place in the `.exe` file and at another address in memory. `objdump -h` gives both: VMA is the address, and "File off" is where its bytes start in the file. You will convert between them.

1. `strings -t x` prints each string's offset in the file, in hex:

   ```bash
   strings -t x bin/ch02/sample.exe | grep -e channel -e stable
   ```

2. Find `.rdata`'s VMA and file offset:

   ```bash
   objdump -h bin/ch02/sample.exe | grep -A1 rdata
   ```

3. Work out the address of `channel` in memory: address = section VMA + (file offset − section file offset). Compare it with the address you found in [Exercise 3.4](03-numbers-bytes-and-text.md#exercise-34-strings-in-samples-read-only-data-15-min).
4. Look at the bytes at that file offset with `hexdump`. Use your offset in place of `0x7438`:

   ```bash
   hexdump -C -s 0x7438 -n 16 bin/ch02/sample.exe
   ```

5. Do the sum the other way for code: the `jne` you planned to patch in [Exercise 5.6](05-reading-assembly.md#exercise-56-plan-a-patch-10-min). Find `.text`'s VMA and file offset, work out the jump's file offset, and check its two bytes with `hexdump -C -s ... -n 2`.
6. Check the section table in PE-bear. Open `sample.exe` in `PE-bear.cmd` and choose **Section Hdrs**. Each row has a **Raw Addr.** (the file offset), a **Virtual Addr.** (the RVA, the address minus the image base) and the sizes of each. Find `.rdata`'s row and check that it matches `objdump -h`, remembering that PE-bear's virtual address leaves out the `0x140000000`. Then open the file in `ImHex.cmd`, press Ctrl+G, and go to the file offset of `channel` from Step 3: the text starts there.

**What you should see.** From a MinGW GCC 13 build (the kit's build has other numbers, such as `.rdata` at `0x14000a000` and file offset `0x8400`):

```
   7438 channel
   744d stable
   ...
  2 .rdata        00000e20  0000000140009000  0000000140009000  00007400  2**4
```

`0x140009000 + (0x7438 − 0x7400) = 0x140009038`, the address of `channel`. In Step 5, the GCC 13 build's `jne` at `0x1400015bb` is at file offset `0x9bb`, and `hexdump` shows `75 16` there.

**If it doesn't match.** `strings` also lists `Config OK: channel is stable.`; take the line that is just `channel`. If `hexdump` shows other bytes, check that you used the section's file offset, not its VMA.

In Step 6, PE-bear shows `.rdata` at raw address `0x7400` and virtual address `0x9000` in the GCC 13 build (`0x8400` and `0xA000` in the kit's), and its raw size is the file size `objdump` calls Size, rounded up. `.bss` has a raw size of 0.

**Why it matters.** Patching a file means writing bytes at a file offset, while every tool shows addresses. `.bss` has file offset 0 because it has no bytes in the file. PE-bear shows the whole section table at once, and ImHex takes you to any file offset, which is where a patch goes.

## Imports and the IAT

Your program calls functions that live in DLLs, such as `IsDebuggerPresent` in `kernel32.dll`. A **DLL** (dynamic-link library) is a file of code that many programs share. The program can't know where the DLL will be loaded, so it can't hold that function's address when it is built.

Instead, `.idata` lists each DLL and the functions the program needs from it. The loader finds each function and writes its address into a table of pointers, the **IAT** (Import Address Table). The code then calls through that table:

```
MOV RAX, qword ptr [0x14000e238]   ; read the IAT slot for IsDebuggerPresent
CALL RAX                           ; call whatever address the loader put there
```

Some calls go through a small **stub** in `.text` instead, a single `jmp qword ptr [IAT slot]`. Both forms end up at the same place. [Chapter 10](10-the-stack-and-calling-convention.md) shows both in `ex3`'s `main`.

## Exercise 6.3: Follow a call into the IAT (15 min)

In Exercise 5.5, `sample`'s `main` called `puts` through an address in `.text`. You will follow it to the IAT and see what the slot holds before the loader runs.

1. Take the address of a `call` to `puts` from your annotated listing, such as `0x140007b90`, and print the instruction there:

   ```bash
   grep -A1 " 140007b90:" ~/scratch/sample.dis
   ```

2. The stub is a `jmp` through memory. Its `objdump` comment gives the IAT slot's address. Check with `objdump -h` that the slot is inside `.idata`.
3. Dump the 8 bytes of the slot, using your slot address and that address plus 8:

   ```bash
   objdump -s --start-address=0x14000d348 --stop-address=0x14000d350 bin/ch02/sample.exe
   ```

4. Read the slot as a little-endian qword. It is a small number, an offset from the image base. Add `0x140000000` and dump 16 bytes there the same way.

**What you should see.** From a MinGW GCC 13 build:

```
   140007b90:	ff 25 b2 57 00 00    	jmp    QWORD PTR [rip+0x57b2]        # 0x14000d348
...
 14000d348 10d60000 00000000                    ........
...
 14000d610 13047075 74730000 25047369 676e616c  ..puts..%.signal
```

The slot holds `0xd610`. At `0x14000d610` are two bytes of "hint" (`0x0413`, a guess at the function's position in the DLL's table) and then the name `puts`. In the file, each IAT slot points at its function's name. The loader looks the name up in `msvcrt.dll` and overwrites the slot with the real address.

**If it doesn't match.** If `main` calls `call QWORD PTR [rip+...]` directly instead of a stub, the comment on that `call` is already the IAT slot; go on from Step 2.

**Why it matters.** In x64dbg, the same slot holds an address inside `msvcrt.dll`. That is how a debugger, and you, can name calls in a stripped program.

## The heap

The **heap** is memory the program asks for while it runs. `malloc(n)` returns a pointer to `n` bytes; `calloc` does the same and fills them with zeros; `free` gives them back. The C runtime gets this memory from Windows in large blocks and hands it out in small pieces.

Heap memory has no name in the program, only an address held in a pointer. The pointer itself is a normal variable on the stack or in `.data`. In x64dbg you find heap data by following that pointer in the dump.

## The stack

The **stack** holds local variables, saved registers and return addresses. Each **thread** (one path of execution through the program) has its own stack. The course programs have one thread, so one stack.

The stack **grows down**: each new item goes at a lower address than the last. The register RSP always points at the current top, which is its lowest address in use. The linker sets the stack's maximum size; MinGW's default is 2 MB. [Chapter 10](10-the-stack-and-calling-convention.md) covers it in detail.

## The stack and the heap side by side

Here is one function that uses both:

```c
void fill(void) {
    int count = 3;                           /* a local: on the stack */
    int *nums = malloc(4 * sizeof(int));     /* nums is a local; its 16 bytes are on the heap */
    nums[0] = count;
    free(nums);
}
```

While `fill` runs, right after `nums[0] = count;`, memory could look like this. The addresses are illustrative; yours change on every run.

```
stack: fill's frame, near RSP
                  +-------------------------+
000000000014FE2C  | 03 00 00 00             |  count = 3
                  +-------------------------+
000000000014FE20  | 40 1A E2 C3 D4 01 00 00 |  nums = 0x000001D4C3E21A40
                  +------------|------------+
                               |  nums holds the block's address
                               v
heap: a block from malloc, with no name
                  +-------------+-------------+-------------+-------------+
000001D4C3E21A40  | 03 00 00 00 | ?? ?? ?? ?? | ?? ?? ?? ?? | ?? ?? ?? ?? |
                  +-------------+-------------+-------------+-------------+
                      nums[0]       nums[1]       nums[2]       nums[3]
```

- `count` and `nums` are both locals, so both live in `fill`'s stack frame, at fixed offsets from RBP or RSP.
- `nums` is a pointer: its 8 bytes, read little-endian, are the address of the heap block. The block itself has no name; the only way to reach it is through `nums`.
- `malloc` doesn't clear the block, so the 12 bytes after `nums[0]` hold whatever was there before. `calloc` would fill them with zeros.
- When `fill` returns, its frame is released, and `count` and `nums` are gone. The heap block stays allocated until `free` releases it. A block nobody frees is a **memory leak**.

In x64dbg, a stack address is close to RSP. A heap address is a value you find inside a pointer: follow the pointer in the dump, as in [Exercise 3.3](03-numbers-bytes-and-text.md#exercise-33-follow-a-pointer-by-hand-15-min), to see the block.

## DLLs

Every program gets `ntdll.dll` and `kernel32.dll`, and MinGW programs also load a C runtime DLL such as `msvcrt.dll`. Each DLL is an image too, with its own header and sections. Windows maps them high in the address space, usually at addresses starting `00007FF`.

When you step into a call in x64dbg and land in one of these, you have left your program. Ctrl+F9 runs to the end of the function, and one more F8 takes you back.

## ASLR: why x64dbg's addresses differ

**ASLR** (Address Space Layout Randomization) makes Windows load each image at a random base instead of the preferred one. It is a security feature: an attacker can't guess where code is. MinGW turns it on by default, so the course programs use it.

When the image moves, the loader uses `.reloc` to fix every absolute address inside it. Offsets don't change, because the whole image moves as one block. So Ghidra shows `main` at `0x1400014f3`, while x64dbg might show it at `00007FF6A1B214F3`.

To convert, use the offset:

```
offset         = Ghidra address  - 0x140000000      0x1400014f3 - 0x140000000 = 0x14f3
x64dbg address = x64dbg base     + offset           0x7FF6A1B20000 + 0x14f3   = 0x7FF6A1B214F3
```

![The program file, its image at the preferred base in Ghidra, and the same image at a random base in x64dbg](../images/pe-to-memory.svg)

The base can change each time Windows loads the program, so recheck it after a restart. Exercise 8.3 in [Chapter 8](08-first-steps-in-x64dbg.md) practices both this and Ghidra's Set Image Base.

<details><summary>Quiz: Ghidra shows a function at `0x140001a20`, and x64dbg's base for the program is `0x7FF712340000`. Where is the function in x64dbg?</summary>

Answer: 0x7ff712341a20
Answer: 7ff712341a20

Work in offsets: 0x140001a20 − 0x140000000 = 0x1a20, and 0x7FF712340000 + 0x1a20 = 0x7FF712341A20. The offset stays the same in every run and in both tools.

</details>

## Exercise 6.4: Watch ASLR move the program (25 min)

1. Check what the header asks for:

   ```bash
   objdump -p bin/ch02/sample.exe | grep -E "ImageBase|DllCharacteristics|DYNAMIC_BASE|HIGH_ENTROPY_VA"
   ```

2. Run `where.exe` from Exercise 6.1 twice:

   ```bash
   cd ~/scratch
   ./where.exe
   ./where.exe
   ```

3. Compare the two runs. Which addresses changed? Sort the eight addresses from high to low and match them to the map at the start of this chapter.
4. Work out the runtime image base from one run: the runtime address of `main` minus its offset. The offset is `main`'s address from `nm` in Exercise 6.1 minus `0x140000000`.
5. Use that base to predict where `counter` is in the same run, from its `nm` address. Check your answer against the run's output.
6. Watch it from outside with Process Explorer. Build a copy of `where.c` that waits before it ends, so it stays in the process list: add `getchar();` just before the `return` at the end of `main`, build it as `wait.exe`, and run `./wait.exe` (it stops after printing). Start `ProcExp.cmd`, find `wait.exe` in the list, select it and press Ctrl+D. The lower pane lists its modules: `wait.exe` itself, `ntdll.dll`, `kernel32.dll`, `KERNELBASE.dll`, `msvcrt.dll` and a few more. Add the **Base Address** column (View → Select Columns → DLL tab), and compare `wait.exe`'s base with the base you worked out in Step 4 for this run's output. Press Enter in the shell to let it end, run it again, and watch the base change.

**What you should see.** Step 1 prints `ImageBase 0000000140000000`, then `DllCharacteristics` and, among the flags below it, `HIGH_ENTROPY_VA` and `DYNAMIC_BASE`. `DYNAMIC_BASE` means the image may be moved: ASLR is on.

In Step 2, `main`, `counter`, `total`, `limits`, `calls` and `hello` are all in the image, near each other at a high address such as `00007ff6xxxxxxxx`. They move between runs, but the distances between them stay the same. `name` is on the stack and `nums` on the heap, both far lower. The base you work out in Step 4 ends in `0000`.

**If it doesn't match.** If the addresses don't change between runs, run it a few more times: Windows may reuse a base for a while. If they start with `0000000140`, ASLR is off for this program, so check Step 1's flags.

In Step 6, Process Explorer's base for `wait.exe` is the same as the one you work out from `main`'s printed address, and every DLL sits higher, near `00007FF`. The image's base changes on the next run; the DLLs' bases usually stay the same until Windows restarts, because Windows picks a DLL's random base once per boot.

**Why it matters.** Every x64dbg session starts with a new base. Working out the base once, and then using offsets, lets you jump to any function you found in Ghidra. Process Explorer shows every module's base for any running program, with no debugger attached.

## In Ghidra

You will use these from [Chapter 7](07-first-steps-in-ghidra.md) on.

- **Window → Memory Map** lists the blocks: `Headers`, then each section with its start, end and R, W, X flags. The house icon sets the image base.
- **Window → Defined Strings** lists strings, and almost all of them are in `.rdata`. Its Location column tells you where each one is.
- Labels hint at the section. `FUN_` names code in `.text`. `DAT_` and `PTR_` name data in `.data`, `.rdata` or `.bss`. `s_` names a string.
- Double-click any address in an instruction and check the section name in the Listing's left margin.

## In x64dbg

You will use these from [Chapter 8](08-first-steps-in-x64dbg.md) on.

- The **Memory Map** tab lists every region of the process: the image and its sections, each DLL, the heap and the thread stacks.
- Its columns give each region's address, size and contents (the Info column). The Protection column shows `ER---` for code and `-RW--` for data.
- Right-click a region → Follow in Dump to see its bytes. The base of your program is the first row with its name.
- The **Symbols** tab lists loaded modules with their bases, which Chapter 8 uses to line up addresses.

## In the Note Atlas

From this chapter the Note Atlas (`Atlas.cmd`) shows all three kinds of address:

- Under each RVA in your notes it shows the VA and, once you have read the file (so the Atlas has the section table), the **file offset**. The **Address map** gains a file-offset column, and **Patch plans** show where each patch goes in the file.
- On the **Tools** page, **RVA, VA and file offset** converts any one of the three into the others, using the sections of one of your programs or ones you type, and explains each step. Work Exercise 6.2 by hand first, then check it there.

## Labs

Two labs put this chapter to work on new programs. Build them with `make ch06`.

```bash
make ch06     # builds bin/ch06/airlock.exe and signalbox.exe
```

Both programs are stripped. Work with `objdump`, `strings` and `hexdump` as in this chapter's exercises, and leave the `.c` files in `lab/ch06` closed.

### Lab 6A: The airlock override code (35 min)

**Program:** `bin/ch06/airlock.exe`.

Airlock 2 on the orbital station Kestrel needs an override code before the outer door opens. The crew's code card drifted away on a spacewalk. The code is not stored as text anywhere: the program builds it from values it keeps in global variables.

**Goal:** find each global the check uses and the section it lives in. Read each value from the `.exe` file itself with `hexdump`, at its file offset, and work out the override code.

**Hand in:** a table with one row per global: its address, its offset from the image base (RVA), its section, its file offset and its value. Include the counter that changes after a wrong code, and say why it has no file offset. End with the code.

Fill in the **Address map** of the program's notes in the Note Atlas (`Atlas.cmd`), with guided analysis on; it shows the file offset of each RVA.

<details><summary>Hint 1</summary>

Find `main` from a string it prints, then the `jne` right before "Outer door open.". Above it, three instructions read memory through `[rip+...]`; `objdump`'s comment gives each address.

</details>

<details><summary>Hint 2</summary>

`objdump -h` tells you which section each address falls in. Convert each address to a file offset with the sum from [Exercise 6.2](#exercise-62-file-offsets-and-addresses-20-min), then read 4 bytes there with `hexdump -C -s <offset> -n 4`.

</details>

<details><summary>Hint 3</summary>

One global is used as an index: after it come `cdqe`, a multiply by 4 and a `[rdx+rax*1]` operand, as in Chapter 5's `set_slot`. Read the index first, then the table entry it picks. Don't forget that the bytes are little-endian.

</details>

<details><summary>Hint 4</summary>

The check XORs your number with the table entry and compares the result with the other global. [XOR](03-numbers-bytes-and-text.md#xor) undoes itself. The program reads the code in decimal.

</details>

**Done when:** `airlock.exe` prints `Pressure equalized. Outer door open.`

### Lab 6B: The signal box lever code (40 min)

**Program:** `bin/ch06/signalbox.exe`.

Lever 7 in Hollow Fen signal box is locked behind a code. The signaller's notebook says the code is "the number the box keeps in memory". Yet typing that number jams the lever. Something about the way the program reads your code is different.

**Goal:** find the program's code without `objdump -s`: start from a message's file offset in `strings -t x` and work out its address. Then find the stored number, name the library function that reads your input and its arguments, and type the code the way that function expects.

Keep your notes in the Note Atlas (`Atlas.cmd`): the imports you identify in **Functions**, and the stored value in the **Address map**.

<details><summary>Hint 1</summary>

The stubs are called by address. Follow the one whose result is compared with the stored number to its IAT slot, and the slot to a name, as in [Exercise 6.3](#exercise-63-follow-a-call-into-the-iat-15-min). Then look up that function's arguments in the C library documentation.

</details>

<details><summary>Hint 2</summary>

The third argument, in R8D, is a number base. In the Devkit shell, `printf '%o\n' <number>` converts a decimal number to that base; in Python, `oct()` does.

</details>

**Done when:** `signalbox.exe` prints `Lever 7 pulled. Signal shows clear.`

## Check yourself

1. Ghidra shows a function at `0x140001a20`. x64dbg shows the program's base as `00007FF71C3D0000`. Where is the function in x64dbg?
2. Which section holds the text of `puts("Wrong code.")`?
3. A global `int score;` has no starting value. Which section is it in, and what is its value when `main` starts?
4. Why does `.bss` take no space in the `.exe` file?
5. A local `char buf[32]` in `main` and a `static char buf[32]` in `main`: where does each one live?
6. What does the loader write into the IAT, and why can't the linker write it?
7. Why do two runs of the same program in x64dbg show different addresses for `main`, but the same offset?
8. `.rdata` has VMA `0x14000a000` and file offset `0x8400`. At what file offset is the byte at address `0x14000a038`?
9. A function stores the result of `malloc(64)` in a local pointer `buf`, then returns without calling `free`. What happens to `buf`, and to the 64 bytes?

<details><summary>Answers</summary>

1. Offset = `0x140001a20 − 0x140000000 = 0x1a20`. In x64dbg it's `00007FF71C3D0000 + 0x1a20 = 00007FF71C3D1A20`.
2. `.rdata`. String literals are read-only data.
3. `.bss`. Windows fills `.bss` with zeros, so `score` is 0.
4. Its contents are all zeros, so there is nothing to store. The header records only its size, and the loader allocates zeroed memory.
5. The local one is on the stack, in `main`'s frame. The static one is in `.bss`, like a global.
6. The address of each imported function in its DLL. The DLL's load address isn't known until the program runs.
7. ASLR loads the image at a different base each time. The whole image moves as one block, so the distance from the base stays the same.
8. `0x8400 + (0x14000a038 − 0x14000a000) = 0x8438`.
9. `buf` lived in the function's stack frame, so it is gone when the function returns. The 64 bytes stay allocated on the heap, but nothing points at them any more: a memory leak.

</details>

## Beyond this chapter

These optional challenges go further and get harder in turn. Hints and expected results are in [lab/solutions/ch06/extra-credit.md](../../lab/solutions/ch06/extra-credit.md), which contains spoilers. Never change the files in `lab/bin`; work on copies in `~/scratch`.

### 1. Read the relocations (★)

**Goal:** run `objdump -p ~/scratch/bytes.exe` from [Exercise 3.2](03-numbers-bytes-and-text.md#exercise-32-sizes-byte-order-and-signs-in-your-own-program-30-min) and find the "PE File Base Relocations" part. Find the entry that fixes the pointer `where`.

**Hand in:** the relocation line, and one sentence on why `where` needs a fix-up when the image moves but `lea rax,[rip+...]` doesn't.

### 2. Find a slot from the import table (★★)

**Goal:** in `objdump -p bin/ch02/sample.exe`, find the "First Thunk" of `msvcrt.dll`. Work out the IAT slot of `puts` from it and from `puts`'s position in the list, and check your answer against Exercise 6.3.

**Hand in:** your sum and the slot address.

### 3. Patch a copy of sample (★★★)

**Goal:** copy `sample.exe` to `~/scratch/sample_patched.exe` and make the patch you planned in [Exercise 5.6](05-reading-assembly.md#exercise-56-plan-a-patch-10-min), at the file offset from Exercise 6.2. Use `printf` and `dd` to write the two bytes.

**Hand in:** your commands, `hexdump` of the two bytes before and after, and the output of `echo channel=beta | ./sample_patched.exe`.

## Answer key

Try each exercise before you look here. Addresses come from a MinGW GCC 13 build; yours differ.

| Exercise | Answer |
| --- | --- |
| 6.1 | `counter` is `D` (`.data`), `total` is `B` (`.bss`), `limits` is `r` (read-only data, local because of `static`), `calls.0` is `b` (`.bss`, local), `main` is `T` (`.text`). `name` and `msg` are locals on the stack, and `nums`'s block is on the heap, so they have no symbols; `"hello"` is in `.rdata` without a name |
| 6.2 | `channel` is at file offset `0x7438`, so its address is `0x140009000 + 0x38 = 0x140009038`. The `jne` at `0x1400015bb` is at `0x400 + (0x1400015bb − 0x140001000) = 0x9bb`, using `.text`'s file offset `0x400` and VMA `0x140001000`; `hexdump` shows `75 16` |
| 6.3 | The stub at `0x140007b90` is `jmp QWORD PTR [rip+0x57b2]`, slot `0x14000d348` in `.idata`. The slot holds `0xd610`; at `0x14000d610` are the hint `13 04` and the name `puts` |
| 6.4 | `DYNAMIC_BASE` and `HIGH_ENTROPY_VA` are set and `ImageBase` is `0x140000000`. Between runs, all image addresses move by the same amount. Runtime base = runtime `main` − (`nm` address of `main` − `0x140000000`); `counter` = base + (`nm` address of `counter` − `0x140000000`). Highest to lowest: the image (inside it, `.bss` with `total` and `calls`, then `.rdata` with `limits` and `hello`, then `.data` with `counter`, then `.text` with `main`), then the heap (`nums`), then the stack (`name`). The heap and the stack can swap places on some systems |
| Lab 6A | `13418`: the stored code `0x2B67` in `.data`, XORed with entry 2 (`0x1F0D`) of a table in `.rdata`; the index 2 is in `.data` too, and the failure counter is in `.bss` ([walkthrough](../../lab/solutions/ch06/labs.md#lab-6a-the-airlock-override-code)) |
| Lab 6B | `5274`: the stored number is 2748 (`0xABC`, in `.data`), and `strtol` reads the input with base 8, so the code is 2748 in octal ([walkthrough](../../lab/solutions/ch06/labs.md#lab-6b-the-signal-box-lever-code)) |
| Beyond | See [lab/solutions/ch06/extra-credit.md](../../lab/solutions/ch06/extra-credit.md) |

## Key takeaways

A study guide for this chapter. Read it before you move on, and come back to it when a later chapter builds on this one.

### What's important

- **The image and its base.** The loader maps the PE file into the process's own address space. MinGW's preferred image base is `0x140000000`, which is the base Ghidra shows.
- **Offset = address − image base.** Everything inside the image keeps the same distance from the base. The offset is the same in Ghidra, in x64dbg and on every run.
- **Sections and permissions.** `.text` holds code (R X), `.data` initialized globals, `.rdata` constants and string literals, and `.bss` globals that start at zero. `.bss` takes no space in the file.
- **Where variables live.** Globals and static locals are in `.data` or `.bss`, `const` data and literals in `.rdata`, locals on the stack, and `malloc` blocks on the heap.
- **Imports and the IAT.** `.idata` lists each DLL and the functions needed from it. The loader writes each function's address into an IAT slot, and the code calls through that slot or through a stub.
- **The heap and the stack.** Heap memory has no name, only an address held in a pointer, and it lasts until `free`. Locals, including that pointer, live in the function's stack frame and vanish when it returns. Each thread has its own stack, which grows down, with RSP at its top.
- **ASLR.** Windows loads each image at a random base. The loader fixes absolute addresses with `.reloc`, but the whole image moves as one block, so offsets don't change.

### What's useful

- **Convert Ghidra to x64dbg.** x64dbg address = x64dbg base + (Ghidra address − `0x140000000`). Recheck the base after every restart.
- **File offset to address.** address = section VMA + (file offset − section file offset). `objdump -h` gives both the VMA and "File off".
- **Where a name went.** `nm program.exe` prints an address, a section letter and a name: `T` is `.text`, `D` is `.data`, `B` is `.bss`, `R` is read-only. Lower case means `static`.
- **Find bytes in the file.** `strings -t x` prints each string's file offset, and `hexdump -C -s offset -n 16 program.exe` shows the bytes there.
- **Follow a stub to its slot.** A stub is `jmp qword ptr [IAT slot]`, and `objdump`'s comment gives the slot. In the file, the slot points at the hint and the function's name.
- **Check for ASLR.** `objdump -p program.exe` shows `ImageBase` and the `DYNAMIC_BASE` flag, which means the image may be moved.
- **Memory maps in both tools.** In Ghidra, Window → Memory Map lists the sections with R, W and X flags. In x64dbg, the **Memory Map** tab lists the image, DLLs, heap and stacks.
- **The section table in PE-bear.** **Section Hdrs** lists each section's raw address (file offset), virtual address (RVA) and sizes in one table. ImHex's Ctrl+G jumps to a file offset.
- **A running program's modules.** In Process Explorer, select the process and press Ctrl+D; add the **Base Address** column to see where each module was loaded this time.

### The context

This chapter explains the sections, imports and offsets you met in triage in [Chapter 2](02-approaching-an-unknown-program.md), and it turns the patch you planned in [Chapter 5](05-reading-assembly.md) into a file offset. You need it every time you switch tools. [Chapter 8](08-first-steps-in-x64dbg.md) lines up addresses between Ghidra and x64dbg, [Chapter 10](10-the-stack-and-calling-convention.md) covers the stack and calls through the IAT, and [Chapters 17](17-global-data-and-strings.md) and [18](18-wide-strings-and-command-line-arguments.md) look for globals, the command line and the environment in this memory. [Chapter 25](25-the-pe-format-and-the-loader.md) reads the whole PE file, and follows what the loader does with it before `main`.

**If you remember one thing:** addresses change between tools and runs, but the offset from the image base never does, so record offsets.

Next: [Chapter 7: First steps in Ghidra](07-first-steps-in-ghidra.md)
