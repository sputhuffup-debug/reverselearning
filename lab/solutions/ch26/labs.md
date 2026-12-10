# Chapter 26 labs: walkthroughs

SPOILERS for the two labs in [Chapter 26](../../../docs/chapters/26-dlls-and-the-windows-api.md#labs). Try each lab first. Export names and ordinals are fixed by the sources; the instructions quoted are representative of MinGW GCC at `-O0` and can differ on your build.

## Lab 26A: The greenhouse's nutrient code

**Answer:** `653`.

**The path.**

1. "Nutrient code: " leads to `main`. It sets a local to 42 (`mov dword ptr [rbp-0x4], 0x2a`), calls `LoadLibraryA("greenhouse.dll")`, then `GetProcAddress` twice on the result:
   - `mov edx, 0x3`: ordinal 3, stored in one pointer.
   - `lea rdx, [... "plan_water"]`: by name, stored in another.
2. It prints the watering plan by calling the second pointer with 42 ("Watering plan: 586 litres."), reads your number, calls the first pointer with 42, and compares.
3. `greenhouse.dll`'s exports (PE-bear, `objdump -p` or the Atlas): ordinal 1 `plan_water`, ordinal 2 `plan_light`, ordinal 3 with no name. In Ghidra the third is `Ordinal_3`.
4. `Ordinal_3` computes `day * 7`, plus `day / 3 * 11` (a division by 3 as a multiply by `0x55555556`, [Chapter 11](../../../docs/chapters/11-optimized-code.md)), plus 205, modulo 1000 (another multiply-and-shift, then a subtract). For 42: 294 + 14 × 11 + 205 = 653.
5. Check the reading on `plan_water`: `(42 * 13 + 40) % 1000` = 586, which the program printed.

**Traps:** `plan_light` gives 781 for day 42; it is exported by name but never asked for. Reading ordinal 3 as the third name in the name table is wrong: the name table has only two entries, sorted by name.

**What this teaches:** an ordinal is a number, not a position in the name list; look it up in the address table. The value the program prints first lets you check that you read the right day and the right formula style.

## Lab 26B: The radio station's night shift

**Answer:** `1019`.

**The path.**

1. "Frequency: " leads to `main`. The strings have neither `radio.dll` nor `tune`. `main` builds the DLL's name with `lstrcpyA(buf, "rad")` and `lstrcatA(buf, "io.dll")`, and the function's name by XORing the bytes `2e 2f 34 3f` with `0x5a`: `tune`.
2. In x64dbg, `bp GetProcAddress` stops with RDX pointing at `tune`, and the module in RCX is `radio.dll`'s base (check in the Symbols tab).
3. `main` calls the function with 2 (`mov ecx, 0x2`) and compares the result with your number.
4. `radio.dll` exports `tune` and `tune_legacy`. `tune(band)` returns `bands[band] + offset` for a band from 0 to 3; `tune_legacy` returns `bands[band]` alone. The table holds 881, 935, 1012, 1047.
5. `offset` is in `.bss`, zero in the file. `DllMain` sets it to 7 when the DLL loads (reason 1). So `tune(2)` = 1012 + 7 = 1019.

**Traps:** 1012 is what you get if you read `tune_legacy`, or `tune` without `DllMain`. Band 3 (1054) is the next entry, for an off-by-one in the index.

**What this teaches:** names built at runtime hide from strings, not from a breakpoint on the API that receives them; and a DLL's `DllMain` is part of every export's behavior.
