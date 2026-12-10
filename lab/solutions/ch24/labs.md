# Chapter 24 labs: walkthroughs

SPOILERS for the two labs in [Chapter 24](../../../docs/chapters/24-cpp-reversing.md#labs). Try each lab first. Offsets, sizes and vtable slots are fixed by the C++ ABI; the instructions quoted are representative of MinGW GCC at `-O0` and can differ on your build.

## Lab 24A: The arcade's prize counter

**Answer:** shelf `3`, quantity `10` ("Prize claimed: 10 x kite.").

**The path.**

1. `strings -n 4 prizes.exe | grep -E '^[0-9]+[A-Z]'` lists `5Prize`, `6Gadget`, `5Plush`, `8CandyJar` and `4Kite`. In Ghidra each name's XREF leads to a typeinfo; the four derived ones point to `Prize`'s typeinfo as their base. Each typeinfo's XREF leads to a vtable, and each vtable + 0x10 is stored by one constructor.
2. "Prize claimed:" leads to `main`. It creates a 24-byte local (`std::vector<Prize *>`), then four times: `operator new(0x30)`, a constructor on the result, and `push_back`. The constructors run in the order Gadget, Plush, CandyJar, Kite, so those are shelf positions 0 to 3.
3. Each constructor calls the base constructor with a label and a number: the number goes to offset 0x28. They are 3, 6, 30 and 12: the stock. `main` checks your position against the vector's size, then your quantity against the stock at `[obj+0x28]` ("Out of stock."), then calls slot 2 (+0x10) with your quantity and compares the result with `0x3e8` (1000).
4. The four slot-2 functions:

   | Shelf | Class | Formula | Notes |
   | --- | --- | --- | --- |
   | 0 | `Gadget` | `350 * qty + 60` | an `imul` by 0x15e and an `add` of 0x3c |
   | 1 | `Plush` | `125 * qty` | |
   | 2 | `CandyJar` | `40 * qty - (qty / 5) * 25` | `40 * qty` as shifts and an add; the division by 5 as a multiply by `0x66666667`, `sar` and a sign fix ([Chapter 11](../../../docs/chapters/11-optimized-code.md)) |
   | 3 | `Kite` | `90 * qty + 100` | |

5. Solve each for 1000. Gadget: 940 / 350 is not whole. Plush: 8, but the stock is 6, so "Out of stock.". CandyJar: no quantity from 1 to 30 gives exactly 1000 (28 gives 995, 29 gives 1035). Kite: 900 / 90 = 10, and the stock is 12.

**Traps:** shelf 1 with 8 passes the price but not the stock check, which comes first. Counting shelf positions from 1 gives the wrong class.

**What this teaches:** the vector's order comes from the order of the constructor calls in `main`, and which formula belongs to which position needs the vtables; the formulas alone don't say.

## Lab 24B: The parcel locker wall

**Answer:** locker `4`, code `C5839`.

**The path.**

1. The class names are `6Locker`, `11SmallLocker`, `10ColdLocker` and `14OversizeLocker`, plus `16TemperatureAlarm`, which has a typeinfo but no vtable: it is only thrown.
2. `main` builds five lockers with `operator new(0x30)` and a constructor each. Each constructor passes a number and a PIN string to `Locker`'s constructor, which stores the number at 0x08 and builds a `std::string` at 0x10. In order: SmallLocker 1 "2741", OversizeLocker 2 "8806", ColdLocker 3 "1957", ColdLocker 4 "5839", SmallLocker 5 "4410". Locker 4 is a `ColdLocker`: its constructor stores the cold locker's vtable.
3. `main` refuses any locker number but 4, reads your code into a `std::string`, and walks the vector: for the locker whose number (offset 0x08) matches, it calls slot 2 (+0x10), `open(code)`.
4. The three `open` functions:
   - `SmallLocker`: the code's length must be 4 (`size()`), then it calls `Locker::open` directly.
   - `OversizeLocker`: builds `pin + "-" + to_string(number * 3)` and compares it with the code.
   - `ColdLocker`: if the code is empty or its first character isn't `0x43` (`C`), it allocates a 4-byte exception, stores its locker number in it, and calls `__cxa_throw` with `TemperatureAlarm`'s typeinfo. Otherwise it calls `substr(1)` and passes the rest to `Locker::open` with a direct `call`, not through the vtable.
5. `Locker::open` compares the code with the PIN at offset 0x10. So locker 4 needs `C` followed by its PIN: `C5839`.
6. The handler in `main` for `TemperatureAlarm` prints "Temperature alarm on locker %d" and exits with 3. Typing the PIN alone, `5839`, lands there.

**Traps:** the PIN without the prefix sets off the alarm; locker 3's PIN with the prefix (`C1957`) is the wrong locker's PIN.

**What this teaches:** a derived class can change its input and call the base class's version directly. A direct call to a function that is also in a vtable is the C++ for `Base::method(...)`. An exception can be a normal outcome that the program reports, so read the handlers too.
