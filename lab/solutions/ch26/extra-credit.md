# Chapter 26 extra credit: hints and expected results

SPOILERS for the challenges in [Beyond this chapter](../../../docs/chapters/26-dlls-and-the-windows-api.md#beyond-this-chapter). Finish the exercises first.

## Challenge 1: Forwarders in kernel32 (★)

**Hints**

- `objdump -p /c/Windows/System32/kernel32.dll | grep -i -e forwarder -e '->'` in the Devkit shell, or PE-bear's Exports tab, where a forwarder shows its target instead of an RVA. Copy the DLL to your scratch folder first if your tools can't open it in place.
- The Atlas's Read the file on a copy of `kernel32.dll` fills the Exports part, with the forwarder column.

**Expected results**

Dozens of `kernel32.dll` exports forward, for example the heap functions to `NTDLL` (`HeapAlloc` to `NTDLL.RtlAllocateHeap`) and many others to `api-ms-win-core-...` names that Windows resolves to `kernelbase.dll`. The exact list depends on the Windows version. Windows moved code out of `kernel32.dll` into lower layers over the years; forwarders keep old programs working without changing their imports.

## Challenge 2: Who loads what (★★)

**Hints**

- Filter Process Monitor on Process Name for each program, clear, run it from the Devkit shell, and type nothing yet: the program waits at its prompt.
- Look for `Load Image` and `CreateFile` events with the DLL's name.

**Expected results**

`ex1.exe` loads `vault.dll` before its first line appears: it is in the import table, so the loader maps it with the other DLLs, and `DllMain` runs before `main`. `radio.exe` loads `radio.dll` when `LoadLibraryA` runs, still before its first line in this program (it loads the tuner before printing). For both, Windows first looks in the program's own folder and finds the DLL there; if it weren't, you would see `NAME NOT FOUND` results for the other folders on the search path.

## Challenge 3: Your own hashed import (★★★)

**Hints**

- Reuse `find_export` and `name_hash` from the lab source; pass `GetModuleHandleA("kernel32.dll")` and the hash of, for example, `GetTickCount`.
- Compute the hash with the Atlas's Export name hashes tool (ROR 13) and check it against the program's output by printing the address it finds next to the one `GetProcAddress` returns.

**Expected results**

The ROR 13 hash of `GetTickCount` is `0xf791fb23`; the address `find_export` returns equals `GetProcAddress`'s for the same name, unless the export is a forwarder: then `find_export` returns the address of the forwarder string, not code, and calling it crashes. Handling forwarders is the step real hash-lookup code adds.
