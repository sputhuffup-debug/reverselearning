"""Incubator code for an egg name (Chapter 11, Lab 11B). SPOILER: solution file.

Recovered from the -O2 build: rune() is inlined into incubate's loop (c * 7, then % 26 by the
magic number 0x4EC4EC4F), warmth / 3 uses 0xAAAAAAAB, and turn_egg's % 1000000 uses 0x431BDE83.
incubate and turn_egg end in tail calls (jmp).
Usage: python dragonegg_keygen.py <egg name>   (3 to 12 lowercase letters)
"""
import sys

M = 0xFFFFFFFF


def incubator_code(name: str) -> int:
    warmth = 0x1F
    for ch in name.encode():
        warmth = (warmth * 29 + (ch * 7) % 26) & M
    warmth //= 3
    return (warmth ^ ((len(name) * 0x9E37) & M)) % 1000000


if __name__ == "__main__":
    print(incubator_code(sys.argv[1] if len(sys.argv) > 1 else "emberwing"))
