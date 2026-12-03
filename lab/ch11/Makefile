# Chapter 11: Optimized code: earlier programs rebuilt at -O2, and levels.c at three levels. Build all chapters from lab/ with "make", or just this one with "make ch11".
CHAPTER = ch11
PROGS = ex1o2:../ch07/ex1_password.c ex2o2:../ch07/ex2_serial.c ex3o2:../ch09/ex3_crackme.c ex4o2:../ch10/ex4_chain.c lv0:levels.c lv1:levels.c lv2:levels.c wristband:labA_wristband.c dragonegg:labB_dragonegg.c
CFLAGS_ex1o2 = -O2
CFLAGS_ex2o2 = -O2
CFLAGS_ex3o2 = -O2
CFLAGS_ex4o2 = -O2
# The default CFLAGS already has -O0; GCC uses the last -O option, so these set the level.
CFLAGS_lv0 = -O0
CFLAGS_lv1 = -O1
CFLAGS_lv2 = -O2
# The labs are release builds too.
CFLAGS_wristband = -O2
CFLAGS_dragonegg = -O2
include ../common.mk
