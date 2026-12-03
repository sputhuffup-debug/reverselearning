# Chapter 18 labs: walkthroughs

SPOILERS for the [Labs](../../../docs/chapters/18-wide-strings-and-command-line-arguments.md#labs) of [Chapter 18: Wide strings and command-line arguments](../../../docs/chapters/18-wide-strings-and-command-line-arguments.md). Try each lab first.

Addresses and registers are from our build with MinGW-w64 GCC 13 at `-O0 -s -Wall` (plus `-municode` for `kiosk`). Your compiler may choose other registers, addresses or block order; the shapes and constants should match.

## Lab 18A: The museum kiosk

**Answer:** `kiosk.exe francais 8937`.

```text
> kiosk.exe francais 8937
Curator's tour unlocked. Please put on your headphones.
```

### The path

1. **First look.** With no arguments it prints "Usage: kiosk <language> <pin>" and exits with 2. The imports include `__wgetmainargs`, `wcscmp` and `wcstol`, so the program starts at `wmain` and its `argv` holds wide strings.
2. **The strings.** Sorted by Data Type, Defined Strings shows ten `unicode` strings: five language names (`u"english"`, `u"francais"`, `u"deutsch"`, `u"suomi"`, `u"espanol"`) and five welcome texts. The messages printed with `puts` are plain 8-bit strings.
3. **`wmain`.** `cmp dword ptr [rbp+0x10], 3` and `je`: `argc` must be 3, so a language and a PIN. `argv[1]` (`add rax, 8`, then a load) goes to a function that loops over a table of 5 pointers with `wcscmp`, returning the index or -1. Make that table an array of `wchar_t *` and rename it `languages`.
4. **The tour flag.** `wmain` reads a 4-byte table at the index (`lea rdx, [rax*4]`) and prints "Standard audio guide selected." if the entry is 0. Make it an array of 5 `int`s: `{0, 1, 0, 0, 0}`. Only index 1, `francais`, has the tour.
5. **The PIN.** `argv[2]` (`add rax, 0x10`) goes to `wcstol` with base 10 (`mov r8d, 0xa`) and the address of a local for the end pointer. `wmain` then checks that the end pointer points at a 2-byte zero (`movzx eax, word ptr [rax]`, `test ax, ax`), so the whole argument must be a number. It reads an 8-byte table at the same index, passes the pointer to a function, and compares the result with your number. Rename that table `welcome`; entry 1 is `u"Bienvenue au musée"`.
6. **`tour_pin`.** A wide-string loop with a counter `i`: `lea rdx, [rax+rax]`, `movzx eax, word ptr [rax]`, `test ax, ax`. In the body it multiplies the character by `i + 1` and adds it to a sum. After the loop, `0x68db8bad`, `sar edx, 0xc`, `imul ecx, edx, 0x2710` and `sub` make `sum % 10000`.

   ```c
   int tour_pin(const wchar_t *text) {
       int sum = 0;
       for (int i = 0; text[i] != 0; i++)
           sum += text[i] * (i + 1);
       return sum % 10000;
   }
   ```

7. **The é.** In the dump of the welcome text, `é` is `E9 00`: UTF-16 value `0xE9` (233). The text column shows a dot for it, so read the bytes.
8. **Compute it.**

   ```python
   text = "Bienvenue au musée"
   print(sum(ord(c) * (i + 1) for i, c in enumerate(text)) % 10000)   # 8937
   ```

   Python's `ord` gives the same values as UTF-16 here, because every character fits in one 16-bit unit.

**Common mistakes.** Using `english` with its own PIN (2676) gets past nothing: the tour flag stops it first. Treating `é` as two UTF-8 bytes (`C3 A9`) gives the wrong sum; the program sees one 2-byte value.

### What this teaches

A program that uses `wmain` keeps its language tables as wide strings, and its loops read `word ptr` with a doubled index. A character outside ASCII is still one 2-byte value in UTF-16, so you read it from the dump, not the text column. `argv[2]` is at `argv + 0x10`, and `wcstol` is the wide version of a familiar C function.

## Lab 18B: The cat feeder

**Answer:** any schedule that keeps Sir Whiskers' rules, for example:

```text
> feeder.exe "sir whiskers" 07:00 11:30 16:00
Schedule saved for sir whiskers: 3 meals a day.
```

The rules for Sir Whiskers: exactly 3 meal times, each `HH:MM`, from 06:00 to 21:30, in order, at least 270 minutes (4.5 hours) apart.

### The path

1. **First look.** With no arguments it prints "Usage: feeder <pet> <HH:MM> <HH:MM> ..." and exits with 2. It imports `__getmainargs`, so this is a narrow `main`.
2. **The pet.** `argv[1]` goes to a function that loops over 4 string pointers with `strcmp`. Make the table an array: `biscuit`, `sir whiskers`, `pepper`, `noodle`. Sir Whiskers is index 1. Its name has a space, so on the command line it needs quotes. Without them, `argv[1]` is `sir` and the program prints "No such pet in the feeder's memory."
3. **The number of meals.** `lea ecx, [rax-0x2]` makes `argc - 2`, compared with a 4-byte table at the pet's index. The table is `{2, 3, 4, 2}`, so Sir Whiskers needs 3 meal times.
4. **The loop.** A counter starts at 2 and runs while it is below `argc`. Each pass reads `argv[i]` with `lea rdx, [rax*8]` and a load, and calls a parser.
5. **The parser.** It wants `strlen` of 5, a `:` (`0x3a`) at offset 2, and digits elsewhere (`isdigit`). It rejects hours above 23 and minutes above 59, and returns `h * 60 + m`, the minutes after midnight.
6. **The time limits.** `cmp dword ptr [rbp-0x10], 0x167` with `jle` rejects 359 and below, so the first allowed time is 360 (06:00). `cmp ..., 0x50a` with `jle` to the good path allows up to 1290 (21:30).
7. **The gap.** From the second meal on, `t - prev` is compared with a second table at the pet's index, and `jge` lets it pass. The table is `{360, 270, 180, 300}`, so Sir Whiskers' meals must be at least 270 minutes apart. A meal earlier than the previous one gives a negative gap, so the times must be in order too.
8. **Build a schedule.** 07:00 (420), 11:30 (690) and 16:00 (960) are 270 minutes apart and inside the window.

**Common mistakes.** Typing four times, because `argc` is 5 for three meals. Choosing 07:00, 11:00, 16:00: the first gap is only 240 minutes. Writing `7:00`: the parser needs exactly 5 characters.

### What this teaches

A command-line tool's rules sit in tables read with the index of its first argument, like the tables in Chapter 17. `argc` counts the program's name, so "argc - 2" is the number of arguments after the pet. Quoting matters: the runtime splits the command line at spaces before `main` runs, so a name with a space needs quotes to stay one argument.
