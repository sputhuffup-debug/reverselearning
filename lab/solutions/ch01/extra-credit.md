# Chapter 1 extra credit: hints and expected results

SPOILERS for the challenges in [Beyond this chapter](../../../docs/chapters/01-setting-up-the-lab.md#beyond-this-chapter) and for Exercise 1.6. Try them first.

Challenges 1 and 2 (move the kit, build somewhere else) give nothing away, so their expected results are in the chapter itself. This file covers challenge 3.

## 3. Three ways in (★)

**Hints**

- The failure message is in Defined Strings too. Filter for a word from it, such as `Wrong`, and follow its XREF as you did in Exercise 1.6.
- In the Symbol Tree (left), open **Imports**, then the DLL that holds `strcmp` (usually `msvcrt.dll`, or an `api-ms-win-crt-...` DLL with a newer toolchain). Click `strcmp`, then right-click → References → Show References to. Each row is a place that calls it.
- A row in a references list is a jump target: double-click it, and the Listing and Decompiler move there.

**Expected results**

- All three routes end in the same function: the one that holds the `strcmp` call and both messages. Its address is the same each time, something like `FUN_140001450`. The exact number depends on your toolchain version.
- `strcmp` has one reference from your code. MinGW's startup code may add one or two more references to other imports, but not to `strcmp`.
- Your note says which route was fastest. For a program that prints a clear message, the string route usually wins. Chapter 7 compares them on bigger programs.
