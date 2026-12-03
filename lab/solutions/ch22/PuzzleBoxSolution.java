// SPOILER: complete solution for Chapter 22, Lab 22B (the starter is lab/ch22/PuzzleBox.java).
// Run it with the kit's JDK:
//   <kit>\jdk\bin\java.exe PuzzleBoxSolution.java

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

public class PuzzleBoxSolution {

    static final int[] NOTE = { 0xA8, 0xE3, 0x22, 0xE5, 0xC5, 0x6D, 0x4D, 0x56, 0xDD, 0x23, 0x6F };

    public static void main(String[] args) {
        int[] digits = new int[8];                      // dial numbers are 3 bits: 0 to 7
        Set<Integer> dials = new HashSet<>();
        List<Integer> decoys = new ArrayList<>();

        for (int i = 0; i < NOTE.length; i++) {
            // TODO 1: each byte has its own key, kept to 8 bits.
            int key = (0x5A + 3 * i) & 0xff;
            int b = NOTE[i] ^ key;

            // TODO 2: bit 7 marks a decoy.
            if ((b & 0x80) != 0) {
                decoys.add(b);
                continue;
            }

            // TODO 3: bits 4-6 are the dial, bits 0-3 the digit.
            int dial = (b >> 4) & 0x7;
            int digit = b & 0xf;
            if (!dials.add(dial)) {
                System.out.println("Dial " + dial + " appears twice: check the decoding.");
                System.exit(1);
            }
            digits[dial] = digit;
        }

        // TODO 4: join the digits from dial 0 upwards.
        StringBuilder sb = new StringBuilder();
        for (int d = 0; d < dials.size(); d++) {
            if (!dials.contains(d)) {
                System.out.println("No real dial " + d + ": check the decoding.");
                System.exit(1);
            }
            if (d > 0) {
                sb.append('-');
            }
            sb.append(digits[d]);
        }
        String combination = sb.toString();
        System.out.println("Combination: " + combination);
        System.out.println("Decoys: " + decoys.size());

        // TODO 5: ask the box.
        System.out.println(lidOpens(combination));
    }

    // The box's own lock, as in the starter.
    static String lidOpens(String combination) {
        if (combination.hashCode() == -1128674500) {
            return "The lid clicks open.";
        }
        return "The lid stays shut.";
    }
}
