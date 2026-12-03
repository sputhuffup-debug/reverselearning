# Chapter 5 labs: walkthroughs

SPOILERS for the [Labs](../../../docs/chapters/05-reading-assembly.md#labs) in Chapter 5. Try each lab first.

Addresses and offsets below come from a MinGW GCC 13 build at `-O0`. They are representative, not guaranteed: the kit's GCC may use other addresses, stack offsets or instruction choices for the same arithmetic. Check each step with one input if yours differs.

## Lab 5A: The pizza oven's bake timer

**Answer:** the bake time is

```c
int bake_seconds(int diameter, int toppings) {
    int secs = diameter * 5 + 90;
    for (int i = 1; i <= toppings; i++)
        secs += i * 15;
    if (secs > 600)
        secs = 600;
    return secs;
}
```

A 30 cm pizza with 4 toppings needs `390` seconds. A 40 cm pizza with 8 toppings works out to 830, which the cap turns into `600`.

**Step by step**

1. Save the listing (`objdump -d -M intel bin/ch05/oven.exe > ~/scratch/oven.dis`) and find `main` from "Corner Slice brick oven." in `.rdata`, as in Exercise 5.5. In the GCC 13 build `main` starts at `0x1400015e2`.
2. `main` calls `0x1400014d4` three times, each with a prompt in RCX and the address of a local in RDX (`[rbp-0x4]`, `[rbp-0x8]`, `[rbp-0xc]`). That helper prints the prompt and reads a number into the local. Between the calls, `cmp eax,0x13` / `jle` and `cmp eax,0x28` / `jle` check the diameter is 20 to 40, and `test eax,eax` / `js` and `cmp eax,0x8` / `jle` check the toppings are 0 to 8.
3. Then:

   ```
   1400016a1:	mov    edx,DWORD PTR [rbp-0x8]     ; 2nd argument: toppings
   1400016a4:	mov    eax,DWORD PTR [rbp-0x4]
   1400016a7:	mov    ecx,eax                     ; 1st argument: diameter
   1400016a9:	call   0x140001589                 ; bake_seconds(diameter, toppings)
   1400016ae:	mov    edx,eax
   1400016b0:	mov    eax,DWORD PTR [rbp-0xc]     ; the time you typed
   1400016b3:	cmp    edx,eax
   1400016b5:	jne    0x1400016d2                 ; differ: "Wrong bake time."
   ```

4. Print the function with `grep -A30 "^   140001589:" ~/scratch/oven.dis`:

   ```
   140001591:	mov    DWORD PTR [rbp+0x10],ecx    ; diameter
   140001594:	mov    DWORD PTR [rbp+0x18],edx    ; toppings
   140001597:	mov    edx,DWORD PTR [rbp+0x10]
   14000159a:	mov    eax,edx
   14000159c:	shl    eax,0x2                     ; diameter * 4
   14000159f:	add    eax,edx                     ; + diameter = diameter * 5
   1400015a1:	add    eax,0x5a                    ; + 90
   1400015a4:	mov    DWORD PTR [rbp-0x4],eax     ; secs = diameter * 5 + 90
   1400015a7:	mov    DWORD PTR [rbp-0x8],0x1     ; i = 1
   1400015ae:	jmp    0x1400015c1                 ; go to the test first
   1400015b0:	mov    edx,DWORD PTR [rbp-0x8]
   1400015b3:	mov    eax,edx
   1400015b5:	shl    eax,0x4                     ; i * 16
   1400015b8:	sub    eax,edx                     ; - i = i * 15
   1400015ba:	add    DWORD PTR [rbp-0x4],eax     ; secs += i * 15
   1400015bd:	add    DWORD PTR [rbp-0x8],0x1     ; i++
   1400015c1:	mov    eax,DWORD PTR [rbp-0x8]
   1400015c4:	cmp    eax,DWORD PTR [rbp+0x18]    ; i <= toppings?
   1400015c7:	jle    0x1400015b0                 ; yes: loop again
   1400015c9:	cmp    DWORD PTR [rbp-0x4],0x258   ; secs > 600?
   1400015d0:	jle    0x1400015d9
   1400015d2:	mov    DWORD PTR [rbp-0x4],0x258   ; secs = 600
   1400015d9:	mov    eax,DWORD PTR [rbp-0x4]     ; return secs
   ```

5. Trace a small input first. For 20 cm and 1 topping: secs = 20 × 5 + 90 = 190; the loop runs once with i = 1 and adds 15, so secs = 205; i becomes 2, which is not <= 1, so the loop ends; 205 is not above 600, so the function returns 205.
6. For 30 and 4: 240 + 15 + 30 + 45 + 60 = 390. For 40 and 8: 290 + 15 × (1 + 2 + ... + 8) = 290 + 540 = 830, capped to 600.

**What this teaches:** GCC builds small multiplications from a shift and an add or subtract, even at `-O0`. A `-O0` function reads well once each `[rbp±N]` slot has a name. Tracing one small input catches mistakes before they reach the answer.

## Lab 5B: The robot vacuum's secret route

**Answer:** `HFCG`.

The rule: the route is exactly 4 characters; each is a capital letter `A` to `H`; each zone's area is larger than the one before; and the four areas add up to 66. The zone areas are A 14, B 9, C 22, D 6, E 17, F 11, G 25, H 8. Only one set of four zones adds up to 66 (H 8, F 11, C 22, G 25), and "larger than the last" allows only one order of them.

**Step by step**

1. Find `main` from "RV-8 robot vacuum." `main` reads a line, cuts the newline, and calls one function with the buffer in RCX. `test eax,eax` / `je` after it picks "Route rejected." when it returns 0.
2. The function, at `0x1400014d4` in the GCC 13 build:

   ```
   1400014dc:	mov    QWORD PTR [rbp+0x10],rcx      ; route
   1400014e0:	mov    DWORD PTR [rbp-0x4],0x0       ; total = 0
   1400014e7:	mov    DWORD PTR [rbp-0x8],0x0       ; last = 0
   1400014f5:	call   0x140007c20                   ; strlen(route)
   1400014fa:	cmp    rax,0x4
   1400014fe:	je     0x14000150a                   ; length 4: go on
   140001500:	mov    eax,0x0                       ; else return 0
   14000150a:	mov    DWORD PTR [rbp-0xc],0x0       ; i = 0
   140001511:	jmp    0x140001586
   140001513:	mov    eax,DWORD PTR [rbp-0xc]
   140001516:	movsxd rdx,eax
   140001519:	mov    rax,QWORD PTR [rbp+0x10]
   14000151d:	add    rax,rdx
   140001520:	movzx  eax,BYTE PTR [rax]            ; route[i]
   140001523:	movsx  eax,al
   140001526:	sub    eax,0x41                      ; - 'A'
   140001529:	mov    DWORD PTR [rbp-0x10],eax      ; z = route[i] - 'A'
   14000152c:	cmp    DWORD PTR [rbp-0x10],0x0
   140001530:	js     0x140001538                   ; z < 0: return 0
   140001532:	cmp    DWORD PTR [rbp-0x10],0x7
   140001536:	jle    0x14000153f                   ; z <= 7: go on
   140001538:	mov    eax,0x0                       ; else return 0
   14000153f:	mov    eax,DWORD PTR [rbp-0x10]
   140001542:	cdqe
   140001544:	lea    rdx,[rax*4+0x0]               ; z * 4
   14000154c:	lea    rax,[rip+0x7aad]  # 0x140009000   ; the table
   140001553:	mov    eax,DWORD PTR [rdx+rax*1]     ; table[z]
   140001556:	cmp    DWORD PTR [rbp-0x8],eax
   140001559:	jl     0x140001562                   ; last < table[z]: go on
   14000155b:	mov    eax,0x0                       ; else return 0
   140001562:	...                                  ; the same load of table[z] again
   140001579:	mov    DWORD PTR [rbp-0x8],eax       ; last = table[z]
   14000157f:	add    DWORD PTR [rbp-0x4],eax       ; total += last
   140001582:	add    DWORD PTR [rbp-0xc],0x1       ; i++
   140001586:	cmp    DWORD PTR [rbp-0xc],0x3
   14000158a:	jle    0x140001513                   ; i <= 3: loop
   14000158c:	cmp    DWORD PTR [rbp-0x4],0x42      ; total == 66?
   140001590:	je     0x140001599                   ; yes: return 1
   ```

   You can't name the stub at `0x140007c20` yet (Chapter 6 shows how), but it takes the route and returns a 64-bit count that must be 4: a length.
3. The table is at `0x140009000`, the start of `.rdata`. The scale 4 says each entry is a dword:

   ```
   140009000 0e000000 09000000 16000000 06000000  ................
   140009010 11000000 0b000000 19000000 08000000  ................
   ```

   Read little-endian: 14, 9, 22, 6, 17, 11, 25, 8 for A to H.
4. Back to C:

   ```c
   static const int zone_area[8] = { 14, 9, 22, 6, 17, 11, 25, 8 };

   int route_ok(const char *route) {
       int total = 0, last = 0;
       if (strlen(route) != 4) return 0;
       for (int i = 0; i < 4; i++) {
           int z = route[i] - 'A';
           if (z < 0 || z > 7) return 0;
           if (zone_area[z] <= last) return 0;
           last = zone_area[z];
           total += last;
       }
       return total == 66;
   }
   ```

5. Find four different areas that add up to 66. Sorted, the areas are D 6, H 8, B 9, F 11, A 14, E 17, C 22, G 25. Trying the sets by hand, or with a few lines of Python and `itertools.combinations`, gives one set: 8 + 11 + 22 + 25. In increasing order that is `HFCG`.
6. Any other order of the same letters fails the `jl`: at some step the new area is not larger than `last`. `GCFH`, for example, fails at the second letter, because 22 is not larger than 25. Lower case fails the range check: `'h' - 'A'` is 39, above 7.

**What this teaches:** a `lea reg,[rip+...]` followed by `[base+index*4]` is an `int` array in `.rdata`; its values come from a dump, read little-endian. A trace with one row per loop pass turns a loop of jumps back into a `for` and its rule.
