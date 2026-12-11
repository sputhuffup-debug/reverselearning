# Chapter 26: DLLs and the Windows API

Every program so far has used DLLs: `kernel32.dll` and the C runtime, through the import table. This chapter looks at DLLs from the other side. You analyze a DLL's export table, a program and its own DLL together, programs that find functions while they run with `LoadLibrary` and `GetProcAddress`, and code that finds a function by a hash of its name, so that the name never appears in the file.

Most real software is a program and a handful of DLLs, and the interesting code is often in a DLL. Code that hides which Windows functions it uses, from license checks to malware, uses exactly the techniques in this chapter.

**Time:** about 3 hours (40 minutes reading, 2 hours 20 minutes hands-on), plus about 1 hour 30 minutes of [labs](#labs). **Before this chapter:** [Chapter 25](25-the-pe-format-and-the-loader.md). **Programs:** `lab/ch26`, built with `make ch26`.

## Why am I learning this?

A program that does nothing interesting in its own code but calls into a DLL hides its logic in the DLL. A program with almost no imports, but calls to `LoadLibrary` and `GetProcAddress`, hides which functions it uses. A program with no imports of interest at all, but a loop that walks an export table, hides them better still. Each of these is a pattern you can recognize in minutes once you have seen it, and that tells you where the real work is.

It also completes the picture of the PE format from [Chapter 25](25-the-pe-format-and-the-loader.md): exports are the other half of imports.

**New terms:** [DLL](../glossary.md#dll), [export](../glossary.md#export), [ordinal](../glossary.md#ordinal), [forwarder](../glossary.md#forwarder), [DllMain](../glossary.md#dllmain), [load-time linking](../glossary.md#load-time-linking), [run-time linking](../glossary.md#run-time-linking), [API hashing](../glossary.md#api-hashing)

By the end of this chapter you can:

1. Read a DLL's export table: names, ordinals, functions and forwarders.
2. Analyze a program and its DLL together, including what `DllMain` sets up.
3. Recognize `LoadLibrary` and `GetProcAddress`, and find which function a program asks for, by name, by ordinal or by a name it builds while it runs.
4. Recognize code that walks an export table and compares name hashes, and work out which function a hash stands for.

## Warm-up

Two questions on earlier chapters that this one builds on. Answer them from memory before you look anything up: the effort of recalling is what makes it stick, and a miss shows you what to look back at first. [How to study with this course](../how-to-study.md) explains why.

<details><summary>Quiz: A data directory entry has RVA 0. What does that mean?</summary>

- [x] That part isn't in the file
- [ ] It starts at the beginning of the file
- [ ] It is in the first section

An RVA of 0 means the part, such as exports or TLS, isn't there. A DLL is the file that has an export directory, which this chapter reads. Look back: [Chapter 25](25-the-pe-format-and-the-loader.md).

</details>

<details><summary>Quiz: What does a DIR64 base relocation mark?</summary>

- [x] An 8-byte absolute address to fix if the image moves
- [ ] A RIP-relative instruction
- [ ] An imported function

Absolute pointers in the data need fixing when Windows loads the image at another base; RIP-relative code doesn't. Look back: [Chapter 25](25-the-pe-format-and-the-loader.md).

</details>

## Build the practice programs

This chapter's sources are in the repo's `lab/ch26` folder. Each program has its own DLL, which `make` builds first, into the same folder as the program, so Windows finds it there when the program starts. As before, don't read the sources once they are built.

[**ex1\_vault.c**](../../lab/ch26/ex1_vault.c) and [**ex1\_vault\_dll.c**](../../lab/ch26/ex1_vault_dll.c): a vault that asks for a door code and a seal number, with its library `vault.dll`

The build also makes `vaultsym.dll` (the same DLL with its symbols) and, for the [Labs](#labs), `greenhouse.exe` with `greenhouse.dll` and `radio.exe` with `radio.dll`.

```bash
make ch26     # builds bin/ch26/vault.dll, ex1.exe, the lab programs and their DLLs
```

Run `ex1` once: it prints the vault's name and asks for a door code. If it complains that it can't find `vault.dll`, the DLL is not in the same folder as the program; run `make ch26` again. The listings come from MinGW-w64 GCC 13; your registers and addresses may differ, and the structures don't.

## What a DLL is

**Understand.** A DLL (dynamic-link library) is a PE file like a program, with two differences in its header and one more table:

- The file header's Characteristics has the DLL bit, 0x2000, and PE-bear and Detect It Easy say "DLL".
- Its entry point is not a C runtime startup that calls `main`, but one that calls **`DllMain`**: a function the loader calls when the DLL is loaded into a process (`DLL_PROCESS_ATTACH`, 1), when threads start and end, and when it is unloaded (`DLL_PROCESS_DETACH`, 0). Its arguments are the DLL's base, the reason and a reserved pointer, in RCX, EDX and R8.
- Its **export table** (data directory 0) lists the functions it offers to programs.

A program uses a DLL in one of two ways:

| | Load-time linking | Run-time linking |
| --- | --- | --- |
| How | The program's import table names the DLL and the functions | The program calls `LoadLibraryA("name.dll")`, then `GetProcAddress(module, "function")` |
| When the DLL loads | Before `main`, by the loader; a missing DLL stops the program with an error dialog | When the code runs; a missing DLL is a `NULL` the code can handle |
| What you see | The functions in the program's imports, and calls through the IAT | Calls to `LoadLibraryA` and `GetProcAddress`, then calls through a pointer the program stored |
| In this chapter | `ex1` with `vault.dll` | the two labs |

Either way, when the DLL loads, its `DllMain` runs first. Like a TLS callback in [Chapter 25](25-the-pe-format-and-the-loader.md#what-runs-before-main), it can set up data before any of the DLL's functions are called, so reading an exported function on its own can mislead you.

**Observe.** `vault.dll` in PE-bear: the tree has an **Exports** entry. In the Devkit shell:

```bash
objdump -p bin/ch26/vault.dll | sed -n '/Export Address Table/,/^$/p;/Ordinal\/Name Pointer/,/^$/p'
objdump -p bin/ch26/ex1.exe | grep -A4 'DLL Name: vault'
```

The DLL exports five functions, and `ex1.exe` imports two of them by name. The other three are never imported. Note them; the program reaches one of them another way.

<details><summary>Quiz: When does a DLL's `DllMain` run with reason 1 (`DLL_PROCESS_ATTACH`)?</summary>

- [x] When the DLL is loaded into the process
- [ ] Every time an export is called
- [ ] When the process exits

Reason 1 means the DLL has just been loaded: at start for imported DLLs, or at `LoadLibrary`. It runs before any export is called.

</details>

## The export table

Data directory 0 points to the **export directory**, a 40-byte structure. The fields that matter, with their offsets:

| Field | Offset | What it holds |
| --- | --- | --- |
| Name | 0x0c | RVA of the DLL's own name, such as `vault.dll` |
| Base | 0x10 | The first ordinal, usually 1 |
| NumberOfFunctions | 0x14 | Entries in the address table |
| NumberOfNames | 0x18 | Entries in the name table (can be fewer) |
| AddressOfFunctions | 0x1c | RVA of the export address table: one function RVA per ordinal |
| AddressOfNames | 0x20 | RVA of an array of name RVAs, sorted alphabetically |
| AddressOfNameOrdinals | 0x24 | RVA of an array of 2-byte indexes into the address table, one per name |

Every exported function has an **ordinal**, its number: Base + its index in the address table. Most also have a name. To find a function by name, take the name's position in the name table, read the 2-byte index at the same position in the ordinal table, and read the address table at that index:

```text
 AddressOfNames        AddressOfNameOrdinals     AddressOfFunctions (ordinal = Base + index)
 [0] "vault_name"  -->  [0] 0  ------------------>  [0] 0x13ea   ordinal 1
 [1] "vault_open"  -->  [1] 1  ------------------>  [1] 0x13f7   ordinal 2
 [2] "vault_seal_amber" [2] 2  ------------------>  [2] 0x1492   ordinal 3
 ...
```

Two special cases:

- **Exports by ordinal only.** A function can be exported with no name (`NONAME` in a `.def` file). A program then asks for it by its number: `GetProcAddress(module, (LPCSTR)3)`, a small number in RDX where a string pointer would be. PE-bear lists it with an empty name.
- **Forwarders.** If an entry in the address table points inside the export directory itself, it is not code but a string such as `NTDLL.RtlAllocateHeap`: the function is in another DLL, and the loader follows the forward. Many of `kernel32.dll`'s exports forward to `kernelbase.dll` or `ntdll.dll`.

**Practice** is Exercise 26.1, with a prediction first.

<details><summary>Quiz: `GetProcAddress` is called with `mov edx, 0x3`. What does the program ask for?</summary>

- [x] The export with ordinal 3
- [ ] The third name in the export table
- [ ] A function with three arguments

A number below 0x10000 where a name pointer would be means "by ordinal". Look it up in the export address table: ordinal = Base + index.

</details>

## LoadLibrary and GetProcAddress

Run-time linking always looks the same in the disassembly, which makes it easy to find:

```nasm
lea     rcx, [rip+...]              ; "greenhouse.dll"
call    qword ptr [LoadLibraryA]    ; rax = the module's base, or 0
mov     qword ptr [rbp-0x10], rax
mov     edx, 0x3                    ; a number where a name pointer would be: by ordinal
mov     rcx, rax
call    qword ptr [GetProcAddress]  ; rax = the function's address, or 0
mov     qword ptr [rbp-0x18], rax   ; stored, and called later through the pointer
...
mov     rax, qword ptr [rbp-0x18]
mov     ecx, 0x2a                   ; its argument
call    rax
```

For each `GetProcAddress`, find the module (which `LoadLibraryA` it came from) and the second argument: a string (by name) or a number below 0x10000 (by ordinal). Then follow the stored pointer to its calls, and note in Ghidra what it is: rename the pointer variable after the function, and set its type to a function pointer with the right parameters, so the decompiler shows `plan_mix(42)` instead of `(*pcVar1)(0x2a)`.

Programs that want to hide which function they load build the names at runtime: from pieces, with `lstrcatA`, or decoded from bytes like the XOR strings of [Chapter 3](03-numbers-bytes-and-text.md#xor). The strings search finds nothing, but a breakpoint on `GetProcAddress` in x64dbg shows the finished name in RDX.

**In x64dbg**, the most useful breakpoints here are on the APIs themselves. In the command line: `bp LoadLibraryA` and `bp GetProcAddress`. When one stops, RCX (or RDX) holds the name or ordinal; Ctrl+F9 then F8 returns to the caller with the result in RAX. The **Symbols** tab lists each loaded DLL with its base and exports, so you can check where an address points.

## API hashing

Code that doesn't want even `GetProcAddress` in its imports can do its job itself: walk the DLL's export table, hash each name, and compare the hash with a constant. The names it looks for never appear in the file, only their hashes. This is common in packers and malware, and in some copy protection. `ex1` uses it, benignly, to find one of `vault.dll`'s functions.

Recognize it by its shape:

1. A module base (from `GetModuleHandleA`, `LoadLibraryA`, or the process's internal lists).
2. Loads that follow the PE headers: `[base+0x3c]`, then `[nt+0x88]` (the export directory's RVA in a PE32+), then fields at +0x18, +0x1c, +0x20 and +0x24 of the export directory.
3. A loop over the names, calling a small function on each, or hashing inline: a loop over characters with a rotate or multiply and an add.
4. A compare of the result with a constant, and on a match, the index through the ordinal table into the address table.

The hash in `ex1`, at `-O0`:

```nasm
name_hash:
  mov     dword ptr [rbp-0x4], 0x0       ; h = 0
  jmp     test
loop:
  ror     dword ptr [rbp-0x4], 0xd       ; h = rotate right by 13
  ...
  movzx   eax, byte ptr [rax]            ; the next character
  add     dword ptr [rbp-0x4], eax       ; h += c
test:
  ...                                    ; until the terminating zero
```

"Rotate right by 13, then add each character" is one of the best-known name hashes. Others multiply by 33 (djb2), or XOR then multiply by 0x01000193 (FNV-1a). To find the name behind a constant, hash every export name of the DLL with the same algorithm and look for the match: in Python, or with the Note Atlas's **Export name hashes** tool. Check the details first: whether the hash starts at 0, whether names are upper-cased, and whether the terminating zero is hashed too.

**Practice** is Exercise 26.3.

<details><summary>Quiz: Which name hash rotates the value right by 13 bits, then adds each character?</summary>

- [x] ROR 13
- [ ] djb2
- [ ] FNV-1a

ROR 13 is one of the best-known. djb2 multiplies by 33 and adds; FNV-1a XORs each character in and multiplies by 0x01000193.

</details>

## A program and its DLL in Ghidra and x64dbg (10 min)

1. **Import both.** Import the program and its DLL into the same Ghidra project. When Ghidra asks about libraries, you can let it load the DLL with the program, or import each on its own; either works.
2. **Link them.** In the program, Ghidra shows imports from the DLL as external functions. Right-click the DLL under Imports in the Symbol Tree → Set External Program (or the equivalent in your version) and choose the DLL in the project. Double-clicking an imported function then opens it in the DLL.
3. **DllMain first.** In a DLL, find the entry point (Symbol Tree → Exports → `entry`) and follow it to `DllMain`: the function called with the reason in EDX. Note what it does on reason 1.
4. **Ordinals in the Symbol Tree.** Exports without names appear as `Ordinal_3` and so on.
5. **In x64dbg,** the program's DLLs load before `main`. The **Symbols** tab lists them; double-click one to see its exports, and right-click an export → Follow in Disassembler. Options → Preferences → Events → **DLL Load** stops each time a DLL loads, and **DLL Entry** at each `DllMain`.

### Exercise 26.1: Read vault.dll's exports (20 min)

1. Open `vault.dll` in PE-bear and choose **Exports**. Note the DLL's name, the ordinal base and each function's ordinal, name and RVA.
2. **Predict first:** `ex1.exe` imports only two of them. Write down which two you expect, from the names alone, and what the others might be for.
3. Check with `objdump -p bin/ch26/ex1.exe` (the import of `vault.dll`).
4. Load `vault.dll` with the Atlas's **Read the file** on a new program: its **Exports** part fills in. Then do the same by hand once: from data directory 0, convert the export directory's RVA to a file offset, and in ImHex read NumberOfNames, AddressOfNames and the first name.
5. Import `vaultsym.dll` (the DLL with its symbols) into Ghidra, and read `DllMain` and `vault_open`. What does `DllMain` fill in, and what does `vault_open` compare your code with?

**Write down:** the export table, which exports `ex1` imports, what `DllMain` sets up, and the door code.

**What you should see.** Five exports, ordinals 1 to 5, sorted by name. `ex1` imports `vault_name` and `vault_open`. The door code is six capital letters; it is in the [Answer key](#answer-key).

**If it doesn't match.** If `vault_open` seems to compare with "AAAAAA", you read the table as it is in the file, before `DllMain` runs: `.bss` is zero in the file.

### Exercise 26.2: The program and its DLL together (25 min)

1. Import `ex1.exe` (stripped) into the same project as `vault.dll` (stripped). Find `main` from "Door code: ".
2. Find the call to `vault_open`: an imported function, called through the IAT. Link the import to the DLL as in step 2 above, and double-click it to land in the DLL.
3. In the stripped `vault.dll`, find `DllMain` from the entry point, rename it, and rename the table it fills.
4. Work out the door code from the table and the check, and type it into `ex1.exe`.
5. In x64dbg, tick **DLL Entry** in the event settings, restart `ex1.exe`, and stop in `vault.dll`'s `DllMain`. Step over the loop and look at the table in the dump.

**Write down:** where the table lives (section and RVA in the DLL), its six bytes after `DllMain`, and the code.

### Exercise 26.3: The function found by a hash (35 min)

After the door code, `ex1` asks for a seal number. It is the return value of one of `vault.dll`'s functions, which `ex1` finds without `GetProcAddress`.

1. In `ex1.exe`, after the door check, find the call with `GetModuleHandleA` and a constant. Rename the function it calls `find_export`.
2. Read `find_export`: follow the loads from the module base to the export directory, and name each field it reads, with the table in [The export table](#the-export-table).
3. Find the function it calls on each name, and read its loop. Which hash is it?
4. **Predict first:** before you compute anything, write down which of the three unused exports you think the constant names, and why you can't tell yet.
5. Hash the five export names: with the Atlas's **Export name hashes** tool, or in Python:

   ```bash
   python -c "
   def h(s):
       x = 0
       for c in s.encode():
           x = ((x >> 13) | (x << 19)) & 0xffffffff
           x = (x + c) & 0xffffffff
       return x
   for n in ['vault_name', 'vault_open', 'vault_seal_amber', 'vault_seal_cobalt', 'vault_seal_ivory']:
       print(n, hex(h(n)))"
   ```

6. Find the export whose hash matches the constant, read what it returns, and run `ex1.exe` with the door code and that number.
7. Record the lookup in the Atlas's **Resolved at runtime** part: the DLL, "name hash", the constant and the function.

**Write down:** the hash algorithm, the constant, the function it names, and the seal number.

**Why it matters.** The import table said `ex1` used two functions of `vault.dll`; it used three. Whenever a program's imports look too small for what it does, look for `GetProcAddress`, or for a loop that reads `[base+0x3c]`.

### Exercise 26.4: Watch the lookup in x64dbg (15 min)

1. Set a breakpoint on the `call` of the hash function inside `find_export`'s loop, and run `ex1.exe` with the right door code.
2. Each time it stops, RCX points at an export name: follow it in the dump. Step over the call (F8) and read EAX.
3. Compare each EAX with your hash list. On which name does the loop stop?
4. Step out of `find_export` and check that RAX is the address of the function you chose, in `vault.dll` (the Symbols tab helps).

**Write down:** the names in the order the loop sees them, and the address `find_export` returns.

## In the Note Atlas

From this chapter, **Read the file** on a DLL fills in the **Exports** part: each export's ordinal, name (or "(no name)"), RVA and forwarder. Add what each one does as you learn it. The **Resolved at runtime** part records each function a program finds while it runs: the DLL, how it is found (by name, by ordinal, by hash or by a name built at runtime), the name, ordinal or hash, where the pointer is stored, and what it turns out to be. Both appear in the **Address map**.

On the Tools page, **Export name hashes** hashes a list of names with ROR 13, djb2, FNV-1a or sdbm, and finds the one a constant stands for.

## Labs

Two labs put this chapter to work. Build them with `make ch26`; each program needs its DLL in the same folder.

### Lab 26A: The greenhouse's nutrient code (40 min)

**Program:** `bin/ch26/greenhouse.exe`, with `greenhouse.dll`.

A greenhouse controller doses plant food by a plan that changes with the season. Today is day 42, and the dosing pump wants a nutrient code before it will run. The plans are in a library the controller loads when it starts.

**Goal:** find the nutrient code that prints "Nutrient mix accepted".

**Hand in:** the exports of `greenhouse.dll`, the two `GetProcAddress` calls and what each asks for, the formula of the one that decides, and the code.

<details><summary>Hint 1</summary>

`main` calls `LoadLibraryA` with the DLL's name, then `GetProcAddress` twice. Read the second argument of each: one is a string, one is a small number.

</details>

<details><summary>Hint 2</summary>

A small number in RDX is an ordinal. Open `greenhouse.dll`'s exports in PE-bear or the Atlas: one export has no name. Which ordinal is it, and what is its RVA?

</details>

<details><summary>Hint 3</summary>

Go to that RVA in the DLL in Ghidra (it is labelled `Ordinal_3`) and read the formula. The program passes today's day number to it.

</details>

<details><summary>Hint 4</summary>

The formula uses an integer division; work it out for day 42 with `/` dropping the remainder, then take the result modulo 1000. The program prints the watering plan before it asks: use it to check that you have the right day.

</details>

**Done when** `greenhouse.exe` prints "Nutrient mix accepted: dosing pump on."

### Lab 26B: The radio station's night shift (50 min)

**Program:** `bin/ch26/radio.exe`, with `radio.dll`.

A community radio station's night-shift console tunes the transmitter. Its strings mention no library and no function, but it still finds its tuner. Tonight's volunteer needs to know the frequency it expects.

**Goal:** find the frequency that prints "On air: night shift started.".

Record it in the Note Atlas, with the function in **Resolved at runtime**.

<details><summary>Hint 1</summary>

The DLL's name and the function's name are both built while the program runs. Read how, or let x64dbg show you: a breakpoint on `GetProcAddress` stops with the finished name in RDX. Then check what the DLL does when it loads.

</details>

**Done when** `radio.exe` prints "On air: night shift started."

## Check yourself

1. How do you tell from the headers that a PE file is a DLL?
2. A DLL exports 10 functions but has only 8 names. How are the other two called?
3. An address-table entry in an export directory points inside the export directory itself. What is it?
4. `GetProcAddress` is called with `mov edx, 0x5`. What is the program asking for?
5. Why can reading an exported function alone give you a wrong answer?
6. A program's imports are `GetModuleHandleA` and a few C runtime functions, but it opens files. Where do you look?
7. You find a loop with `ror eax, 0xd` and `add eax, ecx` over a string, and a compare with `0x7c0dfcaa`. What do you do next?
8. What does a breakpoint on `GetProcAddress` in x64dbg show you that the static strings don't?

<details><summary>Answers</summary>

1. The file header's Characteristics has bit 0x2000 set; PE-bear and Detect It Easy say DLL. Usually it also has an export directory (data directory 0).
2. By ordinal: `GetProcAddress(module, (LPCSTR)n)` with a number, or an import by ordinal (the top bit set in the importer's lookup table). PE-bear lists them with no name.
3. A forwarder: a string such as `NTDLL.RtlAllocateHeap` naming the DLL and function that really implement it. The loader follows it.
4. The function with ordinal 5 in that module. Look it up in the DLL's export table.
5. Because `DllMain` runs first, when the DLL loads, and can set up data the function uses, like `vault.dll`'s table. In the file that data may still be zero.
6. For run-time linking: `GetProcAddress` and `LoadLibraryA`, or, if those are missing too, a loop that walks a module's export table (`[base+0x3c]`, then `+0x88`) and compares name hashes.
7. Identify the hash (rotate right by 13, then add: the ROR 13 hash), hash the export names of the DLL the loop walks, and find the one that gives 0x7c0dfcaa. Check the start value and whether names are upper-cased first. (It is `GetProcAddress`.)
8. The finished name or ordinal in RDX, even when the program built or decoded it, and with Ctrl+F9 and F8, the address it got back in RAX.

</details>

## Beyond this chapter

These challenges are extra credit. Hints and expected results are in [lab/solutions/ch26/extra-credit.md](../../lab/solutions/ch26/extra-credit.md).

Never edit the files in `lab/ch26`. For challenges that change a program, copy its sources to a scratch folder first.

### 1. Forwarders in kernel32 (★)

**Goal:** list `kernel32.dll`'s exports (from `C:\Windows\System32`) with `objdump -p` or PE-bear, and find three that are forwarders.

**Hand in:** the three exports and where each forwards to, and why you think Windows does this.

### 2. Who loads what (★★)

**Goal:** run `radio.exe` under Process Monitor with a filter on its name, and find the moment it loads `radio.dll`. Then do the same for `ex1.exe` and `vault.dll`.

**Hand in:** for each, the events around the DLL's load (the paths Windows tried) and whether it happened before or after the program printed its first line.

### 3. Your own hashed import (★★★)

**Goal:** in a scratch copy of `ex1_vault.c`, replace the call to `GetModuleHandleA` with a lookup by hash in `kernel32.dll`'s exports (you can find `kernel32.dll` with `GetModuleHandleA` once, for this exercise). Pick the function, compute its hash, and check it with the Atlas.

**Hand in:** the function you chose, its hash, and a run that shows the lookup works.

## Answer key

Try each exercise for at least 15 minutes before you look here. Export names and ordinals are fixed by the sources; RVAs depend on your build.

| Exercise | Hint | Answer |
| --- | --- | --- |
| 26.1 exports | Names are sorted alphabetically | `vault.dll`, base 1: 1 `vault_name`, 2 `vault_open`, 3 `vault_seal_amber`, 4 `vault_seal_cobalt`, 5 `vault_seal_ivory`. `ex1` imports `vault_name` and `vault_open` |
| 26.1 DllMain | On reason 1 it fills 8 bytes | `table[i] = i * 37 + 11` (low byte), for i = 0 to 7: 11, 48, 85, 122, 159, 196, ... |
| 26.2 door code | `vault_open` wants 6 characters, each `'A' + table[i] % 26` | `LWHSDO`: 11 % 26 = 11 (L), 48 % 26 = 22 (W), 85 % 26 = 7 (H), 122 % 26 = 18 (S), 159 % 26 = 3 (D), 196 % 26 = 14 (O). With the table still zero you get `AAAAAA`, which fails |
| 26.3 hash | `ror` by 13, then add each character, from 0 | ROR 13 of the export names: `vault_seal_amber` 0x7f4b5829, `vault_seal_cobalt` 0xc11c19cf, `vault_seal_ivory` 0x91b3db70. The constant is `0xc11c19cf` |
| 26.3 seal | The matching export returns a constant | `vault_seal_cobalt` returns 7342. Input: `LWHSDO`, then `7342`: "Vault open and sealed." |
| 26.4 | The loop walks the names in table order | `vault_name`, `vault_open`, `vault_seal_amber`, `vault_seal_cobalt`, then it stops; RAX is `vault.dll`'s base plus `vault_seal_cobalt`'s RVA |
| Lab 26A | Ordinal 3 has no name | `GetProcAddress` asks for ordinal 3 and for `plan_water`. Ordinal 3 is `(day * 7 + day / 3 * 11 + 205) % 1000`: for day 42, 294 + 154 + 205 = 653. Code `653`. [walkthrough](../../lab/solutions/ch26/labs.md#lab-26a-the-greenhouses-nutrient-code) |
| Lab 26B | `radio.dll`'s `DllMain` sets an offset | The DLL name is built as "rad" + "io.dll", the function name `tune` is decoded with XOR 0x5a, and `tune(2)` returns the band's 1012 plus the offset 7 that `DllMain` sets: `1019`. `tune_legacy` (1012) is a decoy. [walkthrough](../../lab/solutions/ch26/labs.md#lab-26b-the-radio-stations-night-shift) |

## Key takeaways

A study guide for this chapter. Read it before you move on, and come back to it when a later chapter builds on this one.

### What's important

- **A DLL is a PE file with exports.** The DLL bit (0x2000) in Characteristics, an export directory, and an entry point that calls `DllMain`.
- **`DllMain` runs when the DLL loads.** With the reason in EDX (1 for process attach), before any export is called. It can set up data the exports rely on.
- **The export table.** Names (sorted), a parallel table of 2-byte indexes, and the address table indexed by them; ordinal = Base + index. Some exports have no name; some forward to another DLL.
- **Load-time and run-time linking.** Imports in the import table, loaded before `main`; or `LoadLibraryA` and `GetProcAddress` while the program runs, with the address stored and called through a pointer.
- **By name, by ordinal, or by a built name.** `GetProcAddress`'s second argument is a string or a small number; a name built or decoded at runtime hides from the strings search but not from a breakpoint.
- **API hashing walks the export table itself.** `[base+0x3c]`, `[nt+0x88]`, the name, ordinal and address tables, a hash loop and a compare with a constant. The names never appear in the file.
- **Imports can understate what a program does.** When they look too small, look for `GetProcAddress` and export-table walks.

### What's useful

- **Read exports.** PE-bear's Exports, `objdump -p dll`, or the Atlas's Read the file on the DLL.
- **Follow a run-time call.** Find each `GetProcAddress`, its module and its second argument; rename the stored pointer after the function and give it a function-pointer type.
- **Break on the APIs.** `bp LoadLibraryA` and `bp GetProcAddress` in x64dbg's command line; read RCX and RDX, then Ctrl+F9, F8 for the result.
- **Stop on DLL events.** x64dbg's Events settings: DLL Load and DLL Entry (`DllMain`).
- **Name a hash.** Identify the algorithm from its loop (rotate 13 and add; multiply by 33; XOR and multiply by 0x01000193), then hash all the DLL's export names: Python, or the Atlas's **Export name hashes** tool.
- **Analyze program and DLL together.** Import both into one Ghidra project and link the external program, so imported functions open in the DLL.
- **Watch the loading.** Process Monitor shows each DLL load and the paths Windows tried; Process Explorer's DLL view lists what a running program has loaded.

### The context

This chapter completes the PE format of [Chapter 25](25-the-pe-format-and-the-loader.md) with exports, and reuses its idea that code can run before you expect it: `DllMain` here, TLS callbacks there. It builds on the IAT of [Chapter 6](06-a-program-in-memory.md#imports-and-the-iat) and the XOR strings of [Chapter 3](03-numbers-bytes-and-text.md#xor). Later chapters rely on it: packers rebuild imports with `GetProcAddress`, obfuscated code hides its API calls behind hashes, and anti-debugging tricks find their functions the same way.

**If you remember one thing:** the import table is a claim, not the whole truth: look for `GetProcAddress` and for loops that read `[base+0x3c]`.

[Chapter 27](27-32-bit-code.md) turns to 32-bit code: PE32 files, the x86 registers, the cdecl, stdcall and fastcall conventions, and x32dbg.

Next: [Chapter 27: 32-bit code](27-32-bit-code.md)
