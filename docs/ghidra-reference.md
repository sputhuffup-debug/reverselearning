# Ghidra reference

Every Ghidra feature the course teaches, grouped by task, with the chapter that covers it. It grows as chapters are added; see the [chapter list](chapters/README.md).

Menu paths and shortcuts were written for Ghidra 12.x and are still to be checked against the version the kit installs.

## Projects and import

| Task | How | Shortcut | Chapter |
| --- | --- | --- | --- |
| Create a project | Start `Ghidra.cmd`, then File → New Project → Non-Shared. Put it in the kit's `projects` folder. | | [Chapter 7](chapters/07-first-steps-in-ghidra.md) |
| Import a program | Drag the `.exe` into the project window and accept the detected format (Portable Executable, x86:LE:64). | | [Chapter 7](chapters/07-first-steps-in-ghidra.md) |
| Analyze a program | Double-click the program to open the CodeBrowser and click Yes to analyze with the defaults. Wait for the progress bar at the bottom right. | | [Chapter 7](chapters/07-first-steps-in-ghidra.md) |
| Change analyzers or re-run analysis | Analysis → Auto Analyze. Tick or untick analyzers in the list, then click Analyze. | | [Chapter 11](chapters/11-optimized-code.md) |
| Run one analyzer once | Analysis → One Shot, then pick the analyzer. | | [Chapter 11](chapters/11-optimized-code.md) |
| Let the decompiler work out parameters | Tick **Decompiler Parameter ID** in the analyzer list and analyze again. | | [Chapter 11](chapters/11-optimized-code.md) |
| Name library functions | Analysis → One Shot → Function ID. Its bundled databases are built from Microsoft Visual Studio libraries, so MinGW code may get few names or none. Check each name against what the function does. | | [Chapter 12](chapters/12-library-code-and-stripped-builds.md) |

## Navigating

| Task | How | Shortcut | Chapter |
| --- | --- | --- | --- |
| Read the disassembly | Listing (center): one instruction per line with its address. | | [Chapter 7](chapters/07-first-steps-in-ghidra.md) |
| Read the pseudocode | Decompiler (right): C-like code for the function the cursor is in. Clicking in one window highlights the matching line in the other. | | [Chapter 7](chapters/07-first-steps-in-ghidra.md) |
| Follow a name | Double-click it. | | [Chapter 7](chapters/07-first-steps-in-ghidra.md) |
| Go back | | Alt+← | [Chapter 7](chapters/07-first-steps-in-ghidra.md) |
| Go to an address | | `G` | [Chapter 7](chapters/07-first-steps-in-ghidra.md) |
| See an array's bytes | Double-click the array in the decompiler. | | [Chapter 7](chapters/07-first-steps-in-ghidra.md) |
| See a function as a graph | Window → Function Graph. Loops show up as boxes and arrows. | | [Chapter 7](chapters/07-first-steps-in-ghidra.md) |
| Open a second program in the same CodeBrowser | File → Open. Each program gets its own tab above the Listing. | | [Chapter 11](chapters/11-optimized-code.md) |
| Bookmark an address | Press Ctrl+D and type a short note. Window → Bookmarks lists them; double-click one to go back. | Ctrl+D | [Chapter 15](chapters/15-branches-loops-and-switches.md) |
| Read the Listing alone | Close the Decompiler window. Window → Decompiler opens it again. | | [Chapter 16](chapters/16-recursion.md) |
| Read a floating-point constant | The decompiler shows its value, such as `0.9`. In the Listing, double-click the reference to see its 8 bytes in `.rdata`. | | [Chapter 13](chapters/13-floating-point.md) |

## Finding code

