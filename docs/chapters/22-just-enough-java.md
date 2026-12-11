# Chapter 22: Just enough Java

Ghidra scripts are written in Java. This chapter teaches the Java you need for [Chapter 23](23-ghidra-scripting.md)'s scripts, and nothing more. It is for students who have never written Java; it assumes basic C.

Scripting is how real analysis scales. A script can check every function or decode every record of a table in a second, but only if you can read and write the few lines it needs. Later scripting chapters build on the same basics.

**Time:** about 1 hour (30 minutes reading, 30 minutes hands-on), plus about 1.5 hours of [labs](#labs). **Before this chapter:** [Chapter 21](21-bit-flags-enums-and-equates.md). Numbers, hex and XOR come from [Chapter 3](03-numbers-bytes-and-text.md), and record layouts from [Chapter 19](19-structs-arrays-and-pointers.md).

## Why am I learning this?

In Chapter 23 you fill in Ghidra script skeletons line by line, and they are written in Java. Without Java you can't read a skeleton, and its compiler errors make no sense. With it, you can turn a task you solved by hand into a script that repeats it.

Java also has traps that matter when you read program bytes. Its bytes are signed, so a byte of `0xC3` prints as -61. Its text comparisons need `.equals`, not `==`. Knowing these few rules saves you from hours of wrong output later.

**New terms:** [class](../glossary.md#class), [method](../glossary.md#method), [object](../glossary.md#object), [null](../glossary.md#null), [exception](../glossary.md#exception), [Iterable](../glossary.md#iterable), [collection](../glossary.md#collection), [FlatProgramAPI](../glossary.md#flatprogramapi)

## Warm-up

Two questions on earlier chapters that this one builds on. Answer them from memory before you look anything up: the effort of recalling is what makes it stick, and a miss shows you what to look back at first. [How to study with this course](../how-to-study.md) explains why.

<details><summary>Quiz: Which instruction sets the flag bit `0x04` in EAX and leaves the others alone?</summary>

- [x] `or eax, 4`
- [ ] `and eax, 4`
- [ ] `xor eax, 4`

OR sets a bit, AND tests it (and clears every other bit), and XOR toggles it. Look back: [Chapter 21](21-bit-flags-enums-and-equates.md).

</details>

<details><summary>Quiz: Read as a signed byte, what is `0xC3`?</summary>

Answer: -61

The top bit is set, so it is negative: 0xC3 − 256 = −61. Java's `byte` is always signed, so you will meet this in this chapter. Look back: [Chapter 3](03-numbers-bytes-and-text.md).

</details>

## Java in one paragraph

Java looks like C: braces, semicolons, `if`, `for`, `while`, and the same arithmetic. The differences that matter here are classes, objects and a few stricter rules about types. Ghidra compiles your script with the kit's JDK (Java Development Kit, the compiler and runtime) each time you run it.

## A script is a class with a run() method

A class is a named bundle of code and data. Every Java file holds one public class, and the class name must match the file name exactly. A Ghidra script is a class that extends `GhidraScript`, which means it starts with everything `GhidraScript` already has.

```java
import ghidra.app.script.GhidraScript;

public class HelloCourse extends GhidraScript {

    @Override
    protected void run() throws Exception {
        println("Hello from " + currentProgram.getName());
    }
}
```

- **`import`** names a class from another package (a folder of classes), so you can use its short name. Without the import line, `GhidraScript` is unknown and the file does not compile.
- **`run()`** is a method, Java's word for a function that belongs to a class. Ghidra calls `run()` when you click Run Script.
- **`@Override`** tells the compiler that this method replaces one from `GhidraScript`. If you misspell `run`, the compiler reports an error instead of silently ignoring your method.
- **`throws Exception`** says the method may stop with an error. Ghidra catches it and prints it in the console.
- **`println`** is `GhidraScript`'s method for printing to the console. Plain Java programs use `System.out.println`, as the examples below do.

The examples in this chapter are plain Java with a `main` method, so you can try them outside Ghidra. [Exercise 22.1](#exercise-221-run-the-examples) shows how. Inside a script, put the lines in `run()` and use `println`.

## Variables and types

A variable has a type that never changes. Java checks types when it compiles, and refuses to lose data silently.

| Type | Size | Range or meaning | Example |
| --- | --- | --- | --- |
| `byte` | 1 byte | -128 to 127 (signed) | `byte b = 0x41;` |
| `int` | 4 bytes | about ±2.1 billion | `int count = 0;` |
| `long` | 8 bytes | 64-bit signed | `long addr = 0x140001450L;` |
| `boolean` | | `true` or `false` | `boolean found = false;` |
| `char` | 2 bytes | one character | `char c = 'A';` |
| `String` | object | text | `String name = "strcmp";` |

Java's `long` is always 8 bytes, unlike C's `long` on Windows. A number above the `int` range needs an `L` suffix, as in `0x140001450L`. Java has no unsigned types.

**Bytes are signed.** In C you would read program bytes as `unsigned char`. In Java a `byte` holding `0xC3` reads as -61. Mask it with `& 0xff` to get 0 to 255 before printing or comparing it:

```java
public class SignedBytes {
    public static void main(String[] args) {
        byte b = (byte) 0xC3;
        System.out.println(b);          // -61
        System.out.println(b & 0xff);   // 195
    }
}
```

[Chapter 3](03-numbers-bytes-and-text.md) explains why the same bits read as -61 or 195: it is the signed and unsigned reading of one byte.

<details><summary>Quiz: A Java `byte` holds `0xF0`. What does `b & 0xff` give, as an `int`?</summary>

Answer: 240
Answer: 0xf0

Java's `byte` is signed, so 0xF0 is -16 on its own. `& 0xff` keeps the low 8 bits as an `int`: 240. Mask every byte you read from a program.

</details>

## Arrays

An array has a fixed length, set when you create it. Indexes start at 0, and `.length` gives the count. Reading past the end throws an `ArrayIndexOutOfBoundsException` instead of reading random memory.

```java
int[] sizes = new int[4];                 // four ints, all 0
byte[] data = { 0x10, 0x20, 0x30 };       // three bytes
System.out.println(data.length);          // 3
```

## Control flow: if, for, while, for-each

These work as in C, except that conditions must be `boolean`. `if (count)` does not compile; write `if (count != 0)`.

```java
public class Loops {
    public static void main(String[] args) {
        int[] values = { 3, 9, 1 };
        for (int i = 0; i < values.length; i++) {
            System.out.println("values[" + i + "] = " + values[i]);
        }
        int n = 8;
        while (n > 1) {
            n = n / 2;
        }
        for (int v : values) {           // for-each: v takes each element in turn
            if (v > 5) {
                System.out.println("big " + v);
            } else {
                System.out.println("small " + v);
            }
        }
    }
}
```

The for-each loop (`for (Type x : collection)`) works on arrays and on any `Iterable`. An `Iterable` is an object that hands out its elements one by one. Lists, sets and many Ghidra results are `Iterable`. Use the counting `for` when you need the index.

## Objects, methods and null

An object is a value built from a class, such as a `String` or a Ghidra `Function`. You call its methods with a dot: `name.length()`, `name.toUpperCase()`. A variable of a class type holds a reference to an object, which is like a C pointer you cannot do arithmetic on.

`null` means "no object". Many lookups return `null` when they find nothing. Calling a method on `null` throws a `NullPointerException`, so check first:

```java
String found = lookup();        // lookup is any method that may return null
if (found == null) {
    System.out.println("not found");
    return;                     // leave run() early
}
System.out.println(found.length());
```

`instanceof` tests what kind of object you have. Some methods return a general `Object`, and you check before treating it as a `String`:

```java
Object value = "Access granted!";
if (value instanceof String) {
    String text = (String) value;
    System.out.println("string of length " + text.length());
}
```

## Strings

`+` joins strings, and turns numbers and objects into text along the way. For text built in a loop, a `StringBuilder` is cheaper: append to it, then call `toString()` once.

```java
String line = "found " + 3 + " calls";      // "found 3 calls"
StringBuilder sb = new StringBuilder();
sb.append('k').append('e').append('y');
String key = sb.toString();                 // "key"
```

Compare strings with `.equals`, never with `==`. `==` asks whether two variables refer to the same object, which can be false for equal text. Write `name.equals("strcmp")`.

<details><summary>Quiz: Which compares two Java strings by their text?</summary>

- [ ] `a == b`
- [x] `a.equals(b)`
- [ ] `a.compareTo(b) == 1`

`==` compares references: whether they are the same object. `.equals` compares the characters.

</details>

## Hex formatting

| Call | Result | Notes |
| --- | --- | --- |
| `Long.toHexString(0x140001450L)` | `140001450` | lowercase, no `0x` |
| `Integer.toHexString(255)` | `ff` | |
| `Integer.toHexString(b)` with `b` = byte `0xC3` | `ffffffc3` | the byte is widened with its sign; mask first |
| `Integer.toHexString(b & 0xff)` | `c3` | |
| `String.format("%x", 255)` | `ff` | |
| `String.format("%08x", 255)` | `000000ff` | padded to 8 digits |
| `String.format("[%-6s][%3d]", "main", 7)` | `[main  ][  7]` | `-` aligns left; numbers align right |

`String.format` uses the same `%` codes as C's `printf`: `%d`, `%x`, `%s`, `%c`, plus widths.

<details><summary>Quiz: Which prints an `int` in hex in Java?</summary>

- [x] `Integer.toHexString(x)`
- [ ] `x.hex()`
- [ ] `String.hex(x)`

`Integer.toHexString(x)` or `String.format("%x", x)`. `int` is a primitive type, so it has no methods of its own.

</details>

## Operators

| Operator | Meaning | Example | Result |
| --- | --- | --- | --- |
| `/` | integer division, rounds toward zero | `7 / 2`, `-7 / 2` | `3`, `-3` |
| `%` | remainder, takes the sign of the left side | `7 % 2`, `-7 % 2` | `1`, `-1` |
| `^` | XOR | `0x41 ^ 0x20` | `0x61` |
| `&` | AND | `0xC3 & 0x0F` | `0x03` |
| `\|` | OR | `0x40 \| 0x01` | `0x41` |
| `<<` | shift left | `1 << 4` | `16` |
| `>>` | shift right, copying the sign bit | `-16 >> 2` | `-4` |
| `>>>` | shift right, filling with zeros | `-16 >>> 28` | `15` |
| `==`, `!=` | equal, not equal (numbers, null) | `f != null` | `true` or `false` |
| `&&`, `\|\|`, `!` | logical AND, OR, NOT | `a > 0 && a < 10` | `true` or `false` |

Arithmetic on `byte`, `short` and `char` happens in `int`, so the result is an `int`. That is why storing it back in a byte needs a cast.

## Casting

A cast converts a value to another type by writing the type in parentheses. Narrowing casts drop the high bits without any warning.

```java
long big = 0x140001450L;
int low = (int) big;            // keeps the low 32 bits: 0x40001450
byte b = (byte) 0x1C3;          // keeps the low 8 bits: 0xC3, which reads as -61
char c = (char) 72;             // 'H'
```

Here is a generic example that puts several pieces together: XOR every byte of an array with a key, mask, and build a string. It is plain Java with made-up data.

```java
public class XorDemo {
    public static void main(String[] args) {
        byte[] enc = { 0x2a, 0x07, 0x0e, 0x0e, 0x0d };
        int key = 0x62;
        StringBuilder sb = new StringBuilder();
        for (byte e : enc) {
            int plain = (e & 0xff) ^ key;
            sb.append((char) plain);
        }
        System.out.println(sb.toString());                  // Hello
        System.out.println(String.format("key = 0x%02x", key));
    }
}
```

## Lists and sets

An array cannot grow. When you don't know the count in advance, use a `List`, which grows as you add. A `Set` keeps each value only once, which is handy for "have I seen this already?".

```java
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

public class Collections101 {
    public static void main(String[] args) {
        List<String> names = new ArrayList<>();
        names.add("main");
        names.add("decode");
        System.out.println(names.size() + " " + names.get(0));   // 2 main

        Set<Long> seen = new HashSet<>();
        seen.add(0x1000L);
        boolean isNew = seen.add(0x1000L);                       // false: already there
        System.out.println(isNew + " " + seen.contains(0x1000L)); // false true

        for (String n : names) {
            System.out.println(n);
        }
    }
}
```

The type in angle brackets says what the collection holds. Collections hold objects, so use `Long` and `Integer` rather than `long` and `int` there; Java converts between them for you. `isEmpty()` tells you whether anything was added.

## Exceptions

An exception is Java's way of reporting an error at run time, such as a `NullPointerException` or an `ArrayIndexOutOfBoundsException`. It stops the current method and travels up to its caller, until something catches it.

In a script, Ghidra catches it and prints its name and a stack trace. The top lines that name your script's file give the line number. You rarely need `try`/`catch` in Chapter 23, because `run()` already declares `throws Exception`.

## Reading a compiler error

When the script does not compile, the console shows messages in the form `file:line: error: message`, with a caret (`^`) under the spot. Fix the first error first; later ones are often side effects.

```text
Broken.java:3: error: ';' expected
        int count = 0
                     ^
Broken.java:4: error: incompatible types: possible lossy conversion from int to byte
        byte b = 200;
                 ^
Broken.java:6: error: cannot find symbol
        System.out.println(nmae);
                           ^
  symbol:   variable nmae
```

- **`';' expected`**: a missing semicolon at the end of the line shown, or just before it.
- **`possible lossy conversion`**: the value does not fit the type. Add a cast if you mean it, or use a wider type.
- **`cannot find symbol`**: a typo in a name, a method that doesn't exist on that type, or a missing `import`.

[Exercise 22.2](#exercise-222-fix-a-broken-program) lets you meet these three errors yourself.

## The Ghidra objects you will meet

Each object in a script stands for something you can click on in the CodeBrowser. You get them from methods your script inherits, and you call their methods to ask questions. These are the main ones in Chapter 23:

| Object | What it represents | API page |
| --- | --- | --- |
| `Program` | The open program; your script reaches it as `currentProgram` | [Program](https://ghidra.re/ghidra_docs/api/ghidra/program/model/listing/Program.html) |
| `Address` | One location in the program, shown in hex like the Listing | [Address](https://ghidra.re/ghidra_docs/api/ghidra/program/model/address/Address.html) |
| `Function` | One function from the Symbol Tree: its name, entry point and body | [Function](https://ghidra.re/ghidra_docs/api/ghidra/program/model/listing/Function.html) |
| `Instruction` | One line of disassembly: mnemonic, operands and its own references | [Instruction](https://ghidra.re/ghidra_docs/api/ghidra/program/model/listing/Instruction.html) |
| `Reference` | One arrow from the references window: a "from" and a "to" address | [Reference](https://ghidra.re/ghidra_docs/api/ghidra/program/model/symbol/Reference.html) |
| `Data` | One defined data item, such as a string or a pointer | [Data](https://ghidra.re/ghidra_docs/api/ghidra/program/model/listing/Data.html) |
| `Scalar` | A plain number inside an instruction's operand, such as `0x5a` | [Scalar](https://ghidra.re/ghidra_docs/api/ghidra/program/model/scalar/Scalar.html) |

A few Java facts help with these:

- **Addresses are objects, not numbers.** You can't use `+` on an `Address`; it has its own methods for moving and comparing. Compare two addresses with `.equals`, like strings.
- **Lookups can return `null`.** "The function containing this address" or "the data at this address" may not exist. Check for `null` before calling a method.
- **Results come as arrays or iterables.** Some calls return an array such as `Reference[]`, and others an iterator object. For-each works on both.
- **Numbers come back as `long`.** Offsets and scalar values are 64-bit. Cast to `int` only when you know the value fits, such as a length.
- **The flat API.** Most helper methods, like `getFunctionContaining` and `getBytes`, come from [FlatProgramAPI](https://ghidra.re/ghidra_docs/api/ghidra/program/flatapi/FlatProgramAPI.html). Your script can call them directly, without a dot in front.

The full API is at [ghidra.re/ghidra_docs/api](https://ghidra.re/ghidra_docs/api/). The Script Manager's Help button opens the same documentation offline. [Chapter 23's Script Manager tour](23-ghidra-scripting.md#tour) shows how to open the Script Manager, edit a skeleton and find these pages.

## Exercises

These exercises use plain Java, outside Ghidra. They need only the kit's JDK, which is in the kit's `jdk` folder. Ghidra's JDK can run a single `.java` file directly, without a separate compile step.

### Exercise 22.1: Run the examples

1. Make a scratch folder in your notes area, outside the repo. Save `SignedBytes` from [Variables and types](#variables-and-types) in it as `SignedBytes.java`. The file name must match the class name.
2. Open a command prompt in that folder and run it with the kit's Java, putting your kit's path in front:

   ```text
   <kit>\jdk\bin\java.exe SignedBytes.java
   ```

3. Do the same with `Loops`, `XorDemo` and `Collections101`.

**What you should see:** `SignedBytes` prints `-61` and `195`. `XorDemo` prints `Hello` and `key = 0x62`. The other two print what their comments say.

**If it doesn't match:** an error that names the class means the file name and the class name differ, including capitals. `'java.exe' is not recognized` means the path to the kit is wrong.

### Exercise 22.2: Fix a broken program

Save this file as `Broken.java` and run it as in Exercise 22.1. It has the three mistakes from [Reading a compiler error](#reading-a-compiler-error).

```java
public class Broken {
    public static void main(String[] args) {
        int count = 0
        byte b = 200;
        String name = "strcmp";
        System.out.println(nmae);
    }
}
```

1. Read the first error, fix only that line, and run again.
2. Repeat until it runs. Note each message and the fix in your notes.

The compiler may report the errors in rounds. A syntax error such as a missing `;` can hide the others until it is fixed, which is one reason to fix the first error first.

**Write down:** each message, the line it named, and your fix. For line 4, decide what you meant: a cast or a wider type.

### Exercise 22.3: Predict, then check

Predict each value on paper first. Then put the lines in a `main` method and print them to check.

| Expression | Your prediction |
| --- | --- |
| `(byte) 0x9C` | |
| `((byte) 0x9C) & 0xff` | |
| `-7 / 2` | |
| `Integer.toHexString((byte) 0x9C)` | |
| `String.format("%02x", ((byte) 0x9C) & 0xff)` | |
| `"strcmp".equals("str" + "cmp")` | |

**If it doesn't match:** recheck [Bytes are signed](#variables-and-types) and the [Hex formatting](#hex-formatting) table. Most surprises come from a byte that was not masked.

## In the Note Atlas

The Atlas has nothing to record for this chapter: you write Java here. Keep your exercise and lab programs beside your notes, and use a **free journal note** for what surprised you in Java.

## Labs

Two labs put this chapter to work on new programs. These are Java programs you write yourself, not programs to reverse, so there is nothing to `make`. Run them with the kit's JDK, as in Exercise 22.1. The starter files are in the repo's [lab/ch22](../../lab/ch22) folder; copy them to your scratch folder first.

Three small pieces of Java are new here, and each lab says where it needs them:

- **`args`** is the `String[]` that `main` receives. `java Telemetry.java A5 07` makes `args[0]` the text `"A5"` and `args[1]` the text `"07"`.
- **`Integer.parseInt(text, 16)`** reads hex text and returns an `int`: `Integer.parseInt("E8", 16)` is 232. Text that isn't hex throws a `NumberFormatException`.
- **`System.exit(1)`** ends the program at once with exit code 1. Use it to report a bad input, as the C programs in this course return 1.

### Lab 22A: The satellite's telemetry packet (45 min)

**Program:** your own `Telemetry.java`, from the starter [lab/ch22/Telemetry.java](../../lab/ch22/Telemetry.java).

A small research satellite sends a telemetry packet on every pass, and the ground station's decoder crashed. You have the packet as hex bytes, and the format on a sheet of paper, which the starter's header comment copies. Write the decoder again, so tonight's pass can be read.

**Goal:** decode the sample packet `A5 07 04 E8 E4 02 03 AB` into its fields, and refuse a packet whose checksum is wrong.

**Hand in:** your finished `Telemetry.java`, with a comment on every line you wrote, and its output for the sample packet.

Keep a short entry in the Note Atlas (`Atlas.cmd`) with the packet layout and what each field decoded to.

<details><summary>Hint 1</summary>

Fill the five `TODO`s in order, and run after each one. Print the `int[]` after `TODO 1` to check that `E8` became 232 and not -24.

</details>

<details><summary>Hint 2</summary>

The checksum is one variable that starts at 0, with `^=` for every byte except the last. Compare it with the last byte; both are already 0 to 255.

</details>

<details><summary>Hint 3</summary>

The temperature is a signed byte, but your array holds 0 to 255. A cast to `byte` keeps the low 8 bits and gives the sign back, as in [Casting](#casting).

</details>

<details><summary>Hint 4</summary>

The power byte holds two fields. A mask of `0x7f` keeps bits 0 to 6, and `& 0x80` tests bit 7. The altitude's high byte moves up with `<< 8` before you `|` the low byte in.

</details>

**Done when** the sample packet prints six lines ending with `Checksum OK`, the temperature is below zero, and the battery reads 100 %. Then change the last argument to `AC`: the program must print `Checksum mismatch` and exit with 1. A second packet to try: `A5 0C 04 15 37 01 F4 7A`.

### Lab 22B: The puzzle box combination (45 min)

**Program:** your own `PuzzleBox.java`, from the starter [lab/ch22/PuzzleBox.java](../../lab/ch22/PuzzleBox.java).

A puzzle box from a flea market came with its maker's note: eleven bytes of hex and a line about how they were scrambled. The starter's header comment has the format. Some bytes are decoys, put there to mislead. The box has one combination, and the starter has a method that tells you when you have it.

**Goal:** decode the note, set the decoys aside, and print the combination and the number of decoys. This uses XOR from [Chapter 3](03-numbers-bytes-and-text.md) and the masks and shifts from [Chapter 21](21-bit-flags-enums-and-equates.md).

Add the note's format and your decoded bytes to the Note Atlas (`Atlas.cmd`), as you would for a program.

<details><summary>Hint 1</summary>

Decode by hand the first two bytes on paper before you write a loop. Each byte has its own key, so check your key for byte 1, not only byte 0.

</details>

<details><summary>Hint 2</summary>

A `Set<Integer>` of dial numbers catches a decoy you forgot to skip: its `add` returns `false` for a dial it has seen.

</details>

**Done when** your program prints the combination, the decoy count, and `The lid clicks open.`

## Check yourself

1. What must the class name of `Ch23ListFunctions.java` be?
2. What does `@Override` protect you from?
3. A `byte` holds `0xF0`. What does `System.out.println(b)` print, and how do you get 240?
4. What are `17 / 5` and `17 % 5` in Java?
5. Why does `if (name == "strcmp")` sometimes fail when `name` holds that text?
6. A method may return `null`. What happens if you call a method on its result without checking?
7. The console shows `MyScript.java:14: error: cannot find symbol`. Name two likely causes.
8. What does `Long.toHexString(0x140001000L)` return?

<details><summary>Answers</summary>

1. `Ch23ListFunctions`, exactly, including the capitals.
2. From misspelling or mis-declaring the method you mean to replace. The compiler reports an error instead of ignoring it.
3. It prints `-16`, because Java bytes are signed. `b & 0xff` gives 240.
4. `3` and `2`. Integer division drops the fraction.
5. `==` compares whether two variables refer to the same object, not the text. Use `name.equals("strcmp")`.
6. A `NullPointerException` stops the script, and the console shows a stack trace.
7. A typo in a variable or method name, a missing `import`, or a method that doesn't exist on that type.
8. `"140001000"`: lowercase hex digits, with no `0x` prefix.

</details>

## Beyond this chapter

These are optional, in plain Java like the exercises. There is no hints file: run your program, and it tells you if the output is right.

1. **A hex dump.** Write a program that prints a `byte[]` of 40 bytes as a hex dump: 16 bytes per line, each line starting with its offset as 8 hex digits. Use `String.format` and `& 0xff`. Compare the layout with the dump view in x64dbg from [Chapter 8](08-first-steps-in-x64dbg.md).
2. **XOR both ways.** Change `XorDemo` so it first encodes a word of your own with a key, prints the encoded bytes in hex, then decodes them again. The output must end with your word.
3. **Count with a Map.** Look up `java.util.HashMap`: `put`, `get` and `getOrDefault`. Count how often each letter appears in a sentence and print the counts. Chapter 23's first extra-credit challenge uses the same idea for imports.
4. **Read an API page.** Open the [Function](https://ghidra.re/ghidra_docs/api/ghidra/program/model/listing/Function.html) page. Find what `getEntryPoint()`, `getBody()` and `isThunk()` return. You will use all three in Exercise 23.1.

## Answer key

| Exercise | Hint | Answer |
| --- | --- | --- |
| 22.1 | The file name must match the class name | `SignedBytes`: `-61`, `195`. `Loops`: `values[0] = 3` to `values[2] = 1`, then `small 3`, `big 9`, `small 1`. `XorDemo`: `Hello`, `key = 0x62`. `Collections101`: `2 main`, `false true`, `main`, `decode` |
| 22.2 | Fix only the first error, then run again | Line 3 needs a `;` after `0`. Line 4: `byte b = (byte) 200;` (reads as -56) or `int b = 200;`. Line 6: `nmae` should be `name`. Then it prints `strcmp` |
| 22.3 | Arithmetic on a byte happens in `int` | `-100`, `156`, `-3`, `ffffff9c`, `9c`, `true` |
| Lab 22A | Cast the temperature to `byte`; mask the battery with `0x7f` | Satellite 7, -24 C, battery 100 %, solar panels deployed, altitude 515 km, checksum `ab`. The second packet: satellite 12, 21 C, 55 %, stowed, 500 km ([walkthrough](../../lab/solutions/ch22/labs.md#lab-22a-the-satellites-telemetry-packet)) |
| Lab 22B | Byte i's key is `(0x5A + 3 * i) & 0xff`; bit 7 marks a decoy | Combination `4-7-1-9-2-6`, 5 decoys ([walkthrough](../../lab/solutions/ch22/labs.md#lab-22b-the-puzzle-box-combination)) |

In 22.3, the last line is `true` because `.equals` compares the text. Use `.equals` even when `==` happens to work.

## Key takeaways

A study guide for this chapter. Read it before you move on, and come back to it when a later chapter builds on this one.

### What's important

- **A script is a class with a `run()` method.** It `extends GhidraScript`, and Ghidra calls `run()` when you click Run Script. The class name must match the file name exactly, capitals included.
- **Types are fixed and checked when compiling.** Java refuses to lose data silently. Its `long` is always 8 bytes, needs an `L` suffix above the `int` range, and Java has no unsigned types.
- **Bytes are signed.** A `byte` holding `0xC3` reads as -61. Mask it with `& 0xff` to get 0 to 255 before you print or compare it.
- **Arithmetic happens in `int`, and casts cut silently.** Arithmetic on a `byte` gives an `int`, so storing it back needs a cast. A narrowing cast drops the high bits without a warning.
- **`null` means no object.** Many lookups return `null` when they find nothing. Calling a method on it throws a `NullPointerException`, so check first.
- **Compare text with `.equals`.** `==` asks whether two variables refer to the same object, which can be false for equal text.
- **Ghidra objects stand for what you click on.** `Program`, `Address`, `Function`, `Instruction`, `Reference`, `Data` and `Scalar` each match something in the CodeBrowser. Addresses are objects: no `+`, and compare them with `.equals`.

### What's useful

- **Run one file with the kit's JDK.** `<kit>\jdk\bin\java.exe SignedBytes.java` compiles and runs a single file. Try examples outside Ghidra this way.
- **Format hex.** `String.format("%02x", b & 0xff)` gives two hex digits. `Long.toHexString` and `Integer.toHexString` print lowercase with no `0x`; mask a byte first.
- **Build text in a loop with `StringBuilder`.** Call `append` for each piece, then `toString()` once at the end.
- **Use a `List` or a `Set`.** An `ArrayList` grows as you add. A `HashSet` keeps each value once, and its `add` returns `false` for one it has seen. Collections hold `Long` and `Integer`, not `long` and `int`.
- **Loop with for-each.** `for (Type x : collection)` works on arrays and on any `Iterable`, including many Ghidra results. Use the counting `for` when you need the index.
- **Read a compiler error.** Messages look like `file:line: error: message`, with a caret under the spot. Fix the first error first; `';' expected`, `possible lossy conversion` and `cannot find symbol` are the common three.
- **Run a program with arguments.** `java Telemetry.java A5 07` hands `main` its `args`. `Integer.parseInt(text, 16)` reads hex text, and `System.exit(1)` reports a failure.
- **Find the API.** The pages at [ghidra.re/ghidra_docs/api](https://ghidra.re/ghidra_docs/api/) list every class, and the Script Manager's Help button opens them offline. FlatProgramAPI methods such as `getBytes` are called directly, without a dot.

### The context

This chapter assumes basic C and builds on the hex, signed numbers and XOR from [Chapter 3](03-numbers-bytes-and-text.md) and the record layouts from [Chapter 19](19-structs-arrays-and-pointers.md). Scripting is how real analysis scales: a script checks every function or decodes every record in a second, if you can write the few lines it needs. [Chapter 23](23-ghidra-scripting.md) uses every piece of this chapter in its scripts. Chapter 29, Ghidra scripting II, builds on the same basics.

**If you remember one thing:** mask bytes with `& 0xff`, check for `null`, and compare text with `.equals`.

Next: [Chapter 23: Ghidra scripting](23-ghidra-scripting.md)
