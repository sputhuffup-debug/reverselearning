# Chapter 20 labs: walkthroughs

SPOILERS for the two labs in [Chapter 20](../../../docs/chapters/20-structs-in-x64dbg-and-type-archives.md#labs). Try each lab first. Offsets are for Windows x64 and don't depend on the compiler; addresses and the exact instructions are representative of MinGW GCC at `-O0` and can differ on your build.

## Lab 20A: The zoo's feeding rounds

**Answer:** keeper code `21567849`.

**The path.**

1. Run `zoo.exe`: "Feeding rounds: 8 stops today." So the list you check must have 8 nodes.
2. In Ghidra, "Wrong keeper code." leads to `main`. Before the prompt, `main` runs a loop that calls `calloc(1, 0x18)`, fills the node and calls a function with `&head` and the node (`add_feeding`). After the loop it calls a second function with `&head` and the number 9 (`vet_hold`), then counts the nodes and prints the count. After `fgets` it calls a function with `head` and your line: `check_code`.
3. `check_code` loads `byte ptr [rax+0x2]`, compares it with your character minus `'0'`, and moves on with `mov rax, qword ptr [rax+0x10]`. So the portion is at 0x02 and `next` at 0x10.
   `add_feeding` compares the 2-byte field at 0x00 (`cmp dx, ax`): the list is sorted by that field, the time. `vet_hold` compares `byte ptr [rax+0x3]` with 9: the pen.
4. The node, 0x18 bytes: `ushort time` 0x00, `byte portion` 0x02, `byte pen` 0x03, `char animal[12]` 0x04, `feeding *next` 0x10.
5. In x64dbg, break on the call to `check_code` and press Ctrl+G `rcx` in the dump. Watches such as `word:[rcx]`, `byte:[rcx+2]` and the `next` expression `[rcx+0x10]` give each row; then Ctrl+G `[rcx+0x10]`, `[[rcx+0x10]+0x10]` and so on.

| Stop | Time | Animal | Pen | Portion |
| --- | --- | --- | --- | --- |
| 1 | 815 | otter | 1 | 2 |
| 2 | 930 | penguin | 2 | 1 |
| 3 | 1015 | flamingo | 4 | 5 |
| 4 | 1100 | giraffe | 5 | 6 |
| 5 | 1245 | tortoise | 6 | 7 |
| 6 | 1330 | red panda | 8 | 8 |
| 7 | 1430 | tapir | 3 | 4 |
| 8 | 1715 | lemur | 7 | 9 |

The capybara (1600, pen 9, portion 3) was in the list until `vet_hold` freed its node; that is why the program says 8 stops and not 9. Reading the table in `.data` statically gives the trap code `215678439`, and the raw table order gives `42617598`.

**Static route, for comparison.** The table in `.data` holds 16-byte rows: time, an encoded portion, the pen and an encoded name. `main` XORs the portion with `time & 7` and each name byte with `0x40 + pen + position`. You can decode all nine rows by hand, sort them and drop pen 9, but the debugger hands you the finished list.

**What this teaches:** a debugger shows the data structure as the program uses it, after every runtime change. When static reading and the live list disagree, the live list at the point of the check wins.

## Lab 20B: The starship's crew records

**Answer:** crew ID `4203` (Castillo), PIN `4754`.

**The path.**

1. In `roster.exe`, "No crew member with that ID." leads to `main`. It calls a search function with an address in `.data`, the count 5 and your ID, then a print function with the record it returns. The search loop's stride is 0x28, so a record is 40 bytes.
2. The print function reads every field it prints. With the `printf` format strings beside it, the layout is:

   | Offset | Field | Size | Evidence |
   | --- | --- | --- | --- |
   | 0x00 | `id` | 4 | compared with your ID in the search |
   | 0x04 | `rank` | 1 | `switch` on 'C', 'O', 'E' picks the rank name |
   | 0x05 | `deck` | 1 | `movzx`, printed with `%u` |
   | 0x06 | `clearance` | 2 | `movsx` of a word, printed with `%d` |
   | 0x08 | `name` | 12 | printed with `%s`; the next field starts at 0x18 |
   | 0x18 | `relief` | 8 | a pointer to another record; its `name` is printed after "Relief:" |
   | 0x20 | `shifts` | 4 | printed with `%d` |
   | 0x24 | (unused in `roster`) | 4 | the stride says 0x28; leave it undefined |

3. Create `starship.gdt` (Data Type Manager arrow menu → New File Archive), drag `crew` onto it and save it. Apply `crew[5]` to the table and check the names and relief pointers look right.
4. In `airlock.exe`, open `starship.gdt` and find `main` from "Override refused.". The first call passes an address in `.data` and the count 6: an array of 6 pointers into the crew table (the duty board). Apply `crew *[6]` there and `crew[8]` to the records it points into.
5. The called function (`plan_watch`) skips members whose `clearance` (0x06) is less than 3, calls `calloc(1, 0x18)`, and stores the member at 0x00, an hour at 0x08 and inserts by hour with `next` at 0x10. Build a second record `watch { crew *member; int hour; watch *next; }`. The hour is `(shifts * 5 + deck) % 24`.
6. `main` walks to the last node, takes its `member`, and replaces it with `member->relief` when that is not null. It then compares your ID with `id`, and your PIN with the 2-byte field at 0x24 XORed with `clearance`. Add `ushort pin` at 0x24 under `airlock.exe`, Commit to Archive, and save `starship.gdt`.
7. The watch, in order: Brandt (4202, hour 1), Dubois (4204, hour 3), Eriksen (4205, hour 18), Farouk (4206, hour 21). Hollis and Castillo are on the duty board but have clearance 1 and 2. In x64dbg, break after `plan_watch` returns and walk RAX with `[rax+0x10]`; the hours are `dword:[rax+8]`.
8. Farouk holds the last watch, and his `relief` points at Castillo (4203). Castillo's `pin` is 0x1290 and her clearance is 2, so the PIN is 0x1290 ^ 2 = 0x1292 = `4754`.

**Traps:** Farouk himself (`4206`, 0x77A2 ^ 3 = `30625`) is refused, because the relief takes over. Typing the stored `pin` (4752) without the XOR is refused too.

**What this teaches:** a shared record is cheapest to recover where it is used most plainly. The archive then carries it into the harder program, and the one new field goes back into the archive for the next program that needs it.
