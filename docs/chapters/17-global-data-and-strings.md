# Chapter 17: Global data and strings

Globals live in the program's data sections, not on the stack. They hold what a program remembers between calls: settings, counters, state and tables. A global's cross-references list every function that reads or changes it, so finding one global often leads you to every piece of code that matters.

This chapter shows how code reaches globals and how string loops and tables of strings look in the Listing. It also shows how to turn raw bytes into a named array of pointers. You recover a passphrase from a word table and an order table, and meet Ghidra's Function Call Trees.

**Time:** about 1 hour (20 minutes reading, 40 minutes hands-on), plus about 1 hour 20 minutes of labs. **Before this chapter:** [Chapter 16](16-recursion.md); sections and where variables live from [Chapter 6](06-a-program-in-memory.md). **Programs:** `lab/ch17`, built with `make ch17`.

## Why am I learning this?

Passwords, settings, counters and lookup tables usually live in global data, not on the stack. A global stays at one address for the whole run, and Ghidra lists every instruction that reads or writes it. So one interesting global, such as a try counter or a word list, leads you to the code that uses it. A global that holds the program's current mode also lets you draw its logic as a state machine.

Strings matter in the same way. A table of string pointers looks like random bytes until you recognize it. Once you name it as an array, you can see which entries the program picks and in what order.

