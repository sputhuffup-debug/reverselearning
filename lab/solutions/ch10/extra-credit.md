# Chapter 10 extra credit: hints and expected results

SPOILERS for the "Beyond this chapter" challenges in [Chapter 10: The stack and the calling convention](../../../docs/chapters/10-the-stack-and-calling-convention.md). Try each challenge first.

The expected results below come from MinGW-w64 GCC 13 builds. The kit's w64devkit GCC may be newer, so instruction choice, register names and offsets can differ. Where they do, the pattern still holds: check what you see against the reasoning, not against the exact numbers.

## 1. Catch the stack arguments in x64dbg (★)

**Hints.** Line up the addresses first, as in Exercise 8.3. Right-click a stack line → Follow in Dump if you prefer to read the values as dwords.

**Expected results.**

| Where you stop | Argument 5 (`0xC0DE`) | Argument 6 (`0x2026`) | Why |
| --- | --- | --- | --- |
| At the `call zone_key` in `check_zone` | `[rsp+0x20]` | `[rsp+0x28]` | The caller writes them above the 32 bytes of shadow space |
| At `zone_key`'s first instruction | `[rsp+0x28]` | `[rsp+0x30]` | `call` pushed the return address, so RSP is 8 lower |
| After `zone_key`'s prologue | `[rbp+0x30]` | `[rbp+0x38]` | `push rbp` moved RSP 8 lower again, and RBP now marks that point |

The values never move; only the register you measure from does. `check_zone` writes them with `mov dword ptr`, so only the low 4 bytes of each 8-byte slot are set. The top 4 bytes can hold stale data from earlier calls, which is harmless because `zone_key` reads only a dword.

## 2. Seven arguments in your own build (★★)

**Build**, from the Devkit shell in the `lab` folder, after saving the worked example as `mine/mix7.c`:

```bash
gcc -Wall -O0 -S -masm=intel mine/mix7.c -o mine/mix7o0.s
gcc -Wall -O2 -S -masm=intel mine/mix7.c -o mine/mix7o2.s
```

**Hints.** GCC's own assembly writes memory operands as `DWORD PTR 48[rsp]`, which means `[rsp+48]` in decimal. Lines that start with a dot, such as `.seh_pushreg`, are notes for the assembler, not instructions.

**Expected results.**

- At `-O0`, `call_mix` matches the worked example: arguments 7, 6 and 5 at `48[rsp]`, `40[rsp]` and `32[rsp]`, then R9D, R8D, EDX and ECX. GCC 13 ends it with `add rsp, 64` and `pop rbp` instead of `leave`; both do the same job.
- `mix7` at `-O0` reads `e`, `f` and `g` at `48[rbp]`, `56[rbp]` and `64[rbp]`, which are `[rbp+0x30]`, `[rbp+0x38]` and `[rbp+0x40]`. It has no `sub rsp`, because it makes no calls.
- At `-O2`, `call_mix` is only `mov eax, 141` and `ret`. GCC can see `mix7`'s body, so it inlines it and adds up the constants at compile time. 1 + 4 + 9 + 16 + 25 + 36 + 49 + 1 = 141.

To keep the call, mark `mix7` with `__attribute__((noipa))`, as `ex4_chain.c` does with its `KEEP` macro, or put it in a file of its own. Then `call_mix` at `-O2` matches the worked example: `sub rsp, 0x48` (72), the seven argument writes in a mixed order, and `call mix7`. `mix7` reads `e`, `f` and `g` at `40[rsp]`, `48[rsp]` and `56[rsp]`.
