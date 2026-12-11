# Chapter 19: Structs, arrays and pointers

Until now you have read code that works on single values. This chapter is about code that works on records: structs, arrays of structs, and a linked list built at runtime. You learn how each sits in memory and how its use looks in assembly, then rebuild the records as types in Ghidra.

Real programs keep almost everything in records: file headers, packets, settings, C++ objects. A stripped program shows them only as offsets like `+0x18`. Once you rebuild a record as a type, every function that uses it reads better, and later chapters on C++ objects, the PE format and file formats build on this skill directly.

**Time:** about 3.5 hours (1.5 reading, 2 hands-on), plus about 1.75 hours of labs. **Before this chapter:** [Chapter 18](18-wide-strings-and-command-line-arguments.md). **Programs:** `lab/ch19`, built with `make ch19`.

## Why am I learning this?

In a stripped program, a function that checks an order may show only `*(short *)(param_1 + 4)` in the decompiler. The field names are gone, and so are the types. You can't say what the check does until you know what lives at offset 4.

This chapter teaches you to rebuild a record from the offsets and access sizes the code uses. Once Ghidra knows the type, every function that touches it reads as `it->stock` instead of raw arithmetic. The same skill lets you tell an array from a struct and follow a linked list. Later chapters use it for C++ objects, PE headers and file formats.

