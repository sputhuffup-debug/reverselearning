# Chapter 9: Capstone: solve and patch ex3

In `ex3.exe`, searching for strings won't turn up the key, and the program refuses to run under a debugger. You will use Ghidra to understand it, x64dbg to get past its defenses, and then save a patched copy that accepts any key. Then `ex4.exe` gives you leads that point the wrong way, and you keep a log of each guess as you test and revise it. A checkpoint program then tests everything from Chapters 7 to 9 without help.

**Time:** about 4 hours 40 minutes (20 minutes reading, 4 hours 20 minutes hands-on, including the 45-minute checkpoint and 1 hour 40 minutes of labs). **Before this chapter:** [Chapter 7](07-first-steps-in-ghidra.md) and [Chapter 8](08-first-steps-in-x64dbg.md). **Programs:** `lab/ch09`, built with `make ch09`.

## Why am I learning this?

This chapter adds few new ideas. It asks you to combine the ones you have. Real protections follow the same pattern as `ex3` on a larger scale: hide the data, detect the analyst, and decide with one branch. No single tool beats all three layers. Ghidra reveals the decoder, x64dbg gets you past the debugger check, and a patch makes your change last. Each layer falls to a technique you practiced in Chapters 7 and 8.

You also build the habit that turns a guess into a result. Leads can be wrong, by accident or on purpose. A log of each hypothesis and its test keeps you from building on a false one, and that matters more as programs get bigger.

