# Chapter 26: DLLs and the Windows API. Build all chapters from lab/ with "make", or just this one with "make ch26".
# Each program has its own DLL: vault.dll (linked at load time), greenhouse.dll and radio.dll (loaded at runtime).
# ex1sym and vaultsym.dll keep their symbol names.
CHAPTER = ch26
DLLS = vault:ex1_vault_dll.c vaultsym:ex1_vault_dll.c greenhouse:labA_greenhouse_dll.c:labA_greenhouse.def radio:labB_radio_dll.c
PROGS = ex1:ex1_vault.c greenhouse:labA_greenhouse.c radio:labB_radio.c
NOSTRIP_vaultsym = 1
LINK_ex1 = vault
include ../common.mk
