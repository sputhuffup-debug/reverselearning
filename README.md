# reverselearning (portable-re-lab)

A portable reverse-engineering lab kit for Windows, plus a beginner training course that uses it.

## What you get

`scripts/Build-PortableRE.ps1` builds a self-contained `RE-Portable\` folder with:

- **Ghidra** (latest release)
- **Eclipse Temurin JDK**, at the version Ghidra requires
- **x64dbg** (latest snapshot)
- **w64devkit**, a portable GCC toolchain for compiling the practice programs, in 64-bit (`w64devkit\`) and 32-bit (`w64devkit32\`) builds
- **Note Atlas**, the course's note-keeping app: your analysis notes in the browser, saved as JSON in `notes\` (see [atlas/README.md](atlas/README.md))
- Launchers: `Ghidra.cmd`, `x64dbg.cmd`, `x32dbg.cmd`, `Devkit.cmd` (64-bit GCC), `Devkit32.cmd` (32-bit GCC), `Atlas.cmd` (Note Atlas)

Nothing is installed on the system. You can move the folder to another drive or PC, and Ghidra's settings stay inside it.

The repo also has:

- `lab/`: the practice programs, one folder per chapter that introduces programs (for example `lab/ch07/`: a plain-text password and a name-based serial). Spoilers, answer checks and extra-credit hints are in `lab/solutions/chNN/`.
- `atlas/`: the Note Atlas app (a Windows PowerShell server and a browser app), which the build copies into the kit.
- `docs/`: the course, as [chapters](docs/chapters/README.md) in parts (23 written so far). Each chapter teaches its own background, then hands-on exercises, and the last chapter of each part ends with a blind checkpoint. Also running [Ghidra](docs/ghidra-reference.md) and [x64dbg](docs/x64dbg-reference.md) references and the [roadmap](docs/roadmap.md).

Requires Windows with PowerShell 5.1 or later. Use a VM for practice.

## Quick start

```powershell
# first build, or fill in anything missing
powershell -ExecutionPolicy Bypass -File .\scripts\Build-PortableRE.ps1 -Destination .\RE-Portable

# update everything to the latest versions (overwrites, never deletes)
powershell -ExecutionPolicy Bypass -File .\scripts\Build-PortableRE.ps1 -Destination .\RE-Portable -Force
```

Without `-Destination`, the kit goes in `RE-Portable\` at the repo root, whichever folder you run the script from (Git ignores it). The kit is relocatable: to move it, close its tools and move the folder; the launchers fix their paths on the next start.

You can run the script again safely: tools that are already installed are skipped, and your settings and plugins are kept. Launchers from an older kit are updated, and the old copy is kept as `<name>.bak-<date>`. To keep your own edits to a launcher, add the line `rem portable-re-lab: keep` to it.

### Logs and troubleshooting

Every launcher appends a timestamped block to `RE-Portable\logs\<launcher>.log`: the kit path, what it checked (Ghidra's path fix, Java, the debugger, the lab folder and compiler) and what it started. A log moves to `.log.old` once it passes 1 MB. Each launcher also takes `/check`, which runs the checks and writes the log without starting anything:

```bat
RE-Portable\Ghidra.cmd /check
type RE-Portable\logs\Ghidra.log
```

## Building the practice programs

Open `RE-Portable\Devkit.cmd`. Its shell starts in this repo's `lab` folder (the build saves that location in `RE-Portable\data\lab-path.txt`; edit it if you move the repo, or run `Devkit.cmd D:\path\to\lab`). Then:

```sh
make                              # every chapter -> bin/ch07/ex1.exe, bin/ch07/ex2.exe, ...
make ch07                         # one chapter
make OUT=E:/RE-Portable/lab       # or put them somewhere else (-> E:/RE-Portable/lab/ch07/...)
make clean
```

The sources stay where they are. `make` rebuilds only what changed. Keep `OUT` free of spaces (make can't handle them) and use forward slashes.

Then analyze the programs with `Ghidra.cmd` and `x64dbg.cmd`, and keep your notes in the Note Atlas (`Atlas.cmd`).

## License

BSD 3-Clause. See [LICENSE](LICENSE).