| Task | How | Shortcut | Chapter |
| --- | --- | --- | --- |
| Browse functions, imports and exports | Symbol Tree (left). | | [Chapter 7](chapters/07-first-steps-in-ghidra.md) |
| Spot what a program does from its imports | Symbol Tree → Imports. Names like `strcmp`, `IsDebuggerPresent` or `CreateFileW` are hints. | | [Chapter 7](chapters/07-first-steps-in-ghidra.md) |
| List every string | Window → Defined Strings. Type in its filter to narrow the list. | | [Chapter 7](chapters/07-first-steps-in-ghidra.md) |
| Find who uses a string or function | Right-click it → References → Show References to. | Ctrl+Shift+F | [Chapter 7](chapters/07-first-steps-in-ghidra.md) |
| Find `main` in a stripped program | Follow a reference from one of its strings, such as "Access granted!". Don't trace the startup code. | | [Chapter 7](chapters/07-first-steps-in-ghidra.md) |
| See what a function calls and who calls it | Window → Function Call Trees, with the cursor in the function. It shows Incoming Calls and Outgoing Calls. A recursive function shows up in its own outgoing calls. | | [Chapter 17](chapters/17-global-data-and-strings.md) |
| Find wide (UTF-16) strings | Window → Defined Strings. Their Data Type is `unicode`, and their value shows as `u"..."`. | | [Chapter 18](chapters/18-wide-strings-and-command-line-arguments.md) |
| Tell A and W API functions apart | Symbol Tree → Imports. A name ending in `W`, such as `CreateFileW`, takes UTF-16 text; one ending in `A` takes 8-bit text. | | [Chapter 18](chapters/18-wide-strings-and-command-line-arguments.md) |
| Tell library code from the program's own | Compare with a build of the same source and options that keeps its symbols: every function sits at the same address. In a stripped MinGW build, follow `entry` down to the call after `__main`, which is `main`. | | [Chapter 12](chapters/12-library-code-and-stripped-builds.md) |

## Annotating

| Task | How | Shortcut | Chapter |
| --- | --- | --- | --- |
| Rename a function or variable | Select it and press `L`. | `L` | [Chapter 7](chapters/07-first-steps-in-ghidra.md) |
| Change a type | Select it and press Ctrl+L, for example to make a parameter `char *`. | Ctrl+L | [Chapter 7](chapters/07-first-steps-in-ghidra.md) |
| Add a comment | | `;` | [Chapter 7](chapters/07-first-steps-in-ghidra.md) |
| Show a number in hex or decimal | Right-click the number and pick the format. | | [Chapter 7](chapters/07-first-steps-in-ghidra.md) |
| Set a function's prototype | Right-click the function name in the Decompiler → Edit Function Signature, and type the prototype as C. | | [Chapter 10](chapters/10-the-stack-and-calling-convention.md) |
| Set a function's calling convention | Edit Function Signature → Calling Convention. 64-bit Windows code uses `__fastcall`. | | [Chapter 10](chapters/10-the-stack-and-calling-convention.md) |
| Show a number as characters | Right-click the number in the Listing → Convert. | | [Chapter 11](chapters/11-optimized-code.md) |
| Make data a pointer | Select the data in the Listing and press `P`. | `P` | [Chapter 17](chapters/17-global-data-and-strings.md) |
| Make an array | Select the first element in the Listing, press `[` and enter the number of elements. | `[` | [Chapter 17](chapters/17-global-data-and-strings.md) |
| Make bytes a wide string | Put the cursor on the first byte in the Listing, press `T` and enter `unicode`. | `T` | [Chapter 18](chapters/18-wide-strings-and-command-line-arguments.md) |
| Give a function floating-point parameters | Edit Function Signature with `double` or `float` types, such as `double range_km(int litres, double per_100km)`. Ghidra assigns XMM0 to XMM3 by position. | | [Chapter 13](chapters/13-floating-point.md) |

## Patching and export

| Task | How | Shortcut | Chapter |
| --- | --- | --- | --- |
| Edit an instruction | Patch Instruction. | Ctrl+Shift+G | [Chapter 9](chapters/09-capstone-solve-and-patch-ex3.md) |
| Save patches to a file | File → Export Program (Original File). | | [Chapter 9](chapters/09-capstone-solve-and-patch-ex3.md) |

