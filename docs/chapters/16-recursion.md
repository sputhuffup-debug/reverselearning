# Chapter 16: Recursion

A recursive function calls itself. In the Listing that is a `call` whose target is the start of the function it is in. Each call gets its own stack frame, which you met in [Chapter 10](10-the-stack-and-calling-convention.md).

This chapter shows how to read such a function, and you solve one from the Listing alone, with the decompiler closed.

Recursion turns up in parsers, tree and directory walkers, sorting, and puzzle checks. It is easy to read once you separate the two jobs: the **base case** that stops, and the **recursive case** that combines smaller answers. Obfuscated code or an unusual compiler can leave you with no useful decompiler output. The habit of reading the Listing first pays off well beyond this chapter.

**Time:** about 1 hour (20 minutes reading, 40 minutes hands-on), plus about 1.25 hours of labs. **Before this chapter:** [Chapter 15](15-branches-loops-and-switches.md); stack frames from [Chapter 10](10-the-stack-and-calling-convention.md). **Programs:** `lab/ch16`, built with `make ch16`.

## Why am I learning this?

Parsers, directory walkers, sorting routines and puzzle checks often call themselves. Follow every nested call in your head and you lose your place within a few levels. Once you recognize recursion, you treat the function as a rule instead of a maze. You find where it stops, see what each self-call receives, and write the whole thing as a few lines of C.

This chapter also has you work with the decompiler closed. Obfuscated code or an unusual compiler can leave you with decompiler output you can't trust. Reading a short function from its assembly alone is the fallback that always works.

