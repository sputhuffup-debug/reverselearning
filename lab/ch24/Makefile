# Chapter 24: C++ reversing. Build all chapters from lab/ with "make", or just this one with "make ch24".
# ex1sym is the same program as ex1 with its symbol names kept, for Exercise 24.1.
# -static links the C++ runtime into each program, so it needs no libstdc++ DLL.
CHAPTER = ch24
PROGS = ex1:ex1_sensors.cpp ex1sym:ex1_sensors.cpp prizes:labA_prizes.cpp lockers:labB_lockers.cpp
NOSTRIP_ex1sym = 1
CFLAGS_ex1 = -static
CFLAGS_ex1sym = -static
CFLAGS_prizes = -static
CFLAGS_lockers = -static
include ../common.mk
