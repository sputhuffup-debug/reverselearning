// Chapter 22, Lab 22B: work out a puzzle box's combination from its maker's note.
// Run it with the kit's JDK:
//   <kit>\jdk\bin\java.exe PuzzleBox.java
//
// The note is the bytes in NOTE below. Byte i was XORed with (0x5A + 3 * i), kept to 8 bits.
// Each decoded byte describes one dial:
//   bit 7       1 = a decoy, written to mislead; ignore it
//   bits 4-6    the dial number, counting from 0 at the left
//   bits 0-3    the digit that dial must show
// The combination is the digit of every real dial, from dial 0 upwards, joined with "-".
//
// Skeleton: it compiles and runs as it is. Fill in the TODOs; lidOpens() tells you when you are right.

public class PuzzleBox {

    static final int[] NOTE = { 0xA8, 0xE3, 0x22, 0xE5, 0xC5, 0x6D, 0x4D, 0x56, 0xDD, 0x23, 0x6F };

    public static void main(String[] args) {
        // TODO 1: Decode each byte of NOTE with its own key.

        // TODO 2: Count the decoys and set them aside.

        // TODO 3: For each real dial, keep its digit at its dial number. A dial number seen twice
        //         means a mistake in TODO 1 or 2: print a message and stop.

        // TODO 4: Build the combination text, such as "1-2-3", and print "Combination: " with it,
        //         then "Decoys: " with the count.

        // TODO 5: Pass the combination to lidOpens and print what it says.
    }

    // Leave this as it is: the box's own lock. It never prints the combination.
    static String lidOpens(String combination) {
        if (combination.hashCode() == -1128674500) {
            return "The lid clicks open.";
        }
        return "The lid stays shut.";
    }
}
