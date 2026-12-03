# Chapter 10 labs: walkthroughs

SPOILERS for the [Labs](../../../docs/chapters/10-the-stack-and-calling-convention.md#labs) in Chapter 10. Try each lab first.

Addresses, offsets and frame sizes below come from MinGW GCC 13 at `-O0`. They are representative, not guaranteed: your build may differ, but each argument lands in the slot the calling convention gives it.

## Lab 10A: Find a lost hut booking

**Answer:** the reference is **84771822**. The call is `booking_ref("Kestrel Hut", 8, 14, 4, 2, 2731, 0x1D5)`.

**The chain.** `main` reads the line, parses it with `strtoul` (base 10), checks that the whole line was a number, and calls `verify_booking(ref)`. `verify_booking` calls `booking_ref` with seven arguments, then passes your number and the result to a two-argument function, `reference_matches(typed, expected)`, which is a `cmp` and `sete`.

**The arguments.** In `verify_booking`, right before `call booking_ref` (it reserves `sub rsp, 0x50`):

| # | At the `call` | Instruction | Value |
| --- | --- | --- | --- |
| 1 | RCX | `lea rax, [0x140009000]`, `mov rcx, rax` | pointer to "Kestrel Hut" in `.rdata` |
| 2 | EDX | `mov edx, 0x8` | 8 (August) |
| 3 | R8D | `mov r8d, 0xe` | 14 (the day) |
| 4 | R9D | `mov r9d, 0x4` | 4 (beds) |
| 5 | `[rsp+0x20]` | `mov dword ptr [rsp+0x20], 0x2` | 2 (nights) |
| 6 | `[rsp+0x28]` | `mov dword ptr [rsp+0x28], 0xaab` | 2731 (the hut's altitude) |
| 7 | `[rsp+0x30]` | `mov dword ptr [rsp+0x30], 0x1d5` | 469 (a salt) |

The stack arguments are written last to first, as in the seven-argument worked example. Inside `booking_ref` they are read at `[rbp+0x30]`, `[rbp+0x38]` and `[rbp+0x40]`; the four register arguments are saved in the shadow space at `[rbp+0x10]` to `[rbp+0x28]`.

**The formula.** With the signature set to `uint booking_ref(char *hut, uint month, uint day, uint beds, uint nights, uint altitude, uint salt)`, the decompiler shows:

```
h = 0
for each byte c of hut:  h = h*31 + c          (shl 5 then sub: h*32 - h)
h ^= (month << 24) | (day << 16) | (beds << 8) | nights
h += altitude * salt
return h % 90000000 + 10000000                 (32-bit unsigned)
```

The `%` shows up in the Listing as a multiply by `0xbee32f` and shifts, a trick Chapter 11 explains; the decompiler shows it as `%`. In Python:

```python
M = 0xFFFFFFFF
h = 0
for c in b"Kestrel Hut":
    h = (h * 31 + c) & M
h ^= (8 << 24) | (14 << 16) | (4 << 8) | 2
h = (h + 2731 * 0x1D5) & M
print(h % 90000000 + 10000000)   # 84771822
```

**Check in x64dbg.** Break on the first instruction of `reference_matches`. ECX is your number and EDX is `050D83EE` = 84771822.

**Common mistakes.** Missing argument 7 because Ghidra guessed six parameters (the callee then reads an `in_stack_` slot). Reading `0xaab` as decimal. Forgetting the space in "Kestrel Hut" or the 32-bit mask.

**What this teaches.** Counting arguments from the setup before a `call`, reading three stack arguments, and following a pointer argument to its data.

## Lab 10B: Unlock the tournament presets

**Answer:** the slot 4 code is **519525**. The helper writes 90 (minutes), 30 (seconds of increment), 0 (seconds of delay) and 40 (moves); then `preset_code(90, 30, 0, 40, 4, 0x7A11)`.

**The chain.** `main` reads the slot (1 to 5) and the code, then calls `unlock_preset(slot, typed, &base_min, &inc_sec, &moves)`: five arguments, so the fifth, a pointer, goes on the stack. In a representative build:

```
lea  r9, [rbp-0x60]              ; arg 4: &inc_sec
lea  r8, [rbp-0x5c]              ; arg 3: &base_min
mov  edx, dword ptr [rbp-0x8]    ; arg 2: the code you typed
mov  eax, dword ptr [rbp-0x4]    ; arg 1: the slot
lea  rcx, [rbp-0x64]
mov  qword ptr [rsp+0x20], rcx   ; arg 5: &moves, a pointer on the stack
mov  ecx, eax
call unlock_preset
```

`unlock_preset` then calls `load_preset(slot, base_min, inc_sec, &delay_sec, moves)`. It passes on the pointers it received, adds a pointer to its own local `delay_sec` in R9, and moves the stack pointer `moves` from its `[rbp+0x30]` to its own `[rsp+0x20]`.

**The out-parameters.** Paused on `call load_preset`, follow RDX, R8, R9 and the qword at `[rsp+0x20]` in the dump. Step over with F8 and read the four dwords: `0x5A` (90), `0x1E` (30), `0` and `0x28` (40). In Ghidra, `load_preset` reads a row of four 16-bit values from a table in `.rdata`, indexed by `slot - 1`, and unscrambles them:

```
*base_min  = (row[0] ^ 0x201) / 3
*inc_sec   = (row[1] ^ 0xA5) - 160
*delay_sec =  row[2] ^ 0x5A
*moves     =  row[3] ^ 0x52
```

**The code.** `unlock_preset` loads the values back through the pointers and calls `preset_code` with six arguments: ECX = 90, EDX = 30, R8D = 0, R9D = 40, `[rsp+0x20]` = the slot (4) and `[rsp+0x28]` = `0x7A11`. It computes:

```
c = base*3600 + inc*60 + delay
c = c*33 + moves
c ^= slot * 0x10101
c += club                         (0x7A11)
return c % 1000000
```

Then `code_matches(typed, code)`, where ECX is your number and EDX the code. [chessclock\_codes.py](chessclock_codes.py) prints every slot's settings and code; slot 4 gives 519525.

**Common mistakes.** Reading `[rsp+0x20]` at the `call` as a value: it is an address, so follow it. Reading the locals before stepping over the call, when they still hold old stack data. Mixing up which local is which: match each local's address with the pointer that was passed in that position.

**What this teaches.** Out-parameters: a callee returns several values by writing through pointers into its caller's frame. Pointers travel like any other argument, including on the stack.
