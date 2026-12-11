# Chapter 20: Structs in x64dbg and type archives

[Chapter 19](19-structs-arrays-and-pointers.md) gave you the layouts of `ex1`'s part record and `ex2`'s list node. This chapter does two things with them. First you follow the same records through live memory in x64dbg, including heap nodes that exist only while the program runs. Then you save a recovered type to a type archive and reuse it in a second program, `ex3`.

Both skills scale up. In real work a debugger confirms what static analysis guessed, and programs from one code base share headers. A structure recovered once fits every program that uses it, so you only want to rebuild it once.

**Time:** about 1.5 hours (30 minutes reading, 1 hour hands-on), plus about 1 hour 40 minutes of [labs](#labs). **Before this chapter:** [Chapter 19](19-structs-arrays-and-pointers.md). **Programs:** `lab/ch20`, built with `make ch20`; this chapter also uses `ex1` and `ex2` from `bin/ch19`.

## Why am I learning this?

A layout you build in Ghidra is a guess until you see real values in it. If the field you named `stock` holds the number the program prints, your layout works. Some records, such as heap nodes, exist only while the program runs. You read those in x64dbg, while the program is paused.

When a second program uses the same record, you don't want to collect every offset again. Rebuilding a type by hand in each program wastes time and invites mistakes. A type archive lets you recover it once and apply it everywhere it appears.

**New terms:** [type archive](../glossary.md#type-archive), [Commit to Archive](../glossary.md#commit-to-archive), [Watch view](../glossary.md#watch-view), [sized read](../glossary.md#sized-read), [out parameter](../glossary.md#out-parameter)

By the end of this chapter you can:

1. Save a type to a type archive (`.gdt`) and apply it in a second program.
2. Watch struct fields in x64dbg and follow a struct and a linked list in the dump.

## Warm-up

Two questions on earlier chapters that this one builds on. Answer them from memory before you look anything up: the effort of recalling is what makes it stick, and a miss shows you what to look back at first. [How to study with this course](../how-to-study.md) explains why.

<details><summary>Quiz: The result of one load becomes the address of the next. What does that suggest?</summary>

- [x] A pointer to a pointer
- [ ] An array of `int`
- [ ] A floating-point value

Two loads in a row mean `**`: an array of pointers, or a function that changes the caller's pointer. Look back: [Chapter 19](19-structs-arrays-and-pointers.md).

</details>

<details><summary>Quiz: Paused on `call strcmp`, where are the two strings it compares?</summary>

- [x] RCX and RDX point to them
- [ ] RAX and RCX
- [ ] On the stack

The first two arguments go in RCX and RDX. Follow each in the dump to read the text. Look back: [Chapter 8](08-first-steps-in-x64dbg.md).

</details>

## Build the practice program

This chapter's source is in the repo's `lab/ch20` folder. As before, don't reread it once it's compiled.

[**ex3\_restock.c**](../../lab/ch20/ex3_restock.c): a second warehouse that uses the same part record as `ex1`, reached through an array of pointers

The build also makes `zoo.exe`, `roster.exe` and `airlock.exe` for the [Labs](#labs) at the end of the chapter. Leave their sources closed too.

In the Devkit shell, in the repo's `lab` folder, run:

```bash
make ch20     # builds bin/ch20/ex3.exe, plus zoo, roster and airlock for the labs
```

The build uses `-O0 -s`, as in Chapter 19. Run `ex3` once with a wrong answer; it asks for a part number and a quantity. Then close the `.c` file.

Keep your Ghidra project from Chapter 19 open. You need `ex1.exe` with its `item` structure, and `ex2.exe` with its `node` layout.

## Structs in x64dbg

Ghidra gives you the layout. x64dbg shows the live values in it, including heap blocks that only exist while the program runs. If a field you called `stock` holds 40 and the program prints "Only 40 in stock", your layout is right.

### Tour (20 min)

1. **Expressions.** x64dbg reads memory in expressions with square brackets. `[rax]` reads 8 bytes, `dword:[rax+0x14]` reads 4, `word:[rax+4]` reads 2, `byte:[rax+0x10]` reads 1.
   Match the size prefix to the field size from Ghidra. A plain `[rax+4]` on a 2-byte field reads 8 bytes, so the value includes the neighbouring fields.
2. **Read through a pointer.** Square brackets read 8 bytes and the result can be used as an address. In the dump, Ctrl+G with `[rax+0x18]` goes to the address stored at `rax+0x18`, which follows `item`'s `alt` field.
3. **Nested reads.** Brackets nest. `[[rcx+8]+8]` reads the `next` pointer of the node after the one RCX points at.
   Read it from the inside out: `[rcx+8]` is the second node's address.
4. **Go to an address in the dump.** Click in the dump and press Ctrl+G. Type an address or any expression, such as `rax` or `[rcx+8]`.
5. **Follow a register.** Right-click a register that holds an address → Follow in Dump, as in [Chapter 8](08-first-steps-in-x64dbg.md). The dump shows the bytes it points to.
6. **Change the dump's display.** Right-click the dump to show it as hex bytes, as 16-bit or 32-bit integers, or as addresses. Pick the view that matches the field you're reading.
7. **Watch view.** Open the Watch 1 tab next to the dump tabs. Right-click → Add and enter an expression, such as a sized read of a field. Its value updates every time the program pauses, so you see fields change as you step.
8. **Little-endian.** An `int` of `4417` (`0x1141`) sits in memory as `41 11 00 00`. Pointers read the same way, lowest byte first: the pointer `0x00000000001d2f40` appears as `40 2f 1d 00 00 00 00 00`.
   [Chapter 3](03-numbers-bytes-and-text.md) has a worked dump line. A heap pointer usually has a few non-zero bytes then zeros; a pointer into the program ends with `xx 7F 00 00` or similar.

Stack slots and heap addresses change between runs. Write down offsets, not absolute addresses.

The program's own addresses move too, because of ASLR. Convert them as in Chapter 8: offset from the image base, as explained in "ASLR: why x64dbg's addresses differ" in [Chapter 6](06-a-program-in-memory.md).

These features are also in the Reading state and Watching values tables of the [x64dbg reference](../x64dbg-reference.md).

**What a struct looks like in the dump.** Here is the dump of a made-up heap record `{ int id; short qty; char code[6]; struct rec *link; }`, not one of the course programs. It is 24 bytes: `link` must start at 0x10, so 0x0C to 0x0F are padding.

```text
000001E4C2A51F80  D2 04 00 00 07 00 41 42 43 00 00 00 00 00 00 00  ......ABC.......
000001E4C2A51F90  A0 1F A5 C2 E4 01 00 00 .. .. .. .. .. .. .. ..  ........
```

`D2 04 00 00` is the `int` 1234 and `07 00` the `short` 7. Then come "ABC" with its zero fill, and four padding bytes that happen to be zero. The next 8 bytes are the pointer `0x1E4C2A51FA0`: the next record, a little further on the heap.

### Exercise 20.1: Walk ex2's linked list in the dump (25 min)

1. Open `bin/ch19/ex2.exe` in x64dbg. Find the call to `matches` and set a breakpoint on it.
2. Run and enter any pick code. When it stops, RCX holds the list head.
3. Click in the dump, press Ctrl+G and enter `rcx`. Read the node's key, letter and `next` pointer.
   Use your node layout from Exercise 19.3 to split the bytes into fields. The `next` pointer is a heap address; the nodes may not be next to each other in memory.
4. Press Ctrl+G again and enter the `next` pointer, or the expression `[rcx+8]`. Read the second node.
5. Keep following `next` until you reach a null pointer. Write down each node's letter in order.
   Keep a small table: node number, address, key, letter. The keys should rise from node to node if your reading of `insert` was right.
6. Add a watch for the current node's letter inside `matches`, then step through its loop. Check it compares your input with the letters in the order you wrote down.
7. Run `ex2.exe` without the debugger and enter the letters as the pick code.

**If you get lost in the list.** Press Ctrl+G and enter `rcx` again to return to the head. RCX still holds it while you are paused on the call.

<details><summary>Quiz: Which x64dbg expression reads the 4-byte field at offset 0x14 of the struct RAX points to?</summary>

- [ ] `[rax+0x14]`
- [x] `dword:[rax+0x14]`
- [ ] `byte:[rax]+0x14`

A plain `[...]` reads 8 bytes; a size prefix such as `dword:` reads 4. The address inside the brackets is the struct's base plus the field's offset.

</details>

## Type archives

Types you create in Ghidra go into the archive named after the program, so `item` from `ex1.exe` doesn't exist in `ex3.exe`. A type archive fixes that.

A `.gdt` file is an archive outside any program. The arrow menu at the top right of the Data Type Manager creates one (New File Archive) or opens one (Open File Archive). Any program can then use its types.

Applying an archive type copies it into the program, and the copy remembers which archive it came from. Changes flow between them only when you ask: Commit to Archive sends a program's change to the archive, and Update from Archive brings the archive's version into a program.

<details><summary>Quiz: Why put a recovered struct in a type archive (`.gdt`)?</summary>

- [x] So other programs that share the struct can use the same type
- [ ] To make analysis faster
- [ ] To store your notes

Programs built from one code base share headers. A type recovered once and kept in an archive is applied everywhere, and fixed in one place.

</details>

## Capstone: sharing a type with ex3 (50 min)

`ex3.exe` uses the same part record as `ex1`, but its data is different and it reaches the parts through an array of pointers. You won't rebuild the record. You'll carry it over in a type archive.

This is how type work scales. Programs from one code base share headers, so a structure recovered once fits every program that uses it.

### Exercise 20.2: Save the record to a type archive (15 min)

1. In `ex1.exe`'s CodeBrowser, open the Data Type Manager's arrow menu → New File Archive. Save it as `warehouse.gdt` in the kit's `projects` folder.
2. Drag `item` from `ex1.exe` onto `warehouse`. The archive now holds a copy.
3. Right-click `warehouse` → Save Archive.

The program and the `.gdt` are saved separately: saving one doesn't save the other. Keeping `warehouse.gdt` in the kit's `projects` folder means it moves with the kit.

### Exercise 20.3: Apply it in ex3 and solve it (35 min)

1. Import and analyze `ex3.exe`. In its Data Type Manager, use the arrow menu → Open File Archive and open `warehouse.gdt`.
   `item` should show under `warehouse`. If the archive is empty, it was never saved; go back to Exercise 20.2, step 3.
2. Find `main` from "Restock rejected." Find the function that takes an address, a count and the address of a local. Rename it `worst_shortfall`.
   "The address of a local" is a `lea` into RCX, RDX, R8 or R9 from `[rbp-...]` just before the call. That pattern means the callee writes a result back through it.
3. Double-click the address it receives. Each 8-byte value there points somewhere else in `.data`. Press `T` and choose a pointer to `item`, then press `[` for the count.
4. Follow one of the pointers to the records. Apply `item` from `warehouse` and make it an array that covers every record.
   The records array may be longer than the shelf, so count records, not pointers.
5. Retype `worst_shortfall`'s parameters as `item **`, `int` and `item **`. One `item **` is the array of pointers; the other is an out parameter.
   Example E in [Chapter 19](19-structs-arrays-and-pointers.md#example-e-an-array-of-structs-versus-an-array-of-pointers) shows the array-of-pointers shape. The out parameter is the other kind from [Pointers to pointers](19-structs-arrays-and-pointers.md#pointers-to-pointers): a function that writes the caller's pointer.
6. Read the loop. It reads a field at offset `0x12` that `ex1` never used. Double-click `item` under `ex3.exe` and add that field.
   Take its size and signedness from the instruction, as in Chapter 19. The row was `undefined` in `ex1`'s version, so nothing else has to move.
7. Right-click `item` under `ex3.exe` → Commit to Archive, so `warehouse.gdt` gets the new field too. Save the archive.
8. Work out which part on the shelf the loop picks and what it returns.
9. Back in `main`, work out the part number and quantity it expects. Write them down first, then run `ex3.exe` and enter them.

**If the archive and the program disagree.** Applying an archive type copies it into the program, and the copy remembers which archive it came from. Editing the copy under `ex3.exe` doesn't change `warehouse.gdt` until you commit and save. `ex1.exe` keeps its old copy until you update it from the archive.

**Common archive mistakes.** A `.gdt` that was never saved opens empty. A type that was changed but not committed leaves the archive one field behind.

If Commit to Archive isn't offered for `item`, that copy isn't linked to `warehouse.gdt`; it was built fresh in `ex3.exe`. Delete it, apply `item` from `warehouse` again, and add the field to that copy.

**Deliverable:** a half-page write-up. Include the `item` layout and its padding, how `ex1` and `ex3` use it, and all three answers from Chapters 19 and 20 (`ex1`, `ex2` and `ex3`). Add one sentence on why the shelf parameter is `item **`.

Before you close Ghidra, save each program and `warehouse.gdt`. [Chapter 21](21-bit-flags-enums-and-equates.md) adds an enum to the archive in its extra credit.

## In the Note Atlas

Each struct gains a **Type archive** field: the `.gdt` it lives in, so you can find it again for another program. On the **Tools** page, **Field address** turns a struct pointer from a register and a field offset into the address to look at in x64dbg, and explains how to walk a linked list.

## Labs

Two labs put this chapter to work on new programs. Build them with `make ch20`.

### Lab 20A: The zoo's feeding rounds (40 min)

**Program:** `bin/ch20/zoo.exe`.

The zoo's new feeding terminal won't let the keepers start their day. It asks for a keeper code, and the keeper who knew it is on holiday. A note taped to the screen says the code is "each portion, one digit per stop, in the order we feed". The rounds only exist while the program runs: it builds them on the heap, then changes them before it asks.

**Goal:** find the keeper code by walking the feeding list in x64dbg, as in Exercise 20.1.

**Hand in:** a walk table (stop, node address, time, animal, portion) and the keeper code.

Keep your notes in the Note Atlas (`Atlas.cmd`) with guided analysis on, and put the walk table in your evidence.

<details><summary>Hint 1</summary>

Run `zoo.exe` once. The first line says how many stops there are today, so your walk table should end with that many rows. In Ghidra, find `main` from "Wrong keeper code." and list the functions it calls.

</details>

<details><summary>Hint 2</summary>

One function takes the list head and your input, like `matches` in `ex2`. Rename it `check_code` and break on its call in x64dbg. At that moment RCX holds the list exactly as the program checks it.

</details>

<details><summary>Hint 3</summary>

The `calloc` size in `main` is the node size. In `check_code`, find the offset of the byte compared with your digit, and the offset of the pointer the loop follows to the next node.

</details>

<details><summary>Hint 4</summary>

Press Ctrl+G in the dump and enter `rcx`. The animal names show as plain text in the dump, even though Defined Strings doesn't list them. Add a watch on the portion with a `byte:` read, then follow `next` with a bracket expression until it is 0.

</details>

<details><summary>Hint 5</summary>

`main` calls one more function between building the list and checking it. It takes a node out. If your table has one row more than the program announced, you read the table in `.data`, not the live list.

</details>

**Done when** `zoo.exe` prints "Rounds confirmed." for your code.

### Lab 20B: The starship's crew records (60 min)

**Programs:** `bin/ch20/roster.exe` and `bin/ch20/airlock.exe`.

You are a starship's systems officer. The airlock's night override asks for a crew ID and a PIN, and it accepts only the crew member who holds the last watch of the night. Both programs come from the ship's one code base and share a crew record. `roster.exe` is the crew lookup terminal; it prints most of a record and hides nothing.

**Goal:** recover the crew record in `roster`, save it in a new type archive `starship.gdt`, apply it in `airlock`, and find the ID and PIN the override accepts. This uses the records and arrays of pointers from [Chapter 19](19-structs-arrays-and-pointers.md) and both halves of this chapter.

Record the two programs in the Note Atlas (`Atlas.cmd`), with the shared layout in each one's notes.

<details><summary>Hint 1</summary>

`airlock` reads a field that `roster` never touches. Add it to the copy under `airlock.exe`, commit it to `starship.gdt`, and save the archive. The watch list is a second, smaller record that only `airlock` has.

</details>

<details><summary>Hint 2</summary>

The watch list is built on the heap, sorted by an hour the program computes. Walking it in x64dbg once it is built is quicker than doing the arithmetic. Then read what `main` does with the last node before it compares your answer.

</details>

**Done when** `airlock.exe` prints "Override accepted." and `starship.gdt` holds the crew record with every field either program reads.

## Check yourself

1. A `short` field is at offset 4 of the struct RAX points at. Which x64dbg expression reads just that field, and what goes wrong with `[rax+4]`?
2. RCX holds a list node, with `next` at offset 8. Which expression gives the address of the third node?
3. The dump shows `A0 1F A5 C2 E4 01 00 00` in a pointer field. What address is that, and is it more likely on the heap or in the program?
4. You added a field to `item` under `ex3.exe`, but `warehouse.gdt` doesn't show it. What two steps did you skip?
5. Why is the out parameter of `worst_shortfall` an `item **` and not an `item *`?

<details><summary>Answers</summary>

1. `word:[rax+4]`. A plain `[rax+4]` reads 8 bytes, so the value includes the `name` bytes after `stock`.
2. `[[rcx+8]+8]`. `[rcx+8]` is the second node; reading its `next` gives the third.
3. `0x1E4C2A51FA0`, read little-endian. A few non-zero bytes followed by zeros suggest the heap; a pointer into the program would end in something like `7F 00 00`.
4. Commit to Archive on `item` under `ex3.exe`, then Save Archive on `warehouse`.
5. The function writes the caller's `item *` variable. To do that it needs that variable's address, which is an `item **`.

</details>

## Beyond this chapter

These challenges are extra credit. Do them once you've checked your answers, because they reuse the sources and the answer key. Hints and expected results are in [lab/solutions/ch20/extra-credit.md](../../lab/solutions/ch20/extra-credit.md).

To change a source, copy it to a folder outside the repo, such as `ch20x` in the kit's `projects` folder. Build the copy in the Devkit shell with the same flags as `make`, for example `gcc -O0 -s -Wall ex2_mod.c -o ex2_mod.exe`. Never edit the files in `lab/ch19` or `lab/ch20`; CI checks the originals.

### Challenge 1: Watch ex1's fields (★)

This is the gentlest use of the Watch view, so start here if the Watch view still feels new.

- **Goal:** watch the fields of one `ex1` record through a pointer saved on the stack.
- **What to do:** follow the steps below.
- **What to check:** each watch matches the field Ghidra shows for part `1001`, and `alt` leads to the part the program names.

1. Open `bin/ch19/ex1.exe` in x64dbg. Find `main` from "Order refused." in String references.
2. Find the call to `find_item` and set a breakpoint on the instruction just after it.
   x64dbg has no names in a stripped program. Find the call by its position in `main`, or convert its Ghidra address to an offset first.
3. Run, and enter part `1001` and quantity `50`. When it stops, RAX holds the address of the record.
4. Right-click RAX → Follow in Dump. Find the `id`, `stock` and `name` fields at the offsets you recovered in Exercise 19.2.
   The address in RAX should be inside the program's `.data`, not on the heap or the stack. The catalog is a global array; "Where each kind of variable lives" in [Chapter 6](06-a-program-in-memory.md) explains why.
5. Step over the instruction that saves RAX into a local, and note its stack slot, such as `[rbp-0x10]`.
6. In Watch 1, add `word:[[rbp-0x10]+4]` and `byte:[[rbp-0x10]+0x10]`, using your slot. Check they show the stock and the flags.
   If a watch shows a huge number, the size prefix is missing or wrong. If it shows an error, the slot may not be written yet; step once more.
7. Follow the `alt` field: press Ctrl+G in the dump and enter `[[rbp-0x10]+0x18]`. Which part is the substitute? Check against the message the program prints.

### Challenge 2: Check ex3 in x64dbg (★★)

This confirms the answer to Exercise 20.3 at runtime with a three-read watch.

- **Goal:** watch `worst_shortfall` pick its part, through the out parameter.
- **What to do:** follow the steps below.
- **What to check:** the best gap and the chosen part change as the loop runs. They end on the part and quantity from Exercise 20.3.

1. Open `ex3.exe` in x64dbg. Line up the addresses with Ghidra and set a breakpoint inside `worst_shortfall`'s loop.
2. In Ghidra's Listing, find the stack slots that hold the best gap so far and the out parameter. x64dbg shows the same instructions with plain offsets, such as `[rbp-4]`.
   The out parameter's slot holds an address, the address of `main`'s local. The `item *` you want is one more read away, at that address.
3. In Watch 1, add the best gap as a `dword`, and the `id` of the part the out parameter points at. Press F9 to go round the loop and watch both change.
   The `id` watch needs three reads: the slot, then the pointer it holds, then the field. Before the first match the pointer is null, so the watch shows an error or 0 until then.
4. Break after the call returns in `main` and follow the chosen record in the dump. Check its stock and reorder fields.
5. Run `ex3.exe` without the debugger and enter your answer again.

### Challenge 3: Walk the list from the command line (★★)

- **Goal:** walk `ex2`'s list in x64dbg with typed commands instead of the mouse.
- **What to do:** Pause on the call to `matches` as in Exercise 20.1. Using only the Command box, show each node's key and letter, then move to the next node, until `next` is 0. Start with expressions and the `dump` command from [Chapter 15](15-branches-loops-and-switches.md), then try x64dbg's commands for named variables and formatted Log output.
- **What to check:** the Log tab lists 13 nodes, keys rising, and the letters spell the pick code you found in Exercise 20.1. Save your commands in your notes; a later chapter turns this kind of sequence into an x64dbg script.

### Challenge 4: Make the list doubly linked (★★★)

- **Goal:** recover a changed node layout from scratch, then walk the list both ways.
- **What to do:** In a copy of `ex2_picklist.c`, add `struct node *prev;` right after `next`. After the build loop, add a second loop that sets each node's `prev` to the node before it. Rebuild, then recover the new `node` in Ghidra without looking at your old one.
- **What to check:** the new `calloc` size and the offsets of `next`, `prev` and the tag. In x64dbg, walk to the last node with `next`, then back to the head with `prev`, and read the letters in reverse. Example F in [Chapter 19](19-structs-arrays-and-pointers.md#example-f-a-doubly-linked-list) shows how `prev` and `next` look in code.

### Challenge 5: One archive for the whole block, applied to -O2 builds (★★★)

- **Goal:** build a `.gdt` that covers every type from Chapters 19 and 20, and use it on optimized code that has no helper functions left.
- **What to do:** Add `node` and `arrival` from `ex2.exe` to `warehouse.gdt`, next to `item`, and save it. From the `lab` folder, build optimized copies, for example `gcc -O2 -s -Wall ch19/ex1_inventory.c -o bin/ch19/ex1_o2.exe`. Do the same for `ch19/ex2_picklist.c` and `ch20/ex3_restock.c` (into `bin/ch20/ex3_o2.exe`). Import them into Ghidra, open `warehouse.gdt`, and apply the types.
- **What to check:** which helper functions still exist at `-O2`, and where their loops went. Find the stride of the catalog loop in `ex1_o2.exe` and the shelf loop in `ex3_o2.exe`. Confirm each program accepts the same answer as its `-O0` build. As a last check, parse [structs.h](../../lab/solutions/ch19/structs.h) with File → Parse C Source, as its header comment suggests, and compare it with your archive.

## Answer key

Try each exercise for at least 15 minutes before you look here. Offsets are for Windows x64 and don't depend on the compiler version; addresses do, so they're left out. The full recovered structs are in [lab/solutions/ch19/structs.h](../../lab/solutions/ch19/structs.h).

| Exercise | Hint | Answer |
| --- | --- | --- |
| 20.1 | Stop when `next` is 0 | 13 nodes; pick code `W4LK-TH3-L1ST` |
| 20.3 shelf | The shelf holds 6 pointers, the records array has 7 entries | Part `7007` has the biggest gap but isn't on the shelf; `7003` isn't tracked (flags 0) |
| 20.3 answer | The gap is `reorder - stock`, only for parts with flag 0x01 | Part `7002` ("valve"): reorder 15, stock 2, quantity `13` |
| Lab 20A | The vet visit removes one stop before the check | 8 stops; keeper code `21567849` ([walkthrough](../../lab/solutions/ch20/labs.md#lab-20a-the-zoos-feeding-rounds)) |
| Lab 20B | The last watch hands over to its relief, if it has one | Crew ID `4203` (Castillo), PIN `4754` ([walkthrough](../../lab/solutions/ch20/labs.md#lab-20b-the-starships-crew-records)) |

## Key takeaways

A study guide for this chapter. Read it before you move on, and come back to it when a later chapter builds on this one.

### What's important

- **The debugger confirms the layout.** Ghidra gives you the layout, and x64dbg shows the live values in it. If a field you named `stock` holds the number the program prints, your layout is right.
- **Some records exist only at runtime.** Heap nodes from `calloc` appear only while the program runs. In x64dbg you can read them and follow their pointers.
- **Sized reads.** A plain `[rax+4]` reads 8 bytes, so a small field picks up its neighbours. Match the prefix to the field size: `byte:`, `word:`, `dword:`.
- **Brackets read through pointers and nest.** `[rcx+8]` reads the 8-byte pointer at that offset, and `[[rcx+8]+8]` reads the one after it. Read nested brackets from the inside out.
- **Pointers are little-endian too.** The lowest byte comes first. A heap pointer usually has a few non-zero bytes then zeros; a pointer into the program ends with something like `7F 00 00`.
- **Write down offsets, not addresses.** Stack slots, heap blocks and, because of ASLR, the program's own addresses change between runs.
- **A type archive shares types between programs.** A `.gdt` file holds types outside any program. Applying one of its types copies it into the program, and the copy remembers its archive.
- **Changes flow only when you ask.** Commit to Archive sends a program's change to the archive, and Update from Archive brings it back. The program and the `.gdt` are saved separately.

### What's useful

- **Go to an expression in the dump.** Click in the dump, press Ctrl+G and type an address or expression, such as `rcx` or `[rcx+8]`. Ctrl+G with `rcx` again takes you back to the list head.
- **Follow in Dump.** Right-click a register that holds an address → Follow in Dump. Right-click the dump to show it as bytes, 16-bit or 32-bit integers, or addresses.
- **The Watch view.** In the Watch 1 tab, right-click → Add and enter a sized read, such as `word:[[rbp-0x10]+4]`. It updates every time the program pauses.
- **A walk table.** When you follow a list, note node number, address, key and letter for each node. It keeps you from getting lost and checks your reading of the code.
- **Create or open an archive.** The arrow menu at the top right of the Data Type Manager has New File Archive and Open File Archive. Keep `warehouse.gdt` in the kit's `projects` folder so it moves with the kit.
- **Save after every archive change.** Drag a type onto the archive, or commit to it, then right-click the archive → Save Archive. A `.gdt` that was never saved opens empty.
- **Recover a shared type where it is plainest.** When two programs share a record, start in the one that prints or uses most of it. Then carry it to the harder program through the archive.
- **When Commit to Archive is missing.** That copy was built fresh in the program and isn't linked. Delete it, apply the type from the archive again, and edit that copy.

### The context

This chapter takes the layouts from [Chapter 19](19-structs-arrays-and-pointers.md) into the debugger, using the x64dbg skills and address conversion from [Chapter 8](08-first-steps-in-x64dbg.md). ASLR comes from [Chapter 6](06-a-program-in-memory.md) and little-endian values from [Chapter 3](03-numbers-bytes-and-text.md). In real work a debugger confirms what static analysis guessed, and programs from one code base share headers, so a type recovered once should be rebuilt only once. [Chapter 21](21-bit-flags-enums-and-equates.md) adds an enum to the archive in its extra credit. The command sequences from this chapter's challenges grow into x64dbg scripts in Chapter 28, on the debugger in depth.

**If you remember one thing:** check a recovered layout against live memory, then save it in a type archive so every program that shares it can use it.

Next: [Chapter 21: Bit flags, enums and equates](21-bit-flags-enums-and-equates.md)
