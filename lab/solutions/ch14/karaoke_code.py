"""Encore code generator for Chapter 14's Lab 14B (karaoke.exe). SPOILER: solution file.

    python karaoke_code.py Mira 12    prints the encore code for singer Mira, song 12
"""
import sys


def star_rating(name: str) -> float:
    h = 2166136261                      # FNV-1a offset basis
    for ch in name.encode("ascii"):
        h = ((h ^ (ch | 0x20)) * 16777619) & 0xFFFFFFFF
    return 1.0 + (h % 4001) / 1000.0


def song_bonus(song: int) -> float:
    if 40 <= song <= 49:
        return 0.5
    if song < 20:
        return 0.25
    return 0.0


def encore_code(name: str, song: int) -> int:
    return int((star_rating(name) + song_bonus(song)) * 997.0) * 100 + song


if __name__ == "__main__":
    if len(sys.argv) != 3 or not sys.argv[1].isalpha() or not 3 <= len(sys.argv[1]) <= 15:
        sys.exit("usage: karaoke_code.py <name of 3 to 15 letters> <song 1-99>")
    song = int(sys.argv[2])
    if not 1 <= song <= 99:
        sys.exit("song must be 1 to 99")
    print(encore_code(sys.argv[1], song))
