# Chapter 19 extra credit: hints and expected results

SPOILERS for the challenges in [Beyond this chapter](../../../docs/chapters/19-structs-arrays-and-pointers.md#beyond-this-chapter). This file also repeats Chapter 19's answers, so finish the chapter first.

Offsets are for Windows x64 with MinGW-w64 GCC. Instruction choices and registers can differ with your GCC version; offsets and sizes don't. The full layouts are in [structs.h](structs.h).

Build every modified copy outside the repo, as the chapter says. Use `(int)sizeof(...)` with `%d` when you print sizes; it works with every C runtime the kit might use.

## Challenge 1: Squeeze the padding out (★)

**Hints**

- Add up the field sizes first, with no padding. Then round up to a multiple of the largest alignment. No ordering can beat that number.
- You don't need the whole program to test an order. A small file with only the struct and a `main` that prints `sizeof` and `offsetof` is enough.
- If you reorder the fields in the full program, reorder the values in each row of the table too. Designated initializers (`.id = 1001, .stock = 40, ...`) avoid the problem.

**Expected results**

| Struct | Sum of field sizes | Largest alignment | Smallest possible size | Size in the course programs |
| --- | --- | --- | --- | --- |
| `item` | 4 + 2 + 10 + 1 + 2 + 4 + 8 + 2 = 33 | 8 (the `alt` pointer) | 40 (0x28) | 0x28 |
| `node` | 2 + 1 + 4 + 8 + 5 = 20 | 8 (the `next` pointer) | 24 (0x18) | 0x18 |

Neither struct can get smaller by reordering. Both already waste only the bytes that rounding forces: 7 in `item` and 4 in `node`. Their padding just sits in different places depending on the order.

The one-field change: `bin` only ever holds a letter from `'A'` to `'K'`, so it can be a `char`. The data is then 32 bytes, a multiple of 8. An order with no gaps reaches 32 (0x20), for example:

```c
struct item {               /* 0x20 (32) */
    struct item *alt;       /* 0x00 */
    int   id;               /* 0x08 */
    int   price;            /* 0x0c */
    short stock;            /* 0x10 */
    short reorder;          /* 0x12 */
    char  name[10];         /* 0x14 */
    unsigned char flags;    /* 0x1e */
    char  bin;              /* 0x1f */
};
```

Largest-first ordering (8-byte fields, then 4, then 2, then 1) is a reliable rule of thumb. It always leaves padding only at the end.

## Challenge 2: Add a field and watch the offsets move (★★)

**Hints**

- `int weight` needs a multiple of 4. `flags` ends at 0x11, so the next multiple of 4 is 0x14.
- Every field after `weight` moves, but not all by the same amount. Recompute each one with the method from [Alignment and padding](../../../docs/chapters/19-structs-arrays-and-pointers.md#alignment-and-padding) rather than adding a constant.
- At `-O0` the new stride shows up as "times 3, then shift left by 4" in `find_item`.

**Expected results**

| Field | Original offset | With `weight` |
| --- | --- | --- |
| `id` | 0x00 | 0x00 |
| `stock` | 0x04 | 0x04 |
| `name` | 0x06 | 0x06 |
| `flags` | 0x10 | 0x10 |
| padding | 0x11 | 0x11–0x13 |
| `weight` | | 0x14 |
| `reorder` | 0x12 | 0x18 |
| `price` | 0x14 | 0x1c |
| `alt` | 0x18 | 0x20 |
| `bin` | 0x20 | 0x28 |
| tail padding | 0x22–0x27 | 0x2a–0x2f |
| size (stride) | 0x28 | 0x30 |

In `main`, the reads of `stock`, `name` and `flags` keep their offsets (4, 6 and 0x10). The `alt` read moves from 0x18 to 0x20, and `bin` from 0x20 to 0x28.

With the old `item` applied, the first element looks half right: `id`, `stock`, `name` and `flags` are fine, but `alt` now covers `reorder` and `price` and shows a nonsense pointer. Each later element starts 8 bytes further from where the old type expects, so by the second element even `id` is wrong. This is the drift described in [When the types look wrong](../../../docs/chapters/19-structs-arrays-and-pointers.md#when-the-types-look-wrong).

Part `4417` with quantity `12` is still accepted. Only the layout changed, not the data or the check.
