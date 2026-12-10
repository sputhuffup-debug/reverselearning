# Chapter 24 extra credit: hints and expected results

SPOILERS for the challenges in [Beyond this chapter](../../../docs/chapters/24-cpp-reversing.md#beyond-this-chapter). Finish Exercise 24.2 first.

## Challenge 1: Let Ghidra recover the classes (★)

**Hints**

- Run it on a fresh import that has been auto-analyzed, so your own labels don't mix with its results. Window → Script Manager, filter for `RecoverClasses`.
- It writes a lot to the console. Read the summary at the end, then look in the Data Type Manager (a folder per class) and the Symbol Tree.

**Expected results**

The script's output depends on the Ghidra version. Expect it to find the four classes from their RTTI, name the vtables and typeinfos, and create a structure per class with a vtable pointer. It may name the functions by their slot (such as `vfunction_2`) rather than `read`, and members as `undefined` fields: those names are yours to give. Typical misses are the type of `name_` (it doesn't know it is a `std::string`) and the exception type `SensorFault`, which has no vtable.

## Challenge 2: The same program at -O2 (★★)

**Hints**

- `g++ -O2 -s -static ex1_sensors.cpp -o ex1o2.exe` in your scratch folder.
- The typeinfo names are still there; start from them, as in Exercise 24.2.

**Expected results**

Most of the `std::vector` calls are inlined: `size()` becomes a subtraction and a shift, `operator[]` an indexed load, and `push_back` may be partly inlined, with a call to the library only when the vector grows. The constructors are usually inlined into `main` too, so the vtable stores (`mov qword ptr [rax], <vtable+0x10>`) appear directly after each `operator new`. The virtual call stays, because the compiler can't know the type of each element, but becomes a single `call qword ptr [rax+0x10]`. GCC may also devirtualize a call it can prove: a direct call to one `read` guarded by a compare of the vtable pointer.

## Challenge 3: Add a class (★★★)

**Hints**

- For example `class Anemometer : public Sensor { ... const char *unit() const override { return "knots"; } };` doesn't compile, because `read` is pure virtual in `Sensor`: derive from `Thermometer` instead, which has a `read`.
- Predict the base pointer in the typeinfo before you look: it is the direct base class, not `Sensor`.

**Expected results**

For `class Anemometer : public Thermometer` that overrides only `unit`: the vtable has D1 and D0 of `Anemometer`, slot 2 points to `Thermometer::read` (the same address as in `Thermometer`'s vtable), and slot 3 to `Anemometer::unit`. Its typeinfo is a `__si_class_type_info` whose base is `Thermometer`'s typeinfo, whose base is `Sensor`'s. Its constructor calls `Thermometer`'s constructor, which calls `Sensor`'s; three vtable stores happen in a row, and the last one wins.
