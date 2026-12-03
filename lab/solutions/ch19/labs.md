# Chapter 19 labs: walkthroughs

SPOILERS for the [Labs](../../../docs/chapters/19-structs-arrays-and-pointers.md#labs) of [Chapter 19: Structs, arrays and pointers](../../../docs/chapters/19-structs-arrays-and-pointers.md). Try each lab first.

Offsets are for Windows x64 and don't depend on the compiler version. Addresses and registers are from our build with MinGW-w64 GCC 13 at `-O0 -s -Wall`; yours may differ.

## Lab 19A: The botanical garden's keeper glasshouse

**Answer:** tag `2768`, keeper code `6083`.

```text
> garden.exe
Plant tag: 2768
Bed D: ghost fern (Hymenophyllum), 80 ml a day.
Keeper code: 6083
Keeper glasshouse unlocked.
```

### The path

1. **Find `main`** from "Wrong keeper code.". It reads a tag with a helper (`fgets` and `sscanf`), then calls a function with RCX = a global address in `.data`, EDX = 9 and R8D = your tag. Rename it `find_plant`.
2. **The stride.** In `find_plant`'s loop, the index goes through `shl rax, 2; add rax, rdx; add rax, rax; add rax, rdx; shl rax, 2`. That is ((i × 4 + i) × 2 + i) × 4 = i × 44, so the stride is 0x2c (44). Then `movzx eax, word ptr [rax+0xe]` and `cwde`: the tag is a `short` at 0x0e.
3. **The reads in `main`.** Through the returned pointer:

   | Offset | Access | Use |
   | --- | --- | --- |
   | 0x00 | address only | printed with `%s` |
   | 0x0d | `byte ptr` | printed with `%c`: the bed letter |
   | 0x10 | `dword ptr` | printed with `%d` ml a day |
   | 0x14 | `byte ptr` | `cmp al, 2` and `ja` past "open to visitors": it must be 3 or more |
   | 0x16 | `word ptr` | compared with your keeper code |
   | 0x18 | address only | printed with `%s` in parentheses |

4. **The structure.** The name runs from 0x00 up to the bed letter at 0x0d, so it is `char[13]`. The Latin name runs from 0x18 to the end. Nothing in the record is wider than 4 bytes, so the size, 0x2c, only needs to be a multiple of 4.

   ```c
   struct plant {               /* size 0x2c (44) */
       char  name[13];          /* 0x00 */
       char  zone;              /* 0x0d  bed letter */
       short tag;               /* 0x0e */
       int   water_ml;          /* 0x10 */
       unsigned char access;    /* 0x14, then 1 byte of padding */
       short keeper_code;       /* 0x16 */
       char  latin[18];         /* 0x18 to 0x29, then 2 bytes of tail padding */
   };
   ```

   `latin[18]` is our source's choice. From the code alone, any length from 18 to 20 fits.
5. **Apply it.** Double-click the global `main` passes, press `T`, choose `plant`, then `[` with 9 elements.
6. **Read the table.** The access field is 1 (public), 2 (staff) or 3. Only `ghost fern` has 3. Its tag is 2768 and its `keeper_code` 6083. The staff-only plants have keeper codes too, but `main` refuses them before it asks.

**Common mistakes.** Picking a plant from bed D by its name alone: `moon orchid` and `pitcher` are in the same bed but have access 2. Reading 0x16 as part of the access field: the `byte ptr` access at 0x14 shows the access field is one byte.

### What this teaches

The answer sits in one field, but you can only find the right record once you know the stride and which offset decides access. An odd stride such as 44 comes from a chain of `shl` and `add`; multiply it out. Fields that are only printed still help, because they let you check every element of the array lines up.

## Lab 19B: The dragon's vault

**Answer:** `party.exe vexa 467`.

```text
> party.exe vexa 467
The vault door swings open for vexa.
```

### The path

1. **First look.** With no arguments it prints "Usage: party <hero> <vault code>" and exits with 2. `main` checks `argc == 3`.
2. **Building the party.** `main` calls a function with no arguments that loops 6 times. Each pass calls `calloc(1, 0x28)` and fills the new block from a static table read with a stride of 16 (`shl rax, 4`). The last two stores are `mov qword ptr [rax+0x20], rdx` with the old head, and then the new block becomes the head. So each hero is put in front: the list is in the reverse order of the table. Rename it `build_party`.
3. **The static table.** Its 16-byte rows are a pointer to a name at 0, then four bytes at 8, 9, 10 and 11. Make it a structure (`roster`): `name`, `cls`, `level`, `con` and `weapon`:

   | Name | `cls` | `level` | `con` | `weapon` |
   | --- | --- | --- | --- | --- |
   | brannoc | 1 | 5 | 9 | 0 |
   | quillith | 3 | 3 | 6 | 2 |
   | maelis | 2 | 6 | 4 | 1 |
   | tobble | 4 | 4 | 5 | 4 |
   | vexa | 3 | 5 | 7 | 3 |
   | orrin | 1 | 2 | 8 | 0 |

4. **The hero node.** From the stores in `build_party`, and the reads elsewhere:

   ```c
   struct hero {                     /* size 0x28 (40), from calloc */
       char  name[10];               /* 0x00  strcpy from roster.name */
       unsigned char cls;            /* 0x0a  copied */
       unsigned char level;          /* 0x0b  copied */
       short hp;                     /* 0x0c  10 + con * level */
       int   xp;                     /* 0x10  level * level * 100, after 2 bytes of padding */
       const struct weapon *weapon;  /* 0x18  &armory[roster.weapon], after 4 bytes of padding */
       struct hero *next;            /* 0x20 */
   };
   ```

   The name's length isn't in any instruction: 10 is the space up to 0x0a.
5. **The weapons.** The pointer at 0x18 is `armory + weapon * 16`, a table of 16-byte records in `.rdata`. `vault_code` reads `byte ptr [rax+0xc]` with `movzx` and `byte ptr [rax+0xd]` with `movsx`, so the first is unsigned and the second signed. Building the type: `char name[12]` at 0, `dice` at 0x0c, `bonus` at 0x0d, and a `short` at 0x0e no code reads (it holds 30, 40, 10, 30, 20: a weight). Entry 3 is the `crossbow`: dice 6, bonus 2.
6. **Finding the hero.** `find_hero` walks the list with `mov rax, qword ptr [rax+0x20]` and `strcmp`s each name with `argv[1]`. `main` then checks `byte ptr [rax+0xa]` against 3 (`jne` to "Only a seasoned rogue") and `byte ptr [rax+0xb]` with `cmp al, 3` and `ja` to the code check, so the level must be 4 or more. Two heroes have class 3: `quillith` at level 3 fails, `vexa` at level 5 passes.
7. **The code.** `vault_code` is:

   ```c
   int vault_code(const struct hero *h) {
       return h->hp * 10 + h->weapon->dice * h->weapon->bonus + h->level;
   }
   ```

   The `* 10` is `shl eax, 2; add eax, edx; add eax, eax`. The two weapon reads each reload `h` and then `[h+0x18]`: two loads in a row, a pointer to a pointer's target.
8. **For `vexa`.** `hp` = 10 + 7 × 5 = 45. The weapon is index 3, the crossbow: 6 × 2 = 12. So 45 × 10 + 12 + 5 = 467. `argv[2]` goes through `atoi` and is compared with that.

You can confirm it in x64dbg. Set the command line to `party.exe vexa 1`, break after the call to `vault_code`, and read EAX: `0x1d3` (467).

**Common mistakes.** Taking `hp` from the static table: it holds `con`, and `hp` is only computed in `build_party`. Using the roster's weapon index as an `armory` offset in bytes rather than an element number. Reading `bonus` as unsigned makes no difference here, but the `movsx` tells you it may be negative.

### What this teaches

A list built at runtime only exists in the code that builds it, so the static table is a starting point, not the answer. Following one record into another (`h->weapon->dice`) shows as two loads in a row with two different offsets. Rebuilding both types turns `vault_code` into one readable line.
