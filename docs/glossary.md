# Glossary

Short, practical definitions of the terms the course uses, in alphabetical order. Each entry names the chapter that teaches the term, so you can go back to it. The Note Atlas has the same glossary with a search box (**Glossary** in its sidebar).

Terms are added as the chapters introduce them. Each chapter's "Why am I learning this?" section lists its new terms.

## B

### Breakpoint

A place where the debugger pauses the program, so you can look at its registers and memory. In x64dbg, F2 sets one on the selected instruction. Taught in [Chapter 8](chapters/08-first-steps-in-x64dbg.md).

## C

### Calling convention

The rules for how a function receives its arguments, which registers it must preserve, and where it returns its result. On 64-bit Windows the first four integer or pointer arguments go in RCX, RDX, R8 and R9, and the result comes back in RAX. Taught in [Chapter 10](chapters/10-the-stack-and-calling-convention.md).

## D

### Decompiler

A tool that tries to rebuild C-like source from machine code. Ghidra's decompiler guesses names and types, so its output is a starting point, not the original source. Taught in [Chapter 7](chapters/07-first-steps-in-ghidra.md).

### Disassembly

Machine code shown as human-readable assembly instructions, such as `mov eax, 5`. Taught in [Chapter 5](chapters/05-reading-assembly.md).

## E

### Endianness

The order in which the bytes of a multi-byte value are stored. x86-64 is little-endian: the lowest byte comes first, so the 32-bit value 100 (`0x64`) is stored as `64 00 00 00`. Taught in [Chapter 3](chapters/03-numbers-bytes-and-text.md).

## H

### Heap

Memory a program asks for while it runs, for example with `malloc`. It holds data that must outlive one function call. Taught in [Chapter 6](chapters/06-a-program-in-memory.md).

## O

### Offset

A distance from a starting point. The course records addresses as offsets from the image base (Ghidra's address minus `0x140000000`), because those don't change between runs or tools. Taught in [Chapter 2](chapters/02-approaching-an-unknown-program.md).

### Opcode

The part of an instruction that says which operation to perform. In the bytes `75 0e`, `75` is the opcode of `jne`. Taught in [Chapter 5](chapters/05-reading-assembly.md).

## P

### Pointer

A value that holds a memory address. Following the pointer (dereferencing it) reads or writes the value at that address. On 64-bit Windows every pointer is 8 bytes. Taught in [Chapter 3](chapters/03-numbers-bytes-and-text.md) and [Chapter 19](chapters/19-structs-arrays-and-pointers.md).

## R

### Register

A small, fast storage place inside the CPU, such as RAX or RCX. Instructions do their work in registers. Taught in [Chapter 4](chapters/04-registers-flags-and-jumps.md).

## S

### Stack

Memory used for function calls: return addresses, saved registers and often local variables. It grows toward lower addresses, and RSP points at its top. Taught in [Chapter 10](chapters/10-the-stack-and-calling-convention.md).

## X

### XREF

A cross-reference: a note in Ghidra's Listing that shows where an address is used, such as which code reads a string. Following XREFs is how you get from a string to the code that matters. Taught in [Chapter 7](chapters/07-first-steps-in-ghidra.md).
