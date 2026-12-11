# Chapter 7: First steps in Ghidra

Ghidra reads a program without running it (static analysis). It turns machine code into readable assembly and C-like pseudocode, and lets you rename things as you work out what they do. In this chapter you load a program, let Ghidra analyze it, and find the code that matters using strings and cross-references.

You then read decompiled code and rename and retype it until it reads like source. These are the first moves on any real target, from a crackme to a malware sample. Chapters 8 and 9 add the debugger and then put both tools together on a harder program.

**Time:** about 2 hours 15 minutes (25 minutes reading, 1 hour 50 minutes hands-on), plus about 1.25 hours of labs. **Before this chapter:** [Chapter 2](02-approaching-an-unknown-program.md) for the method and the notes template, and Chapters [3](03-numbers-bytes-and-text.md) to [6](06-a-program-in-memory.md) for numbers, registers, assembly and memory. **Programs:** `lab/ch07`, built with `make ch07`.

## Why am I learning this?

Ghidra is where most of your time on a program goes. It shows the whole program at once, without running it. Strings and cross-references take you from a message to the code that decides it. The decompiler turns that code into C-like pseudocode you can read.

Without these moves, a stripped program is thousands of unnamed functions. With them, you can find the one check that matters, rename it until it reads like source, and rebuild an algorithm well enough to write a keygen.

