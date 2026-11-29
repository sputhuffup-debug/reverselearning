# Chapter 12 extra credit: hints and expected results

SPOILERS for the "Beyond this chapter" challenges in [Chapter 12: Library code and stripped builds](../../../docs/chapters/12-library-code-and-stripped-builds.md). Try each challenge first.

The expected results below come from MinGW-w64 GCC 13 builds. The kit's w64devkit GCC and its runtime may be newer or built differently, so sizes, counts and addresses can differ. Where they do, the pattern still holds: check what you see against the reasoning, not against the exact numbers.

## 1. Find main in a stripped -O2 build (★)

**Hints.** Start at `entry`, as in Exercise 12.1. Follow the calls until you reach one that gets three values loaded from globals, right after the call to `__main`.

**Expected results.**

- The chain is the same as at `-O0`: `mainCRTStartup` → `__tmainCRTStartup` → `__main`, then `main(argc, argv, envp)`. The startup code is precompiled, so `-O2` doesn't change it.
- `main` still calls `__main` first. With GCC 13 it starts with `push rbx`, `sub rsp, 0x70` and `call __main`, with no `push rbp`.
- `main` sits near the end of `.text`, after the runtime code, not near the start. At `-O2` GCC puts `main` in a section called `.text.startup`, and the linker places that after the other code.
- In `ex4o2.exe`, `zone_key`, `check_door`, `check_zone` and `check_access` still sit together near the start of `.text`. In `ex2o2.exe` there is no other function of the program's own, because `make_serial` was inlined.

So the "Position" sign holds for the program's other functions, but not for `main` in an `-O2` build. The path from the entry point is the sign that always works.

## 2. What -s saves (★)

**Hints.** In the Devkit shell, `objdump -h bin/ch12/ex2sym.exe` lists the sections with their sizes. `ls -l` gives the file sizes.

**Expected results.**

- `.text` has the same size in both files, and every function the same address. Only names and debug data were removed.
- `ex2sym.exe` is larger. It keeps the symbol table, and with some toolchains also `.debug_*` sections that the precompiled runtime libraries brought in.
- With one MinGW-w64 GCC 13 toolchain, `ex2.exe` was about 70 KB and `ex2sym.exe` about 400 KB, nearly all of it debug sections from the runtime. A runtime built without debug data gives a much smaller difference.

The program's own code is under 400 bytes either way. Most of what `-s` removes describes the runtime, not the program.
