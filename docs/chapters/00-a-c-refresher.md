# Chapter 0: A C refresher

This chapter teaches the C you need to read the rest of the course. It is not a course in writing C. The goal is to read two things: the short C sources in `lab/`, and the C-like code Ghidra's decompiler shows for a program without source.

If you know some Python or JavaScript, most of C will look familiar. The parts that differ are the ones reverse engineers care about most: fixed-size types, characters that are numbers, strings that end in a zero byte, and pointers that hold addresses. This chapter covers each one with small programs whose output you predict before you run them.

**Time:** about 2 hours (1 hour reading, 40 minutes paper exercises, 20 minutes hands-on after Chapter 1). **Before this chapter:** basic programming in any language: variables, `if`, loops and functions. **Programs:** `lab/ch00`, built with `make ch00` after [Chapter 1](01-setting-up-the-lab.md).

## Why am I learning this?

A program on disk holds machine code: bytes the CPU runs. Nobody reads that directly. Ghidra turns it into assembly, and its decompiler turns the assembly back into C-like code. C is the language closest to what the machine does, so decompilers produce C, whatever language the program was written in.

```
  your source (C)  ->  compiler  ->  machine code in an .exe
                                              |
                                              v
                    decompiler output  <-  Ghidra
                    (C-like, names lost)
```

Without C, decompiled output is a wall of symbols. With it, you can read a password check, follow a pointer to its data, and spot a struct from its offsets. You don't need to write large C programs. You need to read small pieces quickly and know what each piece means for the bytes in memory.

