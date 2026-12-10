# Chapter 27 extra credit: hints and expected results

SPOILERS for the challenges in [Beyond this chapter](../../../docs/chapters/27-32-bit-code.md#beyond-this-chapter). Finish the exercises first.

## Challenge 1: Another of your programs, in 32-bit (★)

**Hints**

- In `Devkit32.cmd`, `gcc -O0 -s ch19/ex1_inventory.c -o ~/scratch/ex1_32.exe` (pick any earlier source); or add it to a scratch Makefile with `M32_name = 1`.
- Compare struct offsets too: pointers are 4 bytes in 32-bit code, so a struct with pointers shrinks and its fields move.

**Expected results**

Typical differences: arguments read from `[ebp+8]` and up instead of registers; absolute addresses of strings in the instructions; `long long` values in two registers; smaller structs where they hold pointers. The answers don't change unless the program depends on the size of a pointer or a `long`.

## Challenge 2: A Windows API call in 32-bit (★★)

**Hints**

- `MessageBoxA(NULL, "text", "caption", MB_OK)`: four arguments, 16 bytes, stdcall.
- In x32dbg, break on the `call dword ptr [...MessageBoxA]` and read `[esp]` to `[esp+0xc]`.

**Expected results**

At the call: `[esp]` 0 (the owner window), `[esp+4]` the text's address, `[esp+8]` the caption's address, `[esp+0xc]` 0 (`MB_OK`). After the call, ESP is 16 higher than before it (the API removed its arguments), and GCC follows it with `sub esp, 0x10`. The import table and Ghidra show the function as `MessageBoxA`; the decorated name `_MessageBoxA@16` appears in the import library MinGW links against, not in the program.

## Challenge 3: The x87 return value (★★★)

**Hints**

- `double half(double x) { return x / 2; }` built with `-O0` for 32-bit.
- In x32dbg, the FPU section of the register pane shows ST(0) to ST(7).

**Expected results**

The callee loads its argument with `fld qword ptr [ebp+8]` and divides with `fdiv`, leaving the result in ST(0); it returns with a plain `ret`. The caller stores it with `fstp qword ptr [...]`, which also pops the x87 stack. In x32dbg, ST(0) holds the value just before the `ret`. 64-bit code, by contrast, returns doubles in XMM0 ([Chapter 13](../../../docs/chapters/13-floating-point.md)).
