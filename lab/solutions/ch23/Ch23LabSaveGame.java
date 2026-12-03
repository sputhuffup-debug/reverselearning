// SPOILER: complete solution for Chapter 23, Lab 23B.
// Rebuilds the board from bin/ch23/savegame.exe's save slot: finds main from the "Wrong square."
// string, finds the slot as the .data address main takes with LEA, checks its header, then undoes
// each piece word's rolling XOR key and unpacks its bit fields.
//@category Course.Ch23

import ghidra.app.script.GhidraScript;
import ghidra.program.model.address.Address;
import ghidra.program.model.listing.Function;
import ghidra.program.model.listing.Instruction;
import ghidra.program.model.listing.InstructionIterator;
import ghidra.program.model.mem.MemoryBlock;
import ghidra.program.model.symbol.Reference;

public class Ch23LabSaveGame extends GhidraScript {

    // TODO 1: the slot layout and the key, worked out by hand.
    private static final int COUNT_OFF = 6;        // unsigned short: the number of pieces
    private static final int PIECES = 8;           // the first piece word
    private static final int MAX = 24;             // the slot has room for 24 words
    private static final int KEY_SEED = 0x3C5A;    // key for word i is KEY_SEED + i * KEY_STEP, in 16 bits
    private static final int KEY_STEP = 0x0111;
    private static final String[] KINDS = { "scout", "frigate", "tower", "admiral", "flag" };
    private static final String LETTERS = "sftax";  // board letters, in the same order (x: flag)
    private static final int FLAG = 4;
    private static final int BLUE = 1;

    @Override
    protected void run() throws Exception {
        // TODO 2: find main from the string it prints for a wrong square.
        Address text = findBytes(currentProgram.getMinAddress(), "Wrong square");
        if (text == null) {
            println("String not found. Is this Chapter 23's savegame.exe?");
            return;
        }
        Reference[] refs = getReferencesTo(text);
        if (refs.length == 0) {
            println("Nothing references the string at " + text);
            return;
        }
        Function main = getFunctionContaining(refs[0].getFromAddress());
        println("main is " + main.getName() + " at " + main.getEntryPoint());

        // TODO 3: the slot is the lowest .data address a LEA in main takes.
        Address slot = null;
        InstructionIterator it = currentProgram.getListing().getInstructions(main.getBody(), true);
        while (it.hasNext()) {
            Instruction ins = it.next();
            if (!ins.getMnemonicString().equals("LEA")) {
                continue;
            }
            for (Reference r : ins.getReferencesFrom()) {
                Address to = r.getToAddress();
                MemoryBlock block = getMemoryBlock(to);
                if (block != null && block.getName().equals(".data") && (slot == null || to.compareTo(slot) < 0)) {
                    slot = to;
                }
            }
        }
        if (slot == null) {
            println("No LEA in main takes an address in .data.");
            return;
        }

        // TODO 4: check the header: four magic letters, then the piece count.
        byte[] magic = getBytes(slot, 4);
        StringBuilder m = new StringBuilder();
        for (byte b : magic) {
            m.append((char) (b & 0xff));
        }
        int count = (getByte(slot.add(COUNT_OFF)) & 0xff) | ((getByte(slot.add(COUNT_OFF + 1)) & 0xff) << 8);
        println("Slot at " + slot + ", magic " + m + ", " + count + " pieces");
        if (!m.toString().equals("HSG1") || count > MAX) {
            println("That is not a save slot.");
            return;
        }

        // TODO 5: decode each word and unpack it: bits 0-2 file, 3-5 rank, 6-8 kind, 9 side, 15 captured.
        char[][] board = new char[8][8];
        for (char[] row : board) {
            java.util.Arrays.fill(row, '.');
        }
        String blueFlag = null;
        int captured = 0;
        for (int i = 0; i < count && !monitor.isCancelled(); i++) {
            Address a = slot.add(PIECES + 2L * i);                 // little-endian 16-bit word
            int enc = (getByte(a) & 0xff) | ((getByte(a.add(1)) & 0xff) << 8);
            int w = (enc ^ (KEY_SEED + i * KEY_STEP)) & 0xffff;
            int file = w & 7;
            int rank = (w >> 3) & 7;
            int kind = (w >> 6) & 7;
            int side = (w >> 9) & 1;
            boolean gone = (w & 0x8000) != 0;
            String square = "" + (char) ('a' + file) + (char) ('1' + rank);
            String name = kind < KINDS.length ? KINDS[kind] : "kind " + kind;
            println(String.format("%2d %04x %s %s %s%s", i, w, square, side == BLUE ? "blue" : "red ", name,
                    gone ? " (captured)" : ""));
            if (gone) {
                captured++;
                continue;
            }
            char c = kind < LETTERS.length() ? LETTERS.charAt(kind) : '?';
            board[rank][file] = side == BLUE ? c : Character.toUpperCase(c);
            if (kind == FLAG && side == BLUE && blueFlag == null) {
                blueFlag = square;
            }
        }

        // TODO 6: print the board, rank 8 at the top, and the answer.
        for (int r = 7; r >= 0; r--) {
            println((r + 1) + " " + new String(board[r]));
        }
        println("  abcdefgh   (blue lower case, red upper case; s scout, f frigate, t tower, a admiral, x flag)");
        println("Pieces: " + count + ", captured: " + captured);
        println("Blue flag: " + (blueFlag == null ? "not found" : blueFlag));
    }
}