**New terms:** [C string](../glossary.md#c-string), [pointer](../glossary.md#pointer), [pointer arithmetic](../glossary.md#pointer-arithmetic), [struct](../glossary.md#struct), [compiler](../glossary.md#compiler), [optimization](../glossary.md#optimization), [stripped program](../glossary.md#stripped-program), [decompiler](../glossary.md#decompiler)

## How to use this chapter

This chapter comes before the lab is set up, so you can read it and do every exercise on paper without the kit.

- **Now:** read each section and write your predictions for each exercise on paper.
- **After Chapter 1:** build these programs with `make ch00` from `Devkit.cmd` and check your predictions. The programs land in `bin/ch00/`, for example `./bin/ch00/types.exe`.
- **Or later:** if you already know C well, skim the tables and the [Key takeaways](#key-takeaways), then go on to Chapter 1. Come back when a decompiler listing puzzles you.

If you try the programs with a C compiler outside the kit, some numbers can differ. A Linux or macOS compiler makes `long` 8 bytes, for example. The kit builds 64-bit Windows programs, and this chapter gives the Windows numbers.

## What you will be able to do

- Read a C variable declaration and say how many bytes it takes on 64-bit Windows.
- Treat a character as the number it is, and read `printf` formats such as `%d`, `%u`, `%x`, `%c` and `%s`.
- Follow a function call: the parameter that goes in and the value that comes back.
- Apply the C truth rule, and trace `if`, `for`, `while` and `do-while` by hand.
- Recognize a C string as a char array ending in 0, and read `strcmp(...) == 0` as "the strings are equal".
- Draw a pointer and the variable it points at, and say how far `p + 1` moves.
- Read a struct and the `->` operator.
- Explain what a compiler does to source, and why decompiled code has names like `param_1`, `iVar1` and `local_c`.

## Variables and types

**Understand.** In C every variable has a **type**, and the type fixes its size in bytes. The size never changes while the program runs. Here are the types you meet most, with their sizes in a 64-bit Windows program:

| Type | Bytes | Holds | Example |
| --- | --- | --- | --- |
| `char` | 1 | a small integer, usually a character | `char letter = 'A';` |
| `short` | 2 | an integer from -32,768 to 32,767 | `short small = -2;` |
| `int` | 4 | an integer from about -2.1 billion to 2.1 billion | `int count = 42;` |
| `long` | 4 | the same as `int` on Windows | `long n = 100000;` |
| `long long` | 8 | a large integer | `long long big = 5000000000LL;` |
| any pointer, such as `char *` | 8 | an address (see [Pointers](#pointers-and-addresses)) | `char *p = &letter;` |

Put `unsigned` in front of an integer type and it holds only zero and positive values: an `unsigned int` holds 0 to about 4.29 billion. The bits are the same; only the reading changes. [Chapter 3](03-numbers-bytes-and-text.md) shows the bits behind this.

A `char` is a number. The character `'A'` in single quotes is the number 65, the letter's code in ASCII. `'A' + 1` is 66, which is `'B'`. Single quotes give one character (a number), and double quotes give a string (see [Arrays and C strings](#arrays-and-c-strings)).

`printf` prints values. The text in quotes is a **format string**, and each `%` code in it is replaced by the next argument:

| Code | Prints the value as | `65` prints as |
| --- | --- | --- |
| `%d` | a signed decimal integer | `65` |
| `%u` | an unsigned decimal integer | `65` |
| `%x` | hexadecimal, without `0x` | `41` |
| `%c` | the character with that code | `A` |
| `%s` | a string (the argument is its address) | (not a number) |

`\n` in a string is a newline, and `%%` prints a single `%`.

**Observe.** Take three lines from `lab/ch00/types.c`:

```c
char letter = 'A';                          /* letter holds 65            */
printf("letter: %c %d %x\n", letter, letter, letter);
printf("letter + 1: %c\n", letter + 1);     /* 66 printed as a character  */
```

1. `letter` is one byte holding 65.
2. The first `printf` prints the same value three ways: `%c` gives `A`, `%d` gives `65`, and `%x` gives `41`, because 65 is 4 × 16 + 1.
3. `letter + 1` is 66, and `%c` prints it as `B`.

The output is `letter: A 65 41`, then `letter + 1: B`. One more rule from the same program: dividing two integers drops the remainder, so `7 / 2` is `3`. The `%` operator gives the remainder, so `7 % 2` is `1`.

### Exercise 0.1: Predict the types program (10 min)

**Practice.** Open `lab/ch00/types.c` in the course repo, online or in a copy you cloned. Before you run anything, write down every line it prints. Guidance:

- The first line prints `sizeof` for six types. `sizeof` gives a size in bytes; use the table above.
- `minus_one` is -1. As `%u` and `%x` it is the largest `unsigned int`. If you haven't met two's complement yet, write "a big number" and come back after Chapter 3.
- `big` is 4,000,000,000, more than an `int` can hold. Guess whether `%d` prints it as it is.
- `word` is `"Hi"`. Count the bytes it takes, not the letters.

After Chapter 1, run `./bin/ch00/types.exe` in the Devkit shell and compare.

**What you should see.** The first line names six sizes, and `long` is the one people get wrong. The full output is in the [Answer key](#answer-key).

**If it doesn't match.** `long 8` means the program was built by a Linux or macOS compiler, not the kit's `gcc`.

## Functions, parameters and return values

**Understand.** A function takes **parameters**, runs, and hands back one **return value**. Its first line says all three: the return type, the name, and the parameters with their types.

```
 return type   name            parameter (type and name)
     |           |                |
    int   check_password   (int input)
```

**Observe.** Here is the function from `lab/ch00/password.c`, line by line:

```c
int check_password(int input) {   /* 1 */
    if (input == 1234) {          /* 2 */
        return 1;                 /* 3 */
    }                             /* 4 */
    return 0;                     /* 5 */
}                                 /* 6 */
```

1. `check_password` takes one `int`, called `input` inside the function, and returns an `int`. The `{` opens its body.
2. `==` compares. If `input` equals 1234, the code in the next `{ }` runs.
3. `return 1;` ends the function at once and hands back 1. Nothing after it in the function runs.
4. `}` closes the `if` block.
5. The program reaches this line only when the `if` was false. It hands back 0.
6. `}` closes the function.

The caller uses the value it gets back:

```c
number = atoi(line);                 /* turn the typed text into an int  */
result = check_password(number);     /* input is a copy of number         */
if (result) {                        /* 1 counts as true (next section)   */
    puts("Access granted.");
```

Trace it with 1234: `input` is 1234, the comparison is true, and the function returns 1, so `result` is 1 and the program prints `Access granted.`. With 99 the comparison is false, line 5 returns 0, and the program prints `Access denied.`.

A C function returns 1 or 0 for yes or no. C has no separate yes-or-no value in older code, so you see this pattern everywhere in decompiled programs.

`atoi` is a library function. It reads digits from the start of a string and stops at the first character that is not a digit. If there are no digits at all, it returns 0.

### Exercise 0.2: Trace check_password (10 min)

**Practice.** For each input, write down the `check_password(...) returned` line and whether access is granted: `1234`, `1235`, `abc`, `1234xyz`.

Your first guess for the last two is probably wrong. Re-read what `atoi` does with text, then write your answers again.

After Chapter 1, check each one in the Devkit shell. `echo $?` prints the program's exit code: 0 for granted, 1 for denied.

```bash
echo 1234 | ./bin/ch00/password.exe; echo $?
echo 1234xyz | ./bin/ch00/password.exe; echo $?
```

**Why it matters.** A program does what its code says, not what its messages suggest. A tester might expect `1234xyz` to fail, but the code accepts it. Reverse engineering finds exactly these differences.

## Decisions: if, else and the truth rule

**Understand.** `if (condition) { ... } else { ... }` runs the first block when the condition is true and the second when it is false. The comparison operators each give 1 (true) or 0 (false):

| Operator | Means | Example | Value |
| --- | --- | --- | --- |
| `==` | equal | `3 == 2` | 0 |
| `!=` | not equal | `3 != 2` | 1 |
| `<` `<=` `>` `>=` | less, less or equal, greater, greater or equal | `3 > 2` | 1 |
| `&&` | and: both true | `1 && 0` | 0 |
| `\|\|` | or: at least one true | `1 \|\| 0` | 1 |
| `!` | not | `!5` | 0 |

The **C truth rule**: 0 is false, and any other value is true. So `if (result)` means "if `result` is not 0", and `if (!p)` means "if `p` is 0".

Watch for `=` and `==`. One `=` assigns a value; two compare. `if (x = 5)` sets `x` to 5 and is always true, a classic bug.

**Observe.** `lab/ch00/control.c` tests four values with the truth rule:

```c
int tests[4] = {0, 1, -1, 42};
...
if (tests[i]) {
    printf("truth: %d is true\n", tests[i]);
} else {
    printf("truth: %d is false\n", tests[i]);
}
```

| Value | Zero? | Branch taken | Output |
| --- | --- | --- | --- |
| 0 | yes | `else` | `truth: 0 is false` |
| 1 | no | `if` | `truth: 1 is true` |
| -1 | no | `if` | `truth: -1 is true` |
| 42 | no | `if` | `truth: 42 is true` |

Negative numbers are true too. Only 0 is false.

## Loops: for, while and do-while

**Understand.** C has three loops. They differ in when they check their condition.

```
 for (start; condition; step) { body }     while (condition) { body }     do { body } while (condition);

   start                                      +-> condition? --no--> out      +-> body
     |                                        |      | yes                    |     |
 +-> condition? --no--> out                   |    body                       |  condition? --no--> out
 |      | yes                                 +------+                        +-----+ yes
 |    body
 |      |
 +--- step
```

- `for (i = 0; i < 5; i++)` sets `i` to 0, runs the body while `i < 5`, and adds 1 after each pass. `i++` means `i = i + 1`.
- `while` checks first, so its body can run zero times.
- `do-while` runs the body once before it checks, so its body always runs at least once.

**Observe.** The `for` loop in `control.c` adds up an array (arrays come in the next section) and keeps the largest value:

```c
int scores[5] = {7, 3, 9, 4, 6};
for (i = 0; i < 5; i++) {
    total = total + scores[i];
    if (scores[i] > best) {
        best = scores[i];
    }
}
```

| `i` | `scores[i]` | `total` after | `best` after |
| --- | --- | --- | --- |
| 0 | 7 | 7 | 7 |
| 1 | 3 | 10 | 7 |
| 2 | 9 | 19 | 9 |
| 3 | 4 | 23 | 9 |
| 4 | 6 | 29 | 9 |
| 5 | (loop ends: `5 < 5` is false) | | |

The program prints `for: total 29, best 9`. A table like this, one row per pass, is the best way to trace a loop, in C or later in assembly.

### Exercise 0.3: Predict the control program (15 min)

**Practice.** Read the rest of `lab/ch00/control.c` and predict each line it prints. Guidance:

1. The `compare:` line prints five operator results. Use the operator table.
2. The `while` loop starts with `n = 10`. On each pass, an even `n` is halved, and an odd one becomes `3 * n + 1`. Write the values of `n` in a row and count the passes until `n` is 1.
3. Two loops start with `k = 100` and the condition `k < 5`. One is a `while` and one a `do-while`. Predict `k` after each.

After Chapter 1, run `./bin/ch00/control.exe` and compare.

**If it doesn't match.** Recount the `while` passes: the loop stops as soon as `n` is 1, so the step that makes `n` equal to 1 is the last one counted.

## Arrays and C strings

**Understand.** An **array** is a row of values of one type, side by side in memory. `int scores[5]` is five `int`s, 20 bytes in all. Indexes start at 0, so the elements are `scores[0]` to `scores[4]`. C does not check indexes: `scores[7]` reads whatever lies past the end.

A **C string** is an array of `char` that ends with a zero byte, written `0` or `'\0'`. C stores no length. Code finds the end by looking for the zero.

```
 char secret[] = "apple";

 index:    [0]   [1]   [2]   [3]   [4]   [5]
 char:     'a'   'p'   'p'   'l'   'e'   0
 number:    97   112   112   108   101   0      <- 6 bytes for 5 letters
```

Strings can't be compared with `==`; that compares their addresses. Code calls `strcmp(a, b)`, which compares them character by character and returns:

- **0** when the strings are equal,
- a negative number when `a` sorts first,
- a positive number when `a` sorts later.

So `if (strcmp(input, "secret") == 0)` means "if the input is `secret`". You will see this in Ghidra in [Chapter 7](07-first-steps-in-ghidra.md), and it is one of the most common sights in a password check. It reads backwards at first: the match is the 0.

**Observe.** `lab/ch00/words.c` counts the characters of the word you type, with a `while` loop that stops at the zero byte:

```c
n = 0;
while (word[n] != 0) {
    n++;
}
```

For `hi`, the array holds `'h'`, `'i'`, `0`. Pass 1: `word[0]` is `'h'`, not 0, so `n` becomes 1. Pass 2: `word[1]` is `'i'`, so `n` becomes 2. Then `word[2]` is 0 and the loop stops with `n` equal to 2. The library function `strlen` does the same.

### Exercise 0.4: Strings and strcmp (10 min)

**Practice.** `words.c` first prints the numbers in `secret`, then reads a word, counts it and compares it with `"apple"` using `strcmp`.

1. Write the first line it prints, with all six numbers.
2. For each input, predict the character count and whether `strcmp` returns 0, a negative number or a positive number: `apple`, `Apple`, `zebra`, and an empty line. Hint: `'A'` is 65 and `'a'` is 97, and `strcmp` compares character codes.
3. Predict the exit code of each run: 0 for a match and 1 otherwise.

After Chapter 1, check with `echo apple | ./bin/ch00/words.exe; echo $?` and the other inputs. For the empty line, use `echo | ./bin/ch00/words.exe`.

**Why it matters.** The exact negative or positive number `strcmp` returns differs between C libraries, so the program prints only its sign. Code that relies on more than "zero or not" is rare.

## Pointers and addresses

**Understand.** Every byte of memory has an **address**, a number. A **pointer** is a variable that holds an address. Two operators work with them:

- `&x` gives the address of `x`.
- `*p` gives the value at the address in `p`. Writing `*p = 7` stores 7 there.

```c
int x = 5;
int *p = &x;     /* p is "a pointer to int"; it holds x's address */
*p = 7;          /* store 7 at that address: x is now 7          */
```

Here is the memory after those three lines. **The addresses are illustrative**: real ones are different and change between runs.

```
 address        bytes                     variable
 0x5FFE7C   [ 07 00 00 00 ]              int x = 7
 0x5FFE70   [ 7C FE 5F 00 00 00 00 00 ]  int *p = 0x5FFE7C  --+
                                                               |
                     p points at x  <--------------------------+
```

`p` takes 8 bytes, like every pointer in a 64-bit program, and its value is the address of `x`. The bytes of each value are stored lowest first; [Chapter 3](03-numbers-bytes-and-text.md) explains this byte order.

**Pointer arithmetic.** Adding 1 to a pointer moves it to the next element, not the next byte. It moves by the size of the type it points at:

```
 int nums[4] = {10, 20, 30, 40};     int *q = nums;

 address:  0x5FFE60    0x5FFE64    0x5FFE68    0x5FFE6C
 value:       10          20          30          40
              ^           ^           ^
              q         q + 1       q + 2      (each step is 4 bytes, the size of an int)
```

An array's name on its own works as the address of its first element, so `q = nums` points `q` at `nums[0]`. `*(q + 1)` is 20, and `q[2]` is another way to write `*(q + 2)`, which is 30. For a `long long *` the step is 8 bytes; for a `char *` it is 1.

**Observe.** `lab/ch00/pointers.c` adds up `nums` by walking a pointer instead of an index:

```c
for (q = nums; q < nums + 4; q++) {
    total = total + *q;
}
```

| Pass | `q` (illustrative) | `*q` | `total` after |
| --- | --- | --- | --- |
| 1 | `0x5FFE60` | 10 | 10 |
| 2 | `0x5FFE64` | 20 | 30 |
| 3 | `0x5FFE68` | 30 | 60 |
| 4 | `0x5FFE6C` | 40 | 100 |
| end | `0x5FFE70`, equal to `nums + 4` | | |

Each `q++` adds 4 to the address. Decompiled code is full of this: a pointer that moves through memory in fixed steps.

A function that receives a pointer can change the caller's variable. A function that receives a plain `int` gets a copy and can't. That is why `scanf("%x", &serial)` in later programs passes `&serial`: so `scanf` can write into it.

### Exercise 0.5: Draw the pointers (10 min)

**Practice.** On paper:

1. Draw `x` and `p` after `int x = 5; int *p = &x; *p = 7;`. Invent an address for `x`, then fill in the value stored in `p`.
2. For `int nums[4] = {10, 20, 30, 40}` starting at your own invented address, write the address of each element and the value of `*(q + 1)` and `q[2]` when `q = nums`.
3. Predict how many bytes `q + 1` is after `q` for an `int *`, `b + 1` after `b` for a `long long *`, and `c + 1` after `c` for a `char *`.

After Chapter 1, run `./bin/ch00/pointers.exe` and compare. Run it twice: the `address of x` line changes, and every other number stays the same.

## Structs and the -> operator

**Understand.** A **struct** groups named fields of different types into one block of memory. Each field sits at a fixed **offset**, a number of bytes from the start.

```c
struct player {
    char name[8];   /* offset 0, 8 bytes */
    int level;      /* offset 8, 4 bytes */
    int score;      /* offset 12, 4 bytes */
};                  /* 16 bytes in all   */
```

```
 offset:  0                        8            12           16
          [ n a m e . . . . ]      [ level  ]   [ score  ]
          8 bytes                  4 bytes      4 bytes
```

With a struct variable, a dot reaches a field: `hero.level`. With a pointer to a struct, an arrow does: `p->level` means `(*p).level`, "the `level` field of the struct that `p` points at".

**Observe.** `pointers.c` passes the struct's address to a function, which changes two fields through the pointer:

```c
static void level_up(struct player *p) {
    p->level = p->level + 1;
    p->score = p->score + 100;
}
...
struct player hero = {"ada", 3, 250};
level_up(&hero);
```

1. `hero` starts with `name` `"ada"`, `level` 3 and `score` 250.
2. `&hero` passes its address, so `p` points at `hero` itself, not a copy.
3. `p->level` is the 4 bytes at offset 8 from that address. It goes from 3 to 4.
4. `p->score` is the 4 bytes at offset 12. It goes from 250 to 350.
5. Back in `main`, `hero` has changed, because `level_up` wrote into its memory.

`void` as a return type means the function returns nothing.

### Exercise 0.6: The struct in memory (5 min)

**Practice.** Predict the last two lines of `pointers.exe`: the size of `struct player` with the offsets of `level` and `score`, and the values after `level_up`. Then answer: in decompiled code, which field does "the 4 bytes at `p + 12`" mean?

After Chapter 1, check with `./bin/ch00/pointers.exe`. [Chapter 19](19-structs-arrays-and-pointers.md) recovers structs like this from code with no source, including the padding bytes compilers add between fields.

## What a compiler does, and what a decompiler gives back

**Understand.** A **compiler** such as the kit's `gcc` reads your C source and writes machine code into an `.exe`. Three things happen on the way:

1. **Names disappear.** Variables become registers and memory addresses. Unless the program keeps its symbols, function names go too. The lab builds with `-s`, which strips them.
2. **One statement becomes several instructions.** The CPU does small steps: load a value, compare, jump, store.
3. **Optimization changes the code.** With `-O2`, the compiler can rewrite, merge or delete code, as long as the result behaves the same. The lab builds with `-O0`, no optimization, so the code stays close to the source.

Here is `check_password` built by MinGW GCC 13 with `-O0`, as assembly. This is **representative, not guaranteed**: your compiler version may differ. You don't need to read it yet; [Chapter 5](05-reading-assembly.md) teaches assembly.

```
    mov   dword ptr [rbp+0x10], ecx    ; store the parameter (input) in memory
    cmp   dword ptr [rbp+0x10], 1234   ; compare input with 1234
    jne   not_equal                    ; if not equal, jump ahead
    mov   eax, 1                       ; return value 1
    jmp   done
 not_equal:
    mov   eax, 0                       ; return value 0
 done:
    ...                                ; return to the caller
```

The line `if (input == 1234)` became three instructions. With `-O2`, the same GCC builds the function as `return input == 1234;`. It also copies that comparison straight into `main`, so `main` never calls `check_password` at all. [Chapter 11](11-optimized-code.md) shows these shapes.

**A decompiler** works backwards, from machine code to C-like code. It can't recover what the compiler threw away, so it invents what is missing:

| What you see | What it means |
| --- | --- |
| `FUN_140001450` | a function with no name, named after its address |
| `param_1`, `param_2` | the first and second parameters |
| `iVar1`, `uVar2`, `pcVar3` | a temporary: `i` for int, `u` for unsigned or unknown, `pc` for char pointer |
| `local_c`, `local_28` | a local variable, named after its position in the stack frame |
| `undefined4`, `undefined8` | 4 or 8 bytes whose type Ghidra couldn't work out |
| `0x4d2` | a constant shown in hex: `0x4d2` is 1234 |

**Observe.** The source on the left, and a representative rendering of the `-O0` build in Ghidra's decompiler on the right. Your Ghidra version may show it a little differently.

```c
/* source */                          /* Ghidra decompiler (representative) */
int check_password(int input) {       undefined8 FUN_140001450(int param_1)
    if (input == 1234) {              {
        return 1;                       undefined8 uVar1;
    }                                   
    return 0;                           if (param_1 == 0x4d2) {
}                                         uVar1 = 1;
                                        }
                                        else {
                                          uVar1 = 0;
                                        }
                                        return uVar1;
                                      }
```

1. The name `check_password` is gone; Ghidra names the function after its address.
2. `input` became `param_1`. Ghidra guessed its type, `int`, from the 4-byte compare.
3. The return type became `undefined8`. Ghidra couldn't be sure of the type, so it shows 8 unknown bytes, the size of the return register.
4. The two `return` lines became one, with a temporary `uVar1` holding the value. This follows the machine code, which sets one register and returns once.
5. 1234 is shown in hex as `0x4d2`.

The logic is the same, and you can read it with the C from this chapter. In [Chapter 7](07-first-steps-in-ghidra.md) you rename `param_1` to `input` and `FUN_140001450` to `check_password`, and the code reads like source again. [Chapter 10](10-the-stack-and-calling-convention.md) explains where parameters and names like `local_c` come from.

### Exercise 0.7: Read decompiled code (15 min)

**Apply.** These two functions are representative Ghidra output from programs like the ones in this chapter. For each one, say in one sentence what it does, then rewrite it as C with good names. No step-by-step help this time.

```c
int FUN_140001460(int *param_1,int param_2)
{
  int local_10;
  int local_c;

  local_c = 0;
  for (local_10 = 0; local_10 < param_2; local_10 = local_10 + 1) {
    if (0 < param_1[local_10]) {
      local_c = local_c + param_1[local_10];
    }
  }
  return local_c;
}
```

```c
void FUN_1400014a0(longlong param_1)
{
  *(int *)(param_1 + 8) = *(int *)(param_1 + 8) + 1;
  *(int *)(param_1 + 0xc) = *(int *)(param_1 + 0xc) + 100;
  return;
}
```

Hints, if you are stuck: `0 < x` is the same test as `x > 0`. In the second function, `param_1` holds an address, and `*(int *)(param_1 + 8)` means "the `int` 8 bytes after that address". `0xc` is 12. Look back at `struct player`.

## Check yourself

1. How many bytes is a `long` in a 64-bit Windows program? A `long long`? A `char *`?
2. What does `printf("%c %d %x\n", 'a', 'a', 'a');` print? (`'a'` is 97.)
3. Which of these values count as true in an `if`: 0, 1, -1, 255?
4. A loop must run its body at least once. Which loop shape guarantees that?
5. How many bytes does `char s[] = "cat";` take, and what is in the last one?
6. A decompiler shows `iVar1 = strcmp(local_28,"open"); if (iVar1 == 0) { ... }`. When does the block run?
7. `p` is an `int *` holding the address `0x1000`. What address does `p + 3` hold? What if `p` were a `long long *`?
8. What is the difference between `hero.level` and `p->level`?
9. Name two things a compiler throws away that a decompiler has to guess.

<details><summary>Answers</summary>

1. A `long` is 4 bytes on 64-bit Windows, the same as `int`. A `long long` is 8. A `char *`, like every pointer, is 8.
2. `a 97 61`. 97 is 6 × 16 + 1, `0x61`.
3. 1, -1 and 255. Only 0 is false.
4. `do-while`. It runs the body, then checks the condition.
5. 4 bytes: `c`, `a`, `t` and the terminating zero byte.
6. When the string in `local_28` is exactly `open`. `strcmp` returns 0 for equal strings.
7. `0x100C`, because each step is 4 bytes and 3 × 4 = 12, which is `0xC`. For a `long long *` it is `0x1018`: 3 × 8 = 24, which is `0x18`.
8. `hero.level` reads the field of a struct variable. `p->level` reads the field of the struct that the pointer `p` points at; it means `(*p).level`.
9. Any two of: variable names, function names (in a stripped build), types, the original shape of the code (for example two `return` lines merged into one), and code that optimization removed or moved.

</details>

## Beyond this chapter

These optional challenges go further and get harder in turn. They need the kit from Chapter 1. Hints and expected results are in [lab/solutions/ch00/extra-credit.md](../../lab/solutions/ch00/extra-credit.md), which contains spoilers. Work in `~/scratch`, as Chapter 3 does.

### 1. Count the vowels with a pointer (★)

**Goal:** write a function `int count_vowels(const char *s)` that walks the string with a pointer, not an index, and stops at the zero byte. Test it on `"reverse engineering"`.

**Hand in:** the function, the count, and one sentence on how the loop knows where the string ends.

### 2. Swap that works, swap that doesn't (★★)

**Goal:** write `void swap_copy(int a, int b)` and `void swap_ptr(int *a, int *b)`, each meant to swap two values. Predict what each does to the caller's variables, then run both.

**Hand in:** your prediction, the output, and why only one of them works.

### 3. Watch the compiler change check_password (★★)

**Goal:** copy `lab/ch00/password.c` to `~/scratch` and produce its assembly at two optimization levels with `gcc -O0 -S -masm=intel password.c -o o0.s` and `gcc -O2 -S -masm=intel password.c -o o2.s`. Find `check_password` in each file and find the number 1234 in `main`.

**Hand in:** how many instructions `check_password` has at each level, and whether `main` still calls it at `-O2`.

## Answer key

Try each exercise before you look here. Addresses change between runs and builds, so none are given.

| Exercise | Answer |
| --- | --- |
| 0.1 | `sizes: char 1, short 2, int 4, long 4, long long 8, pointer 8`, `letter: A 65 41`, `letter + 1: B`, `count: 42 2a`, `minus_one: -1 4294967295 ffffffff`, `big: 4000000000, read as an int: -294967296` (the same 32 bits read as signed; Chapter 3 explains), `7 / 2 = 3, 7 % 2 = 1`, `word: Hi, 3 bytes` (2 letters and the terminating zero) |
| 0.2 | `1234`: returned 1, granted, exit 0. `1235`: returned 0, denied, exit 1. `abc`: `atoi` finds no digits and gives 0, so `check_password(0) returned 0`, denied. `1234xyz`: `atoi` stops at `x` and gives 1234, so it returns 1 and access is granted |
| 0.3 | `truth:` lines as in the table in the text. `compare: (3 > 2) is 1, (3 == 2) is 0, (1 && 0) is 0, (1 \|\| 0) is 1, !5 is 0`, `for: total 29, best 9`, `while: 6 steps` (10, 5, 16, 8, 4, 2, 1), `while: k is 100` (the body never runs), `do-while: k is 101` (the body runs once) |
| 0.4 | `secret is 6 bytes: 97 112 112 108 101 0`. `apple`: 5 characters, 0, exit 0. `Apple`: 5, negative (65 is less than 97), exit 1. `zebra`: 5, positive (`z` is 122, more than 97), exit 1. Empty line: 0 characters, no `first character` line, negative (the zero byte is less than `a`), exit 1 |
| 0.5 | `p` holds the address of `x`, and after `*p = 7` both `x` and `*p` are 7. The elements are 4 bytes apart; `*(q + 1)` is 20 and `q[2]` is 30. The steps are 4 bytes (`int *`), 8 (`long long *`) and 1 (`char *`), and `*(c + 1)` is `b`. The walk prints `total 100` |
| 0.6 | `struct player: 16 bytes, level at offset 8, score at offset 12` and `after level_up: ada has level 4 and score 350`. The 4 bytes at `p + 12` are `score` |
| 0.7 | The first function adds up the positive values in an array: `int sum_positive(int *values, int count)` with `total` and `i`, returning `total`. The second is `level_up` from `pointers.c`: `param_1` is a `struct player *`, offset 8 is `level` (plus 1) and offset 12 is `score` (plus 100) |
| Beyond | See [lab/solutions/ch00/extra-credit.md](../../lab/solutions/ch00/extra-credit.md) |

## Key takeaways

A study guide for this chapter. Read it before you move on, and come back to it when a later chapter builds on this one.

### What's important

- **Types fix sizes.** `char` 1, `short` 2, `int` 4, `long` 4 on Windows, `long long` 8, and every pointer 8 bytes. `unsigned` changes how the bits are read, not how many there are.
- **Characters are numbers.** `'A'` is 65. The same value can print as `A`, `65` or `41`, depending on the `printf` code.
- **The truth rule.** 0 is false and every other value is true. Comparisons give 1 or 0, and functions often return 1 or 0 for yes or no.
- **Strings end in a zero byte.** C stores no length, so code walks a string until it finds the 0. A string takes one byte more than its letters.
- **`strcmp` returns 0 for equal.** `strcmp(a, b) == 0` means "the strings match". It is the heart of many password checks.
- **Pointers hold addresses.** `&x` takes an address and `*p` follows one. `p + 1` moves by the size of the pointed-to type, and `p->field` reads a field at a fixed offset.
- **The compiler loses information.** Names, types and the shape of the code are gone or changed in the `.exe`. The decompiler guesses them back as `param_1`, `iVar1`, `local_c` and `undefined8`.

### What's useful

- **Read `printf` formats.** `%d` signed, `%u` unsigned, `%x` hex, `%c` character, `%s` string. They tell you the types of the values a program prints.
- **Trace loops in a table.** One row per pass, one column per variable. It works the same way for assembly later.
- **Hex constants.** Ghidra shows constants in hex. `0x4d2` is 1234; convert before you decide a number means nothing.
- **Offsets are fields.** `*(int *)(param_1 + 8)` is "an `int` field at offset 8 of the struct `param_1` points at".
- **Predict, then run.** Write down what a program will print before you run it. Each wrong prediction shows you a rule you didn't know yet.
- **Build and run.** After Chapter 1, `make ch00` in the Devkit shell, then `echo input | ./bin/ch00/<name>.exe; echo $?` for the output and the exit code.

### The context

This chapter comes first because every later chapter reads C: the lab sources, and the decompiler's C-like output from programs without source. [Chapter 1](01-setting-up-the-lab.md) builds the kit that runs these programs. [Chapter 3](03-numbers-bytes-and-text.md) shows the bytes behind the types and strings, and [Chapter 5](05-reading-assembly.md) the instructions that statements become. [Chapter 7](07-first-steps-in-ghidra.md) meets `strcmp(...) == 0` and `param_1` in Ghidra, [Chapter 10](10-the-stack-and-calling-convention.md) shows how parameters and return values travel, and [Chapter 19](19-structs-arrays-and-pointers.md) recovers structs and arrays from their offsets.

**If you remember one thing:** decompiled code is C with the names taken away, so read what each line does to memory, and give the names back yourself.

Next: [Chapter 1: Setting up the lab](01-setting-up-the-lab.md)
