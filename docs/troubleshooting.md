# Troubleshooting

This guide takes you from a symptom to a fix. Each section starts with a short decision tree: begin at the top, answer each question, and follow the branch. The notes under the tree explain each fix.

Three habits solve most problems:

- **Read the log first.** Every launcher in the kit appends a block to its own log in `RE-Portable\logs`: `Ghidra.log`, `x64dbg.log`, `x32dbg.log`, `Devkit.log`, `Devkit32.log`, `Atlas.log`, `Workbench.log`, and one for each toolbox launcher (`ImHex.log`, `DIE.log`, `PE-bear.log`, `ProcMon.log`, `ProcExp.log`). The newest block is at the bottom. It starts with a line such as `==== Ghidra.cmd <date> <time> ====` and shows each check and its exit code.
- **Run the launcher with `/check`.** It runs the same checks and writes the log, but starts nothing. For example: `RE-Portable\Ghidra.cmd /check`, then `type RE-Portable\logs\Ghidra.log`.
- **Rerun the build script.** It is safe: it skips what is installed, adds missing files to a damaged tool folder and never deletes anything. Most "file not found" problems end here. [Chapter 1, Exercise 1.3](chapters/01-setting-up-the-lab.md#exercise-13-build-the-kit-15-min) has the command.

If nothing here helps, roll back to your "kit ready" snapshot, or to "clean" and build again. That is what the snapshots are for.

## Ghidra won't start

```text
Ghidra will not start
        |
        v
Read logs\Ghidra.log (or run Ghidra.cmd /check)
        |
        v
Does it say "fix-ghidra-paths.ps1 exit code: 0"?
       / \
     No   Yes
     |     |
     |     v
     |   Does it say "java -version exit code: 0"?
     |        / \
     |      No   Yes
     |      |     |
     |   Rerun    v
     |   the     Is there a "ghidraRun.bat exit code" line?
     |   build        / \
     |   script     No   Yes, not 0
     |   (A)        |     |
     |              |   Read the lines above it (C)
     |          Ghidra is still starting,
     |          or its window is hidden (D)
     v
Read the lines above it (B)
```

**(A) Java doesn't run.** The window said "The kit's Java doesn't run." The log shows `JAVA_HOME=<kit>\jdk` and an error from `java.exe`. Usually the `jdk` folder is missing or incomplete. Rerun the build script: it reads the JDK version Ghidra needs and installs it. If an older JDK was too old for a new Ghidra, the script moved it aside to `jdk.old-<version>`; that folder is safe to ignore.

**(B) The paths could not be updated.** The window said "Could not update Ghidra's paths for this location." Before Java runs, `data\fix-ghidra-paths.ps1` rewrites `ghidra\support\launch.properties` for the kit's current folder. The lines above the exit code show the error:

- A missing `launch.properties`, or a missing `ghidra` folder, means Ghidra is not fully installed. Rerun the build script.
- A missing `data\fix-ghidra-paths.ps1` also means a rerun: the script writes it again.
- "Access is denied" means the kit is in a read-only folder, or a file is open in another program. Move the kit to a folder you can write to, such as `C:\RE\reverselearning\RE-Portable`.

**(C) Ghidra's own launcher failed.** The window said "Ghidra's launcher reported a problem." The lines above `ghidraRun.bat exit code` are Ghidra's own messages. Look for the word "Java" or "JDK": a version complaint means the JDK and Ghidra don't match, which a rerun of the build script with `-Force` fixes.

**(D) No error, but no window.** The first start takes a minute or more. Check the taskbar for a Ghidra window, and wait for it. If it never appears, run `Ghidra.cmd /check` and read the new block of the log.

**A warning about spaces.** "Kit path has spaces and no 8.3 short name" in the log is not an error. Ghidra still starts, but it keeps its settings in `%APPDATA%\ghidra` instead of the kit. Move the kit to a path with no spaces to fix it.

## Ghidra shows the wrong addresses or no functions

```text
Ghidra opened the program, but something looks wrong
        |
        v
Does the Listing's first address start with 14000?
       / \
     No   Yes
     |     |
     |     v
     |   Is there a function to read (FUN_... in the Symbol Tree)?
     |        / \
     |      No   Yes
     |      |     |
     |   Analysis did not   Is the Decompiler empty?
     |   run (B)                 / \
     |                         Yes   No
     |                          |     |
     |                Click inside   Addresses differ from
     |                a function (C) x64dbg's? (D)
     v
Was the format "Portable Executable (PE)"?
       / \
     No   Yes
     |     |
  Import   The image base was
  again (A) changed (D)
```

**(A) The wrong format.** A program imported as "Raw Binary" starts at address `00000000`, has no sections and no functions. In the project window, right-click the program, choose Delete, then import it again with File → Import File. The format must be **Portable Executable (PE)** and the language `x86:LE:64` for the course's programs, or `x86:LE:32` for a 32-bit program.

**(B) Analysis did not run.** If you clicked No when Ghidra asked to analyze the program, there are no functions and few strings. Choose Analysis → Auto Analyze, then click Analyze. Wait until the progress bar at the bottom right is gone before you search.

**(C) The Decompiler is empty.** It shows the function the cursor is in. Click an instruction inside a function in the Listing. If the cursor is on data, such as a string, the Decompiler has nothing to show.

**(D) The addresses are different.** Ghidra shows the program at its image base, `0x140000000` for the course's programs, so addresses look like `140001450`. Windows usually loads a program somewhere else (ASLR), so x64dbg shows other addresses. Both are right. [Chapter 8](chapters/08-first-steps-in-x64dbg.md) shows how to match them. If you changed the base yourself with Window → Memory Map → Set Image Base, set it back to `0x140000000`.

**Every function is named `FUN_...`.** That is normal. The practice programs are built with `-s`, which removes their function names. Only imported functions, such as `strcmp` and `puts`, keep their names.

## x64dbg won't start or won't open a program

```text
x64dbg will not start, or will not open a program
        |
        v
Read logs\x64dbg.log (or run x64dbg.cmd /check)
        |
        v
Does it say "ERROR: debugger not found"?
       / \
     Yes  No
     |     |
  Rerun    v
  the     Does the debugger window open?
  build        / \
  script     No   Yes
  (A)        |     |
         See (B)   v
                 Is the program 64-bit (PE32+)?
                      / \
                    No   Yes
                    |     |
              Use         It stops at once,
              x32dbg (C)  or seems to hang? (D)
```

**(A) The debugger is missing.** The window said "Debugger not found" and gave the path it looked for, `x64dbg\x64\x64dbg.exe` in the kit. Rerun the build script; it adds the missing files.

**(B) No window.** The log ends with `starting x64dbg.exe` and `start exit code: 0`, but nothing appears. Check the taskbar; the window may be behind another one. If Windows security software blocked it, its notification says so. A debugger can look suspicious to such software. Allow it only if you built the kit yourself with the course's script, which checks each download's SHA-256.

**(C) The wrong debugger.** x64dbg opens only 64-bit programs (PE32+), and x32dbg only 32-bit ones (PE32). Every program in the course is PE32+ except Chapter 27's, which are PE32. In the Devkit shell, `objdump -f program.exe` prints `pei-x86-64` for PE32+ and `pei-i386` for PE32. Use `x32dbg.cmd` for a PE32 program.

**(D) It stops at once, or waits.** Both are normal:

- The debugger pauses a new program before its own code runs, at a "System breakpoint" or "Entry breakpoint". Press F9 to run on.
- A console program opens its own console window. When it asks for input, type in that window, not in x64dbg. It may be behind x64dbg's window.

**Arguments with spaces.** Pass a program and its arguments after the launcher's name: `x64dbg.cmd bin\ch18\ex5.exe "two words"`. Quote any argument with a space in it.

## The Devkit shell opens in the wrong folder or `make` fails

```text
The Devkit shell is in the wrong place, or make fails
        |
        v
Read logs\Devkit.log (or run Devkit.cmd /check)
        |
        v
Does it say "not found; using the kit's lab folder"?
       / \
     Yes  No
     |     |
  Fix     v
  lab-   Does "gcc --version exit code" say 0?
  path        / \
  (A)       No   Yes
            |     |
        Rerun     v
        the      Is the error "make: command not found"?
        build         / \
        script      Yes  No
        (B)         |     |
              Not in the   "No rule to make target"? (D)
              Devkit
              shell (C)
```

**(A) The lab folder moved.** The build saves the repo's `lab` folder in `RE-Portable\data\lab-path.txt`. If the repo moves, `Devkit.cmd` prints "Lab folder not found" and opens the kit's own, empty `lab` folder. The log line `lab folder asked for:` shows the path it tried. Edit `data\lab-path.txt` to hold the new path on one line, such as `C:\RE\reverselearning\lab`. Or pass the folder each time: `Devkit.cmd C:\RE\reverselearning\lab`. A path with non-ASCII characters is not saved at all, so pass it instead.

**(B) The compiler is missing.** A non-zero `gcc --version exit code` means `w64devkit\bin\gcc.exe` is missing or damaged. Rerun the build script. The same goes for `Devkit32.cmd` and `w64devkit32`. If `Devkit32.cmd` doesn't exist at all, the 32-bit compiler is not installed: the build printed "32-bit w64devkit not installed", and a rerun adds it.

If the log says `sh.exe not found; starting cmd`, the shell opened as a Command Prompt instead of the Unix-style shell the course uses. Rerun the build script to restore `sh.exe`.

**(C) The wrong window.** "make: command not found", or "'make' is not recognized", means you typed in an ordinary Command Prompt or PowerShell window. Start `RE-Portable\Devkit.cmd` and type the command in the window it opens.

**(D) The wrong folder or target.** "No rule to make target":

- Run `pwd` and `ls`. You should be in the repo's `lab` folder, with a `Makefile` and `ch01`, `ch02` and so on. If not, `cd` there, or fix (A).
- `make chNN` builds only a chapter that has a `lab/chNN` folder. Chapters 3 to 6, for example, have no programs. A missing folder for a chapter that should have one means your copy of the repo is older than the chapter: update it with `git pull`.

## A practice program won't build

```text
make starts, but a program does not build
        |
        v
Does the error say "Permission denied" for an .exe?
       / \
     Yes  No
     |     |
  Close    v
  the     Did you pass OUT=... ?
  program      / \
  (A)        Yes  No
             |     |
        Check     v
        OUT (B)  Does the error name a .c file?
                      / \
                    Yes  No
                    |     |
             Read the     Rerun the build
             first error  script (D)
             (C)
```

**(A) The program is still running.** Windows won't let `gcc` replace an `.exe` that is running. That includes a program paused in x64dbg. Close the program, or close or restart it in the debugger, and run `make` again. Ghidra doesn't lock the file: it works on its own copy in the project.

**(B) A bad `OUT`.** `OUT` must use forward slashes and contain no spaces: `make OUT=C:/RE/out`, not `make OUT=C:\RE\out` or `make OUT="C:/My Files"`. Without `OUT`, programs go in `lab/bin/chNN`.

**(C) A compiler error.** Read the first error; later ones often follow from it. In the course's own sources this means a file changed. If you edited a source, undo the edit with `git checkout -- <file>` or compare it with the repo. A source in `lab/solutions` that is missing means your copy of the repo is incomplete; clone it again or download the ZIP.

**(D) The tools are broken.** An error from `gcc` itself, such as "cannot execute" or a missing `cc1.exe`, means the toolchain is damaged. Rerun the build script, which adds missing files.

**It built, but behaves differently from the chapter.** Run `make clean`, then `make chNN` again, so every program is rebuilt from the current sources. Each chapter's expected answers are checked automatically by the course's tests, so a clean build should match.

## The Note Atlas won't open or won't save

```text
The Note Atlas will not open, or will not save
        |
        v
Does the page open at http://localhost:8765/ ?
       / \
     No   Yes
     |     |
     |     v
     |   What does the page say?
     |     |
     |     +-- "The Atlas server isn't answering"  --> Start Atlas.cmd again,
     |     |                                           then reload the page (D)
     |     +-- "Not saved: ..."                    --> Read the message (E)
     |     |
     |     +-- "changed in another tab or window"  --> Click Reload (F)
     v
Read logs\Atlas.log (or run Atlas.cmd /check)
        |
        v
What does the last ERROR line say?
        |
        +-- "Start-Atlas.ps1 not found"       --> Rerun the build script (A)
        |
        +-- "can't listen on port 8765"       --> Already running, or the port
        |                                         is taken (B)
        +-- "the notes folder isn't writable" --> Fix the folder (C)
        |
        +-- no error                          --> Open the address by hand (G)
```

**(A) The app is missing.** The window said "Note Atlas not found". The build copies the app from the repo's `atlas` folder into the kit's `atlas` folder. Rerun the build script from inside the repo.

**(B) The port is taken.** Only one program can listen on a port. Usually an Atlas window is already open: look for a window titled "Note Atlas" on the taskbar and use it. Otherwise start the Atlas on another port, such as `Atlas.cmd 8766`, and open `http://localhost:8766/`.

**(C) The notes folder can't be written.** The Atlas saves in the kit's `notes` folder and tests it at startup. A read-only folder, such as a kit copied from a read-only drive, fails this test. Copy the kit to a normal folder, or fix the folder's permissions.

**(D) The server stopped.** The page runs in your browser, but saving needs the server. Closing the "Note Atlas" window, pressing Ctrl+C in it, or Settings → Stop the server all stop it. Start `Atlas.cmd` again and reload the page. Edits you made while it was stopped were not saved.

**(E) A save failed.** The status next to the program's name shows "Not saved:" and the reason. The Atlas tries again every few seconds. If the reason mentions the server, see (D); otherwise read the newest `ERROR` line in `logs\Atlas.log`.

**(F) Two tabs edited the same program.** Each save carries a revision number, so an older tab can't overwrite newer notes. Click **Reload** to see the saved version, then make your last edit again. Keep one tab per program to avoid this.

**(G) The browser did not open.** Open `http://localhost:8765/` yourself, or the port you passed to `Atlas.cmd`.

Your notes are safe in all of these cases. They are JSON files in `notes\programs`, each with a `.bak` copy from before the last save, and the build script never touches `notes\`.

## The build script fails

```text
Build-PortableRE.ps1 stops with an error
        |
        v
"running scripts is disabled on this system"?
       / \
     Yes  No
     |     |
  Use      v
  -Execution-   "rate limit" or "403" from api.github.com?
  Policy             / \
  Bypass (A)       Yes  No
                   |     |
             Wait, or    v
             set        "SHA-256 mismatch"?
             GITHUB_         / \
             TOKEN (B)     Yes  No
                           |     |
                     Rerun the   Read the error (D)
                     script (C)
```

**(A) Execution policy.** Windows blocks unsigned scripts by default. Start the script exactly as the README and Chapter 1 show it, with `powershell -ExecutionPolicy Bypass -File .\scripts\Build-PortableRE.ps1 -Destination .\RE-Portable`. This allows the one script to run, and changes no settings.

**(B) The GitHub API rate limit.** The script asks GitHub's API for the latest release of each tool. Without a token, GitHub allows 60 requests an hour from one network address, and a shared network can use them up. Wait an hour and run the script again. Or create a GitHub personal access token with no extra permissions, set it in the same PowerShell window, and run the script again:

```powershell
$env:GITHUB_TOKEN = '<your token>'
powershell -ExecutionPolicy Bypass -File .\scripts\Build-PortableRE.ps1 -Destination .\RE-Portable
```

The script sends the token only to GitHub's API, never with the downloads. Tools that finished before the error are skipped on the rerun.

**(C) A SHA-256 mismatch.** The script checks each download against the hash its publisher gives. A mismatch means the file was damaged or cut short on the way. Run the script again; it downloads the file again into a fresh `_download` folder. If it fails twice in a row, check the VM's network, such as a proxy that rewrites downloads, before you go on. Never edit the script to skip the check.

**(D) Other errors.**

- **A network error** ("The remote name could not be resolved", "Unable to connect"): the VM has no internet access. Check its network adapter in your hypervisor, then rerun.
- **"Could not find application.java.min"**: the `ghidra` folder is incomplete, so the script can't tell which JDK it needs. Rerun the script; it adds Ghidra's missing files first.
- **"No asset matching ..."**: a tool's project renamed its download files. The script can't guess the new name; report it to the course's maintainers.
- **"Self-extractor ... failed"**: w64devkit's archive did not unpack. Check the free disk space and that security software did not block it, then rerun.
- **"... not installed: ..." for a toolbox tool** (ImHex, Detect It Easy, PE-bear, FLOSS, capa, Python, Process Monitor, Process Explorer, ScyllaHide) is a warning, not an error. The build carries on and lists what is missing at the end; rerun it later. Python comes from python.org and the Sysinternals tools from download.sysinternals.com, so a network that blocks those sites stops only those tools. "is not signed by Microsoft" means a Sysinternals download was damaged or replaced on the way: rerun the script, and never run that copy.
- **"32-bit w64devkit not installed"** is a warning, not an error. The 64-bit kit is complete, and `Devkit32.cmd` is missing until a later rerun adds the 32-bit compiler.
- **"The kit is going inside the repo's lab folder"** (or `scripts`, `docs`, `tests`) is a warning about `-Destination`. Use `.\RE-Portable` from the repo folder, as Chapter 1 shows.

After any failed run, run the script again. The script never deletes your files, and it fills in whatever is missing.

## A toolbox program misbehaves

```text
A toolbox program won't start or misbehaves
        |
        v
"... not found ... Run Build-PortableRE.ps1 again"?
       / \
     Yes  No
     |     |
  Rerun the    v
  build (A)   ImHex opens with a blank or black window?
                   / \
                 Yes  No
                 |     |
           Graphics   v
           in the    "floss", "capa", "python" or "diec": command not found?
           VM (B)          / \
                         Yes  No
                         |     |
                   Use the    v
                   Devkit     The file vanished, or Windows Security warned (D)
                   shell (C)
```

**(A) The program isn't there.** Its download failed during the build, which printed a warning and a "Not installed this time" line at the end. Run the build script again. `logs\<name>.log` shows the path the launcher looked for.

**(B) ImHex and graphics.** The kit installs ImHex's NoGPU build, which draws without a graphics card, so it should work in any VM. If the window is still blank, turn on 3D acceleration in your hypervisor's display settings, or give the VM more video memory, and start `ImHex.cmd` again.

**(C) Command-line tools.** `floss`, `capa`, `python`, `diec`, `imhex`, `java`, `analyzeHeadless.bat` and the kit's launchers are on the PATH only in the `Devkit.cmd` and `Devkit32.cmd` shells, not in an ordinary Command Prompt or PowerShell window. Open `Devkit.cmd`. If they are missing there too, check that `RE-Portable\floss\floss.exe` and the others exist, and that `logs\Devkit.log` has the line "toolbox on PATH". A `Devkit.cmd` from an older kit lacks that line: rerun the build to update it. FLOSS and capa take a few seconds on their first start, while they unpack themselves.

**(D) Antivirus.** FLOSS and capa are Python programs packed into one `.exe`, a kind of file some antivirus products flag, and capa's rules describe malware behavior. If Windows Security removed or blocked one, restore it from Windows Security → Virus & threat protection → Protection history, or allow it there, then rerun the build if it is gone. Only do this for the kit's own copy, in the VM.

**Process Monitor asks for administrator rights** every time: it installs a driver to see file and registry activity. Click Yes. Process Monitor and Process Explorer also show Microsoft's license on their first start.

**Workbench.cmd puts the windows in the wrong place.** It uses the main screen and places each window once, as it appears; move them freely afterwards. A window that opens maximized is restored first. If nothing is placed, read `logs\Workbench.log`: each placement is a line starting with `arrange: placed`. Win+Left and Win+Right do the same by hand.

**ScyllaHide isn't in x64dbg's Plugins menu.** Check that `RE-Portable\x64dbg\x64\plugins` holds the ScyllaHide `.dp64` file (and `x32\plugins` the `.dp32`), then restart x64dbg. If not, rerun the build script.

