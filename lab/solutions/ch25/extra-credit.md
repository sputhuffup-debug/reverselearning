# Chapter 25 extra credit: hints and expected results

SPOILERS for the challenges in [Beyond this chapter](../../../docs/chapters/25-the-pe-format-and-the-loader.md#beyond-this-chapter). Finish the exercises first.

## Challenge 1: Change a resource without the source (★)

**Hints**

- `windres bin/ch25/skilift.exe -O rc -o ~/scratch/skilift.rc` writes the resources as `.rc` source. Edit string 2001, then `windres ~/scratch/skilift.rc -o ~/scratch/skilift.res.o`.
- Link it with a scratch copy of `labA_skilift.c`: `gcc -O0 -s ~/scratch/labA_skilift.c ~/scratch/skilift.res.o -o ~/scratch/skilift2.exe`.

**Expected results**

The program prints your new message on its first line. Resource editors such as Resource Hacker change a built program's resources in place; the principle is the same, and it is why resources are a common place to change a program's text without touching its code.

## Challenge 2: A header parser in Python (★★)

**Hints**

- `struct.unpack_from('<I', data, 0x3c)` reads e_lfanew; from there use the offsets in the chapter's table: `'<HH'` at NT + 4 for Machine and NumberOfSections, `'<I'` at NT + 0x28 for the entry point, `'<Q'` at NT + 0x30 for the image base (PE32+), `'<H'` at NT + 0x5c for the subsystem.
- Read Magic first and refuse a PE32 file, or switch to its offsets (`'<I'` at NT + 0x34 for ImageBase, data directories at NT + 0x78).
- The data directories are 16 `'<II'` pairs from NT + 0x88; print the ones whose RVA isn't 0.

**Expected results**

For `ex1.exe`: Machine 0x8664, 11 sections, entry point 0x1410 (your build may differ), image base 0x140000000, subsystem 3, and the directories Import, Resource, Exception, Base relocation, TLS and IAT. `selftest.exe` has the same list without Resource. The values match `objdump -p`.

## Challenge 3: A second TLS callback (★★★)

**Hints**

- Put the second callback's pointer in a section that sorts after the first: `.CRT$XLC` comes after `.CRT$XLB`. The linker sorts these section names, and MinGW's own callbacks use some of the letters (check the array in your build).
- XOR is its own inverse, so a second callback that XORs `g_mask` with a value changes the key in a predictable way.

**Expected results**

The callback array lists your two callbacks before or among MinGW's, in the order of their section names; the loader calls them in array order. If the second callback does `g_mask ^= 0x20`, the mask becomes 0x75, and the key is each resource byte XOR 0x75. With the lab's resource bytes unchanged, the new key starts `ORBIT` (0x20 flips letter case) but the dash and the digits become control characters: a carriage return and bytes below 0x20, which you can't type and the program cuts off at the carriage return. So no input passes; change the resource bytes too, or pick a value that keeps the key printable.