**New terms:** [anti-debugging](../glossary.md#anti-debugging), [patch](../glossary.md#patch), [NOP](../glossary.md#nop), [hypothesis log](../glossary.md#hypothesis-log).

## Warm-up

Two questions on earlier chapters that this one builds on. Answer them from memory before you look anything up: the effort of recalling is what makes it stick, and a miss shows you what to look back at first. [How to study with this course](../how-to-study.md) explains why.

<details><summary>Quiz: You flipped ZF on a `jz` in x64dbg to take the other branch. Does that last after you restart the program?</summary>

- [ ] Yes, x64dbg saves it
- [x] No, it lasts only for this run

A flag flip changes the running process, not the file. To make a change last, you patch the bytes and save the file, which this chapter does. Look back: [Chapter 8](08-first-steps-in-x64dbg.md).

</details>

<details><summary>Quiz: What is `0x41 ^ 0x20`, in hex?</summary>

Answer: 0x61

0x41 is `A`, and XOR with 0x20 flips one bit, giving 0x61, `a`. XOR with a key flips the same bits each time, which is why XOR decoders are so common. Look back: [Chapter 3](03-numbers-bytes-and-text.md).

</details>

## Build the programs

[**ex3\_crackme.c**](../../lab/ch09/ex3_crackme.c): a key that is only decoded at runtime, plus a debugger check. Don't read it before the answer key.

[**ex4\_decoy.c**](../../lab/ch09/ex4_decoy.c): a password check with misleading leads, for [Exercise 9.4](#exercise-94-the-decoy-when-the-first-guess-is-wrong-35-min). Don't read it before you have solved it.

[**labA\_gpsunlock.c**](../../lab/ch09/labA_gpsunlock.c) and [**labB\_telescope.c**](../../lab/ch09/labB_telescope.c): the two [Labs](#labs) at the end of the chapter, `gpsunlock.exe` and `telescope.exe`. Don't read them before you have solved them.

From the Devkit shell, in the repo's `lab` folder:

```bash
make ch09     # builds bin/ch09/ex3.exe, ex4.exe, checkpoint.exe, gpsunlock.exe and telescope.exe
```

`checkpoint.exe` is for the [Checkpoint](#checkpoint) at the end of the chapter. Its source is in `lab/solutions`, so don't open it.

Run `ex3` once with a wrong key so you know what failure looks like. Start a fresh copy of the [notes template](../templates/analysis-notes.md) for it.

**What you should see.** `make ch09` prints a `gcc` command line for each program. `ex3` asks for a license key and prints "Bad license key." for a wrong one. `ex4` asks for a password and prints "Access denied." for a wrong one.

## Exercise 9.1: Static analysis in Ghidra (25 min)

1. Import and analyze `ex3.exe`. In the Symbol Tree, open Imports and note anything unusual. Which API suggests anti-debugging?
2. Search Defined Strings for the key. You won't find it. Find `main` from "Bad license key." instead.
3. In `main`, find the debugger check and the branch that leads to "Debugger detected. Bye."
4. Find the function called just before `strcmp` and rename it `decode`. Work out what it does to each byte and where it reads the bytes from.
5. Double-click the source array to see its bytes, then decode them by hand or with a few lines of Python. That gives you the key with static analysis alone.

**Why it matters.** Hidden strings are the most common anti-analysis trick. Read the decoder once and you can decode everything it protects, without running the program.

**What you should see.**

- In the Listing, the debugger check is a `CALL RAX` after a `MOV` from the IAT. The decompiler shows a plain call to `IsDebuggerPresent`.
- `decode` takes a pointer to a buffer in `main`'s frame and a number. Its loop reads a byte from a global array, changes it, and writes it to the buffer.
- The source array is in `.rdata`, labeled `DAT_` plus its address, shown as bytes rather than text.

**Background:** [XOR](03-numbers-bytes-and-text.md#xor) covers the operation and how to undo it. [Imports and the IAT](06-a-program-in-memory.md#imports-and-the-iat) explains the `CALL RAX`. [Worked example: ex3's main](10-the-stack-and-calling-convention.md#worked-example-ex3s-main) in Chapter 10 reads this `main` line by line; save it for after this chapter, because it gives the answers away.

**If it doesn't match.**

- The byte count is not stored with the array; it is the loop's bound. Find where the bound is set, often an argument passed in EDX.
- If your decoded key ends in odd characters, you decoded too many bytes. Stop at the loop's bound.

### Another example: an in-place XOR decoder that stops at zero

This decoder is shaped differently from `ex3`'s. It changes the buffer in place, walks it with a pointer, and stops at the first zero byte instead of after a count.

```c
static unsigned char msg[] = { 0x12, 0x3F, 0x36, 0x36, 0x35, 0x7B, 0x00 };

static void unhide(unsigned char *p) {
    while (*p) {
        *p ^= 0x5A;
        p++;
    }
}
```

The loop body at `-O0` (offsets vary):

```
mov   rax, qword ptr [rbp+0x10]      ; p
movzx eax, byte ptr [rax]            ; load *p
xor   eax, 0x5a                      ; the key
mov   edx, eax
mov   rax, qword ptr [rbp+0x10]
mov   byte ptr [rax], dl             ; store it back in place
add   qword ptr [rbp+0x10], 0x1      ; p++
```

The reverser's notes and decode:

```
unhide(p): each byte until 0 ^= 0x5A, in place; msg is in .data (writable)
```

```python
data = bytes([0x12, 0x3F, 0x36, 0x36, 0x35, 0x7B])
print(bytes(b ^ 0x5A for b in data))   # b'Hello!'
```

The array is in `.data`, not `.rdata`, because the program writes to it. For any XOR decoder you need the same three facts: where the bytes are, the key, and how many bytes.

**Background:** [Where each kind of variable lives](06-a-program-in-memory.md#where-each-kind-of-variable-lives) explains `.data` versus `.rdata`.

## Exercise 9.2: Dynamic analysis in x64dbg (25 min)

1. Open `ex3.exe` in x64dbg and press F9 until it exits. Confirm that it prints "Debugger detected."
2. Restart it (Ctrl+F2). Find the call to `IsDebuggerPresent` in `main` (line up the addresses as in [Exercise 8.3](08-first-steps-in-x64dbg.md#exercise-83-line-up-the-addresses-in-both-tools-20-min), or search for the "Debugger detected" string). Break on the instruction just after the call and set RAX to `0`.
3. Set a breakpoint on the `strcmp` call, run it, and enter any key.
4. When it stops, follow RCX and RDX in the dump. The decoded key is sitting in memory. Check that it matches what you got in Exercise 9.1.

x64dbg can also hide itself from this check: Debug → Advanced → Hide debugger (PEB). Try it after you have done the bypass by hand. The kit also has **ScyllaHide**, an x64dbg plugin that hides the debugger from many more checks than this one (Plugins → ScyllaHide → Options, then restart the program). Analysts use it once they know where a program's checks are; using it before you have found the check hides the very code you were asked to explain.

**Why it matters.** An anti-debugging check is just code with an answer in a register; find it and you control the answer.

**What you should see.** RAX is 1 just after the `IsDebuggerPresent` call. After you set it to 0, the `test` sets ZF and the jump skips the exit. At step 4 the key is in a stack buffer, not `.rdata`, because it only exists after `decode` runs.

**Background:** [cmp, test and conditional jumps](04-registers-flags-and-jumps.md#cmp-test-and-conditional-jumps) shows how a return value becomes a branch. [Flipping ZF to take the other branch](04-registers-flags-and-jumps.md#flipping-zf-to-take-the-other-branch) ends with this exact RAX trick.

**If it doesn't match.** If you set RAX before the call runs, the call overwrites it. Set it while paused on the instruction after the call.

<details><summary>Quiz: A program calls `IsDebuggerPresent` and exits if it returns non-zero. For one run, what makes it carry on?</summary>

- [x] Set RAX to 0 on the instruction just after the call
- [ ] Set RAX to 0 on the `call` instruction itself
- [ ] Close the debugger first

The call writes its result into RAX, so a change made before it is overwritten. Change RAX once the call has returned, before the `test` reads it. A patch makes the change permanent.

</details>

## Exercise 9.3: Patch the program (30 min)

1. Find the conditional jump after the `IsDebuggerPresent` call and work out where it goes. Then apply the rule below: select it, press Space and rewrite it so the program never reaches "Debugger detected", whether or not a debugger is attached.
2. Do the same for the jump after `strcmp`, so the program always reaches "License OK. Welcome!" Check where that jump goes too; the two jumps don't need the same fix.
3. Save it with File → Patch file (Ctrl+P) → Patch File, as `ex3_patched.exe`. Never overwrite the original.
4. Close x64dbg, run `ex3_patched.exe` normally and enter any key. It should accept it.
5. Compare the two files byte by byte. Open `ex3.exe` in `ImHex.cmd`, then open `ex3_patched.exe` too, and open ImHex's diffing view from its **View** menu, with one file on each side. Only the bytes you patched differ. Check their file offsets against the sum from [Exercise 6.2](06-a-program-in-memory.md#exercise-62-file-offsets-and-addresses-20-min). In the Devkit shell, `cmp -l ex3.exe ex3_patched.exe` lists the same differences: each line is a file offset (in decimal, counting from 1) and the old and new byte (in octal).

**Deliverable:** a half-page write-up covering the key, how the key is hidden, how the debugger check works, the two addresses you patched (as offsets from the image base), and what each patch changed.

**Why it matters.** A flag flip lasts one run; a patch lasts. Patching also tests a theory: if one changed jump changes the behavior, you found the decision.

**Choosing NOP or jmp.** First ask where you want execution to go. If the path you want is the fall-through, NOP the jump. If the path you want is the jump's target, make it an unconditional `jmp`.

**What you should see.** Before saving, the Patch dialog lists every changed byte with its old and new value. The saved copy runs without x64dbg and accepts any key. In Step 5 the diffing view marks only the changed bytes: one for each jump you turned into a `jmp`, or two for each one you replaced with NOPs.

**Background:** [cmp, test and conditional jumps](04-registers-flags-and-jumps.md#cmp-test-and-conditional-jumps) defines falling through. Question 8 in [Chapter 5's Check yourself](05-reading-assembly.md#check-yourself) patches a jump the same way.

### Another example: patching the door-code checker

The first jump in [Chapter 7's door-code checker](07-first-steps-in-ghidra.md#another-example-a-length-check-then-memcmp), with its bytes (offsets from the function start):

```
18:  48 83 f8 09     cmp  rax, 0x9
1c:  74 07           je   0x25          ; length ok: go to the compare
1e:  b8 00 00 00 00  mov  eax, 0x0      ; length wrong: return 0
23:  eb 29           jmp  <end>
```

The path you want is the target, `0x25`. NOPing `74 07` would always fall into `return 0`. Changing `74` (`je`) to `EB` (`jmp`) keeps the size and always skips the failure; the `memcmp` check needs the same fix.

Short jumps are 2 bytes: `74` is `je`, `75` is `jne` and `EB` is `jmp`; `90` is `nop`. Longer jumps start with `0F 84`, `0F 85` or `E9`.

**If it doesn't match.**

- If the patched copy always prints "Debugger detected", that patch sent execution the wrong way. Check where the original jump went, then apply the rule above.
- For the write-up, subtract the base from each x64dbg address. The offsets then match Ghidra's addresses minus `0x140000000`.

<details><summary>Quiz: You want execution to reach a conditional jump's target every time. What do you patch the jump to?</summary>

- [ ] NOPs
- [x] An unconditional `jmp` to the same target
- [ ] The opposite condition

Ask where you want execution to go. If you want the target, make the jump unconditional; if you want the fall-through, NOP it. Reversing the condition only swaps which inputs pass.

</details>

## Exercise 9.4: The decoy: when the first guess is wrong (35 min)

So far each first lead was right: the string led to the check, and the check held the answer. Real programs are not always that helpful. Some leads point the wrong way by accident, such as old code or a debug message. Some point the wrong way on purpose. `ex4.exe` has several leads like that.

**Understand.** A wrong first guess is normal. The mistake is to keep it without testing it. Write each guess as a five-part log entry, so you can see when the evidence stops fitting:

| Entry | What you write |
| --- | --- |
| Hypothesis | The guess, precise enough to test |
| Evidence | What made you think it: a string, a reference, a name, a run |
| Test | The cheapest run or check that could prove it wrong |
| What the test showed | The output, exit code, register or reference you saw |
| Revised conclusion | Confirmed, refuted or changed, and the next guess it leads to |

This is the [Form hypotheses](02-approaching-an-unknown-program.md#form-hypotheses) method from Chapter 2, with the result split in two. "What the test showed" is a fact. "Revised conclusion" is what you think it means. Keep them apart, so a later reader can check your reasoning.

In the Note Atlas (`Atlas.cmd`), use the program's **Hypotheses** part. It has a column for each of the five entries: Hypothesis, Evidence, Test, What the test showed, and Revised conclusion. Set Result to confirmed or refuted, and when the revised conclusion is a new guess, start the next row with it. The [notes template](../templates/analysis-notes.md) works the same way on paper.

**Observe.** A small example program, not `ex4`, prints "Denied." for a wrong code. Its only key-like string is `GUEST-0000`. Here is a reverser's log for it:

| | H1 | H2 |
| --- | --- | --- |
| Hypothesis | The code is `GUEST-0000` | Any 6-character code that starts with `Z` passes |
| Evidence | The only key-like string; one function uses it | H1's test: the function compares the length with 6 and the first byte with `0x5A` |
| Test | Run it with `GUEST-0000`. Then show the string's references (Ctrl+Shift+F) | Run it with `Zabcde` and with `Yabcde` |
| What the test showed | "Denied.", exit 1. The one reference loads the string into RDX for a `printf("[auth] checking %s")`. A breakpoint on `cmp rax, 0x6` shows RAX = `0xA`, the length of `GUEST-0000` | `Zabcde`: "Welcome.", exit 0. `Yabcde`: "Denied.", exit 1 |
| Revised conclusion | Refuted. The string is only printed. The decision is a length check and a first-byte check. Leads to H2 | Confirmed. Any code that fits the two checks passes |

Two things made H1 fail fast. The test was cheap: one run. And the reference check asked what the code does with the string, not only where it is.

**Practice.** Solve `bin/ch09/ex4.exe`. It asks for a password and prints "Access granted." for the right one. Don't open `ex4_decoy.c` or the solutions folder. Keep a log entry for every guess, including the ones that fail. Before each test, write in the Test cell what you expect to see.

1. Triage it as in Chapter 2. Run it with a wrong password and note the output and exit code (`echo $?`). List the strings that look like passwords, and the messages.
2. Write H1 from the strongest lead you have. Test it by running the program with it. Then check the evidence with Ghidra: show the references to the string and read what the code does with it.
3. Show the references to "Access granted." How many functions use it? For each one, ask which inputs reach that `puts`. A run that prints the success message is not a pass unless the exit code agrees.
4. Find the function that decides. Count the paths in `main` that print "Access denied." and write down what each one checks. The same message from different checks means one wrong run can't tell you which check failed.
5. When a run and the code disagree, break on the compare in x64dbg. Before you run to it, predict the two values it compares. Then read both registers and see which side your input became.
6. Keep revising until a run prints "Access granted." with exit code 0.

**Deliverable:** your hypothesis log, with at least three entries, and a run that shows the password working.

**Why it matters.** Strings, names and log messages are clues, not facts. A program can carry an old password, a misleading log tag or a test path. Testing each guess is how you find out which clues are real.

**What you should see.** Several strings look promising, and at least one of them fails. Some runs print extra `[...]` log lines; read them as data, not as the truth about the code. Every failure prints the same message, so the debugger, not the output, tells you which check stopped you.

**If it doesn't match.**

- If a run prints "Access granted." but the exit code is not 0, look at which function printed it and how you reached that function.
- If the stored data looks like the answer but fails, read the instructions between the load of your input and the `cmp`. Something may change your input before the compare.
- A function's log message may name it. Treat that name as a guess too, and rename the function only after you have read what it does.

**Apply.** The [Checkpoint](#checkpoint) below has no step-by-step help. Keep the same five-part log for it.

<details><summary>Quiz: A promising string turned out to be a decoy. What belongs in your notes?</summary>

- [ ] Nothing: delete the guess
- [x] The guess, marked as tested and wrong, with how you tested it
- [ ] The guess, still marked as a guess

A refuted guess is a result. Keeping it, with the test, stops you (or a reader) from testing the same idea again, and shows how you reached the real answer.

</details>

## Checkpoint

Allow about 45 minutes. Solve `bin/ch09/checkpoint.exe` on your own, without opening its source or the solutions folder. Everything it needs was covered in Chapters 7 to 9.

Work the way [Chapter 2](02-approaching-an-unknown-program.md) describes, and fill in a fresh copy of the [notes template](../templates/analysis-notes.md) as you go. Use both tools: Ghidra to read and rename, x64dbg to confirm.

**Hand in:**

- the code that makes it print its success message, and a run that shows it
- your filled-in notes: each check the program makes, the functions you renamed, and how you found each one
- one runtime bypass in x64dbg: which flag or register you changed, and where
- a patched copy that accepts any input, with the offset and the old and new bytes of each patched instruction

Afterwards, allow 10 minutes to check your work against [lab/solutions/ch09/checkpoint.md](../../lab/solutions/ch09/checkpoint.md), which contains spoilers. It has the answer, a model write-up and the common mistakes.

## In the Note Atlas

The **Protections** part of a program's notes records each obstacle: a debugger check, encoded data, a trial or expiry check, a decoy. Note how it works, how you found it, and how you got past it (flip a flag, patch, hide the debugger, decode by hand). Link it with ⛓ to the evidence and the patch plan. Lab 9B's observatory trial is a good first entry.

## Labs

Two labs put this chapter to work on new programs. Build them with `make ch09`.

### Lab 9A: Unlock the offshore charts (40 min)

**Program:** `bin/ch09/gpsunlock.exe`, from [labA\_gpsunlock.c](../../lab/ch09/labA_gpsunlock.c). Don't open the source until you have solved it.

A fishing boat's chart plotter, the TideLine 5, keeps its offshore charts locked until you type an unlock key. The skipper paid for the key, but the note with it went overboard. The plotter also seems to restart whenever an analyst attaches a debugger.

**Goal:** recover the key in Ghidra, confirm it in x64dbg past the debugger check, and save a patched copy that accepts any key.

**Hand in:** the key; how it is hidden (where the bytes are, what each byte is XORed with, and how many bytes); and the two jumps you patched, as offsets with their old and new bytes.

Keep your notes in the Note Atlas (`Atlas.cmd`), with a Hypotheses row for each guess about the decoder.

<details><summary>Hint 1</summary>

The restart message never says "debugger". Start from the imports, as in Exercise 9.1, and follow the unusual API to the message it leads to.

</details>

<details><summary>Hint 2</summary>

Find the function called right before `strcmp` and read its loop. The value it XORs each byte with is not a single constant. Write it down as a formula of the loop counter.

</details>

<details><summary>Hint 3</summary>

If only your first decoded character makes sense, you used the first byte's key for every byte. Work out the key again for each position, and keep only the low 8 bits.

</details>

<details><summary>Hint 4</summary>

To confirm in x64dbg, repeat Exercise 9.2: set RAX to 0 on the instruction after the debugger check, then break on the `strcmp` call and follow its arguments in the dump.

</details>

<details><summary>Hint 5</summary>

For the patch, ask of each jump where you want execution to go, then apply the NOP-or-`jmp` rule from Exercise 9.3. The two jumps need different fixes.

</details>

**Done when:** `gpsunlock.exe` prints "Offshore charts unlocked. Tight lines!" and exits with 0 for your key, and your patched copy does the same for any key, both outside and inside x64dbg.

### Lab 9B: The observatory's expired trial (60 min)

**Program:** `bin/ch09/telescope.exe`, from [labB\_telescope.c](../../lab/ch09/labB_telescope.c). Don't open the source until you have solved it.

A small club observatory plans its nights with the Nightglass scheduler. Its trial has ended, and now it asks for an observatory key before it will plan anything. The club treasurer bought a key but can't find it. Under a debugger the scheduler reports a fault with the telescope mount.

**Goal:** two results. First, the observatory key. Second, a patched copy that never asks for a key and goes straight to tonight's schedule, even under x64dbg. Keep a hypothesis log as in Exercise 9.4.

Keep your notes in the Note Atlas (`Atlas.cmd`); its Hypotheses part has the five columns from Exercise 9.4.

**Done when:** `telescope.exe` prints "Key accepted. Full version unlocked." and exits with 0 for your key. Your patched copy prints "Dome opening. Clear skies!" without asking for a key, both outside and inside x64dbg.

<details><summary>Hint 1</summary>

There is no `strcmp` to break on this time. Find the buffer the decoder writes and read it after the decoder returns. Check what your input must look like for the decoder to run at all.

</details>

<details><summary>Hint 2</summary>

The trial decision is a compare of one number with 0. You can patch the jump after it, or the stored data the number comes from. Either is fine; write down which you chose and what the patched copy prints as a result.

</details>

## Check yourself

1. Why doesn't Defined Strings show `ex3`'s key?
2. What three facts do you need to undo any XOR decoder?
3. You set RAX to 0 while paused on the `call` to `IsDebuggerPresent`, then press F9. The program still says "Debugger detected.". Why?
4. A conditional jump leads to the code you want to reach. Do you NOP it or turn it into a `jmp`?
5. A short `jne` has the bytes `75 0C`. Which bytes make it always jump, and which make it never jump?
6. Why is a flag flip in x64dbg not enough for the Exercise 9.3 deliverable?
7. In the `unhide` example, why is `msg` in `.data` rather than `.rdata`?
8. Your decoded key ends in a few odd characters. What went wrong?
9. What are the five entries of a hypothesis log, and why keep "what the test showed" apart from "revised conclusion"?
10. A function's log message says `[check_license]`. Should you rename the function `check_license`?
11. Two functions reference the success message. How do you tell which one is the real success path?
12. Every failed check prints the same message. How do you find out which check stopped your input?
13. A string from the stored data has the right length but fails. What should you look for next?

<details><summary>Answers</summary>

1. It is stored XOR-encoded in `.rdata`. The readable key only exists in a stack buffer after `decode` runs.
2. Where the bytes are, the key, and how many bytes (or what stops the loop).
3. The call runs after your change and writes its own result to RAX. Set RAX on the instruction after the call.
4. Turn it into a `jmp`. NOP a jump only when the path you want is the fall-through.
5. `EB 0C` always jumps. `90 90` never jumps, so execution falls through.
6. A flip lasts one run in the debugger. A patch saved to a file lasts and runs without x64dbg.
7. The program writes the decoded bytes back into the array, so it must be writable.
8. You decoded more bytes than the loop does. Stop at the loop's bound.
9. Hypothesis, evidence, test, what the test showed, and revised conclusion. The first is a fact anyone can check; the second is your reading of it, and it may be wrong.
10. Not yet. A log message is a clue, not a fact. Read what the function does, then name it for that.
11. Find which inputs reach each `puts`, and check the exit code. The real path is the one reached only after the checks pass, with exit code 0.
12. Break on each check in x64dbg, or read the branch before each failure message. The output alone can't tell them apart.
13. The instructions between loading your input and the `cmp`. The input may be transformed before the compare, so the stored data is not the answer.

</details>

## Beyond this chapter

These optional challenges go past the chapter's exercises and get harder in turn. They are outside the chapter's time estimate. Hints and expected results are in [lab/solutions/ch09/extra-credit.md](../../lab/solutions/ch09/extra-credit.md), which contains spoilers.

Never edit the files in `lab/ch09`. Save each patched program under a new name, and for your own crackme, build it in a scratch folder as [Chapter 7](07-first-steps-in-ghidra.md#beyond-this-chapter) shows.

### 1. Catch the key as it is written (★★)

**Goal:** get `ex3`'s key in x64dbg without a breakpoint on `strcmp`. Stop on the call to `decode`, note where its output buffer is, step over the call, and read the buffer in the dump.

**Hand in:** the buffer's offset from RBP, taken from the instruction that loads it, and the buffer's dump line before and after `decode` runs.

### 2. Make ex3 tell you its key (★★★)

**Goal:** patch a copy of `ex3.exe` so that a wrong key prints the real key instead of "Bad license key.". Change only the instruction that loads the message for `puts`.

**Hand in:** the patched file, the instruction's original and new text and bytes, and a run of the patched copy outside the debugger.

### 3. Write a crackme for a partner (★★★)

**Goal:** write a small C program that checks a password with two ideas from Chapters 7 to 9, such as a length check and an XOR-hidden secret. Build it with `gcc -O0 -s` and swap `.exe` files with a partner. Keep it benign: no file, network or registry access.

**Hand in:** your partner's secret, a half-page write-up of how you found it, and the offsets of anything you patched.

For more practice, solve beginner crackmes from [crackmes.one](https://crackmes.one) in your VM.

## Answer key

Try each exercise for at least 15 minutes before you look here. Addresses depend on your compiler, so they're left out.

| Exercise | Hint | Answer |
| --- | --- | --- |
| 9.1 | Look for `^ 0x42` in the decode loop | Each of the 14 bytes is XORed with `0x42`; the key is `R3v3rs1ng_D4y1` |
| 9.2 | `IsDebuggerPresent` returns 1 in RAX when a debugger is attached | Setting RAX to 0 after the call skips the exit; the decoded key is in the second `strcmp` argument (RDX) |
| 9.3 | Patch the jumps, not the calls. Ask where each jump goes | The jump after `IsDebuggerPresent` (`je`/`jz`) skips the "Debugger detected" exit, so its target is the path you want: change it to an unconditional `jmp`. NOPing it, or reversing it, sends every run into the exit. The jump after `strcmp` (`jne`/`jnz`) leads to "Bad license key", so NOP it. Saving with Patch File keeps the original intact |
| 9.4 | The compare in the function `main` calls after the length check is `cmp cl, al`; read CL and AL | The password is `b4ckTr4k`. `OpenSesame2024` only picks a log line in the function tagged `[verify_password]`, which passes any printable input. `self_test` also prints "Access granted." but only for `--self-test`, with exit code 2. After a length check of 8, each input byte XOR `0x06` must equal `d2emRt2m`, so `d2emRt2m` itself fails. A model log is in [lab/solutions/ch09/decoy.md](../../lab/solutions/ch09/decoy.md) |
| Lab 9A | The XOR key changes with the byte's position | The key is **`Sh04l-W4ter`**: 11 bytes, byte *i* XOR `0x21 + 3*i`. Change the `je` after `IsDebuggerPresent` to `jmp`, and NOP the `jne` after `strcmp`. [walkthrough](../../lab/solutions/ch09/labs.md#lab-9a-unlock-the-offshore-charts) |
| Lab 9B | Type 12 characters, so the decoder runs; read its output buffer | The key is **`Andr0meda-31`**: the XOR key starts at `0x5A` and becomes `k*5 + 1` after each byte. Patch the `je` after `IsDebuggerPresent` to `jmp`, and the `jg` after the trial compare to `jmp` (or change the stored nights). [walkthrough](../../lab/solutions/ch09/labs.md#lab-9b-the-observatorys-expired-trial) |

## Cheat sheet

The keys and menus from Chapters 7 to 9 in one table. These are the defaults for both tools; you can change any of them in each tool's key bindings settings. The [Ghidra reference](../ghidra-reference.md) and [x64dbg reference](../x64dbg-reference.md) list every feature the course teaches.

| Task | Ghidra | x64dbg |
| --- | --- | --- |
| Go to an address | `G` | Ctrl+G |
| Go back | Alt+← | `-` (minus) |
| Rename | `L` | `:` (label) |
| Comment | `;` | `;` |
| References to the selection | Ctrl+Shift+F | `X` |
| Find strings | Window → Defined Strings | Right-click → Search for → Current Module → String references |
| Change a type | Ctrl+L | n/a |
| Breakpoint | n/a | F2 |
| Run / step over / step into | n/a | F9 / F8 / F7 |
| Run until the function returns | n/a | Ctrl+F9 |
| Edit an instruction | Ctrl+Shift+G (Patch Instruction) | Space |
| Save patches | File → Export Program (Original File) | Ctrl+P → Patch File |

## Key takeaways

A study guide for this chapter. Read it before you move on, and come back to it when a later chapter builds on this one.

### What's important

- **Layered protections.** Real protections hide the data, detect the analyst, and decide with one branch. You beat each layer with a technique from Chapters 7 and 8.
- **Hidden strings.** A key stored encoded won't show in Defined Strings. Read the decoder once and you can decode everything it protects without running the program.
- **Three facts for any XOR decoder.** You need where the bytes are, the key, and how many bytes (or what stops the loop). The count is the loop's bound, not something stored with the array.
- **Anti-debugging is code.** A check such as `IsDebuggerPresent` leaves its answer in a register. Find it and you control the answer.
- **Static and dynamic agree.** Decode the key by reading the code in Ghidra, then confirm it in memory in x64dbg. Two methods that agree give you confidence.
- **Patches last, flips don't.** A flag flip lasts one run in the debugger. A patch saved to a file runs without x64dbg, and it tests your theory: one changed jump changes the behavior.
- **Test every guess.** Strings, function names and log messages are clues, not facts. Write each guess with its evidence and the cheapest test, then revise it when the test disagrees.
- **Facts apart from conclusions.** Log what the test showed separately from what you concluded. A refuted guess is a result: it rules something out.
- **NOP or jmp.** First ask where you want execution to go. NOP the jump if the path you want is the fall-through; make it an unconditional `jmp` if the path you want is its target.

### What's useful

- **Build the programs.** From the Devkit shell, `make ch09` builds `bin/ch09/ex3.exe`, `ex4.exe` and `checkpoint.exe`, and the labs `gpsunlock.exe` and `telescope.exe`.
- **Check the imports.** In the Symbol Tree, open Imports and look for anything unusual. An API such as `IsDebuggerPresent` suggests anti-debugging.
- **Set RAX after the call.** Break on the instruction after the call before you change RAX. Set it on the `call` and the call overwrites it.
- **Hide debugger (PEB).** Debug → Advanced → Hide debugger (PEB) hides x64dbg from this kind of check. Try it after you have done the bypass by hand.
- **Short jump bytes.** `74` is `je`, `75` is `jne`, `EB` is `jmp` and `90` is `nop`. Changing `74` to `EB` keeps the size the same.
- **Save a patch.** In x64dbg, File → Patch file (Ctrl+P) → Patch File, under a new name. Never overwrite the original.
- **Check a patch.** ImHex's diffing view, or `cmp -l original.exe patched.exe` in the Devkit shell, shows exactly which bytes changed, at which file offsets.
- **ScyllaHide.** Plugins → ScyllaHide → Options in x64dbg hides the debugger from many checks at once. Use it after you have found and understood each check by hand.
- **Hypothesis log.** Five entries per guess: hypothesis, evidence, test, what the test showed, revised conclusion. Keep it in the Note Atlas's Hypotheses part (`Atlas.cmd`) or the notes template.
- **Testing a lead.** Run it with the guess, show the references to the string to see what the code does with it, and break on the compare in x64dbg to see both values.
- **Same message, many checks.** When several checks print the same failure, the output can't say which one failed. Read the branches or break on each check.
- **Patch the data or the code.** A check on a stored value falls to a patch of its jump or of the value it reads. Say which you chose; they can print different things.
- **Report offsets.** Subtract the base from each x64dbg address, so your write-up matches Ghidra's addresses minus `0x140000000`.

### The context

This capstone puts together the static work of [Chapter 7](07-first-steps-in-ghidra.md) and the dynamic work of [Chapter 8](08-first-steps-in-x64dbg.md), with XOR from [Chapter 3](03-numbers-bytes-and-text.md) and conditional jumps from [Chapter 4](04-registers-flags-and-jumps.md). The decoy exercise and the checkpoint then test the [Chapter 2](02-approaching-an-unknown-program.md) method on their own, including what to do when a guess fails. Hiding data, detecting the analyst and deciding with one branch is the shape of many real protections, only larger. [Chapter 10](10-the-stack-and-calling-convention.md) explains the stack and calls you stepped over, [Chapter 11](11-optimized-code.md) shows the same programs at `-O2`, and [Chapter 23](23-ghidra-scripting.md) decodes hidden data with Ghidra scripts.

**If you remember one thing:** every protection ends in a branch on a value, so find the value and you decide the branch.

**Coming up:** [Chapter 10](10-the-stack-and-calling-convention.md) explains the stack and the calling convention behind every `call` you stepped over. [Chapter 11](11-optimized-code.md) compiles these same programs with `-O2` and shows how much harder the code is to read. [Chapter 23](23-ghidra-scripting.md) writes Ghidra scripts that decode hidden data like `ex3`'s key automatically.

Next: [Chapter 10: The stack and the calling convention](10-the-stack-and-calling-convention.md)
