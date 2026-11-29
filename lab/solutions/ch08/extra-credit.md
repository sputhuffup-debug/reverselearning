# Chapter 8 extra credit: hints and expected results

SPOILERS for the challenges in [Beyond this chapter](../../../docs/chapters/08-first-steps-in-x64dbg.md#beyond-this-chapter). Try each challenge first.

Addresses and stack offsets below come from MinGW GCC at `-O0`. Your build may use different offsets; the shapes stay the same.

## 1. Two ways to break ex1 (★)

**Hints**

- The jump after `test eax, eax` is a `jne` (Ghidra shows `JNZ`) to the "Access denied." code.
- NOP it with "Fill with NOPs" ticked; for the other copy, change `jne` to `je` and keep the size.

**Expected results**

| Input | NOP copy | Reversed copy |
| --- | --- | --- |
| `hunter2-ghidra` | Access granted! | Access denied. |
| `hunter2` | Access granted! | Access granted! |
| `x` | Access granted! | Access granted! |

The NOP copy never jumps, so every input reaches "granted". The reversed copy swaps the two outcomes, so only the right password is now refused.
## 2. Let short names into ex2 (★)

**Hints**

- The check follows the `strlen` call in `main`: `cmp rax, 0x3`, then `ja` (Ghidra shows `JA`) over the "at least 4 characters" message.
- `ja` is an unsigned compare, because `strlen` returns a `size_t`.
- Either change `ja` to `jmp`, or change the constant in the `cmp` to `0x1` so names of 2 or more pass.

**Expected results**

- Before: `cmp rax, 0x3` / `ja <serial prompt>`. After: `cmp rax, 0x3` / `jmp <serial prompt>`. The short jump keeps its size (`77` becomes `EB`).
- The serial for `ab` is `88d276`. For `x` it is `c2abcf`, if you let 1-character names through.
- The unpatched program still prints "Name must be at least 4 characters." for `ab`.