**New terms:** [recursion](../glossary.md#recursion), [base case](../glossary.md#base-case), [recursive case](../glossary.md#recursive-case), [call tree](../glossary.md#call-tree), [Function Call Trees](../glossary.md#function-call-trees)

By the end of the chapter you can:

1. Follow a recursive function and work out what it computes.
2. Read a short function from its assembly without the decompiler.

The worked examples follow the conventions in [How to read the worked examples](15-branches-loops-and-switches.md#how-to-read-the-worked-examples).

## Warm-up

Two questions on earlier chapters that this one builds on. Answer them from memory before you look anything up: the effort of recalling is what makes it stick, and a miss shows you what to look back at first. [How to study with this course](../how-to-study.md) explains why.

<details><summary>Quiz: What does a conditional jump to a lower address usually mean?</summary>

- [x] A loop: it is the back edge
- [ ] A function call
- [ ] A `switch`

Jumping back to code that already ran repeats it. That is the one rule for spotting loops. Look back: [Chapter 15](15-branches-loops-and-switches.md).

</details>

<details><summary>Quiz: At `-O0`, where does GCC save the first argument (RCX) at the start of a function?</summary>

- [x] At `[rbp+0x10]`, in the shadow space the caller reserved
- [ ] In RBX
- [ ] In `.data`

The caller always reserves 32 bytes of shadow space, and GCC at `-O0` stores the register arguments there. This chapter shows why that matters when a function calls itself. Look back: [Chapter 10](10-the-stack-and-calling-convention.md).

</details>

## Build the practice program

[**ex3\_tower.c**](../../lab/ch16/ex3_tower.c): a level number checked with a recursive function. Don't read the source until you have finished with the tools.

The build also makes two programs for the [Labs](#labs), `origami.exe` and `family.exe`. Leave them until you get there.

In the Devkit shell (`RE-Portable\Devkit.cmd`, which starts in the repo's `lab` folder), run:

```bash
make ch16     # builds bin/ch16/ex3.exe, origami.exe and family.exe
```

It is built with `-O0` and `-s`, like the earlier programs. Run `bin/ch16/ex3.exe` once with a wrong answer and write down what it prints: the exercise starts by finding `main` from that message.

## A recursive function in the Listing

```c
int fact(int n) {
    if (n <= 1) return 1;
    return n * fact(n - 1);
}
```

```nasm
fact:
    push rbp
    mov  rbp, rsp
    sub  rsp, 0x20                 ; shadow space for the call below
    mov  dword ptr [rbp+0x10], ecx ; save n in its home slot
    cmp  dword ptr [rbp+0x10], 1   ; n <= 1 ?
    jg   .Lrecurse
    mov  eax, 1                    ; base case: return 1
    jmp  .Lend
.Lrecurse:
    mov  eax, dword ptr [rbp+0x10]
    sub  eax, 1
    mov  ecx, eax                  ; argument: n - 1
    call fact                      ; the call to itself
    imul eax, dword ptr [rbp+0x10] ; result * n
.Lend:
    add  rsp, 0x20
    pop  rbp
    ret
```

Each call gets its own frame, so each one has its own `n`. At `-O0` each `n` is saved in the shadow space its caller reserved, just above the return address. When `fact(3)` calls `fact(2)` and then `fact(1)`, three frames sit on the stack at once:

```text
        higher addresses
          |  main's frame                       |
          |    its shadow space: n = 3          |
          |  return address into main           |
          |  fact(3): saved RBP                 |
          |    its shadow space: n = 2          |
          |  return address into fact(3)        |
          |  fact(2): saved RBP                 |
          |    its shadow space: n = 1          |
          |  return address into fact(2)        |
          |  fact(1): saved RBP                 |
 rsp -->  |    its shadow space (unused)        |
        lower addresses
```

`fact(1)` returns 1 in EAX. `fact(2)` multiplies it by its own `n`, which is still in its frame, and returns 2. Then `fact(3)` returns 6.

Look for the **base case** first: the test that returns without calling itself.

### Worked example: a recursive tree walk

```c
struct node { int value; struct node *left; struct node *right; };

int depth(const struct node *t) {
    if (t == NULL)
        return 0;
    int l = depth(t->left);
    int r = depth(t->right);
    return 1 + (l > r ? l : r);
}
```

```text
depth(t):                      t points to a struct; fields at +8 and +0x10 are pointers
    if t == NULL: return 0     base case
    l = depth([t+8])           first self-call
    r = depth([t+0x10])        second self-call
    return 1 + max(l, r)
```

```nasm
depth:
    push rbp
    mov  rbp, rsp
    sub  rsp, 0x30                    ; locals l and r, plus shadow space for the calls
    mov  qword ptr [rbp+0x10], rcx    ; save t in its home slot
    cmp  qword ptr [rbp+0x10], 0      ; base case: t == NULL ?
    jne  .Lrecurse
    mov  eax, 0                       ; return 0
    jmp  .Lend
.Lrecurse:
    mov  rax, qword ptr [rbp+0x10]
    mov  rax, qword ptr [rax+8]       ; t->left
    mov  rcx, rax
    call depth                        ; first call to itself
    mov  dword ptr [rbp-0x4], eax     ; l: saved before the next call can overwrite EAX
    mov  rax, qword ptr [rbp+0x10]
    mov  rax, qword ptr [rax+0x10]    ; t->right
    mov  rcx, rax
    call depth                        ; second call to itself
    mov  dword ptr [rbp-0x8], eax     ; r
    mov  edx, dword ptr [rbp-0x8]
    mov  eax, dword ptr [rbp-0x4]
    cmp  edx, eax
    cmovge eax, edx                   ; eax = the larger of l and r, without a jump
    add  eax, 1
.Lend:
    leave
    ret
```

Read it in three passes.

First, find the test that returns without calling: the base case. Second, for each `call depth`, see what goes into RCX. Third, see where each result is stored and how they are combined.

Two details catch people out. The first result is saved in a local because the second call would overwrite EAX; see [Function calls and return values](15-branches-loops-and-switches.md#function-calls-and-return-values). And `cmovge` picks a value without jumping, so a `max` can hide in one instruction even at `-O0`.

### Losing track in recursion

Don't try to follow the calls in your head. Write the call tree on paper for a tiny input, one line per call, indented by depth:

```text
depth(A)            A has children B and C; B and C have none
  depth(B)
    depth(NULL) -> 0
    depth(NULL) -> 0
  -> 1
  depth(C)
    depth(NULL) -> 0
    depth(NULL) -> 0
  -> 1
-> 2
```

In x64dbg, the Call Stack tab shows one line per call still waiting. Each frame has its own `[rbp+0x10]`, holding its own argument. When lost, press Ctrl+F9 until you are back in a frame you recognize.

In Ghidra, Window → Function Call Trees lists a recursive function among its own outgoing calls. [Chapter 17](17-global-data-and-strings.md) uses the same window on a larger `main`.

<details><summary>Quiz: What do you look for first in a recursive function?</summary>

- [x] The base case: when it returns without calling itself
- [ ] The deepest call
- [ ] The return value

The base case says when the recursion stops. Then read what each self-call receives and how the results are combined.

</details>

<details><summary>Quiz: Each call of a recursive function gets...</summary>

- [x] its own stack frame, with its own locals
- [ ] the same frame as the first call
- [ ] a block of memory on the heap

Every call pushes a return address and builds a new frame, so each level has its own parameters and locals. Deep recursion uses a lot of stack for that reason.

</details>

<details><summary>Quiz: `f(0) = 1` and `f(n) = f(n - 1) + 2`. What is `f(3)`?</summary>

Answer: 7

Unwind it: f(1) = 3, f(2) = 5, f(3) = 7. Writing a call tree for small inputs is the quickest way to read a recursive function.

</details>

## Exercise 16.1: Solve ex3 from the Listing alone (35 min)

Close the Decompiler window before you start (Window → Decompiler opens it again later). Use only the Listing and your notes.

1. Import and analyze `ex3.exe`. Find `main` from "Not this level." in Defined Strings.
2. In `main`, find the range check on your input and write down the two limits.
3. Find the `call` that takes your number, and the compare after it. Write down the constant the result is compared with, in hex and decimal.
4. Follow the call. Rename the function `weave`. Find the instruction that tests the argument at the start, and the value it returns in that case.
5. Find the two calls `weave` makes to itself. For each one, work out which argument it passes. Then find how their results are combined with the argument to make the return value.
6. Write `weave` as three lines of C. Write a few lines of Python that compute it for 1 to 30 and print the level that matches the constant.
7. Open the decompiler again and compare its version with yours.

**Write down:** your C for `weave`, the constant, and the level.

**What you should see.** The range check in step 2 is two compares, one per limit, in the shape of an `||`; see [Short-circuit conditions](15-branches-loops-and-switches.md#short-circuit-conditions). `weave` returns a 64-bit value, so look for RAX rather than EAX, and `add rax, ...` when the results are combined. Signed or unsigned compares (`jle` versus `jbe`) tell you how the argument is typed.

**If you get stuck.** Follow the three passes from the tree walk example. Annotate each instruction with `;` as you go: "arg n", "first result", and so on. Then check your C by hand for the two smallest inputs, comparing it with what the Listing would return for them.

## In the Note Atlas

Draw a recursive function's calls as a **control-flow diagram**, one box per call with its argument, as you would a call tree on paper. Say in its Purpose that it is recursive, and what its base case is.

## Labs

Two labs put this chapter to work on new programs. Build them with `make ch16`.

### Lab 16A: The origami fold counter (30 min)

**Program:** `bin/ch16/origami.exe`, from [labA\_origami.c](../../lab/ch16/labA_origami.c). Don't read the source until you have finished.

A paper-craft club checks its models with a small fold counter. It tells you how many folds the paper crane needs, then asks how many creases the unfolded sheet will show. Nobody in the club can work it out, and the counter won't say.

**Goal:** find the crease count the counter expects, by reading its recursive function in the Listing. Keep the Decompiler window closed, as in Exercise 16.1.

**Hand in:** your C for the recursive function, its base case, and the crease count.

Keep your notes in the Note Atlas (`Atlas.cmd`) with guided analysis on.

<details><summary>Hint 1</summary>

Find `main` from "The fold counter disagrees." in Defined Strings. Your answer goes through `atoi`. Find the value it is compared with, and where that value comes from.

</details>

<details><summary>Hint 2</summary>

The value comes back from a function that `main` calls with a local holding the number of folds. That function calls itself. Find its base case first: the test on the argument, and what it returns without calling.

</details>

<details><summary>Hint 3</summary>

After the self-call, look at the first instruction that uses EAX or RAX. `lea r8d, [rax+rax]` is one way to keep `result + result` while the function works on something else. Your build may use another register.

</details>

<details><summary>Hint 4</summary>

`imul` by `0x55555556` followed by a shift is division by 3; see division by a constant in [Chapter 15](15-branches-loops-and-switches.md#loops-in-the-listing-and-in-x64dbg). The `add` and `sub` after it turn the quotient into a remainder. Then the code picks one of two small constants and adds the saved result.

</details>

<details><summary>Hint 5</summary>

Write the function as three lines of C. Work it out by hand for 1, 2 and 3 folds and check each against the Listing. Then let a few lines of Python compute it for the crane's number of folds.

</details>

**Done when:** `origami.exe` prints `Perfect crane!` for your number.

### Lab 16B: The family-tree explorer (45 min)

**Program:** `bin/ch16/family.exe`, from [labB\_family.c](../../lab/ch16/labB_family.c). Don't read the source until you have finished.

A town archive keeps its oldest family tree in a small explorer program. The archive opens only for the founder of the family line, and only with that person's lineage score. The archivist lost the notes that explain both.

**Goal:** find who the program treats as the founder, and the lineage score it expects. This lab combines recursion with the loops of [Chapter 15](15-branches-loops-and-switches.md) and the `int` tables of [Chapter 5](05-reading-assembly.md).

**Done when:** `family.exe` prints `The family archive opens.`

Keep your notes in the Note Atlas (`Atlas.cmd`) with guided analysis on.

<details><summary>Hint 1</summary>

The tree lives in global `int` tables of 12 entries, where -1 means "nobody". One gives each person's first child, the other the next brother or sister. Draw the tree on paper before you compute anything.

</details>

<details><summary>Hint 2</summary>

The recursive function takes a person and a generation number, and loops over that person's children. Write its call tree for one small branch first. Then copy the tables into a few lines of Python to score the whole tree.

</details>

## Check yourself

1. How do you recognize a recursive function in the Listing?
2. In a recursive function, why is the result of the first self-call stored in a local before the second call?
3. At `-O0`, where does each call of `fact` keep its own `n`, and why don't the calls overwrite each other's?
4. You are stopped deep inside a recursive function in x64dbg and want to get back to `main`. What do you look at, and which key do you press?
5. `cmovge eax, edx` follows `cmp edx, eax`. What does the pair compute?

<details><summary>Answers</summary>

1. It contains a `call` to its own start address. Ghidra's Function Call Trees also list it among its own outgoing calls.
2. The result comes back in EAX or RAX, and the second call returns its own result there too. Without the copy, the first result would be lost.
3. In the shadow space its caller reserved, just above the return address (`[rbp+0x10]` in its own frame). Each call has its own frame, so each `n` sits at a different address.
4. The Call Stack tab, which has one line per call still waiting. Press Ctrl+F9 (run until return) until you are back in a frame you recognize.
5. The larger of EAX and EDX, as signed values, in EAX: a `max` without a jump.

</details>

## Beyond this chapter

Extra credit, outside the chapter's time. Each challenge uses `ex3` or a copy you change and rebuild. Hints and expected results are in [lab/solutions/ch16/extra-credit.md](../../lab/solutions/ch16/extra-credit.md); try each one first.

Put each changed copy in a folder of your own, outside the repo, and build it from the Devkit shell with the Makefile's flags (`-O0 -s -Wall`). Never edit the files in `lab/ch16`; CI checks them.

### 1. See the recursion in both tools (★)

**Goal:** watch `ex3`'s recursion from both sides: the call tree in Ghidra and the live calls in x64dbg.

1. In Ghidra, put the cursor in `weave` and open Window → Function Call Trees. Look at Incoming Calls and Outgoing Calls. `weave` shows up inside its own outgoing calls, and you can keep expanding it.
2. Open the Function Call Trees for `main` too. Note which library functions it calls.
3. In x64dbg, open `ex3.exe` and set a breakpoint on the first instruction of `weave`. Edit it and set Break Condition to `ecx == 1`.
4. Run it and enter `5`. Each time it stops, RCX holds 1, and the arguments of the calls still waiting are on the stack. Press Ctrl+F9 and read RAX to see what `weave(1)` returns.
5. Clear the condition and press F9 a few times. Watch RCX change as the calls go deeper and come back.

**Stretch goal:** set the condition to `0` so the breakpoint never stops. Run with level 10 and read the hit count in the Breakpoints tab. Explain the number.

**Why the condition is on ECX.** At the first instruction of `weave`, the prologue has not run yet, so the argument is still in ECX. A few instructions later it has been copied to the home slot and ECX may be reused. Conditions on arguments belong on the function's first instruction.

**What to check:** what does `weave(1)` return, and why does the breakpoint stop more than once? Explain the stretch goal's hit count.

**What you should see.** With level 5, the breakpoint stops several times, because `weave(1)` is reached along more than one path. Open the Call Stack tab at each stop: the number of `weave` lines changes from stop to stop. The stretch goal's count grows fast with the level, which is why recursion like this is slow for large inputs.

### 2. Recursion versus a loop (★★)

**Goal:** compare a recursive function with the same calculation done in a loop.

Copy `ex3_tower.c` and rewrite `weave` without recursion, using the C you wrote in Exercise 16.1. Rebuild it and check that the same level is still accepted. Then open both builds side by side in Ghidra.

**What to check:** what does Function Call Trees show for each? How many times is the new `weave` called for level 10, compared with the stretch goal of challenge 1? Which loop shape did your version compile to?

### 3. Where did the recursion go? (★★★)

**Goal:** see what `-O2` does to a function with two self-calls.

Build `ex3_tower.c` at `-O2` into your own folder. Find `weave` again and count how many `call` instructions in it target `weave` itself.

**What to check:** how many self-calls are left, and what replaced the others? How long is the function compared with the `-O0` build? Does the decompiler's version still look like your three lines of C?

[Chapter 11](11-optimized-code.md) lists "recursion removed" among the changes `-O2` makes.

## Answer key

Try the exercise for at least 15 minutes before you look here. Addresses depend on your compiler, so they're left out. The checks CI runs are in [lab/solutions/ch16/checks.psd1](../../lab/solutions/ch16/checks.psd1), and [lab/solutions/ch15/solve\_day3.py](../../lab/solutions/ch15/solve.py) computes the level (`python solve.py ex3`).

Hints and answers for the challenges in [Beyond this chapter](#beyond-this-chapter) are in [lab/solutions/ch16/extra-credit.md](../../lab/solutions/ch16/extra-credit.md).

| Exercise | Hint | Answer |
| --- | --- | --- |
| 16.1 | The test at the start checks for `n < 2` | `weave(n)` is `n + 2` for `n < 2`, else `weave(n-1) + weave(n-2) + n`. The constant is `0xA4B5` (42165), and the level is `19` |
| Lab 16A | The base case is `n <= 0`, and every third fold adds one more | `creases(n)` is 0 for `n <= 0`, else `2 * creases(n-1) + (n % 3 == 0 ? 2 : 1)`. The crane has 11 folds, so the answer is `2339`. [walkthrough](../../lab/solutions/ch16/labs.md#lab-16a-the-origami-fold-counter) |
| Lab 16B | The founder is a global index, and each person scores their generation plus 1 | The founder is `hollis` (index 7), and the lineage score is `33`. [walkthrough](../../lab/solutions/ch16/labs.md#lab-16b-the-family-tree-explorer) |

## Key takeaways

A study guide for this chapter. Read it before you move on, and come back to it when a later chapter builds on this one.

### What's important

- **A recursive function calls itself.** In the Listing it has a `call` whose target is the start of the function it is in. Ghidra's Function Call Trees list it among its own outgoing calls.
- **Find the base case first.** The base case is the test that returns without calling itself. The recursive case then combines smaller answers into the result.
- **Each call has its own frame.** At `-O0` each call saves its argument in the shadow space its caller reserved, at `[rbp+0x10]` in its own frame. So the calls don't overwrite each other's values.
- **Results are saved between calls.** The result comes back in EAX or RAX, and the next call returns its own result there too. So the first result is stored in a local before the second call.
- **Read it in three passes.** First the base case, then what goes into RCX for each self-call, then where each result is stored and how they are combined.
- **`cmov` hides a `max`.** `cmp edx, eax` followed by `cmovge eax, edx` picks the larger value without a jump, even at `-O0`.
- **The Listing first.** Obfuscated code or an unusual compiler can leave you with no useful decompiler output. Reading a short function from its assembly alone is a skill you keep.

### What's useful

- **Draw the call tree.** For a tiny input, write one line per call, indented by depth, with each return value. Don't try to follow the calls in your head.
- **Work in the Listing alone.** Close the Decompiler window and reopen it with Window → Decompiler only to compare. Annotate each instruction with `;` as you go, such as "arg n" or "first result".
- **Check your C by hand.** Work out your version for the two smallest inputs and compare it with what the Listing would return. Then a few lines of Python can compute it for a range of inputs.
- **Use the Call Stack tab.** In x64dbg it shows one line per call still waiting. When you are lost, press Ctrl+F9 until you are back in a frame you recognize.
- **Open Function Call Trees.** Window → Function Call Trees shows Incoming Calls and Outgoing Calls for the function under the cursor.
- **Draw a tree stored in tables.** When a recursive function follows "first child" and "next sibling" tables, sketch the tree on paper first. Then the recursion has a shape you can check.
- **Condition on the first instruction.** A breakpoint condition on an argument, such as `ecx == 1`, belongs on the function's first instruction, before the prologue copies ECX away.

### The context

This chapter builds on the stack frames and shadow space from [Chapter 10](10-the-stack-and-calling-convention.md), and on the short-circuit conditions and call results from [Chapter 15](15-branches-loops-and-switches.md). Recursion turns up in parsers, tree and directory walkers, sorting and puzzle checks, and [Chapter 11](11-optimized-code.md) shows that `-O2` can remove it. [Chapter 17](17-global-data-and-strings.md) uses Function Call Trees on a larger `main`, and the habit of reading the Listing first carries through the rest of the course.

**If you remember one thing:** find the base case, then follow what each self-call gets and how the results are combined.

Next: [Chapter 17: Global data and strings](17-global-data-and-strings.md)