**New terms:** [alignment](../glossary.md#alignment), [padding](../glossary.md#padding), [stride](../glossary.md#stride), [LLP64](../glossary.md#llp64), [pointer to pointer](../glossary.md#pointer-to-pointer), [linked list](../glossary.md#linked-list), [tagged union](../glossary.md#tagged-union), [Data Type Manager](../glossary.md#data-type-manager), [Structure Editor](../glossary.md#structure-editor), [Auto Create Structure](../glossary.md#auto-create-structure)

By the end of this chapter you can:

1. Work out a struct's field offsets, sizes and padding from the code that uses it.
2. Tell an array of values, a struct, and an array of structs apart in disassembly.
3. Build structures in Ghidra by hand and with auto-create, then apply them to code and data.
4. Read pointers to pointers: a list head passed by address, and an array of pointers.

Chapters 19 to 21 form one block on data structures. [Chapter 20](20-structs-in-x64dbg-and-type-archives.md) follows the same records in x64dbg and shares a type between two programs. [Chapter 21](21-bit-flags-enums-and-equates.md) names the bit flags and enums inside them and ends the block with a checkpoint. The scripts in [Chapter 23](23-ghidra-scripting.md) read a table of records too.

## Warm-up

Two questions on earlier chapters that this one builds on. Answer them from memory before you look anything up: the effort of recalling is what makes it stick, and a miss shows you what to look back at first. [How to study with this course](../how-to-study.md) explains why.

<details><summary>Quiz: What does `wcslen(L"abc")` return?</summary>

Answer: 3

`wcslen` counts characters, not bytes. The string itself takes 8 bytes: three 2-byte characters and a 2-byte zero. Look back: [Chapter 18](18-wide-strings-and-command-line-arguments.md).

</details>

<details><summary>Quiz: In `[rbx + rcx*4 + 8]`, which part is often an element size?</summary>

- [x] The scale, 4
- [ ] The displacement, 8
- [ ] RBX

The scale multiplies the index, so it is often the size of one element. A fixed displacement on a pointer is often a field offset, which this chapter builds on. Look back: [Chapter 5](05-reading-assembly.md).

</details>

## What you need

- The portable kit, as set up in [Chapter 1](01-setting-up-the-lab.md).
- The course repo. Its `lab/ch19` folder holds this chapter's two practice programs and the two lab programs.
- The skills from [Chapter 7](07-first-steps-in-ghidra.md) and [Chapter 8](08-first-steps-in-x64dbg.md): finding `main` from strings, renaming, retyping, breakpoints, and lining up addresses in both tools.
- Hex, little-endian values and the C type sizes from [Chapter 3](03-numbers-bytes-and-text.md). The heap and the sections such as `.rdata` and `.data` are in [Chapter 6](06-a-program-in-memory.md).

**Lab rules.** The rules from [Chapter 1](01-setting-up-the-lab.md) still apply. Work in a VM with a snapshot, analyze only the practice programs, and keep notes.

In this block your notes should include a sketch of every struct you recover: offset, size, type and name of each field. A table works well: one row per field with offset, size, type, name and where you saw it used. Add a row for each gap too, marked "padding" or "unknown", so the offsets add up to the size.

## Build the practice programs

The programs in Chapters 19 to 21 model a small parts warehouse. This chapter's sources are in the repo's `lab/ch19` folder. As in Chapter 7, don't reread a source once it's compiled.

[**ex1\_inventory.c**](../../lab/ch19/ex1_inventory.c): a parts catalog stored as an array of structs, and an order check

[**ex2\_picklist.c**](../../lab/ch19/ex2_picklist.c): a linked list built at runtime, whose nodes spell out a pick code

The build also makes `garden.exe` and `party.exe` for the [Labs](#labs). Leave them until you get there.

**Compile** with `make`. Open `RE-Portable\Devkit.cmd`; its shell starts in the repo's `lab` folder. Then run:

```bash
make ch19     # builds bin/ch19/ex1.exe, ex2.exe, garden.exe and party.exe
```

The executables go into `bin/ch19`. The build uses `-O0 -s` as in Chapter 7, so the code stays close to the source and the names are gone.

`-O0` matters here. Each field access becomes its own load or store with a plain offset, and each pointer is saved to the stack between uses. That makes the offsets easy to collect; "What -O2 changes" in [Chapter 11](11-optimized-code.md) explains why optimized code is harder.

Run `ex1` and `ex2` once each with a wrong answer. `ex1` asks for a part number and a quantity, `ex2` for a pick code. Then close the `.c` files.

## Type sizes on Windows x64

Every C type has a size, the number of bytes it takes in memory. Windows x64 uses a model called LLP64: only `long long` and pointers are 64 bits. In particular, `long` is 4 bytes on Windows, but 8 bytes on Linux x86-64.

| C type | Size (bytes) | Alignment | Ghidra name |
| --- | --- | --- | --- |
| `char`, `unsigned char` | 1 | 1 | `char`, `byte` |
| `short` | 2 | 2 | `short` |
| `int` | 4 | 4 | `int` |
| `long` | 4 | 4 | `long` (4 bytes on Windows) |
| `long long` | 8 | 8 | `longlong` |
| `float` | 4 | 4 | `float` |
| `double` | 8 | 8 | `double` |
| any pointer, `size_t` | 8 | 8 | `char *`, `item *`, `ulonglong` |

Alignment is explained in [Alignment and padding](#alignment-and-padding) below.

Because Linux x86-64 makes `long` 8 bytes, structs with `long` differ between the two systems. A `long` in a struct copied from Linux code is a classic source of shifted offsets. This chapter's programs avoid `long`; the full table is in "Bits, bytes and the C types behind them" in [Chapter 3](03-numbers-bytes-and-text.md).

## Arrays

An array is a row of elements of the same type, stored one after another with no gaps. The address of the first element is the array's base. Element `i` is at `base + i * size`, where `size` is the size of one element.

```c
int nums[8];        /* 8 * 4 = 32 bytes */
nums[5] = 7;        /* writes 4 bytes at base + 5 * 4 = base + 0x14 */
```

In assembly, the multiplication often hides inside the address. x86-64 can add a register times 1, 2, 4 or 8, called the scale, to a base register.

```nasm
; return nums[i];   i arrives in ecx (optimized build)
movsx   rcx, ecx                     ; widen the int index to 64 bits, keeping its sign
lea     rax, [nums]                  ; rax = base of the array
mov     eax, dword ptr [rax+rcx*4]   ; read 4 bytes at base + i*4
```

The scale is the element size: `*4` with a `dword` read means an array of 4-byte values. Unoptimized (`-O0`) code, which the course builds, often splits it into two steps: `lea rdx, [rax*4]`, then `mov eax, dword ptr [rdx+rax]`.

Element sizes that are not 1, 2, 4 or 8 need an `imul` or a mix of `lea` and `shl`, shown under [Arrays of structs](#arrays-of-structs).

## Pointers

A pointer is a variable that holds an address. On x64 every pointer is 8 bytes, whatever it points to. Dereferencing a pointer means reading or writing the memory at the address it holds.

```c
int  x = 42;
int *p = &x;        /* p holds the address of x */
*p = 5;             /* dereference: write 5 at that address, so x is now 5 */
```

In assembly, a pointer is just a 64-bit value in a register or in memory. Square brackets do the dereference.

```nasm
mov     rax, qword ptr [rbp-0x10]    ; load the pointer p (8 bytes)
mov     dword ptr [rax], 5           ; *p = 5: write 4 bytes at the address in rax
```

**Pointer arithmetic scales.** Adding 1 to a pointer moves it by the size of the type it points to, not by one byte. So `p + i` and `&p[i]` are the same address.

| Declaration | `p + 1` adds | `p + 3` adds |
| --- | --- | --- |
| `char *p` | 1 | 3 |
| `short *p` | 2 | 6 |
| `int *p` | 4 | 12 (0xc) |
| `long long *p`, `char **p` | 8 | 24 (0x18) |
| `struct item *p` (size 0x28) | 0x28 | 0x78 |

### Pointers to pointers

A `char **` holds the address of a `char *`. You meet two kinds.

A function that must change the caller's pointer receives that pointer's address, so its parameter is `T **`. An array of pointers is also used through a `T **`: each element is an 8-byte address leading to a `T`.

```c
void set_null(int **pp) { *pp = 0; }   /* changes the caller's pointer */
```

```nasm
mov     rax, qword ptr [rbp+0x10]    ; rax = pp
mov     qword ptr [rax], 0           ; *pp = NULL: write 8 bytes of zero
```

Two loads in a row, where the result of the first becomes the address of the second, are the sign of `**`.

## C strings and arrays of strings

A C string is a row of `char` bytes ended by a zero byte, called the terminator. There is no length stored anywhere; code finds the end by looking for the zero. A string literal such as `"red"` takes 4 bytes in `.rdata`: `72 65 64 00`.

An array of strings is usually an array of pointers. Each element is 8 bytes and holds the address of a string stored elsewhere.

```c
const char *names[] = { "red", "green", "blue" };   /* 3 pointers = 24 bytes */
```

```text
names (in .data)                      strings (in .rdata)
+0x00  [ 8-byte address ] ----------> "red\0"
+0x08  [ 8-byte address ] ----------> "green\0"
+0x10  [ 8-byte address ] ----------> "blue\0"
```

The table goes in `.data` here because it is not `const` itself; `const char *const names[]` would put it in `.rdata`. Reading `names[i]` is an array access with scale 8, followed by using the result as an address.

```nasm
mov     rax, qword ptr [rdx+rax*8]   ; rax = names[i], the address of a string
```

Compare `char names[3][6]`. That is one block of 18 bytes holding the characters themselves, with no pointers. In Ghidra, a table of pointers shows as `addr` entries with labels to the right; a 2D `char` array shows as text inline.

## Structs

A struct groups fields of different types in one block of memory. Each field sits at a fixed offset, its distance in bytes from the start of the struct. The compiler turns `p->field` into "read the right number of bytes at `p` plus a constant".

```c
struct item *it = ...;
short s = it->stock;          /* stock is at offset 4 */
```

```nasm
mov     rax, qword ptr [rbp+0x10]    ; rax = it
movzx   eax, word ptr [rax+4]        ; read 2 bytes at it + 4
```

The compiler throws away the names. What survives is the shape: which offsets are touched, how wide each access is, and how each value is used. That is enough to rebuild a working type; recovering a struct means collecting those constants and sizes.

**Field access.** The pattern is `[reg + offset]`. `mov eax, dword ptr [rcx+0x14]` reads 4 bytes at offset `0x14`, and `movzx eax, word ptr [rcx+4]` reads 2 bytes at offset 4. The offset names the field, and the size of the read (`byte`, `word`, `dword`, `qword`) gives the field's size.

Trust the size keyword ("Operand sizes" in [Chapter 5](05-reading-assembly.md)). A `double` or `float` goes through an XMM register with `movsd` or `movss` ([Chapter 13](13-floating-point.md)).

`movzx` and `movsx` widen a small value into a full register: `movzx` fills with zeros (unsigned), `movsx` copies the sign bit (signed). Signedness is a weaker clue than size, though. `-O0` code often loads a signed `short` with `movzx`, then `cwde`; a signed compare such as `jl` is better evidence ("Signed and unsigned numbers" in [Chapter 3](03-numbers-bytes-and-text.md)).

Collecting every offset used with one pointer is how you rebuild a struct.

## Alignment and padding

Alignment is a rule about where a value may start. On Windows x64 each basic type is naturally aligned: its address is a multiple of its own size. A `short` starts on an even address, an `int` on a multiple of 4, a pointer on a multiple of 8.

`char` and `char` arrays can start anywhere. An array field aligns like its element, so `int vals[3]` needs 4.

Inside a struct, the compiler keeps fields in the order you wrote them. When the next field would start at a badly aligned offset, it inserts unused bytes called padding.

It also pads the end, so `sizeof` is a multiple of the struct's largest alignment. That keeps every element of an array of these structs aligned too. Padding is never read, so in code it shows up as gaps between the offsets the code uses.

### Worked example: a struct with mixed sizes

Here is an example struct with fields of 1, 2, 4 and 8 bytes. Work through it one field at a time: take the next free offset, round it up to the field's alignment, then add the field's size.

```c
struct item {
    int   id;
    short stock;
    char  name[10];
    unsigned char flags;
    short reorder;
    int   price;
    struct item *alt;
    short bin;
};
```

| Field | Type | Size | Next free offset | Aligned to | Offset |
| --- | --- | --- | --- | --- | --- |
| `id` | `int` | 4 | 0x00 | 4 | 0x00 |
| `stock` | `short` | 2 | 0x04 | 2 | 0x04 |
| `name` | `char[10]` | 10 | 0x06 | 1 | 0x06 |
| `flags` | `unsigned char` | 1 | 0x10 | 1 | 0x10 |
| `reorder` | `short` | 2 | 0x11 | 2 | 0x12 (1 byte of padding) |
| `price` | `int` | 4 | 0x14 | 4 | 0x14 |
| `alt` | `struct item *` | 8 | 0x18 | 8 | 0x18 |
| `bin` | `short` | 2 | 0x20 | 2 | 0x20 |
| end | | | 0x22 | 8 | 0x28 (6 bytes of padding) |

The largest alignment is 8, from the pointer, so the size rounds up from 0x22 to 0x28 (40 bytes).

```text
offset  +0 +1 +2 +3 +4 +5 +6 +7
0x00    [ id      ] [stk] [ name ...
0x08    ... name ............... ]
0x10    fl pd [rro] [ price   ]
0x18    [ alt (8-byte pointer)  ]
0x20    [bin] pd pd pd pd pd pd
```

`pd` marks padding. Its bytes hold whatever was there before, often zero, and code never reads them.

### Exercise 19.1: Lay out a struct on paper (10 min)

Work out the offset of each field and the total size on Windows x64. Mark every padding byte.

```c
struct sample {
    char  tag;
    int   count;
    short kind;
    char *label;
};
```

Then reorder the fields to make the struct as small as possible, and give its new size.

Draw it as eight-byte rows, like the diagram above; padding is easier to see on a grid.

<details><summary>Quiz: What is the size of `struct { char c; int n; }` on Windows x64, in bytes?</summary>

Answer: 8

`n` must start at a multiple of 4, so 3 bytes of padding follow `c`: c at 0, padding 1 to 3, n at 4, size 8.

</details>

## Arrays of structs

In an array of structs, the distance from one element to the next is the stride, and it equals `sizeof` of the struct, padding included. Field `f` of element `i` is at `base + i * sizeof + offset_of_f`. So `base + i * 0x28 + 0x10` reads the field at offset `0x10` of entry `i`, in an array of `0x28`-byte elements.

```c
int price_at(struct item *a, int i) { return a[i].price; }   /* a + i*0x28 + 0x14 */
```

0x28 is not 1, 2, 4 or 8, so the compiler builds the multiplication from smaller steps. The optimized build computes `i*5` with `lea`, then scales by 8:

```nasm
movsx   rdx, edx                         ; i, widened to 64 bits
lea     rax, [rdx+rdx*4]                 ; rax = i*5
mov     eax, dword ptr [rcx+rax*8+0x14]  ; a + i*40 + 0x14: the price field
```

The `-O0` build does the same with `sal` (another name for `shl`, shift left) and `add`: `i*5`, then shift left by 3. Other compilers write `imul rax, rax, 0x28`.

Whatever the form, work out the total multiplier; that is the stride. The constant added on top is the field offset.

**Arrays versus structs.** A plain array of values has no field offset. Equal-sized reads at `base + i * size` are an array. Reads of different sizes at fixed offsets from one pointer are a struct. Both together are an array of structs.

<details><summary>Quiz: A loop over records adds `0x18` to its pointer on each pass. What is `0x18`?</summary>

- [x] The size of one record (the stride)
- [ ] The offset of a field
- [ ] The number of records

Stepping the pointer by the record size moves to the next element of the array. Field offsets show up as the small displacements in the loads inside the loop.

</details>

## Linked lists

A linked list is a chain of structs, called nodes, where each node holds a pointer to the next one. The last node's pointer is `NULL` (zero). Nodes usually come from `malloc` or `calloc`, so they live on the heap at addresses that change between runs.

```c
struct node { int value; struct node *next; };   /* value at 0, 4 bytes padding, next at 8 */
```

```text
head --> +0 value = 3      +--> +0 value = 9      +--> +0 value = 1
         +8 next ----------+    +8 next ----------+    +8 next = 0 (end)
```

Walking the list shows up as a loop that loads `next` into the same pointer it reads from:

```nasm
mov     rax, qword ptr [rbp+0x10]   ; rax = n
mov     rax, qword ptr [rax+8]      ; rax = n->next
mov     qword ptr [rbp+0x10], rax   ; n = n->next
cmp     qword ptr [rbp+0x10], 0     ; until n is NULL
jne     loop
```

How loops look in general is in [Chapter 15](15-branches-loops-and-switches.md).

<details><summary>Quiz: A loop does `mov rax, qword ptr [rax+8]` until RAX is 0. What is it doing?</summary>

- [x] Walking a linked list, whose `next` pointer is at offset 8
- [ ] Stepping through an array of 8-byte values
- [ ] Reading a string

Each node points to the next; following the pointer until it is NULL visits every node. The offset of the load is the offset of `next` in the node struct.

</details>

## Worked examples (30 min)

These examples are not from this chapter's programs. Each shows the C, MinGW GCC's `-O0` assembly, the reverser's pseudo-code, and the recovered struct. Registers and stack slots vary with the compiler version; offsets and sizes don't.

Read the assembly first and cover the C, as you would in Ghidra. `[rbp+0x10]` is where `-O0` code keeps the first argument.

### Example A: a struct passed by pointer

```c
struct sensor { char id; double reading; short status; };
void reset(struct sensor *s) { s->reading = 0.0; s->status = 3; }
```

```nasm
mov     qword ptr [rbp+0x10], rcx     ; save s in its home slot
mov     rax, qword ptr [rbp+0x10]     ; rax = s
pxor    xmm0, xmm0                    ; xmm0 = 0.0
movsd   qword ptr [rax+8], xmm0       ; 8 bytes at s+8, from an XMM register
mov     rax, qword ptr [rbp+0x10]     ; -O0 reloads s every time
mov     word ptr [rax+0x10], 3        ; 2 bytes at s+0x10
```

```text
reset(p):  *(double *)(p + 0x08) = 0.0;  *(short *)(p + 0x10) = 3
```

`reset` never touches offsets 0 to 7, so it can't tell you what is there. A `double` must start on a multiple of 8, and so must the size. So the struct is at least 0x18 bytes.

```c
struct sensor {        /* size 0x18 (24), at least */
    /* 0x00  8 bytes reset never touches: leave them undefined */
    double reading;    /* 0x08 */
    short  status;     /* 0x10, then 6 bytes of padding or unused fields */
};
```

Another function that reads `byte ptr [rax]` would fill in `id`. Until then, leave the bytes `undefined` rather than guess.

### Example B: a nested struct

```c
struct pt   { int x, y; };
struct rect { struct pt tl, br; short color; };
int height(const struct rect *r) { return r->br.y - r->tl.y; }
```

```nasm
mov     rax, qword ptr [rbp+0x10]     ; rax = r
mov     edx, dword ptr [rax+0xc]      ; 4 bytes at r+0x0c
mov     rax, qword ptr [rbp+0x10]
mov     eax, dword ptr [rax+4]        ; 4 bytes at r+0x04
sub     edx, eax
mov     eax, edx                      ; the int result goes back in EAX
```

```text
height(p):  return *(int *)(p + 0x0c) - *(int *)(p + 0x04)
```

The machine code has no trace of nesting. `r->br.y` is offset 8 (where `br` starts) plus 4 (where `y` sits in `pt`). A flat and a nested model give the same offsets.

```c
struct rect {          /* size 0x14 (20): largest alignment is 4 */
    struct pt tl;      /* 0x00: x 0x00, y 0x04 */
    struct pt br;      /* 0x08: x 0x08, y 0x0c */
    short color;       /* 0x10, then 2 bytes of tail padding */
};
```

Choose nested when the same group of fields appears in several places. In Ghidra, build `pt` first, then type `pt` in a row of `rect`.

### Example C: a tagged record with a union

```c
struct value { int kind; union { int i; double d; const char *s; } u; };
void show(const struct value *v) {
    if (v->kind == 0) printf("%d\n", v->u.i);
    else if (v->kind == 1) printf("%f\n", v->u.d);
    else puts(v->u.s);
}
```

```nasm
mov     rax, qword ptr [rbp+0x10]     ; rax = v
mov     eax, dword ptr [rax]          ; 4 bytes at v+0
test    eax, eax
jne     not_int
mov     rax, qword ptr [rbp+0x10]
mov     eax, dword ptr [rax+8]        ; 4 bytes at v+8, printed with %d
...
not_int:                              ; v+0 is reloaded and compared with 1
...
mov     rax, qword ptr [rbp+0x10]
movsd   xmm0, qword ptr [rax+8]       ; 8 bytes at v+8, into an XMM register
...
text:
mov     rax, qword ptr [rbp+0x10]
mov     rax, qword ptr [rax+8]        ; 8 bytes at v+8, passed to puts
```

```text
show(p):  switch *(int *)(p + 0):  0: int at p+8   1: double at p+8   else: char * at p+8
```

One offset read three ways, chosen by a value at another offset, is a tagged union. The union is as big as its largest member and 8-aligned, because of the `double` and the pointer.

```c
struct value {                       /* size 0x10 (16) */
    int kind;                        /* 0x00  the tag, then 4 bytes of padding */
    union { int i; double d; const char *s; } u;   /* 0x08 */
};
```

In x64dbg, a `value` holding 2.5 dumps as `01 00 00 00 ?? ?? ?? ?? 00 00 00 00 00 00 04 40`. The `??` bytes are padding with leftover values. The rest is `0x4004000000000000`, 2.5 as a `double`, read little-endian ([Chapter 3](03-numbers-bytes-and-text.md)).

In Ghidra, a union is a data type like a structure. Build it with three members, then make it the type of the row at offset 8.

### Example D: a struct returned by value

Windows x64 returns a struct in RAX only if it is 1, 2, 4 or 8 bytes. Anything else comes back through a hidden pointer, passed as the first argument; see the Windows x64 calling convention in [Chapter 10](10-the-stack-and-calling-convention.md). Struct arguments follow the same size rule.

```c
struct box { int w, h, d; };                  /* 12 bytes: too big for RAX */
struct box make_box(int w) { struct box b = { w, w * 2, w * 3 }; return b; }
int use_box(void)          { struct box b = make_box(5); return b.d; }
```

```nasm
; caller: use_box
lea     rax, [rbp-0xc]                ; space for the result, in the caller's frame
mov     edx, 5                        ; w arrives in EDX, not ECX
mov     rcx, rax                      ; hidden argument 1: where to write the box
call    make_box
mov     eax, dword ptr [rbp-4]        ; result + 8

; callee: make_box, after building b at [rbp-0xc]
mov     rax, qword ptr [rbp+0x10]     ; the hidden pointer
mov     rdx, qword ptr [rbp-0xc]
mov     qword ptr [rax], rdx          ; copy w and h, 8 bytes at once
mov     edx, dword ptr [rbp-4]
mov     dword ptr [rax+8], edx        ; copy d
mov     rax, qword ptr [rbp+0x10]     ; return the hidden pointer in RAX
```

```text
make_box(out, w):  out[+0] = w;  out[+4] = w*2;  out[+8] = w*3;  return out
```

Two signs give the hidden pointer away. The function returns the pointer it got in RCX, and the caller passes the address of an unset local, then reads fields from it.

Ghidra may show `make_box` with two parameters, returning its first. If you change the return type to `box`, it treats the first parameter as the hidden return pointer. An 8-byte struct such as `{ int lo, hi; }` comes back in RAX instead, both fields in one `mov rax, qword ptr [...]`.

### Example E: an array of structs versus an array of pointers

```c
struct rec { int key; short qty; };           /* size 8: 2 bytes of tail padding */
int sum_arr (struct rec  *a, int n) { int t = 0; for (int i = 0; i < n; i++) t += a[i].qty;  return t; }
int sum_ptrs(struct rec **a, int n) { int t = 0; for (int i = 0; i < n; i++) t += a[i]->qty; return t; }
```

The loop bodies, side by side:

```nasm
; sum_arr: a[i].qty                       ; sum_ptrs: a[i]->qty
mov     eax, dword ptr [rbp-8]  ; i       mov     eax, dword ptr [rbp-8]  ; i
cdqe                                      cdqe
lea     rdx, [rax*8]            ; i*8     lea     rdx, [rax*8]            ; i*8
mov     rax, qword ptr [rbp+0x10]  ; a    mov     rax, qword ptr [rbp+0x10]  ; a
add     rax, rdx                ; &a[i]   add     rax, rdx                ; &a[i]
                                          mov     rax, qword ptr [rax]    ; a[i]
movzx   eax, word ptr [rax+4]   ; qty     movzx   eax, word ptr [rax+4]   ; ->qty
cwde                                      cwde
```

```text
sum_arr:   t += *(short *)(a + i*8 + 4)
sum_ptrs:  t += *(short *)(*(a + i*8) + 4)
```

This record happens to be 8 bytes, so both loops scale by 8. The only difference is the extra `qword` load: in `sum_ptrs` element `i` is a pointer, so one more read reaches the struct.

When the scale alone can't decide, look at the data. An array of pointers is a column of 8-byte values that all look like addresses, as in [C strings and arrays of strings](#c-strings-and-arrays-of-strings). An array of structs mixes small numbers, text and zeros.

The recovered types are `rec *` for `sum_arr`'s parameter and `rec **` for `sum_ptrs`'s. [Chapter 20](20-structs-in-x64dbg-and-type-archives.md) uses this difference with `ex3`.

## Recovering structs in Ghidra

The decompiler shows an untyped struct pointer as a number plus offsets, such as `*(short *)(param_1 + 4)`. Each cast is a field you haven't named yet. The goal of this part is to make those casts disappear, one structure at a time.

### Tour of the type tools (25 min)

1. **Data Type Manager.** Open it with Window → Data Type Manager; it usually sits at the bottom left of the CodeBrowser. It lists archives: one named after your program, `BuiltInTypes`, and any Windows or C library archives Ghidra opened during analysis.
2. **The program's archive.** Types you create go into the archive named after the program, such as `ex1.exe`. They are saved with the program.
   This means a type you build in `ex1.exe` doesn't exist in another program. [Chapter 20](20-structs-in-x64dbg-and-type-archives.md) fixes that with a type archive, a `.gdt` file.
3. **Structure Editor.** Right-click the program's archive → New → Structure. The editor shows one row per field: offset, length, data type, name and comment. Double-click a Data Type cell and type a type name, such as `int`, `short`, `char[10]` or `item *`.
   You can type a pointer to the structure you are editing, such as `item *` inside `item`. Ghidra accepts it because a pointer is always 8 bytes, whatever it points at.
4. **Size and padding.** Set the structure's size at the bottom of the editor. Bytes you don't assign stay `undefined`; that is how padding shows up. The editor can also pack the structure for you, adding padding the way the compiler does.
   Leave packing off while you build a structure by hand. With packing off, each row stays at the offset you chose. With it on, Ghidra recomputes the offsets from the field order, which is only right once every field is known.
5. **Applying a type.** In the Decompiler, select a variable and press Ctrl+L to retype it, for example as `item *`. The raw offsets turn into field names like `it->stock`.
   In the Listing, put the cursor on data, such as a table, and press `T` to choose a data type, then `[` to turn it into an array. Each element then shows its fields.
6. **Auto-create.** In the Decompiler, right-click a pointer variable → Auto Create Structure. Ghidra builds a structure from every offset the function reads or writes through that pointer. Fields get names like `field_0x8`; you rename and fix them.
   Auto-create only sees the one function you ran it in. It sizes the structure to the highest offset it saw, so the size is usually too small. Fix the size from another clue, such as the `calloc` size or an array stride.

**What you should see.** After retyping a pointer, the decompiler swaps `*(short *)(param_1 + 4)` for a field name, such as `it->stock`. In the Listing, a struct applied to data shows as one line with a `+` to expand it, then one line per field. An array of structs expands twice: once per element, then once per field.

These steps are also in the Data types table of the [Ghidra reference](../ghidra-reference.md).

### When the types look wrong

Recovered types are guesses until the code agrees with them. These are the common mistakes, how each shows up, and how to fix it.

- **A field is the wrong size.** The decompiler shows a cast on the field, such as `(short)it->field_0x4`. Check the size keyword of every access at that offset, and change the row's type to match. The editor won't grow a field over another field's bytes, so set the next row back to `undefined` first.
- **Padding is missing.** If you add fields one after another with no gaps, every field after the first missing pad sits too early. The decompiler then shows offsets like `field_0x13` or a field read at the wrong width. Compare each row's offset with the offset in the instruction, not with the row above it.
- **The structure is the wrong size.** In an array of structs in the Listing, the first element looks right and later ones drift. Names start mid-word, and pointers look like `0x6b6c6f00`. The size must equal the stride from the loop; fix it in the editor and the array lines up again.
- **An array of structs taken for an array of pointers.** An array of pointers has an extra load before the field read. If the decompiler shows `*(longlong *)` inside another dereference, you probably need `item **`, not `item *`. [Example E](#example-e-an-array-of-structs-versus-an-array-of-pointers) compares the two side by side.
- **A type applied in the wrong place.** Retyping the wrong variable doesn't break anything; press Ctrl+L again and set it back. Undo (Ctrl+Z) also reverses most type changes.

### Exercise 19.2: Build ex1's part record by hand (45 min)

1. Import and analyze `ex1.exe`. Find `main` from the "Order refused." string and rename it.
2. Find the function `main` calls with an address, a count and your part number. Rename it `find_item`.
   The arguments arrive in RCX, RDX and R8. A global address and a constant count point to a fixed array in `.data`.
3. Read its loop. Note the multiplier on the index and the size of the value it compares with your number. That multiplier is the size of one record.
   At `-O0` the multiplier is spread across several `sal` and `add` instructions. Write each step down, such as "times 3, then shift left by 4", and multiply them out. [Arrays of structs](#arrays-of-structs) shows the shapes to expect.
4. Back in `main`, list every offset read through the pointer `find_item` returns. Note the size of each read and how the value is used. It may be compared, printed with `%s` or `%c`, masked with `&`, or followed as a pointer.
   The use tells you the type. `%s` means a `char` array or `char *`. A value read with `qword ptr` and then used as an address is a pointer. A field masked with `&` holds bit flags; [Chapter 21](21-bit-flags-enums-and-equates.md) names them.
5. In the Data Type Manager, right-click `ex1.exe` → New → Structure. Name it `item` and set its size to the stride from step 3.
6. Add a row at each offset you found, with the matching type: `int`, `short`, `byte`, a `char` array, or `item *`. Name each field after how it's used. Leave the gaps `undefined` for now; some are padding and some are fields `ex1` never reads.
   A `char` array's length isn't in any instruction. It runs from its own offset up to the next field, so work it out from the offsets around it.
7. Retype `find_item`'s first parameter and `main`'s result variable as `item *` (Ctrl+L). The decompiler should now read like `it->stock`.
8. Double-click the address `main` passes to `find_item` to reach the catalog. Press `T`, choose `item`, then press `[` and make it an array with the count from step 2.
9. Read the catalog in the Listing. Find the one part whose flags pass the check in `main`, and the quantity the check expects.
   Look at the undefined bytes too. Values that change between entries are unread fields; bytes that are always zero are likely padding.
10. Run `ex1.exe` with that part number and quantity.

**Write down:** the struct's size, each field's offset and type, where the padding is, and the answer.

**Check yourself as you go.** Every element's name field should hold readable text. Every pointer field should be either zero or an address near `0x140000000`. If either breaks, recheck the size from step 3.

**Stretch goal:** Open the editor's packing option and compare the offsets Ghidra computes with your own.

Keep `ex1.exe` and its `item` structure. [Chapter 20](20-structs-in-x64dbg-and-type-archives.md) carries `item` over to another program.

### Exercise 19.3: Auto-create ex2's list node (45 min)

The nodes in `ex2` are heap blocks from `calloc` (the heap is in [Chapter 6](06-a-program-in-memory.md)). They don't exist until the program runs, so you recover the node from the code that builds and reads it.

1. Import and analyze `ex2.exe`. Find `main` from "Wrong pick code." and rename it.
2. Find the loop that calls `calloc`. Note the size it asks for. Rename the function called with the new block as its second argument `insert`.
   `calloc(count, size)` takes two arguments, in RCX and RDX. The product is the block size, and for a single node it is the structure's size.
3. Open `insert`. Right-click its second parameter → Auto Create Structure. Find the new structure in the Data Type Manager under `ex2.exe` and rename it `node`.
4. Open `node` in the Structure Editor (double-click it). Set its size to the `calloc` size. Give the fields Ghidra found real names and types; the pointer at offset 8 is `node *next`.
   Auto-create often picks `undefined2` or `undefined8`. Replace each with a real type of the same size.
5. Back in `main`, retype the `calloc` result as `node *`. Add the fields `main` writes that `insert` never touches: a `char`, an `int`, and a `char` array that `main` fills with a short string.
   A short string copied with `memcpy` or a single store doesn't tell you the array's declared length. Note the bytes written and the space up to the end of the node.
6. Retype `insert`'s first parameter as `node **`. Read the loop again and explain in your notes why the loop variable is a `node **` too.
   `main` passes the address of its local `head`, not `head` itself. Ask what the loop variable points at after each step; [Pointers to pointers](#pointers-to-pointers) covers functions that change the caller's pointer.
7. Find the function `main` calls with the list head and your input. Rename it `matches` and work out what it compares at each step.
   Look for the loop shape from [Linked lists](#linked-lists): a load from `[reg+8]` written back into the same variable, until it is zero.

**Write down:** the node layout with offsets, what `insert` keeps the list sorted by, and how `matches` decides.

**Stretch goal:** The list is built from a static table. Build a 4-byte `arrival` structure for it, apply it as an array, and work out the pick code without running the program.

Keep `ex2.exe` and its `node` structure too. In [Chapter 20](20-structs-in-x64dbg-and-type-archives.md) you walk this list in x64dbg.

### Example F: a doubly linked list

Many real lists also link back, so a node can be removed without walking from the head. This example is not from `ex2`; read it once you've finished Exercise 19.3.

```c
struct dnode { int val; struct dnode *prev, *next; };
void unlink_node(struct dnode *n) {
    if (n->prev) n->prev->next = n->next;
    if (n->next) n->next->prev = n->prev;
}
```

```nasm
mov     rax, qword ptr [rbp+0x10]     ; rax = n
mov     rax, qword ptr [rax+8]        ; a = *(n+8), a pointer
test    rax, rax
je      skip
...                                   ; reload a, and n
mov     rdx, qword ptr [rdx+0x10]     ; b = *(n+0x10)
mov     qword ptr [rax+0x10], rdx     ; *(a+0x10) = b
skip:
...                                   ; the same again, with the offsets swapped
mov     rdx, qword ptr [rdx+8]        ; a = *(n+8)
mov     qword ptr [rax+8], rdx        ; *(b+8) = a
```

```text
unlink(p):  a = *(p+8);  b = *(p+0x10);  if a: *(a+0x10) = b;  if b: *(b+8) = a
```

The pointer loaded from `+8` is used with offset `+0x10`, and the one from `+0x10` with `+8`. So both lead to the same kind of struct as `n`, and they point in opposite directions: `prev` and `next`.

```c
struct dnode {          /* size 0x18 (24) */
    int val;            /* 0x00, then 4 bytes of padding */
    struct dnode *prev; /* 0x08 */
    struct dnode *next; /* 0x10 */
};
```

To tell which is which, find the code that walks from the head. The field it follows to reach the second node is `next`.

## In the Note Atlas

The **Structs** part records each layout you recover: name, size, and each field's offset, size, type and name, with how you know. Gaps and overlaps are flagged, so missing fields stand out. **Copy as C** gives a definition to paste into Ghidra's Parse C Source. On the **Tools** page, **Struct layout** shows the offsets, padding and size of a struct you type, under 64-bit Windows rules.

## Labs

Two labs put this chapter to work on new programs. Build them with `make ch19`.

### Lab 19A: The botanical garden's keeper glasshouse (40 min)

**Program:** `bin/ch19/garden.exe`, from [labA\_garden.c](../../lab/ch19/labA_garden.c). Don't read the source until you have finished.

A botanical garden keeps one record per plant bed in a small database program. Most beds are open to visitors, but one rare plant lives in a keeper-only glasshouse. The door opens only for that plant's tag and its keeper code, and the head gardener is on holiday.

**Goal:** recover the plant record, find the plant whose record locks it away, and read its keeper code.

**Hand in:** a field table for the record (offset, size, type, name, where you saw it used), its size, the plant's tag and the keeper code.

Keep your notes in the Note Atlas (`Atlas.cmd`) with guided analysis on.

<details><summary>Hint 1</summary>

Find `main` from "Wrong keeper code." It calls a function with a global address, a count and your tag, as in Exercise 19.2. Rename that function `find_plant`.

</details>

<details><summary>Hint 2</summary>

Multiply out the `shl` and `add` steps on the index in `find_plant`'s loop: that is the stride. Note the offset and the size of the field it compares with your tag.

</details>

<details><summary>Hint 3</summary>

Back in `main`, list every offset read through the pointer `find_plant` returns. Note how each is used: printed with `%c`, `%s` or `%d`, compared with a constant, or compared with your code. One of them decides whether a keeper code is asked for at all.

</details>

<details><summary>Hint 4</summary>

Build the structure with the stride as its size. A `char` array runs from its own offset up to the next field, and the largest field here is 4 bytes, so the size need only be a multiple of 4. Apply it to the global table as an array, with the count from Hint 1.

</details>

<details><summary>Hint 5</summary>

Read the table in the Listing. Find the one entry whose access field passes the check in `main`, then read its tag and its other 2-byte field.

</details>

**Done when:** `garden.exe` prints `Keeper glasshouse unlocked.` for your tag and code.

### Lab 19B: The dragon's vault (60 min)

**Program:** `bin/ch19/party.exe`, from [labB\_party.c](../../lab/ch19/labB_party.c). Don't read the source until you have finished.

A tabletop gaming group keeps its party in a small character-sheet program. In the next session one hero must open the dragon's vault, and the game master hid the rule inside the program. It takes the hero's name and a vault code on the command line.

**Goal:** find the hero who can open the vault and the vault code. This lab combines this chapter's records and linked list with the command-line arguments of [Chapter 18](18-wide-strings-and-command-line-arguments.md).

**Done when:** `party.exe <hero> <code>` prints `The vault door swings open`.

Keep your notes in the Note Atlas (`Atlas.cmd`) with guided analysis on.

<details><summary>Hint 1</summary>

The party is a linked list built at runtime from a static table, so the table alone isn't the whole story. Read the function that fills each node: some fields are copied, and some are computed.

</details>

<details><summary>Hint 2</summary>

The vault code reads through two pointers: the hero, then a second kind of record the hero points to. Build both structures, and check the signedness of every byte you use.

</details>

## Check yourself

1. `int arr[10]` starts at `0x1000`. What is the address of `arr[5]`?
2. `long long *p` holds `0x2000`. What address does `p + 3` hold?
3. How many bytes is a `long` on Windows x64, and on Linux x86-64?
4. What is `sizeof(struct { char c; int i; char d; })` on Windows x64, and where is the padding?
5. A loop does `mov rax, qword ptr [rax+8]` and stops when `rax` is 0. What is it probably doing?
6. A function reads `dword ptr [rcx+rax+0x10]` after `imul rax, rax, 0x18`. What are the stride and the field offset?
7. How do `char *names[3]` and `char names[3][8]` differ in memory?
8. A function only writes `qword ptr [rax+8]` and `word ptr [rax+0x10]` through its parameter. Can you tell what is at offset 0?
9. One loop reads `word ptr [rax+4]` right after computing `a + i*8`. Another does the same, with a `mov rax, qword ptr [rax]` in between. Which one walks an array of pointers?

<details><summary>Answers</summary>

1. `0x1000 + 5 * 4 = 0x1014`.
2. `0x2000 + 3 * 8 = 0x2018`. Pointer arithmetic scales by the pointed-to size.
3. 4 bytes on Windows (LLP64) and 8 bytes on Linux.
4. 12 bytes. `c` is at 0, then 3 bytes of padding so `i` starts at 4. `d` is at 8, then 3 bytes of tail padding round the size up to a multiple of 4.
5. Walking a linked list: the `next` pointer is at offset 8 of each node, and NULL ends the list.
6. The stride is 0x18 (24 bytes), the size of one element. The field is at offset 0x10 in each element.
7. `char *names[3]` is 24 bytes of pointers that lead to strings stored elsewhere. `char names[3][8]` is 24 bytes holding the characters themselves, 8 per row, with no pointers.
8. No. The function never touches offsets 0 to 7, so leave them `undefined` until another function uses them, as in Example A.
9. The second. The extra `qword` load reads element `i`, an address, and the field read goes through it, as in Example E.

</details>

## Beyond this chapter

These challenges are extra credit. Do them once you've checked your answers, because they reuse the sources and the answer key. Hints and expected results are in [lab/solutions/ch19/extra-credit.md](../../lab/solutions/ch19/extra-credit.md).

To change a source, copy it to a folder outside the repo, such as `ch19x` in the kit's `projects` folder. Build the copy in the Devkit shell with the same flags as `make`, for example `gcc -O0 -s -Wall ex1_mod.c -o ex1_mod.exe`. Never edit the files in `lab/ch19`; CI checks the originals.

### Challenge 1: Squeeze the padding out (★)

- **Goal:** find out how small `item` and `node` can get by reordering their fields.
- **What to do:** In copies of `ex1_inventory.c` and `ex2_picklist.c`, print `sizeof` and each field's `offsetof` (from `stddef.h`). Predict each size on paper first. Then reorder the fields and rebuild.
- **What to check:** your predictions match the printed sizes. Explain why one of the two structs can't get smaller, and find the one-field type change that lets `item` shrink.

### Challenge 2: Add a field and watch the offsets move (★★)

- **Goal:** see how one new field changes every offset after it, in Ghidra and in the data.
- **What to do:** In a copy of `ex1_inventory.c`, add `int weight;` to `item` right after `flags`. Add a value for it in each row of the catalog, in the same position. Rebuild, then import the new program into Ghidra next to the original.
- **What to check:** the new stride in `find_item`, and the new offset of every field `main` reads. Apply your old `item` to the new catalog and describe how it drifts. Then fix the structure and confirm the program still accepts the same answer.

More challenges on these two programs, using x64dbg and type archives, are at the end of [Chapter 20](20-structs-in-x64dbg-and-type-archives.md#beyond-this-chapter).

## Answer key

Try each exercise for at least 15 minutes before you look here. Offsets are for Windows x64 and don't depend on the compiler version; addresses do, so they're left out. The full recovered structs are in [lab/solutions/ch19/structs.h](../../lab/solutions/ch19/structs.h).

| Exercise | Hint | Answer |
| --- | --- | --- |
| 19.1 | `count` needs a 4-byte boundary and `label` an 8-byte one | `tag` 0x00, 3 bytes padding, `count` 0x04, `kind` 0x08, 6 bytes padding, `label` 0x10; size 0x18 (24). Ordered `label`, `count`, `kind`, `tag` it is 0x10 (16) |
| 19.2 stride | The index is multiplied by 40 | `sizeof(item)` = 0x28 (40), 8 entries |
| 19.2 layout | `main` reads offsets 0x04, 0x06, 0x10, 0x18 and 0x20 | `int id` 0x00, `short stock` 0x04, `char name[10]` 0x06, `byte flags` 0x10, pad 0x11, `short reorder` 0x12, `int price` 0x14, `item *alt` 0x18, `short bin` 0x20, pad 0x22–0x27. `ex1` never reads 0x12 or 0x14: `reorder` turns up in `ex3` (Chapter 20), and no program reads `price`, whose values look like prices in cents |
| 19.2 answer | The check is `(flags & 4) != 0` and quantity equal to `stock` | Part `4417` ("keystone"), quantity `12` |
| 19.3 layout | `calloc` asks for 0x18 bytes | `ushort key` 0x00, `char letter` 0x02, pad 0x03, `int weight` 0x04, `node *next` 0x08, `char tag[5]` 0x10, pad 0x15–0x17. The code only writes 4 bytes of `tag` ("BOX"), so any size from 4 to 8 fits |
| 19.3 logic | `insert` walks while `(*pp)->key` is smaller than the new key | The list is sorted by key, smallest first. `matches` compares input character `i` with node `i`'s letter and requires the input to end with the list |
| 19.3 stretch | Each letter is `enc ^ (key & 0x1f)` | Sorted by key, the 13 letters spell the pick code `W4LK-TH3-L1ST`. Exercise 20.1 confirms it in x64dbg |
| Lab 19A | The stride is 44 (0x2c), and the access byte at 0x14 must be 3 | Tag `2768` ("ghost fern"), keeper code `6083`, a `short` at 0x16. [walkthrough](../../lab/solutions/ch19/labs.md#lab-19a-the-botanical-gardens-keeper-glasshouse) |
| Lab 19B | Only a class-3 hero of level 4 or more passes, and the code is `hp * 10 + dice * bonus + level` | `party.exe vexa 467`: `hp` 45, a crossbow with dice 6 and bonus 2, level 5. [walkthrough](../../lab/solutions/ch19/labs.md#lab-19b-the-dragons-vault) |

## Key takeaways

A study guide for this chapter. Read it before you move on, and come back to it when a later chapter builds on this one.

### What's important

- **A field is an offset plus a size.** `[reg + offset]` names a field, and the size keyword (`byte`, `word`, `dword`, `qword`) gives its width. Collecting every offset used with one pointer is how you rebuild a struct.
- **Names are gone, the shape survives.** The compiler keeps which offsets are touched, how wide each access is and how each value is used. That is enough to rebuild a working type.
- **Alignment and padding.** On Windows x64 each basic type starts on a multiple of its own size. The compiler pads between fields and at the end, so `sizeof` is a multiple of the largest alignment.
- **Type sizes follow LLP64.** On Windows x64 only `long long` and pointers are 64 bits, and `long` is 4 bytes. A `long` copied from Linux code is a classic source of shifted offsets.
- **Pointer arithmetic scales.** `p + 1` moves by the size of the pointed-to type, so `p + i` and `&p[i]` are the same address.
- **The stride is the struct size.** In an array of structs, field `f` of element `i` is at `base + i * sizeof + offset_of_f`. Multiply out the index steps to get the stride; the constant on top is the field offset.
- **Two loads in a row mean `**`.** When the result of one load becomes the address of the next, you have a pointer to a pointer. It is either an array of pointers or a function that changes the caller's pointer.
- **A list walk reloads its own pointer.** A loop that loads `next` into the same pointer it reads from, until it is zero, walks a linked list.

### What's useful

- **A field table in your notes.** One row per field: offset, size, type, name and where you saw it used. Add a row for each gap, marked "padding" or "unknown", so the offsets add up to the size.
- **The Structure Editor.** In the Data Type Manager, right-click the program's archive → New → Structure. Leave packing off while you build by hand, so each row stays at the offset you chose.
- **Applying a type.** In the Decompiler, select a variable and press Ctrl+L to retype it, such as `item *`. In the Listing, press `T` to choose a data type, then `[` to make it an array.
- **Auto Create Structure.** Right-click a pointer variable in the Decompiler. It only sees one function, so the size is usually too small; fix it from the `calloc` size or the array stride.
- **Let the use name the type.** `%s` means a `char` array or `char *`. A `qword` used as an address is a pointer, and a value masked with `&` holds flags.
- **Spot a wrong type.** A cast on a field means the wrong size. An array whose later elements drift means the structure size is wrong. Compare each row's offset with the instruction, not with the row above.
- **Leave unknown bytes `undefined`.** Bytes no function touches can't tell you what is there. Fill them in only when another function uses them.

### The context

This chapter builds on the type sizes and little-endian values in [Chapter 3](03-numbers-bytes-and-text.md), the operand sizes in [Chapter 5](05-reading-assembly.md), the heap and sections in [Chapter 6](06-a-program-in-memory.md), and the Ghidra skills from [Chapter 7](07-first-steps-in-ghidra.md). Real programs keep almost everything in records, and a stripped program shows them only as offsets. [Chapter 20](20-structs-in-x64dbg-and-type-archives.md) follows the same records in x64dbg and shares them through a type archive. [Chapter 21](21-bit-flags-enums-and-equates.md) names the flags inside them, and [Chapter 23](23-ghidra-scripting.md) scripts a table of records. [Chapter 24](24-cpp-reversing.md), on C++, [Chapter 25](25-the-pe-format-and-the-loader.md), on the PE format, and Chapter 31, on file formats, build on this skill directly.

**If you remember one thing:** a struct is the set of offsets and access sizes used through one pointer, and the stride is its size.

Next: [Chapter 20: Structs in x64dbg and type archives](20-structs-in-x64dbg-and-type-archives.md)
