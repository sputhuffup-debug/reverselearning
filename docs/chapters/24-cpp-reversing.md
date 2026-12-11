# Chapter 24: C++ reversing

Every program so far was written in C. A lot of Windows software is C++, and C++ leaves its own marks in the machine code: functions that receive a hidden pointer to an object, calls through tables of function pointers, names that look like line noise, and runtime type information that survives stripping. This chapter shows each mark, how it comes from the source, and how to turn it back into classes in Ghidra.

The method is the same as in every chapter since [Chapter 2](02-approaching-an-unknown-program.md). C++ only changes where the clues are: the class names sit in the RTTI, the virtual functions sit in the vtables, and the constructors tell you which object is which.

**Time:** about 3 hours (40 minutes reading, 2 hours 20 minutes hands-on), plus about 1 hour 40 minutes of [labs](#labs). **Before this chapter:** [Chapter 19](19-structs-arrays-and-pointers.md) (structs and pointers) and [Chapter 10](10-the-stack-and-calling-convention.md) (the calling convention). **Programs:** `lab/ch24`, built with `make ch24`.

## Why am I learning this?

C++ code looks strange at first: indirect calls such as `call qword ptr [rax+0x10]` where you expected a function name, and functions whose first argument is always the same kind of pointer. Behind both is an object. Once you can see the objects, a C++ program reads like the C programs before it, with structs and function pointers you can name.

The payoff is large. Games, browsers, office software and most Windows applications are C++. A stripped C++ program still carries the names of its classes in its RTTI, so you often learn more from it than from a stripped C program.

**New terms:** [class](../glossary.md#class), [object](../glossary.md#object), [this pointer](../glossary.md#this-pointer), [member function](../glossary.md#member-function), [constructor](../glossary.md#constructor), [destructor](../glossary.md#destructor), [inheritance](../glossary.md#inheritance), [virtual function](../glossary.md#virtual-function), [vtable](../glossary.md#vtable), [vtable pointer](../glossary.md#vtable-pointer), [RTTI](../glossary.md#rtti), [name mangling](../glossary.md#name-mangling), [template](../glossary.md#template), [exception](../glossary.md#exception)

By the end of this chapter you can:

1. Read a member function call and say which object it works on.
2. Recover a class hierarchy from a stripped program's RTTI and vtables, and build its classes in Ghidra.
3. Work out which function a virtual call reaches, statically in Ghidra and at runtime in x64dbg.
4. Recognize `new`, constructors, destructors, `std::string`, `std::vector` and a thrown exception in the machine code.

## Warm-up

Two questions on earlier chapters that this one builds on. Answer them from memory before you look anything up: the effort of recalling is what makes it stick, and a miss shows you what to look back at first. [How to study with this course](../how-to-study.md) explains why.

<details><summary>Quiz: What is the size of `struct { char a; double b; int c; }` on Windows x64, in bytes?</summary>

Answer: 24
Answer: 0x18

`a` at 0, then 7 bytes of padding so `b` starts at 8, `c` at 16, then 4 bytes of padding so the size is a multiple of 8: 24. C++ classes are laid out the same way. Look back: [Chapter 19](19-structs-arrays-and-pointers.md).

</details>

<details><summary>Quiz: What kind of call is `call qword ptr [rax]`?</summary>

- [x] An indirect call: the target is read from memory
- [ ] A direct call to the address in RAX
- [ ] A recursive call

The brackets mean the address is loaded from memory at RAX, like the indirect `jmp` of a jump table. Virtual calls in this chapter look like this. Look back: [Chapter 15](15-branches-loops-and-switches.md).

</details>

## Build the practice programs

This chapter's sources are in the repo's `lab/ch24` folder. They are C++ (`.cpp`), so `make` builds them with `g++` instead of `gcc`. As before, don't read them once they are built.

[**ex1\_sensors.cpp**](../../lab/ch24/ex1_sensors.cpp): a weather station that calibrates three sensors; it asks for three readings

The build makes it twice: `ex1.exe` stripped, as usual, and `ex1sym.exe` with its symbol names kept, for the first exercise. It also makes `prizes.exe` and `lockers.exe` for the [Labs](#labs).

In the Devkit shell, in the repo's `lab` folder, run:

```bash
make ch24     # builds bin/ch24/ex1.exe, ex1sym.exe, prizes.exe and lockers.exe
```

The C++ programs are built with `-static`, so the C++ runtime is linked into each program and it needs no extra DLL. That makes them larger than the C programs: about 200 KB stripped, with a few hundred functions from the C++ runtime that you will learn to set aside. Run `ex1` once with three wrong numbers; it says "Calibration failed.".

The listings in this chapter come from MinGW-w64 GCC 13. The kit's newer GCC chooses different registers and addresses, and sometimes a different order of instructions; the layouts of objects and vtables are fixed by the C++ ABI and stay the same.

## C++ objects in memory

**Understand.** A C++ class is a struct with functions attached. Its data members are laid out like a C struct's fields, in the order they are declared, with the same alignment rules as [Chapter 19](19-structs-arrays-and-pointers.md#structs). Its member functions are ordinary functions with one extra, hidden first argument: `this`, a pointer to the object they work on.

```cpp
class Barometer : public Sensor {        // Barometer inherits Sensor's members
public:
    int read(int raw) const override { return raw * scale_ - offset_; }
private:
    int scale_;
};
```

The compiler turns `read` into something like this C function:

```c
int Barometer_read(const Barometer *this, int raw) { return raw * this->scale_ - this->offset_; }
```

So on Windows x64, a member function receives `this` in RCX, and its first visible argument in RDX, its second in R8, as [Chapter 10](10-the-stack-and-calling-convention.md#the-windows-x64-calling-convention) taught. Every access to a member is `this` plus an offset.

**Inheritance** puts the base class's members first. A `Barometer` starts with everything a `Sensor` has, then adds `scale_`. That is why a `Barometer *` can be used wherever a `Sensor *` is expected: the `Sensor` part is at offset 0.

A class with **virtual functions** has one more, hidden member at offset 0: the **vtable pointer** (vptr), which the next section explains. This is the layout of a `Barometer` object from `ex1`:

```text
 offset  size  member                        from class
 0x00    8     vtable pointer                (hidden; Sensor has virtual functions)
 0x08    32    std::string name_             Sensor
 0x28    4     int offset_                   Sensor
 0x2c    4     int scale_                    Barometer
 total   0x30
```

`std::string` takes 32 bytes in GCC's library: a pointer to the characters, the length, and a 16-byte buffer that holds short strings in place (the "small string" buffer). A `std::vector` takes 24 bytes: pointers to its first element, one past its last element, and the end of its storage. You will see both often.

**Observe.** In `ex1sym.exe`, which keeps its names, `Barometer::read` is this, and Ghidra's decompiler shows it as the line below it:

```nasm
mov     qword ptr [rbp+0x10], rcx      ; this, saved in its home slot
mov     dword ptr [rbp+0x18], edx      ; raw
mov     rax, qword ptr [rbp+0x10]
mov     eax, dword ptr [rax+0x2c]      ; this->scale_
imul    eax, dword ptr [rbp+0x18]      ; * raw
mov     edx, eax
mov     rax, qword ptr [rbp+0x10]
mov     eax, dword ptr [rax+0x28]      ; this->offset_
sub     edx, eax
mov     eax, edx                        ; return raw * scale_ - offset_
```

```c
return *(int *)(this + 0x2c) * raw - *(int *)(this + 0x28);
```

Two loads through RCX at offsets 0x28 and 0x2c: that is a member function reading two members. In a stripped program the function has no name, but the shape is the same: RCX used as a base pointer, at small offsets, in a function that never sets it.

**Practice** is Exercise 24.1, with a prediction first. **Apply** is Exercise 24.2, on the stripped build.

<details><summary>Quiz: On Windows x64, where does a C++ member function receive `this`?</summary>

- [x] RCX
- [ ] RDX
- [ ] On the stack

`this` is a hidden first argument, so it takes the first slot: RCX. The visible arguments start in RDX.

</details>

## Names: mangling and demangling

C++ lets two functions share a name if their parameters differ, and lets classes and namespaces reuse names. The linker needs one unique name per function, so the compiler **mangles** each name: it encodes the class, the function and the parameter types into one string. GCC uses the Itanium C++ ABI's scheme, which MinGW follows:

| Mangled | Means |
| --- | --- |
| `_ZNK9Barometer4readEi` | `Barometer::read(int) const` |
| `_ZN9BarometerC1Eii` | `Barometer::Barometer(int, int)`, a constructor |
| `_ZN9BarometerD0Ev` | `Barometer::~Barometer()`, the deleting destructor |
| `_ZTV9Barometer` | the vtable for `Barometer` |
| `_ZTI9Barometer` | the typeinfo for `Barometer` |
| `_ZTS9Barometer` | the typeinfo name for `Barometer`: the string `9Barometer` |

Read one from the left: `_Z` starts a mangled name, `N ... E` wraps a qualified name, `K` after `N` means a `const` member function, and each part is its length then its letters (`9Barometer`, `4read`). After `E` come the parameter types: `i` is `int`, `c` is `char`, `d` is `double`, `P` a pointer, `K` const and `R` a reference. `C1` and `C2` are constructors; `D0`, `D1` and `D2` are destructors.

You rarely decode by hand. In the Devkit shell, `c++filt` does it, and `-t` decodes a bare type name:

```bash
echo _ZNK9Barometer4readEi | c++filt     # Barometer::read(int) const
c++filt -t 9Barometer                   # Barometer
```

Ghidra's **Demangler GNU** analyzer runs during auto-analysis and does the same for every symbol it finds. It also creates a namespace for each class, so the Symbol Tree's **Classes** folder lists `Barometer`, `Sensor` and the others, each with its functions.

Microsoft's compiler mangles differently: its names start with `?`, such as `?read@Barometer@@UEBAHH@Z`. Ghidra's **Demangler Microsoft** analyzer reads those. The course programs are all GCC builds.

A stripped program has no symbol names to demangle, but one kind of mangled name survives: the **typeinfo names**, which RTTI needs at runtime. Search a stripped C++ program's strings for a digit followed by a capital letter, and you find its class names:

```bash
strings -n 4 bin/ch24/ex1.exe | grep -E '^[0-9]+[A-Z]'
```

Expect some noise: short runs of code bytes that happen to start with a digit and a capital, such as `9SuvH`. A real typeinfo name's number is exactly the length of the letters after it (`9` and `Barometer`), and `c++filt -t` turns it into a readable name. Names of the runtime's own types, such as `N10__cxxabiv115__forced_unwindE`, show up too; set them aside.

## Virtual functions and vtables

**Understand.** A **virtual function** is one a derived class can replace, so that a call through a base-class pointer reaches the derived class's version. `ex1` keeps three sensors as `Sensor *` in a `std::vector`, and `sensors[i]->read(raw)` runs `Barometer::read`, `Hygrometer::read` or `Thermometer::read`, depending on the object.

The compiler can't know which one at compile time, so each object carries a pointer to a table: the class's **vtable**, one function pointer per virtual function, in declaration order. Every `Barometer` points to `Barometer`'s vtable, every `Thermometer` to `Thermometer`'s. A virtual call reads the object's vtable pointer, reads the function pointer from the right slot, and calls it with the object as `this`:

```text
  object (a Barometer)        vtable for Barometer               functions
 +-------------------+       +-------------------------+
 | vtable pointer ---+---+   | offset-to-top: 0        |  vptr - 16
 | name_  (32 bytes) |   |   | typeinfo for Barometer -+-> (RTTI, below)   vptr - 8
 | offset_  7        |   +-->| [0] ~Barometer  (D1)    |  vptr + 0x00
 | scale_   3        |       | [1] ~Barometer  (D0)    |  vptr + 0x08
 +-------------------+       | [2] Barometer::read  ---+-> raw * scale_ - offset_
                             | [3] Barometer::unit     |  vptr + 0x18
                             +-------------------------+
```

The GCC layout, which MinGW follows:

- The object's vtable pointer points into the vtable, at its first function slot, not at its start.
- The 16 bytes before that slot hold the **offset-to-top** (0 for single inheritance) and a pointer to the class's **typeinfo**.
- A class with a virtual destructor gets two destructor slots first: D1 destroys the object, D0 destroys it and then frees its memory (`delete p` calls D0 through the vtable).
- Then come the other virtual functions, the base class's first, in the order they were declared.
- A derived class that doesn't override a function keeps the base class's function in that slot. `Hygrometer` doesn't override `unit`, so its slot 3 points to `Sensor::unit`.

**Observe.** The virtual call in `ex1`'s loop, from `ex1sym.exe`:

```nasm
call    std::vector<Sensor*>::operator[]   ; rax = &sensors[i]
mov     rax, qword ptr [rax]               ; rax = sensors[i], the object
mov     rdx, qword ptr [rax]               ; rdx = its vtable pointer
add     rdx, 0x10                          ; slot 2: 0x10 / 8
mov     r8, qword ptr [rdx]                ; r8 = the function in slot 2
mov     rdx, qword ptr [rbp-0x10]          ; i
mov     edx, dword ptr [rbp+rdx*4-0x7c]    ; raw[i], the first visible argument
mov     rcx, rax                           ; this = the object
call    r8                                 ; read(raw[i]), whichever class it is
```

The pattern is always the same, though the registers differ: load the object, load its first 8 bytes, add or index a multiple of 8, load, and `call` the result with the object in RCX. Optimized code folds the last steps into `call qword ptr [rax+0x10]`. The offset gives the slot: 0x10 / 8 = 2, the third slot, which in this class is `read`. The decompiler shows the same call as something like `(**(code **)(*plVar1 + 0x10))(plVar1, raw[i])`.

**Constructors write the vtable pointer.** A constructor's first job, after calling the base class's constructor, is to store its class's vtable pointer in the object:

```nasm
Barometer::Barometer(int, int):
  ...
  call    Sensor::Sensor(char const*, int)       ; build the Sensor part first
  lea     rdx, [vtable for Barometer+0x10]       ; the first function slot
  mov     rax, qword ptr [rbp+0x10]              ; this
  mov     qword ptr [rax], rdx                   ; this->vptr = Barometer's vtable
  mov     rax, qword ptr [rbp+0x10]
  mov     edx, dword ptr [rbp+0x20]
  mov     dword ptr [rax+0x2c], edx              ; this->scale_ = scale
```

`Sensor::Sensor` stores `Sensor`'s vtable pointer first; `Barometer::Barometer` then overwrites it with its own. So a function that stores an address in `.rdata` at offset 0 of its RCX argument is a constructor, and the address is the class's vtable plus 0x10. That is the most useful single fact in this chapter: it ties each vtable to the code that creates its objects.

**`new` and the constructor.** `new Barometer(7, 3)` compiles to two calls: `operator new` with the object's size, then the constructor with the new memory as `this`:

```nasm
mov     ecx, 0x30                     ; sizeof(Barometer)
call    operator new(unsigned long long)
mov     rbx, rax                      ; the new memory
mov     r8d, 0x3                      ; scale
mov     edx, 0x7                      ; offset
mov     rcx, rbx                      ; this
call    Barometer::Barometer(int, int)
```

In a stripped program both calls are unnamed, but the shape gives them away: a call with one small constant that returns a pointer, and right after it a call that receives that pointer in RCX and writes a vtable pointer into it. The constant is the object's size.

**Practice** is Exercise 24.1, with a prediction first. **Apply** is Exercise 24.2.

<details><summary>Quiz: After `mov rax, [rcx]`, the code does `call qword ptr [rax+0x18]`. Which vtable slot is that, counting from 0?</summary>

Answer: 3

0x18 / 8 = 3. With a virtual destructor, slots 0 and 1 are the two destructors, so slot 3 is the second other virtual function.

</details>

## RTTI: the class names that survive stripping

**Run-time type information** (RTTI) lets a C++ program ask an object's type at runtime, for `dynamic_cast`, `typeid` and for matching a thrown exception to a `catch`. Every class with virtual functions gets a **typeinfo** object, and the vtable points to it (the slot at vptr − 8). Stripping removes symbol names but not RTTI, because the program uses it while it runs.

GCC's typeinfo objects are small:

| Class | typeinfo holds | Example |
| --- | --- | --- |
| No base class | a vtable pointer (of the runtime's `__class_type_info`), a pointer to the name string | `Sensor`: the name `6Sensor` |
| One base class | the same, plus a pointer to the base class's typeinfo (`__si_class_type_info`) | `Barometer`: the name `9Barometer`, base `Sensor` |
| Several bases | a count and a list of bases (`__vmi_class_type_info`) | not in this chapter's programs |

So from any vtable you can name the class and its base: read the pointer at vtable pointer − 8, follow it to the typeinfo, read its second pointer to get the name, and its third (if any) to get the base class's typeinfo. In the other direction, start from a typeinfo name string in Defined Strings, follow its XREF to the typeinfo, then the typeinfo's XREF to the vtable, then the vtable's XREF (at +0x10) to the constructor.

```text
 "9Barometer" (string) <-- typeinfo for Barometer <-- vtable for Barometer (slot -1) <-- constructor (lea [vtable+0x10])
                                   |
                                   +--> typeinfo for Sensor --> "6Sensor"   (the base class)
```

Exceptions use RTTI too: `throw SensorFault{...}` passes `SensorFault`'s typeinfo to the runtime, so even a plain struct that is thrown gets a typeinfo name, here `11SensorFault`.

<details><summary>Quiz: Why do class names survive in a stripped C++ program?</summary>

- [x] RTTI needs them at runtime, for `dynamic_cast` and exceptions
- [ ] They are kept as debug information
- [ ] They are exported

Stripping removes symbols, but typeinfo name strings such as `9Barometer` are data the program uses while it runs.

</details>

## Templates, std::string and std::vector

A **template** is code written once for many types, such as `std::vector<T>`. The compiler generates a separate copy of each function for each type it is used with: `std::vector<Sensor *>::push_back` is a different function from `std::vector<int>::push_back`. In a stripped program they are just more unnamed functions, often many small ones.

Recognize them by what they do rather than reading them:

- **`std::vector` calls.** A call that receives the address of a 24-byte local in RCX, early in a function, and nothing else, is the constructor. A call with that address and the address of a pointer is `push_back`. `size()` subtracts the first pointer from the second and shifts right by 3 (for 8-byte elements). `operator[]` adds the index times the element size to the first pointer.
- **`std::string` calls.** A call that receives a 32-byte object's address and a C string builds a `std::string`. A call that returns the first 8 bytes of that object is `c_str()` or `data()`. Short strings (up to 15 characters) sit inside the object itself, at offset 0x10.
- **Library code.** The rest of the C++ runtime, such as memory management and exception handling, is large and has no names after stripping. Treat it like the MinGW runtime in [Chapter 12](12-library-code-and-stripped-builds.md): name what you recognize from its arguments, and don't read it.

At `-O0` each of these calls is a real call; at `-O2` most of them are inlined, and only the pointer arithmetic is left.

## Exceptions

`throw` and `catch` become calls into the C++ runtime:

```nasm
Hygrometer::read(int) const:
  cmp     dword ptr [rbp+0x18], 0x0
  js      throw_it                          ; raw < 0
  cmp     dword ptr [rbp+0x18], 0x64
  jle     ok                                ; raw <= 100
throw_it:
  mov     ecx, 0x10                         ; the size of the exception object
  call    __cxa_allocate_exception
  mov     dword ptr [rax], 0x2              ; fill in SensorFault: channel = 2
  lea     rdx, [rip+...]                    ; why = "humidity out of range"
  mov     qword ptr [rax+0x8], rdx
  mov     r8d, 0x0                          ; no destructor
  lea     rdx, [typeinfo for SensorFault]   ; which type is thrown
  mov     rcx, rax
  call    __cxa_throw                       ; never returns
```

In a stripped program, recognize `__cxa_allocate_exception` as a call with one small size that returns memory the code fills in, and `__cxa_throw` as the next call, with that memory in RCX and a typeinfo pointer in RDX. The typeinfo names the type thrown.

The `catch` is harder to see. On Windows x64, GCC finds handlers with the same unwind tables as SEH (`.pdata` and `.xdata`), so no instruction jumps from the `throw` to the handler. In Ghidra, a `catch` block often looks like code that nothing calls, after the end of the normal path. Find it from its strings ("Sensor fault on channel %d"), and look for a call to `__cxa_begin_catch` near its start: it receives the exception object and returns a pointer to it.

## C++ in Ghidra and x64dbg (15 min)

1. **Demangling and classes.** With symbols, the Demangler analyzer names everything and the Symbol Tree's Classes folder groups the functions. Without symbols, do it by hand: rename a function `Barometer::read`, and Ghidra makes `Barometer` a namespace and puts the function in it.
2. **A class as a structure.** In the Data Type Manager, create a structure per class: a pointer at 0x00 named `vptr`, then the members at their offsets. For `std::string`, a 32-byte structure or `undefined1[32]` is enough. A derived class can start with the base class's structure as its first field.
3. **`this`.** Edit a member function's signature so its first parameter is `Barometer * this`. The decompiler then shows `this->scale_` instead of `*(int *)(this + 0x2c)`. Some Ghidra versions also offer a `__thiscall` calling convention in Edit Function Signature, which names the first parameter `this` for you.
4. **A vtable as a structure.** Create a structure of function pointers, one per slot, and type the vtable's data with it. Name each slot after the function it points to. A virtual call then shows as `this->vptr->read(this, raw)`.
5. **Ghidra's class recovery script.** The Script Manager has `RecoverClassesFromRTTIScript` (category C++), which builds classes, vtables and structures from RTTI, for GCC and Microsoft programs. Try it after you have done one class by hand, and check what it made: its results depend on the program and the Ghidra version.
6. **In x64dbg, follow `this`.** Break on a virtual call. RCX is the object: right-click RCX → Follow in Dump. Its first 8 bytes are the vtable pointer; follow that in the dump (press Ctrl+G in the dump and type it, or use the dump's right-click menu to follow the selected qword). The slot's 8 bytes there are the address the call will reach. F7 steps into it.

The Note Atlas's **C++ names and virtual calls** tool (Tools page) decodes the mangled names in this chapter and turns a call offset into a slot number.

### Exercise 24.1: Read the classes with their names (25 min)

`ex1sym.exe` is `ex1` with its symbols, so Ghidra names everything. Use it to learn the shapes before you meet them unnamed.

1. Import and analyze `ex1sym.exe` in a new project `ch24`. Open the Symbol Tree's Classes folder and list the classes Ghidra found. Ignore the ones in `std` and `__gnu_cxx`: they are the library's.
2. Open `Barometer::read` and `Thermometer::read`. Write each one's formula in terms of `raw` and the members at their offsets.
3. **Predict first:** `Sensor` declares a virtual destructor, then `read`, then `unit`. Write down which function each slot of `Barometer`'s vtable holds, and at what offset from the vtable pointer, before you look.
4. Find `vtable for Barometer` in the Symbol Tree (under Barometer) and read its entries in the Listing. Check your prediction, and find the typeinfo pointer before the first slot.
5. Do the same for `Hygrometer`. Which slot points to a `Sensor` function, and why?
6. Open `Barometer::Barometer`. Find the store of the vtable pointer, and the offset it stores `scale_` at. Then open `main` and find the `operator new` before each constructor: what size does each object have?
7. In the Devkit shell, run `c++filt` on two names from your notes, and `strings` with the `grep` from [Names: mangling and demangling](#names-mangling-and-demangling) on `ex1.exe`, the stripped build.

**Write down:** the three formulas, the slot table for one class, the object layout, and the class names `strings` finds in the stripped build.

**What you should see.** The slots are D1, D0, `read` and `unit`, at +0x00, +0x08, +0x10 and +0x18. `Hygrometer`'s `unit` slot points to `Sensor::unit`. Each `operator new` gets 0x30. Your formulas and the full layout are in the [Answer key](#answer-key).

**If it doesn't match.** If the Classes folder is empty, check that the Demangler GNU analyzer ran (Analysis → Auto Analyze lists it). If the vtable shows as raw bytes, press `P` on its first 8-byte entry to make it a pointer, or select the vtable and apply an array of pointers.

### Exercise 24.2: Recover the classes from a stripped build (40 min)

Now `ex1.exe`, stripped: the same program with no names. The goal is the three calibration readings it accepts.

1. Import and analyze `ex1.exe`. Find `main` from "Calibration readings" and rename it.
2. List the typeinfo name strings in Defined Strings (filter for the class names you found with `strings`). For each one, follow its XREF to the typeinfo object, then the typeinfo's XREF to the vtable. Label each vtable `vtable_<Class>` and each typeinfo `typeinfo_<Class>`. A typeinfo with a third pointer names the base class.
3. Find the constructors: each vtable has an XREF from a `lea` of its address + 0x10. Rename each function `<Class>::<Class>` (or `ctor_<Class>`). Note the order `main` calls them in after each `operator new`, and the arguments it passes.
4. In each derived class's vtable, label slot 2 (+0x10) `<Class>::read`. Open each one and write its formula, with the members it reads. Find in each constructor which argument goes to which member.
5. Create the structure `Sensor` (size 0x30) with `vptr`, `name_` (32 bytes), `offset_` and the derived member, and retype the `this` parameter of each `read`. The decompiler should now read like Exercise 24.1.
6. In `main`, find the virtual call in the loop and the array it compares each result with. Work out which object, and so which `read`, handles each of your three numbers, and the target value for each.
7. Invert each formula and run `ex1.exe` with your three numbers.

**Write down:** the class table (name, base, size, vtable, typeinfo), the slot each virtual call uses, each sensor's formula and target, and the readings.

**Check yourself as you go.** The vector holds the objects in the order `main` creates them, and the loop uses index `i` for both the object and your number. If the thermometer's formula gives a fraction, remember `/` on `int` drops it: try the neighbours.

### Exercise 24.3: Follow this through a virtual call in x64dbg (20 min)

1. Start `Workbench.cmd` with the full path of `ex1.exe` (or open it in x64dbg yourself). Line up the addresses as in [Exercise 8.3](08-first-steps-in-x64dbg.md#exercise-83-line-up-the-addresses-in-both-tools-20-min).
2. Put a breakpoint on the virtual call in `main`'s loop (the `call r8`, `call rdx` or `call qword ptr [...]`). Run, and type `1 2 3` at the prompt.
3. When it stops, right-click RCX → Follow in Dump. Note the first qword: the vtable pointer. Which of your vtables is it, in Ghidra's addresses?
4. Follow the vtable pointer in the dump and read the qword at +0x10. Compare it with the register the call uses.
5. Press F7 and check that you are in the `read` you predicted for this object. Step to its `ret` and read EAX.
6. Run on (F9) to the next two calls and repeat. On the third, check that EAX is what your formula gives for 3.

**Write down:** each object's address and vtable pointer, the function each call reached, and each EAX.

**Why it matters.** A static answer to "which function does this virtual call reach?" depends on knowing which object is there. The debugger shows it for one run; together with the constructors, that settles it.

### Exercise 24.4: Find the throw and the catch (15 min)

`ex1` can print a fault instead of a result.

1. In the three `read` functions, find the one with two compares before its normal path, and a call with one small constant after them. That is `__cxa_allocate_exception`; label it. Label the next call `__cxa_throw`.
2. Read what the code writes into the exception object, and which typeinfo it passes to `__cxa_throw`. What type is thrown?
3. Find the handler in `main` from the string "Sensor fault on channel". How does Ghidra show it? Find the call at its start that returns the exception object, and the loads that print its two fields.
4. **Predict first:** write down an input that makes `ex1` print the fault, and the exit code you expect. Then run it.

**Write down:** the thrown type and its two fields, the condition that throws, your input and the exit code.

## In the Note Atlas

From this chapter, a program's notes have two more parts. **C++ classes** has one row per class: its name, base class, object size, vtable and typeinfo. **Virtual functions** has one row per vtable slot you identify, with the class, the slot number, the function and your name for it. Both link to the other records like functions do, and the **Address map** shows each vtable, typeinfo and virtual function at its RVA.

On the Tools page, **C++ names and virtual calls** decodes a GCC mangled name or typeinfo name (and explains its parts), or turns the offset in a virtual call into a slot number and the addresses of the typeinfo and offset-to-top. Do Exercise 24.1's decoding by hand first.

## Labs

Two labs put this chapter to work on new C++ programs. Build them with `make ch24`. Both are stripped; their class names are in their RTTI.

### Lab 24A: The arcade's prize counter (45 min)

**Program:** `bin/ch24/prizes.exe`.

Your ticket card holds exactly 1000 tickets, and the arcade's prize counter only hands out a prize if the price is exact. Each kind of prize on the shelf is priced by its own rule, and some shelves don't have much stock left. The attendant has gone home.

**Goal:** find the shelf position and the quantity that cost exactly 1000 tickets, and print "Prize claimed:".

**Hand in:** the class table (each prize class, its vtable and its stock), each class's price formula, the shelf order, and your answer.

Keep your notes in the Note Atlas (`Atlas.cmd`), with the classes in the **C++ classes** part.

<details><summary>Hint 1</summary>

`strings` on `prizes.exe` with the `grep` from the chapter lists the class names. There is one base class and four derived classes.

</details>

<details><summary>Hint 2</summary>

`main` builds the shelf with four `operator new` and constructor pairs, then pushes each object into a vector. The order of the pushes is the order of the shelf positions, starting at 0.

</details>

<details><summary>Hint 3</summary>

Each constructor passes a label and a number to the base class's constructor. The number is the stock, stored at offset 0x28; `main` compares your quantity with it before it asks for the price.

</details>

<details><summary>Hint 4</summary>

The price is the virtual call through slot 2 (+0x10). Follow each derived class's vtable to its slot 2 and write the formula. One of them uses integer division.

</details>

<details><summary>Hint 5</summary>

For each formula, solve "price = 1000" for the quantity, keep only whole numbers, and check the stock. Only one shelf works; another gives a whole number that is more than the stock.

</details>

**Done when** `prizes.exe` prints "Prize claimed:" with your quantity and the prize's label.

### Lab 24B: The parcel locker wall (55 min)

**Program:** `bin/ch24/lockers.exe`.

A parcel locker wall at the train station has five lockers of three kinds. Your text message says your parcel is in locker 4, but the code it gave you doesn't work, and a wrong attempt on some lockers sets off an alarm. You want the code that opens locker 4, without the alarm.

**Goal:** find the code that prints "Locker 4 open.".

Record it in the Note Atlas as a new program, with the classes and their virtual functions.

<details><summary>Hint 1</summary>

Each locker's class decides how it checks a code, in its slot 2. One class's check calls the base class's check directly, not through the vtable, after changing the code it was given. Another throws an exception: find which type, and when.

</details>

<details><summary>Hint 2</summary>

`main` passes each constructor a number and a PIN. Match locker 4's constructor call to its class through the vtable it stores.

</details>

**Done when** `lockers.exe` prints "Locker 4 open. Enjoy your parcel." for locker 4.

## Check yourself

1. A function stores `lea rdx, [0x14002ca70]` into `[rcx]` right after a call that receives the same RCX. What kind of function is it, and what is at `0x14002ca60`?
2. A call is `call qword ptr [rax+0x18]` after `mov rax, [rcx]`. Which slot is it, and if the class has a virtual destructor, which virtual function is that?
3. `operator new` is called with `0x30`, then a function with the result in RCX. What do you learn from the `0x30`?
4. What does `_ZNK10Thermostat6targetEv` mean? What does the `K` tell you?
5. Why does a stripped C++ program still contain its class names, and where do you find them?
6. A derived class doesn't override a virtual function. What is in that slot of its vtable?
7. How do you tell `__cxa_throw` in a stripped program, and what does its second argument tell you?
8. Ghidra shows a block that nothing seems to call, which prints an error message. In C++, what might it be?

<details><summary>Answers</summary>

1. A constructor: it stores a vtable pointer into the object `this`, after calling the base class's constructor. `0x14002ca70` is the vtable's first function slot, so the vtable starts 16 bytes earlier at `0x14002ca60`: its offset-to-top and its typeinfo pointer come first.
2. Slot 3 (0x18 / 8). With a virtual destructor, slots 0 and 1 are the destructors, so slot 3 is the second other virtual function, counting the base class's first.
3. The object's size: 0x30 bytes, with the vtable pointer at offset 0 and the members after it. It is the size the class's structure in Ghidra should have.
4. `Thermostat::target() const`: a member function of `Thermostat` named `target`, taking no arguments (`v`). `K` after `N` marks a `const` member function, which doesn't change the object.
5. RTTI needs them at runtime, for `dynamic_cast`, `typeid` and exception matching, so stripping keeps the typeinfo name strings. Search the strings for a number followed by a capital letter, such as `9Barometer`, and follow its XREF to the typeinfo and on to the vtable.
6. The base class's function, the same address as in the base class's vtable.
7. It follows a call that allocates a small object which the code fills in; it receives that object in RCX and a typeinfo pointer in RDX, and never returns. The typeinfo names the type being thrown.
8. A `catch` handler. The runtime reaches it through the unwind tables, not through a jump, so the decompiler sees no path to it. A call to `__cxa_begin_catch` near its start confirms it.

</details>

## Beyond this chapter

These challenges are extra credit. Hints and expected results are in [lab/solutions/ch24/extra-credit.md](../../lab/solutions/ch24/extra-credit.md).

Never edit the files in `lab/ch24`. For challenges that change a program, copy its source to a scratch folder first.

### 1. Let Ghidra recover the classes (★)

**Goal:** run `RecoverClassesFromRTTIScript` from the Script Manager on a fresh import of `ex1.exe`, and compare what it builds with your classes from Exercise 24.2.

**Hand in:** what it found and named correctly, what it missed or named differently, and one thing you would still do by hand.

### 2. The same program at -O2 (★★)

**Goal:** build `ex1_sensors.cpp` with `-O2 -s -static` in a scratch folder, and find the virtual call and the constructors again.

**Hand in:** what became of the `std::vector` calls, whether the virtual call is still there, and how you found the vtables this time.

### 3. Add a class (★★★)

**Goal:** in a scratch copy of `ex1_sensors.cpp`, add a fourth sensor class that overrides `unit` but not `read`, push one into the vector, and rebuild with `-O0 -s -static`. Predict its vtable before you look.

**Hand in:** your class, your predicted vtable (four slots and the typeinfo's base pointer), and the real one from Ghidra.

## Answer key

Try each exercise for at least 15 minutes before you look here. Offsets and slot numbers are fixed by the C++ ABI; addresses depend on the compiler, so they're left out.

| Exercise | Hint | Answer |
| --- | --- | --- |
| 24.1 formulas | Each `read` uses `raw` (EDX) and members of `this` (RCX) | `Barometer`: `raw * scale_ - offset_`. `Thermometer`: `raw * 9 / 5 + 32 + offset_`. `Hygrometer`: `100 - raw + offset_`, and it throws if `raw` is below 0 or above 100 |
| 24.1 layout | Every `operator new` gets 0x30 | `vptr` 0x00, `std::string name_` 0x08 (32 bytes), `int offset_` 0x28, `Barometer::scale_` 0x2c; 0x30 in all |
| 24.1 vtable | Slots follow the declaration order, destructors first | +0x00 D1, +0x08 D0, +0x10 `read`, +0x18 `unit`; the typeinfo pointer at −0x08 and offset-to-top (0) at −0x10. `Hygrometer`'s `unit` slot points to `Sensor::unit`, because it doesn't override it |
| 24.1 strings | `grep -E '^[0-9]+[A-Z]'` | `6Sensor`, `9Barometer`, `10Hygrometer`, `11Thermometer`, `11SensorFault`, among others from the runtime |
| 24.2 classes | Each typeinfo with a base points to `Sensor`'s | `Sensor` (abstract base), `Barometer`, `Hygrometer`, `Thermometer`, all 0x30 bytes; `SensorFault` has a typeinfo but no vtable, because it is only thrown |
| 24.2 order | `main` pushes the objects in the order it creates them | 0: `Barometer(7, 3)`, offset 7 and scale 3; 1: `Hygrometer(4)`; 2: `Thermometer(-5)`. The targets are 3032, 62 and 70 |
| 24.2 answer | Invert each formula; integer division drops fractions | `1013 42 24`: 1013 × 3 − 7 = 3032; 100 − 42 + 4 = 62; 24 × 9 / 5 = 43, + 32 − 5 = 70 |
| 24.3 | The first qword of RCX's object is its vtable pointer | Each object's vtable pointer is its class's vtable + 0x10; the qword at +0x10 there is the `read` the call reaches; with `1 2 3`, EAX is 1 × 3 − 7 = −4, then 100 − 2 + 4 = 102, then 3 × 9 / 5 + 32 − 5 = 32 |
| 24.4 | The throw's typeinfo is `11SensorFault` | `SensorFault { int channel; const char *why; }` (0x10 bytes), thrown with channel 2 and "humidity out of range" when the second reading is below 0 or above 100. `1013 142 24` prints "Sensor fault on channel 2: humidity out of range" and exits with 3 |
| Lab 24A | Only one formula gives a whole number within stock | Shelf `3`, quantity `10`: 10 kites at 90 × 10 + 100 = 1000. Plush (125 × 8) is out of stock. [walkthrough](../../lab/solutions/ch24/labs.md#lab-24a-the-arcades-prize-counter) |
| Lab 24B | Locker 4 is a `ColdLocker` | Code `C5839`: the cold locker checks for a leading `C` (or throws a temperature alarm), then passes the rest to the base class's check against its PIN `5839`. [walkthrough](../../lab/solutions/ch24/labs.md#lab-24b-the-parcel-locker-wall) |

## Key takeaways

A study guide for this chapter. Read it before you move on, and come back to it when a later chapter builds on this one.

### What's important

- **A class is a struct with functions.** Data members are laid out like struct fields; a base class's members come first; a class with virtual functions has a vtable pointer at offset 0.
- **Member functions get `this` in RCX.** The visible arguments start in RDX. Accesses to members are `this` plus small offsets.
- **A virtual call goes through the vtable.** Load the object's first 8 bytes, add the slot's offset, load the function and call it with the object in RCX. The offset / 8 is the slot.
- **The GCC vtable layout.** offset-to-top and the typeinfo pointer before the first slot; two destructor slots first when the destructor is virtual; then the virtual functions in declaration order, base class first. An inherited function keeps the base class's address.
- **Constructors store the vtable pointer.** After calling the base constructor, each constructor writes its class's vtable + 0x10 into the object. That ties each vtable to the code that creates its objects.
- **`new` then the constructor.** `operator new` gets the object's size, and the constructor receives the new memory as `this`.
- **RTTI survives stripping.** Typeinfo name strings such as `9Barometer` name every class with virtual functions, and every thrown type. vtable − 8 points to the typeinfo, and a typeinfo's third pointer names the base class.
- **Exceptions are runtime calls.** `__cxa_allocate_exception`, then `__cxa_throw` with a typeinfo pointer; `catch` handlers look unreachable, because the runtime finds them through the unwind tables.

### What's useful

- **Find the class names.** `strings -n 4 program.exe | grep -E '^[0-9]+[A-Z]'`, then `c++filt -t` on each. In Ghidra, filter Defined Strings for them and follow the XREFs: name → typeinfo → vtable → constructor.
- **Demangle.** `echo <name> | c++filt` in the Devkit shell, Ghidra's Demangler analyzers, or the Atlas's **C++ names and virtual calls** tool. `K` after `N` means a const member function; `C1`/`C2` are constructors and `D0`/`D1`/`D2` destructors.
- **Build the class in Ghidra.** A structure with `vptr` at 0x00 and the members at their offsets, sized from `operator new`'s argument; retype `this` in each member function. A structure of function pointers types the vtable.
- **Recognize the library by its arguments.** A 24-byte local is a `std::vector` (begin, end, end of storage); a 32-byte one with a buffer at +0x10 is a `std::string`. Template code is many small unnamed functions: name them by what they receive, don't read them.
- **Follow `this` in x64dbg.** Break on the virtual call, Follow in Dump on RCX, then follow its first qword to the vtable and read the slot. F7 steps into the function it reaches.
- **Spot a throw.** A small allocation filled in, then a call with a typeinfo pointer in RDX that never returns. Find handlers from their messages, and look for `__cxa_begin_catch`.
- **Try the script, then check it.** `RecoverClassesFromRTTIScript` builds classes from RTTI. Do one class by hand first, so you can tell when it is wrong.

### The context

This chapter builds on the structs and pointers of [Chapter 19](19-structs-arrays-and-pointers.md), the calling convention of [Chapter 10](10-the-stack-and-calling-convention.md), the library code of [Chapter 12](12-library-code-and-stripped-builds.md) and the jump tables of [Chapter 15](15-branches-loops-and-switches.md), which a vtable resembles: a table of code addresses indexed by a number. C++ is the language of most large Windows programs, so these patterns come back in every later chapter that looks at real software. [Chapter 25](25-the-pe-format-and-the-loader.md) turns to the file format that holds all of this, and the final capstone may well be C++.

**If you remember one thing:** find the constructors, and the rest follows: each one names its vtable, the vtable names its class and its virtual functions, and `new` gives the size.

[Chapter 25](25-the-pe-format-and-the-loader.md) looks at the PE file itself: its headers, the import table, relocations, TLS callbacks and what the loader runs before `main`.

Next: [Chapter 25: The PE format and the loader](25-the-pe-format-and-the-loader.md)
