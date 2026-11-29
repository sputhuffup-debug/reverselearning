# Builds every chapter's practice programs into $(OUT)/<chapter>/ (default: bin/ch07/ex1.exe, ...).
# The sources stay where they are.
#
# From the w64devkit shell (Devkit.cmd opens it in this folder):
#   make                          # every chapter
#   make ch07                     # one chapter
#   make OUT=D:/RE-Portable/lab   # somewhere else (-> D:/RE-Portable/lab/ch07/...)
#   make clean
#
# OUT must not contain spaces (a make limitation); use forward slashes.

OUT      ?= bin
CHAPTERS := $(sort $(patsubst %/Makefile,%,$(wildcard ch*/Makefile)))

# Each chapter builds in its own folder, so a relative OUT gets a "../" in front.
ch_out = $(if $(findstring :,$(OUT))$(filter /%,$(OUT)),$(OUT),../$(OUT))/$(1)

# Recipes quote $(MAKE) with forward slashes: when make was started by its full Windows path,
# the shell would read the backslashes as escapes. ($(MAKE) must stay in the recipe line itself
# so make treats it as a recursive call.)

all: $(CHAPTERS)

$(CHAPTERS):
	"$(subst \,/,$(MAKE))" -C $@ OUT=$(call ch_out,$@)

clean:
	$(foreach c,$(CHAPTERS),"$(subst \,/,$(MAKE))" -C $(c) clean OUT=$(call ch_out,$(c)) &&) true

.PHONY: all clean $(CHAPTERS)
