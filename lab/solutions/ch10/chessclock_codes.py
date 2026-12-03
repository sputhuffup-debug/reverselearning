"""Preset codes for the chess clock (Chapter 10, Lab 10B). SPOILER: solution file.

load_preset(slot, &base_min, &inc_sec, &delay_sec, &moves) fills four out-parameters from a
scrambled table; unlock_preset then calls preset_code(base_min, inc_sec, delay_sec, moves, slot,
0x7A11), with the last two arguments on the stack.
Usage: python chessclock_codes.py [slot]   (no slot prints all five)
"""
import sys

# The table as stored in .rdata, one row per slot.
PRESETS = [
    (0x020E, 0x0006, 0x005A, 0x0052),
    (0x022C, 0x000F, 0x005A, 0x0052),
    (0x024A, 0x000F, 0x005F, 0x0052),
    (0x030F, 0x001B, 0x005A, 0x007A),
    (0x0208, 0x0007, 0x0058, 0x0052),
]
M = 0xFFFFFFFF


def load_preset(slot):
    p = PRESETS[slot - 1]
    base_min = (p[0] ^ 0x0201) // 3
    inc_sec = ((p[1] ^ 0x00A5) - 160) & M
    delay_sec = p[2] ^ 0x005A
    moves = p[3] ^ 0x0052
    return base_min, inc_sec, delay_sec, moves


def preset_code(base_min, inc_sec, delay_sec, moves, slot, club):
    c = (base_min * 3600 + inc_sec * 60 + delay_sec) & M
    c = (c * 33 + moves) & M
    c ^= slot * 0x10101
    c = (c + club) & M
    return c % 1000000


if __name__ == "__main__":
    slots = [int(sys.argv[1])] if len(sys.argv) > 1 else range(1, 6)
    for s in slots:
        code = preset_code(*load_preset(s), s, 0x7A11)
        print(code if len(sys.argv) > 1 else f"slot {s}: {load_preset(s)} -> {code}")
