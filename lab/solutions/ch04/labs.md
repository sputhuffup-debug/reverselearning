# Chapter 4 labs: walkthroughs

SPOILERS for the [Labs](../../../docs/chapters/04-registers-flags-and-jumps.md#labs) in Chapter 4. Try each lab first.

Addresses and offsets below come from a MinGW GCC 13 build at `-O0`. They are representative, not guaranteed: the kit's GCC may place the strings and the code at other addresses, and may pick other stack offsets. The compares and the kinds of jump stay the same.

## Lab 4A: The elevator that goes below zero

**Answer:** any negative floor, such as `-1`, unlocks the service shaft. The first check is signed and lets every negative number through; the second is unsigned and sees a negative number as a huge one.

**Step by step**

1. Run it with `5`, `12`, `13` and `abc`. Floors 0 to 12 print "Doors closing. Going to floor N.", 13 prints "Floor out of range." and `abc` prints "Please type a floor number.".
2. Dump the strings: `objdump -s -j .rdata bin/ch04/elevator.exe | head -12`. In the GCC 13 build, "Floor out of range." starts at `0x14000904d` and "Maintenance mode: service shaft unlocked." at `0x140009068`.
3. Save the disassembly and search for the first string:

   ```bash
   objdump -d -M intel bin/ch04/elevator.exe > ~/scratch/elevator.dis
   grep -B4 -A16 "# 0x14000904d" ~/scratch/elevator.dis
   ```

   ```
   140001592:	83 7d fc 0c          	cmp    DWORD PTR [rbp-0x4],0xc
   140001596:	7e 16                	jle    0x1400015ae
   140001598:	48 8d 05 ae 7a 00 00 	lea    rax,[rip+0x7aae]        # 0x14000904d
   14000159f:	48 89 c1             	mov    rcx,rax
   1400015a2:	e8 e9 65 00 00       	call   0x140007b90
   1400015a7:	b8 01 00 00 00       	mov    eax,0x1
   1400015ac:	eb 37                	jmp    0x1400015e5
   1400015ae:	8b 45 fc             	mov    eax,DWORD PTR [rbp-0x4]
   1400015b1:	83 f8 0c             	cmp    eax,0xc
   1400015b4:	76 16                	jbe    0x1400015cc
   1400015b6:	48 8d 05 ab 7a 00 00 	lea    rax,[rip+0x7aab]        # 0x140009068
   1400015bd:	48 89 c1             	mov    rcx,rax
   1400015c0:	e8 cb 65 00 00       	call   0x140007b90
   1400015c5:	b8 00 00 00 00       	mov    eax,0x0
   1400015ca:	eb 19                	jmp    0x1400015e5
   1400015cc:	8b 45 fc             	mov    eax,DWORD PTR [rbp-0x4]
   ...                                                                 ; "Doors closing..."
   ```

4. Read the two decisions. The floor lives at `[rbp-0x4]`, and both compares use `0xc` (12).
   - `cmp DWORD PTR [rbp-0x4],0xc` then `jle` at `0x140001596`: **signed**. It jumps past "Floor out of range." when floor <= 12, read as a signed `int`.
   - `cmp eax,0xc` then `jbe` at `0x1400015b4`: **unsigned**. It jumps past the maintenance message, to "Doors closing", when floor <= 12, read as unsigned. It falls through to "Maintenance mode" when the floor is above 12 as an unsigned number.
5. Work out three inputs:

   | Input | EAX as hex | Flags after `cmp ..., 0xc` | `jle` (SF ≠ OF or ZF) | `jbe` (CF or ZF) | Message |
   | --- | --- | --- | --- | --- | --- |
   | 5 | `0x00000005` | ZF 0, SF 1, CF 1, OF 0 | taken | taken | Doors closing. Going to floor 5. |
   | 13 | `0x0000000D` | ZF 0, SF 0, CF 0, OF 0 | not taken | (not reached) | Floor out of range. |
   | -1 | `0xFFFFFFFF` | ZF 0, SF 1, CF 0, OF 0 | taken: -1 <= 12 | not taken: 4,294,967,295 is above 12 | Maintenance mode |

   Every negative floor behaves like -1: SF is 1 and OF is 0 for the signed check, and CF is 0 because the unsigned value is far above 12.
6. Run `echo -1 | ./bin/ch04/elevator.exe` to confirm.

**The fix:** use one kind of compare for both ends, such as `if (floor < 0 || floor > 12)`, or a single unsigned compare `if ((unsigned)floor > 12)` before anything else. That one unsigned check refuses negative floors, because they become huge numbers.

**What this teaches:** the same constant can be compared twice with different meanings. The jump's name, not the constant, tells you whether `0xFFFFFFFF` is -1 or 4,294,967,295. Predicting the flags for an input you choose is how you find inputs the programmer never meant to accept.

## Lab 4B: The toll tag that pays nothing

**Answer:**

| Tag codes (hex) | Credit the program sees | Result |
| --- | --- | --- |
| `00000000` to `0000015d` | 0 to 349 | Insufficient credit |
| `0000015e` to `7fffffff` | 350 to 2,147,483,647 | Toll paid |
| `80000000` to `ffffff00` | -2,147,483,648 to -256 | Insufficient credit |
| `ffffff01` to `ffffffff` | -255 to -1 | Staff tag. Barrier open. (no toll taken) |

Any tag from `ffffff01` to `ffffffff` opens the barrier for free. Codes right outside the ranges, such as `15d`, `80000000` and `ffffff00`, are refused.

**Step by step**

1. Run it with `15e`, `1`, and `ffffffff`. The last prints "Staff tag. Barrier open." even though no toll is paid.
2. Find "Staff tag. Barrier open." in `.rdata` (`0x14000906f` in the GCC 13 build), save the disassembly and `grep -B4 -A24` for that address:

   ```
   140001592:	81 7d fc 00 ff ff ff 	cmp    DWORD PTR [rbp-0x4],0xffffff00
   140001599:	76 16                	jbe    0x1400015b1
   14000159b:	48 8d 05 cd 7a 00 00 	lea    rax,[rip+0x7acd]        # 0x14000906f   "Staff tag..."
   ...
   1400015b1:	8b 45 fc             	mov    eax,DWORD PTR [rbp-0x4]
   1400015b4:	89 45 f8             	mov    DWORD PTR [rbp-0x8],eax
   1400015b7:	81 7d f8 5d 01 00 00 	cmp    DWORD PTR [rbp-0x8],0x15d
   1400015be:	7f 1b                	jg     0x1400015db
   1400015c0:	...                                                    ; "Insufficient credit: %d cents..."
   1400015db:	8b 45 f8             	mov    eax,DWORD PTR [rbp-0x8]
   1400015de:	2d 5e 01 00 00       	sub    eax,0x15e                ; credit - 350
   1400015e5:	...                                                    ; "Toll paid. Credit left: %d cents..."
   ```

3. The first check: `cmp tag, 0xffffff00` then `jbe` is **unsigned**. It skips the staff message when tag <= `0xFFFFFF00`. So the staff message runs for the 255 codes `0xFFFFFF01` to `0xFFFFFFFF`.
4. The program copies the tag into a second local, the credit, at `[rbp-0x8]`. The second check: `cmp credit, 0x15d` then `jg` is **signed**. `0x15d` is 349, so it jumps to "Toll paid" when credit > 349, that is credit >= 350. The `sub eax,0x15e` there takes the 350-cent toll.
5. Read the codes as signed numbers. `0x80000000` to `0xFFFFFFFF` have the top bit set, so they are negative: `0x80000000` is -2,147,483,648 and `0xFFFFFF00` is -256. They fail the `jg`. The staff codes are negative too (-255 to -1), but the first check catches them before the credit check.
6. Confirm the edges: `ffffff01` opens the barrier, `ffffff00` prints "Insufficient credit: -256 cents.", `15e` prints "Toll paid. Credit left: 0 cents." and `15d` is refused.

**What this teaches:** a value can be compared as unsigned in one place and as signed in the next. Listing the ranges an input passes, edge by edge, is more reliable than trying values. Watch for compares one off from the number in the source: GCC often writes `>= 350` as `> 349`.
