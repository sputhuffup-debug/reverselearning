# Chapter 15: Branches, loops and switches

This chapter teaches the shapes C control flow takes in machine code. It covers `if` and `if`-`else`, `&&` and `||`, the three kinds of loop, and `switch`. A `switch` compiles either to a chain of compares or to a jump table. You practice on two small programs: a vault menu built on a `switch`, and a door code built and checked by three loops.

**Time:** about 4 hours 45 minutes (1 hour reading, 2.5 hours for the exercises and 1 hour 15 minutes of labs). **Before this chapter:** [Chapter 14](14-capstone-the-boarding-pass.md); the jumps and flags from [Chapter 4](04-registers-flags-and-jumps.md) are used throughout. **Programs:** `lab/ch15`, built with `make ch15`.

## Why am I learning this?

Every decision a program makes is a branch. Menus, command parsers and protocol handlers are built on `switch`, and loops do the real work of decoding, hashing and comparing.

Why learn the shapes? The decompiler's output is a guess, and sometimes a wrong one. If you can see "a loop that runs at least once" in the raw Listing, you can check the guess and work without it. And if you can read a jump table, you can list every command a program accepts.

**New terms:** [short-circuiting](../glossary.md#short-circuiting), [compare chain](../glossary.md#compare-chain), [jump table](../glossary.md#jump-table), [bounds check](../glossary.md#bounds-check), [back edge](../glossary.md#back-edge), [conditional breakpoint](../glossary.md#conditional-breakpoint), [graph view](../glossary.md#graph-view).

By the end of the chapter you can:

1. Recognize a jump table in the Listing, and read the cases Ghidra recovers from it.
2. Tell a `for`, a `while` and a `do`-`while` loop apart by where their condition sits.
3. Use x64dbg's conditional breakpoints, its command line and its graph view to stop exactly where you need.

## Warm-up

Two questions on earlier chapters that this one builds on. Answer them from memory before you look anything up: the effort of recalling is what makes it stick, and a miss shows you what to look back at first. [How to study with this course](../how-to-study.md) explains why.

<details><summary>Quiz: What does `cmp eax, ebx` change?</summary>

- [x] Only the flags
- [ ] EAX
- [ ] EAX and the flags

`cmp` subtracts, sets the flags and throws the result away. No register changes, which is what makes it the first half of a branch. Look back: [Chapter 4](04-registers-flags-and-jumps.md).

</details>

<details><summary>Quiz: You put a breakpoint on a library function the check must use, then read the call stack. What does that find?</summary>

- [x] The program's own code that called it
- [ ] The library function's source code
- [ ] The password

Walking back up the call stack from the API leads to the interesting code in the program, even in a large one. Look back: [Chapter 14](14-capstone-the-boarding-pass.md).

</details>

## How to read the worked examples

The worked examples in this chapter and the next three are not exercise programs. Each shows C, the pseudo-code a reverser would write, and real MinGW GCC `-O0` output on 64-bit Windows, trimmed. Read them, don't type them in.

Labels such as `.Lbody` stand for addresses; in Ghidra you see real addresses and names like `LAB_1400015a3`. The exact registers, offsets and label order vary between builds, so learn the shapes rather than the numbers. Your build may also use `add rsp` and `pop rbp` where these show `leave`.

All the examples assume a frame built with `push rbp` and `mov rbp, rsp`. Locals are at `[rbp-0x4]` and below, and the first argument is saved at `[rbp+0x10]`. [Chapter 10](10-the-stack-and-calling-convention.md) explains why, and [Chapter 5](05-reading-assembly.md) explains any instruction that is new to you.

Every decision in machine code is two steps. A `cmp` or `test` sets the flags. Then a conditional jump (a **jcc**, such as `jle` or `jne`) jumps or falls through based on them. [Chapter 4](04-registers-flags-and-jumps.md) lists the jumps and the flags they read.

Its section "cmp, test and conditional jumps" is the one to keep open.

## Build the practice programs

This chapter's two programs each hide one answer. Their sources are in the repo's `lab/ch15` folder and linked below. As before, don't read the source until you have finished with the tools.

[**ex1\_vault.c**](../../lab/ch15/ex1_vault.c): a menu driven by a `switch`; the right sequence of options opens the vault

[**ex2\_loops.c**](../../lab/ch15/ex2_loops.c): a door code built and checked by three different loops

**Compile** with `make`. Open `RE-Portable\Devkit.cmd`; its shell starts in the repo's `lab` folder. Then run:

```bash
make ch15     # builds bin/ch15/ex1.exe and ex2.exe, and the lab programs ringtoss.exe and potion.exe
```

The executables go into `bin/ch15`. They are built with `-O0` and `-s`, so the code is close to the source and the function names are gone.

Run both once with a wrong answer. `ex1` reads one option per line; type `0` to quit it. Write down what each program prints on a wrong answer: every exercise starts by finding `main` from one of those messages.

**Lab rules.** Work in your VM, and take a snapshot before you start. Only analyze the practice programs in this course. Keep notes: every address you find, what it does, and how you found it.

## Branches: if and if-else

A compare chain is a run of if-else blocks, so start there. At `-O0`, GCC jumps around each body, so every conditional jump tests the opposite of the C condition.

### if

```c
if (x > 5)
    y = 1;
```

```nasm
cmp  dword ptr [rbp+0x10], 5    ; compare x with 5
jle  .Lskip                     ; x <= 5: skip the body
mov  dword ptr [rbp-0x4], 1     ; y = 1
.Lskip:
```

The jump goes around the body, so it tests the **opposite** of the C condition. The C says `x > 5`; the jump says "if `x <= 5`, skip". Expect this inversion almost everywhere at `-O0`.

The kind of jump also tells you the type. `jl`, `jle`, `jg` and `jge` compare signed values. `jb`, `jbe`, `ja` and `jae` compare unsigned values, so a `ja` hints at an `unsigned` variable or a pointer.

A check against zero often uses `test` instead of `cmp`. `test eax, eax` sets ZF when EAX is 0, so `if (f())` becomes `test eax, eax` followed by `je` around the body.

### if-else

```c
if (x > 5)
    y = 1;
else
    y = 2;
```

```nasm
cmp  dword ptr [rbp+0x10], 5
jle  .Lelse                     ; condition false: go to the else part
mov  dword ptr [rbp-0x4], 1     ; then part: y = 1
jmp  .Lend                      ; skip over the else part
.Lelse:
mov  dword ptr [rbp-0x4], 2     ; else part: y = 2
.Lend:
```

The signature of an if-else is the unconditional `jmp` at the end of the first block. It jumps over the second block, so only one of the two runs. In Ghidra's Function Graph this is a diamond: one block splits in two, and the two meet again.

### Short-circuit conditions

C stops evaluating `&&` and `||` as soon as the answer is known. This is called **short-circuiting**, and it turns each part of the condition into its own compare and jump.

```c
if (a > 0 && b > 0)
    r = 1;
```

```nasm
cmp  dword ptr [rbp+0x10], 0    ; a > 0 ?
jle  .Lend                      ; no: the whole && is false
cmp  dword ptr [rbp+0x18], 0    ; b > 0 ?
jle  .Lend                      ; no: false
mov  dword ptr [rbp-0x4], 1     ; both true
.Lend:
```

For `&&`, every failed test jumps to the same place: past the body.

```c
if (a == 3 || b == 4)
    r += 2;
```

```nasm
cmp  dword ptr [rbp+0x10], 3    ; a == 3 ?
je   .Lbody                     ; yes: the whole || is true, go straight to the body
cmp  dword ptr [rbp+0x18], 4    ; b == 4 ?
jne  .Lend                      ; no: false
.Lbody:
add  dword ptr [rbp-0x4], 2
.Lend:
```

For `||`, the first test is **not** inverted: a true part jumps into the body. Only the last test is inverted and jumps past it. Several jumps aimed at the same target usually mean `&&` or `||`.

### Worked example: an else-if ladder

```c
int classify(int temp) {
    int kind;
    if (temp < 10)       kind = 0;
    else if (temp <= 25) kind = 1;
    else                 kind = 2;
    return kind;
}
```

```text
classify(temp):            temp is signed (jg)
    temp <= 9   -> kind = 0
    temp <= 25  -> kind = 1
    otherwise   -> kind = 2
    return kind
```

```nasm
classify:
    push rbp
    mov  rbp, rsp
    sub  rsp, 0x10
    mov  dword ptr [rbp+0x10], ecx    ; save temp in its home slot
    cmp  dword ptr [rbp+0x10], 9      ; "temp < 10" became "temp > 9?"
    jg   .Lnot_cold                   ; inverted: skip the first body
    mov  dword ptr [rbp-0x4], 0       ; kind = 0
    jmp  .Lend                        ; jump over the other two bodies
.Lnot_cold:
    cmp  dword ptr [rbp+0x10], 0x19   ; temp <= 25 ?
    jg   .Lhot                        ; inverted again
    mov  dword ptr [rbp-0x4], 1       ; kind = 1
    jmp  .Lend
.Lhot:
    mov  dword ptr [rbp-0x4], 2       ; kind = 2
.Lend:
    mov  eax, dword ptr [rbp-0x4]     ; return kind
    leave
    ret
```

GCC rewrote `temp < 10` as `temp > 9` and jumped on it, so read every condition backwards. Each body ends with a `jmp` to the same `.Lend`: the mark of an else-if ladder. `jg` rather than `ja` says `temp` is signed; see "Signed and unsigned numbers" in [Chapter 3](03-numbers-bytes-and-text.md).

<details><summary>Quiz: At `-O0`, `if (x > 5) { ... }` usually becomes a compare and a jump that...</summary>

- [ ] jumps into the body when x > 5
- [x] jumps over the body when x <= 5

Compilers write the jump that skips the "then" block, so it tests the opposite condition: `cmp x, 5` then `jle` past the body.

</details>

## Switches and jump tables

A `switch` with only a few cases compiles to a chain of compares and jumps. With many cases close together, the compiler builds a jump table instead. It is an array with one entry per case value, and one indirect `jmp` uses the value to pick an entry.

Find the table and you have every command the program understands. Miss it, and whole branches look like dead code. [Chapter 4](04-registers-flags-and-jumps.md) first showed the indirect jump; this section takes it apart.

### switch: a chain of compares

A `switch` with few cases, or cases far apart, becomes a chain of compares:

```c
switch (opt) {
case 1:  return 10;
case 7:  return 20;
case 40: return 30;
}
return 0;
```

```nasm
cmp  dword ptr [rbp+0x10], 40
je   .Lcase40
cmp  dword ptr [rbp+0x10], 40
jg   .Ldefault                  ; above 40: no case matches
cmp  dword ptr [rbp+0x10], 1
je   .Lcase1
cmp  dword ptr [rbp+0x10], 7
je   .Lcase7
jmp  .Ldefault
```

GCC may split the chain into a small tree, as here with the `jg`. Either way, each case is one `cmp` and one `je`. Ghidra's decompiler turns this back into a `switch` or a run of `if`s.

### switch: a jump table

With many cases close together, GCC builds a **jump table**: an array in `.rdata` with one entry per case value. The code uses the value as an index into it and jumps to the address it finds.

```c
switch (opt) {
case 0: puts("a"); break;
case 1: puts("b"); break;
...
case 5: puts("f"); break;
default: puts("z"); break;
}
```

```nasm
cmp  dword ptr [rbp+0x10], 5    ; 1. bounds check against the highest case
ja   .Ldefault                  ;    unsigned: negatives also go to default
mov  eax, dword ptr [rbp+0x10]  ; 2. the value becomes the index
lea  rdx, [rax*4]               ;    each entry is 4 bytes
lea  rax, [.Ltable]             ;    address of the table
mov  eax, dword ptr [rdx+rax]   ;    read the entry: an offset
cdqe                            ;    sign-extend it to 64 bits
lea  rdx, [.Ltable]
add  rax, rdx                   ; 3. target = table + offset
jmp  rax                        ;    indirect jump to the case
```

The three parts are always there:

1. **The range check.** A **bounds check** compares the value with the highest case and sends anything larger to `default`. It uses an unsigned jump (`ja`), so negative values also go to the default.
2. **The table lookup.** The code loads the table's address and reads the entry for the value.
3. **The indirect jump.** It jumps through a register, for example `jmp rax`. You can't follow that jump by reading one instruction; you need the table.

**Why `ja`.** Read as unsigned, -1 is `0xFFFFFFFF`, above any case value, so one `ja` rejects both "too big" and "negative". The flags behind it are in the RFLAGS section of [Chapter 4](04-registers-flags-and-jumps.md).

**Reading a table by hand.** MinGW GCC stores each entry as a 4-byte offset from the start of the table, not a full address. The table sits in `.rdata`, after the code, so the offsets are negative and show as large hex values such as `0xFFFFD4A0`. Target = table address + entry, with the entry read as a signed number.

![A switch on opt = 3: the bounds check, the table of offsets and the target it computes](../images/jump-table.svg)

If the lowest case isn't 0, a `sub eax, lowest` comes before the bounds check.

### Switches in Ghidra

1. **Switch recovery.** Ghidra's analysis finds the table and works out every target. In the Listing it labels the indirect jump `switchD`, each target `caseD_1`, `caseD_2` and so on, and the table `switchdataD`. The decompiler then shows an ordinary `switch` statement.
2. **When recovery fails.** If the decompiler shows a warning that it could not recover the jump table, the cases are missing. Note the address and read the table by hand from the Listing.
3. **Bookmarks.** Press Ctrl+D on any address to add a bookmark with a short note. Window → Bookmarks lists them all, and double-clicking one takes you back. Use them for places you will return to.
4. **Listing fields.** The Listing is built from fields: address, bytes, mnemonic, operands, comments, references. Click the Edit the Listing fields button at the top of the Listing to show the field header. Right-click a field there to turn it off, for example the Bytes field.
5. **Field options.** Edit → Tool Options → Listing Fields holds each field's settings. For example, XREFs Field → Maximum Number of XREFs to Display sets how many references are listed before Ghidra says "more".

**When recovery fails, recover it yourself.** Write down the table's address, the number of entries (the range-check constant plus one) and each 4-byte entry. Add each entry to the table's address and go to the result with `G`.

If Ghidra shows undefined bytes there instead of instructions, disassemble them (press `D`) and check that the code looks like a case body. Bookmark each target with its case value so the work isn't lost.

**Common mistakes.** The range-check constant is the highest index, not the number of entries: add one for index 0. If a `sub` comes first, add its constant back to get the case values.

Assuming every value below the maximum has its own code is also wrong: missing case values get table entries that point to `default`. When two cases share a body, two entries hold the same offset.

### Worked example: a sparse switch stays a compare chain

```c
const char *status_text(int code) {
    switch (code) {
    case 200: return "OK";
    case 301: return "Moved";
    case 404: return "Not found";
    case 500: return "Server error";
    default:  return "Unknown";
    }
}
```

```text
status_text(code):                  signed compares (jg)
    500 -> "Server error"    404 -> "Not found"
    200 -> "OK"              301 -> "Moved"
    anything else -> "Unknown"
```

```nasm
status_text:
    push rbp
    mov  rbp, rsp
    mov  dword ptr [rbp+0x10], ecx
    cmp  dword ptr [rbp+0x10], 0x1f4  ; 500
    je   .Lcase500
    cmp  dword ptr [rbp+0x10], 0x1f4
    jg   .Ldefault                    ; above 500: no case left
    cmp  dword ptr [rbp+0x10], 0x194  ; 404
    je   .Lcase404
    cmp  dword ptr [rbp+0x10], 0x194
    jg   .Ldefault                    ; between 405 and 499
    cmp  dword ptr [rbp+0x10], 0xc8   ; 200
    je   .Lcase200
    cmp  dword ptr [rbp+0x10], 0x12d  ; 301
    je   .Lcase301
    jmp  .Ldefault
.Lcase200:
    lea  rax, [rip+...]               ; "OK"
    jmp  .Lend
    ...                               ; one block per case, each ending jmp .Lend
.Ldefault:
    lea  rax, [rip+...]               ; "Unknown"
.Lend:
    pop  rbp
    ret
```

A table for 200 to 500 would need 301 entries for four cases, so GCC compares instead. It also splits the chain with `jg` into a small search tree, so the compares don't come in case order.

Note each `je` target and its constant; the `jg` lines only narrow the search. Ghidra shows the constants in hex, so right-click them to see decimal.

### Worked example: a jump table that doesn't start at 0

```c
int cost(int room) {
    switch (room) {
    case 101: return 40;    case 102: return 45;
    case 103: return 40;    case 104: return 60;
    case 105: return 75;    case 106: return 45;
    default:  return -1;
    }
}
```

```text
cost(room):
    i = room - 101                     unsigned compare: room < 101 wraps to huge
    if i > 5 -> return -1
    return [40, 45, 40, 60, 75, 45][i] (one case block per entry)
```

```nasm
    mov  dword ptr [rbp+0x10], ecx
    mov  eax, dword ptr [rbp+0x10]
    sub  eax, 0x65                    ; room - 101: the lowest case becomes index 0
    cmp  eax, 5                       ; range check: indexes 0 to 5
    ja   .Ldefault                    ; also catches room < 101
    mov  eax, eax                     ; clear the top half of RAX
    lea  rdx, [rax*4]                 ; 4 bytes per entry
    lea  rax, [rip+.Ltable]
    mov  eax, dword ptr [rdx+rax]     ; read the entry: an offset
    cdqe                              ; sign-extend it
    lea  rdx, [rip+.Ltable]
    add  rax, rdx                     ; target = table + offset
    jmp  rax
```

The `sub` before the range check shifts the cases down so the table starts at index 0. Add it back when you name the cases: index 3 is case 104.

Ghidra does this for you in its `caseD_` labels. When the lowest case is small, such as 1, GCC may skip the `sub` and point entry 0 at `default` instead.

### Exercise 15.1: Map the menu in ex1 (25 min)

Map what every option does. On a real target, this is how you find hidden commands that the help text never mentions.

1. Import and analyze `ex1.exe`. Find `main` from the "Unknown option." string.
2. In the Listing, find the compare against the highest case and the indirect `jmp`. Write down the highest case value.
3. Look at the decompiler's `switch`. For each case, write down what it prints and what it does to the global variable it reads and writes. Rename that global `stage`.
4. Add a bookmark at each `caseD_` label with what the case does, such as "4: pull lever, 0 → 1".
5. Turn off the Bytes field so the Listing has room for the operands, and raise the XREFs limit to 10.

**Write down:** the order of options that takes `stage` from 0 to the value that opens the vault.

**What you should see.** The `default` block prints "Unknown option.", so its reference lands among the cases, not at the top of `main`. Scroll up to find the input call and the compare. The global shows up as a `DAT_` name until you rename it.

**If you get stuck.** Treat `stage` as a state machine: draw a box for each value and an arrow for each option that changes it. The order of options falls out of the drawing. The [state machine example in Chapter 17](17-global-data-and-strings.md#worked-example-a-state-machine-driven-by-a-global) shows the same idea in assembly.

### Exercise 15.2: Read the jump table itself (15 min)

1. Double-click the table's address in the instruction that loads it. You land on the table data, labeled `switchdataD`.
2. Count its entries. Check the count against the range check from Exercise 15.1, plus one for case 0.
3. Pick the entry for case 7. Find which `caseD_` label it leads to, and confirm it's the code that opens the vault.

For step 3, use the sum from "Reading a table by hand" and compare the result with Ghidra's `caseD_` label. If they disagree, read the entry again as a signed 4-byte value. "Little-endian byte order" in [Chapter 3](03-numbers-bytes-and-text.md) explains why its bytes look reversed.

### Exercise 15.3: Stop on one option in x64dbg (20 min)

A breakpoint in a busy loop is useless if you press F9 a hundred times. A conditional breakpoint stops only on the pass you care about.

1. Open `ex1.exe` in x64dbg and press F9 to reach the entry point. Find `main` from the "Unknown option." string reference.
2. Press `G` in the disassembly to switch to graph view. Find the block with the indirect jump; the case blocks fan out from it. Press `G` again to go back.
3. Set a breakpoint with F2 on the compare against the highest case. Open the Breakpoints tab, right-click your breakpoint → Edit, and set Break Condition to `eax == 7`. If your build compares a stack variable instead of EAX, read the operand and use it, for example `[rbp-0x14] == 7`.
4. Press F9 and enter options. The program only stops when you choose 7.
5. When it stops, step with F8 through the indirect jump and see which case it lands on. Then enter your sequence from Exercise 15.1 and check that the vault opens.

**What you should see.** In graph view the indirect jump's block has many arrows leaving it, one per distinct case target. A compare chain would look like a staircase instead.

x64dbg's addresses differ from Ghidra's because of ASLR. "ASLR: why x64dbg's addresses differ" in [Chapter 6](06-a-program-in-memory.md) shows the offset sum.

**If it never stops.** Check that the breakpoint sits on the `cmp` itself, after the value has been loaded. Check that the condition names the same register or memory operand as the `cmp`. Numbers in x64dbg expressions are hex, which doesn't matter for 7 but does for 10 and up.

<details><summary>Quiz: A switch starts with `cmp eax, 6` and `ja default`, then jumps through a table indexed by EAX. How many entries does the table have?</summary>

Answer: 7

Values 0 to 6 pass the check: seven entries. `ja` is unsigned, so negative values also go to `default`.

</details>

## Loops

At `-O0`, GCC lays out every loop in one of two shapes. Learn both and you can spot loops without the decompiler. Knowing where the condition is tested tells you how often the body runs, including zero times.

### Loops: for and while

At `-O0`, GCC puts the loop test at the bottom. It jumps down to the test first, then the test jumps back up to the body while the condition holds.

```c
for (i = 0; i < 8; i++)
    sum += a[i];
```

```nasm
mov  dword ptr [rbp-0x8], 0     ; i = 0
jmp  .Lcond                     ; go to the test first
.Lbody:
...                             ; sum += a[i]
add  dword ptr [rbp-0x8], 1     ; i++
.Lcond:
cmp  dword ptr [rbp-0x8], 7     ; i <= 7 ?  (same as i < 8)
jle  .Lbody                     ; yes: run the body again
```

Notice that GCC wrote `i < 8` as `i <= 7`, with `cmp ..., 7` and `jle`. The test at the bottom is **not** inverted, because it jumps when the loop should go on.

A `while` loop has the same shape, without the setup and the increment:

```c
while (s[i] != 0)
    i++;
```

```nasm
jmp  .Lcond                     ; go to the test first
.Lbody:
add  dword ptr [rbp-0x8], 1     ; i++
.Lcond:
mov  eax, dword ptr [rbp-0x8]   ; load i
movsx rdx, eax                  ; widen it to 64 bits for the address
mov  rax, qword ptr [rbp+0x10]  ; load s
add  rax, rdx                   ; rax = s + i
movzx eax, byte ptr [rax]       ; read s[i]
test al, al                     ; is it 0?
jne  .Lbody                     ; no: loop again
```

So a `for` and a `while` look almost the same in assembly. A counter set just before the first `jmp` and changed just before the test suggests a `for`. The decompiler often picks one or the other no matter what the source said.

### Loops: do-while

```c
do {
    sum--;
} while (sum > 100);
```

```nasm
.Lbody:
sub  dword ptr [rbp-0x4], 1     ; sum--
cmp  dword ptr [rbp-0x4], 100   ; sum > 100 ?
jg   .Lbody                     ; yes: loop again
```

There is no `jmp` to the test before the body, so the body always runs at least once. That missing first jump is the only difference from a `while`.

| Loop | First instruction of the loop | Test | How to spot it |
| --- | --- | --- | --- |
| `for` | Set the counter, then `jmp` to the test | At the bottom, jumps back up | Counter set before the `jmp`, changed just before the test |
| `while` | `jmp` to the test | At the bottom, jumps back up | Like `for`, without the counter pattern |
| `do`-`while` | The body itself | At the bottom, jumps back up | No `jmp` before the body |

In every case, a conditional jump to a **lower** address closes a loop. In the Function Graph it is an arrow that points back up.

### break and continue

`break` leaves the loop, so it becomes a jump to the first instruction after the loop. `continue` skips the rest of the body, so in a `for` loop it jumps to the increment. In a `while` loop it jumps to the test.

```c
for (i = 0; i < 8; i++) {
    if (s[i] == ' ') continue;
    if (s[i] == 0) break;
    sum += s[i];
}
```

```nasm
        mov  dword ptr [rbp-0x8], 0
        jmp  .Lcond
.Lbody: ...                     ; load s[i] into AL
        cmp  al, 0x20           ; a space?
        je   .Lnext             ; continue: jump to the increment
        ...                     ; load s[i] again
        test al, al             ; the end of the string?
        je   .Lafter            ; break: jump out of the loop
        ...                     ; sum += s[i]
.Lnext: add  dword ptr [rbp-0x8], 1     ; i++
.Lcond: cmp  dword ptr [rbp-0x8], 7
        jle  .Lbody
.Lafter:
```

A conditional jump out of the middle of a loop, to the code after it, is a `break` or a `return`. Several exits are also what `&&` in a loop condition looks like, as in this chapter's `ex2`.

### Loops in the Listing and in x64dbg

![The shapes of if, if-else and a while loop at -O0, with the back edge that marks a loop](../images/branch-shapes.svg)

1. **`for` and `while`.** The code jumps forward to the condition first. The body sits above the condition, and a conditional jump at the bottom goes back up to the body. A `for` loop also sets its counter before the first jump, and changes it just before the condition.
2. **`do`-`while`.** There is no jump to the condition first. The body runs once, then the condition at the bottom jumps back up. That missing first jump is how you tell them apart.
3. **Conditions with `&&`.** A loop condition such as `i < 8 && a[i] == b[i]` becomes two compares in a row. Either one can leave the loop.
4. **Division by a constant.** Compilers turn `x / 10` and `x % 10` into a multiply by a "magic" constant and a shift. They do it even at `-O0`. `0xCCCCCCCD` means divide by 10. The decompiler usually turns these back into `/` and `%`.
5. **The x64dbg command line.** The Command box at the bottom of x64dbg runs commands and works out expressions. Type a register or a sum like `rsp+0x20` and press Enter to see its value in the Log tab.
6. **Command-line expressions.** `[rsp+0x20]` reads the 8 bytes at that address, and `byte:[rcx]` reads one byte. `bp address` sets a breakpoint, and `bpcnd address, condition` gives it a condition. `dump address` shows that address in the dump.

**The one rule.** A conditional jump to a lower address closes a loop; that jump is the back edge. Find every back edge first, then look at the instruction just before the loop's first block. A `jmp` forward to the test means `for` or `while`; no such jump means `do`-`while`.

**Mistaking a do-while for a while.** The decompiler sometimes writes a `do`-`while` as `while (true) { ...; if (!cond) break; }`, or the other way round. Trust the Listing: the question is only whether the body can run zero times. At `-O2`, GCC often turns a `while` into a test before the loop plus a `do`-`while`; [Chapter 11](11-optimized-code.md) lists this as "reshaped loops".

**Magic division, more generally.** `0xCCCCCCCD` followed by a shift of 32 + 3 is `/ 10`. Some divisors, such as 7, need a longer sequence: a multiply, a subtract, a shift, an add and another shift. When you see a large odd constant feeding `imul` and `shr`, suspect a division and let the decompiler confirm it.

### Worked example: a for loop with break

```c
int first_negative(const int *a, int n) {
    int i;
    for (i = 0; i < n; i++)
        if (a[i] < 0)
            break;
    return i;
}
```

```text
first_negative(a, n):          a is int*, n is int (signed compares)
    i = 0
    while i < n:
        if a[i] < 0: leave loop    (break)
        i++
    return i                   n if no negative was found
```

```nasm
    mov  dword ptr [rbp-0x4], 0       ; i = 0
    jmp  .Lcond                       ; for: go to the test first
.Lbody:
    mov  eax, dword ptr [rbp-0x4]
    cdqe                              ; widen i to 64 bits
    lea  rdx, [rax*4]                 ; i * sizeof(int)
    mov  rax, qword ptr [rbp+0x10]    ; a
    add  rax, rdx
    mov  eax, dword ptr [rax]         ; a[i]
    test eax, eax
    js   .Lafter                      ; sign flag set: a[i] < 0, break
    add  dword ptr [rbp-0x4], 1       ; i++
.Lcond:
    mov  eax, dword ptr [rbp-0x4]
    cmp  eax, dword ptr [rbp+0x18]    ; i < n ?
    jl   .Lbody                       ; yes: back edge
.Lafter:
    mov  eax, dword ptr [rbp-0x4]     ; return i
```

The loop has two exits: the back edge falling through, and the `js` from the middle of the body. A forward jump out of the body to the code after the loop is a `break` (or a `return`).

`test eax, eax` followed by `js` is GCC's way of asking "is it negative?" without a `cmp`. In real output the `break` may land on a `nop` just before `.Lafter`; it is the same place.

### Worked example: nested loops

```c
int count_pairs(const int *a, int n, int target) {
    int count = 0;
    for (int i = 0; i < n; i++)
        for (int j = i + 1; j < n; j++)
            if (a[i] + a[j] == target)
                count++;
    return count;
}
```

```text
count_pairs(a, n, target):
    count = 0
    for i in 0 .. n-1:
        for j in i+1 .. n-1:
            if a[i] + a[j] == target: count++
    return count
```

```nasm
    mov  dword ptr [rbp-0x4], 0       ; count = 0
    mov  dword ptr [rbp-0x8], 0       ; i = 0
    jmp  .Lcond_i                     ; outer loop: test first
.Lbody_i:
    mov  eax, dword ptr [rbp-0x8]
    add  eax, 1
    mov  dword ptr [rbp-0xc], eax     ; j = i + 1
    jmp  .Lcond_j                     ; inner loop: test first
.Lbody_j:
    ...                               ; edx = a[i], eax = a[j]
    add  eax, edx
    cmp  dword ptr [rbp+0x20], eax    ; target == a[i] + a[j] ?
    jne  .Lnext_j                     ; inverted: skip count++
    add  dword ptr [rbp-0x4], 1       ; count++
.Lnext_j:
    add  dword ptr [rbp-0xc], 1       ; j++
.Lcond_j:
    mov  eax, dword ptr [rbp-0xc]
    cmp  eax, dword ptr [rbp+0x18]    ; j < n ?
    jl   .Lbody_j                     ; inner back edge
    add  dword ptr [rbp-0x8], 1       ; i++
.Lcond_i:
    mov  eax, dword ptr [rbp-0x8]
    cmp  eax, dword ptr [rbp+0x18]    ; i < n ?
    jl   .Lbody_i                     ; outer back edge
```

There are two back edges, and the inner loop's whole shape sits inside the outer loop's body. Match each back edge with its counter: the one whose counter is reset inside the other loop is the inner one. The third argument arrived in R8 and was saved at `[rbp+0x20]`; see the Windows x64 calling convention in [Chapter 10](10-the-stack-and-calling-convention.md).

### Worked example: a do-while that counts digits

```c
int count_digits(unsigned int x) {
    int d = 0;
    do {
        d++;
        x /= 10;
    } while (x != 0);
    return d;
}
```

```text
count_digits(x):               x is unsigned (shr, not sar)
    d = 0
    repeat:
        d++
        x = x / 10
    until x == 0
    return d                   count_digits(0) is 1, not 0
```

```nasm
    mov  dword ptr [rbp-0x4], 0       ; d = 0
.Lbody:                               ; no jmp before the body: do-while
    add  dword ptr [rbp-0x4], 1       ; d++
    mov  eax, dword ptr [rbp+0x10]    ; x
    mov  edx, eax
    mov  eax, 0xcccccccd              ; the magic number for / 10
    imul rax, rdx
    shr  rax, 0x20                    ; keep the high 32 bits ...
    shr  eax, 3                       ; ... and shift 3 more: x / 10
    mov  dword ptr [rbp+0x10], eax    ; x = x / 10
    cmp  dword ptr [rbp+0x10], 0
    jne  .Lbody                       ; while (x != 0): back edge
```

The body starts right after the setup, with no `jmp` past it. That matters: with `x = 0` the body still runs once and the function returns 1. A `while` version would return 0.

When the exact count matters, as in a key check, this one jump is the difference between right and wrong.

### Exercise 15.4: Find the three loops in ex2 (35 min)

1. Import and analyze `ex2.exe`. Find `main` from "Wrong code.", then the function `main` calls with your input. Rename it `check`.
2. In the Listing, find each backward jump in `check`. Each one closes a loop. Bookmark each loop's first instruction.
3. For each loop, decide whether it is a `for`, a `while` or a `do`-`while`. Use the one rule: is there a jump forward to the condition before the body?
4. Open the Function Graph and check your answer: a loop is a block with an arrow back to an earlier block.
5. Use the decompiler to work out what each loop does: one builds an array of digits, one rearranges it, one compares it with your input.

**Write down:** each loop's address, its kind, and what it does.

**What you should see.** `check` is short, and the three loops follow one another rather than nesting. The array they share is a local: an offset from RBP plus an index, such as `[rbp+rax-0x20]`. "Memory operands" in [Chapter 5](05-reading-assembly.md) explains the form. Expect a long run of `imul`, `shr` and `sub` in one loop. That is division by constants, item 4 of [Loops in the Listing and in x64dbg](#loops-in-the-listing-and-in-x64dbg).

**If you get stuck.** Decide each loop's kind from the Listing before you look at the decompiler, then compare. Where they disagree, the Listing wins. A loop whose test has two exits fits item 3 of the same list.

### Exercise 15.5: Read the door code at runtime (25 min)

1. Open `ex2.exe` in x64dbg. Go to `check` using the offset method from [Chapter 8](08-first-steps-in-x64dbg.md).
2. Find the compare inside the last loop, the one that compares one byte of your input with one byte of the expected code. Set a breakpoint on it with the condition that the two bytes differ, for example `dl != al`.
3. Run it and enter `12345678`. When it stops, the expected digit is in one of the two registers. Use the command line to read the whole expected array. Find its stack offset in the Listing and type `dump` with that address, for example `dump rbp-0x11`.
4. Read the eight digits from the dump, restart and enter them. Check that the door unlocks.

**Stretch goal:** work out the code with static analysis alone from the first two loops, using a few lines of Python.

**Why this works.** The program builds the expected code in memory before comparing. "Let it compute, then read" often beats reversing the maths.

**What you should see.** The digits are ASCII: bytes `0x30` to `0x39`, shown as digits in the text column. See "Text in a dump" in [Chapter 3](03-numbers-bytes-and-text.md).

If the dump shows something else, your offset is wrong: check it against the `lea` or `movzx` that reads the array in the Listing. A condition on `dl` and `al` compares single bytes, which is right here because the array is `char`.

<details><summary>Quiz: What marks a loop in the Listing or the graph view?</summary>

- [x] A jump backwards to an earlier address (a back edge)
- [ ] A `call`
- [ ] A `ret`

Every loop has a jump back to its start or its test. Find the back edges first: they give you the loops' structure.

</details>

## Function calls and return values

A call loads the arguments into RCX, RDX, R8 and R9, runs `call`, and finds the result in EAX or RAX. [Chapter 10](10-the-stack-and-calling-convention.md) covers the details. In control flow, what matters is what happens to the result next:

```c
if (check(code))
    puts("Door unlocked.");
```

```nasm
lea  rax, [rbp-0x20]            ; address of the local array code
mov  rcx, rax                   ; argument 1
call check
test eax, eax                   ; did it return 0?
je   .Lskip                     ; yes: skip the body
...
```

A `test eax, eax` right after a `call` means the result is used as true or false. A `mov dword ptr [rbp-0x14], eax` means it was stored in a local. If nothing reads EAX before the next call, the result is ignored.

Inside the callee, `return x;` becomes a load into EAX and a jump to the epilogue. Functions with several `return`s often share one epilogue, so look for several `jmp`s to the same address near the end. A function that calls itself is the subject of [Chapter 16](16-recursion.md).

## In the Note Atlas

The **Switch tables** part records a switch compiled to a jump table: where the jump and the table are, the lowest case and the number of cases, where default goes, and each case's target and meaning. On the **Tools** page, the **Jump-table decoder** turns the table's bytes from a dump into case → target.

## Labs

Two labs put this chapter to work on new programs. Build them with `make ch15`.

### Lab 15A: Ring-toss scoring (30 min)

**Program:** `ringtoss.exe`, built at `-O0`.

A carnival's ring-toss booth gives the giant teddy to anyone who scores exactly 100 points with five rings. The booth's scoring machine never says how many points a peg is worth. The stall holder swears it can be done; you want to prove it from the machine's code.

**Goal:** map what every peg does from the switch's jump table, and find five pegs that score exactly 100.

**Hand in:** the range check and the number of table entries, and a table of the pegs and what each does. Add the rule after the switch that adds up the points, and your five pegs.

Keep your notes in the Note Atlas (`Atlas.cmd`) with guided analysis on, and draw the switch as a Control-flow diagram.

<details><summary>Hint 1</summary>

Find `main` from the message for a wrong peg, then the loop that reads the rings. Inside it, find the indirect `jmp` and the compare just before it.

</details>

<details><summary>Hint 2</summary>

An instruction before the range check subtracts a constant. Add it back to turn a table index into a peg number. Ghidra's `caseD_` labels already do this, in hex.

</details>

<details><summary>Hint 3</summary>

Most cases only store a number into a local. Two cases do something else as well. Read the code right after the switch to see how that local turns into points, and when a stored bonus is used up.

</details>

<details><summary>Hint 4</summary>

Work out the most five ordinary rings can score. If it is less than 100, you need the special peg, and the order of the rings matters.

</details>

**Done when** `ringtoss.exe` prints `The giant teddy is yours.` for your five pegs.

### Lab 15B: Potion brewing (45 min)

**Program:** `potion.exe`, built at `-O0`.

A small fantasy game has a cauldron you work one letter at a time: add an ingredient, stir, or bottle the brew. Every ingredient makes the same "Bubble, bubble." sound, so the game never tells you whether you are on the right track. Players say only one recipe makes a Silver Draught.

**Goal:** recover the cauldron's commands, its state and the bottling test, and brew a Silver Draught.

Record the states and commands as a Control-flow diagram in the Note Atlas (`Atlas.cmd`), and each guess as a Hypothesis.

<details><summary>Hint 1</summary>

The switch is on a character, so its range check starts at a letter, not at 0. Most table entries share one target. The cases change two globals; draw one box for each value the first can take and an arrow for each command.

</details>

<details><summary>Hint 2</summary>

One command calls a function with a loop. Decide which kind of loop it is, and what it does to a global on each pass. The bottling test compares that global with a value computed from the other one.

</details>

**Done when** `potion.exe` prints `A perfect Silver Draught!`.

## Check yourself

1. The C says `if (n == 0)`. Which conditional jump do you expect at `-O0` before the body, and why?
2. How can you tell an if-else from a plain `if` in the Listing?
3. You see `cmp dword ptr [rbp-0x8], 9` followed by `jle` to a lower address. What loop condition is that likely to be?
4. What single difference tells a `do`-`while` from a `while` at `-O0`?
5. Name the three parts of a jump table `switch`, and say why the bounds check uses `ja`.
6. What does `continue` compile to in a `for` loop?
7. A jump table's range check is `sub eax, 0x10`, `cmp eax, 6`, `ja`. How many entries does the table have, and which case values can it hold?
8. You see `mov eax, 0xcccccccd`, `imul` and two `shr`. What does the code compute?
9. A function ends with `jmp` to another function instead of `call` and `ret`. What is that called, and what does it mean for the call stack in x64dbg? ([Chapter 11](11-optimized-code.md) covers it.)

<details><summary>Answers</summary>

1. `jne`, around the body. The jump skips the body when the condition is false, so it tests the opposite.
2. An if-else has an unconditional `jmp` at the end of the first block that jumps over the second block.
3. `i < 10` (written by GCC as `i <= 9`) in a `for` or `while` loop.
4. A `do`-`while` has no `jmp` to the test before the body, so the body runs at least once.
5. The bounds check, the table lookup and the indirect jump. `ja` compares unsigned, so negative values look huge and also go to `default`.
6. A jump to the increment, just before the loop test.
7. Seven entries, for indexes 0 to 6. Adding the `sub` back gives case values 16 to 22 (`0x10` to `0x16`); any of them without its own code points to `default`.
8. A division by 10 (an unsigned `/ 10`). The decompiler usually shows it as `/ 10`.
9. A tail call. The middle function leaves no return address behind, so it is missing from the call stack.

</details>

## Beyond this chapter

Extra credit, outside the chapter's time. Each challenge uses this chapter's programs or a copy you change and rebuild. Hints and expected results are in [lab/solutions/ch15/extra-credit.md](../../lab/solutions/ch15/extra-credit.md); try each one first.

Put each changed copy in a folder of your own, outside the repo. Build it from the Devkit shell with the Makefile's flags, for example `gcc -O0 -s -Wall ex1_sparse.c -o ex1_sparse.exe`. Never edit the files in `lab/ch15`; CI checks them.

### 1. The table that disappears (★)

**Goal:** see the point where GCC stops building a jump table.

Copy `ex1_vault.c` and change only the case labels to values far apart, such as 10, 200 and 3000. Rebuild it and open it in Ghidra. Then make a second copy where only one case moves far away and all the others stay put.

**What to check:** is there still a `switchD` label and an indirect `jmp`? How many compares does the chain use, and in what order? In the second copy, what happens to the one case that moved?

### 2. ex1 at -O2 (★★)

**Goal:** find the jump table in optimized code.

From the `lab` folder, build `gcc -O2 -s -Wall ch15/ex1_vault.c -o <your folder>/ex1o2.exe`. Find `main` from its strings and locate the range check, the table and the indirect jump.

**What to check:** which register holds the table's address, and where is it loaded? Does Ghidra still recover the switch, and does it name the same cases? Can you solve the vault from this build alone?

### 3. ex2 from x64dbg alone (★★★)

**Goal:** solve `ex2` without opening Ghidra.

Find `check` from string references and map its loops in graph view. Get the door code with conditional breakpoints, the command line and the dump. Set at least one breakpoint with `bpcnd` rather than through the Breakpoints tab.

**What to check:** can you find the expected array before the compare loop starts? Can you get all eight digits in a single run, with one wrong guess?

## Answer key

Try each exercise for at least 15 minutes before you look here. Addresses depend on your compiler, so they're left out. The checks CI runs are in [lab/solutions/ch15/checks.psd1](../../lab/solutions/ch15/checks.psd1), and [lab/solutions/ch15/solve\_day3.py](../../lab/solutions/ch15/solve.py) computes the answer for `ex2` (and for Chapter 16's `ex3`).

Hints and answers for the challenges in [Beyond this chapter](#beyond-this-chapter) are in [lab/solutions/ch15/extra-credit.md](../../lab/solutions/ch15/extra-credit.md).

| Exercise | Hint | Answer |
| --- | --- | --- |
| 15.1 | Each case either moves `stage` on by one or sets it back to 0 | Highest case 9. Option 4 takes `stage` 0 → 1, then 1 takes it to 2, 6 to 3 and 3 to 4. Option 7 opens the vault when `stage` is 4. Options 2, 5 and 9 reset it; 8 only prints a hint |
| 15.1 answer | Enter one option per line | `4`, `1`, `6`, `3`, `7` |
| 15.2 | The table has one entry for each value from 0 to the highest case | 10 entries, for cases 0 to 9; values outside that range go to the default |
| 15.3 | The condition is checked on every hit, but x64dbg only stops when it is true | It stops only on option 7, and the indirect jump lands on case 7 |
| 15.4 | Look for a jump forward just before each loop body | First loop: `for`, builds 8 digits. Second: `do`-`while`, swaps them end to end. Third: `while`, compares them with your input |
| 15.4 detail | `0x65` is 101 | `x` starts at `0x2A`; each step is `x = (x*37 + 11) % 101`, and the digit is `x % 10`. That gives `03798311`, reversed to `11389730` |
| 15.5 | Break when the bytes differ, not when they match | The door code is `11389730` |
| Lab 15A | Peg 13 triples the next ring that scores | Pegs **13, 14, 13, 14, 12**: two triple 15s and a 10. [walkthrough](../../lab/solutions/ch15/labs.md#lab-15a-ring-toss-scoring) |
| Lab 15B | The bottle test needs potency 17 | Commands **m, e, n, f, s, 5, b**: four ingredients in order and five turns of the spoon. [walkthrough](../../lab/solutions/ch15/labs.md#lab-15b-potion-brewing) |

## Key takeaways

A study guide for this chapter. Read it before you move on, and come back to it when a later chapter builds on this one.

### What's important

- **Every decision is two steps.** A `cmp` or `test` sets the flags, then a conditional jump (a jcc) jumps or falls through. Read the pair together.
- **At `-O0` the jump is inverted.** The jump goes around the body, so it tests the opposite of the C condition. For `||`, only the last test is inverted; a true part jumps straight into the body.
- **The jump tells you the type.** `jl`, `jle`, `jg` and `jge` compare signed values. `jb`, `jbe`, `ja` and `jae` compare unsigned values, which hints at an `unsigned` variable or a pointer.
- **The shape of an if-else.** An unconditional `jmp` at the end of the first block jumps over the second, and the Function Graph shows a diamond. In an else-if ladder, every body ends with a `jmp` to the same place.
- **Two kinds of `switch`.** Few or scattered cases become a chain of compares. Many close cases become a jump table: a range check with `ja`, a table lookup and an indirect `jmp`.
- **MinGW jump table entries are offsets.** Each entry is a signed 4-byte offset from the start of the table, so target = table address + entry. A `sub` before the range check means the lowest case isn't 0.
- **The one rule for loops.** A conditional jump to a lower address is a back edge and closes a loop. A `jmp` forward to the test before the body means `for` or `while`; no such jump means `do`-`while`, whose body always runs once.
- **Magic numbers mean division.** `0xCCCCCCCD` with `imul` and shifts is a division by 10, even at `-O0`. A large odd constant feeding `imul` and `shr` suggests a division.

### What's useful

- **Read Ghidra's switch labels.** Switch recovery names the indirect jump `switchD`, the targets `caseD_1` and so on, and the table `switchdataD`. When recovery fails, read the table by hand: entries = range-check constant + 1.
- **Recover a target yourself.** Add the entry to the table's address and go there with `G`. If you find undefined bytes, press `D` to disassemble them.
- **Bookmark as you go.** Ctrl+D adds a bookmark with a note, and Window → Bookmarks lists them all. Use one for each case or loop you will come back to.
- **Tidy the Listing.** The Edit the Listing fields button shows the field header, where you can turn off the Bytes field. Edit → Tool Options → Listing Fields sets options such as the XREFs limit.
- **Conditional breakpoints.** In the Breakpoints tab, right-click → Edit and set Break Condition, such as `eax == 3`, or use `bpcnd address, condition`. Numbers in x64dbg expressions are hex.
- **The x64dbg command line.** Type a register or `rsp+0x20` to see its value in the Log tab. `[rsp+0x20]` reads 8 bytes, `byte:[rcx]` one byte, and `dump address` shows memory in the dump.
- **Graph view and "let it compute".** Press `G` in x64dbg's disassembly: a jump table fans out, a compare chain looks like a staircase. Often the quickest answer is to break after the program builds a value, then read it.

### The context

This chapter builds on the flags and jumps from [Chapter 4](04-registers-flags-and-jumps.md), the instructions from [Chapter 5](05-reading-assembly.md) and the frames from [Chapter 10](10-the-stack-and-calling-convention.md). The decompiler's output is a guess, and these shapes let you check it or work without it. Menus, command parsers and protocol handlers are built on `switch`, and loops do the decoding, hashing and comparing. [Chapter 16](16-recursion.md) reads code from the Listing alone, and [Chapter 17](17-global-data-and-strings.md) drives a state machine from a global. Later, [Chapter 21](21-bit-flags-enums-and-equates.md) meets a switch over an enum, and [Chapter 23](23-ghidra-scripting.md) looks for a loop's back edge.

**If you remember one thing:** find the back edges and the jump table first; they give you the structure of the whole function.

Next: [Chapter 16: Recursion](16-recursion.md)
