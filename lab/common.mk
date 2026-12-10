# Shared build rules for each chapter's Makefile (lab/chNN/Makefile).
#
# A chapter's Makefile sets CHAPTER and PROGS, then includes this file:
#   CHAPTER = ch07
#   PROGS = ex1:ex1_password.c ex2:ex2_serial.c      # <exe name>:<source>
#   include ../common.mk
#
# Optional per-program flags: CFLAGS_<exe name> = -O2   (added after CFLAGS)
# Keep symbol names in one program (no -s):  NOSTRIP_<exe name> = 1
# Resources for one program: RES_<exe name> = file.rc   (compiled with windres and linked in)
# DLLs: DLLS = <dll name>:<source>[:<file.def>]   built with -shared into $(OUT)/<dll name>.dll
#   (a .def file sets the export names and ordinals). A program that imports from one at load time:
#   LINK_<exe name> = <dll name> ...   (the DLL is built first and linked in directly)
# 32-bit programs: M32_<exe name> = 1 builds that program with the kit's 32-bit GCC (w64devkit32),
#   whose bin folder Devkit.cmd puts in CC32DIR. Without a 32-bit GCC they are skipped, with a note.
# Sources ending in .cpp are built with g++.

CC       = gcc
CXX      = g++
WINDRES  = windres
# The 32-bit compiler, with -B so it uses its own assembler and linker, not the 64-bit ones on PATH.
ifdef CC32DIR
CC32    := "$(CC32DIR)/gcc.exe" -B"$(CC32DIR)/"
HAVE32  := $(shell test -x "$(CC32DIR)/gcc.exe" && echo yes)
else
CC32    ?= i686-w64-mingw32-gcc
HAVE32  := $(if $(shell $(CC32) --version 2>/dev/null),yes,)
endif
# -O0 keeps the code close to the source; -s strips symbol names so you recover them yourself.
CFLAGS  ?= -O0 -s -Wall
OUT     ?= ../bin/$(CHAPTER)

exe_name = $(word 1,$(subst :, ,$(1)))
exe_src  = $(word 2,$(subst :, ,$(1)))
is32     = $(M32_$(call exe_name,$(1)))
PROGS64 := $(foreach p,$(PROGS),$(if $(call is32,$(p)),,$(p)))
PROGS32 := $(foreach p,$(PROGS),$(if $(call is32,$(p)),$(p)))
ifneq ($(PROGS32),)
ifeq ($(HAVE32),)
$(info Skipping the 32-bit programs of $(CHAPTER) ($(foreach p,$(PROGS32),$(call exe_name,$(p)))): no 32-bit GCC. Run Build-PortableRE.ps1 to add w64devkit32, then build from Devkit.cmd.)
PROGS   := $(PROGS64)
endif
endif
EXES    := $(foreach p,$(PROGS),$(OUT)/$(call exe_name,$(p)).exe)
DLLFILES := $(foreach d,$(DLLS),$(OUT)/$(call exe_name,$(d)).dll)

all: $(DLLFILES) $(EXES)

res_obj  = $(if $(RES_$(1)),$(OUT)/$(1).res.o)
link_dll = $(foreach d,$(LINK_$(1)),$(OUT)/$(d).dll)
dll_def  = $(word 3,$(subst :, ,$(1)))

define prog_rule
$(OUT)/$(call exe_name,$(1)).exe: $(call exe_src,$(1)) $(call res_obj,$(call exe_name,$(1))) $(call link_dll,$(call exe_name,$(1))) | $(OUT)
	$$(if $$(M32_$(call exe_name,$(1))),$$(CC32),$$(if $$(filter %.cpp,$$<),$$(CXX),$$(CC))) $$(if $$(NOSTRIP_$(call exe_name,$(1))),$$(filter-out -s,$$(CFLAGS)),$$(CFLAGS)) $$(CFLAGS_$(call exe_name,$(1))) $$< $(call res_obj,$(call exe_name,$(1))) $(call link_dll,$(call exe_name,$(1))) -o $$@
endef
define dll_rule
$(OUT)/$(call exe_name,$(1)).dll: $(call exe_src,$(1)) $(call dll_def,$(1)) | $(OUT)
	$$(CC) $$(if $$(NOSTRIP_$(call exe_name,$(1))),$$(filter-out -s,$$(CFLAGS)),$$(CFLAGS)) -shared $$(CFLAGS_$(call exe_name,$(1))) $$< $(call dll_def,$(1)) -o $$@
endef
$(foreach d,$(DLLS),$(eval $(call dll_rule,$(d))))
define res_rule
$(OUT)/$(1).res.o: $(RES_$(1)) $(wildcard *.bin) | $(OUT)
	$$(WINDRES) $$< -o $$@
endef
$(foreach p,$(PROGS),$(eval $(call prog_rule,$(p))))
$(foreach p,$(PROGS),$(if $(RES_$(call exe_name,$(p))),$(eval $(call res_rule,$(call exe_name,$(p))))))

$(OUT):
	mkdir -p $@

clean:
	rm -f $(EXES) $(DLLFILES) $(foreach p,$(PROGS),$(call res_obj,$(call exe_name,$(p))))

.PHONY: all clean
