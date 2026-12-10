# Chapter 25 labs: walkthroughs

SPOILERS for the two labs in [Chapter 25](../../../docs/chapters/25-the-pe-format-and-the-loader.md#labs). Try each lab first. Header offsets and resource IDs are fixed; the instructions quoted are representative of MinGW GCC at `-O0` and can differ on your build.

## Lab 25A: The ski lift's service menu

**Answer:** `avalanche-0412`.

**The path.**

1. "Service code: " leads to `main`. The imports include `LoadStringA` and `GetModuleHandleA`; `main` calls `LoadStringA` twice, each time with `GetModuleHandleA(NULL)` in RCX and an ID in EDX: `mov edx, 0x7d1`, then `mov edx, 0x7e9`.
2. 0x7d1 is 2001 and 0x7e9 is 2025 (0x7d0, 2000, plus 1 and plus 25). The program prints the first string before the prompt: "Welcome to the Peak Express. Have a good run!". Check it against the resources to make sure you read the IDs right.
3. The string table: `windres bin/ch25/skilift.exe` prints it as `.rc` source. In PE-bear or the Atlas, the STRING resources are blocks 126, 127 and 132. String 2025 is in block 2025 / 16 + 1 = 127, entry 2025 % 16 = 9. It is `svc:avalanche-0412`. Its neighbours are decoys: 2017 `svc:chairlift-2017`, 2024 `svc:snowcat-24`, 2026 `svc:powder-day`.
4. After loading it, `main` calls `strncmp(code, "svc:", 4)`, then `strcmp(line, code + 4)`. So the code to type is the string without its `svc:` prefix.

**Traps:** typing the whole string with `svc:` fails the second compare. Reading the ID as 0x7e9 in decimal (or as 2000 + 0x25 = 2037) points at an empty slot.

**What this teaches:** a resource is found from the ID the code passes, not from a strings search; the code that loads it can still change what it means.

## Lab 25B: The factory sensor's self-test

**Answer:** `849F` (the program reads it with `%x`, so `849f` and `0x849f` work too).

**The path.**

1. "Self-test unlock code (hex): " leads to `main`. It calls `GetModuleHandleA(NULL)`, which returns the program's base in memory: its DOS header.
2. It loads `[base+0x3c]` (e_lfanew) and adds it to the base: that is the PE header, NT. Then four loads from NT:
   - `movzx eax, word ptr [rax+4]`: NT + 0x04, Machine.
   - `movzx eax, word ptr [rax+0x18]`: NT + 0x18, Magic.
   - `movzx eax, word ptr [rax+0x5c]`: NT + 0x5c, Subsystem.
   - `mov eax, dword ptr [rax+0x84]`: NT + 0x84, NumberOfRvaAndSizes.
3. It computes `((Machine ^ Magic) + Subsystem * NumberOfRvaAndSizes) & 0xffff`, compares it with the hex number you typed, and checks `MZ` and `PE\0\0` first (a damaged header prints "Header damaged.").
4. Read the four fields in PE-bear (or `objdump -p`): Machine 0x8664, Magic 0x20b, Subsystem 3, NumberOfRvaAndSizes 16. So (0x8664 ^ 0x20b) = 0x846f, plus 3 × 16 = 0x30, gives 0x849f.

**Traps:** NT + 0x5c is the subsystem only in a PE header counted from the `PE` signature; counting from the start of the file gives the wrong field. Forgetting the second term gives 0x846f.

**What this teaches:** code that walks its own headers uses the same offsets as your tools: `[base+0x3c]` is the e_lfanew idiom, and every later offset names a field in the format's table. These four fields don't change between builds, which is why the answer is the same on every compiler.