**New terms:** [state machine](../glossary.md#state-machine), [pointer table](../glossary.md#pointer-table), [string loop](../glossary.md#string-loop)

By the end of the chapter you can:

1. Find global variables, tables of pointers and strings, and see which code uses them.
2. Tell a global from a local at a glance, and name the section each global lives in.

The worked examples follow the conventions in [How to read the worked examples](15-branches-loops-and-switches.md#how-to-read-the-worked-examples).

## Warm-up

Two questions on earlier chapters that this one builds on. Answer them from memory before you look anything up: the effort of recalling is what makes it stick, and a miss shows you what to look back at first. [How to study with this course](../how-to-study.md) explains why.

<details><summary>Quiz: What does `cmp edx, eax` followed by `cmovge eax, edx` compute?</summary>

- [x] The larger of the two (a max)
- [ ] The smaller of the two
- [ ] Their difference

`cmovge` moves EDX into EAX only when EDX ≥ EAX, so EAX ends up with the larger value, without a jump. Look back: [Chapter 16](16-recursion.md).

</details>

<details><summary>Quiz: Which section holds the code and is marked R X (read and execute)?</summary>

- [x] `.text`
- [ ] `.data`
- [ ] `.rdata`

`.text` holds code. `.data` holds initialized globals and `.rdata` constants and string literals; neither is executable. Look back: [Chapter 6](06-a-program-in-memory.md).

</details>

## Build the practice program

[**ex4\_phrase.c**](../../lab/ch17/ex4_phrase.c): a passphrase made of words from a global table. Don't read the source until you have finished with the tools.

The build also makes two programs for the [Labs](#labs), `playlist.exe` and `departures.exe`. Leave them until you get there.

In the Devkit shell (`RE-Portable\Devkit.cmd`, which starts in the repo's `lab` folder), run:

```bash
make ch17     # builds bin/ch17/ex4.exe, playlist.exe and departures.exe
```

It is built with `-O0` and `-s`, like the earlier programs. Run `bin/ch17/ex4.exe` once with a wrong answer; it gives you three tries. Write down what it prints: the exercise starts by finding `main` from one of those messages.

## Where globals live and how code reaches them

Initialized globals go in `.data`, constants and string literals in `.rdata`, and zeroed globals in `.bss`. [Chapter 6](06-a-program-in-memory.md) covers the sections and where each kind of variable lives.

In the Listing, code reaches a global with an address relative to RIP, such as `[rip+0x2e85]`, and Ghidra shows the target as a `DAT_` label. [Chapter 5](05-reading-assembly.md) explains RIP-relative addressing.

### Worked example: a state machine driven by a global

```c
enum { IDLE, RUNNING, DONE };
static int state;          /* starts at 0: .bss */
static int retries = 3;    /* has a value: .data */

int pump(int event) {
    switch (state) {
    case IDLE:
        if (event == 1) state = RUNNING;
        break;
    case RUNNING:
        if (event == 2) state = DONE;
        else if (event == 3 && --retries == 0) state = DONE;
        break;
    }
    return state;
}
```

```text
globals: G1 (.bss, starts 0), G2 (.data, starts 3)
pump(event):
    G1 == 0:  event 1 -> G1 = 1
    G1 == 1:  event 2 -> G1 = 2
              event 3 -> G2--, and if G2 == 0 -> G1 = 2
    return G1
states: 0 --1--> 1 --2--> 2     (or three 3s from 1 -> 2)
```

```nasm
pump:
    push rbp
    mov  rbp, rsp
    mov  dword ptr [rbp+0x10], ecx    ; event
    mov  eax, dword ptr [rip+state]   ; Ghidra: [DAT_...] in .bss
    test eax, eax
    je   .Lidle                       ; case IDLE (0)
    cmp  eax, 1
    je   .Lrunning                    ; case RUNNING (1)
    jmp  .Lend                        ; any other state: nothing to do
.Lidle:
    cmp  dword ptr [rbp+0x10], 1      ; event == 1 ?
    jne  .Lend
    mov  dword ptr [rip+state], 1     ; state = RUNNING
    jmp  .Lend
.Lrunning:
    cmp  dword ptr [rbp+0x10], 2
    jne  .Lnot2
    mov  dword ptr [rip+state], 2     ; state = DONE
    jmp  .Lend
.Lnot2:
    cmp  dword ptr [rbp+0x10], 3
    jne  .Lend
    mov  eax, dword ptr [rip+retries] ; --retries: load, subtract, store
    sub  eax, 1
    mov  dword ptr [rip+retries], eax
    mov  eax, dword ptr [rip+retries]
    test eax, eax
    jne  .Lend
    mov  dword ptr [rip+state], 2     ; out of retries: DONE
.Lend:
    mov  eax, dword ptr [rip+state]   ; return state
    pop  rbp
    ret
```

The switch on `state` has two cases, so it is a short compare chain, not a table. Every access to a global is RIP-relative, so it has no RBP in it. That is how you tell a global from a local at a glance.

Draw the states as boxes and the writes as arrows, as in the pseudo-code. The same kind of drawing helps in [Exercise 15.1](15-branches-loops-and-switches.md#exercise-151-map-the-menu-in-ex1-25-min).

<details><summary>Quiz: How does x86-64 code usually reach a global variable?</summary>

- [ ] By its absolute address
- [x] Relative to RIP
- [ ] Relative to RSP

Most loads and stores of globals are `[rip+offset]`, which works wherever the image is loaded. Ghidra shows the target address and its label.

</details>

<details><summary>Quiz: A global with a start value that the program can change, such as `int level = 3;`, lives in...</summary>

- [x] `.data`
- [ ] `.rdata`
- [ ] `.bss`

`.data` holds changeable globals with a start value, `.bss` those that start at zero, and `.rdata` constants and strings.

</details>

## Strings in the Listing

String loops read one byte at a time with `movzx eax, byte ptr [...]` and stop on `test al, al`, the zero terminator. A pointer that is advanced with `add qword ptr [...], 1` walks the string itself. Calls such as `strcmp`, `strtok` and `tolower` keep their names in a stripped program, because they are imports.

A table of strings is an array of pointers, read with a scale of 8, such as `qword ptr [rdx+rax*8]`. [Chapter 19](19-structs-arrays-and-pointers.md) comes back to C strings and arrays of strings in more depth.

### Worked example: a string loop

```c
int count_char(const char *s, char c) {
    int n = 0;
    while (*s) {
        if (*s == c) n++;
        s++;
    }
    return n;
}
```

```text
count_char(s, c):              s is char*, c is a byte
    n = 0
    while byte [s] != 0:
        if byte [s] == c: n++
        s = s + 1
    return n
```

```nasm
    mov  dword ptr [rbp-0x4], 0       ; n = 0
    jmp  .Lcond                       ; while: test first
.Lbody:
    mov  rax, qword ptr [rbp+0x10]    ; s
    movzx eax, byte ptr [rax]         ; *s
    cmp  byte ptr [rbp+0x18], al      ; c == *s ?
    jne  .Lskip
    add  dword ptr [rbp-0x4], 1       ; n++
.Lskip:
    add  qword ptr [rbp+0x10], 1      ; s++: the pointer itself moves
.Lcond:
    mov  rax, qword ptr [rbp+0x10]
    movzx eax, byte ptr [rax]         ; *s
    test al, al                       ; the terminator?
    jne  .Lbody                       ; no: back edge
```

The `char` argument arrived in DL and was saved as a single byte at `[rbp+0x18]`. The loop has no counter at all; the pointer is the counter. The decompiler may show it as a `for` or a `while`; both are right.

<details><summary>Quiz: A table of 8-byte values in `.rdata`, each pointing at a string, is most likely...</summary>

- [x] an array of string pointers, such as `const char *names[]`
- [ ] a jump table
- [ ] the import address table

Each entry is an address of a string, so the code that indexes the table picks a string by number. A jump table holds addresses of code, and the IAT lives in `.idata`.

</details>

## Exercise 17.1: Recover the passphrase table in ex4 (35 min)

1. Import and analyze `ex4.exe`. In Defined Strings, find the eight words that look like a word list. Find `main` from "Passphrase accepted.".
2. With the cursor in `main`, open Window → Function Call Trees. It shows Incoming Calls (who calls `main`) and Outgoing Calls (what `main` calls). List the functions it calls. Rename them as you work out what each does. One changes your input, one splits it, one compares a single word.
3. In the function that compares one word, find the two globals it reads. One is a table of pointers to the words, the other a table of small numbers.
4. Go to the pointer table. Press `P` on the first entry to make it a pointer, then `[` to make an array of eight. Rename it `words`.
5. Go to the table of numbers, make it an array of four integers, and rename it `order`.
6. Find the other globals `main` uses. One counts something down; one is the buffer your input is read into. Note which section each is in from the Memory Map.

**Write down:** the passphrase, the character that separates its words, and whether case matters.

**What you should see.** In the compare function, one table is read with a scale of 4 and the other with a scale of 8. The scale tells you which is which. When one table read feeds the address of another, read the expression from the inside out.

**Common mistakes.** The order of the words in Defined Strings is the order they are stored, not the order of the passphrase. Another trap is calling the pointer table a string: before you press `P`, its bytes look like gibberish, because they are little-endian addresses. The Listing's left margin and the Memory Map both tell you a global's section; the "In Ghidra" section of [Chapter 6](06-a-program-in-memory.md) lists the clues.

## In the Note Atlas

The **Addresses** part has kinds for this chapter's data: *global*, *string table*, *pointer table* and *table*. On the **Tools** page, **Table index and address** works out where entry *i* of a table is, or which entry an address falls in.

## Labs

Two labs put this chapter to work on new programs. Build them with `make ch17`.

### Lab 17A: The midnight set (35 min)

**Program:** `bin/ch17/playlist.exe`, from [labA\_playlist.c](../../lab/ch17/labA_playlist.c). Don't read the source until you have finished.

A late-night radio station takes requests through a phone dial. Each caller turns the dial a few clicks, and the station plays whatever song the dial lands on. The station manager wants the three songs of the midnight set to play in the right order, but nobody remembers which turns give them.

**Goal:** find the three turns of the dial (0 to 9 each) that play the midnight set.

**Hand in:** the three turns, the section of each global the program uses, and the formula that turns the dial position into a song.

Keep your notes in the Note Atlas (`Atlas.cmd`) with guided analysis on.

<details><summary>Hint 1</summary>

Find `main` from "Midnight set complete." in Defined Strings. Open Function Call Trees on it: besides the library functions, `main` calls two small functions of its own. Each turn of the dial goes to the first, and the second returns a song.

</details>

<details><summary>Hint 2</summary>

List the globals the two functions read and write. One starts with a value, one starts at zero, and two are tables. Check each one's section in the Memory Map: here the tables sit in a different section from the table in `ex4`. Ask yourself why.

</details>

<details><summary>Hint 3</summary>

Both functions take a remainder by 10, written with `imul` by `0x66666667` and a shift, as in [Chapter 15](15-branches-loops-and-switches.md#loops-in-the-listing-and-in-x64dbg). Write each function as one line of C before you go on.

</details>

<details><summary>Hint 4</summary>

`main` compares the song it gets with an entry of the song table, chosen through a small `int` table at the number of songs played so far. Read that `int` table first: it is the set list. Then work out, for each song, which dial position picks it, and what turn gets you there from where the dial is.

</details>

**Done when:** `playlist.exe` prints `Midnight set complete.` after your three turns.

### Lab 17B: The departure board (45 min)

**Program:** `bin/ch17/departures.exe`, from [labB\_departures.c](../../lab/ch17/labB_departures.c). Don't read the source until you have finished.

An airport's departure board has a small service keypad. Technicians use a short key sequence to show a test card and confirm they are in service mode. The board accepts at most six key presses, and the only person who knew the sequence has retired.

**Goal:** find a key sequence of six presses or fewer that makes the board report service mode with the test card on screen. This lab combines this chapter's globals with the jump tables of [Chapter 15](15-branches-loops-and-switches.md).

**Done when:** `departures.exe` prints `Technician mode verified.`

Keep your notes in the Note Atlas (`Atlas.cmd`) with guided analysis on.

<details><summary>Hint 1</summary>

Each key goes through a `switch` that changes one of four globals. Draw them as a state machine, as in the worked example: what each key does to each global, and what each global starts at.

</details>

<details><summary>Hint 2</summary>

Find which entry of the screen table is the test card. Then work backwards from the index formula and the service-mode condition to the moves you need.

</details>

## Check yourself

1. How can you tell a global from a local in the Listing at a glance?
2. A global `static int retries = 3;` and a global `static int state;`: which section holds each?
3. A function reads `dword ptr [rdx+rax*4]` from one global and `qword ptr [rcx+rax*8]` from another. Which one is likely a table of pointers?
4. Why does `strcmp` keep its name in a stripped program?
5. In a string loop, what does `test al, al` followed by `jne` back up test for?

<details><summary>Answers</summary>

1. A global is reached RIP-relative, such as `[rip+0x2e85]`, and Ghidra shows a `DAT_` label. A local is an offset from RBP (or RSP).
2. `retries` has a starting value, so it is in `.data`. `state` starts at zero, so it is in `.bss`.
3. The one read with a scale of 8: each pointer is 8 bytes. The scale of 4 fits an `int` table.
4. It is an import from `msvcrt.dll`, and the import table keeps the names the loader needs.
5. Whether the byte just read is the zero terminator. The loop goes on while it isn't.

</details>

## Beyond this chapter

Extra credit, outside the chapter's time. Each challenge uses `ex4` or a copy you change and rebuild. Hints and expected results are in [lab/solutions/ch17/extra-credit.md](../../lab/solutions/ch17/extra-credit.md); try each one first.

Put each changed copy in a folder of your own, outside the repo, and build it from the Devkit shell with the Makefile's flags (`-O0 -s -Wall`). Never edit the files in `lab/ch17`; CI checks them.

### 1. Moving the word table (★)

**Goal:** see how `const` decides where a global lives.

Copy `ex4_phrase.c` and add `const` so the word table becomes `const char *const words[]` and the order table `const int order[]`. Rebuild it and find both tables again.

**What to check:** compare the section of each table, and of the strings, in the Memory Map of both builds. Does the code that reads them change?

### 2. Read ex4's globals at runtime (★)

**Goal:** read `ex4`'s word table from x64dbg's command line while the program runs.

1. Open `ex4.exe` in x64dbg and find the `strcmp` call in the word-compare function.
2. Set a breakpoint on it and run. Enter `aaa-bbb-ccc-ddd`.
3. When it stops, follow RCX and RDX in the dump. One is the current word from your input, the other the word it must match.
4. Use the command line to read the tables directly. Work out the address of `words` from Ghidra and the image base. Then type expressions such as `[address+8*5]` to get the pointer for entry 5, and `dump` that pointer.
5. Enter the passphrase you found and check that it is accepted.

**What to check:** which register holds the expected word, and what is the first one? Which expression reads entry 5 of `words`?

**What you should see.** The breakpoint stops once per word until a compare fails, so a wrong first word gives one stop per try. `[address]` reads 8 bytes, which is exactly one pointer; reading a 4-byte table entry needs `dword:[address]`. The address from step 4 changes every run, because of ASLR; the "In x64dbg" section of [Chapter 6](06-a-program-in-memory.md) shows where to find the base.

## Answer key

Try the exercise for at least 15 minutes before you look here. Addresses depend on your compiler, so they're left out. The checks CI runs are in [lab/solutions/ch17/checks.psd1](../../lab/solutions/ch17/checks.psd1).

Hints and answers for the challenges in [Beyond this chapter](#beyond-this-chapter) are in [lab/solutions/ch17/extra-credit.md](../../lab/solutions/ch17/extra-credit.md).

| Exercise | Hint | Answer |
| --- | --- | --- |
| 17.1 | The order table holds indexes into the word table | `order` is {5, 2, 7, 0}, so the passphrase is `meadow-falcon-tundra-amber`. Words are separated by `-`. Case doesn't matter, because the input is made lower case first |
| 17.1 globals | Check each `DAT_` address against the Memory Map | The word table, `order` and the try counter (starts at 3) are in `.data`; the input buffer is in `.bss`; the words themselves are in `.rdata` |
| Lab 17A | The song is `songs[(dial * 3 + 1) % 10]`, and the dial starts at 3 | Turn `6`, then `2`, then `5`. The song table and the set list are `const`, so they are in `.rdata`; the dial is in `.data` and the play count in `.bss`. [walkthrough](../../lab/solutions/ch17/labs.md#lab-17a-the-midnight-set) |
| Lab 17B | Key `5` sets service mode only when the row is 3 | `252` is the shortest sequence: row 3, service on, then row 2 of page 1, the test card. [walkthrough](../../lab/solutions/ch17/labs.md#lab-17b-the-departure-board) |

## Key takeaways

A study guide for this chapter. Read it before you move on, and come back to it when a later chapter builds on this one.

### What's important

- **Globals live in data sections.** Initialized globals go in `.data`, constants and string literals in `.rdata`, and zeroed globals in `.bss`. They hold what a program remembers between calls.
- **A global is reached RIP-relative.** Code reads it as `[rip+...]`, and Ghidra shows a `DAT_` label. A local is an offset from RBP or RSP, so the register tells you which is which at a glance.
- **A global's references lead to the code that matters.** Its cross-references list every function that reads or changes it. One global can lead you to every piece of code that uses a setting, counter or state.
- **A global can drive a state machine.** Each value of the global is a state, and each write is a move to another. Draw the states as boxes and the writes as arrows.
- **The shape of a string loop.** It reads one byte at a time with `movzx eax, byte ptr [...]` and stops on `test al, al`, the zero terminator. When the pointer moves with `add qword ptr [...], 1`, the pointer is the counter.
- **The scale tells a table's type.** A table of strings is an array of pointers, read with a scale of 8, such as `qword ptr [rdx+rax*8]`. A scale of 4 fits an `int` table.
- **Imports keep their names.** `strcmp`, `strtok` and `tolower` keep their names in a stripped program, because the import table holds the names the loader needs.
- **Stored order is not used order.** Defined Strings lists words in the order they are stored. The order the program uses them comes from the code and its tables.

### What's useful

- **Make a pointer table.** Press `P` on the first entry to make it a pointer, then `[` to make an array, and rename it. Before you do, its bytes look like gibberish, because they are little-endian addresses.
- **Name the section.** The Listing's left margin and the Memory Map both tell you which section a global is in.
- **Open Function Call Trees on `main`.** Window → Function Call Trees lists what `main` calls under Outgoing Calls. Rename each function as you work out what it does.
- **Read nested table reads from the inside out.** When one table read feeds the address of another, start with the inner read. The scale of each read tells you which table it is.
- **Read tables at runtime.** In x64dbg's Command box, `[address+8*5]` reads the pointer for entry 5, and `dword:[address]` reads a 4-byte entry. The address changes every run because of ASLR, so work it out from the image base.

### The context

This chapter builds on the sections from [Chapter 6](06-a-program-in-memory.md), RIP-relative addressing from [Chapter 5](05-reading-assembly.md), and the loops and Function Call Trees from [Chapter 15](15-branches-loops-and-switches.md) and [Chapter 16](16-recursion.md). Settings, counters, state and tables are often the fastest way into a program, because their references point at the code that uses them. [Chapter 18](18-wide-strings-and-command-line-arguments.md) turns this string loop into a wide-string loop, and [Chapter 19](19-structs-arrays-and-pointers.md) comes back to strings and arrays of strings in more depth.

**If you remember one thing:** a global is reached RIP-relative, and its cross-references show you every function that uses it.

Next: [Chapter 18: Wide strings and command-line arguments](18-wide-strings-and-command-line-arguments.md)
