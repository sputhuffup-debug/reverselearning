# Chapter 21: Bit flags, enums and equates

`ex1`'s `flags` field in [Chapter 19](19-structs-arrays-and-pointers.md) held three yes-or-no settings in one byte. Real records do this all the time, and they keep states, such as a user's role, as enums. The compiled code keeps only the numbers. This chapter shows how flags, packed fields and enums look in assembly, then puts the names back with Ghidra's enums and equates.

File formats, network protocols and Windows APIs are full of flag words and packed fields, so this reading comes up in almost every real program. The chapter ends the data-structures block with a blind checkpoint that uses everything from Chapters 19 to 21.

**Time:** about 2 hours (30 minutes reading, 1.5 hours hands-on), plus about 1 hour 45 minutes of [labs](#labs). **Before this chapter:** [Chapter 20](20-structs-in-x64dbg-and-type-archives.md). **Programs:** `lab/ch21`, built with `make ch21`.

## Why am I learning this?

A file header's flags word or a Windows API's options argument packs many yes-or-no settings into one integer. The compiled code shows only lines such as `and eax, 0xfffffffb` or `shr eax, 12`. Without the patterns, those lines are noise. With them, you can say which options a check needs and which bits a function changes.

Enums are the same problem in another form. A user's role or a device's state becomes a small number in the code. Naming those numbers in Ghidra turns `case 2:` into `case BLUE:`, and the rest of the function becomes readable.

**New terms:** [bit flag](../glossary.md#bit-flag), [mask](../glossary.md#mask), [packed field](../glossary.md#packed-field), [enum](../glossary.md#enum), [equate](../glossary.md#equate), [magic constant](../glossary.md#magic-constant)

By the end of this chapter you can:

1. Read bit flags, packed fields and enums, and name them in Ghidra with enums and equates.
2. Solve an unseen program on your own in the checkpoint.

## Warm-up

Two questions on earlier chapters that this one builds on. Answer them from memory before you look anything up: the effort of recalling is what makes it stick, and a miss shows you what to look back at first. [How to study with this course](../how-to-study.md) explains why.

<details><summary>Quiz: How many bytes does a plain `[rcx+8]` read in x64dbg's expressions?</summary>

Answer: 8

Without a size prefix it reads 8 bytes, so a small field picks up its neighbours. Prefixes such as `dword:` read less. Look back: [Chapter 20](20-structs-in-x64dbg-and-type-archives.md).

</details>

<details><summary>Quiz: What is `0x0C` in binary?</summary>

Answer: 0b1100
Answer: 1100

Each hex digit is four bits: C is 1100. Bit flags are much easier to read in binary, which this chapter needs. Look back: [Chapter 3](03-numbers-bytes-and-text.md).

</details>

## Build the practice programs

This chapter's source is in the repo's `lab/ch21` folder. As before, don't reread it once it's compiled.

[**ex4\_flags.c**](../../lab/ch21/ex4_flags.c): a staff badge that packs bit flags, an enum and other fields into one access code

The build also makes `smartlock.exe` and `comics.exe` for the [Labs](#labs), and `checkpoint.exe`, the program for the [Checkpoint](#checkpoint) at the end of the chapter. Its source is in the solutions folder. Don't open it, and don't run the program until the checkpoint.

In the Devkit shell, in the repo's `lab` folder, run:

```bash
make ch21     # builds bin/ch21/ex4.exe, smartlock.exe, comics.exe and checkpoint.exe
```

The build uses `-O0 -s`, as in Chapter 19. Run `ex4` once with a wrong answer; it asks for an access code in hex. Then close the `.c` file.

## Bit flags

A flags field packs several yes-or-no settings into one integer, one bit each. Each flag is a constant with a single bit set: 0x01, 0x02, 0x04, 0x08 and so on. Chapter 19's part record has one: `flags` at offset 0x10.

```c
#define FLAG_TRACKED  0x01    /* bit 0 */
#define FLAG_FRAGILE  0x02    /* bit 1 */
#define FLAG_RESERVED 0x04    /* bit 2 */
```

Four operations cover almost every use: OR sets a bit, AND tests it, AND with the inverted mask clears it, and XOR toggles it. The assembly is MinGW GCC's at `-O0`, after the field has been loaded into EAX.

| C | What it does | Assembly |
| --- | --- | --- |
| `f \|= 0x04` | Set bit 2, leave the others | `or eax, 4` |
| `if (f & 0x04)` | Test bit 2 | `and eax, 4`, then `test eax, eax` and `je` or `jne` |
| `f &= ~0x04` | Clear bit 2, leave the others | `and eax, 0xfffffffb`, which is -5 as a signed number |
| `f ^= 0x10` | Toggle bit 4: set it if clear, clear it if set | `xor eax, 0x10` |

![A flags byte through or, and, and with an inverted mask, and xor](../images/bit-ops.svg)

At `-O0` GCC tests a bit with `and eax, 8`, then `test eax, eax`. Optimized code tests a bit in one instruction: `test al, 8`, then `je` or `jne`. `test` ANDs without storing the result, so ZF is 1 when the bit is clear.

A test of bit 7 in a byte is often `test al, al`, then `js` or `jns`, because bit 7 is the sign bit.

**Clearing shows an inverted mask.** `~0x04` is every bit except bit 2. So the constant in the code is `0xfffffffb`, or `0xfb` for a byte. Likewise `and eax, 0x7f` clears bit 7 of a byte. Flip the bits back to see which flag is being cleared.

**Testing a combination.** `(f & (0x01 | 0x04)) == 0x01` asks two things at once: bit 0 set and bit 2 clear. It compiles to `and eax, 5` then `cmp eax, 1`. The mask says which bits matter; the compared value says what each must be.

<details><summary>Quiz: Which bit does `and eax, 0xfffffffb` clear?</summary>

- [ ] Bit 0 (0x1)
- [x] Bit 2 (0x4)
- [ ] Bit 3 (0x8)

Clearing uses an inverted mask: flip 0xfffffffb and you get 0x00000004, bit 2.

</details>

## Packed fields: masks and shifts

Several small fields can share one integer. A shift right moves a field down to bit 0, and an AND with a mask cuts off what is above it.

```c
unsigned int rgb = 0x00c08040;
unsigned int green = (rgb >> 8) & 0xff;   /* 0x80 */
```

```nasm
mov     eax, dword ptr [rbp-0x4]    ; rgb
shr     eax, 8                      ; move bits 8-15 down to 0-7
and     eax, 0xff                   ; keep 8 bits: green
```

So a `shr` followed by an `and` pulls a field out of a larger value. The shift count is the field's lowest bit, and the mask gives its width: `0xff` is 8 bits, `0xf` is 4, `0x1` is 1.

Write each field down as a bit range, such as "bits 8 to 11". Building a value goes the other way, with `shl` and `or`: shift each field into place and combine them.

<details><summary>Quiz: `shr eax, 8` followed by `and eax, 0xf` extracts which bits?</summary>

- [x] Bits 8 to 11
- [ ] Bits 0 to 7
- [ ] Bits 8 to 15

The shift says where the field starts (bit 8) and the mask its width (0xf is 4 bits).

</details>

## Enums

A C `enum` gives names to integer constants. Unless the code says otherwise, the first is 0 and each next one is 1 higher.

```c
enum color { RED, GREEN, BLUE };     /* RED = 0, GREEN = 1, BLUE = 2 */
```

The compiled code holds only the numbers. GCC and MSVC store an enum as a 4-byte `int` on Windows x64, so an enum field looks exactly like an `int` field.

The clues are in the use. An enum field is only compared with a few small constants, used as a `switch` value, or used to index a table of names.

GCC treats an enum with no negative values as unsigned. So a range check on it uses `ja` or `jbe`, not `jg` or `jle`.

**A switch over an enum.** Enum values are usually small and consecutive, which is what a jump table needs. So a `switch` with one case per value often becomes a jump table: a bounds check, a lookup and `jmp rax`. See the jump tables in [Chapter 15](15-branches-loops-and-switches.md).

<details><summary>Quiz: You want names for every value a field can hold, such as a user's role. Enum or equate?</summary>

- [x] An enum
- [ ] An equate

An enum is a type: applied to the field, it names every value wherever the field is used. An equate names one constant at the places you choose.

</details>

## Magic constants

Some constants tell you what the code is doing before you read it.

- **A single bit**, such as 0x40 or 0x80: a flag. All bits but one, such as `0xffffffbf`: clearing that flag.
- **Runs of ones**, such as 0xf, 0xff, 0xffff: a mask that keeps the low 4, 8 or 16 bits.
- **Printable bytes.** `mov dword ptr [rax], 0x6c6c6568` writes "hell": read the bytes little-endian, `68 65 6c 6c`. GCC copies short string literals this way, with `mov` of an immediate, and file signatures look the same. Ghidra can show a constant as characters from its right-click menu.
- **Famous values**, such as 0xdeadbeef or the start values of a hash. Searching the web for the constant often names the algorithm. A later chapter on crypto relies on this.

## Names for numbers in Ghidra (15 min)

1. **Enums.** In the Data Type Manager, right-click the program's archive → New → Enum; it sits next to Structure. The Enum Editor has one row per name and value.
   Set the enum's size to the size of the field it describes: 1 for a byte of flags, 4 for a C enum.
2. **Applying an enum.** Apply it like any type: Ctrl+L on a variable in the decompiler, or type its name in a row of the Structure Editor. The decompiler then shows names, such as `case COLOR_RED:` or `flags & FLAG_FRAGILE`.
3. **Equates.** In the Listing, put the cursor on a constant operand and press `E` (Set Equate), or right-click it → Set Equate. Type a name. The Listing then shows the name in place of that constant.
   The dialog can apply the name to this one place or to more uses of the same value. Choose this one place unless you are sure every use means the same thing.
4. **Constants as text.** Right-click a constant in the Listing and choose a character form from the conversion options. Use it on immediates that might be short strings or signatures.

**Enum or equate?** An enum is a type: it names every value a variable or field can hold, wherever the type is applied. An equate names one constant at the places you choose. Use an enum for a field's values and an equate for a lone magic number.

These steps are also in the Data types table of the [Ghidra reference](../ghidra-reference.md). In x64dbg, a watch such as `byte:[[rbp-0x10]+0x10]&4` shows one flag bit: it is 0 while the bit is clear ([x64dbg reference](../x64dbg-reference.md), Watching values).

### Exercise 21.1: Open ex4's vault (30 min)

`ex4` checks a staff badge. You type one access code in hex. The program unpacks it into a small struct, changes the flags by the badge's level, and opens the vault for one exact combination.

1. Import and analyze `ex4.exe`. Find `main` from "Vault door open." and rename it.
2. `main` reads your code with `sscanf` and `%x`, clears a local with `memset`, then passes your number and the local's address to a function. Rename it `decode`.
   The local is a struct. The `memset` size is its size.
3. In `decode`, find each `shr` and `and` pair and the store that follows it. Write down each field's bit range in your code, and the offset and width of the store.
   One field has no shift: an `and` with `0xff`, or a plain byte store, keeps the low 8 bits.
4. Build a structure `badge` with the size from step 2, and retype `decode`'s second parameter as `badge *`. Auto Create Structure works here too.
5. `decode` returns true only if two fields pass. One is compared with a constant; show it as characters and give it an equate (`E`), such as `SITE_TAG`. The other has an unsigned range check: that is the enum field.
6. Open the function `main` calls next with the same struct. It is a `switch` on the enum field. For each case, note what it does to the flags byte: OR, AND, AND with an inverted mask, or XOR.
   Each case also writes a short string into the struct, as an immediate. Read it as text to name that enum value.
7. Create an enum `level` of 4 bytes with the names from step 6. Create a 1-byte enum `perms` with one name per bit the code uses. Apply both to the struct's fields in the Structure Editor.
   The `switch` should now show `case` labels by name. Note how the decompiler now shows a bit test in `main`.
8. Back in `main`, read the checks after the `switch`. Work out the value each field must have at the end. Then undo the `switch`'s change to get the value you must type.
9. Build the access code from your bit ranges, in hex, and run `ex4.exe` with it.

**Write down:** the struct layout, each field's bit range in the access code, the enum values, and the vault code.

**Check yourself as you go.** The program prints the zone and the level name before its checks. If the name is not the one you aimed for, your level bits are in the wrong place.

**Stretch goal:** In x64dbg, break just after the call to the `switch` function and read the flags byte in the dump. Check that the case changed it the way you predicted.

## Checkpoint

Each block of chapters ends with a blind checkpoint: an unseen program, solved on your own, without its source. It shows you which skills from Chapters 19 to 21 you can use without a guide. Treat it as practice for the course's final capstone, not as a test.

**Time:** about 45 minutes. **Program:** `bin/ch21/checkpoint.exe`, built with `make ch21`. Its source is in the solutions folder; don't open it.

**Method.** Work the way [Chapter 2](02-approaching-an-unknown-program.md) describes. Start a fresh copy of the [analysis notes template](../templates/analysis-notes.md) and fill it in as you go, not at the end.

**The task.** `checkpoint.exe` asks for a lead crate and a load weight. Find the pair it accepts. It uses only material from Chapters 19 to 21: an array of records, bit flags, an enum and a linked list.

1. Run it once with any numbers and note everything it prints. Write the question you are answering at the top of your notes.
2. Find `main` from a string, and list the functions it calls before the prompts.
3. Recover the record: its stride, then each field's offset, size and use. Build it in Ghidra and apply it to the data.
4. Work out what each flag test and each change to the flags does. Name the bits with an enum if it helps.
5. Write down your prediction, with the reason for each number, before you type anything.
6. Check it: run the program, or follow the records in x64dbg if your prediction fails.

**Deliverable:** your notes in the template, with the record layout, what each function does, the answer, and one open question. If you are stuck after 30 minutes, write down where and what you would try next. That is a result too.

Then compare with the model write-up in [lab/solutions/ch21/checkpoint.md](../../lab/solutions/ch21/checkpoint.md). Compare your structs from Chapters 19 to 21 with [structs.h](../../lab/solutions/ch19/structs.h) too.

Keep your checkpoint notes with the rest of your notes for Chapters 19 to 21. Before you close Ghidra, save each program and `warehouse.gdt`.

## In the Note Atlas

The **Enums and flags** part records named values: an enum (one value) or a set of flags (bits). Type a value under **Decode a value** to see its names, with any bits you haven't named yet. **Copy as C** gives Ghidra the definition, so its Listing shows the names (Equates). The **Flag and enum decoder** on the Tools page does the same for names you paste.

## Labs

Two labs put this chapter to work on new programs. Build them with `make ch21`.

### Lab 21A: The smart lock's fob code (45 min)

**Program:** `bin/ch21/smartlock.exe`.

A neighbour's smart lock lost its pairing after a power cut, and the front door won't open. The lock takes a fob code in hex. It unpacks the code into a door number, a mode, a user slot and a permission word, lets the mode change the permissions, then decides. Their fob was set up in night mode.

**Goal:** find the fob code that prints "Front door unlocked.", and name every number in Ghidra on the way.

**Hand in:** each field's bit range, the `mode` enum, a `perms` enum with one name per bit the code uses, one equate, and the fob code.

Keep your notes in the Note Atlas (`Atlas.cmd`) with guided analysis on; the bit fields belong in your evidence.

<details><summary>Hint 1</summary>

Find `main` from "Front door unlocked.". It reads your code with `%x`, clears a small local with `memset`, and passes both to a function. That function's `shr` and `and` pairs give you the fields, as in Exercise 21.1.

</details>

<details><summary>Hint 2</summary>

One field is compared with a constant: give that constant an equate such as `DOOR_ID`. The `ja` after another field's compare marks the enum; `main` prints its name from a table of strings, which names each value for you.

</details>

<details><summary>Hint 3</summary>

The user slot is checked against a constant bitmap: the code shifts the bitmap right by the slot and tests bit 0. Write the bitmap in binary to see which slot is enrolled.

</details>

<details><summary>Hint 4</summary>

The mode function is a `switch`. Note what each case does to the permission word. One case may show `xor ah, 2`: AH is bits 8 to 15 of AX, so that flips bit 9 (0x200).

</details>

<details><summary>Hint 5</summary>

Read the checks after the `switch` from top to bottom: a sign test, a mode compare, a mask with a compare, then an exact compare. Work out the permission word the last check needs, then undo your mode's change to get the word you type.

</details>

**Done when** `smartlock.exe` prints "Front door unlocked." for your code, and the decompiler shows the mode `switch` with names instead of numbers.

### Lab 21B: The comic shop's showcase (60 min)

**Program:** `bin/ch21/comics.exe`.

A comic shop's collection index picks one issue for the window showcase every week, and shows its appraised value. This week the screen froze before it printed the pick. The owner needs the catalog number and the value to label the window.

**Goal:** find the showcase pick and its value. Each issue packs a grade, an era and a set of flags into one word; this combines the records from [Chapter 19](19-structs-arrays-and-pointers.md), the jump tables from [Chapter 15](15-branches-loops-and-switches.md) and this chapter's flags and enums.

Record it in the Note Atlas (`Atlas.cmd`) as a new program, with the record layout and your enums.

<details><summary>Hint 1</summary>

Build the record and two enums first, then let the decompiler do the reading. The issue that looks most valuable is not always one the showcase accepts.

</details>

<details><summary>Hint 2</summary>

The appraisal adds a bonus for one flag and half again for another. Apply them in the order the code does.

</details>

**Done when** `comics.exe` prints "Showcase approved:" with the title and value.

## Check yourself

1. A byte of flags holds 0x0b. What does it hold after `flags &= ~0x02`? Does `test al, 4` on the result set ZF?
2. Code reads a 4-byte field, runs `shr eax, 4` then `and eax, 7`, and later compares the result with `ja`. What are the field's bits, and what kind of value might it be?
3. Which bit does `and eax, 0xffffffbf` clear?
4. `and eax, 6` is followed by `cmp eax, 2`. Which bits must be set and which clear for the comparison to be equal?
5. A constant is a lone count passed to one function. Would you name it with an enum or an equate?

<details><summary>Answers</summary>

1. 0x09: `~0x02` is 0xfd, and 0x0b & 0xfd = 0x09. Bit 2 (0x04) is clear in 0x09, so `test` gives 0 and ZF is 1.
2. Bits 4 to 6: the shift moves them down and the mask keeps 3 bits, values 0 to 7. An unsigned value with few possible values, compared with `ja`, is often an enum.
3. Bit 6 (0x40). Flipping 0xffffffbf gives 0x00000040.
4. Bit 1 (0x02) must be set and bit 2 (0x04) clear. The other bits don't matter.
5. An equate. It is one magic number, not a value a variable or field holds.

</details>

## Beyond this chapter

These challenges are extra credit. Do them once you've checked your answers, because they reuse the sources and the answer key. Hints and expected results are in [lab/solutions/ch21/extra-credit.md](../../lab/solutions/ch21/extra-credit.md).

### Challenge 1: Name the part flags in every program (★★)

- **Goal:** replace the raw flag numbers in `ex1` and `ex3` with names, using one enum shared through `warehouse.gdt` from [Chapter 20](20-structs-in-x64dbg-and-type-archives.md).
- **What to do:** In `warehouse.gdt`, create a 1-byte enum `item_flags` with one name per bit that `ex1` and `ex3` test. Make it the type of `item.flags`, commit it, and update both programs from the archive. Then set an equate on one constant that the enum doesn't cover, such as the entry count that `main` passes to `find_item`.
- **What to check:** how the decompiler shows each flag test before and after. Look also at catalog entries whose flags combine two bits. Note one case where the equate is clearer than an enum, and one where it isn't.

## Answer key

Try each exercise for at least 15 minutes before you look here. Offsets are for Windows x64 and don't depend on the compiler version; addresses do, so they're left out. The full recovered structs are in [lab/solutions/ch19/structs.h](../../lab/solutions/ch19/structs.h).

| Exercise | Hint | Answer |
| --- | --- | --- |
| 21.1 layout | `memset` clears 0x14 bytes | `ushort site` 0x00, `byte perms` 0x02, `byte zone` 0x03, `level` (4-byte enum) 0x04, `char role[12]` 0x08–0x13. The longest role written is 11 bytes, so 11 or 12 fits |
| 21.1 code | `decode` shifts by 16, 12 and 8, and masks with 0xf | Site in bits 16–31, zone in 12–15, level in 8–11, permissions in 0–7. The site must be 0x5744 ("WD") and the level at most 4 (`ja`) |
| 21.1 levels | The cases write "visitor", "staff", "supervisor", "manager", "auditor" | 0 visitor: `perms &= 0x01`. 1 staff: `\|= 0x01`. 2 supervisor: `\|= 0x03`. 3 manager: `&= 0x7f`, clearing 0x80. 4 auditor: `^= 0x10` |
| 21.1 checks | Bit 0x80 must be clear (`test al, al`, `jns`) and bit 0x08 set | Then zone 7, level 4 (auditor) and permissions exactly 0x1c |
| 21.1 answer | The auditor's XOR flips 0x10, so you type 0x1c ^ 0x10 | Permissions 0x0c; access code `5744740C` |
| Lab 21A | Night mode toggles the pet door bit (0x200), so you type 0x211 ^ 0x200 | Door 0xD7 (bits 24–31), mode 2 night (20–23), slot 5 (16–19), permissions 0x0011: fob code `D7250011` ([walkthrough](../../lab/solutions/ch21/labs.md#lab-21a-the-smart-locks-fob-code)) |
| Lab 21B | The torn and the restored issues fail the mask test | Catalog `1212` ("Night Lantern #1"), value `2295` ([walkthrough](../../lab/solutions/ch21/labs.md#lab-21b-the-comic-shops-showcase)) |
| Checkpoint | Work it blind first | The answer, the recovered record and a model write-up are in [lab/solutions/ch21/checkpoint.md](../../lab/solutions/ch21/checkpoint.md) |

## Key takeaways

A study guide for this chapter. Read it before you move on, and come back to it when a later chapter builds on this one.

### What's important

- **Bit flags.** A flags field packs yes-or-no settings into one integer, one bit each. Each flag constant has a single bit set: 0x01, 0x02, 0x04 and so on.
- **Four bit operations.** OR sets a bit, AND tests it, AND with the inverted mask clears it, and XOR toggles it. Almost every use of a flag is one of these.
- **Clearing shows an inverted mask.** A constant such as `0xfffffffb` is every bit except one. Flip the bits back to see which flag is being cleared.
- **Testing a combination.** In `and eax, 5` then `cmp eax, 1`, the mask says which bits matter. The compared value says what each of them must be.
- **Packed fields.** A `shr` followed by an `and` pulls a field out of a larger value. The shift count is the field's lowest bit, and the mask gives its width.
- **Enums are only numbers in the code.** GCC and MSVC store an enum as a 4-byte `int`. You spot one by its use: a few small constants, a `switch` or an index into a table of names.
- **Enums with no negative values are unsigned.** Their range checks use `ja` or `jbe`, and a `switch` over them often becomes a jump table.
- **Enum or equate.** An enum is a type that names every value a field can hold. An equate names one constant at the places you choose.

### What's useful

- **Read a bit test.** At `-O0` GCC writes `and eax, 8`, then `test eax, eax`; optimized code writes `test al, 8`. ZF is 1 when the bit is clear, and bit 7 is often tested with `test al, al` and `js` or `jns`.
- **Write packed fields as bit ranges.** Note each field as "bits 8 to 11" or similar. Building a value goes the other way, with `shl` and `or`.
- **Recognize magic constants.** A single bit is a flag, a run of ones such as `0xff` is a mask, and printable bytes read little-endian may be text. Searching the web for a famous value often names the algorithm.
- **Create an enum.** In the Data Type Manager, right-click the program's archive → New → Enum. Set its size to the field's size: 1 for a byte of flags, 4 for a C enum.
- **Set an equate.** In the Listing, put the cursor on a constant and press `E`. Apply it to this one place unless you are sure every use means the same thing.
- **Show a constant as text.** Right-click a constant in the Listing and choose a character form. Use it on immediates that might be short strings or signatures.
- **Watch one flag in x64dbg.** A watch such as `byte:[[rbp-0x10]+0x10]&4` shows a single bit. It is 0 while the bit is clear.

### The context

This chapter names the `flags` field from [Chapter 19](19-structs-arrays-and-pointers.md), can add an enum to the archive from [Chapter 20](20-structs-in-x64dbg-and-type-archives.md), and closes their block with a checkpoint worked by the method from [Chapter 2](02-approaching-an-unknown-program.md). It relies on the bits and XOR from [Chapter 3](03-numbers-bytes-and-text.md), the flags and conditional jumps from [Chapter 4](04-registers-flags-and-jumps.md), and the jump tables from [Chapter 15](15-branches-loops-and-switches.md). File formats, network protocols and Windows APIs are full of flag words and packed fields, so this reading comes up in almost every real program. Next, [Chapter 22](22-just-enough-java.md) and [Chapter 23](23-ghidra-scripting.md) turn to scripting, and Chapter 30, on algorithms and crypto, relies on magic constants.

**If you remember one thing:** the mask says which bits matter, the shift says where a field starts, and the compared value says what it must be.

The next two chapters turn to scripting. [Chapter 22](22-just-enough-java.md) teaches the Java you need, and [Chapter 23](23-ghidra-scripting.md) writes your first Ghidra scripts with the Script Manager and the `GhidraScript` API. They walk functions, strings and references in the programs from Chapters 7 to 21, and end with a script that decodes Chapter 9's `ex3` key, built one step at a time.

Next: [Chapter 22: Just enough Java](22-just-enough-java.md)
