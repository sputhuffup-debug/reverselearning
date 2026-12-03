# Chapter 22 labs: walkthroughs

SPOILERS for the two labs in [Chapter 22](../../../docs/chapters/22-just-enough-java.md#labs). Try each lab first. The complete programs are [TelemetrySolution.java](TelemetrySolution.java) and [PuzzleBoxSolution.java](PuzzleBoxSolution.java); CI runs them with the cases in [java.psd1](java.psd1). Run one with `<kit>\jdk\bin\java.exe TelemetrySolution.java A5 07 04 E8 E4 02 03 AB`.

## Lab 22A: The satellite's telemetry packet

**Answer:** for `A5 07 04 E8 E4 02 03 AB`:

```text
Satellite 7
Temperature: -24 C
Battery: 100 %
Solar panels: deployed
Altitude: 515 km
Checksum OK
```

With `AC` as the last byte it prints `Checksum mismatch: computed ab, packet says ac` and exits with 1. The second packet, `A5 0C 04 15 37 01 F4 7A`, is satellite 12: 21 C, battery 55 %, panels stowed, 500 km.

**The path.**

1. `TODO 1`: `Integer.parseInt(args[i], 16)` for each argument, into an `int[]`. The values are 0 to 255, so `E8` is 232.
2. `TODO 2`: check the frame before reading fields: at least 3 bytes, `p[0] == 0xA5`, `p[2] == 4`, and `p.length == 3 + 4 + 1`. Each failure prints `Bad packet:` and calls `System.exit(1)`.
3. `TODO 3`: `sum ^= p[i]` for every byte but the last. A5 ^ 07 ^ 04 ^ E8 ^ E4 ^ 02 ^ 03 = AB, which matches. `String.format("%02x", sum)` prints it as two digits.
4. `TODO 4`:
   - `(byte) p[3]`: 0xE8 is 232 as an `int`, and -24 as a signed byte.
   - `p[4] & 0x7f`: 0xE4 & 0x7F = 0x64 = 100. `(p[4] & 0x80) != 0` is true: deployed.
   - `(p[5] << 8) | p[6]`: 0x02 << 8 = 0x200, | 0x03 = 0x203 = 515.
5. `TODO 5`: one `System.out.println` per line.

**Common slips:** printing `p[3]` without the cast gives 232 C. Masking the battery with `0xff` gives 228 %. Writing `p[5] << 8 + p[6]` shifts by 11, because `+` binds tighter than `<<`; use `|` or parentheses.

**What this teaches:** a packet or file header is a struct in bytes. Check its frame first, then decode each field with the cast or mask its type needs.

## Lab 22B: The puzzle box combination

**Answer:** `Combination: 4-7-1-9-2-6`, `Decoys: 5`, then `The lid clicks open.`

**The path.**

1. Byte i's key is `(0x5A + 3 * i) & 0xff`: 0x5A, 0x5D, 0x60, 0x63 and so on. The `& 0xff` never changes anything here (the largest key is 0x78), but it is the habit that keeps a key in 8 bits.
2. Decoded, the eleven bytes are:

   | i | Note | Key | Decoded | Decoy? | Dial | Digit |
   | --- | --- | --- | --- | --- | --- | --- |
   | 0 | 0xA8 | 0x5A | 0xF2 | yes | | |
   | 1 | 0xE3 | 0x5D | 0xBE | yes | | |
   | 2 | 0x22 | 0x60 | 0x42 | | 4 | 2 |
   | 3 | 0xE5 | 0x63 | 0x86 | yes | | |
   | 4 | 0xC5 | 0x66 | 0xA3 | yes | | |
   | 5 | 0x6D | 0x69 | 0x04 | | 0 | 4 |
   | 6 | 0x4D | 0x6C | 0x21 | | 2 | 1 |
   | 7 | 0x56 | 0x6F | 0x39 | | 3 | 9 |
   | 8 | 0xDD | 0x72 | 0xAF | yes | | |
   | 9 | 0x23 | 0x75 | 0x56 | | 5 | 6 |
   | 10 | 0x6F | 0x78 | 0x17 | | 1 | 7 |

3. Bit 7 (`& 0x80`) marks the decoys: five of them, kept in a `List` to count. For the rest, `(b >> 4) & 0x7` is the dial and `b & 0xf` the digit. Store each digit in an array at its dial number, and add the dial to a `Set`.
4. Join dials 0 to 5 with `-` in a `StringBuilder`: `4-7-1-9-2-6`.

**Common slips:** forgetting the decoys makes dial 3 appear twice (0xBE has dial 3), which the `Set` reports. Using one key for every byte gives nonsense from byte 1 on. Printing the dials in note order gives `2-4-1-9-6-7`.

**What this teaches:** decode by hand two bytes before you write the loop. Then the program only repeats steps you have already checked, which is the method Chapter 23 uses for every script.