## Memory and addresses

| Task | How | Shortcut | Chapter |
| --- | --- | --- | --- |
| See the memory layout | Window → Memory Map. | | [Chapter 7](chapters/07-first-steps-in-ghidra.md) |
| Match x64dbg's addresses | Window → Memory Map, click the house icon (Set Image Base) and enter the base from x64dbg's Symbols tab. | | [Chapter 8](chapters/08-first-steps-in-x64dbg.md) |
| Convert an address without rebasing | Offset = Ghidra address − `0x140000000`. The x64dbg address = base + offset. | | [Chapter 8](chapters/08-first-steps-in-x64dbg.md) |

## Comparing programs

| Task | How | Shortcut | Chapter |
| --- | --- | --- | --- |
| Open Version Tracking | In the project window, Tools → Run Tool → Version Tracking. | | [Chapter 11](chapters/11-optimized-code.md) |
| Compare two builds | In Version Tracking, File → New Session. Pick the source (for example the `-O0` build) and the destination (the `-O2` build). | | [Chapter 11](chapters/11-optimized-code.md) |
| Match identical functions | Add the **Exact Function Bytes Match** correlator to the session. | | [Chapter 11](chapters/11-optimized-code.md) |
| Match identical data, such as strings | Add the **Exact Data Match** correlator, then select its matches and accept them. | | [Chapter 11](chapters/11-optimized-code.md) |
| Match functions that use the same data | Add the **Data Reference Match** correlator. It only uses matches you have accepted. | | [Chapter 11](chapters/11-optimized-code.md) |
| Copy a name to the other build | Open the match and apply the function name from its markup items. | | [Chapter 11](chapters/11-optimized-code.md) |
| Borrow names from a build with symbols | Start a session with the unstripped build as the source, run **Exact Function Bytes Match**, and apply the function names from the matches. | | [Chapter 12](chapters/12-library-code-and-stripped-builds.md) |

## Control flow

| Task | How | Shortcut | Chapter |
| --- | --- | --- | --- |
| Read a `switch` | Auto-analysis recovers jump tables. The indirect `jmp` is labeled `switchD` and each target `caseD_<n>`; the decompiler shows a `switch` statement. | | [Chapter 15](chapters/15-branches-loops-and-switches.md) |
| Find a jump table's data | Double-click the table address in the instruction that loads it. The table is labeled `switchdataD`. | | [Chapter 15](chapters/15-branches-loops-and-switches.md) |
| Spot a jump table that wasn't recovered | The decompiler shows a warning that it could not recover the jump table, and the cases are missing. Read the table from the Listing. | | [Chapter 15](chapters/15-branches-loops-and-switches.md) |
| Tell loops apart in the Listing | `for` and `while` jump forward to the condition first; `do`-`while` runs the body first. Each loop ends with a backward jump. | | [Chapter 15](chapters/15-branches-loops-and-switches.md) |

## Listing display

| Task | How | Shortcut | Chapter |
| --- | --- | --- | --- |
| Show or hide Listing fields | Click the Edit the Listing fields button at the top of the Listing. Right-click a field in the header to turn it off, such as Bytes. | | [Chapter 15](chapters/15-branches-loops-and-switches.md) |
| Change a field's settings | Edit → Tool Options → Listing Fields. For example, XREFs Field → Maximum Number of XREFs to Display. | | [Chapter 15](chapters/15-branches-loops-and-switches.md) |

## Data types