**New terms:** [decompiler](../glossary.md#decompiler), [pseudocode](../glossary.md#pseudocode), [XREF](../glossary.md#xref), [CodeBrowser](../glossary.md#codebrowser), [Listing](../glossary.md#listing), [Defined Strings](../glossary.md#defined-strings), [Function Graph](../glossary.md#function-graph), [keygen](../glossary.md#keygen)

## Warm-up

Two questions on earlier chapters that this one builds on. Answer them from memory before you look anything up: the effort of recalling is what makes it stick, and a miss shows you what to look back at first. [How to study with this course](../how-to-study.md) explains why.

<details><summary>Quiz: MinGW's image base is `0x140000000`. What is the offset of the address `0x140001450`, in hex?</summary>

Answer: 0x1450

Offset = address − image base = 0x1450. The offset stays the same in Ghidra, in x64dbg and on every run. Look back: [Chapter 6](06-a-program-in-memory.md).

</details>

<details><summary>Quiz: `lea rcx, [rip+0x2bd9]` comes right before `call puts`. What is in RCX?</summary>

- [x] The address of a string
- [ ] The first 8 bytes of a string
- [ ] A value read from memory

`lea` reads no memory: it puts the address itself in RCX, the first argument. `puts` then gets a pointer to the text. Look back: [Chapter 5](05-reading-assembly.md).

</details>

## What you need

- The portable kit from [Chapter 1](01-setting-up-the-lab.md): Ghidra, its JDK, x64dbg, and the w64devkit GCC toolchain with `make`.
- A copy of the course repo. Its `lab/ch07` folder holds this chapter's two practice programs.
- Basic C. Chapters 3 to 6 taught the assembly you need; **Background** lines below point to the section behind a step. Open one when a step doesn't make sense.

Work in your Windows VM, with a snapshot taken before you start, and roll back if anything gets messy. Only analyze the practice programs in this course; real malware comes much later, on an isolated network. Keep notes as you go: every address you find, what it does, and how you found it.

Start a copy of the [notes template](../templates/analysis-notes.md) from Chapter 2 for each program. The checkpoint at the end of [Chapter 9](09-capstone-solve-and-patch-ex3.md) uses it too.

Around each set of numbered steps you will find why it matters, what you should see, and common mistakes. **Another example** sections apply the same technique to a different small program, so they give nothing away.

## Build the practice programs (15 min)

Chapters 7 to 9 use three programs that get harder in turn. The first has a hardcoded password, the second works out a serial number from a name, and the third hides its key behind an anti-debugging check. This chapter uses the first two; the third waits for Chapter 9.

Don't reread a source once it's compiled; the aim is to recover it with the tools.

[**ex1\_password.c**](../../lab/ch07/ex1_password.c): a password stored as plain text

[**ex2\_serial.c**](../../lab/ch07/ex2_serial.c): the serial is calculated from the name

**Compile** with `make`. Open `RE-Portable\Devkit.cmd`; its shell starts in the repo's `lab` folder. Then run:

```bash
make ch07     # builds bin/ch07/ex1.exe and ex2.exe, and the labs' cinema.exe and skilift.exe
make clean    # deletes them
```

The `.c` files stay where they are; only the executables go into `bin/ch07`. Plain `make` builds every chapter's programs at once. The Makefile compiles with `-O0`, which keeps the code close to the source. It also passes `-s`, which strips the function names so you have to recover them yourself.

After you change a source, run `make` again; it rebuilds only what changed.

Run `ex1` and `ex2` once each with a wrong answer so you know what failure looks like. Then close the `.c` files and leave them closed until the answer key.

**Why it matters.** The `-s` flag gives you what a real stripped program gives you: no function names, only imports and strings.

**What you should see.** `make ch07` prints a `gcc` command line for each program and returns to the prompt without errors. Each program asks for input and prints one failure line for a wrong answer.

**If it doesn't match.**

- "make: command not found" means you are in an ordinary Command Prompt. Open `Devkit.cmd` instead.
- "No rule to make target" means the shell is not in the repo's `lab` folder. `Devkit.cmd` prints the folder it used.
- Write down each failure message exactly; you will search for these strings next.

**Background:** [Patterns you'll see a lot](05-reading-assembly.md#patterns-youll-see-a-lot) describes what `-O0` code looks like, including the `__main` call at the top of `main`.

## A tour of Ghidra (55 min)

1. **Create a project.** Start `Ghidra.cmd`, then File → New Project → Non-Shared, and put it in the kit's `projects` folder. A project holds any number of programs plus your notes and renames.
2. **Import.** Drag `ex1.exe` into the project window and accept the detected format (Portable Executable, x86:LE:64).
3. **Analyze.** Double-click the program to open the CodeBrowser and click Yes to analyze with the defaults. Wait for the progress bar at the bottom right to finish.

The CodeBrowser opens with several panes at once. This drawing shows where each one sits in the default layout. It is a simplified sketch, not a screenshot, and your window may differ in detail.

![Ghidra CodeBrowser, simplified layout](../images/ghidra-codebrowser.svg)

- **1. Menu bar and toolbar.** The Window menu opens more windows, such as Defined Strings and Function Graph. The arrows on the left go back and forward, like Alt+← and Alt+→.
- **2. Program Trees.** The program's sections, such as `.text` for code and `.rdata` for read-only data like strings.
- **3. Symbol Tree.** Imports, exports, functions and labels. Type in the filter box at the bottom to find a name.
- **4. Data Type Manager.** The types Ghidra knows. You don't need it until [Chapter 19](19-structs-arrays-and-pointers.md).
- **5. Listing.** The disassembly. The highlighted line is where the cursor is.
- **6. Decompiler.** Pseudocode for the function the cursor is in, with the matching line highlighted.
- **7. Console.** Messages from scripts. You use it in [Chapter 23](23-ghidra-scripting.md).
- **8. Status bar.** The analysis progress bar sits at the bottom right. Wait for it to finish before you trust the other panes.

4. **Learn the four main windows:**
   - **Listing** (center): the disassembly, one instruction per line with its address.
   - **Decompiler** (right): C-like pseudocode for the function the cursor is in. Clicking in one window highlights the matching line in the other.
   - **Symbol Tree** (left): functions, imports and exports. Imports tell you a lot; `strcmp`, `IsDebuggerPresent` or `CreateFileW` hint at what the program does.
   - **Defined Strings** (Window → Defined Strings): every text string Ghidra found. This is usually the fastest way into a program.

   One more view is worth knowing now. Window → Function Graph draws the current function as boxes of instructions joined by arrows, one arrow for each jump; you try it in Exercise 7.2's stretch goal.
5. **Move around.** Double-click a name to follow it, press Alt+← to go back, and press `G` to jump to an address.
6. **Find who uses something.** Right-click a string or function → References → Show References to (Ctrl+Shift+F). The code that prints "Access denied" is usually right next to the check you want.
7. **Annotate as you go.** Press `L` to rename, Ctrl+L to change a type, and `;` to add a comment. Renaming is how pseudocode turns into something you can read, so do it all the time.

Steps 4 and 6 work together: you find a string, then follow its cross-reference (XREF) to the code that uses it. This drawing shows that path in `ex1`. It is simplified, and the addresses are examples.

![Ghidra strings and cross-references, simplified layout](../images/ghidra-xrefs.svg)

- **1. Defined Strings,** filtered for `Access`. Double-click a row to jump to that string in the Listing.
- **2. The string's label.** Ghidra names a string `s_` plus its text plus its address.
- **3. The string itself.** `ds` means "defined string"; the bytes are on the left and the text on the right.
- **4. The XREF annotation.** `XREF[1]` means one place uses the string; `main:140001499` is that place, and `(*)` means the code takes the string's address. Before you rename `main`, it reads `FUN_` instead. Double-click it to follow.
- **5. The code that uses the string,** here a `LEA` that loads its address into RCX. Press Alt+← to go back.

The programs are stripped, so `main` shows up with a name like `FUN_140001450`. MinGW's startup code runs first and calls `main` later. Don't trace the startup code; find `main` from its strings.

**Why it matters.** A real program has thousands of functions, mostly compiler runtime. Strings and imports are the cheapest ways to find the few that matter.

**What you should see.**

- After step 3, the Listing's addresses all start with `14000`: the default image base `0x140000000` plus an offset.
- The Symbol Tree's Functions folder holds many `FUN_` entries. Most belong to MinGW's runtime, not to your code.
- Under Imports, names such as `puts` and `strcmp` survive stripping, because Windows needs them to load the program.

**Reading the Listing.** Ghidra writes the destination first: `MOV RCX,RAX` copies RAX into RCX. A string is loaded with a `LEA`, shown with a label such as `s_Access_denied._1400...`.

**Background:** [The image and its base](06-a-program-in-memory.md#the-image-and-its-base), [Sections](06-a-program-in-memory.md#sections), [Imports and the IAT](06-a-program-in-memory.md#imports-and-the-iat). For the Listing: [Intel syntax](05-reading-assembly.md#intel-syntax), [Memory operands](05-reading-assembly.md#memory-operands), [RIP-relative addressing](05-reading-assembly.md#rip-relative-addressing).

**If it doesn't match.**

- If you clicked No to analysis, run Analysis → Auto Analyze now. Without it there are no functions and few strings.
- If the Decompiler window is empty, the cursor is not inside a function. Click an instruction in the Listing first.

### Practice: find the four panes (5 min)

**Practice.** Before Exercise 7.1, check that you can find each pane in `ex1.exe` and see how they link. For each step, write down your prediction first, then check it.

1. **Symbol Tree.** Open Imports. Predict: is `strcmp` listed, even though the program is stripped? Expand the folders under Imports to check.
2. **Listing.** Click any instruction inside a function. Predict: which other pane changes? Check what happens.
3. **Decompiler.** Click a line of pseudocode. Predict: what does the Listing do? Check.
4. **Defined Strings.** Open it from the Window menu and type `Access` in the filter box. Predict which strings are left, then check. Don't double-click one yet; that is Exercise 7.1.

The answer key has the expected results.

<details><summary>Quiz: Which Ghidra window shows C-like code for the function you are in?</summary>

- [ ] Listing
- [x] Decompiler
- [ ] Symbol Tree
- [ ] Defined Strings

The Listing shows the instructions with their addresses; the Decompiler turns the current function into C-like pseudocode. Clicking in one highlights the matching line in the other.

</details>

<details><summary>Quiz: What does `XREF` next to a string in the Listing tell you?</summary>

- [x] Where in the code the string is used
- [ ] How long the string is
- [ ] Which encoding it uses

An XREF (cross-reference) lists the places that refer to this address. Double-click one to go to the code that uses the string.

</details>

<details><summary>Quiz: Which key renames the function or variable under the cursor in Ghidra?</summary>

Answer: L

`L` renames (labels). Rename as soon as you know what something is; a guess gets a prefix such as `maybe_` until you have checked it.

</details>

## Exercise 7.1: Find the password in ex1 (25 min)

1. Open Defined Strings and filter for `Access`.
2. Double-click "Access granted!", then follow its reference to the function that uses it.
3. Rename that function to `main`. In the decompiler, find the `strcmp` call and the string it compares your input with.
4. Run `ex1.exe` with that password to confirm.

**Write down:** the address of `main`, the password, and the address of the conditional jump that picks granted or denied.

**Why it matters.** "Find the message, then walk back to the decision" is the most common first move in reverse engineering. The decision is nearly always a compare or a call, then a conditional jump.

**What you should see.**

- Step 2 lands on the string in `.rdata`. To its right is an XREF entry; double-click it to reach the code that uses the string.
- The decompiled `main` fills a local buffer (named something like `local_48`) with `fgets`, then passes it to `strcmp` with a quoted string.
- `main` starts with a call to an unnamed `FUN_`: MinGW's `__main`. `printf` may also be a `FUN_`, because MinGW links its own copy into the program.

To find the jump, click the `if` line in the decompiler. The Listing highlights `CALL strcmp`, `TEST EAX,EAX`, then a `JNZ` or `JZ`.

**Background:** [cmp, test and conditional jumps](04-registers-flags-and-jumps.md#cmp-test-and-conditional-jumps) explains the `TEST` and the jump. [Worked example: a string check at -O0](05-reading-assembly.md#worked-example-a-string-check-at--o0) reads the same shape line by line.

**If it doesn't match.** The jump usually tests the opposite of the `if`. The source grants on "equal"; the jump goes to "denied" on "not equal". `strcmp` returns 0 for a match, so the granted branch is the `== 0` one.

### Another example: a length check, then memcmp

Not every password check is one `strcmp`. This door-code checker tests the length first, then compares a fixed number of bytes:

```c
int check_pin(const char *s) {
    if (strlen(s) != 9)
        return 0;
    if (memcmp(s, "swordfish", 9) != 0)
        return 0;
    return 1;
}
```

Built with MinGW GCC at `-O0`, Ghidra's decompiler shows something like this (names and layout vary):

```c
undefined8 FUN_140001450(char *param_1)
{
  size_t sVar1;
  int iVar2;

  sVar1 = strlen(param_1);
  if (sVar1 == 9) {
    iVar2 = memcmp(param_1,"swordfish",9);
    if (iVar2 == 0) {
      return 1;
    }
  }
  return 0;
}
```

The reverser's notes:

```
check_pin(s):                        ; renamed from FUN_140001450
  len(s) != 9            -> return 0
  memcmp(s, secret, 9) != 0 -> return 0  ; count in R8
  otherwise              -> return 1; caller tests EAX
```

Two things differ from `strcmp`. The count travels in R8 as a third argument, so the secret need not end in a zero byte. And there are two failure paths, so one patched jump is not enough.

Chapter 8 pauses this checker on its `memcmp` call, and Chapter 9 patches it.

**Background:** on 64-bit Windows the first four arguments go in RCX, RDX, R8 and R9, which is why the count goes in R8D. [The Windows x64 calling convention](10-the-stack-and-calling-convention.md#the-windows-x64-calling-convention) in Chapter 10 covers the full rules.

## Exercise 7.2: Recover the serial algorithm in ex2 (40 min)

1. Import and analyze `ex2.exe`, then find `main` from the "Invalid serial" string.
2. Find the function whose return value is compared with the number you typed. Rename it `make_serial`.
3. Clean it up until it reads like source: set its parameter's type to `char *` and call it `name`, rename the loop counter to `i` and the running value to `h`.
4. Note each constant. Right-click a number to show it in hex or decimal; some constants are easier to recognize in one or the other.
5. Write a small keygen (in Python, which the Devkit shell has as `python`, or in C) that prints the right serial for a given name. Test it on three names.

**Stretch goal:** Open the Function Graph (Window → Function Graph) for `make_serial` and point out the loop as boxes and arrows.

**Why it matters.** Many checks compute the answer instead of storing it, so you read the recipe instead. A keygen proves you understood every step.

**What you should see.**

- In `main`, `scanf` reads your number into a local. The function you want takes the name buffer and its result is compared with that local.
- Before cleanup, `make_serial` looks something like `uint FUN_14000xxxx(longlong param_1)`, with locals such as `local_c` and `local_18`.
- After Ctrl+L to `char *`, `*(byte *)(param_1 + local_18)` becomes `name[i]`. One retype often makes a function readable.

**Background:** [Bits, bytes and the C types behind them](03-numbers-bytes-and-text.md#bits-bytes-and-the-c-types-behind-them) covers `undefined4`. Names like `local_c` come from the variable's offset in the stack frame; [Locals and how Ghidra names them](10-the-stack-and-calling-convention.md#locals-and-how-ghidra-names-them) in Chapter 10 explains them in full. For step 4, see [Why reverse engineering uses hex](03-numbers-bytes-and-text.md#why-reverse-engineering-uses-hex). For the stretch goal, [Loops: for and while](15-branches-loops-and-switches.md#loops-for-and-while) in Chapter 15 shows how loops look as boxes and arrows.

**If it doesn't match.**

- A multiplication by a small constant may compile to shifts and an add or subtract. The decompiler usually shows a single `*` again.
- If your keygen fails only on longer names, mask to 32 bits with `& 0xFFFFFFFF` after each step.
- The program reads the serial in hex, so print your keygen's result in hex, without `0x`.

### Another example: a shift-and-XOR checksum

This checksum is not `ex2`'s algorithm, but it has the same parts: a start value, a loop over the name, and a final step.

```c
unsigned int checksum(const char *s) {
    unsigned int h = 0;
    for (int i = 0; s[i]; i++)
        h = (h << 3) ^ (s[i] * (i + 1));
    return h + 0xBEEF;
}
```

The loop body at `-O0`, with `h` at `[rbp-0x4]` and `i` at `[rbp-0x8]` (offsets vary):

```
lea   ecx, [rax*8]                   ; h << 3, done with LEA
...                                  ; load s[i] (movzx, then movsx eax, al)
imul  eax, edx                       ; s[i] * (i + 1)
xor   eax, ecx                       ; ^ (h << 3)
mov   dword ptr [rbp-0x4], eax       ; store h
add   dword ptr [rbp-0x8], 0x1       ; i++
```

After retyping and renaming, the decompiler shows something close to:

```c
uint checksum(char *name)
{
  uint h;
  int i;

  h = 0;
  for (i = 0; name[i] != '\0'; i = i + 1) {
    h = (int)name[i] * (i + 1) ^ h * 8;
  }
  return h + 0xbeef;
}
```

`h * 8` is the source's `h << 3`; Ghidra picks one form. In C, `*` binds tighter than `^`, so read it as `(name[i] * (i + 1)) ^ (h * 8)`. The reverser's notes become a keygen almost line for line:

```python
def checksum(name: str) -> int:
    h = 0                                         # start value
    for i, c in enumerate(name.encode()):         # i from 0
        h = ((h << 3) ^ (c * (i + 1))) & 0xFFFFFFFF
    return (h + 0xBEEF) & 0xFFFFFFFF              # final step
```

**Background:** [Sub-registers](04-registers-flags-and-jumps.md#sub-registers) covers EAX, AL and the `movsx` family. [The core instructions](05-reading-assembly.md#the-core-instructions) shows `lea` doing arithmetic.

## In the Note Atlas

Ghidra finds every function and string in a program. The Note Atlas (`Atlas.cmd`) can take that list from Ghidra, so you don't copy RVAs by hand:

1. In the CodeBrowser, open **Window → Script Manager**, click **Script Directories** in its toolbar (the Bundle Manager), then the green plus, and add the kit's `atlas\ghidra` folder. [Chapter 23](23-ghidra-scripting.md) explains the Script Manager properly; here you only run one script.
2. Type `Atlas` in the Script Manager's filter, select **ExportToAtlas.java**, and run it (the green arrow). It asks where to save; save next to the program, for example as `ex1.atlas.json`. The console prints how many functions, strings and references it wrote.
3. In the Atlas, open the program's notes and click **Import from Ghidra…** under Functions or Strings. Tick the strings that matter: the functions that use them come along, linked to them as references (XREFs). Tick "Also import every other function" only if you want the whole list.

The import never changes what you wrote: a function already in your notes keeps your name, purpose and confidence. Do Exercises 7.1 and 7.2 by hand first; the import is for the programs after that. The **Connections** tab then draws your strings, functions and the links between them.

## Labs

Two labs put this chapter to work on new programs. Build them with `make ch07`.

Both programs are in `bin/ch07` next to `ex1` and `ex2`. Import each into your Ghidra project and analyze it with the defaults, and leave the `.c` files closed.

### Lab 7A: The cinema staff code (30 min)

**Program:** `bin/ch07/cinema.exe`.

The Lantern Picturehouse booking kiosk has a staff menu that unlocks every seat for the late show. The manager has forgotten the staff code. A strings search gives you pieces of it, but not how they fit together.

**Goal:** find the function that checks the staff code, clean it up in Ghidra until it reads like source, and work out the full code.

**Hand in:** the address of the check function, its pseudocode after your renames and retypes, one line per test it makes, and the code.

Keep your notes in the Note Atlas (`Atlas.cmd`) with guided analysis on: the check function in **Functions**, and the strings it uses in **Strings**.

<details><summary>Hint 1</summary>

Start from "Staff menu" in Defined Strings and follow its XREF, as in Exercise 7.1. This `main` compares nothing itself: its branch depends on the result of a call. Double-click that call to open the function.

</details>

<details><summary>Hint 2</summary>

Rename the function, for example `staff_code_ok`, and its parameter `code`. If the parameter shows as `longlong`, retype it to `char *` with Ctrl+L, as in Exercise 7.2.

</details>

<details><summary>Hint 3</summary>

The function makes four tests. Write each as a condition on the code: its length, its first characters, one single character, and the rest. Right-click each constant to see it in decimal, or as a character.

</details>

<details><summary>Hint 4</summary>

`strncmp` compares only as many characters as its third argument, in R8D. `code + 8` is the address 8 characters into the code. Line the pieces up by position: which characters does each test cover?

</details>

**Done when:** `cinema.exe` prints `Staff menu: all seats unlocked for the late show.`

### Lab 7B: The ski-lift pass (50 min)

**Program:** `bin/ch07/skilift.exe`.

The Pinecrest chairlift prints each skier's pass number from their name and the day of the season. The printer at the ticket office has broken, but the gate still checks every pass. The office needs a pass generator by tomorrow morning.

**Goal:** recover the pass-number algorithm in Ghidra and write a keygen that takes a name and a day and prints the pass number.

**Done when:** your keygen's pass number opens the gate for three names on three different days, and one of the names is typed in mixed case, such as `Anna` and `aNNA`.

Record the algorithm's start value, loop and constants in the program's notes in the Note Atlas (`Atlas.cmd`).

<details><summary>Hint 1</summary>

Unlike `ex2`, this program reads the pass number in decimal. The checking function takes two arguments; retype and rename both. An imported function is called on each character inside the loop; its name tells you what happens to the case.

</details>

<details><summary>Hint 2</summary>

`(h << 5 | h >> 0x1b)` is a rotate left by 5: the 5 bits that fall off the top come back at the bottom. The Listing shows it as one `ROL`. In Python, mask to 32 bits after the shift, as in Exercise 7.2.

</details>

## Check yourself

1. The programs are stripped, yet `puts` and `strcmp` still show by name. Why?
2. Ghidra names `main` something like `FUN_140001450`. What is the fastest way to find it, and what should you not do?
3. The source says `if (strcmp(input, pw) == 0) granted(); else denied();`. Why does the jump in the Listing usually go to the "denied" code?
4. The decompiler shows `*(byte *)(param_1 + local_18)`. What single change usually makes it readable, and what does it become?
5. Your keygen matches the program for "bob1" but not for "a much longer name". What is the likely bug?
6. In the door-code example, why is one patched jump not enough to accept any input?
7. Every address in the Listing starts with `14000`. Where does that come from?
8. A string in the Listing shows `XREF[1]: main:140001499(*)`. What does each part tell you, and how do you reach that code?

<details><summary>Answers</summary>

1. They are imports. Windows needs their names to load the program, so stripping can't remove them.
2. Find a string it prints, such as "Access granted!", in Defined Strings and follow its reference. Don't trace MinGW's startup code to get there.
3. Compilers jump past the "then" block when the condition is false. `strcmp` returns nonzero for different strings, so `test eax, eax` clears ZF and `jne` jumps to "denied".
4. Retype `param_1` to `char *` with Ctrl+L (and rename it and the counter). The expression becomes `name[i]`.
5. A missing 32-bit mask. The real `h` wraps around at 32 bits; add `& 0xFFFFFFFF` after each step.
6. There are two failure paths, one for the length and one for `memcmp`. Each has its own jump.
7. The default image base for a 64-bit program, `0x140000000`. Each address is that base plus an offset.
8. One place uses the string. It is in `main`, at address `0x140001499`, and `(*)` means the code takes the string's address. Double-click the XREF to go there.

</details>

## Beyond this chapter

This optional challenge goes past the chapter's exercises and is outside its time estimate. Hints and expected results are in [lab/solutions/ch07/extra-credit.md](../../lab/solutions/ch07/extra-credit.md), which contains spoilers. Chapters [8](08-first-steps-in-x64dbg.md#beyond-this-chapter) and [9](09-capstone-solve-and-patch-ex3.md#beyond-this-chapter) have more.

Never edit the files in `lab/ch07`. For challenges that change a program, copy the source to a scratch folder and build the copy from the Devkit shell:

```bash
mkdir -p ~/scratch && cp ch07/ex2_serial.c ~/scratch/
cd ~/scratch
gcc -O0 -s ex2_serial.c -o ex2_mine.exe
```

### 1. Swap serial algorithms (★★)

**Goal:** copy `ex2_serial.c` to your scratch folder and change the start value, the multiplier and the final XOR to values of your choice. Build it as `ex2_mine.exe` and give only the `.exe` to a partner.

**Hand in:** a keygen for your partner's program, written from Ghidra alone, that works on three names they pick. Your partner checks it against their source.

## Answer key

Try each exercise for at least 15 minutes before you look here. Addresses depend on your compiler, so they're left out.

| Exercise | Hint | Answer |
| --- | --- | --- |
| Practice | Each pane is linked to the others | `strcmp` is under Imports. Clicking in the Listing updates the Decompiler, and the other way round. The filter keeps "Access granted!" and "Access denied."; so far you have only seen the second. |
| 7.1 | The password is one of the arguments to `strcmp` | `hunter2-ghidra` |
| 7.2 | `0x1f` is 31; the result is XORed with `0xC0FFEE`; `h` starts at `0x1337` | `h = 0x1337`, then `h = h*31 + c` for each character, and the result is `h ^ 0xC0FFEE` (32-bit) |
| 7.2 check | Test your keygen with these names | alice → `cfb71247`, student → `97734cca`, ghidra → `294a7d0c` |
| Lab 7A | Four tests: the length, the first 7 characters, character 7, and the rest | `BALCONY#projector` ([walkthrough](../../lab/solutions/ch07/labs.md#lab-7a-the-cinema-staff-code)) |
| Lab 7B | Start at `0x5EED + day * 0x101`; each character is made upper case first | `h = 0x5EED + day * 0x101`, then for each character `h = rol(h, 5) ^ toupper(c)` (32-bit), printed in decimal. `anna` on day 1 → `4274106756`. Keygen: [lab/solutions/ch07/keygen_skilift.py](../../lab/solutions/ch07/keygen_skilift.py) ([walkthrough](../../lab/solutions/ch07/labs.md#lab-7b-the-ski-lift-pass)) |

A keygen for Exercise 7.2 (also in [lab/solutions/ch07/keygen_ex2.py](../../lab/solutions/ch07/keygen_ex2.py)):

```python
import sys

def serial(name: str) -> int:
    h = 0x1337
    for c in name.encode():
        h = (h * 31 + c) & 0xFFFFFFFF
    return h ^ 0xC0FFEE

print(format(serial(sys.argv[1]), "x"))
```

## Key takeaways

A study guide for this chapter. Read it before you move on, and come back to it when a later chapter builds on this one.

### What's important

- **Static analysis.** Ghidra reads a program without running it. It turns machine code into assembly and C-like pseudocode that you rename until it reads like source.
- **Stripped programs.** The `-s` flag removes function names, so `main` shows up as something like `FUN_140001450`. Imports such as `puts` and `strcmp` keep their names, because Windows needs them to load the program.
- **Strings and imports first.** A real program has thousands of functions, mostly compiler runtime. Strings and imports are the cheapest ways to find the few that matter, so find `main` from its strings instead of tracing MinGW's startup code.
- **Message, then decision.** Find the message a program prints, then walk back to the decision. The decision is nearly always a compare or a call, then a conditional jump.
- **The jump tests the opposite.** Compilers jump past the "then" block when the condition is false. `strcmp` returns 0 for a match, so the jump usually goes to the "denied" code.
- **Renaming and retyping.** Renaming is how pseudocode turns into something you can read. One retype, such as a parameter to `char *`, often turns `*(byte *)(param_1 + local_18)` into `name[i]`.
- **Recipes, not stored answers.** Many checks compute the answer instead of storing it. Read the recipe: a start value, a loop over the input, and a final step. A keygen proves you understood every step.
- **The image base.** Every Listing address starts with `14000` because the default 64-bit image base is `0x140000000`. Each address is that base plus an offset.

### What's useful

- **Build the programs.** From `Devkit.cmd`, run `make ch07` to build `ex1` and `ex2` into `bin/ch07`, and `make clean` to delete them. The Makefile uses `-O0` and `-s`.
- **The four windows.** Listing shows disassembly, Decompiler shows pseudocode, Symbol Tree shows functions and imports, and Window → Defined Strings lists every string Ghidra found.
- **The CodeBrowser layout.** Program Trees, Symbol Tree and Data Type Manager sit on the left, the Listing in the center, the Decompiler on the right and the Console at the bottom. The Window menu opens the rest, such as Function Graph.
- **Reading an XREF.** `XREF[n]` counts the places that use an item and shows where they are, as function and address. Double-click one to go there.
- **Navigation keys.** Double-click a name to follow it, press Alt+← to go back, and press `G` to jump to an address.
- **Show References to.** Right-click a string or function → References → Show References to (Ctrl+Shift+F). The XREF entry next to a string also takes you to the code that uses it.
- **Annotation keys.** Press `L` to rename, Ctrl+L to change a type, and `;` to add a comment. Do it all the time.
- **Hex or decimal.** Right-click a number to show it in hex or decimal. Some constants are easier to recognize in one or the other.
- **Mask your keygen.** Add `& 0xFFFFFFFF` after each step so Python wraps at 32 bits like the program. Print the result in the form the program reads.

### The context

This chapter puts the method from [Chapter 2](02-approaching-an-unknown-program.md) and the numbers, registers, assembly and memory of Chapters [3](03-numbers-bytes-and-text.md) to [6](06-a-program-in-memory.md) to work in a real tool. Finding code through strings and cross-references, then renaming it until it reads like source, is the first move on any real target, from a crackme to a malware sample. [Chapter 8](08-first-steps-in-x64dbg.md) adds the debugger, and [Chapter 9](09-capstone-solve-and-patch-ex3.md) uses both tools on a harder program. [Chapter 10](10-the-stack-and-calling-convention.md) explains names like `local_c`, [Chapter 12](12-library-code-and-stripped-builds.md) returns to stripped builds and library code, and [Chapter 15](15-branches-loops-and-switches.md) reads loops in the Function Graph.

**If you remember one thing:** find the message, follow its reference to the decision, and rename until the code reads like source.

Next: [Chapter 8: First steps in x64dbg](08-first-steps-in-x64dbg.md)
