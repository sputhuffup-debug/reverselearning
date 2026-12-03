// Chapter 23, Lab 23A: list every booking in bin/ch23/ferry.exe and name the one on hold.
// Find the manifest and the decoder from the code that uses them, read the XOR key from the
// decoder, then decode each record.
// Skeleton: it compiles and runs as it is, and prints nothing until you fill in the TODOs.
//@category Course.Ch23

import ghidra.app.script.GhidraScript;
import ghidra.program.model.address.Address;
import ghidra.program.model.listing.Function;
import ghidra.program.model.listing.Instruction;
import ghidra.program.model.listing.InstructionIterator;
import ghidra.program.model.mem.MemoryBlock;
import ghidra.program.model.scalar.Scalar;
import ghidra.program.model.symbol.Reference;

public class Ch23LabFerry extends GhidraScript {

    // TODO 1: Replace the zeros with the layout you worked out by hand: the size of one record,
    //         the number of records, the offset and length of the encoded reference, the offsets
    //         of the deck and the flags, and the flag bit main tests before it releases a booking.
    private static final int RECORD_SIZE = 0;
    private static final int COUNT = 0;
    private static final int REF = 0;
    private static final int REF_LEN = 0;
    private static final int DECK = 0;
    private static final int FLAGS = 0;
    private static final int HELD = 0;

    @Override
    protected void run() throws Exception {
        // TODO 2: Find the "No such booking" string and follow its reference to main, as in
        //         Exercise 23.3. Look up findBytes(Address, String), getReferencesTo(Address) and
        //         getFunctionContaining(Address). Print main's address.

        // TODO 3: Walk main's instructions and keep the LEAs whose reference points into the .data
        //         block. More than one may point into the manifest, so keep the lowest address
        //         (Address.compareTo), and remember where the first such LEA is.
        //         Look up Instruction.getReferencesFrom(), getMemoryBlock(Address) and MemoryBlock.getName().

        // TODO 4: The first call after that LEA goes to the decoder. Walk main again, skip
        //         instructions up to the LEA, and take the first call's target (getFlows(), then
        //         getFunctionAt). In the decoder, find the XOR whose getScalar(1) is not null: its
        //         value is the key. Print the decoder's address and the key in hex.

        // TODO 5: Loop over the records. For record i, the start is table + i * RECORD_SIZE.
        //         getBytes the reference and XOR each byte with the key (mask with & 0xff), read the
        //         deck and the flags with getByte, and print one line per booking. Mark the held
        //         one, and print "Held booking: " with its reference at the end.
    }
}