| Task | How | Shortcut | Chapter |
| --- | --- | --- | --- |
| See a program's types | Window → Data Type Manager. Types you create go in the archive named after the program. | | [Chapter 19](chapters/19-structs-arrays-and-pointers.md) |
| Create a structure | Data Type Manager: right-click the program's archive → New → Structure. Set its name and size at the bottom of the Structure Editor. | | [Chapter 19](chapters/19-structs-arrays-and-pointers.md) |
| Edit a structure | Double-click it in the Data Type Manager. In the Structure Editor, double-click a row's Data Type cell and type a type, such as `short`, `char[10]` or `item *`. | | [Chapter 19](chapters/19-structs-arrays-and-pointers.md) |
| Show padding | Leave bytes no field uses as `undefined`, or turn on the editor's packing option to add padding the way the compiler does. | | [Chapter 19](chapters/19-structs-arrays-and-pointers.md) |
| Build a structure from code | Decompiler: right-click a pointer variable → Auto Create Structure. Rename the `field_0x..` names afterwards. | | [Chapter 19](chapters/19-structs-arrays-and-pointers.md) |
| Retype a variable as a struct pointer | Select it in the Decompiler and press Ctrl+L, then enter `item *` or `item **`. | Ctrl+L | [Chapter 19](chapters/19-structs-arrays-and-pointers.md) |
| Apply a type to data | In the Listing, put the cursor on the data and press `T`, then choose the type. | `T` | [Chapter 19](chapters/19-structs-arrays-and-pointers.md) |
| Make an array of a type | In the Listing, press `[` on the first element and enter the count. | `[` | [Chapter 19](chapters/19-structs-arrays-and-pointers.md) |
| Create a type archive | Data Type Manager: arrow menu at the top right → New File Archive. Save it as a `.gdt` file. | | [Chapter 20](chapters/20-structs-in-x64dbg-and-type-archives.md) |
| Copy a type into an archive | Drag it from the program's archive onto the `.gdt` archive, then right-click the archive → Save Archive. | | [Chapter 20](chapters/20-structs-in-x64dbg-and-type-archives.md) |
| Use an archive in another program | Data Type Manager: arrow menu → Open File Archive, pick the `.gdt`, then apply its types as usual. | | [Chapter 20](chapters/20-structs-in-x64dbg-and-type-archives.md) |
| Send a changed type back to its archive | Right-click the type in the program's archive → Commit to Archive, then save the archive. | | [Chapter 20](chapters/20-structs-in-x64dbg-and-type-archives.md) |
| Create an enum | Data Type Manager: right-click the program's archive → New → Enum. Add one row per name and value. Set its size to the field's size: 1 for a byte of flags, 4 for a C enum. | | [Chapter 21](chapters/21-bit-flags-enums-and-equates.md) |
| Show names instead of numbers | Apply the enum like any type: Ctrl+L on a variable in the Decompiler, or type its name in a Structure Editor row. | Ctrl+L | [Chapter 21](chapters/21-bit-flags-enums-and-equates.md) |
| Name a constant (equate) | In the Listing, put the cursor on the constant and press `E` (Set Equate), then type a name. Choose whether it applies to this place only or to more uses. | `E` | [Chapter 21](chapters/21-bit-flags-enums-and-equates.md) |
| See a constant as text | Right-click the constant in the Listing and choose a character form from the conversion options. | | [Chapter 21](chapters/21-bit-flags-enums-and-equates.md) |

## C++

| Task | How | Shortcut | Chapter |
| --- | --- | --- | --- |
| Demangle C++ names | Automatic: the Demangler GNU analyzer (and Demangler Microsoft for `?`-names) runs during auto-analysis on every symbol. Re-run one with Analysis → One Shot. | | [Chapter 24](chapters/24-cpp-reversing.md) |
| See a program's classes | Symbol Tree → Classes: one namespace per demangled class, with its functions, vtable and typeinfo. | | [Chapter 24](chapters/24-cpp-reversing.md) |
| Put a function in a class | Rename it `Class::function` (`L`); Ghidra creates the namespace. | `L` | [Chapter 24](chapters/24-cpp-reversing.md) |
| Find classes in a stripped program | Window → Defined Strings, filter for the typeinfo names (a length and a name, such as `9Barometer`); follow each XREF to the typeinfo, then its XREF to the vtable, then the vtable's XREF (at +0x10) to the constructor. | | [Chapter 24](chapters/24-cpp-reversing.md) |
| Make a vtable readable | Press `P` on each 8-byte entry to make it a pointer, or apply an array of pointers; better, create a structure of function pointers and apply it. | `P` | [Chapter 24](chapters/24-cpp-reversing.md) |
| Type `this` | Edit Function Signature: make the first parameter `Class * this`. The decompiler then shows `this->member`. | | [Chapter 24](chapters/24-cpp-reversing.md) |
| Recover classes from RTTI | Script Manager → C++ → `RecoverClassesFromRTTIScript`. Check its results against one class you recovered by hand. | | [Chapter 24](chapters/24-cpp-reversing.md) |

