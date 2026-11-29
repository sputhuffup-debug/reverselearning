# Chapter 5 extra credit: hints and expected results

SPOILERS for the challenges in [Beyond this chapter](../../../docs/chapters/05-reading-assembly.md#beyond-this-chapter). Try each challenge first.

## 1. The compiler's own assembly (★)

**Hints**

- `-S` stops after compiling, and `-masm=intel` picks Intel syntax. The output goes to `ops.s` next to `ops.c`.
- Lines that start with a dot are directives for the assembler, not instructions.

**Expected results**

From MinGW GCC 13, `set_slot` in `ops.s` starts like this:

```
set_slot:
	push	rbp
	.seh_pushreg	rbp
	mov	rbp, rsp
	.seh_setframe	rbp, 0
	.seh_endprologue
	mov	QWORD PTR 16[rbp], rcx
	mov	DWORD PTR 24[rbp], edx
	mov	eax, DWORD PTR 24[rbp]
	cdqe
	lea	rdx, 0[0+rax*4]
```

`ops.s` shows the function's name as a label, the `.seh_` directives that build the `.pdata` and `.xdata` tables, and numbers in decimal (`16[rbp]` is `[rbp+0x10]`). `objdump` shows each instruction's address and machine-code bytes, and the hex form of every displacement. Jump targets in `ops.s` are labels such as `.L2`; in `objdump` they are addresses.

## 2. Build the worked example (★★)

**Hints**

- Start from `sample.c` in `lab/ch02`, copied to `~/scratch`: keep the `fgets` and `strcspn` lines, and replace the rest with one `strcmp` and two `puts` calls.
- Find `main` in the disassembly from the address of `"open-sesame"`, as in Exercise 5.3.

**Expected results**

```c
#include <stdio.h>
#include <string.h>

int main(void) {
    char input[64];

    printf("Door code: ");
    if (!fgets(input, sizeof input, stdin)) return 2;
    input[strcspn(input, "\r\n")] = 0;
    if (strcmp(input, "open-sesame") == 0) {
        puts("Welcome.");
        return 0;
    }
    puts("Denied.");
    return 1;
}
```

The end of `main` matches the worked example line for line: `mov BYTE PTR [rbp+rax*1-0x..],0x0`, two `lea`s, `mov rcx,rax`, the call, `test eax,eax`, `jne`, and two `puts` blocks with `mov eax,0x0` and `mov eax,0x1`. The buffer offset and the `sub rsp` amount may differ, and so do the addresses.

## 3. Assembly to C without the source (★★★)

**Hints**

- Start from the end: `mov eax,N` before the epilogue gives the return values.
- Arguments are stored at `[rbp+0x10]`, `[rbp+0x18]` and so on, in the order RCX, RDX, R8, R9. Their sizes give their types.
- A `cdqe` followed by a scale of 4 or 8 is an array index; the scale is the element size.
- Match the jump kind to signed or unsigned types, as in Exercise 4.3.

**Expected results**

The two `objdump` listings match instruction for instruction, apart from the function name. Small differences, such as `jge` against `jl` with the blocks swapped, mean the `if` is written the other way round.
