# Chapter 25: The PE format and the loader

Every program in this course is a PE file, and you have read pieces of one since [Chapter 2](02-approaching-an-unknown-program.md): its sections, its imports, its entry point. This chapter reads the whole file, header by header, and follows what Windows's loader does with it before the first line of `main` runs: mapping the sections, fixing addresses, filling in the imports and calling TLS callbacks. It also opens the resources, where programs keep data that is not code.

Real programs hide things in exactly these places. A license key in a resource, a check in a TLS callback that runs before any breakpoint on `main`, a pointer table that only makes sense once you know about relocations: all of them are invisible if you start reading at `main`.

**Time:** about 3 hours (45 minutes reading, 2 hours 15 minutes hands-on), plus about 1 hour 30 minutes of [labs](#labs). **Before this chapter:** [Chapter 6](06-a-program-in-memory.md) (sections, the IAT, ASLR) and [Chapter 24](24-cpp-reversing.md). **Programs:** `lab/ch25`, built with `make ch25`.

## Why am I learning this?

Triage reads the headers; packers rewrite them; malware analysts and game modders alike look for what runs before `main`. Without the format in your head, PE-bear's tables are a wall of numbers and a TLS callback is a function nothing seems to call. With it, every field says something: what kind of program this is, where its code starts, what it imports, what it carries with it, and what runs first.

It is also the basis for the rest of the course. DLLs in [Chapter 26](26-dlls-and-the-windows-api.md) are PE files with exports. Packers, later, rebuild the import table and move the entry point. Anti-debugging tricks hide in TLS callbacks.

**New terms:** [DOS header](../glossary.md#dos-header), [PE header](../glossary.md#pe-header), [optional header](../glossary.md#optional-header), [data directory](../glossary.md#data-directory), [import descriptor](../glossary.md#import-descriptor), [base relocation](../glossary.md#base-relocation), [TLS callback](../glossary.md#tls-callback), [resource](../glossary.md#resource), [delay-load import](../glossary.md#delay-load-import), [loader](../glossary.md#loader)

By the end of this chapter you can:

1. Walk a PE file from its first byte to its section table, and say what each important field means.
2. Follow an import, a relocation and a resource from their data directory to their bytes.
3. List everything that runs before `main`, and stop on a TLS callback in x64dbg.
4. Recover data a program keeps in its resources.

## Warm-up

Two questions on earlier chapters that this one builds on. Answer them from memory before you look anything up: the effort of recalling is what makes it stick, and a miss shows you what to look back at first. [How to study with this course](../how-to-study.md) explains why.

<details><summary>Quiz: What does the loader write into the IAT?</summary>

- [x] The addresses of the imported functions
- [ ] The names of the imported functions
- [ ] The program's own functions

Each IAT slot gets the address of one imported function when the program loads, and the code calls through that slot. This chapter reads the tables behind it. Look back: [Chapter 6](06-a-program-in-memory.md).

</details>

<details><summary>Quiz: In a C++ object of a class with virtual functions, what is at offset 0?</summary>

- [x] The vtable pointer
- [ ] The first data member
- [ ] The object's size

The vtable pointer comes first; the data members follow. Look back: [Chapter 24](24-cpp-reversing.md).

</details>

## Build the practice programs

This chapter's sources are in the repo's `lab/ch25` folder. Some programs have resources: a `.rc` file, which `make` compiles with `windres` and links into the program. As before, don't read the sources once they are built.

[**ex1\_license.c**](../../lab/ch25/ex1_license.c): a license check whose key is in the program's resources

The build makes it twice: `ex1.exe` stripped and `ex1sym.exe` with its symbols. It also makes `skilift.exe` and `selftest.exe` for the [Labs](#labs).

```bash
make ch25     # builds bin/ch25/ex1.exe, ex1sym.exe, skilift.exe and selftest.exe
```

Run `ex1` once with a wrong key; it says "License rejected.". The values in this chapter come from MinGW-w64 GCC 13 builds. Offsets of header fields are fixed by the format; addresses, sizes, section counts and the time stamp depend on your build.

## The PE file, header by header

**Understand.** A PE file starts with a short DOS header, kept for compatibility, which points to the real headers. Those describe the file as a whole, then each section. Everything else (imports, resources, relocations) is found through a table of **data directories** at the end of the optional header.

```text
 file offset
 0x0000  DOS header            "MZ" ... e_lfanew (at 0x3c) = where the PE header starts
 0x0040  DOS stub              "This program cannot be run in DOS mode."
 0x0080  PE signature          "PE\0\0"                     <- e_lfanew, usually 0x80 with MinGW
 0x0084  File header (COFF)    Machine, NumberOfSections, TimeDateStamp, SizeOfOptionalHeader, Characteristics
 0x0098  Optional header       Magic, AddressOfEntryPoint, ImageBase, alignments, SizeOfImage, Subsystem,
                               DllCharacteristics, NumberOfRvaAndSizes, then 16 data directories
 0x0188  Section table         40 bytes per section: name, virtual size and address, raw size and offset, flags
 0x0400  first section (.text) ...
```

The fields you will read most, with their offsets from the start of the PE signature (call it NT). The optional header starts at NT + 0x18; these offsets are for PE32+, the 64-bit format:

| Field | Offset | Size | What it says | In `ex1` |
| --- | --- | --- | --- | --- |
| Signature | NT + 0x00 | 4 | `PE\0\0` | `50 45 00 00` |
| Machine | NT + 0x04 | 2 | The CPU: 0x8664 is x86-64, 0x14c is x86 | `0x8664` |
| NumberOfSections | NT + 0x06 | 2 | Rows in the section table | 11 |
| TimeDateStamp | NT + 0x08 | 4 | When it was linked, in seconds since 1970 (often faked or zero) | your build's time |
| SizeOfOptionalHeader | NT + 0x14 | 2 | So you can find the section table | `0xf0` |
| Characteristics | NT + 0x16 | 2 | Flags: 0x0002 executable, 0x2000 DLL, 0x0020 large-address aware | `0x22e` |
| Magic | NT + 0x18 | 2 | 0x20b for PE32+, 0x10b for PE32 | `0x20b` |
| AddressOfEntryPoint | NT + 0x28 | 4 | RVA of the first instruction the loader runs | `0x1410` |
| ImageBase | NT + 0x30 | 8 | The base it prefers | `0x140000000` |
| SectionAlignment, FileAlignment | NT + 0x38, + 0x3c | 4 each | Sections start at multiples of these in memory and in the file | `0x1000`, `0x200` |
| SizeOfImage | NT + 0x50 | 4 | How much memory the loader reserves | `0x12000` |
| Subsystem | NT + 0x5c | 2 | 3 is a console program, 2 a window program | 3 |
| DllCharacteristics | NT + 0x5e | 2 | 0x0040 ASLR, 0x0100 DEP (NX), 0x0020 high-entropy ASLR | `0x160` |
| NumberOfRvaAndSizes | NT + 0x84 | 4 | How many data directories follow, normally 16 | 16 |
| Data directories | NT + 0x88 | 8 each | An RVA and a size for each table below | |

In PE32, the 32-bit format of [Chapter 27](27-32-bit-code.md), ImageBase is 4 bytes, but an extra 4-byte field before it (BaseOfData) keeps everything up to DllCharacteristics at the same offsets. The four stack and heap sizes after DllCharacteristics are 4 bytes each instead of 8, so in PE32 NumberOfRvaAndSizes is at NT + 0x74 and the data directories start at NT + 0x78.

The 16 data directories, in order. Most programs use only a few:

| # | Directory | Holds |
| --- | --- | --- |
| 0 | Export | The functions a DLL offers ([Chapter 26](26-dlls-and-the-windows-api.md)) |
| 1 | Import | One descriptor per imported DLL |
| 2 | Resource | The resource tree (`.rsrc`) |
| 3 | Exception | Unwind information for every function (`.pdata`), used by exceptions and the debugger |
| 4 | Security | A code-signing certificate. Its "RVA" is a file offset, because it isn't loaded |
| 5 | Base relocation | Addresses to fix if the image moves (`.reloc`) |
| 6 | Debug | Where to find debug information, such as a PDB path |
| 9 | TLS | Thread-local storage, including the TLS callbacks |
| 10 | Load configuration | Security settings such as Control Flow Guard |
| 12 | IAT | Where the import address table is |
| 13 | Delay import | Imports loaded on first use |

**Observe.** Open `ex1.exe` in `PE-bear.cmd`. The tree on the left has the DOS header, the NT headers with the file and optional headers, the section headers, and one entry per data directory that is present: imports, resources, exceptions, relocations, TLS. Click **Optional Hdr**: every field above is there with its value. The same in the Devkit shell:

```bash
objdump -p bin/ch25/ex1.exe | head -60     # the headers and the data directories, decoded
od -A x -t x1 -j 0x3c -N 4 bin/ch25/ex1.exe     # e_lfanew: 80 00 00 00
od -A x -t x1 -j 0x80 -N 32 bin/ch25/ex1.exe    # PE\0\0, then the file header
```

```text
000080 50 45 00 00 64 86 0b 00 23 3f 1a 6b 00 00 00 00
000090 00 00 00 00 f0 00 2e 02 0b 02 02 29 00 6e 00 00
```

Read it little-endian, as in [Chapter 3](03-numbers-bytes-and-text.md#little-endian-byte-order): `PE\0\0`, Machine `0x8664`, 11 sections, the time stamp, zero symbols, SizeOfOptionalHeader `0xf0`, Characteristics `0x022e`, then the optional header's Magic `0x020b` and the linker version 2.41 (`02 29`).

**Practice** is Exercise 25.1, with a prediction first. **Apply** is Lab 25B, which reads the headers of a program that reads its own.

<details><summary>Quiz: At which file offset is `e_lfanew`, the pointer to the PE header?</summary>

Answer: 0x3c
Answer: 60

The DOS header keeps one field that still matters: the 4 bytes at 0x3C give the file offset of `PE\0\0`.

</details>

## The import table, all the way down

[Chapter 6](06-a-program-in-memory.md#imports-and-the-iat) showed the IAT: a table of addresses the loader fills in, which every call to a DLL goes through. Here is the structure that tells the loader what to fill in.

Data directory 1 points to an array of **import descriptors**, 20 bytes each, one per DLL, ended by one full of zeros:

| Field | Offset | What it holds |
| --- | --- | --- |
| OriginalFirstThunk | 0x00 | RVA of the import lookup table (ILT): which functions to import |
| TimeDateStamp | 0x04 | 0 unless the imports are bound |
| ForwarderChain | 0x08 | Rarely used |
| Name | 0x0c | RVA of the DLL's name, such as `KERNEL32.dll` |
| FirstThunk | 0x10 | RVA of this DLL's part of the IAT: the slots the loader fills in |

Each ILT entry is 8 bytes (in PE32+). If its top bit is clear, it is the RVA of a **hint/name** entry: a 2-byte hint (a guess at the function's position in the DLL's export table) followed by the name. If its top bit is set, the function is imported by its number (ordinal) instead. In the file, the IAT holds a copy of the ILT; the loader overwrites each slot with the function's real address.

```text
 import descriptor (KERNEL32.dll)
   OriginalFirstThunk --> ILT:  [0x0000d3d0] [0x0000d3e8] ... [0]
                                     |            |
                                     v            v
                       hint/name: 0119 "DeleteCriticalSection"   013d "EnterCriticalSection"
   Name ---------------> "KERNEL32.dll"
   FirstThunk ---------> IAT:  [same as ILT in the file]  --loader-->  [address of DeleteCriticalSection] ...
```

`objdump -p` prints the descriptors and their functions, and PE-bear's **Imports** tab lists them per DLL with each slot's address. Knowing the structure matters when a packer has destroyed it, or when a program imports by ordinal and you need to know which function a number is.

## Base relocations

The image prefers its base, 0x140000000, but with ASLR Windows loads it elsewhere ([Chapter 6](06-a-program-in-memory.md#aslr-why-x64dbgs-addresses-differ)). Most x86-64 code doesn't care, because it reaches data relative to RIP. But an absolute address stored in the file does care: a table of string pointers, a vtable from [Chapter 24](24-cpp-reversing.md), the TLS directory's fields. Each such address must have the difference between the real base and the preferred base added to it. The **base relocation** table, in `.reloc`, lists every one.

It is a series of blocks, one per 4 KB page that needs fixes:

```text
 block:  PageRVA (4 bytes)   BlockSize (4 bytes)   entries (2 bytes each)
 entry:  top 4 bits = type   low 12 bits = offset in the page
         type 10 (DIR64): "an 8-byte address is stored at PageRVA + offset"; type 0: padding
```

In `ex1`, a table of three string pointers (`editions`) sits at RVA `0x9020`. So the block for page `0x9000` starts with three DIR64 entries, `20 a0`, `28 a0` and `30 a0`: `0xa020` is type `0xa` (10) and offset `0x020`. The same block also has four entries for the TLS directory at `0x90c0`, whose four fields are absolute addresses.

```bash
objdump -p bin/ch25/ex1sym.exe | sed -n '/Base Relocations/,+20p'
```

A pointer in the data that has a relocation entry is a real pointer, which is a useful test when you are not sure whether 8 bytes are an address or a number.

<details><summary>Quiz: Which of these needs a base relocation entry?</summary>

- [x] An absolute pointer stored in `.rdata`, such as an entry of a string table
- [ ] A RIP-relative load
- [ ] A `call` to a function in the same program

If the image moves, an absolute address is wrong until the loader adds the difference. RIP-relative addresses and relative calls move with the code.

</details>

## Resources

The **resources** in `.rsrc` are data a program carries with it: icons, version information, dialog layouts, a manifest, strings for each language, and any raw data the programmer chose to embed (type RCDATA). They are organized as a tree three levels deep: type → ID (or name) → language → the data.

| Type | Number | What it holds |
| --- | --- | --- |
| ICON, GROUP_ICON | 3, 14 | The program's icon |
| STRING | 6 | String tables: each resource is a block of 16 strings |
| RCDATA | 10 | Raw bytes, anything the program wants |
| VERSION | 16 | File version, product name, company: what Explorer's Properties shows |
| MANIFEST | 24 | XML: Windows version support, privileges the program asks for |

Code reaches them through a few API calls, which are the clue in the disassembly:

- `FindResourceA(module, id, type)` finds one (the type 10 is RCDATA), `LoadResource` and `LockResource` give a pointer to its bytes, and `SizeofResource` its size. The ID and type are small numbers passed as pointers (`MAKEINTRESOURCE`).
- `LoadStringA(module, id, buffer, size)` copies one string from a string table. String IDs are grouped 16 to a block: string `id` is in STRING resource `id / 16 + 1`, at position `id % 16`.

To see them: PE-bear's **Resources** tab shows the tree and each entry's bytes; Detect It Easy's resource view does too. In the Devkit shell, `windres` can turn a program's resources back into a readable `.rc` file:

```bash
windres bin/ch25/skilift.exe     # prints the resources as .rc source, string tables included
```

A resource is data, so a strings search may find it, but encoded or binary data won't show. The API call that loads it, and the ID it passes, lead you to the code that uses it.

## What runs before main

**Understand.** `main` is not the first code to run. Between "start the program" and `main`, the loader and the C runtime do this:

1. **The loader maps the image.** It reserves SizeOfImage bytes at a base (random with ASLR), copies the headers and each section to its RVA, and sets each section's protection.
2. **It applies the relocations** if the base is not the preferred one.
3. **It loads each imported DLL** and fills the IAT. Each DLL runs its own `DllMain` with `DLL_PROCESS_ATTACH` ([Chapter 26](26-dlls-and-the-windows-api.md)).
4. **It calls the TLS callbacks**, in order, with `DLL_PROCESS_ATTACH` (1). A **TLS callback** is a function listed in the TLS directory; it runs before the entry point, and again for each thread that starts.
5. **It jumps to the entry point**, AddressOfEntryPoint. In a MinGW program that is the C runtime's startup (`mainCRTStartup`), not `main`.
6. **The C runtime starts up**: it sets up the heap and stdio, gets the command line, and runs constructors: C++ global objects and functions marked `__attribute__((constructor))`, through `__main` ([Chapter 5](05-reading-assembly.md#patterns-youll-see-a-lot) met the call).
7. **It calls `main`**, and passes its return value to `exit`, which runs `atexit` functions and destructors.

So a program can change its own data before `main` reads it, from a TLS callback or a constructor. In a debugger, a breakpoint on `main` comes too late to see it. A TLS callback is a favorite hiding place for anti-debugging checks, for exactly that reason, as a later chapter shows.

**Observe.** In `ex1sym.exe`, the TLS directory's AddressOfCallBacks points to an array of three callbacks. The first is the program's own, `prepare`; the other two are MinGW's own TLS support. `prepare` is short:

```nasm
prepare:
  mov     dword ptr [rbp+0x18], edx        ; reason
  cmp     dword ptr [rbp+0x18], 0x1        ; DLL_PROCESS_ATTACH?
  jne     done
  mov     byte ptr [rip+0xab40], 0x55      ; g_mask = 0x55
done:
  ret
```

Nothing in the program calls it, so Ghidra lists it with no callers from code; its XREF is from the TLS callback array. In the stripped `ex1.exe`, Ghidra still finds the TLS directory and labels the callbacks, often as `tls_callback_0` and so on, because the directory is part of the format.

**In x64dbg.** Options → Preferences → Events: tick **TLS Callbacks** (and **Entry Breakpoint**, ticked by default). Restart the program: x64dbg stops at each TLS callback before the entry point, with RCX the module's base, EDX the reason and R8 reserved.

<details><summary>Quiz: Which of these run before the program's entry point?</summary>

- [x] TLS callbacks
- [x] The `DllMain` of each DLL it imports
- [ ] `main`
- [ ] `atexit` functions

The loader maps the DLLs (running their `DllMain`) and calls the TLS callbacks before it jumps to the entry point. `main` comes later, from the C runtime's startup, and `atexit` functions at the end.

</details>

## Delay-loaded imports

A **delay-load import** is a DLL the program doesn't load at start, but on the first call to one of its functions. Microsoft's linker makes them with `/DELAYLOAD`; MinGW's linker doesn't by default, so none of the course programs has one.

You will recognize them in other programs: data directory 13 points to the delay import descriptors (PE-bear has a **Delay Imports** tab), and each delay-loaded function's IAT slot first points to a small stub. The first call goes through the stub to a helper (`__delayLoadHelper2`), which calls `LoadLibrary` and `GetProcAddress`, writes the real address into the slot, and jumps there. Later calls go straight to the function. For your notes, a delay-loaded function is an import like any other, except that its DLL may not be in memory until the program needs it.

### Exercise 25.1: Walk the headers by hand (30 min)

1. Open `bin/ch25/ex1.exe` in `ImHex.cmd`. Read the 4 bytes at offset 0x3c: that is e_lfanew. Go to that offset (Ctrl+G).
2. **Predict first:** before you look, write down the 2 bytes you expect at NT + 4 (Machine) and at NT + 0x18 (Magic) for a 64-bit program, in the order they are stored.
3. Read, with the table in [The PE file, header by header](#the-pe-file-header-by-header): Machine, NumberOfSections, SizeOfOptionalHeader, Magic, AddressOfEntryPoint, ImageBase, Subsystem and DllCharacteristics. Use the Data Inspector for the multi-byte values.
4. Work out where the section table starts (NT + 0x18 + SizeOfOptionalHeader) and read the first section's name and its raw offset (at +0x14 in its row).
5. Check every value in PE-bear's Optional Hdr and Section Hdrs, and with `objdump -p`.
6. Decode DllCharacteristics into its flags. Is ASLR on? DEP?

**Write down:** each field, its offset and its value, and what the DllCharacteristics bits mean.

**What you should see.** Machine is `64 86` and Magic `0b 02`. The section table starts at 0x188, and the first section is `.text` at raw offset 0x400. The values are in the [Answer key](#answer-key).

**If it doesn't match.** If PE-bear and ImHex disagree, check that you read little-endian and counted offsets from the `P` of `PE`, not from the start of the file.

### Exercise 25.2: Follow one import from the directory to its name (20 min)

1. In PE-bear (or `objdump -p`), read data directory 1, Import: its RVA and size.
2. Convert the RVA to a file offset with the section table ([Exercise 6.2](06-a-program-in-memory.md#exercise-62-file-offsets-and-addresses-20-min)), or with the Atlas's **RVA, VA and file offset** tool. Go there in ImHex.
3. Read the first import descriptor's five fields. Follow Name to the DLL's name.
4. Follow OriginalFirstThunk to the ILT. Read its first entry and follow it to the hint/name: what is the hint, and the function's name?
5. Find the same function's IAT slot from FirstThunk. Compare the 8 bytes there with the ILT entry.
6. In x64dbg, run `ex1.exe` to the entry point and look at the same IAT slot (base + its RVA) in the dump. What is there now?

**Write down:** the path from directory to name, with every RVA, and the IAT slot before and after loading.

### Exercise 25.3: Find the relocations of a pointer table (15 min)

1. In `ex1sym.exe`, find `editions` in the Symbol Tree, and note its RVA and the three pointers it holds.
2. List the base relocations with `objdump -p` (the command in [Base relocations](#base-relocations)) and find the block for the page `editions` is in.
3. Find one entry per pointer. Decode one entry by hand (type and offset), then paste the start of the block into the Atlas's **Relocations and string tables** tool.
4. Find the four entries for the TLS directory in the same block. Why does the TLS directory need relocations, while the code that reads `g_mask` doesn't?

**Write down:** the block's page RVA and size, the entries for `editions`, and your answer to step 4.

### Exercise 25.4: The key that is set before main (40 min)

`ex1.exe` stores its license key in its resources, encoded. Find it.

1. Import and analyze `ex1.exe` (stripped). Find `main` from "License key: ".
2. Find the calls to `FindResourceA`, `LoadResource`, `LockResource` and `SizeofResource` from their names in the imports. What ID and type does `main` ask for?
3. Find that resource in PE-bear's Resources tab (or with the Atlas's **Read the file**): its size and its bytes.
4. Read the loop that builds the expected key: each resource byte is XORed with a byte from `.bss`. Rename that byte `g_mask`. Its value in the file is 0: `.bss` has no bytes in the file.
5. **Predict first:** if `g_mask` stayed 0, what would the key be? Write it down, and why it can't be right.
6. Show the references to `g_mask`. One is a write, in a function nothing calls. Follow the TLS directory (data directory 9) to its callback array and check that the function is the first callback. Read what it writes.
7. Decode the key: each resource byte XOR the value the callback writes. Python is quickest: `python -c "print(bytes(b ^ 0x.. for b in bytes.fromhex('...')))"`.
8. Check it in x64dbg: tick TLS Callbacks in the event settings, restart, and step through the callback until it writes `g_mask`. Then run `ex1.exe` with your key.

**Write down:** the resource (type, ID, size, bytes), the callback's RVA and what it does, the key, and which edition the program prints.

**Why it matters.** Reading only `main` gives a key that can't be typed. The answer needed a part of the program that runs before `main`, found through a header.

## In the Note Atlas

From this chapter, **Read the file** fills in three more parts. **Data directories** lists each directory that is present, with its RVA, size and section. **Resources** lists each resource with its type, ID and size; a STRING row says which string IDs its block holds. **Before main** lists the TLS callbacks, in the order the loader calls them, and the entry point; add constructors and anything else you find, with what each does. Resources and code that runs before main appear in the **Address map**.

On the Tools page, **Relocations and string tables** decodes a `.reloc` block into the RVAs it fixes, and finds the STRING block that holds a string ID.

## Labs

Two labs put this chapter to work. Build them with `make ch25`.

### Lab 25A: The ski lift's service menu (40 min)

**Program:** `bin/ch25/skilift.exe`.

The Peak Express chairlift has a service menu for the technicians: lift speed and seat heating. The menu asks for a service code, and the manual with the code was left in the valley station. The code is in the controller program itself.

**Goal:** find the service code that prints "Service menu unlocked".

**Hand in:** the resource the code is in (type, block, string ID), the check `main` makes, and the code.

<details><summary>Hint 1</summary>

The imports include `LoadStringA`. Find its two calls in `main` and the string ID each passes in EDX (the second argument).

</details>

<details><summary>Hint 2</summary>

The IDs are a constant plus a small number. Work out each ID in decimal. The first call loads the welcome message, which the program prints, so you can check your reading.

</details>

<details><summary>Hint 3</summary>

Find the string table: PE-bear's Resources tab, the Atlas's Read the file, or `windres bin/ch25/skilift.exe` in the Devkit shell. A STRING resource holds 16 strings; the Atlas's **Relocations and string tables** tool says which block your ID is in.

</details>

<details><summary>Hint 4</summary>

Read what `main` does with the loaded string before it compares: `strncmp` with a 4-character prefix, then `strcmp` with the string from 4 bytes in.

</details>

**Done when** `skilift.exe` prints "Service menu unlocked: lift speed and heating controls enabled."

### Lab 25B: The factory sensor's self-test (50 min)

**Program:** `bin/ch25/selftest.exe`.

A sensor on the factory floor runs a self-test program before each shift. Its calibration mode is behind an unlock code, and the technician's notes say only "the code comes from the program's own header". The program reads its own PE headers while it runs.

**Goal:** find the unlock code (in hex) that prints "Self-test unlocked: calibration mode.".

Record it in the Note Atlas as a new program, with the header fields it reads.

<details><summary>Hint 1</summary>

`GetModuleHandleA(NULL)` returns the program's own base: the start of its DOS header in memory. Follow the loads from it: one reads the 4 bytes at 0x3c, and the rest add that to the base. Name each offset with the table in [The PE file, header by header](#the-pe-file-header-by-header).

</details>

**Done when** `selftest.exe` prints "Self-test unlocked: calibration mode." for your code.

## Check yourself

1. Where does a PE file say where its PE header starts, and what is usually there in a MinGW program?
2. Magic is `0x10b`. What kind of program is it, and which debugger do you use?
3. DllCharacteristics is `0x0160`. Is ASLR on? DEP?
4. A program's ILT entry is `0x8000000000000011`. What does that mean?
5. A relocation entry is `0xa018` in the block for page `0x4000`. What does it fix?
6. Why does a table of string pointers in `.rdata` need relocations, while the code that reads it doesn't?
7. A program calls `LoadStringA` with ID 2025. Which STRING resource holds it?
8. Name three things that run before `main` in a MinGW program, in order.
9. Your breakpoint on `main` shows a global already changed from its value in the file. Where do you look?

<details><summary>Answers</summary>

1. In the DOS header's e_lfanew, the 4 bytes at file offset 0x3c. In MinGW programs it is usually 0x80, right after the DOS stub.
2. PE32, a 32-bit program (0x20b would be PE32+). Debug it in x32dbg.
3. Both: 0x0040 is ASLR (dynamic base) and 0x0100 is DEP (NX compatible). 0x0020 is high-entropy ASLR, also on.
4. The top bit is set, so the function is imported by ordinal: ordinal 0x11 (17) of that DLL, with no name in the file. The DLL's export table says which function that is.
5. An 8-byte address (type 10, DIR64) stored at RVA 0x4000 + 0x018 = 0x4018. If the image moves, the loader adds the difference to it.
6. The table holds absolute addresses, which are wrong if the image moves. The code reaches the table relative to RIP, which moves with the image.
7. Block 2025 / 16 + 1 = 127, where it is entry 2025 % 16 = 9 (the block holds strings 2016 to 2031).
8. Any three of: the loader's TLS callbacks; the C runtime's startup at the entry point (mainCRTStartup); constructors run through `__main`. Before all of them, the loader maps the image, applies relocations and loads the DLLs, whose `DllMain` runs.
9. In code that runs before `main`: the TLS callbacks (data directory 9), constructors, and the C runtime startup. Show the references to the global in Ghidra to find the write.

</details>

## Beyond this chapter

These challenges are extra credit. Hints and expected results are in [lab/solutions/ch25/extra-credit.md](../../lab/solutions/ch25/extra-credit.md).

Never edit the files in `lab/ch25`. For challenges that change a program, copy its source and `.rc` to a scratch folder first.

### 1. Change a resource without the source (★)

**Goal:** turn `skilift.exe`'s resources back into an `.rc` file with `windres`, change the welcome message, and build a new resource object. Link it into a scratch build of the lab's source, and check the program greets you with your message.

**Hand in:** your `.rc` change and the program's new first line.

### 2. A header parser in Python (★★)

**Goal:** write a Python script that reads a PE file with `struct` and prints Machine, NumberOfSections, AddressOfEntryPoint, ImageBase, Subsystem and the data directories that are present.

**Hand in:** the script and its output for `ex1.exe` and `selftest.exe`. Compare it with `objdump -p`.

### 3. A second TLS callback (★★★)

**Goal:** add a second TLS callback to a scratch copy of `ex1_license.c` that runs after the first and changes `g_mask` again. Predict the order and the new key before you run it.

**Hand in:** your change, the callback array in the built program, and the new key.

## Answer key

Try each exercise for at least 15 minutes before you look here. Header offsets are fixed by the format; addresses and sizes depend on your build.

| Exercise | Hint | Answer |
| --- | --- | --- |
| 25.1 | e_lfanew is `80 00 00 00` | NT at 0x80. Machine `0x8664` (`64 86`), 11 sections, SizeOfOptionalHeader `0xf0`, Magic `0x20b` (`0b 02`), AddressOfEntryPoint `0x1410`, ImageBase `0x140000000`, Subsystem 3 (console), DllCharacteristics `0x160`: high-entropy ASLR (0x20), ASLR (0x40), DEP (0x100). The section table starts at 0x80 + 0x18 + 0xf0 = 0x188; `.text` at raw offset 0x400. Your entry point and section count may differ |
| 25.2 | The first descriptor is KERNEL32.dll's | The descriptor at the Import RVA holds OriginalFirstThunk, 0, 0, Name, FirstThunk. Its first ILT entry leads to a hint/name such as `0119 DeleteCriticalSection`. In the file, the IAT slot holds the same value as the ILT entry; in x64dbg after loading, it holds the function's address inside `kernel32.dll` (near `00007FF...`) |
| 25.3 | The block for page 0x9000 | `editions` at 0x9020 holds three pointers into `.rdata`. Entries `0xa020`, `0xa028`, `0xa030`: DIR64 at 0x9020, 0x9028, 0x9030. The TLS directory at 0x90c0 has four DIR64 entries (0x90c0 to 0x90d8), because its four fields are absolute VAs; the code reaches `g_mask` relative to RIP, which needs no fix |
| 25.4 resource | `main` asks for ID 101, type 10 | RCDATA 101, 10 bytes: `3a 27 37 3c 21 78 62 61 67 6c`. With `g_mask` = 0 they read `:'7<!xbagl`, which the program rejects |
| 25.4 callback | The only write to `g_mask` is in TLS callback 1 | On `DLL_PROCESS_ATTACH` (EDX = 1) it stores `0x55` (written as `0x5A ^ 0x0F` in the source, folded by the compiler) |
| 25.4 answer | XOR each byte with 0x55 | `orbit-7429`; "License accepted: standard edition." (10 characters, 10 % 3 = 1 picks the second edition) |
| Lab 25A | The second `LoadStringA` asks for 0x7d0 + 25 | String 2025 in STRING block 127: `svc:avalanche-0412`. `main` checks the `svc:` prefix and compares the rest, so the code is `avalanche-0412`. [walkthrough](../../lab/solutions/ch25/labs.md#lab-25a-the-ski-lifts-service-menu) |
| Lab 25B | Machine, Magic, Subsystem and NumberOfRvaAndSizes | `(0x8664 ^ 0x20b) + 3 × 16 = 0x849f`: type `849F`. [walkthrough](../../lab/solutions/ch25/labs.md#lab-25b-the-factory-sensors-self-test) |

## Key takeaways

A study guide for this chapter. Read it before you move on, and come back to it when a later chapter builds on this one.

### What's important

- **From MZ to the sections.** e_lfanew at 0x3c points to `PE\0\0`; the file header follows at +4, the optional header at +0x18, and the section table after SizeOfOptionalHeader bytes.
- **The fields that matter most.** Machine and Magic (64-bit or 32-bit), AddressOfEntryPoint, ImageBase, Subsystem, DllCharacteristics (ASLR and DEP), and the data directories.
- **Data directories find everything else.** 16 RVA-and-size pairs: imports, resources, exceptions, relocations, TLS, the IAT, delay imports and more. An RVA of 0 means the part isn't there.
- **Imports, all the way down.** A descriptor per DLL: the ILT says which functions (by name through a hint/name, or by ordinal with the top bit set), and the IAT is what the loader fills in.
- **Relocations fix absolute addresses.** Blocks per 4 KB page, 2-byte entries of type and offset; DIR64 entries mark 8-byte pointers in the data. RIP-relative code needs none.
- **Resources are a tree.** Type → ID → language → bytes; the code reaches them with `FindResource`/`LoadResource`/`LockResource` or `LoadString`. String IDs come 16 to a block.
- **`main` is not first.** The loader maps, relocates, loads DLLs and calls TLS callbacks; the entry point is the C runtime's startup, which runs constructors and then calls `main`.
- **TLS callbacks run before the entry point.** They are listed in data directory 9, have no callers in the code, and can change data before `main` reads it.

### What's useful

- **Read headers fast.** PE-bear's tree, `objdump -p` in the Devkit shell, or ImHex with the offset table: NT + 0x28 entry point, NT + 0x30 image base, NT + 0x5c subsystem, NT + 0x88 the data directories (PE32+).
- **Convert RVAs to file offsets** with the section table, or the Atlas's RVA tool, to follow any directory in ImHex.
- **See the resources.** PE-bear's Resources tab, Detect It Easy, the Atlas's Read the file, or `windres program.exe` to print them as `.rc` source.
- **Decode a relocation block.** The Atlas's **Relocations and string tables** tool, or by hand: page RVA, size, then type in the top 4 bits and offset in the low 12.
- **Stop on TLS callbacks.** x64dbg: Options → Preferences → Events → TLS Callbacks. RCX is the module, EDX the reason (1 for process attach).
- **Find the writer of a changed global.** Show the references to it in Ghidra; a write in a function with no callers is a TLS callback or a constructor.
- **Tell a pointer from a number.** If 8 bytes in the data have a relocation entry, they are an address.

### The context

This chapter reads in full the file format whose pieces you met in [Chapter 2](02-approaching-an-unknown-program.md) and [Chapter 6](06-a-program-in-memory.md), and finds the vtables of [Chapter 24](24-cpp-reversing.md) in its relocations. The next chapters build on it directly: DLLs are PE files with an export directory, 32-bit programs use the PE32 variant of every header, and packers and anti-debugging tricks in Part 8 rewrite imports, move the entry point and hide in TLS callbacks.

**If you remember one thing:** start from the headers, not from `main`: the data directories tell you where everything is, and the TLS directory tells you what runs first.

[Chapter 26](26-dlls-and-the-windows-api.md) turns to DLLs: the export table, programs that find functions at runtime with `GetProcAddress`, and a program and its own DLL analyzed together.

Next: [Chapter 26: DLLs and the Windows API](26-dlls-and-the-windows-api.md)
