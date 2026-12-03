# Chapter 1 labs: walkthroughs

SPOILERS for the [Labs](../../../docs/chapters/01-setting-up-the-lab.md#labs) in Chapter 1. Try each lab first.

Names and addresses below are representative: they come from MinGW GCC at `-O0` and depend on your compiler and Ghidra version.

## Lab 1A: The bakery order counter

**Answer:** `golden-crust-12`. The counter prints `Order ready: two sourdough loaves and an apple turnover.` and exits with code 0.

**The path.** The source is [lab/ch01/labA_bakery.c](../../ch01/labA_bakery.c).

1. **Run it.** It prints a banner, the day's bakes (`sourdough, rye, seeded loaf, apple turnover`), then `Pickup code: `. A guess such as `sourdough` prints `No order with that code. Please ask at the counter.` and exits with 1.
2. **Defined Strings.** Filter for `Order ready`. One row is left. Double-click it.
3. **XREF.** The Listing shows `XREF[1]: FUN_140001450:...` beside the string. Double-click the function name.
4. **Decompiler.**

   ```c
   puts("Little Oven bakery: order pickup");
   puts("Today's bakes: sourdough, rye, seeded loaf, apple turnover.");
   printf("Pickup code: ");
   ...fgets(local_48,0x40,...)...
   sVar1 = strcspn(local_48,"\r\n");
   local_48[sVar1] = '\0';
   iVar2 = strcmp(local_48,"golden-crust-12");
   if (iVar2 == 0) {
     puts("Order ready: two sourdough loaves and an apple turnover.");
     return 0;
   }
   ```

5. **Read it.** The second argument of the only `strcmp` is the code.

The bread names sit in one longer string that the program only prints with `puts`. No `strcmp` ever sees them, so none of them can be the code.

**What this teaches.** A word in Defined Strings is a candidate, not an answer. The XREF and the `strcmp` tell you which string the program really compares your input with.

## Lab 1B: The library card checker

**Answer:** card number `LC-2417`, then branch code `north-wing`. The desk prints `Welcome back! You may borrow up to 6 books.` and exits with code 0.

**The path.** The source is [lab/ch01/labB_library.c](../../ch01/labB_library.c).

1. **Run it.** It asks `Card number: `. A guess prints `Card not recognised.` and exits with 1, without asking for the branch.
2. **Defined Strings, then the XREF.** Filter for `Welcome back` and follow its XREF to the function, as in Lab 1A.
3. **Decompiler.** The function holds three `strcmp` calls, in this order:

   ```c
   iVar1 = strcmp(local_48,"LC-0000");
   if (iVar1 == 0) {
     puts("Demo card: borrowing is switched off.");
     return 1;
   }
   iVar1 = strcmp(local_48,"LC-2417");
   if (iVar1 != 0) {
     puts("Card not recognised.");
     return 1;
   }
   printf("Branch code: ");
   ...fgets(local_88,0x40,...)...
   iVar1 = strcmp(local_88,"north-wing");
   if (iVar1 != 0) {
     puts("This card belongs to another branch.");
     return 1;
   }
   puts("Welcome back! You may borrow up to 6 books.");
   return 0;
   ```

4. **Read each check.**

   | `strcmp` | Compared with | When it returns 0 |
   | --- | --- | --- |
   | 1st | `LC-0000` | Prints "Demo card" and exits with 1: a trap |
   | 2nd | `LC-2417` | The program goes on; any other card prints "Card not recognised." |
   | 3rd | `north-wing` (second buffer) | The program goes on to "Welcome back" |

5. **Test it.** Type `LC-2417`, then `north-wing`. In the Devkit shell: `printf 'LC-2417\nnorth-wing\n' | ./bin/ch01/library.exe; echo $?`.

**Common slips**

- Trying `LC-0000` first because it appears first in Defined Strings. It is the demo card.
- Reading `!= 0` as "matches". It means the strings differ, so that branch is the rejection.
- Typing the branch code at the card prompt. The second buffer (`local_88` here) is read only after the card passes.

**What this teaches.** A function can check input more than once. Read every comparison in order, note what each leads to, and only then test.
