# Chapter 1, Exercise 1.6: walkthrough

SPOILERS: the password for `first.exe`. Try [Exercise 1.6](../../../docs/chapters/01-setting-up-the-lab.md#exercise-16-your-first-reverse-engineered-program-20-min) first.

The source is [lab/ch01/first.c](../../ch01/first.c). Names and addresses below come from MinGW GCC at `-O0`; yours may differ.

1. **Run it.** `./bin/ch01/first.exe` prints `Password: `. Any guess prints `Wrong password. Try again.` and exits with code 1.
2. **Import and analyze.** Ghidra detects "Portable Executable (PE)", x86:LE:64. Analysis takes under a minute.
3. **Defined Strings.** Filtering for `Unlocked` leaves one row: `Unlocked: you reversed your first program!` in `.rdata`. The prompt, the failure message and a short string `first-light` are nearby.
4. **XREF.** To the right of the string in the Listing, `XREF[1]: FUN_1400014xx:...` names the one function that uses it. Double-click it.
5. **Decompiler.** The function reads like this (names and offsets vary):

   ```c
   int FUN_140001450(void)
   {
     int iVar1;
     size_t sVar2;
     char local_48 [64];

     FUN_1400017a0();                       /* MinGW's __main */
     printf("Password: ");
     ...fgets(local_48,0x40,...)...
     sVar2 = strcspn(local_48,"\r\n");
     local_48[sVar2] = '\0';
     iVar1 = strcmp(local_48,"first-light");
     if (iVar1 == 0) {
       puts("Unlocked: you reversed your first program!");
       return 0;
     }
     puts("Wrong password. Try again.");
     return 1;
   }
   ```

6. **The answer.** The second argument of `strcmp` is the password: **`first-light`**. Typing it prints the success line and exits with code 0. `First-Light` fails, because `strcmp` compares bytes exactly.

**Common slips**

- Typing a space before or after the password. The program removes only the newline.
- Reading the first argument of `strcmp` instead of the second. The first is your input buffer (`local_48`), the second is the quoted string.