## PE format

| Task | How | Shortcut | Chapter |
| --- | --- | --- | --- |
| See the PE headers | In the Listing, go to the image base (`G`, then the base): the DOS header, NT headers and section headers are typed data structures. The Program Trees window lists them as `Headers`. | `G` | [Chapter 25](chapters/25-the-pe-format-and-the-loader.md) |
| Find the TLS callbacks | Symbol Tree → Exports or Labels: Ghidra marks the callbacks from the TLS directory as entry points (often `tls_callback_0` and so on). Or follow the TLS directory's AddressOfCallBacks in the Listing. | | [Chapter 25](chapters/25-the-pe-format-and-the-loader.md) |
| Find resources | Symbol Tree or Listing at `.rsrc`: Ghidra labels resource data (such as `Rsrc_RCData_65_409`); Window → Defined Strings lists string-table strings. | | [Chapter 25](chapters/25-the-pe-format-and-the-loader.md) |
| Find the writer of a global | Right-click it → References → Show References to; a write from a function with no callers is a TLS callback or constructor. | Ctrl+Shift+F | [Chapter 25](chapters/25-the-pe-format-and-the-loader.md) |

## DLLs

| Task | How | Shortcut | Chapter |
| --- | --- | --- | --- |
| See a DLL's exports | Symbol Tree → Exports; an export with no name shows as `Ordinal_N`. The entry point (`entry`) leads to `DllMain`. | | [Chapter 26](chapters/26-dlls-and-the-windows-api.md) |
| Open an imported function in its DLL | Import program and DLL into one project; in the program's Symbol Tree, right-click the DLL under Imports and link it to the DLL in the project (Set External Program or similar). Double-click an import to follow it. | | [Chapter 26](chapters/26-dlls-and-the-windows-api.md) |
| Name a function found at runtime | Rename the variable that holds `GetProcAddress`'s result after the function, and retype it as a function pointer (Ctrl+L), such as `int (*)(int)`. | Ctrl+L | [Chapter 26](chapters/26-dlls-and-the-windows-api.md) |

## 32-bit code

| Task | How | Shortcut | Chapter |
| --- | --- | --- | --- |
| Import a 32-bit program | Accept the detected format: Portable Executable, `x86:LE:32:default`, compiler `windows`. | | [Chapter 27](chapters/27-32-bit-code.md) |
| Set a function's calling convention | Edit Function Signature → Calling Convention: `__cdecl`, `__stdcall`, `__fastcall` or `__thiscall`. Do it when the decompiler ignores a parameter or misreads ECX and EDX. | | [Chapter 27](chapters/27-32-bit-code.md) |
| Read stack arguments | In 32-bit code Ghidra names them `param_1`, `param_2` from `[ebp+8]` up, 4 bytes each. | | [Chapter 27](chapters/27-32-bit-code.md) |

## Scripting

