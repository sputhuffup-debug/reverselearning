# Chapter 8 labs: walkthroughs

SPOILERS for the [Labs](../../../docs/chapters/08-first-steps-in-x64dbg.md#labs) in Chapter 8. Try each lab first.

Addresses and stack offsets below come from MinGW GCC 13 at `-O0`. They are representative, not guaranteed: your build may use other offsets and registers, but the shapes stay the same.

## Lab 8A: A service PIN for the deposit machine

**Answer:** the PIN is **110674**. EAX holds `0x1B052` right after the call that computes it.

**The path.**

1. Open `recycle.exe` in x64dbg, press F9 to reach the entry point, then search for String references. Double-click "Wrong PIN. The service hatch stays closed." to land in `main`.
2. Scroll up. `main` reads a line with `fgets`, removes the newline with `strcspn`, and calls `strtoul` with R8D = `0xa` (base 10). It stores the result in a local, such as `[rbp-0x4]`.
3. Two checks follow: `cmp rdx, rax` / `je` (did `strtoul` read any digit?) and `movzx eax, byte ptr [rax]` / `test al, al` / `jne` (anything left after the number?). Both jump straight to "Wrong PIN." So with letters in your input the program never makes the next call. That is the trap in Hint 2.
4. Next comes a `call` to a function with no arguments, then `cmp dword ptr [rbp-0x4], eax` and `je` to the success message. Break on the `cmp` (the instruction after the `call`).
5. Run, type any digits such as `1234`, and read RAX when it stops: `000000000001B052`. The low 8 hex digits are the value. `0x1B052` is 110674.
6. Run `recycle.exe` outside the debugger with `110674`: "Service menu open. Coin box: 412 tokens." and exit code 0.

**Why the debugger wins here.** The PIN function loops over a table of eight `unsigned short` values in `.rdata` (330, 500, 750 ...), computing `pin = (pin * 13 + size) % 1000003` from a start of 7, then returns `pin % 1000000`. At `-O0` GCC already turns both `%` into a multiply by a magic number and a shift, which Chapter 11 teaches. Working that out by hand is slow and easy to get wrong; one breakpoint gives the answer.

**Common mistakes.** Typing the hex value `1B052` (the program reads decimal, so it fails). Breaking on the `call` itself, where RAX still holds an old value.

**What this teaches.** Serial fishing on a value that doesn't depend on your input at all, and reading the branches before a call to make sure your input reaches it.

## Lab 8B: Two codes for the bike dock

**Answer:** for `velo-fan` the unlock code is **729803** (`0xB22CB` in EAX) and the ride token is **2e080374** (typed in hex). For `rider` they are 633387 and `ff660501`.

**The path.**

1. Triage: run it. Names shorter than 4 or longer than 16 characters are refused. A wrong unlock code prints "Code rejected." before the token prompt appears.
2. In Ghidra (or with String references in x64dbg), find `main` from "Code rejected." There are two program functions called with the name: the first gets RCX = the name buffer and returns the unlock code; the second gets the unlock code in ECX and the name's length in RDX and returns the token. Suggested names: `unlock_code(name)` and `ride_token(code, len)`.
3. Note how the two inputs are read. The unlock code goes through `strtoul` with base 10. The token goes through `scanf` with the format `"%x"`, as in `ex2` (Chapter 7), so it is typed in hex.
4. In x64dbg, set two breakpoints: on the instruction after `call unlock_code` (it stores EAX into a local, then the `strtoul` checks and `cmp eax, [rbp-0x10]` follow), and on the instruction after `call ride_token` (a `cmp edx, eax`).
5. Run, type `velo-fan` and any number. At the first breakpoint EAX is `000B22CB` = 729803.
6. To reach the second breakpoint, either restart and type 729803, or step to the `je` after the compare and flip ZF. Flipping works here because `main` passes the *computed* code to `ride_token`, not the one you typed.
7. Type any hex token. At the second breakpoint EAX is `2E080374`. Type that as it is, without `0x`.
8. Repeat for your own name, then check both runs outside the debugger: "Ride started. Have a good trip!", exit code 0.

**What each function does** (from Ghidra, for the "say what each takes as input" part): `unlock_code` starts at `0x2F` and for each character does `h = (h * 37) ^ c`, then returns `h % 1000000`. `ride_token` XORs the code with `0x5EED`, rotates it left by 3 bits once per character of the name, and XORs the result with `len * 0x01010101`.

**Common mistakes.** Typing the token in decimal. Restarting the program between the two breakpoints and expecting the first code to stay valid for a different name. Reading RAX on the `call` instead of after it.

**What this teaches.** When one value is only computed after another check passes, use one breakpoint per value, and get past the first check either with its answer or by flipping a flag.
