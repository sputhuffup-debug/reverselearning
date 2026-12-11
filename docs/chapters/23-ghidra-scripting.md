# Chapter 23: Ghidra scripting

This chapter closes Part 6, and with it the course's foundations. Since Chapter 7 you have found things by hand: strings, references, calls, arrays and structs. Now you write Ghidra scripts in Java that do the same work for you. Every script automates a task you first solve by hand, so you always know what the right output looks like.

**Time:** about 6.5 hours (1.5 reading and the tour, 5 hands-on), plus about 2 hours 15 minutes of [labs](#labs). **Before this chapter:** [Chapter 22](22-just-enough-java.md), and [Chapter 9](09-capstone-solve-and-patch-ex3.md) for `ex3`. **Programs:** `lab/ch23`, built with `make ch23`. Exercises 23.1 to 23.3 also use `ex1` from `lab/ch07` and `ex3` from `lab/ch09`, built with `make ch07` and `make ch09`.

## Why am I learning this?

Real programs are big. Chapter 7's `ex1` has about a hundred functions, and a real application has thousands. Clicking through each one is slow, and you will miss some. A script fixes three problems at once:

- **Scale.** A script checks every function, every call or every byte in a second. Decoding 20 messages by hand takes an hour; the capstone's script does it instantly.
- **Repeatability.** Analysis is rarely done once. When a new build of a program arrives, you run the same script again instead of redoing the clicks.
- **Sharing.** A script is a precise record of how you found something. A colleague can read it, run it and check your result, which a list of screenshots can't offer.

A script never replaces understanding. It only does what you tell it, so you must know the answer's shape first. That is why every exercise here starts by hand.

**New terms:** [Ghidra script](../glossary.md#ghidra-script), [Script Manager](../glossary.md#script-manager), [thunk](../glossary.md#thunk), [reference type](../glossary.md#reference-type), [scalar](../glossary.md#scalar)

**What you will be able to do**

1. Open the Script Manager, add the course's script folder, and run, edit and re-run a script.
2. Read a script's output in the console, and find an API call in Ghidra's API documentation.
3. Walk every function in a program and print its address and size.
4. Follow references in a script: from a string to the code that uses it, and from a call to its arguments.
5. Read bytes from the program and decode them: `ex3`'s key, then a table of 20 encoded messages.
6. Explain every line of the scripts you write.
7. Solve a blind checkpoint with the five steps: decode a few records by hand, then script the rest.

**What you need**

- The portable kit built by `Build-PortableRE.ps1`, as in [Chapter 1](01-setting-up-the-lab.md). Ghidra compiles scripts with the kit's JDK, so nothing else needs installing.
- The course repo. Its `lab/ch23` folder holds this chapter's practice program, and `lab/ch23/scripts` holds the five script skeletons, plus two for the labs.
- `ex1` from Chapter 7 and `ex3` from Chapter 9, built with `make ch07` and `make ch09`.
- The skills from Chapters 7 to 9: strings, references and renaming. The struct layouts from [Chapter 19](19-structs-arrays-and-pointers.md) help with the capstone.
- No Java experience beyond [Chapter 22](22-just-enough-java.md). You need variables, `if`, loops and method calls; this chapter explains anything beyond that.

The checkpoint uses the method from [Chapter 2](02-approaching-an-unknown-program.md) and its [analysis notes template](../templates/analysis-notes.md).

You don't need to memorize the earlier chapters. Throughout, a short "Background:" note links to the exact section that explains the idea in front of you. Follow it when a step doesn't make sense, then come back.

**Lab rules.** The rules from Chapter 1 still apply. Work in a VM with a snapshot, analyze only the practice programs, and keep notes. Here your notes also hold your finished scripts, with a comment on every line.

## Warm-up

Two questions on earlier chapters that this one builds on. Answer them from memory before you look anything up: the effort of recalling is what makes it stick, and a miss shows you what to look back at first. [How to study with this course](../how-to-study.md) explains why.

<details><summary>Quiz: In Java, what happens when you call a method on `null`?</summary>

- [x] It throws a `NullPointerException`
- [ ] It returns 0
- [ ] Nothing

Many Ghidra lookups return `null` when they find nothing, so a script checks before it calls a method on the result. Look back: [Chapter 22](22-just-enough-java.md).

</details>

<details><summary>Quiz: Which Ghidra window lists every function, including the `FUN_` ones?</summary>

- [x] The Symbol Tree
- [ ] Defined Strings
- [ ] The Console

The Symbol Tree lists functions, imports and labels. A script walks the same list with `getFirstFunction()` and `getFunctionAfter()`. Look back: [Chapter 7](07-first-steps-in-ghidra.md).

</details>

## How each exercise works

Every exercise in this chapter follows the same five steps. Don't skip the first two; they are what make the script yours.

1. **By hand first.** Solve the task in Ghidra without a script. Write down the result in your notes, as the exercise asks.
2. **Plan in words.** Write the steps a script would take, in plain language, one line per step. Compare them with the skeleton's `TODO` comments.
3. **Fill one TODO at a time.** Each skeleton in `lab/ch23/scripts` has numbered `TODO` comments. Each one names the API calls to look up. Write the code for one `TODO` only.
4. **Check each step.** Run the script after each `TODO` and compare its output with your notes. This chapter says what each step should print.
5. **Explain it.** Add a comment to every line you wrote, saying what it does and why. Copy the finished script into your notes.

This chapter never prints a complete script. The complete solutions are in [lab/solutions/ch23](../../lab/solutions/ch23). Open them only to compare after you finish, as with the answer key.

**Why this order works.** Step 1 gives you the right answer before any code exists, so every run in step 4 has a target. Step 2 separates "what to do" from "how to say it in Java", which are two different problems. Step 5 is where you find the lines you copied without understanding.

**A good plan in words** has one action per line, names the thing it works on, and says when to stop. "Find the string, then its function" is two lines. "Look at main" is too vague: look for what, and stop when?

**Two extras.** After each exercise, a "Same idea, different program" note plans a different small script in words. It practices step 2 on a new problem and names the API calls it would use, without writing the Java. Each takes about five minutes. At the end, [Beyond this chapter](#beyond-this-chapter) offers extra-credit scripts.

**When you are stuck,** read [When a script goes wrong](#when-a-script-goes-wrong). Most problems in this chapter are one of the five it describes.

<details><summary>Quiz: What comes before you write any code in a scripting exercise?</summary>

- [x] Solve the task by hand, then plan the script in words
- [ ] Run the skeleton to see what it prints
- [ ] Write a comment on every line

By hand first, then a plan in words: those first two steps are what make the script yours. Then fill one `TODO` at a time, check it, and explain each line.

</details>

## Set up: build the practice programs

This chapter has one new program, a lighthouse keeper's log. It holds 20 short messages, each encoded with its own one-byte key. It decodes a message only when you ask for it, and some messages are sealed and never shown. Its source is in the repo's `lab/ch23` folder. As in Chapter 7, don't read it once it's compiled.

[**ex1\_messages.c**](../../lab/ch23/ex1_messages.c): 20 encoded messages in a table of structs, and an unlock word hidden among the sealed ones

**Compile** with `make`. Open `RE-Portable\Devkit.cmd`; its shell starts in the repo's `lab` folder. Then run:

```bash
make ch23     # builds bin/ch23/ex1.exe, checkpoint.exe, and ferry.exe and savegame.exe for the labs
make ch07     # Exercises 23.1 and 23.2 use bin/ch07/ex1.exe
make ch09     # Exercises 23.2 and 23.3 use bin/ch09/ex3.exe
```

`checkpoint.exe` is for the [Checkpoint](#checkpoint) at the end of the chapter, and `ferry.exe` and `savegame.exe` are for the [Labs](#labs) after it. Leave them alone until then. Its source is with the solutions, so don't look for it.

Run `bin/ch23/ex1.exe` three times: once with `1`, once with `5`, and once with any word. Note what each run prints. You now know what an open message, a sealed message and a wrong unlock word look like.

Import `ex1.exe` from `bin/ch23` into your Ghidra project and analyze it. Import `bin/ch07/ex1.exe` and `bin/ch09/ex3.exe` too if they aren't in the project yet. Put this chapter's programs in a folder named `ch23` in the project window, so the two `ex1.exe` files don't get mixed up.

The folder matters more than it looks. A script runs on whichever program is open in the CodeBrowser. Running Exercise 23.1's script on the keeper's log instead of Chapter 7's `ex1` gives different, confusing output, and nothing tells you why.

## The Script Manager

A Ghidra script is a Java class that Ghidra compiles and runs inside the CodeBrowser. It sees the program you have open, so it can read anything you can see in the Listing. Ghidra compiles the script each time you run it; there is no separate build step.

A script reads the same database the windows show. When it asks for "the function containing this address", it gets the answer the Symbol Tree would give. So anything Ghidra's analysis got wrong, a script gets wrong too, and checking by hand still matters.

### Tour

Allow about 45 minutes.

1. **Open the Script Manager.** Open Chapter 7's `ex1.exe` in the CodeBrowser, then Window → Script Manager. The left side shows categories; the right side lists the scripts in the selected category.
2. **Run a bundled script.** Type `HelloWorld` in the filter at the bottom. Select `HelloWorldScript.java` and click the Run Script button (the green arrow) in the Script Manager's toolbar.
3. **Find the console.** The script's output appears in the Console window at the bottom of the CodeBrowser. If it is hidden, use Window → Console. Each line starts with the script's name, like `HelloWorldScript.java> Hello World`.
4. **Add the course's script folder.** Click the Script Directories button in the Script Manager's toolbar; it opens the Bundle Manager. Click the green plus, pick the repo's `lab/ch23/scripts` folder, and close the window. Never add `lab/solutions/ch23` at the same time: its scripts have the same class names, and Ghidra can only load one of each.
5. **Find the skeletons.** Each skeleton starts with a comment line `//@category Course.Ch23`. That line puts it under Course → Ch23 in the category tree. Select that category; you should see seven scripts: `Ch23ListFunctions.java`, `Ch23FindCalls.java`, `Ch23DecodeKey.java` and `Ch23DecodeMessages.java` for the exercises, `Ch23Checkpoint.java` for the checkpoint, and `Ch23LabFerry.java` and `Ch23LabSaveGame.java` for the labs.
6. **Open the editor.** Select `Ch23ListFunctions.java` and click the Edit Script button. Ghidra opens it in its own simple editor. Save with the editor's Save button, then run from the Script Manager.
7. **Run the empty skeleton.** Run `Ch23ListFunctions.java` before you change anything. The console shows that it ran and finished, and nothing else. Every skeleton compiles and runs as it is, so any error you see later is in code you wrote.
8. **Make a mistake on purpose.** Type `x` on an empty line inside `run()`, save and run. The console shows a compile error with a line number. Delete the `x`, save, and run again.
9. **Find the API documentation.** Click the Help button in the Script Manager's toolbar to open the API documentation for scripts. Or use the online copy of [GhidraScript](https://ghidra.re/ghidra_docs/api/ghidra/app/script/GhidraScript.html) and [FlatProgramAPI](https://ghidra.re/ghidra_docs/api/ghidra/program/flatapi/FlatProgramAPI.html). Most calls you need in this chapter are in FlatProgramAPI, which every script can use directly.

A note on step 6: any text editor works too. The skeletons are ordinary `.java` files in the repo, and Ghidra reads the saved file each time you click Run Script. Whichever editor you use, save before you run, or Ghidra runs the old version.

**What you should see:** the empty skeleton prints nothing but compiles and finishes. The deliberate `x` gives a compile error with its line number.

**How to read an API page.** Each class page lists its methods in a table: what each one returns on the left, its name and argument types on the right. For example, `getFunctionAfter(Function function)` returns a `Function`. Click a method's name to read what it does and when it returns `null`.

**How a script is built.** Read the skeleton from top to bottom. It has four parts:

- **The header comment.** The first lines describe the script; the Script Manager shows them as the description. `//@category` sets where it appears.
- **The imports.** Each `import` line names a Ghidra class the script uses, such as `Function`. The skeletons already import everything their solution needs.
- **The class.** `public class Ch23ListFunctions extends GhidraScript` makes it a Ghidra script. The class name must match the file name exactly.
- **The `run()` method.** Ghidra calls `run()` when you click Run Script. Your code goes inside it, below each `TODO`.

Background: [A script is a class with a run() method](22-just-enough-java.md#a-script-is-a-class-with-a-run-method) explains `extends`, `@Override` and `throws Exception` line by line.

Two names are always there for you. `currentProgram` is the program open in the CodeBrowser. `println("text")` prints a line to the console.

Two more appear later in the chapter. `currentAddress` is where your cursor is in the Listing. `monitor` is the progress bar Ghidra shows while a script runs; asking it `monitor.isCancelled()` tells you whether the Cancel button was pressed.

`currentProgram` is a [`Program`](https://ghidra.re/ghidra_docs/api/ghidra/program/model/listing/Program.html) object, and you can ask it questions too. This one line, inside `run()`, gets the file name you imported:

```java
String fileName = currentProgram.getName();    // for example "ex1.exe"
```

Printing that name at the top of each script is a cheap guard against running it on the wrong `ex1.exe`.

### When a script goes wrong

Read this once now, and come back to it whenever a run surprises you. Almost every problem in this chapter is one of these five.

**1. A compile error.** The console shows lines like `Ch23ListFunctions.java:24: error: ';' expected`, and nothing from your script runs. Fix the first error first; later ones are often side effects. The usual causes are a missing `;` or `)`, a misspelled name, or `=` where you meant `==`.

Background: [Reading a compiler error](22-just-enough-java.md#reading-a-compiler-error) lists the three messages you will see most.

**2. An exception while running.** The script compiles, prints a few lines, then stops with a name like `NullPointerException` and a stack trace. The first trace line that names your file, such as `Ch23DecodeKey.java:31`, points at the line that failed. A `NullPointerException` means a lookup returned `null` and the next line called a method on it.

The fix is not to hide the error but to ask why the lookup found nothing. Check for `null` right after the call, print what you were looking for, and `return` with a clear message. Background: [Objects, methods and null](22-just-enough-java.md#objects-methods-and-null) and [Exceptions](22-just-enough-java.md#exceptions).

**3. The script runs but finds nothing, or too little.** No error, but the lines you expect are missing. Check these causes in order:

- **The wrong program is open.** Look at the CodeBrowser's tab, or print `currentProgram.getName()`. Chapter 7's `ex1` and the keeper's log in `bin/ch23` share a file name.
- **The register has a different name.** For `MOV EDX,0xe`, `getRegister(0)` reports the full 64-bit register, `RDX`. A comparison with `"EDX"` never matches. Exercise 23.3 shows this.
- **Stack slots look like data.** At `-O0` a function first saves its arguments on the stack, and those stores are data references too. `isMemoryAddress()` on the target address tells them apart. Exercise 23.3 shows this too.
- **The string isn't defined.** Ghidra doesn't always create a string at an address that a `LEA` loads. Then `getDataAt` returns `null` there, and a script that only trusts defined data misses the string. Exercise 23.2 shows a case and what to do.
- **The comparison is wrong.** `name == "strcmp"` compares objects, not text, and is usually false. Use `.equals`. Background: [Strings](22-just-enough-java.md#strings).

To narrow it down, print more. Print every function name, every mnemonic or every reference your loop sees, before any `if`. The missing line usually shows up a few lines from where you expected it.

**4. The opposite: the same line printed twice.** The same string can turn up twice when you walk back from a call. The `LEA` that loads it carries a DATA reference, and the next `MOV` can carry a PARAM reference to the same address. Remember the addresses you have printed and skip repeats.

**5. Your edits seem to have no effect, or the wrong script runs.** First, make sure you saved. Then check Script Directories: with `lab/solutions/ch23` next to `lab/ch23/scripts`, both folders hold a class named, say, `Ch23FindCalls`. Ghidra loads only one, and it may run the solution instead of your file.

The sign is a script that prints complete output before you have written anything. Remove the solutions folder from the Bundle Manager, close it, and run again. To compare with a solution, open its `.java` file in a text editor instead of adding the folder.

**A script that never ends.** A loop without a step forward, such as a `while` that never calls `getFunctionAfter`, runs forever. Click Cancel on the progress bar. Your loops check `monitor.isCancelled()` so that Cancel can stop them.

### Exercise 23.1: List every function in Chapter 7's ex1

Allow about 45 minutes. This exercise is the scripting version of the Symbol Tree's Functions folder. It teaches the most common pattern in Ghidra scripts: start at the first object, visit each one, stop at the end.

**Step 1, by hand.** Open `bin/ch07/ex1.exe`. In the Symbol Tree, open the Functions folder.

1. Find `main` (you renamed it in Chapter 7, or find it again from "Access granted!"). Note its address.
2. Work out `main`'s size: click its first instruction and its last `RET` in the Listing, and subtract the addresses. Add the length of the `RET` (1 byte).
3. Find `strcmp` in the Functions folder. Double-click it. It is a 6-byte stub that jumps to the real `strcmp` in a DLL. Ghidra calls this a **thunk**.
4. Note roughly how many functions there are. Most of them are MinGW's startup code, not the program's own.

Background: a thunk is the "small stub" in [Imports and the IAT](06-a-program-in-memory.md#imports-and-the-iat). Its 6 bytes are one `JMP` through an IAT slot.

**Write down:** `main`'s address and size, `strcmp`'s address and size, and three other thunk names.

**Step 2, plan in words.** Write the steps before you open the skeleton. For example: start at the first function; print its name, address and size; move to the next; stop after the last one; print the totals. Compare your plan with the four `TODO` comments in `Ch23ListFunctions.java`.

Your plan may be in a different order from the skeleton's, and that is fine. What matters is that each skeleton `TODO` matches one or two lines of your plan. If a `TODO` has no partner in your plan, find out what you missed.

**Steps 3 and 4, fill and check one TODO at a time.**

- **TODO 1: the loop.** [`getFirstFunction()`](https://ghidra.re/ghidra_docs/api/ghidra/program/flatapi/FlatProgramAPI.html) returns the function at the lowest address. `getFunctionAfter(f)` returns the next one, or `null` after the last. A `while (f != null)` loop that ends with `f = getFunctionAfter(f);` visits them all. Add `!monitor.isCancelled()` to the condition, so the Cancel button can stop a long run.
  *Check:* the script prints nothing yet, and finishes within a second or two. If it never finishes, the loop is missing `getFunctionAfter`.

  Background: [Control flow: if, for, while, for-each](22-just-enough-java.md#control-flow-if-for-while-for-each) for `while`, and [Objects, methods and null](22-just-enough-java.md#objects-methods-and-null) for what `null` means here.
- **TODO 2: name and address.** A [`Function`](https://ghidra.re/ghidra_docs/api/ghidra/program/model/listing/Function.html) knows its name with `f.getName()` and its first address with `f.getEntryPoint()`. Print both on one line with `println`.
  *Check:* one line per function. Names are `FUN_` plus the address for stripped functions, and import names like `strcmp` for thunks. Find `main` by the address you wrote down.

  The console should fill with lines that start with `Ch23ListFunctions.java>`, then your text. `+` joins a name and an address into one string. Background: [Strings](22-just-enough-java.md#strings).
- **TODO 3: size and thunks.** `f.getBody()` is the set of addresses the function covers. Its `getNumAddresses()` is the size in bytes. `f.isThunk()` is true for an import stub.
  *Check:* `main`'s size matches your notes, and `strcmp` shows 6 bytes and your thunk mark.

  `getNumAddresses()` returns a `long`, not an `int`; store it in a `long`. If `main`'s size is off by one, recheck step 2 by hand: did you add the `RET`? Background: [Variables and types](22-just-enough-java.md#variables-and-types).
- **TODO 4: totals.** Count functions and thunks in two `int` variables as the loop runs, and print both after the loop.
  *Check:* the totals look like what you saw in the Symbol Tree. Most thunks sit together near the end.

  Declare both counters before the loop. A counter declared inside the loop starts again at 0 on every pass, and the line after the loop can't see it.

If the lines are hard to read, line them up in columns with `String.format`. Background: [Hex formatting](22-just-enough-java.md#hex-formatting) shows widths such as `%-28s`.

**Step 5, explain it.** Add a comment to every line you wrote. Then compare with [Ch23ListFunctions.java](../../lab/solutions/ch23/Ch23ListFunctions.java) in the solutions.

A useful comment says why, not just what. "Get the next function" repeats the code. "Next function by address, or null after the last one, which ends the loop" explains it.

**Stretch goal:** also print the largest function. Which one is it, and is it the program's own code?

**Same idea, different program: print a function's stack frame.** The Listing shows a function's local variables in a list at the top of the function. A script can print the same list, which helps when a function has twenty locals.

Plan in words:

1. Get the function the cursor is in. If there is none, print a message and stop.
2. Ask the function for its stack frame.
3. Ask the frame for its stack variables.
4. For each variable, print its name, its stack offset and its size in bytes.
5. Print how many variables there were.

The calls to look up are `getFunctionContaining(currentAddress)`, [`Function.getStackFrame()`](https://ghidra.re/ghidra_docs/api/ghidra/program/model/listing/Function.html), [`StackFrame.getStackVariables()`](https://ghidra.re/ghidra_docs/api/ghidra/program/model/listing/StackFrame.html), and `getName()`, `getStackOffset()` and `getLength()` on each [`Variable`](https://ghidra.re/ghidra_docs/api/ghidra/program/model/listing/Variable.html). Step 2 is a single call on a `Function` you already have:

```java
StackFrame frame = f.getStackFrame();    // the locals and stack parameters of function f
```

To check it, put the cursor in `ex3`'s `main` and compare with the variable list in the Listing. An offset of -0x48 (-72 in decimal) should print next to `local_48`.

Print offsets in decimal first: a negative `int` printed in hex comes out as `ffffffb8`. Background: [Locals and how Ghidra names them](10-the-stack-and-calling-convention.md#locals-and-how-ghidra-names-them).

<details><summary>Quiz: Where does `println` in a Ghidra script print?</summary>

- [x] In the Console window
- [ ] In the Listing
- [ ] In a pop-up dialog

Script output goes to the Console (Window → Console). Errors and stack traces appear there too.

</details>

## References in a script

### Addresses, references and instructions

Allow about 30 minutes. Scripts work with the same objects you click on in the CodeBrowser. Three of them matter here.

- An **Address** is a location in the program. `toAddr(0x140001450L)` makes one from a number, and `a.add(4)` moves 4 bytes on. Printing an address gives it in hex, like the Listing.
- A **Reference** is one arrow from Ghidra's references window. [`getReferencesTo(a)`](https://ghidra.re/ghidra_docs/api/ghidra/program/flatapi/FlatProgramAPI.html) returns the references pointing at `a`, the same list as Show References to. Each [`Reference`](https://ghidra.re/ghidra_docs/api/ghidra/program/model/symbol/Reference.html) has `getFromAddress()` and `getToAddress()`.
- An **Instruction** is one line of the Listing. `getInstructionAt(a)` returns it, and `getInstructionBefore(i)` returns the line above. An [`Instruction`](https://ghidra.re/ghidra_docs/api/ghidra/program/model/listing/Instruction.html) knows its mnemonic, its operands and its own references.

Background: [The Ghidra objects you will meet](22-just-enough-java.md#the-ghidra-objects-you-will-meet) has a table of these objects and the Java facts that go with them.

**Addresses are objects.** You can't write `a + 4` or `a == b` on an `Address`. Use `a.add(4)` to move and `a.equals(b)` to compare. The `L` in `0x140001450L` makes the number a `long`, because it is too big for an `int`.

**References have a type.** Show References to lists a type next to each arrow, and a script can read the same thing. `ref.getReferenceType()` returns it, and you ask it questions:

| Question | True for | Example |
| --- | --- | --- |
| `isCall()` | a call to the address | `CALL strcmp` referring to the thunk |
| `isJump()` | a jump to the address | a `JNZ` referring to its target |
| `isData()` | a reference to data, read or written or just its address taken | `LEA RDX,[string]` referring to the string |

A reference goes from one instruction to one address. An instruction can have several, and an address can be the target of many. `getReferencesFrom(a)` gives the arrows leaving the instruction at `a`.

**Instructions have numbered operands.** Operand 0 is the first one after the mnemonic, the destination in Intel syntax. Operand 1 is the second, usually the source. So for `MOV EDX,0xe`, `getRegister(0)` asks about `EDX` and `getScalar(1)` about `0xe`.

Background: [Intel syntax](05-reading-assembly.md#intel-syntax) for the operand order, and [The core instructions](05-reading-assembly.md#the-core-instructions) for what each mnemonic does.

`getScalar(n)` returns a [`Scalar`](https://ghidra.re/ghidra_docs/api/ghidra/program/model/scalar/Scalar.html) when operand `n` is a plain number, and `null` when it is a register or memory. That `null` is useful: it is how a script tells `XOR EAX,0x42` from `XOR EAX,EAX`.

Try one call before the exercise. In a new line in `run()` of any skeleton, print `getFunctionContaining(currentAddress).getName()`. Click inside `main` in the Listing and run it; it prints `main`'s name. `currentAddress` is where your cursor is. It is handy for testing, but this chapter's finished scripts don't rely on it. Delete the line afterwards.

Before you delete it, click on an address outside any function, such as a string in `.rdata`, and run it again. The console shows a `NullPointerException`: `getFunctionContaining` found no function and returned `null`. This is mistake 2 in [When a script goes wrong](#when-a-script-goes-wrong), made on purpose.

Three more single calls are worth trying the same way, one at a time. Put the cursor somewhere, run, and compare with what the CodeBrowser shows:

```java
Reference[] refs = getReferencesTo(currentAddress);    // the arrows Show References to lists for the cursor
```

```java
Instruction ins = getInstructionAt(currentAddress);    // the Listing line at the cursor, or null on data
```

```java
MemoryBlock block = getMemoryBlock(currentAddress);    // the block the cursor is in, such as .text or .rdata
```

Print `refs.length`, `ins` or `block.getName()` to see the result. Each needs its class imported at the top of the file, as in the skeletons. A `cannot find symbol` error on `MemoryBlock` means the import is missing.

### Exercise 23.2: Find every call to strcmp

Allow about an hour. In Chapter 7 you found the password by following `strcmp`'s references. This script does the same for any function name. It is the first script that works on any program, not just the one you wrote it for.

**Step 1, by hand.** In `bin/ch07/ex1.exe`, select the `strcmp` thunk in the Symbol Tree and press Ctrl+Shift+F.

1. Note each reference: its address, and whether it is a `CALL`.
2. Go to each call. Note the function it is in, and the instruction a few lines above that loads a string's address (`LEA` with a string).
3. Do the same in `bin/ch09/ex3.exe`. Look at where `strcmp`'s two arguments come from there.

Background: arguments 1 and 2 go in RCX and RDX, set just before the call. See [The Windows x64 calling convention](10-the-stack-and-calling-convention.md#the-windows-x64-calling-convention). The shape `LEA` a string, `MOV RCX,RAX`, `CALL` is the "passing a string" item in [Patterns you'll see a lot](05-reading-assembly.md#patterns-youll-see-a-lot).

**Write down:** for each program, the number of calls to `strcmp`, the calling function, and any string the call is given.

**Step 2, plan in words.** For example: find the function named `strcmp` and get the references to it. Keep the calls. For each call, print where it is, and look a few instructions back for strings.

Notice the stopping rules your plan needs: how far back to look, and what to do when an earlier call is in the way. The skeleton's answer is up to 6 instructions, stopping at an earlier call, because that call's arguments are not this one's.

**Steps 3 and 4, fill and check one TODO at a time.** The skeleton is `Ch23FindCalls.java`.

- **TODO 1: the name to look for.** Start with `String target = "strcmp";`. [`getScriptArgs()`](https://ghidra.re/ghidra_docs/api/ghidra/app/script/GhidraScript.html) returns the arguments given to a headless run, and an empty array in the Script Manager. If it has any, use the first one instead.
  *Check:* nothing printed yet; the script runs and finishes.

  An empty array is not `null`: its `length` is 0. Background: [Arrays](22-just-enough-java.md#arrays).
- **TODO 2: find the function.** Reuse the loop from Exercise 23.1. Compare names with `f.getName().equals(target)`; in Java, `==` doesn't compare text. Keep matches in a `List<Function>`.
  *Check:* print the list's size for now. It should be 1 in both programs: the thunk.

  Background: [Lists and sets](22-just-enough-java.md#lists-and-sets) shows `new ArrayList<>()`, `add` and `size()`. If the size is 0, print every name the loop sees and look for `strcmp` among them.
- **TODO 3: references that are calls.** For each kept function, loop over `getReferencesTo(f.getEntryPoint())`. For each reference, `getInstructionAt(ref.getFromAddress())` gives the instruction it comes from. `ins.getFlowType().isCall()` tells you if it is a call.
  *Check:* temporarily print each call's address. `ex1` has one, at the address in your notes.

  `getInstructionAt` returns `null` if the reference comes from data rather than code. Skip those before asking for the flow type, or you meet a `NullPointerException`.
- **TODO 4: the caller.** [`getFunctionContaining(a)`](https://ghidra.re/ghidra_docs/api/ghidra/program/flatapi/FlatProgramAPI.html) returns the function an address is in. Print the call's address and the caller's name, and the number of calls at the end.
  *Check:* one line for `ex1`, naming `main` (or its `FUN_` name if you didn't rename it).

  Renames you make in the CodeBrowser show up in the script's output at once. Rename `main` and run again to see it.
- **TODO 5: string arguments.** Start at `getInstructionBefore(call)` and step back up to 6 times, stopping at an earlier call. For each instruction, loop over `getReferencesFrom(ins.getAddress())`. `getDataAt(ref.getToAddress())` returns the data there, or `null`. If `d.getValue() instanceof String`, print it.
  *Check:* `ex1` prints the password string you found in Chapter 7. `ex3` prints the call but no string: both arguments are buffers on the stack.

  Background: [Objects, methods and null](22-just-enough-java.md#objects-methods-and-null) explains `instanceof`. In `ex3`, the references before the call point at stack slots, not at `.rdata`, which is why there is nothing to print.

**Try it on another function.** Change `"strcmp"` to `"puts"` in TODO 1 and run it on `ex3`. Compare the strings it prints with Defined Strings. Change it back afterwards. A later chapter passes the name as an argument to a headless run instead; [challenge 5](#5-run-a-script-headless) below tries it early.

You should see three calls to `puts`. Two things can go wrong here, and both come from how Ghidra stores strings, not from your loop:

- **A string is missing.** Ghidra doesn't always define a string at an address a `LEA` loads. In `ex3`, "Debugger detected. Bye." may have no defined data, so `getDataAt` returns `null` there.

  Double-click the `LEA`'s target to see: the Listing shows raw bytes, not a string. Your script can still read those bytes itself with `getByte`, up to the zero byte that ends a C string.
- **A string is printed twice.** The `LEA` carries a DATA reference to the string. The `MOV` after it can carry a PARAM reference to the same address, and walking back sees both.

  Keep the addresses you have printed in a `Set`, and skip one you have seen. Background: [Lists and sets](22-just-enough-java.md#lists-and-sets).

If you read bytes yourself, decide when they are a string. A sensible rule: every byte is printable, between `0x20` and `0x7e`, and a zero comes before too long. Background: [Text in a dump](03-numbers-bytes-and-text.md#text-in-a-dump).

**Step 5, explain it.** Comment every line, then compare with [Ch23FindCalls.java](../../lab/solutions/ch23/Ch23FindCalls.java).

**Same idea, different program: list every reference into `.rdata`.** Defined Strings shows the strings Ghidra found, but not who uses them. A script can list each piece of read-only data that code points at, with the function that points at it. It also catches strings Ghidra never defined.

Plan in words:

1. Walk every instruction in the program, from the lowest address up.
2. For each instruction, get the references it makes.
3. Keep a reference only if its target is in the memory block named `.rdata`.
4. Print the instruction's address, the function it is in (or "no function"), and the target address.
5. At the end, print how many references and how many different targets there were.

The calls to look up are [`Listing.getInstructions(boolean)`](https://ghidra.re/ghidra_docs/api/ghidra/program/model/listing/Listing.html) on `currentProgram.getListing()`, `Instruction.getReferencesFrom()`, `getMemoryBlock(Address)`, [`MemoryBlock.getName()`](https://ghidra.re/ghidra_docs/api/ghidra/program/model/mem/MemoryBlock.html) and `getFunctionContaining(Address)`. Step 5's "different targets" is a `Set` of addresses.

To check it, run it on `ex3` and find "Bad license key." among the targets. Most other lines come from MinGW's startup code; filtering out lines with no function, or with names you don't recognize, is a good refinement. Background: [Sections](06-a-program-in-memory.md#sections) explains what lives in `.rdata`.

<details><summary>Quiz: Which `GhidraScript` call lists the references to an address?</summary>

- [x] `getReferencesTo(address)`
- [ ] `getXrefs()`
- [ ] `findReferences(name)`

`getReferencesTo` returns every reference to an address, like Show References to in the GUI. Each reference gives the address it comes from.

</details>

## Decoding ex3's key with a script

In Chapter 9 you decoded `ex3`'s key by hand. Now a script does it, and it finds everything itself: `main`, `decode`, the array, the key and the length. It follows the same path you did, from a string to the code.

Nothing in the finished script is a fixed address. That is what makes it survive a rebuild: change the source, recompile, and the script still finds its way from the string. Scripts with hardcoded addresses break the first time the program changes.

### Exercise 23.3: Decode ex3's key

Allow about an hour.

**Step 1, by hand.** Open `bin/ch09/ex3.exe`. Redo Part A of [Chapter 9's capstone](09-capstone-solve-and-patch-ex3.md), and this time note every address.

1. Find "Bad license key." in Defined Strings, and follow its reference to `main`.
2. In `main`, find the call to `strcmp` and the call just before it: `decode`. Look at the instructions just before the `decode` call. One of them moves a small number into `EDX`, decode's second argument.
3. In `decode`, find the instruction that loads the array's address, and the `XOR` with a constant.
4. Double-click the array and note its first few bytes.

Background: [Worked example: ex3's main](10-the-stack-and-calling-convention.md#worked-example-ex3s-main) walks through this `main` line by line. Its section [decode(key, 14)](10-the-stack-and-calling-convention.md#decodekey-14) is step 2. It gives away the length, so try step 2 yourself first.

**Write down:** the string's address, `main`'s address, the `decode` call's address, the length in `EDX`, the array's address, the XOR key, and the decoded key.

**Step 2, plan in words.** For example: find the string and follow it to `main`. Walk `main` to the call before `strcmp`, and note the length. Walk `decode` for the array and the key. Read the bytes and XOR them.

Each sentence of that plan is a search with a stopping point. "Walk `main` to the call before `strcmp`" means: go through the instructions in order, remember the last call, and stop at `strcmp`. Write your plan at that level of detail before you open the skeleton.

**Steps 3 and 4, fill and check one TODO at a time.** The skeleton is `Ch23DecodeKey.java`.

- **TODO 1: find the string.** [`findBytes(start, "Bad license key")`](https://ghidra.re/ghidra_docs/api/ghidra/program/flatapi/FlatProgramAPI.html) searches memory from `start` and returns the first match, or `null`. Start at `currentProgram.getMinAddress()`.
  *Check:* it prints the string's address from your notes.

  `findBytes` searches the raw bytes, so it finds the text whether or not Ghidra defined a string there. If it prints `null`, check the spelling and the open program.
- **TODO 2: find main.** Take the first reference from `getReferencesTo` on that address, and pass its `getFromAddress()` to `getFunctionContaining`.
  *Check:* it prints `main`'s address.

  If `getReferencesTo` returns an empty array, the search found a copy of the text that no code uses. Print the array's length before you take element 0.
- **TODO 3: find decode and the length.** `currentProgram.getListing().getInstructions(main.getBody(), true)` returns an iterator over `main`'s instructions, in order. Use `hasNext()` and `next()` to loop. For a call, `ins.getFlows()[0]` is the address it calls, and `getFunctionAt` on that address gives the function. Remember the last call that wasn't `strcmp`. For the length, look for a `MOV` into `EDX` whose `ins.getScalar(1)` isn't `null`. Ghidra's `ins.getRegister(0)` reports the full 64-bit register, so for `MOV EDX,0xe` its name is `RDX`, not `EDX`. Print it once to see this for yourself.
  *Check:* it prints `decode`'s address and the length from your notes.

  The `true` in `getInstructions` means "forward", lowest address first. Background: [Sub-registers](04-registers-flags-and-jumps.md#sub-registers) explains why EDX is part of RDX. [Writing a piece: what happens to the rest](04-registers-flags-and-jumps.md#writing-a-piece-what-happens-to-the-rest) explains why writing EDX sets all of RDX.

  If the length comes out as -1 or 0, your test for the register never matched. Print the mnemonic, `getRegister(0)` and `getScalar(1)` for every `MOV`, and look at what Ghidra actually reports.
- **TODO 4: the array and the key.** Walk `decode`'s instructions the same way. `ins.getReferencesFrom()` lists the instruction's references; `ref.getReferenceType().isData()` is true for a reference to data. At `-O0`, `decode` also saves its arguments on the stack, and those stores count as data references too. Keep only references whose `ref.getToAddress().isMemoryAddress()` is true: the array is in the program's memory, not on the stack. For the key, find the instruction whose `getMnemonicString()` is `XOR` and read `getScalar(1).getValue()`.
  *Check:* the array's address and the key match your notes.

  If the "array" prints as a stack address rather than a normal hex address, you kept a stack reference: add the `isMemoryAddress()` test. Background: [Locals and how Ghidra names them](10-the-stack-and-calling-convention.md#locals-and-how-ghidra-names-them) shows these stack slots, and [Stack frames](10-the-stack-and-calling-convention.md#stack-frames) shows why `-O0` code stores its arguments there.
- **TODO 5: decode.** `getBytes(array, length)` returns a `byte[]`. XOR each byte with the key and add it to a `StringBuilder` as a `char`. Java bytes are signed, so mask with `& 0xff`.
  *Check:* it prints the key you found in Chapter 9. Run `ex3.exe` and enter it.

  `getBytes` wants an `int` length, and your length is a `long`: cast it. Background: [Variables and types](22-just-enough-java.md#variables-and-types) for signed bytes, [Casting](22-just-enough-java.md#casting), and [Strings](22-just-enough-java.md#strings) for `StringBuilder`. [XOR](03-numbers-bytes-and-text.md#xor) and [Signed and unsigned numbers](03-numbers-bytes-and-text.md#signed-and-unsigned-numbers) explain the bits.

If the key comes out as nonsense, check three things against your notes, in order: the array address, the key, and the length.

**Step 5, explain it.** Comment every line, then compare with [Ch23DecodeKey.java](../../lab/solutions/ch23/Ch23DecodeKey.java). Note which of your Chapter 9 steps each `TODO` replaces.

**Same idea, different program: list every XOR with a constant.** Simple encodings like `ex3`'s use `XOR` with a fixed number. Listing every such `XOR` in a program is a quick way to spot one, and a classic first script on a new target.

Plan in words:

1. Walk every instruction in the program.
2. Keep only instructions whose mnemonic is `XOR`.
3. Of those, keep only the ones whose second operand is a plain number. This drops `XOR EAX,EAX`, which just sets a register to zero.
4. Print the address, the function it is in, the full instruction, and the constant in hex.
5. At the end, print the count.

The calls to look up are `currentProgram.getListing().getInstructions(true)`, `getMnemonicString()`, `getScalar(1)`, `getFunctionContaining(Address)` and `Scalar.getValue()`. Printing the `Instruction` object itself gives the line as the Listing shows it.

To check it, run it on `ex3` and find `decode` in the output. Then run it on the keeper's log, `bin/ch23/ex1.exe`, and notice that none of the program's own functions show up.

Its messages carry their own keys, so its `XOR` takes the key from memory, not from a constant. Knowing what a script can't find is as useful as what it can.

## Capstone: the keeper's log

`ex1` in `bin/ch23` refuses to show its sealed messages, and its unlock word isn't in Defined Strings. Decoding 20 messages by hand would take an hour; a script does it in a second. As always, work out the format by hand first, on one message.

This is the pattern behind most decoding scripts: find a table from the code that uses it, learn one record's layout, then loop. The hard part is the layout, and you work that out by hand.

### Exercise 23.4: Decode every message

Allow about 1 hour 15 minutes: 30 for Part A, 35 for Part B and 10 for Part C.

#### Part A: By hand

1. Import and analyze `bin/ch23/ex1.exe` (in your `ch23` folder). Find `main` from the "is sealed" string.
2. In `main`, find where the number you type becomes an address in the table. Look for the multiplication: it may be an `ADD` and a `SHL` rather than an `IMUL`. Work out the record size.
3. Find the byte `main` tests to decide that a message is sealed. Note its offset in the record.
4. Rename the function `main` calls before printing an open message to `decode`. Find the offsets it reads the key, the length and the text from.
5. Double-click the table's address. Note which memory block it is in (Window → Memory Map shows the blocks). Find the number of records in the prompt or the range check.
6. Decode the first three characters of message 1 by hand, and check them against what `ex1.exe 1` printed.

Background: [Arrays of structs](19-structs-arrays-and-pointers.md#arrays-of-structs) shows how an index becomes an address. [Memory operands](05-reading-assembly.md#memory-operands) shows how a field offset appears inside the brackets. For step 2, `SHL` by 4 multiplies by 16; see the bit operations in [The core instructions](05-reading-assembly.md#the-core-instructions).

**Write down:** the record size, the number of records, the offset of each field, the table's address and block, and your three decoded characters.

**Stretch goal:** build the record as a structure in the Data Type Manager, as in [Chapter 19](19-structs-arrays-and-pointers.md). Apply it to the table as an array.

#### Part B: The script

**Plan in words** first, then fill `Ch23DecodeMessages.java` one `TODO` at a time.

Your Part A notes are most of the plan already. Each fact you wrote down becomes either a constant (the layout) or a search (finding `main` and the table). Only the loop is new.

- **TODO 1: the layout.** Replace the zeros with what you wrote down in Part A. Using named constants means the rest of the script reads like your notes.
  *Check:* nothing printed yet.

  You can write the numbers in hex, such as `0x30`, or in decimal. Java accepts both.
- **TODO 2: find main.** Search for "Message %d is sealed" and follow it to `main`, as in Exercise 23.3.
  *Check:* `main`'s address matches your notes.

  If you get a `NullPointerException` here, you are probably looking at Chapter 7's `ex1`. Check the tab, or print `currentProgram.getName()` and the folder you opened it from.
- **TODO 3: find the table.** Walk `main`'s instructions. The table is the target of a `LEA` whose address is in `.data`. [`getMemoryBlock(a)`](https://ghidra.re/ghidra_docs/api/ghidra/program/flatapi/FlatProgramAPI.html) returns the block an address is in, and [`getName()`](https://ghidra.re/ghidra_docs/api/ghidra/program/model/mem/MemoryBlock.html) gives its name. Strings are in `.rdata`, so they don't match.
  *Check:* it prints the table address from your notes.

  `getMemoryBlock` returns `null` for an address outside every block, such as a stack slot, so check before calling `getName()`.

  Background: [Sections](06-a-program-in-memory.md#sections) explains why the table, a writable `static` array, is in `.data`. [RIP-relative addressing](05-reading-assembly.md#rip-relative-addressing) explains how the `LEA` reaches it.
- **TODO 4: read each record.** Loop over the records. Record `i` starts at `table.add(i * RECORD_SIZE)`. `getByte(a)` reads one byte; mask it with `& 0xff`. Read the key, the length and the sealed flag, then `getBytes` the text and XOR it.
  *Check:* print just message 1 first. It must match what `ex1.exe 1` printed.

  A counting `for` loop fits here, because you need the index `i`. Background: [Control flow: if, for, while, for-each](22-just-enough-java.md#control-flow-if-for-while-for-each). If message 1 is right but message 2 is garbage, the record size is wrong.
- **TODO 5: print every message.** One line each: its number from 1, its key in hex, open or sealed, and the text.
  *Check:* 20 lines of plain English. The open ones match what the program prints for those numbers.

  Background: [Hex formatting](22-just-enough-java.md#hex-formatting) shows `%02x` for a two-digit key. If every message comes out as odd symbols, a mask is missing. Every key here is above `0x7f`, so the encoded bytes are negative in Java.

#### Part C: Use what you found

1. Read the sealed messages carefully. One of them gives the unlock word; another one is out of date.
2. Run `ex1.exe` and enter the unlock word. It should print "Archive unlocked."
3. Comment every line of your script, then compare with [Ch23DecodeMessages.java](../../lab/solutions/ch23/Ch23DecodeMessages.java).

**Deliverable:** your four scripts with a comment on every line, and a half-page write-up. Include the record layout, how your script finds the table without a hardcoded address, the unlock word, and which sealed message is a trap.

**Same idea, different program: dump any table of records.** The keeper's table needed a script made for it. A general tool asks for the layout when it runs and prints each record's raw bytes in hex. It is useful on the arrays of structs from Chapter 19 and on any table you meet before you understand it.

Plan in words:

1. Take the table's start from the cursor.
2. Ask the user for the record size and the number of records.
3. For each record, read its bytes.
4. Print the record's number, its address, and its bytes in hex, separated by spaces.
5. Stop early if a record would run past the end of the memory block.

The calls to look up are `currentAddress`, [`askInt(String, String)`](https://ghidra.re/ghidra_docs/api/ghidra/app/script/GhidraScript.html), `Address.add(long)`, `getBytes(Address, int)`, `getMemoryBlock(Address)` and [`MemoryBlock.getEnd()`](https://ghidra.re/ghidra_docs/api/ghidra/program/model/mem/MemoryBlock.html). Step 2 is one call per question; `askInt` shows a dialog and waits:

```java
int size = askInt("Dump records", "Record size in bytes?");    // Cancel stops the script
```

To check it, run it on a table from Chapter 19 with the record size you found there. Each line should start where your structure did. Columns that change in a pattern are often an index or a length; columns that look random are often encoded text.

## Checkpoint

Allow about 45 minutes. The checkpoint is blind: no walkthrough and no source. It checks that you can run the five steps yourself on a program you have not seen. Work alone, and write notes a colleague could follow.

**The task.** `bin/ch23/checkpoint.exe` asks for a passphrase. Find the passphrase it accepts, with a script that reads it from the program.

**Why a script.** The answer depends on every record in a table, not on one. Decoding them all by hand would take about an hour, and one slip gives a wrong character. Decode two or three by hand, then let the script do the rest.

**Set up (5 min).** Run `checkpoint.exe` once with any word and note what it prints. Import it into your `ch23` folder and analyze it. Start a new page of notes from the [analysis notes template](../templates/analysis-notes.md), as in Chapter 2.

**Step 1, by hand (15 min).** Find the code that decides whether the passphrase is right, and the table it reads. Work out one record's layout and what the check does with each field. Decode the first two or three records by hand.

The questions from Exercise 23.4, Part A still apply. Where does an index become an address? Which byte is tested, and which fields are combined with what you typed?

**Write down:** where the check is, the table's address and block, the record size and count, each field's offset and use, and your decoded records.

**Step 2, plan in words (5 min).** Write one line per step, as in [A good plan in words](#how-each-exercise-works). Then open `Ch23Checkpoint.java` in `lab/ch23/scripts` and compare your plan with its six `TODO` comments. Each `TODO` names the API calls to look up.

**Steps 3 and 4, fill and check one TODO at a time (15 min).** Run the script after each `TODO` and compare its output with your notes:

- **TODO 1:** nothing printed yet. The constants should read like your layout notes.
- **TODO 2 and 3:** the addresses of `main` and of the check match your notes.
- **TODO 4:** the table address matches your notes. More than one instruction may point into the table, so make sure you get its start.
- **TODO 5:** one line per record. The records you decoded by hand come out the same.
- **TODO 6:** a passphrase. Enter it in `checkpoint.exe`; the program tells you if it is right.

If a step goes wrong, [When a script goes wrong](#when-a-script-goes-wrong) covers the usual causes. Every tool and API call you need was used earlier in this chapter.

**Step 5, explain it (5 min).** Comment every line you wrote. Then write a half-page in your notes: the question, where the check is, the layout, the encoding and how you undo it, your plan, and the answer.

**Done when** the program accepts your passphrase, and your notes would let someone else repeat the work. Then compare with [checkpoint.md](../../lab/solutions/ch23/checkpoint.md) and [Ch23Checkpoint.java](../../lab/solutions/ch23/Ch23Checkpoint.java) in the solutions.

## In the Note Atlas

The **Scripts** part is a log of the Ghidra scripts you ran on a program: the script, what it does, its arguments and what it printed. Paste the console output there; link the script with ⛓ to the strings, functions or evidence it found. The Chapter 7 **Import from Ghidra** script (`ExportToAtlas.java`) is a script you can read now, too.

## Labs

Two labs put this chapter to work on new programs. Build them with `make ch23`. Each has a skeleton in `lab/ch23/scripts`, and each follows the five steps from [How each exercise works](#how-each-exercise-works): by hand first, then the script.

### Lab 23A: The ferry's booking manifest (60 min)

**Program:** `bin/ch23/ferry.exe`. **Skeleton:** `Ch23LabFerry.java`.

A ferry's booking desk lost its screen, and the port authority has put one booking on hold. The desk can release it, but only if you type its reference, and the references aren't in Defined Strings. The manifest holds 16 bookings, and the harbour master wants every one of them listed before the ship sails.

**Goal:** write a script that finds the manifest and its key from the code, lists all 16 bookings, and names the held one. Then release it in `ferry.exe`.

**Hand in:** your finished `Ch23LabFerry.java` with a comment on every line, its output, and the held reference.

Keep your notes in the Note Atlas (`Atlas.cmd`) with guided analysis on; the record layout and the script's output are your evidence.

<details><summary>Hint 1</summary>

By hand first. "No such booking." leads to `main`. Its loop calls one function for each record and then `strcmp` with your line. That function is the decoder: look for its `XOR` with a constant, and for how many bytes it decodes.

</details>

<details><summary>Hint 2</summary>

Find the record size where `main` turns the loop counter into an address. It may be two `ADD`s and a `SHL`, not an `IMUL`: work out what number they multiply by together.

</details>

<details><summary>Hint 3</summary>

`main` tests one bit of a byte in the record before it releases a booking. That byte's offset and that bit go into `TODO 1`, with the deck's offset from the message it prints.

</details>

<details><summary>Hint 4</summary>

More than one `LEA` in `main` can point into the manifest, because a field can get its own `LEA` at `-O0`. Keep the lowest `.data` address, as the checkpoint's `TODO 4` does. The first call after the first of those `LEA`s is the decoder.

</details>

**Done when** your script prints 16 bookings and one held reference, and `ferry.exe` prints "released" for that reference.

### Lab 23B: The board game's save slot (75 min)

**Program:** `bin/ch23/savegame.exe`. **Skeleton:** `Ch23LabSaveGame.java`.

A friend's copy of a strategy game, Harbour Siege, won't resume a saved match. The save slot sits in the program's memory, and the game asks the blue player where their own flag stands before it loads. Your friend plays blue and has forgotten. The save holds every piece as one scrambled 16-bit word.

**Goal:** write a script that checks the save slot's header, decodes every piece, prints the board, and names the blue flag's square. Then resume the game. This combines the bit fields from [Chapter 21](21-bit-flags-enums-and-equates.md) with this chapter's scripts.

Keep your notes in the Note Atlas (`Atlas.cmd`), with the slot layout and the piece word's bit ranges.

<details><summary>Hint 1</summary>

The key changes from word to word. Find where the loading function builds it from the loop counter, before the `XOR`, and decode two words by hand before you write the loop.

</details>

<details><summary>Hint 2</summary>

Two words describe a blue flag. Read every bit the loading function keeps, not only the board position.

</details>

**Done when** your script prints a board with one blue flag on it, and `savegame.exe` prints "Game resumed." for its square.

## Check yourself

1. Name the five steps every scripting exercise follows, in order.
2. Your script prints complete, correct output before you have written any code. What is the likely cause?
3. For `MOV EDX,0xe`, what does `getRegister(0)` report, and why does a test for `"EDX"` fail?
4. At `-O0`, a script that keeps every data reference in `decode` reports a stack slot as the array. Which test fixes it?
5. Why do the finished scripts start from a string and not from a fixed address?
6. What does `getScalar(1)` return for `XOR EAX,EAX`, and how does that help?
7. The capstone prints message 1 correctly, but message 2 is garbage. What is wrong?
8. Why does the "list every XOR with a constant" script find nothing among the keeper's log's own functions?

<details><summary>Answers</summary>

1. By hand first; plan in words; fill one `TODO` at a time; check each step against your notes; explain every line with a comment.
2. The solutions folder `lab/solutions/ch23` is in Script Directories next to `lab/ch23/scripts`. Both hold a class with the same name, and Ghidra runs the solution. Remove that folder from the Bundle Manager.
3. It reports `RDX`, the full 64-bit register. Ghidra names the whole register, so a comparison with `"EDX"` never matches.
4. Keep only references whose `getToAddress().isMemoryAddress()` is true. Stack slots are not in the program's memory.
5. Addresses change when the program is rebuilt. Starting from a string, the script finds its way again after a recompile; a hardcoded address breaks the first time the program changes.
6. It returns `null`, because operand 1 is a register, not a plain number. That is how a script tells `XOR EAX,EAX` from `XOR EAX,0x42`.
7. The record size is wrong, so every record after the first starts at the wrong address.
8. Each message has its own key, so the program's `XOR` takes the key from memory, not from a constant.

</details>

## Beyond this chapter

These challenges are extra credit, outside the chapter's time. Each one grows a script from this chapter or applies the same method to a new question. Do them in any order.

Use the same five steps as in the exercises. There is no skeleton, so your plan in words is your skeleton. Write its lines as `//` comments in a new file first, then fill them in.

Hints, the API calls to look up and the output to expect are in [lab/solutions/ch23/extra-credit.md](../../lab/solutions/ch23/extra-credit.md). Read the hints for a challenge only after your own plan is written.

Save each new script in your own folder, with a new class name, and add that folder to Script Directories. Don't edit the solutions, and don't reuse a class name from `lab/ch23/scripts`.

This chapter's Ghidra features are in the running reference: [ghidra-reference.md](../ghidra-reference.md) under Scripting. It lists the Script Manager tasks and every API call you used. Keep your five scripts: a later scripting chapter builds on them with scripts that rename, comment and create types, run headless with `analyzeHeadless`.

| Challenge | Difficulty |
| --- | --- |
| 1. Count the calls to every import | ★ |
| 2. Name functions after their strings | ★★ |
| 3. Comment every XOR loop | ★★ |
| 4. Decode the messages in an `-O2` build | ★★ |
| 5. Run a script headless | ★★★ |

### 1. Count the calls to every import

- *Difficulty:* ★
- *Goal:* grow Exercise 23.2's idea into a report of every import stub, with the number of calls to each one. Sort it by count.
- *By hand first:* in Chapter 7's `ex1`, count the calls to `puts` and `strcmp` with Show References to.
- *Check:* the counts for those two match yours. Explain why `printf` has no stub, and how `ex3` calls `IsDebuggerPresent` without one. Background: [Imports and the IAT](06-a-program-in-memory.md#imports-and-the-iat).

### 2. Name functions after their strings

- *Difficulty:* ★★
- *Goal:* for each function still called `FUN_...`, find the first string it uses. Rename the function after it, such as `uses_Access_granted`.
- *By hand first:* in Chapter 9's `ex3`, list each of the program's own functions and the first string it uses. Note which functions use no string at all.
- *Check:* `main` gets a readable name, `decode` keeps its `FUN_` name, and the Symbol Tree shows the new names. Run it on a copy of the program, or be ready to undo.

### 3. Comment every XOR loop

- *Difficulty:* ★★
- *Goal:* find each `XOR` that sits inside a loop, and skip the ones that only zero a register. Add a comment next to each one that names the key or the register.
- *By hand first:* in `ex3`'s `decode` and the keeper's log's `decode`, find the `XOR` and the backward jump that closes its loop. Background: [Loops: for and while](15-branches-loops-and-switches.md#loops-for-and-while).
- *Check:* the comment shows in the Listing next to each `XOR`. On the keeper's log (`bin/ch23/ex1.exe`), explain the loop among the program's own functions that isn't `decode`.

### 4. Decode the messages in an -O2 build

- *Difficulty:* ★★
- *Goal:* build the keeper's log at `-O2` and run your capstone script on it. Then make the script read the record size and the count from the code instead of from constants.
- *By hand first:* find the table, the record size and the range check in the `-O2` `main`. Note that `decode` may no longer be a separate function. Background: [What -O2 changes](11-optimized-code.md#what--o2-changes).
- *Check:* the same 20 lines as in the capstone, from both builds. No layout constant is left except the field offsets.

### 5. Run a script headless

- *Difficulty:* ★★★
- *Goal:* run Exercise 23.2's script on `ex3` from a command prompt with Ghidra's `analyzeHeadless`, passing `puts` as the script argument. Then run the capstone script the same way on the keeper's log.
- *By hand first:* write down the output both scripts gave in the Script Manager.
- *Check:* the command-line output contains the same lines, each starting with the script's name. A later scripting chapter builds on this.

## Answer key

Try each exercise for at least 15 minutes before you look here. Addresses and function counts depend on your compiler, so they're left out. The complete scripts are in [lab/solutions/ch23](../../lab/solutions/ch23); compare yours with them after you finish.

| Exercise | Hint | Answer |
| --- | --- | --- |
| Tour | The class name and the file name must match exactly | The skeleton prints nothing but compiles and finishes; the deliberate `x` gives a compile error with its line number |
| 23.1 | `getNumAddresses()` returns a `long` | One line per function, and around a hundred functions in all, most of them MinGW startup code. The thunks (`strcmp`, `puts`, `fgets`, `strcspn` and others) are 6 bytes each and come last. Compare with `lab/solutions/ch23/Ch23ListFunctions.java` |
| 23.2 ex1 | The string's `LEA` is two or three instructions before the call | One call to `strcmp`, in `main`; string argument `hunter2-ghidra`. Compare with `lab/solutions/ch23/Ch23FindCalls.java` |
| 23.2 ex3 | Both arguments are addresses of local buffers (`LEA` from `RBP`) | One call to `strcmp`, in `main`, with no string argument. With `puts`: three calls, with "Debugger detected. Bye.", "License OK. Welcome!" and "Bad license key." |
| 23.3 | `decode` is the last call before `strcmp`; the length is the `MOV EDX` just before `decode` | Length 14 (`0xe`), key `0x42`, key `R3v3rs1ng_D4y1`. Compare with `lab/solutions/ch23/Ch23DecodeKey.java` |
| 23.4 Part A layout | The index is `n - 1`, times 3, shifted left by 4 | Record size `0x30` (48), 20 records. `key` at 0x00, `len` at 0x01, `sealed` at 0x02, `text` at 0x03 (45 bytes). The table is in `.data` |
| 23.4 Part A check | Each record has its own key; message 1's is the first byte of the table | Message 1 is "Keeper's log, week one. Lamp lit at dusk." |
| 23.4 Part B | Only one `LEA` in `main` points into `.data`; a `MOV` from `.data` loads an import pointer | Messages 5, 9, 12, 15 and 18 are sealed. Compare with `lab/solutions/ch23/Ch23DecodeMessages.java` |
| 23.4 Part C | Message 5 names the old word; message 18 says the word ends in a number | Message 15: the unlock word is `brass-lantern-7`. Message 5's `tin-beacon-3` is retired and gives "Wrong unlock word." |
| Checkpoint | Decode by hand until you can say which records the check skips, and in what order it uses the rest | The passphrase, a model write-up and the common mistakes are in `lab/solutions/ch23/checkpoint.md` |
| Lab 23A | Record size 12, key `0x5c` from the decoder's `XOR`, flag 0x04 at offset 8 | Booking `MZ4-61` (record 11, deck 1) is held. Compare with `lab/solutions/ch23/Ch23LabFerry.java` ([walkthrough](../../lab/solutions/ch23/labs.md#lab-23a-the-ferrys-booking-manifest)) |
| Lab 23B | Word i's key is `0x3C5A + i * 0x111`, in 16 bits; bit 15 marks a captured piece | Blue flag on `f7`; the one on `c8` is captured. Compare with `lab/solutions/ch23/Ch23LabSaveGame.java` ([walkthrough](../../lab/solutions/ch23/labs.md#lab-23b-the-board-games-save-slot)) |

## Key takeaways

A study guide for this chapter. Read it before you move on, and come back to it when a later chapter builds on this one.

### What's important

- **The five steps.** By hand first, plan in words, fill one `TODO` at a time, check each step against your notes, and explain every line. The first two steps are what make the script yours.
- **A script never replaces understanding.** It does only what you tell it, so you must know the answer's shape first. Solving by hand gives every run a target.
- **A script reads the same database as the windows.** It gets the answers the Symbol Tree and Listing would give. Anything Ghidra's analysis got wrong, a script gets wrong too.
- **Start at the first, visit each, stop at the end.** `getFirstFunction()` and `getFunctionAfter(f)` until `null` is the most common pattern. Add `!monitor.isCancelled()` so Cancel can stop the loop.
- **References and operands.** A `Reference` is one arrow with a "from" and a "to" address, and its type answers `isCall()`, `isJump()` or `isData()`. Operand 0 is the destination, operand 1 the source.
- **Start from a string, not a fixed address.** A script that follows its way from a string to the code survives a rebuild. A hardcoded address breaks the first time the program changes.
- **Ghidra reports what it stores, not what you expect.** `getRegister(0)` names the full 64-bit register, such as `RDX` for `EDX`. At `-O0`, stores to stack slots are data references too; `isMemoryAddress()` tells them apart.
- **The decoding pattern.** Find a table from the code that uses it, learn one record's layout by hand, then loop. If the first record decodes and the second is garbage, the record size is wrong.

### What's useful

- **Set up the Script Manager.** Open Window → Script Manager. Add `lab/ch23/scripts` through Script Directories (the Bundle Manager), and never add `lab/solutions/ch23` at the same time.
- **Guard against the wrong program.** Print `currentProgram.getName()` at the top of each script. Chapter 7's `ex1` and the keeper's log share a file name.
- **Test one call at the cursor.** Put a line such as `getFunctionContaining(currentAddress).getName()` in `run()`, click in the Listing and run. Compare the result with what the CodeBrowser shows, then delete the line.
- **Check the five usual failures.** Compile error, exception, nothing found, a line printed twice, or the wrong script running. [When a script goes wrong](#when-a-script-goes-wrong) covers each one.
- **Print more to narrow it down.** Print every name, mnemonic or reference the loop sees, before any `if`. The missing line usually shows up a few lines from where you expected it.
- **Search raw bytes with `findBytes`.** `findBytes(start, "text")` finds the text whether or not Ghidra defined a string there. Keep printed addresses in a `Set` to skip repeats.
- **Read an API page.** Each method shows its return type on the left and its name and arguments on the right. Click a method's name to see when it returns `null`.

### The context

This chapter closes the first block of the course. It builds on the Java from [Chapter 22](22-just-enough-java.md), the strings and references from [Chapter 7](07-first-steps-in-ghidra.md) to [Chapter 9](09-capstone-solve-and-patch-ex3.md), the calling convention from [Chapter 10](10-the-stack-and-calling-convention.md), and the record layouts from [Chapter 19](19-structs-arrays-and-pointers.md). Real programs have thousands of functions, and a script brings scale, repeatability and a record of your method a colleague can check. Chapter 29, Ghidra scripting II, builds on these scripts with ones that rename, comment and create types, and runs them headless with `analyzeHeadless`.

**If you remember one thing:** solve it by hand first, then write the script that repeats your steps, one checked `TODO` at a time.

[Chapter 24](24-cpp-reversing.md) starts Part 7 with C++. You'll reverse a small class hierarchy with virtual functions, `std::string`, `std::vector` and an exception. You'll follow the hidden `this` pointer, rebuild vtables as structures, and read RTTI and mangled names.

Next: [Chapter 24: C++ reversing](24-cpp-reversing.md)
