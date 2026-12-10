# Chapter 27 labs: walkthroughs

SPOILERS for the two labs in [Chapter 27](../../../docs/chapters/27-32-bit-code.md#labs). Try each lab first. Both programs are 32-bit; the instructions quoted are representative of MinGW GCC for i686 at `-O0` and can differ on your build.

## Lab 27A: The parking garage's exit barrier

**Answer:** `1405`.

**The path.**

1. "Exit code: " leads to `main` (Ghidra imports the file as `x86:LE:32`; open it in x32dbg, not x64dbg). After `scanf`, it fills five argument slots and calls the first helper:

   ```nasm
   mov dword ptr [esp+0x10], 0x1      ; argument 5: night
   mov dword ptr [esp+0xc], 0x5dc     ; argument 4: cap, 1500
   mov dword ptr [esp+0x8], 0xf       ; argument 3: discount, 15 %
   mov dword ptr [esp+0x4], 0x104     ; argument 2: rate, 260
   mov dword ptr [esp], 0x5           ; argument 1: hours
   call fee
   ```

2. `fee` ends with a plain `ret` and reads `[ebp+8]` to `[ebp+0x18]`: cdecl. It computes `hours * rate`, subtracts `total * discount / 100` (the division by 100 is a multiply by `0x51eb851f` and shifts), adds `0x12c` (300) if `night` is non-zero, and returns the smaller of that and `cap`.
3. The second helper gets your number and `fee`'s result, compares them, and ends with `ret 0x8`: stdcall. After the call, `main` does `sub esp, 0x8` to restore its argument area.
4. 5 × 260 = 1300; 1300 × 15 / 100 = 195; 1300 − 195 = 1105; + 300 = 1405; under 1500.

**Traps:** reading the slots in the wrong order (for example hours and rate swapped gives the same product, but discount and cap swapped doesn't); forgetting the night fee (1105); taking the cap (1500).

**What this teaches:** in 32-bit code every argument is a stack slot, and `[esp]` at the call is the first one, however the compiler writes them.

## Lab 27B: The arcade's hall of fame

**Answer:** `773774`.

**The path.**

1. "Checksum to enter it in the hall of fame: " leads to `main`. It prints the score with `%llu` from two 32-bit halves (`0x1` and `0x1ed70e28`: 4,812,377,640 is 0x11ED70E28), builds the initials as `0x4b4154` ("KAT", one byte each), and calls the checksum function with the initials in ECX and the score as two stack slots: fastcall with a 64-bit argument, which can't go in a register. The function ends with `ret 0x8`.
2. In the function:
   - The 64-bit multiply by `0x9e3779b1` (2654435761, a well-known hashing constant): `imul` of the high half by the constant, `mul` of the low half (result in EDX:EAX), and the cross terms added into EDX.
   - The initials added: `add eax, ecx` then `adc edx, 0` (in some form).
   - A call with four stack arguments: the 64-bit value and `0xf4243` (1000003) with a high half of 0. It returns EDX:EAX. That is `__umoddi3`, an unsigned 64-bit remainder.
3. So the checksum is `(score * 2654435761 + 0x4b4154) % 1000003`, in 64-bit unsigned arithmetic. In Python, mask the product to 64 bits to match (it doesn't overflow here, but check): `(4812377640 * 2654435761 + 0x4b4154) % 2**64 % 1000003` = 773774.
4. `main` compares your number (read with `%llu`, so as two halves too) with the result, both halves.

**Traps:** doing the multiply in 32 bits gives a different number; treating the helper call as a division (quotient) instead of a remainder.

**What this teaches:** 64-bit values in 32-bit code travel in pairs, and arithmetic on them becomes `mul`, `adc` and runtime helpers you identify by their arguments and result, not by reading them.
