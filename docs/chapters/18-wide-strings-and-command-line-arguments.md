# Chapter 18: Wide strings and command-line arguments

So far every program has read its input from the keyboard, as 8-bit text. Real Windows programs often do neither: they keep their text as UTF-16, and they take their options on the command line. This chapter teaches both, and ends Part 4 with a checkpoint: a program you solve without its source.

Windows' own functions work in UTF-16, so most Windows code does too. Search such a program for 8-bit strings only and you miss most of its text. Miss its arguments, and a tool that prints nothing when double-clicked looks broken.

**Time:** about 2 hours (30 minutes reading, 1.5 hours hands-on, including the 45-minute checkpoint), plus about 1.25 hours of labs. **Before this chapter:** [Chapter 17](17-global-data-and-strings.md); the calling convention from [Chapter 10](10-the-stack-and-calling-convention.md). **Programs:** `lab/ch18`, built with `make ch18`.

## Why am I learning this?

Most Windows programs keep their text as UTF-16, because Windows' own functions use it. Search such a program for 8-bit strings only, and you miss most of its messages. Its loops look different too: they read 2 bytes at a time. Once you can spot wide text, those strings and loops become readable again.

Many tools also take their input on the command line rather than the keyboard. Run one without arguments and it may print nothing, or only a usage line. Knowing where `argc` and `argv` arrive lets you find each check on the arguments. Knowing where Windows keeps the command line lets you set it and read it in x64dbg.