Scripts are Java classes that extend `GhidraScript`. Most calls below come from [FlatProgramAPI](https://ghidra.re/ghidra_docs/api/ghidra/program/flatapi/FlatProgramAPI.html), which every script can use directly.

| Task | How | Shortcut | Chapter |
| --- | --- | --- | --- |
| Open the Script Manager | Window → Script Manager in the CodeBrowser. Categories are on the left, scripts on the right. | | [Chapter 23](chapters/23-ghidra-scripting.md) |
| Find a script | Type in the filter at the bottom of the Script Manager, or pick a category. `//@category Course.Ch23` in a script's header puts it under Course → Ch23. | | [Chapter 23](chapters/23-ghidra-scripting.md) |
| Add a folder of scripts | Script Manager toolbar → Script Directories (the Bundle Manager), then the green plus. Pick the folder, such as `lab/ch23/scripts`. Don't add two folders with scripts of the same name. | | [Chapter 23](chapters/23-ghidra-scripting.md) |
| Run a script | Select it and click Run Script (the green arrow) in the Script Manager's toolbar. | | [Chapter 23](chapters/23-ghidra-scripting.md) |
| Edit a script | Select it and click Edit Script. Save in the editor, then run it again; Ghidra compiles it on every run. | | [Chapter 23](chapters/23-ghidra-scripting.md) |
| Read a script's output | Window → Console. Each line starts with the script's name. Compile errors and exceptions appear here too. | | [Chapter 23](chapters/23-ghidra-scripting.md) |
| Look up an API call | Click the Help button in the Script Manager's toolbar, or use the online API documentation. | | [Chapter 23](chapters/23-ghidra-scripting.md) |
| Print a line | `println("text")` | | [Chapter 23](chapters/23-ghidra-scripting.md) |
| Use the open program, or the cursor's address | `currentProgram`, `currentAddress` | | [Chapter 23](chapters/23-ghidra-scripting.md) |
| Walk every function | `getFirstFunction()`, then `getFunctionAfter(f)` until it returns `null`. | | [Chapter 23](chapters/23-ghidra-scripting.md) |
| Read a function's name, start and size | `f.getName()`, `f.getEntryPoint()`, `f.getBody().getNumAddresses()`. `f.isThunk()` is true for an import stub. | | [Chapter 23](chapters/23-ghidra-scripting.md) |
| Find the function at or around an address | `getFunctionAt(a)` for its entry point, `getFunctionContaining(a)` for any address inside it. | | [Chapter 23](chapters/23-ghidra-scripting.md) |
| Find references | `getReferencesTo(a)` and `getReferencesFrom(a)`. Each `Reference` has `getFromAddress()`, `getToAddress()` and `getReferenceType()`. | | [Chapter 23](chapters/23-ghidra-scripting.md) |
| Read instructions | `getInstructionAt(a)`, `getInstructionBefore(i)`, or `currentProgram.getListing().getInstructions(f.getBody(), true)` for a whole function. | | [Chapter 23](chapters/23-ghidra-scripting.md) |
| Read an instruction's parts | `getMnemonicString()`, `getRegister(n)`, `getScalar(n)`, `getFlows()`, and `getFlowType().isCall()`. | | [Chapter 23](chapters/23-ghidra-scripting.md) |
| Read defined data, such as a string | `getDataAt(a)`, then `getValue()`. | | [Chapter 23](chapters/23-ghidra-scripting.md) |
| Search memory for text or bytes | `findBytes(currentProgram.getMinAddress(), "text")` returns the first match, or `null`. | | [Chapter 23](chapters/23-ghidra-scripting.md) |
| Read bytes | `getByte(a)` and `getBytes(a, n)`. Java bytes are signed, so mask with `& 0xff`. | | [Chapter 23](chapters/23-ghidra-scripting.md) |
| Move to another address | `a.add(n)`, or `toAddr(0x140001000L)` for a fixed one. | | [Chapter 23](chapters/23-ghidra-scripting.md) |
| Find which memory block an address is in | `getMemoryBlock(a).getName()`, such as `.data` or `.rdata`. | | [Chapter 23](chapters/23-ghidra-scripting.md) |
| Take arguments in a headless run | `getScriptArgs()`. It returns an empty array in the Script Manager. | | [Chapter 23](chapters/23-ghidra-scripting.md) |
| Let Cancel stop a long loop | Check `monitor.isCancelled()` in the loop condition. | | [Chapter 23](chapters/23-ghidra-scripting.md) |
