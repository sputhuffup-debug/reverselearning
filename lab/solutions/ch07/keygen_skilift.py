"""Keygen for the Pinecrest chairlift (Chapter 7, Lab 7B). SPOILER: solution file."""
import sys


def pass_number(name: str, day: int) -> int:
    h = (0x5EED + day * 0x101) & 0xFFFFFFFF
    for c in name.upper().encode():
        h = (((h << 5) | (h >> 27)) & 0xFFFFFFFF) ^ c
    return h


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit("usage: keygen_skilift.py NAME DAY")
    print(pass_number(sys.argv[1], int(sys.argv[2])))
