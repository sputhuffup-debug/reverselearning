// Chapter 22, Lab 22A: decode a satellite telemetry packet.
// Run it with the kit's JDK, one hex byte per argument:
//   <kit>\jdk\bin\java.exe Telemetry.java A5 07 04 E8 E4 02 03 AB
//
// Packet layout (one byte each unless noted):
//   0     sync byte, always 0xA5
//   1     satellite number
//   2     payload length N (this ground station only knows N = 4)
//   3..   payload, N bytes:
//           +0  temperature in degrees C, a signed byte
//           +1  power: bit 7 = solar panels deployed, bits 0-6 = battery percent
//           +2  altitude in km, high byte
//           +3  altitude in km, low byte
//   last  checksum: every byte before it XORed together
//
// Skeleton: it compiles and runs as it is, and prints nothing until you fill in the TODOs.

public class Telemetry {

    public static void main(String[] args) {
        // TODO 1: Turn each argument into a number from 0 to 255 and keep them in an int[].
        //         Integer.parseInt(text, 16) reads hex text such as "E8" and returns 232.

        // TODO 2: Check the packet. If there are fewer than 3 bytes, the sync byte is not 0xA5,
        //         the length is not 4, or the number of bytes is not 3 + length + 1, print
        //         "Bad packet: " and the reason, then call System.exit(1).

        // TODO 3: XOR every byte before the checksum. If the result differs from the last byte,
        //         print "Checksum mismatch: computed xx, packet says yy" (two hex digits each,
        //         see String.format) and call System.exit(1).

        // TODO 4: Decode the payload. Cast the temperature to byte to get its sign back.
        //         Use & and a mask for the battery, a single-bit test for the solar panels, and
        //         << with | to join the two altitude bytes.

        // TODO 5: Print one line per field, in this form:
        //         Satellite 7
        //         Temperature: <t> C
        //         Battery: <b> %
        //         Solar panels: deployed (or: stowed)
        //         Altitude: <a> km
        //         Checksum OK
    }
}
