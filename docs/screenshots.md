# Screenshot capture checklist

Chapters 7 and 8 use hand-drawn layout diagrams (`docs/images/*.svg`) because the course is written without a Windows desktop. This checklist lists the real, annotated screenshots to take later on the lab VM, so they can join or replace those diagrams.

Each entry says which program and state to show, what to annotate, the file name, and where it goes. Keep the SVG diagrams: a screenshot joins a diagram unless the entry says it replaces one.

## Before you start

- **Use the kit's versions.** Build the kit with `scripts/Build-PortableRE.ps1` and capture with the Ghidra and x64dbg it installs. Write both version numbers in the commit message that adds the images.
- **Build the programs as students do.** Open `Devkit.cmd` and run `make ch07` from `lab`. Use `bin/ch07/ex1.exe` and `bin/ch07/ex2.exe` exactly as built, stripped and at `-O0`.
- **Start clean.** Use a fresh Ghidra project in the kit's `projects` folder and the default tool layout (no moved or closed panes). In x64dbg, use the default layout and settings.
- **Analyze with the defaults.** Wait for Ghidra's analysis progress bar to finish before you capture.

## Capture guidance

- **Window size.** 1600 x 900 pixels for the whole window, at 100 % display scaling. Crops of one pane may be smaller, but keep text at its normal size; don't scale images down to fit.
- **Theme.** The default light theme in both tools. Don't use a dark theme or custom fonts.
- **Crop.** Crop to the tool window or to the panes named in the entry. Leave out the Windows taskbar, the desktop and other windows.
- **No personal details.** Keep user names, home folders and machine names out of the picture. Put the kit and the repo under a neutral path such as `C:\RE-Portable` and `C:\course`, and check title bars, the Program Trees root, the Log tab and the status bar.
- **No spoilers.** Don't show passwords, serials or keys that the chapter asks students to find. Crop them out or blur them, or capture a state before they appear. The answers stay in the Answer key and `lab/solutions/`.
- **Annotations.** Number callouts in the same order as the matching SVG, using one accent color (orange, `#c2410c`) with white numbers. Use thin boxes or arrows, not heavy shading. Put explanations in the chapter text, not in the image.
- **Format.** Save as PNG, optimized (for example with `oxipng` or `pngcrush`), under about 400 KB each. Name files `docs/images/<tool>-<view>.png`.
- **Alt text.** In the chapter, describe what the picture shows, for example `![Ghidra CodeBrowser with ex1.exe analyzed](../images/ghidra-codebrowser.png)`, and keep the numbered legend under it.

## Ghidra (Chapter 7)

