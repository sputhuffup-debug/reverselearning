"""PIN for a locker in the Chapter 14 checkpoint program. SPOILER: solution file.

Usage: python checkpoint_pin.py <locker number 1-99>

pin_ok calls locker_pin(locker, 3, locker / 10, locker % 10, 0x1F2E3D4C, 0x9E3779B1);
the last two arguments are passed on the stack. scramble is inlined twice.
"""
import sys

M = 0xFFFFFFFF


def scramble(x: int) -> int:
    x &= M
    x ^= x >> 13
    x = (x * 0x5BD1E995) & M
    x ^= x >> 15
    return x


def locker_pin(locker, bank, row, col, seed, mult):
    h = scramble(seed + locker * mult)
    h = scramble(h ^ (bank << 16 | row << 8 | col))
    return h % 1000000


def pin_for(locker: int) -> int:
    return locker_pin(locker, 3, locker // 10, locker % 10, 0x1F2E3D4C, 0x9E3779B1)


if __name__ == "__main__":
    print(pin_for(int(sys.argv[1]) if len(sys.argv) > 1 else 42))
