# Chapter 16 labs: walkthroughs

SPOILERS for the [Labs](../../../docs/chapters/16-recursion.md#labs) of [Chapter 16: Recursion](../../../docs/chapters/16-recursion.md). Try each lab first.

Addresses and registers are from our build with MinGW-w64 GCC 13 at `-O0 -s -Wall`. Your compiler may choose other registers or block order; the shapes and constants should match.

## Lab 16A: The origami fold counter

**Answer:** `2339`. The crane has 11 folds, and `creases(11)` is 2339.

```text
> origami.exe
Paper crane: 11 folds.
How many creases will the unfolded sheet show? 2339
Perfect crane! The fold counter agrees.
```

### The path

1. **Find `main`.** Defined Strings has "The fold counter disagrees. Unfold and count again." Its one reference is in `main`.
2. **The number of folds.** `main` starts with `mov dword ptr [rbp-0x4], 0xb`: a local set to 11. It is printed with "Paper crane: %d folds." and later passed to the recursive function.
3. **The compare.** Your line goes through `fgets`, `strcspn` and `atoi`. The result is kept in EBX while `main` calls a function with ECX = 11. Then `cmp ebx, eax` and `jne` pick the failure message. So the answer is whatever that function returns for 11.
4. **The base case.** Rename the function `creases`. It saves ECX at `[rbp+0x10]`, then:

   ```nasm
   cmp  dword ptr [rbp+0x10], 0
   jg   .Lrecurse
   mov  eax, 0                    ; base case: n <= 0 returns 0
   jmp  .Lend
   ```

5. **The self-call.** `n - 1` goes into ECX and `call creases` follows. Right after it, `lea r8d, [rax+rax]` keeps twice the result in R8D.
6. **The extra term.** The code reloads `n`, multiplies by `0x55555556`, keeps the high half and fixes the sign: that is `n / 3`. Then `add eax, eax; add eax, edx` makes `(n / 3) * 3`, and `sub ecx, eax` leaves `n % 3`. If that is zero, EAX is 2, otherwise 1. `add eax, r8d` adds the doubled result.
7. **Write it as C.**

   ```c
   int creases(int n) {
       if (n <= 0) return 0;
       return 2 * creases(n - 1) + (n % 3 == 0 ? 2 : 1);
   }
   ```

8. **Check by hand.** `creases(1)` = 0 + 1 = 1, `creases(2)` = 2 + 1 = 3, `creases(3)` = 6 + 2 = 8.
9. **Compute it.**

   ```python
   def creases(n):
       return 0 if n <= 0 else 2 * creases(n - 1) + (2 if n % 3 == 0 else 1)
   print(creases(11))   # 2339
   ```

The values for 1 to 11 folds are 1, 3, 8, 17, 35, 72, 145, 291, 584, 1169 and 2339.

**In the decompiler.** When you open it again, Ghidra shows the same rule. Representative output keeps `n % 3` as a `%`, and the choice between 1 and 2 as an `if` or a `?:`.

### What this teaches

The three passes from the chapter work on any recursive function: base case, what each self-call receives, how the results are combined. This one has a single self-call, and its result is kept in a register instead of a local. A division by a constant hides in the combining step, so the Chapter 15 pattern comes back here.

## Lab 16B: The family-tree explorer

**Answer:** the founder is `hollis`, and the lineage score is `33`.

```text
> family.exe
Family member: hollis
Lineage score: 33
The family archive opens. Welcome, keeper of the line.
```

### The path

1. **Find `main`** from "The archive stays sealed." It reads a name, calls a lookup function, and then compares the index it returns with a global: `mov eax, dword ptr [rip+...]` then `cmp dword ptr [rbp-0x4], eax`. A wrong index prints "The archive opens only for the founder of the line."
2. **The lookup.** It loops over a table of 12 pointers in `.data` with a scale of 8, calling `strcmp` on each. Make the table an array of `char *` and rename it `names`. The names are `anwen`, `bartholomew`, `cressida`, `dorian`, `elowen`, `fennick`, `gwendolyn`, `hollis`, `isolde`, `jasper`, `kestrel` and `linnea`.
3. **The founder.** The global compared with the index holds 7, in `.data`. Index 7 is `hollis`.
4. **The score.** `main` then calls a function with ECX = the index and EDX = 0, and compares the result with your number from `atoi`. Rename it `lineage`.
5. **Read `lineage`.** It sets a local to `generation + 1`. Then it reads one global `int` table at `[person*4]` into a second local, and loops while that local is not `-1` (`cmp dword ptr [rbp-0x8], 0xffffffff`). In the body it calls itself with the child and `generation + 1`, adds the result to the total, and reads the next child from a second table. Rename the tables `first_child` and `next_sibling`.

   ```c
   int lineage(int person, int generation) {
       int total = generation + 1;
       for (int c = first_child[person]; c != -1; c = next_sibling[c])
           total += lineage(c, generation + 1);
       return total;
   }
   ```

6. **The tables.** Make each one an array of 12 `int`s:

   | Index | Name | `first_child` | `next_sibling` |
   | --- | --- | --- | --- |
   | 0 | anwen | 4 | 10 |
   | 1 | bartholomew | -1 | 8 |
   | 2 | cressida | 1 | 0 |
   | 3 | dorian | -1 | -1 |
   | 4 | elowen | 9 | 3 |
   | 5 | fennick | -1 | -1 |
   | 6 | gwendolyn | 11 | 5 |
   | 7 | hollis | 2 | -1 |
   | 8 | isolde | -1 | 6 |
   | 9 | jasper | -1 | -1 |
   | 10 | kestrel | -1 | -1 |
   | 11 | linnea | -1 | -1 |

7. **Draw the tree.** Start at `hollis` and follow `first_child`, then `next_sibling` along each row of children:

   ```text
   hollis               generation 0, scores 1
     cressida           generation 1, scores 2
       bartholomew      generation 2, scores 3
       isolde           generation 2, scores 3
       gwendolyn        generation 2, scores 3
         linnea         generation 3, scores 4
       fennick          generation 2, scores 3
     anwen              generation 1, scores 2
       elowen           generation 2, scores 3
         jasper         generation 3, scores 4
       dorian           generation 2, scores 3
     kestrel            generation 1, scores 2
   ```

8. **Add it up.** 1 + 3 × 2 + 6 × 3 + 2 × 4 = 1 + 6 + 18 + 8 = 33. Every person is in the tree once.

   ```python
   first_child  = [4, -1, 1, -1, 9, -1, 11, 2, -1, -1, -1, -1]
   next_sibling = [10, 8, 0, -1, 3, -1, 5, -1, 6, -1, -1, -1]
   def lineage(p, g):
       total, c = g + 1, first_child[p]
       while c != -1:
           total += lineage(c, g + 1)
           c = next_sibling[c]
       return total
   print(lineage(7, 0))   # 33
   ```

**Common mistakes.** Scoring `anwen`, index 0, instead of the founder gives 8. Forgetting the `+1` gives a score of 21, the sum of the generations alone.

### What this teaches

A tree does not need pointers: two `int` tables can hold it, and a recursive function with a loop walks it. The founder check is a global compared with an index, the kind of value Chapter 17 looks at next. Drawing the tree first turns the recursion into a sum you can check by hand.
