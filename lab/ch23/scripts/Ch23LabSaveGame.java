// Chapter 23, Lab 23B: rebuild the board from bin/ch23/savegame.exe's save slot.
// Skeleton: it compiles and runs as it is, and prints nothing until you fill in the TODOs.
//@category Course.Ch23

import ghidra.app.script.GhidraScript;
import ghidra.program.model.address.Address;
import ghidra.program.model.listing.Function;
import ghidra.program.model.listing.Instruction;
import ghidra.program.model.listing.InstructionIterator;
import ghidra.program.model.mem.MemoryBlock;
import ghidra.program.model.symbol.Reference;

public class Ch23LabSaveGame extends GhidraScript {

    // TODO 1: Your notes as constants: the slot's header layout, where the piece words start,
    //         how the key for word i is made, and which bits hold each field of a piece.

    @Override
    protected void run() throws Exception {
        // TODO 2: Find main from a string it prints.

        // TODO 3: Find the save slot from the code that uses it.

        // TODO 4: Check the slot's header before you trust it, and read the piece count.

        // TODO 5: Decode every piece word and unpack its fields. Print one line per piece.

        // TODO 6: Print the board, rank 8 at the top, and the square of blue's flag.
    }
}
