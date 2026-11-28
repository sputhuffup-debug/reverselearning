# Day 2 practice programs. Build all days from lab/ with "make", or just this day with "make day2".
# ex1o2, ex2o2 and ex3o2 are the Day 1 sources built at -O2; ex4 is built twice, at -O0 and -O2.
# ex2sym is Day 1's ex2 built without -s, so it keeps its symbol names.
# checkpoint is the end-of-day blind exercise; its source is a spoiler in ../solutions/day2.
DAY   = day2
PROGS = ex1o2:../day1/ex1_password.c ex2o2:../day1/ex2_serial.c ex3o2:../day1/ex3_crackme.c ex4:ex4_chain.c ex4o2:ex4_chain.c ex5:ex5_boarding.c ex6:ex6_float.c ex2sym:../day1/ex2_serial.c checkpoint:../solutions/day2/checkpoint.c
CFLAGS_ex1o2 = -O2
CFLAGS_ex2o2 = -O2
CFLAGS_ex3o2 = -O2
CFLAGS_ex4o2 = -O2
CFLAGS_ex5   = -O2
CFLAGS_ex6   = -O2
CFLAGS_checkpoint = -O2
NOSTRIP_ex2sym = 1
include ../common.mk
