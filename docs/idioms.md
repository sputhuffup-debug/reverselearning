# Compiler idioms

Compilers turn the same C into the same few instruction patterns again and again. This page collects the patterns the course teaches, what each one usually means, and what to watch out for. Use it when a line of assembly looks familiar but you can't place it. The Chapter column links to the chapter that teaches the pattern.

The list grows with the course: when a chapter teaches a new recurring pattern, it gets a row here.

## How to use this page

A pattern is a clue, not a proof. What an instruction means depends on three things:

- **Operand sizes.** `test al, al` checks a byte, such as a `char` or a `bool`; `test rax, rax` checks 8 bytes, such as a pointer. The size keyword (`byte ptr`, `dword ptr`, `qword ptr`) gives the size of a value in memory.
- **Addressing.** `lea rax, [rbp-0x40]` and `mov rax, qword ptr [rbp-0x40]` differ only in the mnemonic, but the first computes an address and the second reads 8 bytes from memory.
- **The surrounding instructions.** A `cmp` means nothing without the jump that reads its flags, and a `call` means little until you know what went into RCX and RDX before it.

The examples are representative, not guaranteed. Output varies with the compiler, its version, the optimization level and the target. Most rows describe MinGW GCC's output for 64-bit Windows, as the course builds it. Confirm a guess with the decompiler, or with one input in the debugger.

## Values and registers

