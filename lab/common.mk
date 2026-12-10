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
# Sources ending in .cpp are built with g++.

CC       = gcc
CXX      = g++
WINDRES  = windres
# -O0 keeps the code close to the source; -s strips symbol names so you recover them yourself.
CFLAGS  ?= -O0 -s -Wall
OUT     ?= ../bin/$(CHAPTER)

exe_name = $(word 1,$(subst :, ,$(1)))
exe_src  = $(word 2,$(subst :, ,$(1)))
EXES    := $(foreach p,$(PROGS),$(OUT)/$(call exe_name,$(p)).exe)

all: $(EXES)

res_obj  = $(if $(RES_$(1)),$(OUT)/$(1).res.o)

define prog_rule
$(OUT)/$(call exe_name,$(1)).exe: $(call exe_src,$(1)) $(call res_obj,$(call exe_name,$(1))) | $(OUT)
	$$(if $$(filter %.cpp,$$<),$$(CXX),$$(CC)) $$(if $$(NOSTRIP_$(call exe_name,$(1))),$$(filter-out -s,$$(CFLAGS)),$$(CFLAGS)) $$(CFLAGS_$(call exe_name,$(1))) $$< $(call res_obj,$(call exe_name,$(1))) -o $$@
endef
define res_rule
$(OUT)/$(1).res.o: $(RES_$(1)) $(wildcard *.bin) | $(OUT)
	$$(WINDRES) $$< -o $$@
endef
$(foreach p,$(PROGS),$(eval $(call prog_rule,$(p))))
$(foreach p,$(PROGS),$(if $(RES_$(call exe_name,$(p))),$(eval $(call res_rule,$(call exe_name,$(p))))))

$(OUT):
	mkdir -p $@

clean:
	rm -f $(EXES) $(foreach p,$(PROGS),$(call res_obj,$(call exe_name,$(p))))

.PHONY: all clean
