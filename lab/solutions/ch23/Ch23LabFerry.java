// SPOILER: complete solution for Chapter 23, Lab 23A.
// Lists every booking in bin/ch23/ferry.exe: finds main from the "No such booking." string, finds
// the manifest as the lowest .data address main takes with LEA, finds the decoder as the first call
// after that LEA, reads the XOR key from it, then decodes each record and names the held booking.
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

    // TODO 1: the record layout worked out by hand.
    private static final int RECORD_SIZE = 12;     // the index is multiplied by 12 (three times 4)
    private static final int COUNT = 16;           // the prompt says 16 bookings
    private static final int REF = 0;              // offset of the encoded reference
    private static final int REF_LEN = 6;          // decode_ref's loop runs 6 times
    private static final int DECK = 7;             // offset of the deck number
    private static final int FLAGS = 8;            // offset of the flags byte
    private static final int HELD = 0x04;          // main tests this bit before it releases a booking

    @Override
    protected void run() throws Exception {
        // TODO 2: find the "No such booking." string and follow its reference to main.
        Address text = findBytes(currentProgram.getMinAddress(), "No such booking");
        if (text == null) {
            println("String not found. Is this Chapter 23's ferry.exe?");
            return;
        }
        Reference[] refs = getReferencesTo(text);
        if (refs.length == 0) {
            println("Nothing references the string at " + text);
            return;
        }
        Function main = getFunctionContaining(refs[0].getFromAddress());
        println("main is " + main.getName() + " at " + main.getEntryPoint());

        // TODO 3: the manifest is the lowest .data address that a LEA in main takes. At -O0 a field
        // can get its own LEA (manifest+8 for the flags), so take the minimum.
        Address table = null;
        Address firstLea = null;                                  // where main first takes the table
        InstructionIterator it = currentProgram.getListing().getInstructions(main.getBody(), true);
        while (it.hasNext()) {
            Instruction ins = it.next();
            if (!ins.getMnemonicString().equals("LEA")) {
                continue;
            }
            for (Reference r : ins.getReferencesFrom()) {
                Address to = r.getToAddress();
                MemoryBlock block = getMemoryBlock(to);           // null for stack slots
                if (block == null || !block.getName().equals(".data")) {
                    continue;
                }
                if (firstLea == null) {
                    firstLea = ins.getAddress();
                }
                if (table == null || to.compareTo(table) < 0) {
                    table = to;
                }
            }
        }
        if (table == null) {
            println("No LEA in main takes an address in .data.");
            return;
        }
        println("Manifest at " + table);

        // TODO 4: the decoder is the first call after that LEA; its XOR with a constant is the key.
        Function decoder = null;
        it = currentProgram.getListing().getInstructions(main.getBody(), true);
        while (it.hasNext() && decoder == null) {
            Instruction ins = it.next();
            if (ins.getAddress().compareTo(firstLea) <= 0 || !ins.getFlowType().isCall()) {
                continue;
            }
            Address[] flows = ins.getFlows();                     // where the call goes
            decoder = flows.length > 0 ? getFunctionAt(flows[0]) : null;
        }
        if (decoder == null) {
            println("No call after the LEA.");
            return;
        }
        long key = -1;
        InstructionIterator dit = currentProgram.getListing().getInstructions(decoder.getBody(), true);
        while (dit.hasNext()) {
            Instruction ins = dit.next();
            if (ins.getMnemonicString().equals("XOR") && ins.getNumOperands() == 2) {
                Scalar s = ins.getScalar(1);                      // XOR EDX,0x5c; null for XOR EAX,EAX
                if (s != null) {
                    key = s.getValue();
                }
            }
        }
        if (key < 0) {
            println("No XOR with a constant in " + decoder.getName());
            return;
        }
        println("decoder is " + decoder.getName() + " at " + decoder.getEntryPoint()
                + ", key 0x" + Long.toHexString(key));

        // TODO 5: decode every record and print it; remember the held one.
        String held = null;
        for (int i = 0; i < COUNT && !monitor.isCancelled(); i++) {
            Address rec = table.add((long) i * RECORD_SIZE);      // start of record i
            byte[] enc = getBytes(rec.add(REF), REF_LEN);
            StringBuilder sb = new StringBuilder();
            for (byte b : enc) {
                sb.append((char) ((b ^ key) & 0xff));             // & 0xff: Java bytes are signed
            }
            int deck = getByte(rec.add(DECK)) & 0xff;
            int flags = getByte(rec.add(FLAGS)) & 0xff;
            boolean isHeld = (flags & HELD) != 0;
            println(String.format("%2d %s deck %d flags 0x%02x%s", i + 1, sb, deck, flags, isHeld ? " HELD" : ""));
            if (isHeld) {
                held = sb.toString();
            }
        }
        println("Bookings: " + COUNT);
        println("Held booking: " + (held == null ? "none" : held));
    }
}
