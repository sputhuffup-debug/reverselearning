<#
.SYNOPSIS
    Smoke-tests a built RE-Portable kit: checks the kit's layout, compiles lab\*.c with the kit's
    GCC, runs each practice program with right and wrong answers, and checks that Ghidra's
    portable paths follow the folder. With -Headless it also imports ex1 with Ghidra's
    analyzeHeadless and checks that Ghidra kept its settings inside the kit.

    Works on a local Windows machine as well as in CI. Every failure is reported (as a GitHub
    Actions error annotation when running in Actions) and the script exits 1 if anything failed.

.EXAMPLE
    powershell -ExecutionPolicy Bypass -File .\tests\Test-Kit.ps1 -Kit .\RE-Portable
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)][string]$Kit,
    [string]$LabSource = (Join-Path $PSScriptRoot '..\lab'),
    [string]$OutDir = '',
    [switch]$Headless               # also import ex1 with Ghidra's analyzeHeadless (slower)
)

$ErrorActionPreference = 'Stop'
$Kit       = (Resolve-Path -LiteralPath $Kit).Path.TrimEnd('\')
$LabSource = (Resolve-Path -LiteralPath $LabSource).Path
if (-not $OutDir) { $OutDir = Join-Path ([IO.Path]::GetTempPath()) ('lab-bin-' + [IO.Path]::GetRandomFileName()) }
if (-not (Test-Path -LiteralPath $OutDir)) { New-Item -ItemType Directory $OutDir | Out-Null }

$script:Failures = 0

function Write-Result {
    param([bool]$Ok, [string]$Name, [string]$Detail = '')
    if ($Ok) {
        Write-Host "  PASS  $Name" -ForegroundColor Green
    } else {
        $script:Failures++
        Write-Host "  FAIL  $Name  $Detail" -ForegroundColor Red
        if ($env:GITHUB_ACTIONS) {
            # Annotations show up on the check run, so failures are readable without the full log.
            $msg = ("$Name $Detail" -replace '%', '%25' -replace "`r", '' -replace "`n", '%0A')
            Write-Host "::error title=Test-Kit::$msg"
        }
    }
}

function Invoke-Program {
    # Runs $Exe with $InputLines on stdin. Returns @{ Code; Output }.
    param([string]$Exe, [string[]]$InputLines, [string[]]$Arguments = @(), [string]$WorkingDirectory = '', [int]$TimeoutSec = 15)
    # Feed stdin from a file of raw ASCII bytes. Redirecting through Process.StandardInput on
    # Windows PowerShell 5.1 sends a UTF-8 BOM first, which corrupts the first line read.
    $base = Join-Path $OutDir ('run-' + [IO.Path]::GetRandomFileName())
    $in = "$base.in"; $stdout = "$base.out"; $stderr = "$base.err"
    [IO.File]::WriteAllBytes($in, [Text.Encoding]::ASCII.GetBytes((($InputLines -join "`n") + "`n")))
    $sp = @{ FilePath = $Exe; NoNewWindow = $true; PassThru = $true
             RedirectStandardInput = $in; RedirectStandardOutput = $stdout; RedirectStandardError = $stderr }
    if ($Arguments.Count -gt 0) { $sp.ArgumentList = $Arguments }
    if ($WorkingDirectory)      { $sp.WorkingDirectory = $WorkingDirectory }
    $p = Start-Process @sp
    $null = $p.Handle   # cache the handle so ExitCode is available after exit
    $done = $p.WaitForExit($TimeoutSec * 1000)
    if (-not $done) { $p.Kill() }
    $p.WaitForExit()    # the untimed overload also waits until redirected output is fully written
    $out = ((Get-Content -LiteralPath $stdout -Raw) + (Get-Content -LiteralPath $stderr -Raw))
    if ($null -eq $out) { $out = '' }
    if (-not $done) { return @{ Code = -1; Output = "$out<timed out>" } }
    @{ Code = $p.ExitCode; Output = $out.Trim() }
}

function Test-Program {
    param([string]$Name, [string]$Exe, [string[]]$InputLines, [int]$ExpectCode, [string]$ExpectText, [string[]]$ProgramArgs = @())
    # Quote command-line arguments that contain spaces (or are empty).
    $quoted = @($ProgramArgs | Where-Object { $null -ne $_ } | ForEach-Object { if ($_ -eq '' -or $_ -match '\s') { "`"$_`"" } else { $_ } })
    $r  = Invoke-Program $Exe $InputLines -Arguments $quoted
    $ok = ($r.Code -eq $ExpectCode) -and ($r.Output -like "*$ExpectText*")
    Write-Result $ok $Name "(expected exit $ExpectCode and '$ExpectText'; got exit $($r.Code): $($r.Output))"
}

# --- kit layout ----------------------------------------------------------------
Write-Host "Kit layout ($Kit)"
foreach ($f in @('ghidra\ghidraRun.bat', 'ghidra\support\analyzeHeadless.bat', 'jdk\bin\java.exe',
                 'x64dbg\x64\x64dbg.exe', 'x64dbg\x32\x32dbg.exe', 'w64devkit\bin\gcc.exe', 'w64devkit32\bin\gcc.exe',
                 'Ghidra.cmd', 'x64dbg.cmd', 'x32dbg.cmd', 'Devkit.cmd', 'Devkit32.cmd', 'data\fix-ghidra-paths.ps1',
                 'Atlas.cmd', 'atlas\Start-Atlas.ps1', 'atlas\app\index.html', 'atlas\app\app.js', 'atlas\glossary.md', 'atlas\ghidra\ExportToAtlas.java', 'notes',
                 'Workbench.cmd', 'data\arrange-windows.ps1', 'ImHex.cmd', 'DIE.cmd', 'PE-bear.cmd', 'ProcMon.cmd', 'ProcExp.cmd',
                 'die\die.exe', 'die\diec.exe', 'pe-bear\PE-bear.exe', 'floss\floss.exe', 'capa\capa.exe', 'python\python.exe',
                 'sysinternals\Procmon64.exe', 'sysinternals\procexp64.exe')) {
    Write-Result (Test-Path -LiteralPath (Join-Path $Kit $f)) "exists: $f"
}
$imhex = @('imhex\imhex-gui.exe', 'imhex\imhex.exe') | Where-Object { Test-Path -LiteralPath (Join-Path $Kit $_) }
Write-Result (@($imhex).Count -gt 0) 'exists: imhex\imhex-gui.exe or imhex\imhex.exe'
$scylla = @(Get-ChildItem -LiteralPath (Join-Path $Kit 'x64dbg\x64\plugins') -Filter '*Scylla*.dp64' -ErrorAction SilentlyContinue)
$scylla32 = @(Get-ChildItem -LiteralPath (Join-Path $Kit 'x64dbg\x32\plugins') -Filter '*Scylla*.dp32' -ErrorAction SilentlyContinue)
Write-Result ($scylla.Count -gt 0 -and $scylla32.Count -gt 0) 'ScyllaHide is in x64dbg\x64\plugins and x64dbg\x32\plugins' "(dp64: $($scylla.Count), dp32: $($scylla32.Count))"

# The bundled JDK must be at least the version Ghidra declares.
$appProps = Join-Path $Kit 'ghidra\Ghidra\application.properties'
$minLine  = Select-String -Path $appProps -Pattern '^\s*application\.java\.min\s*=\s*(\d+)' | Select-Object -First 1
$need     = if ($minLine) { [int]$minLine.Matches[0].Groups[1].Value } else { 0 }
$jdkLine  = Select-String -Path (Join-Path $Kit 'jdk\release') -Pattern '^JAVA_VERSION="(\d+)' | Select-Object -First 1
$have     = if ($jdkLine) { [int]$jdkLine.Matches[0].Groups[1].Value } else { 0 }
Write-Result ($need -gt 0 -and $have -ge $need) "JDK $have satisfies Ghidra's minimum $need"

# --- portable paths ------------------------------------------------------------
function Test-PortableBlock {
    param([string]$Root, [string]$Label)
    $props = Get-Content (Join-Path $Root 'ghidra\support\launch.properties')
    $r     = $Root.TrimEnd('\') -replace '\\', '/'
    $begin = @($props | Where-Object { $_ -eq '#PORTABLE-BEGIN' }).Count
    $javaOverrides = @($props | Where-Object { $_ -match '^JAVA_HOME_OVERRIDE=' })
    Write-Result ($begin -eq 1) "$Label exactly one #PORTABLE block" "(found $begin)"
    Write-Result ($javaOverrides.Count -eq 1 -and $javaOverrides[0] -eq "JAVA_HOME_OVERRIDE=$r/jdk") `
        "$Label JAVA_HOME_OVERRIDE points at $r/jdk" "(found: $($javaOverrides -join '; '))"
    # VMARGS can't contain spaces (see fix-ghidra-paths.ps1): expect the 8.3 short path, or no lines at all.
    $vm = $r
    if ($r -match ' ') {
        $vm = $null
        try { $vm = (New-Object -ComObject Scripting.FileSystemObject).GetFolder($Root).ShortPath -replace '\\', '/' } catch { $vm = $null }
        if ($vm -match ' ') { $vm = $null }
    }
    $vmLines = @($props | Where-Object { $_ -match '^VMARGS=-D(application\.settingsdir|user\.home)=' })
    if ($vm) {
        Write-Result ($props -contains "VMARGS=-Dapplication.settingsdir=$vm/data/ghidra-settings") "$Label settingsdir points into the kit ($vm)"
        Write-Result ($props -contains "VMARGS=-Duser.home=$vm/data/home") "$Label user.home points into the kit ($vm)"
    } else {
        Write-Host "  NOTE  $Label no 8.3 short name for a path with spaces; settings stay in %APPDATA%"
        Write-Result ($vmLines.Count -eq 0) "$Label no space-containing VMARGS written" "(found: $($vmLines -join '; '))"
    }
    $script:SettingsInKit = [bool]$vm
}

function Invoke-Launcher {
    # Runs a kit launcher with /check (verify and log, start nothing). Returns @{ Code; Output; Log },
    # where Log is the text that run appended to logs\<name>.log.
    param([string]$Name, [string[]]$More = @())
    $logFile = Join-Path $Kit "logs\$Name.log"
    $before  = 0
    if (Test-Path -LiteralPath $logFile) { $before = (Get-Item -LiteralPath $logFile).Length }
    $r = Invoke-Program 'cmd.exe' @() -Arguments (@('/c', "`"`"$Kit\$Name.cmd`"", '/check') + $More + @('"'))
    $log = ''
    if (Test-Path -LiteralPath $logFile) {
        $all = [IO.File]::ReadAllText($logFile)
        if ($all.Length -ge $before) { $log = $all.Substring([int]$before) } else { $log = $all }
    }
    @{ Code = $r.Code; Output = $r.Output; Log = $log }
}

Write-Host "Launchers and their logs"
# Start from stale paths, so the check proves Ghidra.cmd really rewrites them.
$propsFile = Join-Path $Kit 'ghidra\support\launch.properties'
$kitFwd    = $Kit -replace '\\', '/'
$stale = (Get-Content -LiteralPath $propsFile) | ForEach-Object { $_.Replace("$kitFwd/", 'X:/old-location/') }
Set-Content -LiteralPath $propsFile -Value $stale -Encoding ASCII
$g = Invoke-Launcher 'Ghidra'
Write-Result ($g.Code -eq 0) 'Ghidra.cmd /check exits 0' "(exit $($g.Code): $($g.Output)`n$($g.Log))"
Write-Result ($g.Log -match '==== Ghidra\.cmd ') 'Ghidra.cmd writes logs\Ghidra.log' "(log: $($g.Log))"
Write-Result ($g.Log -match 'fix-ghidra-paths\.ps1 exit code: 0') 'Ghidra.cmd logs a clean path fix' "(log: $($g.Log))"
Write-Result ($g.Log -match 'java -version exit code: 0' -and $g.Log -match 'version "') 'Ghidra.cmd logs the Java check' "(log: $($g.Log))"
foreach ($l in 'x64dbg', 'x32dbg', 'Devkit', 'Devkit32', 'ImHex', 'DIE', 'PE-bear', 'ProcMon', 'ProcExp') {
    $c = Invoke-Launcher $l
    Write-Result ($c.Code -eq 0 -and $c.Log -match "==== $l\.cmd ") "$l.cmd /check exits 0 and logs to logs\$l.log" "(exit $($c.Code): $($c.Output)`n$($c.Log))"
}
$d = Invoke-Launcher 'Devkit'
Write-Result ($d.Log -match 'gcc --version exit code: 0') 'Devkit.cmd /check finds the compiler' "(log: $($d.Log))"
Write-Result ($d.Log -match 'toolbox on PATH: python, floss, capa, diec, imhex, procmon, java, javac, analyzeHeadless, kit launchers') 'Devkit.cmd puts the toolbox on PATH' "(log: $($d.Log))"
Write-Result ($d.Log -match 'fix-ghidra-paths.ps1 exit code: 0') 'Devkit.cmd points analyzeHeadless at the kit''s Java' "(log: $($d.Log))"
Write-Result ($d.Log -match 'CC32DIR=.+/w64devkit32/bin') 'Devkit.cmd names the 32-bit compiler for make' "(log: $($d.Log))"
foreach ($wb in @(@{ Args = @(); Expect = 'layout=halves' }, @{ Args = @('/32', '/atlas'); Expect = 'debugger=x32dbg layout=thirds' })) {
    $w = Invoke-Launcher 'Workbench' $wb.Args
    Write-Result ($w.Code -eq 0 -and $w.Log -match [regex]::Escape($wb.Expect)) "Workbench.cmd /check $($wb.Args -join ' ') exits 0 ($($wb.Expect))" "(exit $($w.Code): $($w.Output)`n$($w.Log))"
    Write-Result ($w.Log -match 'arrange: check: work area \d+x\d+' -and $w.Log -match 'arrange-windows.ps1 -Check exit code: 0') "Workbench.cmd /check $($wb.Args -join ' ') loads the window arranger" "(log: $($w.Log))"
}
$a = Invoke-Launcher 'Atlas'
Write-Result ($a.Code -eq 0 -and $a.Log -match "==== Atlas\.cmd ") 'Atlas.cmd /check exits 0 and logs to logs\Atlas.log' "(exit $($a.Code): $($a.Output)`n$($a.Log))"
Write-Result ($a.Log -match 'Start-Atlas.ps1 -Check exit code: 0' -and $a.Log -match 'port \d+ is free') 'Atlas.cmd /check runs the server check' "(log: $($a.Log))"

Write-Host "Portable paths"
Test-PortableBlock $Kit 'after launcher:'
# Re-applying must be idempotent (no duplicated lines).
& (Join-Path $Kit 'data\fix-ghidra-paths.ps1') -Root $Kit
Test-PortableBlock $Kit 're-applied:'

# --- compile the lab -----------------------------------------------------------
Write-Host "Compile lab (output in $OutDir)"
# Uses lab\Makefile with the kit's make, the same way a student builds from Devkit.cmd.
$make = Join-Path $Kit 'w64devkit\bin\make.exe'
$env:PATH = (Join-Path $Kit 'w64devkit\bin') + ';' + $env:PATH
# The 32-bit compiler for the lab's 32-bit programs, as Devkit.cmd sets it (forward slashes).
if (Test-Path -LiteralPath (Join-Path $Kit 'w64devkit32\bin\gcc.exe')) { $env:CC32DIR = (Join-Path $Kit 'w64devkit32\bin') -replace '\\', '/' }
$built = $false
if ($OutDir -match ' ') {
    Write-Result $false 'make lab' "(OUT path has a space, which make can't handle: $OutDir; pass -OutDir)"
} else {
    $outArg = 'OUT=' + ($OutDir.TrimEnd('\') -replace '\\', '/')
    # The whole lab is close to a hundred programs, so give make far longer than a single program.
    $r = Invoke-Program $make @() -Arguments @('-C', "`"$LabSource`"", $outArg) -TimeoutSec 900
    Write-Host $r.Output
    $built = $r.Code -eq 0
    $tail = (($r.Output -split "`n") | Select-Object -Last 12) -join "`n"
    Write-Result $built 'make lab (every chapter)' "(exit $($r.Code))`n$tail"
    # Nothing should be written next to the sources. (-Include doesn't filter with -LiteralPath on PS 5.1.)
    $stray = @(Get-ChildItem -LiteralPath $LabSource -Recurse -File | Where-Object { $_.Extension -in '.exe', '.o', '.obj' })
    Write-Result ($stray.Count -eq 0) 'make left lab\ clean' "(found: $($stray.FullName -join ', '))"
}

# --- the 32-bit toolchain builds and runs a 32-bit program ---------------------
Write-Host "32-bit toolchain (w64devkit32)"
$gcc32 = Join-Path $Kit 'w64devkit32\bin\gcc.exe'
if (-not (Test-Path -LiteralPath $gcc32)) {
    Write-Result $false 'w64devkit32 installed' "(missing $gcc32)"
} elseif ($OutDir -match ' ') {
    Write-Result $false '32-bit build' "(OUT path has a space: $OutDir)"
} else {
    $exe32 = Join-Path $OutDir 'ex1_32.exe'
    $src   = Join-Path $LabSource 'ch07\ex1_password.c'
    # Run with the 32-bit bin first on PATH, the way Devkit32.cmd sets it up.
    $savedPath = $env:PATH
    $env:PATH  = (Join-Path $Kit 'w64devkit32\bin') + ';' + $env:PATH
    $r = Invoke-Program $gcc32 @() -Arguments @('-O0', '-s', '-Wall', "`"$src`"", '-o', "`"$exe32`"")
    $env:PATH  = $savedPath
    Write-Result ($r.Code -eq 0 -and (Test-Path -LiteralPath $exe32)) 'w64devkit32 gcc builds ch07/ex1' "(exit $($r.Code): $($r.Output))"
    if (Test-Path -LiteralPath $exe32) {
        # PE header: e_lfanew at 0x3C, then "PE\0\0" and the 2-byte machine type (0x14C = x86, 0x8664 = x64).
        $bytes   = [IO.File]::ReadAllBytes($exe32)
        $peOff   = [BitConverter]::ToInt32($bytes, 0x3C)
        $machine = [BitConverter]::ToUInt16($bytes, $peOff + 4)
        Write-Result ($machine -eq 0x14C) 'the 32-bit build is a PE32 (x86) file' ("(machine 0x{0:X})" -f $machine)
        Test-Program '32-bit ex1 right password' $exe32 @('hunter2-ghidra') 0 'Access granted!'
    }
}

# --- Devkit.cmd opens the shell in the repo's lab folder ------------------------
Write-Host "Devkit.cmd"
function ConvertTo-Comparable { param([string]$Path) ($Path.Trim() -replace '\\', '/').TrimEnd('/').ToLowerInvariant() }
$labPathFile = Join-Path $Kit 'data\lab-path.txt'
$saved = if (Test-Path -LiteralPath $labPathFile) { (Get-Content -LiteralPath $labPathFile | Select-Object -First 1) } else { '' }
Write-Result ((ConvertTo-Comparable $saved) -eq (ConvertTo-Comparable $LabSource)) 'data\lab-path.txt points at the repo lab folder' `
    "(found '$saved', expected '$LabSource')"

# Run a copy of Devkit.cmd (in the kit root, so %~dp0 matches) with "start" removed, so its shell
# runs in this window; feed it "pwd" and check where the shell really is.
$probe = Join-Path $Kit ('devkit-probe-' + [IO.Path]::GetRandomFileName() + '.cmd')
$body  = (Get-Content -LiteralPath (Join-Path $Kit 'Devkit.cmd')) | ForEach-Object { $_ -replace '^(\s*)start\s+"[^"]*"\s+', '$1' }
Set-Content -LiteralPath $probe -Value $body -Encoding ASCII
try {
    $cases = @(
        @{ Name = 'no argument -> lab-path.txt'; Args = @();                                   Expect = $LabSource },
        @{ Name = 'argument -> that folder';     Args = @("`"$OutDir`"");                      Expect = $OutDir },
        @{ Name = 'missing folder -> kit lab\';  Args = @("`"$(Join-Path $OutDir 'nope')`"");  Expect = (Join-Path $Kit 'lab') }
    )
    foreach ($c in $cases) {
        $r   = Invoke-Program 'cmd.exe' @('pwd', 'exit') -Arguments (@('/c', "`"`"$probe`"") + $c.Args + @('"'))
        $cwd = (($r.Output -split "`n") | Where-Object { $_ -match '^\s*[A-Za-z]:[/\\]' } | Select-Object -Last 1)
        if ($null -eq $cwd) { $cwd = '' }
        Write-Result ((ConvertTo-Comparable $cwd) -eq (ConvertTo-Comparable $c.Expect)) "Devkit.cmd shell starts in: $($c.Name)" `
            "(expected '$($c.Expect)'; output: $($r.Output))"
    }

    # Every command-line tool in the kit runs by name in the Devkit shell, from any folder.
    $toolCmds = @('python --version', 'java -version', 'javac -version', 'command -v floss', 'command -v capa', 'command -v diec',
                  'command -v imhex', 'command -v Procmon64', 'command -v analyzeHeadless.bat', 'command -v x64dbg.cmd', 'command -v Ghidra.cmd', 'exit')
    $r = Invoke-Program 'cmd.exe' $toolCmds -Arguments @('/c', "`"`"$probe`" `"$OutDir`"`"") -TimeoutSec 180
    foreach ($t in @(@{ Name = 'python'; Re = 'Python 3\.' }, @{ Name = 'floss'; Re = '(?i)[\\/]floss[\\/]floss(\.exe)?\s*$' }, @{ Name = 'capa'; Re = '(?i)[\\/]capa[\\/]capa(\.exe)?\s*$' },
                     @{ Name = 'diec'; Re = '(?i)[\\/]die[\\/]diec(\.exe)?\s*$' }, @{ Name = 'java'; Re = '(?i)openjdk version' }, @{ Name = 'javac'; Re = 'javac \d' },
                     @{ Name = 'imhex'; Re = '(?i)[\\/]imhex[\\/]imhex(\.exe)?\s*$' }, @{ Name = 'Procmon64'; Re = '(?i)[\\/]sysinternals[\\/]Procmon64(\.exe)?\s*$' },
                     @{ Name = 'analyzeHeadless.bat'; Re = '(?i)[\\/]ghidra[\\/]support[\\/]analyzeHeadless\.bat\s*$' },
                     @{ Name = 'x64dbg.cmd'; Re = '(?i)[\\/]x64dbg\.cmd\s*$' }, @{ Name = 'Ghidra.cmd'; Re = '(?i)[\\/]Ghidra\.cmd\s*$' })) {
        $hit = @(($r.Output -split "`r?`n") | Where-Object { $_ -match $t.Re }).Count -gt 0
        Write-Result $hit "Devkit.cmd shell runs $($t.Name) by name" "(output: $($r.Output))"
    }
} finally {
    Remove-Item -LiteralPath $probe -ErrorAction SilentlyContinue
}

# --- run the practice programs, chapter by chapter ----------------------------
# Each lab\chNN\Makefile lists its programs (PROGS = name:source ...); each chapter's answers are in
# lab\solutions\chNN\checks.psd1. Every program must be built and have at least one check.
$exes = @{}
# Keygens run with the kit's Python (python\python.exe), as a student runs them from Devkit.cmd.
$py = $null
if (Test-Path -LiteralPath (Join-Path $Kit 'python\python.exe')) { $py = @{ Source = (Join-Path $Kit 'python\python.exe') } }
else { $py = Get-Command python -ErrorAction SilentlyContinue }
foreach ($chDir in Get-ChildItem -LiteralPath $LabSource -Directory | Where-Object { $_.Name -match '^ch\d+$' -and (Test-Path -LiteralPath (Join-Path $_.FullName 'Makefile')) } | Sort-Object { [int]($_.Name -replace '\D', '') }) {
    $ch = $chDir.Name
    Write-Host "Practice programs: $ch"
    $progLine = Select-String -Path (Join-Path $chDir.FullName 'Makefile') -Pattern '^\s*PROGS\s*=\s*(.+)$' | Select-Object -First 1
    $progs = if ($progLine) { @($progLine.Matches[0].Groups[1].Value -split '\s+' | Where-Object { $_ } | ForEach-Object { ($_ -split ':')[0] }) } else { @() }
    Write-Result ($progs.Count -gt 0) "$ch Makefile lists its programs"
    foreach ($prog in $progs) {
        $exe = Join-Path $OutDir "$ch\$prog.exe"
        $ok  = $built -and (Test-Path -LiteralPath $exe)
        Write-Result $ok "built $ch/$prog.exe"
        if ($ok) { $exes["$ch/$prog"] = $exe }
    }

    $solDir     = Join-Path $LabSource "solutions\$ch"
    $checksFile = Join-Path $solDir 'checks.psd1'
    if (-not (Test-Path -LiteralPath $checksFile)) { Write-Result $false "$ch has lab\solutions\$ch\checks.psd1"; continue }
    $checks = @((Import-PowerShellDataFile -LiteralPath $checksFile).Checks)
    foreach ($prog in $progs) {
        $n = @($checks | Where-Object { $_.Program -eq $prog }).Count
        Write-Result ($n -gt 0) "$ch/$prog has answer checks" "(none in $checksFile)"
    }
    foreach ($c in $checks) {
        $exe = $exes["$ch/$($c.Program)"]
        if (-not $exe) { continue }   # already reported as not built
        $inputLines = @($c.Input)
        if ($c.Keygen) {
            if (-not $py) { Write-Host "  SKIP  $ch $($c.Name) (python not found)"; continue }
            $keygenOut = (& $py.Source -I (Join-Path $solDir $c.Keygen) @($c.KeygenArgs) | Out-String).Trim()
            $inputLines = @($inputLines | ForEach-Object { $_.Replace('{keygen}', $keygenOut) })
        }
        Test-Program "$ch $($c.Name)" $exe $inputLines $c.Exit $c.Expect @($c.Args)
    }
}

# --- Java programs (Chapter 22's labs) -------------------------------------------
# Each lab\solutions\chNN\java.psd1 lists Java sources (in that folder) to run with the kit's JDK as
# single-file programs (java File.java args); each passes like a practice-program check.
$javaExe = Join-Path $Kit 'jdk\bin\java.exe'
foreach ($jf in @(Get-ChildItem -LiteralPath (Join-Path $LabSource 'solutions') -Recurse -Filter 'java.psd1' -ErrorAction SilentlyContinue)) {
    Write-Host "Java programs: $(Split-Path $jf.DirectoryName -Leaf)"
    foreach ($c in @((Import-PowerShellDataFile -LiteralPath $jf.FullName).Java)) {
        $src = Join-Path $jf.DirectoryName $c.Source
        if (-not (Test-Path -LiteralPath $src)) { Write-Result $false "java $($c.Name)" "(missing $src)"; continue }
        Test-Program "java $($c.Name)" $javaExe @($c.Input) $c.Exit $c.Expect (@($src) + @($c.Args))
    }
}

# --- the toolbox's command-line tools on a practice program ---------------------
# The same commands Chapters 1 and 2 have a student run from Devkit.cmd.
$first = $exes['ch01/first']
if ($first) {
    Write-Host "Toolbox command-line tools (on ch01/first.exe)"
    $r = Invoke-Program (Join-Path $Kit 'python\python.exe') @() -Arguments @('-c', '"print(6*7)"') -TimeoutSec 60
    Write-Result ($r.Code -eq 0 -and $r.Output -eq '42') 'python runs' "(exit $($r.Code): $($r.Output))"
    # DIE's MinGW signature often misses the kit's stripped GCC builds (Chapter 2 teaches this), so
    # only the file type is expected; --showdatabase proves the signatures were found and loaded.
    $r = Invoke-Program (Join-Path $Kit 'die\diec.exe') @() -Arguments @("`"$first`"") -TimeoutSec 120
    Write-Result ($r.Code -eq 0 -and $r.Output -match 'PE64') 'diec identifies a 64-bit PE file' "(exit $($r.Code): $($r.Output))"
    $r = Invoke-Program (Join-Path $Kit 'die\diec.exe') @() -Arguments @('--showdatabase') -TimeoutSec 120
    Write-Result ($r.Code -eq 0 -and $r.Output -match 'Main database:' -and $r.Output -match '(?m):\s*[1-9]\d*\s*$') 'diec loads its signature database' "(exit $($r.Code): $($r.Output.Substring(0, [Math]::Min(1500, $r.Output.Length))))"
    $r = Invoke-Program (Join-Path $Kit 'floss\floss.exe') @() -Arguments @('--only', 'static', '--', "`"$first`"") -TimeoutSec 300
    Write-Result ($r.Code -eq 0 -and $r.Output -match 'Unlocked: you reversed your first program') 'floss finds the program''s strings' "(exit $($r.Code): $($r.Output.Substring(0, [Math]::Min(2000, $r.Output.Length))))"
    $r = Invoke-Program (Join-Path $Kit 'capa\capa.exe') @() -Arguments @("`"$first`"") -TimeoutSec 600
    Write-Result ($r.Code -eq 0 -and $r.Output -match 'sha256') 'capa analyzes the program' "(exit $($r.Code): $($r.Output.Substring(0, [Math]::Min(2000, $r.Output.Length))))"
}

# --- Ghidra headless import (optional, takes a minute or two) -------------------
if ($Headless) {
    Write-Host "Ghidra headless import"
    $target = $exes['ch07/ex1']
    if (-not $target) {
        Write-Result $false 'Ghidra headless import' '(ex1 did not compile)'
    } else {
        $projDir  = Join-Path $OutDir 'ghidra-proj'
        New-Item -ItemType Directory $projDir -Force | Out-Null
        $settings = Join-Path $Kit 'data\ghidra-settings'
        $appData  = if ($env:APPDATA) { Join-Path $env:APPDATA 'ghidra' } else { '' }
        $appDataBefore = $appData -and (Test-Path -LiteralPath $appData)
        $log = Join-Path $OutDir 'headless.log'
        $nul = Join-Path $OutDir 'empty.in'
        [IO.File]::WriteAllBytes($nul, [byte[]]@())   # empty stdin, so "Press any key" can't block
        # Same environment Ghidra.cmd sets up: the kit's JDK, not whatever Java the machine has.
        $env:JAVA_HOME = Join-Path $Kit 'jdk'
        $env:PATH      = (Join-Path $Kit 'jdk\bin') + ';' + $env:PATH
        $p = Start-Process -FilePath 'cmd.exe' -NoNewWindow -Wait -PassThru -RedirectStandardOutput $log `
                -RedirectStandardInput $nul `
                -ArgumentList '/c', "`"`"$Kit\ghidra\support\analyzeHeadless.bat`" `"$projDir`" ci -import `"$target`" -deleteProject`""
        $text = Get-Content -LiteralPath $log -Raw
        if ($null -eq $text) { $text = '' }
        $tail = (($text -split "`n") | Select-Object -Last 15) -join "`n"
        $imported = $p.ExitCode -eq 0 -and $text -match 'Import succeeded'
        Write-Result $imported 'analyzeHeadless imports ex1' "(exit $($p.ExitCode))`n$tail"
        if (-not $imported) {
            # Ask Ghidra's launcher helper directly what it makes of the kit's JDK.
            $ls   = Join-Path $Kit 'ghidra\support\LaunchSupport.jar'
            $java = Join-Path $Kit 'jdk\bin\java.exe'
            foreach ($lsArgs in @(@('-jdk_home'), @('-jdk_home', '-save'), @('-vmargs'))) {
                $r = Invoke-Program $java @() -Arguments (@('-cp', "`"$ls`"", 'LaunchSupport', "`"$(Join-Path $Kit 'ghidra')`"") + `
                        ($lsArgs | ForEach-Object { if ($_ -match ' ') { "`"$_`"" } else { $_ } }))
                Write-Host "::warning title=LaunchSupport $($lsArgs[0])::exit $($r.Code): $(($r.Output -replace "`r", '') -replace "`n", '%0A')"
            }
            $lb = Get-Content (Join-Path $Kit 'ghidra\support\launch.bat') | Select-String -Pattern 'LaunchSupport|JAVA_HOME|JAVA_CMD' | ForEach-Object { $_.Line.Trim() }
            Write-Host "::warning title=launch.bat lines::$(($lb -join '%0A') -replace '::', ': :')"
            $lp = Get-Content (Join-Path $Kit 'ghidra\support\launch.properties') | Where-Object { $_ -notmatch '^\s*(#|$)' }
            Write-Host "::warning title=launch.properties settings::$($lp -join '%0A')"
        }
        $settingsUsed = @(Get-ChildItem -LiteralPath $settings -Recurse -Force -ErrorAction SilentlyContinue).Count -gt 0
        if ($script:SettingsInKit) { Write-Result $settingsUsed 'Ghidra wrote its settings into data\ghidra-settings' }
        if ($script:SettingsInKit -and $appData -and -not $appDataBefore) {
            Write-Result (-not (Test-Path -LiteralPath $appData)) 'Ghidra left %APPDATA%\ghidra alone'
        }
    }
}

# --- Ghidra solution scripts (with -Headless) ------------------------------------
# Each lab\solutions\chNN\scripts.psd1 lists solution scripts (Java, in that folder) to run against a
# built program with analyzeHeadless -postScript; each passes when the output contains every Expect.
if ($Headless) {
    $scriptFiles = @(Get-ChildItem -LiteralPath (Join-Path $LabSource 'solutions') -Recurse -Filter 'scripts.psd1' -ErrorAction SilentlyContinue)
    if ($scriptFiles.Count -gt 0) { Write-Host "Ghidra solution scripts" }
    $env:JAVA_HOME = Join-Path $Kit 'jdk'
    $n = 0
    foreach ($sf in $scriptFiles) {
        $solDir = $sf.DirectoryName
        foreach ($sc in @((Import-PowerShellDataFile -LiteralPath $sf.FullName).Scripts)) {
            $n++
            $exe = $exes[$sc.Program]
            if (-not $exe) { Write-Result $false "script $($sc.Name)" "(program $($sc.Program) was not built)"; continue }
            if (-not (Test-Path -LiteralPath (Join-Path $solDir $sc.Script))) { Write-Result $false "script $($sc.Name)" "(missing $($sc.Script) in $solDir)"; continue }
            $projDir = Join-Path $OutDir "script-proj-$n"
            New-Item -ItemType Directory $projDir -Force | Out-Null
            $log = Join-Path $OutDir "script-$n.log"
            $nul = Join-Path $OutDir 'empty.in'
            if (-not (Test-Path -LiteralPath $nul)) { [IO.File]::WriteAllBytes($nul, [byte[]]@()) }
            $scriptArgs = @($sc.ScriptArgs | Where-Object { $_ })
            $p = Start-Process -FilePath 'cmd.exe' -NoNewWindow -Wait -PassThru -RedirectStandardOutput $log -RedirectStandardInput $nul `
                    -ArgumentList '/c', ("`"`"$Kit\ghidra\support\analyzeHeadless.bat`" `"$projDir`" s$n -import `"$exe`" " +
                                         "-scriptPath `"$solDir`" -postScript $($sc.Script) $($scriptArgs -join ' ') -deleteProject`"")
            $text = Get-Content -LiteralPath $log -Raw
            if ($null -eq $text) { $text = '' }
            $missing = @(@($sc.Expect) | Where-Object { $text.IndexOf($_) -lt 0 })
            $tail = (($text -split "`n") | Where-Object { $_ -match 'ERROR|Exception|\.java>' } | Select-Object -Last 30) -join "`n"
            Write-Result ($p.ExitCode -eq 0 -and $missing.Count -eq 0) "script $($sc.Name) ($($sc.Script) on $($sc.Program))" `
                "(exit $($p.ExitCode); missing: $($missing -join ' | '))`n$tail"
        }
    }
}

# --- Note Atlas export script (with -Headless) ------------------------------------
# atlas\ghidra\ExportToAtlas.java writes functions, strings and their XREFs as JSON for the Atlas.
if ($Headless) {
    Write-Host "Note Atlas export from Ghidra"
    $exe = $exes['ch07/ex1']
    $atlasScripts = Join-Path $Kit 'atlas\ghidra'
    if (-not $exe) { Write-Result $false 'ExportToAtlas.java' '(ch07/ex1 was not built)' }
    elseif (-not (Test-Path -LiteralPath (Join-Path $atlasScripts 'ExportToAtlas.java'))) { Write-Result $false 'ExportToAtlas.java is in the kit' "(missing in $atlasScripts)" }
    else {
        $projDir = Join-Path $OutDir 'atlas-proj'
        New-Item -ItemType Directory $projDir -Force | Out-Null
        $json = Join-Path $OutDir 'ex1.atlas.json'
        $log = Join-Path $OutDir 'atlas-export.log'
        $nul = Join-Path $OutDir 'empty.in'
        if (-not (Test-Path -LiteralPath $nul)) { [IO.File]::WriteAllBytes($nul, [byte[]]@()) }
        $env:JAVA_HOME = Join-Path $Kit 'jdk'
        $p = Start-Process -FilePath 'cmd.exe' -NoNewWindow -Wait -PassThru -RedirectStandardOutput $log -RedirectStandardInput $nul `
                -ArgumentList '/c', ("`"`"$Kit\ghidra\support\analyzeHeadless.bat`" `"$projDir`" atlas -import `"$exe`" " +
                                     "-scriptPath `"$atlasScripts`" -postScript ExportToAtlas.java `"$json`" -deleteProject`"")
        $text = Get-Content -LiteralPath $log -Raw
        if ($null -eq $text) { $text = '' }
        $tail = (($text -split "`n") | Where-Object { $_ -match 'ERROR|Exception|\.java>' } | Select-Object -Last 30) -join "`n"
        Write-Result ($p.ExitCode -eq 0 -and $text -match 'Atlas export: \d+ functions') 'ExportToAtlas.java runs headless on ch07/ex1' "(exit $($p.ExitCode))`n$tail"
        $data = $null
        if (Test-Path -LiteralPath $json) { try { $data = Get-Content -LiteralPath $json -Raw | ConvertFrom-Json } catch { $data = $null } }
        Write-Result ($null -ne $data -and $data.format -eq 'ghidra-atlas-import' -and $data.version -eq 1) 'it writes valid JSON in the import format'
        if ($null -ne $data) {
            $fnRvas = @($data.functions | ForEach-Object { $_.rva })
            Write-Result ($data.imageBase -eq '0x140000000') 'the image base is 0x140000000' "($($data.imageBase))"
            Write-Result ($fnRvas.Count -ge 5 -and @($fnRvas | Where-Object { $_ -notmatch '^0x[0-9a-f]+$' }).Count -eq 0) 'functions are listed with RVAs' "($($fnRvas.Count) functions)"
            $granted = @($data.strings | Where-Object { $_.text -eq 'Access granted!' })
            Write-Result ($granted.Count -eq 1) 'the string "Access granted!" is exported' "(found $($granted.Count))"
            if ($granted.Count -eq 1) {
                $refs = @($granted[0].refs)
                Write-Result ($refs.Count -ge 1 -and @($refs | Where-Object { $fnRvas -notcontains $_ }).Count -eq 0) 'its XREF names the function that uses it' "(refs: $($refs -join ', '))"
            }
            Write-Result ($data.sha256 -match '^[0-9a-f]{64}$') 'the SHA-256 is exported' "($($data.sha256))"
        }
    }
}

Write-Host ""
if ($script:Failures -gt 0) {
    Write-Host "$($script:Failures) check(s) failed." -ForegroundColor Red
    exit 1
}
Write-Host "All checks passed." -ForegroundColor Green
