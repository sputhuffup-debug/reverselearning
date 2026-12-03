# Chapter 11 labs: walkthroughs

SPOILERS for the [Labs](../../../docs/chapters/11-optimized-code.md#labs) in Chapter 11. Try each lab first.

Both programs are built with `-O2`. The listings below come from MinGW GCC 13; they are representative, not guaranteed. Another GCC version may pick other registers, order or even a different division pattern, but the divisors and the rule stay the same.

## Lab 11A: The festival wristband rule

**Answer:** an ID is valid when

```
20000000 <= id <= 69999999
and (id / 1000) % 13 == (digit_sum(id) % 7) + 2
```

for example **42424242** (batch 42424 % 13 = 5; digit sum 24 % 7 = 3, plus 2 is 5) or 20012005. `42424243` fails (digit sum 25 % 7 = 4).

**The chain.** `main` parses the line with `strtoul` and calls one function, here named `scan_band`. That function does the range check and the digit sum, then ends with `jmp` to a second function, `batch_ok`, which makes the decision. So `scan_band` makes a tail call, and the digit-sum helper is inlined into it.

**`scan_band`** (representative):

```
lea  eax, [rcx-0x1312d00]     ; id - 20000000
cmp  eax, 0x2faf07f           ; > 49999999 ?  (unsigned)
ja   .Lreject                 ; so 20000000 <= id <= 69999999
mov  edx, ecx
xor  r9d, r9d                 ; sum = 0
mov  r11d, 0xcccccccd
.Lloop:
mov  eax, edx
mov  r10d, edx
imul rax, r11
shr  rax, 0x23                ; q = n / 10   (2^35 / 0xCCCCCCCD = 10)
lea  r8d, [rax+rax*4]
add  r8d, r8d                 ; q * 10
sub  r10d, r8d                ; n % 10: the last digit
mov  r8d, edx
mov  edx, eax                 ; n = q
add  r9d, r10d                ; sum += digit
cmp  r8d, 0x9
ja   .Lloop                   ; loop while the old n was > 9, i.e. the new n != 0
mov  edx, r9d                 ; argument 2 = sum
jmp  batch_ok                 ; tail call; ECX still holds id
```

The `lea` and `cmp` pair is the one-compare range check from Exercise 11.4: 0x1312D00 is 20000000 and 0x2FAF07F is 49999999.

**`batch_ok`**:

```
imul r8, r8, 0x24924925 ...    ; sum / 7, with a fix-up (see below)
lea  r8d, [rax*8]; sub r8d, eax ; q*8 - q = q*7
sub  edx, r8d                   ; day = sum % 7
add  edx, 0x2                   ; day + 2
imul rcx, rcx, 0x10624dd3
shr  rcx, 0x26                  ; id / 1000  (2^38 / 0x10624DD3 = 1000)
imul rax, rax, 0x4ec4ec4f
shr  rax, 0x22                  ; / 13       (2^34 / 0x4EC4EC4F = 13)
lea  r8d, [rax+rax*2]; lea eax, [rax+r8*4]   ; q*3, then q + q*12 = q*13
sub  ecx, eax                   ; batch = (id / 1000) % 13
cmp  edx, ecx
sete al
```

**The division by 7.** Its magic number does not fit in 32 bits, so GCC uses `t = (n * 0x24924925) >> 32`, then `((n - t) >> 1) + t`, then `>> 2`. The plain method gives a wrong-looking result. Two ways out: the multiply back, `q*8 - q`, says 7 directly; or count the hidden 2^32 in the magic: `round(2**35 / (2**32 + 0x24924925))` is 7.

**Finding IDs.**

```python
def ok(i):
    return 20000000 <= i <= 69999999 and (i // 1000) % 13 == sum(map(int, str(i))) % 7 + 2
print([i for i in range(42424000, 42425000) if ok(i)][:5])
```

**What this teaches.** Reading a rule out of `-O2` code: a range check as one compare, an inlined loop that splits digits, three magic-number divisions with their multiply-backs, and a tail call that moves the decision into another function. When a pattern is unfamiliar, the multiply back confirms the divisor.

## Lab 11B: Hatch the dragon egg

**Answer:** for a name of `len` lowercase letters:

```
w = 0x1F
for each letter c:  w = w*29 + (c*7) % 26      (32-bit)
w = w / 3
code = (w ^ (len * 0x9E37)) % 1000000
```

`emberwing` gives **102930**, `ash` 132619 and `scorchy` 174807. A keygen is in [dragonegg\_keygen.py](dragonegg_keygen.py).

**The chain.** `main` checks the name (3 to 12 characters, all lowercase, through `islower`), parses the code, and calls `incubate(name, code)` with RCX = name and EDX = code. Three functions follow, each reached by `jmp`:

```
incubate:
  movzx eax, byte ptr [rcx]          ; first letter
  mov   r10, rcx                     ; name kept in R10
  mov   r9d, edx                     ; code kept in R9D
  test  al, al
  je    .Lempty                      ; (never reached: main checks the length)
  xor   r8d, r8d                     ; len = 0
  mov   edx, 0x1f                    ; w = 0x1F
.Lloop:
  imul  ecx, edx, 0x1d               ; w * 29
  lea   edx, [rax*8]; sub edx, eax   ; c*8 - c = c * 7
  mov   eax, edx
  imul  rax, rax, 0x4ec4ec4f
  shr   rax, 0x23                    ; / 26   (2^35 / 0x4EC4EC4F = 26)
  imul  eax, eax, 0x1a               ; q * 26
  sub   edx, eax                     ; (c*7) % 26: the inlined helper
  lea   eax, [r8+0x1]; mov r8, rax   ; len++
  movzx eax, byte ptr [r10+rax]      ; next letter
  add   edx, ecx                     ; w = w*29 + that
  test  al, al
  jne   .Lloop                       ; rotated loop: test at the bottom
  mov   eax, 0xaaaaaaab
  mov   ecx, r9d                     ; argument 1 = code
  imul  rdx, rax
  shr   rdx, 0x21                    ; argument 2 = w / 3  (2^33 / 0xAAAAAAAB = 3)
  jmp   turn_egg                     ; tail call; R8D = len is argument 3

turn_egg:
  mov   eax, edx
  imul  edx, r8d, 0x9e37             ; len * 0x9E37
  xor   edx, eax
  mov   eax, edx
  imul  rax, rax, 0x431bde83
  shr   rax, 0x32                    ; / 1000000  (2^50 / 0x431BDE83 = 1000000)
  imul  eax, eax, 0xf4240
  sub   edx, eax                     ; % 1000000
  jmp   hatch                        ; tail call

hatch:
  xor   eax, eax
  cmp   ecx, edx                     ; your code against the computed one
  sete  al
  ret
```

The source's `rune(c)` helper is gone: its `(c * 7) % 26` sits inside the loop. In x64dbg, a breakpoint on `hatch`'s `cmp` shows your code in ECX and the right one in EDX, and the Call Stack tab shows only `main` above it, because both tail calls left no return address.

**Common mistakes.** Forgetting the 32-bit wrap in the loop (mask with `& 0xFFFFFFFF`). Using the length in bytes including the newline. Reading `shr rdx, 0x21` as 21 rather than 33.

**What this teaches.** A keygen written from optimized code alone: an inlined helper found by its constants, three divisors recovered from magic numbers, and arguments tracked in registers across two tail calls.
