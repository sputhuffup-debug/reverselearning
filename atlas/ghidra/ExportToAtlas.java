// Exports what Ghidra found in the current program to a JSON file the Note Atlas can import:
// the program's image base and SHA-256, every function (RVA, where it ends, name, thunk or not,
// the functions it calls) and every defined string (RVA, text, encoding, and the functions that
// reference it, its XREFs). The Atlas merges this into a program's notes with "Import from Ghidra";
// it never overwrites what you wrote.
//
// Run it from the Script Manager (it asks where to save), or headless:
//   analyzeHeadless <project dir> <name> -import ex1.exe -scriptPath <kit>\atlas\ghidra
//       -postScript ExportToAtlas.java C:\path\ex1.atlas.json
// Addresses are written as RVAs (offsets from the image base), as the course's notes record them.
//@category NoteAtlas
//@menupath Tools.Note Atlas.Export to Atlas

import java.io.File;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.TreeSet;

import ghidra.app.script.GhidraScript;
import ghidra.program.model.address.Address;
import ghidra.program.model.listing.Data;
import ghidra.program.model.listing.DataIterator;
import ghidra.program.model.listing.Function;
import ghidra.program.model.listing.FunctionIterator;
import ghidra.program.model.symbol.Reference;

public class ExportToAtlas extends GhidraScript {

    private Address base;

    private String rva(Address a) {
        return "0x" + Long.toHexString(a.subtract(base));
    }

    // JSON string with the characters JSON requires escaped.
    private static String q(String s) {
        if (s == null) {
            return "null";
        }
        StringBuilder b = new StringBuilder("\"");
        for (char c : s.toCharArray()) {
            switch (c) {
                case '"': b.append("\\\""); break;
                case '\\': b.append("\\\\"); break;
                case '\n': b.append("\\n"); break;
                case '\r': b.append("\\r"); break;
                case '\t': b.append("\\t"); break;
                default:
                    if (c < 0x20) {
                        b.append(String.format("\\u%04x", (int) c));
                    } else {
                        b.append(c);
                    }
            }
        }
        return b.append('"').toString();
    }

    @Override
    protected void run() throws Exception {
        File out;
        String[] args = getScriptArgs();
        if (args.length > 0) {
            out = new File(args[0]);
        } else if (isRunningHeadless()) {
            out = new File(System.getProperty("user.home"), currentProgram.getName() + ".atlas.json");
        } else {
            out = askFile("Save the export for the Note Atlas", "Save");
        }
        base = currentProgram.getImageBase();

        // Functions: RVA, end (one past the highest address of its body), name, and its callees.
        List<String> functions = new ArrayList<>();
        FunctionIterator fit = currentProgram.getFunctionManager().getFunctions(true);
        int nFunctions = 0;
        while (fit.hasNext() && !monitor.isCancelled()) {
            Function f = fit.next();
            if (f.isExternal()) {
                continue;
            }
            Set<String> calls = new TreeSet<>();
            for (Function callee : f.getCalledFunctions(monitor)) {
                if (!callee.isExternal()) {
                    calls.add(q(rva(callee.getEntryPoint())));
                }
            }
            Address end = f.getBody().getMaxAddress().add(1);
            functions.add("{\"rva\":" + q(rva(f.getEntryPoint())) + ",\"end\":" + q(rva(end)) + ",\"name\":" + q(f.getName())
                + ",\"thunk\":" + f.isThunk() + ",\"calls\":[" + String.join(",", calls) + "]}");
            nFunctions++;
        }

        // Strings: every defined string, and the functions that reference it (its XREFs).
        List<String> strings = new ArrayList<>();
        int nRefs = 0;
        DataIterator dit = currentProgram.getListing().getDefinedData(true);
        while (dit.hasNext() && !monitor.isCancelled()) {
            Data d = dit.next();
            if (!d.hasStringValue()) {
                continue;
            }
            Object v = d.getValue();
            if (v == null) {
                continue;
            }
            String type = d.getDataType().getName().toLowerCase();
            Set<String> refs = new TreeSet<>();
            for (Reference r : getReferencesTo(d.getAddress())) {
                Function from = getFunctionContaining(r.getFromAddress());
                if (from != null) {
                    refs.add(q(rva(from.getEntryPoint())));
                }
            }
            nRefs += refs.size();
            strings.add("{\"rva\":" + q(rva(d.getAddress())) + ",\"text\":" + q(v.toString())
                + ",\"encoding\":" + q(type.contains("unicode") ? "UTF-16LE" : "ASCII") + ",\"refs\":[" + String.join(",", refs) + "]}");
        }

        String json = "{\n\"format\":\"ghidra-atlas-import\",\"version\":1,\n"
            + "\"exported\":" + q(Instant.now().toString()) + ",\n"
            + "\"program\":" + q(currentProgram.getName()) + ",\n"
            + "\"imageBase\":" + q("0x" + Long.toHexString(base.getOffset())) + ",\n"
            + "\"sha256\":" + q(currentProgram.getExecutableSHA256()) + ",\n"
            + "\"functions\":[\n" + String.join(",\n", functions) + "\n],\n"
            + "\"strings\":[\n" + String.join(",\n", strings) + "\n]\n}\n";
        Files.write(out.toPath(), json.getBytes(StandardCharsets.UTF_8));
        println("Atlas export: " + nFunctions + " functions, " + strings.size() + " strings, " + nRefs + " string references -> " + out.getAbsolutePath());
    }
}