| Pattern | What it usually means | Watch out | Chapter |
| --- | --- | --- | --- |
| `xor eax, eax` | EAX = 0, and so all of RAX = 0. Before `ret` it is `return 0` or `return false` | It also sets the flags (ZF = 1, CF = OF = 0). `xor` of two different operands, such as `xor al, 0x5a`, is a real XOR, often decoding data | [3](chapters/03-numbers-bytes-and-text.md#xor), [5](chapters/05-reading-assembly.md#patterns-youll-see-a-lot) |
| `mov eax, 0x0` | The same zero, as `-O0` code writes it | Unlike `xor`, it leaves the flags alone, so a jump after it still reads an earlier compare | [5](chapters/05-reading-assembly.md#patterns-youll-see-a-lot) |
| `mov eax, N` right before `ret`, or before a `jmp` to the epilogue | `return N`. `mov eax, 1` is often `return 1` or `return true` | Check how the caller tests EAX to learn whether N is a count, a flag or an error code | [5](chapters/05-reading-assembly.md#patterns-youll-see-a-lot) |
| Writing a 32-bit register, such as `mov ecx, 5` | Sets the whole 64-bit register: the top half becomes zero | Writing an 8-bit or 16-bit piece (`mov al, 5`) leaves the other bits unchanged | [4](chapters/04-registers-flags-and-jumps.md#writing-a-piece-what-happens-to-the-rest) |
| `movzx eax, byte ptr [...]` | Load an unsigned `char`, `bool` or `unsigned short` and fill the rest with zeros | `-O0` code sometimes loads a signed `short` with `movzx`, then `cwde`. A signed jump later is better evidence of the type | [5](chapters/05-reading-assembly.md#the-core-instructions), [19](chapters/19-structs-arrays-and-pointers.md#structs) |
| `movsx eax, byte ptr [...]` | Load a signed `char` or `short`, copying its sign bit | GCC treats plain `char` as signed, so `movsx` is the usual load of a `char` | [3](chapters/03-numbers-bytes-and-text.md#signed-and-unsigned-numbers), [5](chapters/05-reading-assembly.md#the-core-instructions) |
| `cdqe` or `movsxd rax, eax` before an address | A signed `int` index, widened to 64 bits so it can be added to a pointer | An unsigned index is widened with a plain `mov eax, ...` instead, which zeroes the top half | [5](chapters/05-reading-assembly.md#exercise-53-memory-operands-in-your-own-code-20-min), [19](chapters/19-structs-arrays-and-pointers.md#arrays) |
| `pxor xmm0, xmm0` | XMM0 = 0, often the `double` 0.0 | The floating-point cousin of `xor eax, eax` | [13](chapters/13-floating-point.md) |

## Compares and branches

| Pattern | What it usually means | Watch out | Chapter |
| --- | --- | --- | --- |
| `test eax, eax` then `je` / `jne` | "Is EAX zero?" `je` jumps when it is zero, `jne` when it isn't. Right after a `call`, it tests the result | `test rax, rax` is the same check on a pointer: a NULL check. `test al, al` checks a byte. `test eax, 0x4`, with two different operands, tests one bit | [4](chapters/04-registers-flags-and-jumps.md#cmp-test-and-conditional-jumps), [21](chapters/21-bit-flags-enums-and-equates.md) |
| `cmp a, b` then `jl` / `jle` / `jg` / `jge` | A signed compare: the values are `int`, `short`, `char` or `long long` | At `-O0` the jump usually tests the opposite of the C `if`, because it skips the "then" block. `x >= 100` may appear as `cmp x, 0x63` (`x > 99`) | [4](chapters/04-registers-flags-and-jumps.md#cmp-test-and-conditional-jumps), [15](chapters/15-branches-loops-and-switches.md#if) |
| `cmp a, b` then `jb` / `jbe` / `ja` / `jae` | An unsigned compare: `unsigned`, `size_t` or a pointer | After `comisd` or `ucomisd`, `ja` and `jb` mean greater and less for `double` values, not unsigned. Before a jump table, `ja` sends negative values to `default` too | [4](chapters/04-registers-flags-and-jumps.md#cmp-test-and-conditional-jumps), [13](chapters/13-floating-point.md#floating-point-compares-and-jumps), [15](chapters/15-branches-loops-and-switches.md#switch-a-jump-table) |
| `call strcmp`, `test eax, eax`, `jne` | Compare two strings. `strcmp` returns 0 when they are equal, so `jne` jumps when they differ and the fall-through is the "equal" path | In a stripped program the call goes to an address, not a name; recognize `strcmp` by its two string arguments in RCX and RDX. Flipping ZF at the `jne` takes the other path for one run | [4](chapters/04-registers-flags-and-jumps.md#flipping-zf-to-take-the-other-branch), [5](chapters/05-reading-assembly.md#worked-example-a-string-check-at--o0) |
| A conditional jump, then a `jmp` over the next block | An if-else: the `jmp` at the end of the "then" block skips the "else" block | In a graph view this is a diamond: one block splits in two, and the two meet again | [15](chapters/15-branches-loops-and-switches.md#if-else) |
| Several conditional jumps to the same target | `&&` or `||` in the condition, evaluated part by part | For `||`, the first tests jump into the body and only the last is inverted | [15](chapters/15-branches-loops-and-switches.md#short-circuit-conditions) |
| `cmovle eax, ecx`, `sete al` | An if-else that chooses a value without jumping, typical of `-O2` | `setcc` writes only one byte, so a `movzx` often follows | [11](chapters/11-optimized-code.md#worked-example-an-inlined-helper) |
| `ucomisd` then `jp` | A floating-point `==` or `!=`. `jp` catches NaN, which compares as "unordered" | Don't expect `jl` or `jg` after a floating-point compare | [13](chapters/13-floating-point.md#floating-point-compares-and-jumps) |

## Addresses and memory

| Pattern | What it usually means | Watch out | Chapter |
| --- | --- | --- | --- |
| `lea rcx, [rip+disp]` | The address of a global or a string literal, often an argument to the next `call` | `lea` computes an address and never reads memory. Ghidra and `objdump` show the absolute address it loads. `mov rax, qword ptr [rip+disp]` does read memory: a global's value, or an IAT slot | [5](chapters/05-reading-assembly.md#rip-relative-addressing), [17](chapters/17-global-data-and-strings.md) |
| `lea rax, [rbp-0x40]` | `&buf`: the address of a local variable or buffer, often passed to a function | The `mov` form, `mov rax, qword ptr [rbp-0x40]`, would read the 8 bytes stored there instead | [5](chapters/05-reading-assembly.md#the-core-instructions) |
| `lea rdx, [rax*4]` | An index times 4, the size of an `int`: `-O0` code computing `i * 4` before it adds the array's address | Still arithmetic only: no memory is read and no flags change | [5](chapters/05-reading-assembly.md#exercise-53-memory-operands-in-your-own-code-20-min), [19](chapters/19-structs-arrays-and-pointers.md#arrays) |
| `lea eax, [rcx+rcx*2]`, `lea eax, [rcx+rdx]` | Plain arithmetic: ECX × 3, or ECX + EDX, without touching the flags | Scales of 2, 4 and 8 give multiplies by 3, 5 and 9 in one step | [5](chapters/05-reading-assembly.md#the-core-instructions), [11](chapters/11-optimized-code.md#worked-example-multiply-and-divide-by-a-constant) |
| `[base + index*scale]` | An array element. The scale (1, 2, 4 or 8) is the element size | An element size that isn't 1, 2, 4 or 8 shows up as `imul` or `lea` and `shl` on the index first | [5](chapters/05-reading-assembly.md#memory-operands), [19](chapters/19-structs-arrays-and-pointers.md#arrays) |
| `[reg + const]`, with reads of different sizes on one pointer | Fields of a struct: the constant is the field's offset, and the read size is its size | One read alone could also be `a[2]` of an array. Collect every offset used with the same pointer before you decide | [19](chapters/19-structs-arrays-and-pointers.md#structs) |
| `lea rax, [rdx+rdx*4]`, then `[rcx+rax*8+0x14]` | An array of structs: work out the total multiplier (here 5 × 8 = 40) for the stride, and the constant (`0x14`) for the field | Other compilers write `imul rax, rax, 0x28` for the same stride | [19](chapters/19-structs-arrays-and-pointers.md#arrays-of-structs) |
| Two loads in a row, the first result used as the address of the second | A pointer to a pointer (`**pp`), or following a link such as `n->next` | In a loop that writes the result back to the same variable, it is walking a linked list | [19](chapters/19-structs-arrays-and-pointers.md#pointers-to-pointers), [19](chapters/19-structs-arrays-and-pointers.md#linked-lists) |
| `call GetModuleHandleA` with RCX = 0, then a load of `[rax+0x3c]` added to RAX | The program reading its own PE header: the base, then e_lfanew, then fields at offsets from the `PE` signature (+4 Machine, +0x18 Magic, +0x28 entry point) | Name each offset with the PE header table; the same code on another module's base reads that module's headers | [25](chapters/25-the-pe-format-and-the-loader.md) |
| `FindResourceA`, `LoadResource`, `LockResource`, `SizeofResource` in a row | Load a resource: the ID and type in the first call (small numbers, such as 101 and 10 for RCDATA) say which | The bytes may be encoded; follow what the code does with the pointer `LockResource` returns | [25](chapters/25-the-pe-format-and-the-loader.md) |
| `LoadStringA(module, id, buffer, size)` | Copy string `id` from the string table | String `id` is in STRING resource `id / 16 + 1`; the code may still strip or decode it | [25](chapters/25-the-pe-format-and-the-loader.md) |


## Calls and the stack

| Pattern | What it usually means | Watch out | Chapter |
| --- | --- | --- | --- |
| Values moved into ECX/RCX, EDX/RDX, R8 and R9 right before a `call` | The first four arguments, in that order | GCC often fills them last to first. Arguments five and up are written to `[rsp+0x20]`, `[rsp+0x28]` and so on | [5](chapters/05-reading-assembly.md#how-the-cpu-runs-a-function-call), [10](chapters/10-the-stack-and-calling-convention.md#the-windows-x64-calling-convention) |
| `call f` ... `ret` | `call` pushes the return address and jumps; `ret` pops it into RIP. The result comes back in EAX or RAX | Only `call` pushes a return address. A `jmp` to another function at the end of a function is a tail call, which leaves no trace in the call stack | [5](chapters/05-reading-assembly.md#how-the-cpu-runs-a-function-call), [10](chapters/10-the-stack-and-calling-convention.md#call-and-ret), [11](chapters/11-optimized-code.md#inlining-and-tail-calls) |
| `call rax`, or `call qword ptr [rip+disp]` | An indirect call: through a function pointer, or through an IAT slot to a DLL function | A stub that is a single `jmp qword ptr [...]` is the same IAT call one step removed | [6](chapters/06-a-program-in-memory.md#imports-and-the-iat), [10](chapters/10-the-stack-and-calling-convention.md) |
| `push rbp`, `mov rbp, rsp`, `sub rsp, N` | The `-O0` prologue: a frame with locals at `[rbp-...]` and arguments saved at `[rbp+0x10]` and up | At `-O2` there is often no RBP frame, and the same slots are addressed from RSP | [5](chapters/05-reading-assembly.md#patterns-youll-see-a-lot), [10](chapters/10-the-stack-and-calling-convention.md#stack-frames) |
| `sub rsp, N` ... `add rsp, N` | Reserve and release stack space for locals and the 32-byte shadow space | N keeps RSP a multiple of 16 at each `call`, so odd-looking sizes such as `0x28` are normal | [10](chapters/10-the-stack-and-calling-convention.md#stack-alignment) |
| `push rbx`, `push rsi` (and the other nonvolatile registers) at the start, `pop` at the end | The function saves registers it must preserve. At `-O2`, a value kept in one of them outlives a call | The pops come in the reverse order of the pushes | [10](chapters/10-the-stack-and-calling-convention.md#volatile-and-non-volatile-registers), [11](chapters/11-optimized-code.md#worked-example-a-value-kept-in-a-register) |
| `leave` then `ret` | The epilogue: `leave` is `mov rsp, rbp` and `pop rbp` in one instruction | MinGW GCC more often writes `add rsp, N` and `pop rbp`; both do the same job | [5](chapters/05-reading-assembly.md#patterns-youll-see-a-lot), [10](chapters/10-the-stack-and-calling-convention.md#stack-frames) |
| `and rsp, -16` after `mov rbp, rsp` | The function aligns its stack to 16 bytes itself, usually for arrays on the stack | Its locals are still addressed from RSP, even though it set up RBP | [10](chapters/10-the-stack-and-calling-convention.md#stack-alignment) |
| `call __main` near the start of a function | MinGW's `main` at `-O0`: `__main` runs startup code | A strong hint you have found `main` in a stripped program | [5](chapters/05-reading-assembly.md#patterns-youll-see-a-lot), [12](chapters/12-library-code-and-stripped-builds.md) |
| `nop` or `int3` bytes after a `ret` | Padding between functions; it never runs | Long forms such as `nop dword ptr [rax]` are still padding | [5](chapters/05-reading-assembly.md#the-core-instructions) |
| `mov rax, [rcx]`, then `call qword ptr [rax+0x10]` (or `add rax, 0x10`, `mov rdx, [rax]`, `call rdx`) | A C++ virtual call: load the object's vtable pointer, then the function in slot offset / 8, and call it with the object in RCX | Which function runs depends on the object; find the constructor that stored its vtable pointer, or read it in x64dbg | [24](chapters/24-cpp-reversing.md) |
| `lea rdx, [<.rdata address>]`, `mov [rcx], rdx` at the start of a function, after a call on the same RCX | A C++ constructor storing its class's vtable pointer (the vtable + 0x10) after building the base class | The base class's constructor stores its own pointer first; the last store is the object's class | [24](chapters/24-cpp-reversing.md) |
| `mov ecx, <size>`, `call <f>`, then a call with RAX moved to RCX | `new Class(...)`: `operator new` with the object's size, then the constructor on the new memory | In a stripped program both are unnamed; the size is the class's size | [24](chapters/24-cpp-reversing.md) |
| A call with one small size, the result filled in, then a call with it in RCX and a typeinfo pointer in RDX | A C++ `throw`: `__cxa_allocate_exception`, then `__cxa_throw`, which never returns | The handler (`catch`) looks unreachable in Ghidra; find it from its message and `__cxa_begin_catch` | [24](chapters/24-cpp-reversing.md) |
| `call LoadLibraryA`, then `call GetProcAddress` with RAX in RCX, and the result stored | Run-time linking: the program loads a DLL and finds a function itself, then calls it through the stored pointer | RDX is the name, or a small number for an ordinal; a name built at runtime shows only in a debugger | [26](chapters/26-dlls-and-the-windows-api.md) |
| `[base+0x3c]`, then `[nt+0x88]`, then loads at +0x1c, +0x20 and +0x24 of what that points to | Walking a DLL's export table: the address, name and ordinal tables | Followed by a loop over names with a hash and a compare with a constant: API hashing | [26](chapters/26-dlls-and-the-windows-api.md) |
| A loop over a string with `ror r32, 0xd` and an `add` | The ROR 13 name hash | Hash every export name of the DLL with it to find the one a constant stands for | [26](chapters/26-dlls-and-the-windows-api.md) |
| `ret 0xc` (any `ret N`) at the end of a 32-bit function | The callee removes N bytes of stack arguments: stdcall, fastcall or thiscall; N / 4 is often the argument count | A plain `ret` with reads from `[ebp+8]` up means cdecl, where the caller cleans up | [27](chapters/27-32-bit-code.md) |
| `mov dword ptr [esp+N], value` before a 32-bit `call` | GCC writing a stack argument into its reserved area: `[esp]` is the first, `[esp+4]` the second | Other compilers `push` them right to left: the last `push` is the first argument. `sub esp, N` after a stdcall call restores GCC's area | [27](chapters/27-32-bit-code.md) |
| `add eax, ...` then `adc edx, ...` (or `sub`/`sbb`) in 32-bit code | 64-bit arithmetic on a value held in EDX:EAX | A call with four stack arguments returning EDX:EAX is a runtime helper such as `__udivdi3` or `__umoddi3` | [27](chapters/27-32-bit-code.md) |


## Arithmetic

| Pattern | What it usually means | Watch out | Chapter |
| --- | --- | --- | --- |
| `shl eax, n` | EAX × 2ⁿ | `sal` is another name for the same instruction | [5](chapters/05-reading-assembly.md#the-core-instructions), [11](chapters/11-optimized-code.md#worked-example-multiply-and-divide-by-a-constant) |
| `imul eax, ecx, N` | EAX = ECX × N, a multiply by a constant | Small constants often become `lea`, `shl` and `add` instead | [5](chapters/05-reading-assembly.md#the-core-instructions), [11](chapters/11-optimized-code.md#worked-example-multiply-and-divide-by-a-constant) |
| `shr eax, n` / `sar eax, n` | Unsigned / signed divide by 2ⁿ | `sar` rounds down, so signed C division adds a correction for negative values first | [5](chapters/05-reading-assembly.md#the-core-instructions) |
| A large odd constant, `imul`, then a shift (`shr` or `sar`) | Division by a constant, the "magic number" trick: `0xCCCCCCCD` is `/ 10` and `0x88888889` is `/ 60`. Divisor ≈ 2^(total shift) / magic | A signed version adds `sar ..., 0x1f` and a `sub` to round toward zero. The same divide followed by `imul` with a round number and a `sub` is `%` | [11](chapters/11-optimized-code.md#worked-example-multiply-and-divide-by-a-constant), [15](chapters/15-branches-loops-and-switches.md#loops-in-the-listing-and-in-x64dbg) |
| `cdq` then `idiv ecx` | Signed division of EAX by ECX: quotient in EAX, remainder in EDX | Before an unsigned `div`, the code zeroes EDX instead | [5](chapters/05-reading-assembly.md#the-core-instructions) |
| `and eax, 0xff` and other masks | Keep only some bits: the low byte here, or a set of flags | `or` sets bits and `and` with an inverted mask clears them; [Chapter 21](chapters/21-bit-flags-enums-and-equates.md) covers masks | [5](chapters/05-reading-assembly.md#the-core-instructions), [21](chapters/21-bit-flags-enums-and-equates.md) |

## Loops and switches

| Pattern | What it usually means | Watch out | Chapter |
| --- | --- | --- | --- |
| A conditional jump to a lower address | The back edge of a loop: it jumps up to repeat the body | The test at the bottom is not inverted: it jumps when the loop should go on | [15](chapters/15-branches-loops-and-switches.md#loops-in-the-listing-and-in-x64dbg) |
| A counter set, then a `jmp` forward to a test at the bottom | A `for` or `while` loop at `-O0` | With no `jmp` before the body, it is a `do`-`while`: the body runs at least once. At `-O2`, GCC often adds a test before the loop and makes it a `do`-`while` | [5](chapters/05-reading-assembly.md#round-3-a-loop), [15](chapters/15-branches-loops-and-switches.md#loops-for-and-while), [11](chapters/11-optimized-code.md#worked-example-a-loop-rotated-then-unrolled) |
| A conditional jump out of the middle of a loop | `break`, `return`, or an `&&` in the loop condition | `continue` jumps to the increment in a `for` loop, or to the test in a `while` | [15](chapters/15-branches-loops-and-switches.md#break-and-continue) |
| `cmp eax, N`, `ja default`, a load from a table, then `jmp rax` | A `switch` compiled to a jump table with N + 1 entries | MinGW's entries are 4-byte signed offsets from the table's start. A `sub eax, lowest` first means the cases don't start at 0 | [15](chapters/15-branches-loops-and-switches.md#switch-a-jump-table) |
| A chain of `cmp` and `je` on one value | A `switch` with few or scattered cases | GCC may split the chain into a small tree with a `jg` or `ja` | [15](chapters/15-branches-loops-and-switches.md#switch-a-chain-of-compares) |