| # | Screenshot | Program and state | Annotate | Save as | Where it goes |
| --- | --- | --- | --- | --- | --- |
| G1 | CodeBrowser overview | `bin/ch07/ex1.exe` after analysis. Cursor in `main` on the `CALL strcmp` line, `main` already renamed. The Decompiler shows `main`. Crop the `strcmp` arguments if the password shows. | The eight callouts of `ghidra-codebrowser.svg`: menu and toolbar, Program Trees, Symbol Tree, Data Type Manager, Listing, Decompiler, Console, status bar. | `ghidra-codebrowser.png` | Chapter 7, "A tour of Ghidra", after step 3. Replaces `ghidra-codebrowser.svg`; keep the legend. |
| G2 | Listing and Decompiler side by side | Same as G1, with the `if` line selected in the Decompiler so the Listing highlights `CALL strcmp`, `TEST EAX,EAX` and the jump. | The highlighted line in each pane, with one arrow between them. Mark the conditional jump. | `ghidra-listing-decompiler.png` | Chapter 7, Exercise 7.1, "What you should see", next to the paragraph "To find the jump". Joins the text; no diagram to replace. |
| G3 | Symbol Tree | `ex1.exe` after analysis. Imports expanded to show the DLL folder with `puts` and `strcmp`. Functions folder expanded to show `FUN_` entries. | Imports, Functions, the filter box. | `ghidra-symbol-tree.png` | Chapter 7, step 4, beside the Symbol Tree bullet. Joins the CodeBrowser picture. |
| G4 | Defined Strings | `ex1.exe`. Window → Defined Strings, filter set to `Access`, the "Access granted!" row selected. | The filter box, the selected row, the Location column. | `ghidra-defined-strings.png` | Chapter 7, the strings-and-references picture after step 7. Joins `ghidra-xrefs.svg` as its first half. |
| G5 | Cross-references | `ex1.exe`, the Listing at "Access granted!" in `.rdata` with `main` renamed, so the XREF reads `main:...`. Then a second capture after double-clicking the XREF, showing the `LEA` in `main`. Optional third capture: the References window from Ctrl+Shift+F. | The label, the `ds` line, the `XREF[1]` annotation; in the second capture, the `LEA` line. | `ghidra-xrefs.png` (and `ghidra-xrefs-target.png`) | Chapter 7, after step 7. Replaces `ghidra-xrefs.svg` once G4 and G5 are both in; keep the legend. |
| G6 | Function Graph | `bin/ch07/ex2.exe` after analysis, `make_serial` renamed, Window → Function Graph open on it. Zoom so every block is readable. | The loop's back edge (the arrow that points up), the entry block, the return block. Don't label the constants. | `ghidra-function-graph.png` | Chapter 7, step 4, the Function Graph sentence, and the Exercise 7.2 stretch goal. New; no diagram to replace. |

## x64dbg (Chapter 8)

| # | Screenshot | Program and state | Annotate | Save as | Where it goes |
| --- | --- | --- | --- | --- | --- |
| X1 | CPU view | `bin/ch07/ex1.exe`, breakpoint on `call strcmp` in `main`, run with the wrong password `wrong`, paused on the breakpoint. Crop the RDX value's string comment and the Arguments pane's text for argument 2 if they show the password. | The nine callouts of `x64dbg-cpu.svg`: toolbar, tab row, disassembly with RIP, info box, registers and flags, Arguments pane, dump, stack, command box and status bar. | `x64dbg-cpu.png` | Chapter 8, "A tour of x64dbg", after step 1. Replaces `x64dbg-cpu.svg`; keep the legend. |
| X2 | Registers | Same state as X1, after one F8 over the `call`. | RAX holding the `strcmp` result, a red (changed) value, RIP, and ZF in the flags area. | `x64dbg-registers.png` | Chapter 8, Exercise 8.1, "What you should see". Joins the text. |
| X3 | Disassembly | Same state as X1, before stepping. | The RIP row, the red breakpoint address, the `test eax,eax`, and the `jne` with its jump arrow. | `x64dbg-disassembly.png` | Chapter 8, step 3 (control execution). Joins the CPU picture. |
| X4 | Stack | Same state as X1. | The top row at RSP, and one "return to" comment. | `x64dbg-stack.png` | Chapter 8, step 2, the Stack bullet. Joins the CPU picture. |
| X5 | Memory dump | Same state as X1, after right-click RCX → Follow in Dump. | The address column, the hex bytes of `wrong` and its `00`, the text column. | `x64dbg-dump.png` | Chapter 8, Exercise 8.1, step 4, and "Reading the dump". Joins the text. |
| X6 | Breakpoints and stepping controls | Same state as X1. Capture the toolbar with tooltips off, plus the Breakpoints tab listing the one breakpoint. | Run, Pause, Step into, Step over, Run to return, Restart, each with its key (F9, F12, F7, F8, Ctrl+F9, Ctrl+F2); the breakpoint row in the Breakpoints tab. | `x64dbg-controls.png` | Chapter 8, step 3. Joins the CPU picture. |

## When the images are in

- Check each picture against the chapter text: pane names, menu paths, keys and callout numbers must match.
- Open each chapter in a Markdown preview, or on GitHub, and check that every new image loads.
- If a screenshot shows the tool differently from the chapter text, fix the text (and the SVG, if it stays), not the picture.
