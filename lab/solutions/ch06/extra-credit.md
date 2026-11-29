# Chapter 6 extra credit: hints and expected results

SPOILERS for the challenges in [Beyond this chapter](../../../docs/chapters/06-a-program-in-memory.md#beyond-this-chapter). Try each challenge first.

## 1. Read the relocations (★)

**Hints**

- `objdump -p ~/scratch/bytes.exe | sed -n '/Base Relocations/,$p' | head -20` shows the start of the relocation list.
- Each block covers one 4 KB page, named by its "Virtual Address". Each `reloc` line gives an offset in that page and, in brackets, the full offset from the image base.
- Find the address of `where` with `nm ~/scratch/bytes.exe | grep where`, then subtract `0x140000000`.

**Expected results**

From a MinGW GCC 13 build, `where` is at `0x140008018`, and the block for page `0x8000` has the line:

```
	reloc    0 offset   18 [8018] DIR64
```

`DIR64` means "add the distance the image moved to the 8-byte value here". `where` holds an absolute address (`0x140009000`), which is wrong once the image moves, so the loader fixes it. `lea rax,[rip+...]` holds only a distance from the instruction, which stays right wherever the image is.

## 2. Find a slot from the import table (★★)

**Hints**

- In the import tables, the line just above `DLL Name: msvcrt.dll` has six numbers. The last column is the "First Thunk": the offset of that DLL's first IAT slot.
- The slots are 8 bytes each, in the same order as the function list below the DLL name. Count from 0.

**Expected results**

From a MinGW GCC 13 build:

```
 0000d014	0000d0b0 00000000 00000000 0000d758 0000d260

	DLL Name: msvcrt.dll
```

The First Thunk is `0xd260`. `puts` is entry 29 in the list (counting `__C_specific_handler` as 0), so its slot is `0x140000000 + 0xd260 + 29 × 8 = 0x14000d348`, the same as in Exercise 6.3. The list length and order depend on the compiler build, so count in your own output.

## 3. Patch a copy of sample (★★★)

**Hints**

- `dd` with `conv=notrunc` writes over bytes in place without shortening the file. `seek` is the file offset in bytes, given in decimal; `$((0x9bb))` converts.
- `printf '\220\220'` writes two bytes of `0x90` (octal 220).

**Expected results**

With the GCC 13 build's offset `0x9bb` (use yours):

```bash
cp bin/ch02/sample.exe ~/scratch/sample_patched.exe          # from the lab folder
cd ~/scratch
hexdump -C -s 0x9bb -n 2 sample_patched.exe                 # 75 16
printf '\220\220' | dd of=sample_patched.exe bs=1 seek=$((0x9bb)) conv=notrunc
hexdump -C -s 0x9bb -n 2 sample_patched.exe                 # 90 90
echo channel=beta | ./sample_patched.exe; echo $?
```

The run prints "Config line: Config OK: channel is stable." and exits with 0. `objdump -d -M intel` of the copy shows two `nop`s where the `jne` was. `mode=stable` is still refused with "Unknown key.", because the first check is untouched.
