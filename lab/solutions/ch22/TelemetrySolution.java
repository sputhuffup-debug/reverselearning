// SPOILER: complete solution for Chapter 22, Lab 22A (the starter is lab/ch22/Telemetry.java).
// Run it with the kit's JDK, one hex byte per argument:
//   <kit>\jdk\bin\java.exe TelemetrySolution.java A5 07 04 E8 E4 02 03 AB

public class TelemetrySolution {

    public static void main(String[] args) {
        // TODO 1: each argument as a number from 0 to 255.
        int[] p = new int[args.length];
        for (int i = 0; i < args.length; i++) {
            p[i] = Integer.parseInt(args[i], 16) & 0xff;     // "E8" -> 232
        }

        // TODO 2: check the frame before trusting any field.
        if (p.length < 3) {
            System.out.println("Bad packet: too short");
            System.exit(1);
        }
        if (p[0] != 0xA5) {
            System.out.println("Bad packet: sync byte " + String.format("%02x", p[0]));
            System.exit(1);
        }
        int len = p[2];
        if (len != 4 || p.length != 3 + len + 1) {
            System.out.println("Bad packet: length " + len + ", " + p.length + " bytes");
            System.exit(1);
        }

        // TODO 3: the checksum is every byte before it, XORed together.
        int sum = 0;
        for (int i = 0; i < p.length - 1; i++) {
            sum ^= p[i];
        }
        int given = p[p.length - 1];
        if (sum != given) {
            System.out.println(String.format("Checksum mismatch: computed %02x, packet says %02x", sum, given));
            System.exit(1);
        }

        // TODO 4: decode the payload, which starts at byte 3.
        int temperature = (byte) p[3];                  // the cast brings the sign back: 0xE8 -> -24
        int battery = p[4] & 0x7f;                      // bits 0-6
        boolean solar = (p[4] & 0x80) != 0;             // bit 7
        int altitude = (p[5] << 8) | p[6];              // high byte first

        // TODO 5: one line per field.
        System.out.println("Satellite " + p[1]);
        System.out.println("Temperature: " + temperature + " C");
        System.out.println("Battery: " + battery + " %");
        System.out.println("Solar panels: " + (solar ? "deployed" : "stowed"));
        System.out.println("Altitude: " + altitude + " km");
        System.out.println("Checksum OK");
    }
}