**New terms:** [UTF-16](../glossary.md#utf-16), [A and W functions](../glossary.md#a-and-w-functions), [ANSI code page](../glossary.md#ansi-code-page), [PEB](../glossary.md#peb), [process parameters](../glossary.md#process-parameters), [argc and argv](../glossary.md#argc-and-argv), [wmain](../glossary.md#wmain)

By the end of the chapter you can:

1. Read UTF-16 strings in both tools, and tell the A and W versions of a Windows function apart.
2. Find where a program's command-line arguments arrive, and run it with arguments in x64dbg.
3. Solve an unseen program on your own and write it up.

The worked example follows the conventions in [How to read the worked examples](15-branches-loops-and-switches.md#how-to-read-the-worked-examples).

## Warm-up

Two questions on earlier chapters that this one builds on. Answer them from memory before you look anything up: the effort of recalling is what makes it stick, and a miss shows you what to look back at first. [How to study with this course](../how-to-study.md) explains why.

<details><summary>Quiz: A loop over a string ends on `test al, al`. What is it looking for?</summary>

- [x] The terminating zero byte
- [ ] A space
- [ ] The letter `a`

`test al, al` sets ZF when AL is 0, and a C string ends with a 0 byte. This chapter shows the wide version of the same loop. Look back: [Chapter 17](17-global-data-and-strings.md).

</details>

<details><summary>Quiz: What is the ASCII code of the digit `0`, in hex?</summary>

Answer: 0x30
Answer: 48

The digits `0` to `9` are 0x30 to 0x39. Subtracting 0x30 turns a digit character into its value, which you will see in code that parses arguments. Look back: [Chapter 3](03-numbers-bytes-and-text.md).

</details>

## Build the practice programs

[**ex5\_wide.c**](../../lab/ch18/ex5_wide.c): a badge reader that takes a name and a code on its command line, as wide strings. Don't read the source until you have finished with the tools.

In the Devkit shell (`RE-Portable\Devkit.cmd`, which starts in the repo's `lab` folder), run:

```bash
make ch18     # builds bin/ch18/ex5.exe, checkpoint.exe, kiosk.exe and feeder.exe
```

All are built with `-O0` and `-s`. `ex5` and `kiosk` also get `-municode`, which [wmain](#wmain-wide-arguments) explains.

The build also makes `checkpoint.exe`, the program for the [Checkpoint](#checkpoint). Its source is with the spoilers, so don't look for it, and don't open the program until then.

`kiosk.exe` and `feeder.exe` are for the [Labs](#labs), after the checkpoint. Leave them until you get there.

`ex5` reads nothing from the keyboard: run it once with no arguments, and once as `bin/ch18/ex5.exe alice 1234`. Write down what it prints each time.

## Wide text (UTF-16)

ASCII has room for 128 characters, too few for most of the world's languages. Windows itself stores text as **UTF-16**, where each character is a 16-bit number. Text in English and most European languages takes exactly 2 bytes per character.

### wchar\_t and L"..."

In C on Windows, one UTF-16 character has the type `wchar_t`, which is 2 bytes. A **wide string** is an array of them ended by a 2-byte zero. On Linux `wchar_t` is 4 bytes, so don't carry byte counts over from there.

A wide string literal has an `L` in front of the quotes: `L"Door code"`. It is stored in little-endian order, like any 2-byte value. For ASCII characters the high byte is zero, so every other byte in the dump is `00`:

```text
0000000140004000  44 00 6F 00 6F 00 72 00 20 00 63 00 6F 00 64 00  D.o.o.r. .c.o.d.
0000000140004010  65 00 00 00 4F 00 4B 00 00 00 00 00 00 00 00 00  e...O.K.........
```

`L"Door code"` has 9 characters, so it takes 18 bytes, plus 2 for the terminator `00 00` at `0x140004012`. `L"OK"` starts at `0x140004014`. A wide string of n characters always takes 2n + 2 bytes, and the text column shows a dot between every pair of letters.

!["OK" as a 3-byte C string and L"OK" as a 6-byte wide string](../images/ascii-utf16.svg)

### The wide C functions

`wcslen`, `wcscmp`, `wcscpy` and `wprintf` are the `wchar_t` twins of `strlen`, `strcmp`, `strcpy` and `printf`. They are imports from `msvcrt.dll`, so they keep their names in a stripped program. `wcslen` counts characters, not bytes.

Handing a wide string to `strlen` is a classic bug: it stops at the first `00` byte, so `L"OK"` has length 1.

### Wide strings in assembly

A loop over a wide string reads 2 bytes at a time, with `movzx eax, word ptr [...]`. The index is doubled before it is added, as in `lea rdx, [rax+rax]`, or a pointer moves on by 2. The end test is `test ax, ax`, and compares use 16-bit registers, such as `cmp ax, 0x23`.

### A and W functions

Windows API functions that take text come in pairs. `CreateFileA` and `MessageBoxA` take 8-bit text in the system's code page, often called ANSI. `CreateFileW` and `MessageBoxW` take UTF-16.

Windows works in UTF-16 inside, so most A functions convert the text and then call their W twin. Most Windows code, Microsoft's own included, calls the W functions directly. Symbol Tree → Imports shows which one a program uses.

In C source the plain name `MessageBox` is a macro: it means `MessageBoxW` when `UNICODE` is defined, and `MessageBoxA` otherwise. The program's imports always show the real name, with its letter.

### Wide strings in the tools

- **In Ghidra**, Defined Strings lists wide strings with the data type `unicode` and shows them as `u"Door code"`. If analysis missed one, put the cursor on its first byte. Press `T` and enter `unicode`.
- **In x64dbg**, the dump's text column shows ASCII by default, so wide text reads `o.p.e.n.`. Right-click the dump and switch the text view to Unicode to read it plainly; the dots then disappear.
- **In triage**, plain `strings` finds only 8-bit text; `strings -el program.exe` finds 16-bit little-endian text instead. FLOSS lists both in one run: its static strings come in an ASCII part and a UTF-16LE part, so a program whose messages are all wide shows them in the second.
- **In a hex editor**, ImHex's Data Inspector reads the bytes at the cursor as a UTF-16 character too, and its search can look for text as UTF-16.

<details><summary>Quiz: How is the wide string `L"Hi"` stored in memory?</summary>

- [ ] `48 69 00`
- [x] `48 00 69 00 00 00`
- [ ] `00 48 00 69 00 00`

UTF-16LE takes 2 bytes per character, low byte first, and ends with a 2-byte zero. In an ASCII view it reads `H.i.`.

</details>

<details><summary>Quiz: `MessageBoxW` takes its text as...</summary>

- [x] UTF-16 (wide) text
- [ ] 8-bit text in the ANSI code page

W functions take UTF-16; their A twins take 8-bit text. The imports show which one a program calls, and so which kind of string to look for.

</details>

## The command line and arguments

When Windows starts a process, it copies the command line into the new process's memory. The environment variables, the current folder and the program's path go with it. They sit in a block called the **process parameters**, which the **PEB** points to.

### Where the command line lives

The **PEB** (Process Environment Block) is Windows' own record of the process, kept in the process's memory. On 64-bit Windows its address is at `gs:[0x60]`. A later chapter on anti-analysis comes back to it, because anti-debugging checks read it too.

Inside the process parameters:

| What | Where (64-bit) | Form |
| --- | --- | --- |
| The process parameters | PEB + `0x20` holds a pointer to them | A Windows structure |
| The command line | Process parameters + `0x70`; its text pointer is at + `0x78` | One UTF-16 string, as typed: `ex5.exe alice 1234` |
| The environment | Process parameters + `0x80` holds a pointer to it | `NAME=value` wide strings one after another, with an extra zero at the end |

The command line is one wide string, program path first; the dump above shows what such a string looks like. `GetCommandLineW` returns a pointer to it, and `GetCommandLineA` an 8-bit copy.

### From the command line to argv

Before `main` runs, MinGW's startup code calls `__getmainargs` in `msvcrt.dll` to split the command line at spaces. Text in double quotes stays one argument. The runtime puts the pieces in an array of pointers and calls `main(argc, argv, envp)`.

```text
argv --> [ argv[0] ][ argv[1] ][ argv[2] ][ NULL ]     8-byte pointers, from the heap
             |          |          '-----> "1234"
             |          '----------------> "alice"
             '---------------------------> "C:\lab\bin\ch18\ex5.exe"
```

`argc` counts the program's name too, so a program run with two arguments sees `argc == 3`. `argv[argc]` is always `NULL`.

### wmain: wide arguments

A program built with GCC's `-municode` starts at `wmain(int argc, wchar_t **argv)` instead of `main`. Its startup code calls `__wgetmainargs`, and every `argv[i]` points at a UTF-16 string. Its imports include `__wgetmainargs`, where a `main` program has `__getmainargs`.

Many programs written for Windows take their arguments this way.

### Where the arguments arrive

`main` and `wmain` are ordinary functions, so the calling convention applies. `argc` arrives in ECX and `argv` in RDX; see the Windows x64 calling convention in [Chapter 10](10-the-stack-and-calling-convention.md). At `-O0`, GCC saves them in their home slots and reads the arguments back from there:

```nasm
mov  dword ptr [rbp+0x10], ecx    ; argc
mov  qword ptr [rbp+0x18], rdx    ; argv
cmp  dword ptr [rbp+0x10], 3      ; argc == 3: two arguments typed?
...
mov  rax, qword ptr [rbp+0x18]    ; argv
add  rax, 8
mov  rax, qword ptr [rax]         ; argv[1]: the first argument
```

`argv[1]` is at `argv + 8` and `argv[2]` at `argv + 0x10`, because each pointer is 8 bytes.

### Arguments in x64dbg

Open the program, and while it waits at the system breakpoint, use File → Change Command Line. Keep the program's path at the start and type the arguments after it. Then press F9.

**Check the command line.** In x64dbg, `peb()` in the Command box gives the PEB's address. Type `dump [[peb()+0x20]+0x78]`: the two offsets are the ones in the table above. The dump then shows the command line the program will split into `argv`.

**Common mistakes.** A wide string handed to `strlen` has length 1, so a check that mixes the two kinds always fails. Arguments are split once, at startup, so changing the command line after `main` has started does nothing. And an `argc` of 3 means two arguments, not three.

### Worked example: a wide string loop and wmain

```c
int count_wide(const wchar_t *s) {
    int n = 0;
    while (s[n] != 0)
        n++;
    return n;
}

int wmain(int argc, wchar_t **argv) {
    if (argc < 2)
        return 2;
    if (wcscmp(argv[1], L"open") == 0)
        return 0;
    return count_wide(argv[1]);
}
```

```text
count_wide(s):                 s points to 2-byte characters (word ptr, index * 2)
    n = 0
    while word [s + n*2] != 0: n++
    return n                   a character count, like wcslen

wmain(argc, argv):             ECX = argc, RDX = argv
    if argc <= 1 -> return 2   no argument typed
    if wcscmp([argv+8], u"open") == 0 -> return 0
    return count_wide([argv+8])
```

```nasm
count_wide:
    mov  qword ptr [rbp+0x10], rcx    ; s
    mov  dword ptr [rbp-0x4], 0       ; n = 0
    jmp  .Lcond                       ; while: test first
.Lbody:
    add  dword ptr [rbp-0x4], 1       ; n++
.Lcond:
    mov  eax, dword ptr [rbp-0x4]
    cdqe
    lea  rdx, [rax+rax]               ; n * 2: each character is 2 bytes
    mov  rax, qword ptr [rbp+0x10]
    add  rax, rdx
    movzx eax, word ptr [rax]         ; s[n], 2 bytes
    test ax, ax                       ; the 2-byte terminator?
    jne  .Lbody

wmain:
    mov  dword ptr [rbp+0x10], ecx    ; argc
    mov  qword ptr [rbp+0x18], rdx    ; argv
    cmp  dword ptr [rbp+0x10], 1      ; "argc < 2" became "argc > 1?"
    jg   .Lhave_arg
    mov  eax, 2
    jmp  .Lend
.Lhave_arg:
    mov  rax, qword ptr [rbp+0x18]    ; argv
    add  rax, 8
    mov  rax, qword ptr [rax]         ; argv[1]
    lea  rdx, [rip+...]               ; u"open" in .rdata
    mov  rcx, rax
    call wcscmp
    test eax, eax
    jne  .Lcount
    mov  eax, 0                       ; matched: return 0
    jmp  .Lend
.Lcount:
    ...                               ; argv[1] again, then call count_wide
```

This is the [string loop from Chapter 17](17-global-data-and-strings.md#worked-example-a-string-loop) with two changes: `word ptr` instead of `byte ptr`, and the index doubled before it is added. Those two details are how you spot wide text in code. The `add rax, 8` followed by a load is `argv[1]`; an `add rax, 0x10` would be `argv[2]`.

<details><summary>Quiz: In `main(int argc, char **argv)`, what is `argv[1]`?</summary>

- [ ] The program's name
- [x] The first argument after the program's name
- [ ] The number of arguments

`argv[0]` is the program's name, `argv[1]` the first real argument, and `argc` counts them all, the name included.

</details>

## Exercise 18.1: Read the badge check in ex5 (20 min)

1. Import and analyze `ex5.exe`. Open Defined Strings and sort by the Data Type column. Note which strings are wide (`unicode`) and which are plain.
2. Find the function that prints "Unknown name." and rename it `wmain`. Find the compare on `argc` and write down how many arguments it expects.
3. Find where `argv[1]` and `argv[2]` are read. Follow `argv[1]` into the function it is passed to.
4. That function loops over a table of pointers to wide strings. Make it an array (`P`, then `[`) and rename it `staff`. Back in `wmain`, find the second table read with the index it returns, and rename it `clearance`.
5. Find the function that builds the expected code. Work out, for one character, how the code character is made from the name character.
6. In Symbol Tree → Imports, find the Windows function `wmain` calls first, and whether it is the A or the W version. Note the text it passes.

**Write down:** each name that is accepted, its code, and the rule that turns a name into a code.

**What you should see.** The code builder reads with `word ptr` and doubles its index, as in the worked example. `0x4EC4EC4F` with `sar edx, 3` is the magic number for dividing by 26, and the `imul` by `0x1a` and `sub` after it make a `%`. GCC folds constants together, so one `sub` may stand for two steps of the C.

[Chapter 15](15-branches-loops-and-switches.md#loops-in-the-listing-and-in-x64dbg) introduced division by a constant.

**If you get stuck.** Work out the code for one name on paper, one character at a time. Then check one character against the Listing by following the arithmetic with a real value. The decompiler shows the same rule as one line of C, which is a good check once you have your own.

## Exercise 18.2: Run ex5 with arguments in x64dbg (10 min)

1. Open `ex5.exe` in x64dbg. At the system breakpoint, use File → Change Command Line and add a name you found and the code `AAAAA` after the path.
2. Type `dump [[peb()+0x20]+0x78]` in the Command box. Read the command line in the dump, first as ASCII, then with the text view switched to Unicode.
3. Find `wmain` from the "Wrong code." string reference and set a breakpoint on its first instruction. Press F9 until it stops there. Read ECX, then follow RDX in the dump and then `argv[1]`.
4. Set a breakpoint on the `call` to `wcscmp` in `wmain`, just before "Wrong code.", and press F9. Follow RCX and RDX in the dump: one is your code, the other the expected one.
5. Open the Log tab and find the text from the Windows function of Exercise 18.1, step 6.
6. Set the command line again with the right code, restart and check that the door opens.

**What you should see.** In step 3, RDX points at an array of 8-byte pointers; the first is the program's path. If you picked a name with too little clearance in step 1, `wcscmp` is never reached; pick another. After a restart (Ctrl+F2), check whether x64dbg kept your command line, and set it again if not.

## Checkpoint

You have 45 minutes for one program you haven't seen, with no source and no hints in this chapter. It needs only what you used in Chapters 15 to 18: a `switch` or loops, wide strings, and command-line arguments. It tells you what you can already do alone, and what to revisit.

**The task.** `bin/ch18/checkpoint.exe` takes one command-line argument. Find an argument that makes it print its success message, and explain why it works.

**Rules.**

- Don't read its source or its answer. Both are in `lab/solutions/ch18`, for afterwards.
- Use Ghidra, x64dbg and your notes from Chapters 7 to 18.
- Work with the method from [Chapter 2](02-approaching-an-unknown-program.md), and record your work in a copy of the [analysis notes template](../templates/analysis-notes.md).
- Stop at 45 minutes, finished or not, and write down where you got to.

**Hand in:** the argument, and notes on how you found it. Say where `main` is, what each check on the argument does, and what data it uses and where that lives. Then say how you confirmed the answer by running the program.

When the time is up, compare your notes with the answer and model write-up in [lab/solutions/ch18/checkpoint.md](../../lab/solutions/ch18/checkpoint.md). Where your notes differ, find which chapter covers the step you missed.

## In the Note Atlas

The **Runs** part gains an **Arguments** column for the command line you used, so each run records exactly how you started the program. The **Text and bytes** tool on the Tools page shows UTF-16 (wide) bytes.

## Labs

Two labs put this chapter to work on new programs. Build them with `make ch18`.

### Lab 18A: The museum kiosk (35 min)

**Program:** `bin/ch18/kiosk.exe`, from [labA\_kiosk.c](../../lab/ch18/labA_kiosk.c). Don't read the source until you have finished.

A museum's visitor kiosk greets people in five languages. In one of them it also plays a recorded tour by the curator, behind a four-digit PIN. The front desk lost the PIN, and the kiosk takes its language and PIN on the command line.

**Goal:** find the language that has the curator's tour, and its PIN.

**Hand in:** the full command line, which of the program's strings are wide, and the rule that turns a welcome text into a PIN.

Keep your notes in the Note Atlas (`Atlas.cmd`) with guided analysis on.

<details><summary>Hint 1</summary>

Run it with no arguments and read the usage line. Then check the imports for `__wgetmainargs`, and sort Defined Strings by the Data Type column. Note which strings are `unicode`.

</details>

<details><summary>Hint 2</summary>

Find `wmain` from "Wrong PIN for the curator's tour." Follow `argv[1]` into the function it is passed to, and make the table it loops over an array of pointers. The index that function returns is used with two more tables in `wmain`.

</details>

<details><summary>Hint 3</summary>

One of those tables holds 4-byte flags; only one entry lets you past the "Standard audio guide" message. The other holds pointers to longer wide texts. The function that gets one of them returns the PIN.

</details>

<details><summary>Hint 4</summary>

The PIN function is a wide-string loop: `word ptr` and a doubled index, as in the worked example. Note what each character is multiplied by before it is added. `imul` by `0x68db8bad`, a `sar`, then `imul` by `0x2710` and a `sub` make a remainder; `0x2710` is 10000.

</details>

<details><summary>Hint 5</summary>

`argv[2]` goes through `wcstol`, the wide twin of `strtol`: it turns text into a number. Compute the PIN with a few lines of Python. One welcome text has a character outside ASCII, so read its 2-byte value from the dump, not from the text column.

</details>

**Done when:** `kiosk.exe <language> <pin>` prints `Curator's tour unlocked.`

### Lab 18B: The cat feeder (40 min)

**Program:** `bin/ch18/feeder.exe`, from [labB\_feeder.c](../../lab/ch18/labB_feeder.c). Don't read the source until you have finished.

A cat café's automatic feeder takes its schedule on the command line: the pet's name, then one meal time per argument. It rejects most schedules with the same message and never says why. Sir Whiskers, the café's oldest cat, needs a new schedule tonight.

**Goal:** work out the feeder's rules for Sir Whiskers, and give it a schedule it saves. This lab combines `argc` and `argv` with the string and `int` tables of [Chapter 17](17-global-data-and-strings.md).

**Done when:** `feeder.exe` prints `Schedule saved for sir whiskers`.

Keep your notes in the Note Atlas (`Atlas.cmd`) with guided analysis on.

<details><summary>Hint 1</summary>

Work out how many arguments the feeder expects for each pet. `argc` counts the program's name too. A name with a space in it must reach the program as one argument.

</details>

<details><summary>Hint 2</summary>

Each meal time goes through a parser. In `main`, find the two time limits as minutes after midnight, and the table, read with the pet's index, that decides how far apart the meals must be.

</details>

## Check yourself

1. A dump shows `4F 00 4B 00 00 00`. What is it, how many bytes does it take, and what does `strlen` return for its address?
2. How many bytes does the wide string `L"badge"` take, terminator included?
3. A program imports `MessageBoxW`. What kind of text does it pass, and what would the A version take?
4. A loop reads `movzx eax, word ptr [rax]` after `lea rdx, [rax+rax]`. What kind of data is it walking?
5. `main` starts with `cmp dword ptr [rbp+0x10], 2` and a `jne` to a usage message. How many arguments must you type, and where in memory is the first one?
6. Which import tells you a program starts at `wmain` rather than `main`?
7. You change the command line in x64dbg after `main` has started. Why does the program not see the new arguments?

<details><summary>Answers</summary>

1. The wide string `L"OK"`: 2 characters, 6 bytes with its 2-byte terminator. `strlen` returns 1, because it stops at the first `00` byte.
2. 12 bytes: 5 characters of 2 bytes each, plus the 2-byte terminator (2n + 2).
3. UTF-16 text. `MessageBoxA` would take 8-bit text in the system's code page (ANSI).
4. A wide (UTF-16) string or another array of 2-byte values: it reads 2 bytes at a time and doubles the index.
5. One. `argc` counts the program's name, so 2 means one argument. `argv` was saved at `[rbp+0x18]`, and the first argument's pointer is 8 bytes into it: `[[rbp+0x18]+8]`.
6. `__wgetmainargs`. A program with a narrow `main` imports `__getmainargs` instead.
7. The runtime splits the command line into `argv` once, at startup, before `main` runs.

</details>

## Beyond this chapter

Extra credit, outside the chapter's time. Hints and expected results are in [lab/solutions/ch18/extra-credit.md](../../lab/solutions/ch18/extra-credit.md); try the challenge first.

Put the changed copy in a folder of your own, outside the repo. Build it from the Devkit shell with the Makefile's flags, for example `gcc -O0 -s -Wall ex5_narrow.c -o ex5_narrow.exe`. Never edit the files in `lab/ch18`; CI checks them.

### 1. ex5 without wide strings (★★)

**Goal:** see exactly what changes in the machine code when the same program uses 8-bit text.

Copy `ex5_wide.c` and make a narrow version. Change `wmain` to `main` and `wchar_t` to `char`, drop every `L` before a quote, and use `strcmp`, `strlen` and `OutputDebugStringA`. Build it without `-municode`, then open both builds side by side in Ghidra.

**What to check:** how do the strings differ in Defined Strings? In the code builder, how do the load, the index and the store change? Which imports change, and what call does the narrow `main` make that `wmain` doesn't?

## Answer key

Try each exercise for at least 15 minutes before you look here. Addresses depend on your compiler, so they're left out. The checks CI runs are in [lab/solutions/ch18/checks.psd1](../../lab/solutions/ch18/checks.psd1).

Hints and answers for the challenge in [Beyond this chapter](#beyond-this-chapter) are in [lab/solutions/ch18/extra-credit.md](../../lab/solutions/ch18/extra-credit.md).

| Exercise | Hint | Answer |
| --- | --- | --- |
| 18.1 | Read the name table and the clearance table at the same index | `argc` must be 3: a name and a code. Clearance must be 3 or more, so only `grace` and `barbara` pass. Each code letter is the name's letter moved 3 places on in the alphabet and made upper case: `(c - 'a' + 3) % 26 + 'A'` |
| 18.1 answer | Pass both on the command line | `ex5.exe grace JUDFH` or `ex5.exe barbara EDUEDUD`. The code is case-sensitive, because it is compared with `wcscmp` |
| 18.1 import | Its name ends in a letter | `OutputDebugStringW`, from `kernel32.dll`, with the wide text "Badge reader started." |
| 18.2 | RCX is the first argument of `wcscmp`, RDX the second | RCX holds your code (`argv[2]`), RDX the expected code, built in a local array on the stack |
| Checkpoint | No hints here | The answer and a model write-up are in [lab/solutions/ch18/checkpoint.md](../../lab/solutions/ch18/checkpoint.md) |
| Lab 18A | The PIN is a weighted sum of the welcome text's UTF-16 values, modulo 10000 | `kiosk.exe francais 8937`. Only French has the curator's tour; its welcome text, "Bienvenue au musée", gives 8937. [walkthrough](../../lab/solutions/ch18/labs.md#lab-18a-the-museum-kiosk) |
| Lab 18B | Sir Whiskers needs 3 meals, 270 minutes apart, between 06:00 and 21:30 | `feeder.exe "sir whiskers" 07:00 11:30 16:00`, or any schedule that keeps those rules. The quotes keep the name one argument. [walkthrough](../../lab/solutions/ch18/labs.md#lab-18b-the-cat-feeder) |

## Update your notes

Add the features from Chapters 15 to 18 to your notes; the [Ghidra reference](../ghidra-reference.md) and [x64dbg reference](../x64dbg-reference.md) list them all. In Ghidra: switch recovery, bookmarks, Listing fields, Function Call Trees and wide strings. In x64dbg: conditional breakpoints, the command line, graph view, the Unicode dump and Change Command Line.

## Key takeaways

A study guide for this chapter. Read it before you move on, and come back to it when a later chapter builds on this one.

### What's important

- **Windows text is UTF-16.** On Windows a `wchar_t` is 2 bytes, and a wide string ends with a 2-byte zero. A wide string of n characters takes 2n + 2 bytes, and ASCII text shows `00` in every other byte.
- **Wide functions and the `strlen` trap.** `wcslen`, `wcscmp`, `wcscpy` and `wprintf` are the wide twins of the C string functions, and `wcslen` counts characters. Handed a wide string, `strlen` stops at the first `00` byte.
- **Wide loops in assembly.** A wide-string loop reads `word ptr`, doubles its index with `lea rdx, [rax+rax]` or moves its pointer by 2, and stops on `test ax, ax`.
- **A and W functions.** A functions such as `MessageBoxA` take 8-bit text in the system's code page, and W functions take UTF-16. The source may say `MessageBox`, but the imports always show the real name with its letter.
- **The command line is one wide string.** Windows stores it in the process parameters, which the PEB points to. `GetCommandLineW` returns it, program path first.
- **The runtime builds `argv` once.** Startup code calls `__getmainargs` to split the command line before `main` runs. `argc` counts the program's name, and `argv[argc]` is `NULL`.
- **`wmain` takes wide arguments.** A program built with `-municode` starts at `wmain`, imports `__wgetmainargs`, and every `argv[i]` points at a UTF-16 string.
- **Arguments follow the calling convention.** `argc` arrives in ECX and `argv` in RDX. `argv[1]` is at `argv + 8` and `argv[2]` at `argv + 0x10`, because each pointer is 8 bytes.

### What's useful

- **Find wide strings in Ghidra.** Sort Defined Strings by the Data Type column: wide strings show as `unicode`, as in `u"Door code"`. If analysis missed one, put the cursor on its first byte, press `T` and enter `unicode`.
- **Check the imports.** Symbol Tree → Imports shows whether a program calls the A or W version, and whether it imports `__getmainargs` or `__wgetmainargs`.
- **Read wide text in x64dbg.** Right-click the dump and switch the text view to Unicode, so `o.p.e.n.` reads plainly.
- **Set the command line.** At the system breakpoint, use File → Change Command Line, keep the program's path first and add the arguments. After a restart (Ctrl+F2), check that x64dbg kept it.
- **See the command line in memory.** Type `dump [[peb()+0x20]+0x78]` in the Command box to show the command line the program will split into `argv`.
- **Quote an argument with a space.** `feeder.exe "sir whiskers" ...` passes the name as one argument. Without the quotes, the runtime splits it in two and `argc` grows by one.
- **Read `argv` at the entry.** Break on the first instruction of `main` or `wmain`, read ECX, then follow RDX in the dump to the array of 8-byte pointers.
- **Work a checkpoint to the clock.** Use the method from Chapter 2 and the [analysis notes template](../templates/analysis-notes.md). Stop at 45 minutes and write down where you got to.

### The context

This chapter turns the byte string loop from [Chapter 17](17-global-data-and-strings.md) into a wide one, and reads `argc` and `argv` with the calling convention from [Chapter 10](10-the-stack-and-calling-convention.md). Windows' own functions work in UTF-16, so a search for 8-bit strings alone misses most of a Windows program's text, and a tool that takes arguments looks broken without them. The checkpoint closes Part 4, which started in [Chapter 15](15-branches-loops-and-switches.md). The PEB comes back in Chapter 32, on anti-debugging and anti-analysis, and [Chapter 19](19-structs-arrays-and-pointers.md) starts Part 5 on data structures.

**If you remember one thing:** check whether a program's text is wide before you search it, and remember that `argv[1]` is the first argument.

Coming next: an inventory program built from structs, arrays of structs and a linked list. You will recover the structs with Ghidra's Data Type Manager and Structure Editor, and share the types between programs. In x64dbg you will follow them through the dump and the Watch view.

Next: [Chapter 19: Structs, arrays and pointers](19-structs-arrays-and-pointers.md)
