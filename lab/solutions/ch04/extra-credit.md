# Chapter 4 extra credit: hints and expected results

SPOILERS for the challenges in [Beyond this chapter](../../../docs/chapters/04-registers-flags-and-jumps.md#beyond-this-chapter). Try each challenge first.

## 1. test instead of cmp (★)

**Hints**

- `test` ANDs the two values. Work out `a & b` for each pair in hex.
- Give the new function its own name (`.globl flags_after_test` and the label), and declare it in a copy of `flags.c`.

**Expected results**

```
cmp           5,           5:  CF=0 ZF=0 SF=0 OF=0
cmp           3,           7:  CF=0 ZF=0 SF=0 OF=0
cmp           7,           3:  CF=0 ZF=0 SF=0 OF=0
cmp          -1,           1:  CF=0 ZF=0 SF=0 OF=0
cmp           1,          -1:  CF=0 ZF=0 SF=0 OF=0
cmp -2147483648,           1:  CF=0 ZF=1 SF=0 OF=0
```

(The label still says `cmp` unless you changed the `printf`.) CF and OF are always 0, because `and`, `or`, `xor` and `test` clear them. Only the last pair has no bits in common, so only it sets ZF. A pair such as `-1, -2` would set SF.

## 2. A jump in assembly (★★)

**Hints**

- Set EAX with `mov` after the `cmp`, or before it. Don't use `xor eax, eax` between the `cmp` and the jump: `xor` changes the flags, and `mov` doesn't.
- One shape: `mov eax, 1`, `cmp ecx, edx`, `jl done`, `mov eax, 0`, `done: ret`.

**Expected results**

```
        .intel_syntax noprefix
        .text
        .globl  below_signed
below_signed:
        mov     eax, 1
        cmp     ecx, edx
        jl      1f
        mov     eax, 0
1:      ret

        .globl  below_unsigned
below_unsigned:
        mov     eax, 1
        cmp     ecx, edx
        jb      1f
        mov     eax, 0
1:      ret
```

`1f` means "the next label `1` forward". Results for the six pairs, signed then unsigned: `5,5` 0 0; `3,7` 1 1; `7,3` 0 0; `-1,1` 1 0; `1,-1` 0 1; `-2147483648,1` 1 0. They disagree on the last three, where one value is negative.

## 3. inc and the carry flag (★★)

**Hints**

- `clc` clears CF; `pushfq` and `pop rax` after the arithmetic, as in `flags.s`.
- Return the flags and print them with the `show` code from `flags.c`.

**Expected results**

```
inc CF=0 ZF=1 SF=0 OF=0
add CF=1 ZF=1 SF=0 OF=0
```

EAX is 0 after both. `add` sets CF because the unsigned result wrapped; `inc` leaves CF as it was. Loops can use `inc` for a counter because they test the counter with `cmp` or ZF, not CF. Multi-word arithmetic that needs the carry uses `add` and `adc` instead.
