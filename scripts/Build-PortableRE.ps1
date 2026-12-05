<#
.SYNOPSIS
    Builds (or tops up) a self-contained, portable reverse-engineering kit:
      - Ghidra          (latest GitHub release)
      - Temurin JDK     (the version Ghidra requires, bundled so no Java install is needed)
      - x64dbg          (latest snapshot)
      - w64devkit       (portable GCC toolchain for compiling practice programs)
      - w64devkit32     (the same toolchain for 32-bit x86 programs)
      - Note Atlas      (the course's note-keeping app, copied from the repo's atlas\ folder)

    Safe to re-run. For each tool:
      - already installed (its main file is present)  -> skipped, nothing downloaded
      - folder exists but is incomplete                -> downloaded, and only MISSING files are added
      - folder missing                                 -> downloaded and installed
    Existing files are never overwritten unless you pass -Force, and nothing is ever deleted,
    so your x64dbg settings/plugins and Ghidra settings are kept. Notes saved by the Note Atlas live
    in notes\ and are never touched; the app itself (atlas\) is kept up to date like the launchers.

    Without -Destination the kit goes in RE-Portable\ at the repo root (next to scripts\ and lab\),
    whatever folder you run the script from. Git ignores it.

.EXAMPLE
    powershell -ExecutionPolicy Bypass -File .\scripts\Build-PortableRE.ps1                  # -> <repo>\RE-Portable
    powershell -ExecutionPolicy Bypass -File .\scripts\Build-PortableRE.ps1 -Destination D:\RE
    powershell -ExecutionPolicy Bypass -File .\scripts\Build-PortableRE.ps1 -Force           # update: overwrite with latest versions
#>
[CmdletBinding()]
[Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSReviewUnusedParameter', 'Force',
    Justification = 'Used by the helper functions (Install-Component, Merge-Tree, Write-IfMissing) via script scope.')]
param(
    [string]$Destination = '',      # default: RE-Portable\ at the repo root
    [int]$JdkVersion = 0,           # 0 = use the minimum JDK version the installed Ghidra declares
    [switch]$Force                  # download everything again and overwrite existing files (never deletes)
)

$ErrorActionPreference = 'Stop'
$ProgressPreference    = 'SilentlyContinue'   # makes Invoke-WebRequest much faster on PS 5.1

# The default kit location is the repo root, not the current folder, so running the script from
# inside scripts\ (or anywhere else) doesn't scatter kits around.
$RepoRoot = Split-Path $PSScriptRoot -Parent
if (-not $Destination) { $Destination = Join-Path $RepoRoot 'RE-Portable' }
# Resolve against PowerShell's current location (not the process directory, which can differ).
$destFull = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Destination).TrimEnd('\')
foreach ($inside in 'scripts', 'lab', 'docs', 'tests') {
    $folder = (Join-Path $RepoRoot $inside).TrimEnd('\')
    if ($destFull.StartsWith($folder + '\', [StringComparison]::OrdinalIgnoreCase) -or $destFull -ieq $folder) {
        Write-Warning "The kit is going inside the repo's $inside\ folder ($destFull). The usual place is $(Join-Path $RepoRoot 'RE-Portable'); the kit can be moved there at any time."
    }
}
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$Headers = @{ 'User-Agent' = 'Build-PortableRE'; 'Accept' = 'application/vnd.github+json' }
# Optional: a token raises the GitHub API rate limit (60/hour unauthenticated). Used for API calls only, never downloads.
if ($env:GITHUB_TOKEN) { $Headers['Authorization'] = "Bearer $env:GITHUB_TOKEN" }

# --- helpers -----------------------------------------------------------------
function Get-LatestAsset {
    param([string]$Repo, [string]$Pattern)
    $rel   = Invoke-RestMethod "https://api.github.com/repos/$Repo/releases/latest" -Headers $Headers
    $asset = $rel.assets | Where-Object { $_.name -match $Pattern } | Select-Object -First 1
    if (-not $asset) { throw "No asset matching '$Pattern' in $Repo release $($rel.tag_name)" }
    Write-Host "  $Repo -> $($rel.tag_name) ($($asset.name))"
    $asset
}

function Get-AssetSha {
    param($Asset)
    if ($Asset.digest -match '^sha256:(.+)$') { $Matches[1] } else { $null }
}

function Save-File {
    param([string]$Url, [string]$OutFile, [string]$Sha256)
    Write-Host "  Downloading $(Split-Path $OutFile -Leaf)..."
    Invoke-WebRequest $Url -OutFile $OutFile -Headers @{ 'User-Agent' = 'Build-PortableRE' } -UseBasicParsing
    if ($Sha256) {
        $actual = (Get-FileHash $OutFile -Algorithm SHA256).Hash
        if ($actual -ne $Sha256.ToUpper()) { throw "SHA-256 mismatch for $OutFile`n expected $Sha256`n got      $actual" }
        Write-Host "  SHA-256 verified."
    }
}

function Expand-ToTemp {
    # Extracts a .zip (or a 7-Zip self-extracting .exe) into a fresh temp folder.
    # Returns the single top-level folder inside it, or the temp folder itself if there is more than one item.
    param([string]$Archive)
    $tmp = Join-Path $Work ([IO.Path]::GetRandomFileName())
    New-Item -ItemType Directory $tmp | Out-Null
    if ($Archive -like '*.zip') {
        Expand-Archive $Archive -DestinationPath $tmp
    } else {
        $p = Start-Process -FilePath $Archive -ArgumentList "-o`"$tmp`"", '-y' -Wait -PassThru -WindowStyle Hidden
        if ($p.ExitCode -ne 0) { throw "Self-extractor $Archive failed with exit code $($p.ExitCode)" }
    }
    $items = @(Get-ChildItem $tmp -Force)
    if ($items.Count -eq 1 -and $items[0].PSIsContainer) { $items[0].FullName } else { $tmp }
}

function Merge-Tree {
    # Copies $Src into $Dst. Existing files are skipped (or overwritten with -Force). Nothing is deleted.
    param([string]$Src, [string]$Dst)
    $Src = (Resolve-Path -LiteralPath $Src).Path.TrimEnd('\')
    if (-not (Test-Path -LiteralPath $Dst)) { New-Item -ItemType Directory $Dst | Out-Null }
    $added = 0; $skipped = 0; $replaced = 0
    foreach ($item in Get-ChildItem -LiteralPath $Src -Recurse -Force) {
        $target = Join-Path $Dst $item.FullName.Substring($Src.Length + 1)
        if ($item.PSIsContainer) {
            if (-not (Test-Path -LiteralPath $target)) { New-Item -ItemType Directory $target | Out-Null }
        } elseif ($Extension.Count -and $item.Name -ne 'Makefile' -and $Extension -notcontains $item.Extension.ToLowerInvariant()) {
            continue
        } elseif (Test-Path -LiteralPath $target) {
            if ($Force) { Copy-Item -LiteralPath $item.FullName $target -Force; $replaced++ } else { $skipped++ }
        } else {
            Copy-Item -LiteralPath $item.FullName $target; $added++
        }
    }
    Write-Host "  Files added: $added, kept existing: $skipped, overwritten: $replaced"
}

function Install-Component {
    # $Fetch downloads + extracts and returns the folder whose contents belong in $Folder.
    param([string]$Name, [string]$Folder, [string]$Marker, [scriptblock]$Fetch)
    $dst = Join-Path $Destination $Folder
    if (-not $Force -and (Test-Path -LiteralPath (Join-Path $dst $Marker))) {
        Write-Host "  $Name already installed in $Folder\ - skipping."
        return
    }
    if (Test-Path -LiteralPath $dst) { Write-Host "  $Folder\ exists but is incomplete (or -Force); adding missing files." }
    $src = & $Fetch
    Merge-Tree $src $dst
}

function Copy-ChangedFile {
    # Copies $Src into $Dst, replacing only files whose content differs. Used for kit-owned code
    # (the Note Atlas app) that should follow the repo. Nothing is deleted. With -Extension, only
    # files with those extensions (and files named Makefile) are copied.
    param([string]$Src, [string]$Dst, [string[]]$Extension = @())
    $Src = (Resolve-Path -LiteralPath $Src).Path.TrimEnd('\')
    if (-not (Test-Path -LiteralPath $Dst)) { New-Item -ItemType Directory $Dst | Out-Null }
    $added = 0; $same = 0; $updated = 0
    foreach ($item in Get-ChildItem -LiteralPath $Src -Recurse -Force) {
        $target = Join-Path $Dst $item.FullName.Substring($Src.Length + 1)
        if ($item.PSIsContainer) {
            if (-not (Test-Path -LiteralPath $target)) { New-Item -ItemType Directory $target | Out-Null }
        } elseif ($Extension.Count -and $item.Name -ne 'Makefile' -and $Extension -notcontains $item.Extension.ToLowerInvariant()) {
            continue
        } elseif (-not (Test-Path -LiteralPath $target)) {
            Copy-Item -LiteralPath $item.FullName $target; $added++
        } elseif ((Get-FileHash -LiteralPath $item.FullName).Hash -ne (Get-FileHash -LiteralPath $target).Hash) {
            Copy-Item -LiteralPath $item.FullName $target -Force; $updated++
        } else { $same++ }
    }
    Write-Host "  Files added: $added, updated: $updated, unchanged: $same"
}

function Write-IfMissing {
    param([string]$Path, [string]$Content)
    if ((Test-Path -LiteralPath $Path) -and -not $Force) {
        Write-Host "  $(Split-Path $Path -Leaf) exists - skipping."
        return
    }
    Set-Content -LiteralPath $Path $Content -Encoding ASCII
    Write-Host "  Wrote $(Split-Path $Path -Leaf)"
}

# Generated launchers carry this marker. When the kit's launchers change, bump the number: the build
# then replaces older copies (keeping a .bak-<time> backup), so old kits pick up fixes on a re-run.
$LauncherVersion = 2
$LauncherMarker  = "portable-re-lab launcher v$LauncherVersion"

function Write-Launcher {
    # Writes a generated launcher. Skips it if it is already this version (unless -Force) or if the
    # user marked it "portable-re-lab: keep"; otherwise backs up the old file and writes the new one.
    param([string]$Path, [string]$Content)
    $name = Split-Path $Path -Leaf
    if (Test-Path -LiteralPath $Path) {
        $old = Get-Content -LiteralPath $Path -Raw
        if ($null -eq $old) { $old = '' }
        if ($old -match 'portable-re-lab: keep') {
            Write-Host "  $name is marked 'portable-re-lab: keep' - leaving it alone."
            return
        }
        if (-not $Force -and $old.Contains($LauncherMarker)) {
            Write-Host "  $name is up to date - skipping."
            return
        }
        $bak = "$Path.bak-" + (Get-Date -Format 'yyyyMMdd-HHmmss')
        Copy-Item -LiteralPath $Path $bak
        Write-Host "  $name is from an older kit (or -Force); replaced it. Previous copy: $(Split-Path $bak -Leaf)"
    }
    Set-Content -LiteralPath $Path $Content -Encoding ASCII
    Write-Host "  Wrote $name"
}

function Get-JdkMajor {
    # Reads JAVA_VERSION from <jdk>\release, returns the major version or 0 if unknown.
    param([string]$JdkDir)
    $rel = Join-Path $JdkDir 'release'
    if (-not (Test-Path $rel)) { return 0 }
    $m = Select-String -Path $rel -Pattern '^JAVA_VERSION="(\d+)' | Select-Object -First 1
    if ($m) { [int]$m.Matches[0].Groups[1].Value } else { 0 }
}

# --- folders (created only if missing) ---------------------------------------
if (-not (Test-Path -LiteralPath $Destination)) { New-Item -ItemType Directory $Destination | Out-Null }
foreach ($d in @('data\ghidra-settings', 'data\home', 'projects', 'lab', 'notes')) {
    $p = Join-Path $Destination $d
    if (-not (Test-Path -LiteralPath $p)) { New-Item -ItemType Directory $p | Out-Null }
}
$Destination = (Resolve-Path $Destination).Path
$Work = Join-Path $Destination '_download'
if (Test-Path $Work) { Remove-Item $Work -Recurse -Force }   # leftovers from an interrupted run
New-Item -ItemType Directory $Work | Out-Null

try {
    # --- Ghidra --------------------------------------------------------------
    Write-Host "[1/5] Ghidra"
    Install-Component 'Ghidra' 'ghidra' 'ghidraRun.bat' {
        $a = Get-LatestAsset 'NationalSecurityAgency/ghidra' '^ghidra_.*_PUBLIC_.*\.zip$'
        $f = Join-Path $Work $a.name
        Save-File $a.browser_download_url $f (Get-AssetSha $a)
        Expand-ToTemp $f
    }

    # --- JDK -----------------------------------------------------------------
    Write-Host "[2/5] Temurin JDK"
    if ($JdkVersion -eq 0) {
        $appProps = Join-Path $Destination 'ghidra\Ghidra\application.properties'
        $minLine  = Select-String -Path $appProps -Pattern '^\s*application\.java\.min\s*=\s*(\d+)' | Select-Object -First 1
        if (-not $minLine) { throw "Could not find application.java.min in $appProps; rerun with -JdkVersion NN" }
        $JdkVersion = [int]$minLine.Matches[0].Groups[1].Value
        Write-Host "  Ghidra requires JDK $JdkVersion+"
    }
    $jdkDir = Join-Path $Destination 'jdk'
    $have   = Get-JdkMajor $jdkDir
    if ($have -gt 0 -and $have -lt $JdkVersion) {
        # Mixing two JDK versions in one folder would break it, so set the old one aside instead.
        $old = "$jdkDir.old-$have"
        Write-Host "  Existing JDK $have is too old for this Ghidra; moving it to $(Split-Path $old -Leaf)\"
        Move-Item $jdkDir $old
    }
    Install-Component "JDK $JdkVersion" 'jdk' 'bin\java.exe' {
        $meta = Invoke-RestMethod "https://api.adoptium.net/v3/assets/latest/$JdkVersion/hotspot?architecture=x64&image_type=jdk&os=windows&vendor=eclipse"
        $pkg  = $meta[0].binary.package
        Write-Host "  $($meta[0].release_name) ($($pkg.name))"
        $f = Join-Path $Work $pkg.name
        Save-File $pkg.link $f $pkg.checksum
        Expand-ToTemp $f
    }

    # --- x64dbg --------------------------------------------------------------
    Write-Host "[3/5] x64dbg"
    Install-Component 'x64dbg' 'x64dbg' 'x64\x64dbg.exe' {
        $a = Get-LatestAsset 'x64dbg/x64dbg' '^snapshot_.*\.zip$'
        $f = Join-Path $Work $a.name
        Save-File $a.browser_download_url $f (Get-AssetSha $a)
        $root = Expand-ToTemp $f
        $rel  = Join-Path $root 'release'
        if (Test-Path $rel) { $rel } else { $root }
    }

    # --- w64devkit (GCC) -----------------------------------------------------
    Write-Host "[4/5] w64devkit (GCC compiler)"
    Install-Component 'w64devkit' 'w64devkit' 'bin\gcc.exe' {
        # v2+ ships a 7-Zip self-extracting exe (w64devkit-x64-2.11.0.7z.exe); older versions shipped a .zip.
        $a = Get-LatestAsset 'skeeto/w64devkit' '^w64devkit-(x64-)?[\d.]+(\.7z)?\.(exe|zip)$'
        $f = Join-Path $Work $a.name
        Save-File $a.browser_download_url $f (Get-AssetSha $a)
        Expand-ToTemp $f
    }

    # --- w64devkit, 32-bit (GCC for x86) -----------------------------------------
    # The same toolchain built for 32-bit x86 (w64devkit-x86-<ver>.7z.exe; older releases named it
    # i686), for the course's 32-bit programs. Kept apart in w64devkit32\ so the two never mix.
    Write-Host "[5/5] w64devkit32 (32-bit GCC compiler)"
    try {
        Install-Component 'w64devkit32' 'w64devkit32' 'bin\gcc.exe' {
            $a = Get-LatestAsset 'skeeto/w64devkit' '^w64devkit-(x86|i686)-[\d.]+(\.7z)?\.(exe|zip)$'
            $f = Join-Path $Work $a.name
            Save-File $a.browser_download_url $f (Get-AssetSha $a)
            Expand-ToTemp $f
        }
    } catch {
        # Not fatal: the 64-bit kit is complete without it. Re-run the script later to add it.
        Write-Warning "32-bit w64devkit not installed: $($_.Exception.Message)"
    }

    # --- Note Atlas -------------------------------------------------------------
    # The course's note-keeping app (atlas\Start-Atlas.ps1 serves atlas\app on localhost). It is
    # kit code, so changed files are refreshed from the repo on every run. The notes it saves live
    # in notes\, which the build creates once and never touches again.
    Write-Host "Note Atlas"
    $atlasSrc = Join-Path $RepoRoot 'atlas'
    if (Test-Path -LiteralPath (Join-Path $atlasSrc 'Start-Atlas.ps1')) {
        Copy-ChangedFile $atlasSrc (Join-Path $Destination 'atlas')
        # The course glossary, which the Atlas shows on its Glossary page.
        $glossary = Join-Path $RepoRoot 'docs\glossary.md'
        $kitGlossary = Join-Path $Destination 'atlas\glossary.md'
        if (Test-Path -LiteralPath $glossary) {
            if (-not (Test-Path -LiteralPath $kitGlossary) -or (Get-FileHash -LiteralPath $glossary).Hash -ne (Get-FileHash -LiteralPath $kitGlossary).Hash) {
                Copy-Item -LiteralPath $glossary $kitGlossary -Force
                Write-Host "  Copied the course glossary."
            }
        }
        # A copy of the course for the Atlas's Manual page, used when the repo isn't next to the kit
        # (the Manual reads the repo itself when it can). Lab sources only, never built programs.
        Write-Host "  Course copy for the Manual (atlas\course):"
        Copy-ChangedFile (Join-Path $RepoRoot 'docs') (Join-Path $Destination 'atlas\course\docs')
        Copy-ChangedFile (Join-Path $RepoRoot 'lab') (Join-Path $Destination 'atlas\course\lab') -Extension '.c', '.h', '.java', '.py', '.md', '.psd1', '.mk', '.txt'
    } else {
        Write-Warning "No atlas\ folder next to scripts\ ($atlasSrc); the Note Atlas is not installed."
    }

    # --- launchers (updated when the kit's launcher version changes) ----------
    # Every launcher logs to logs\<name>.log in the kit (rotated to .log.old past 1 MB), for local
    # debugging, and takes /check: verify and log, without starting anything (CI uses it).
    Write-Host "Launchers"
    $logDir = Join-Path $Destination 'logs'
    if (-not (Test-Path -LiteralPath $logDir)) { New-Item -ItemType Directory $logDir | Out-Null }

    # Shared start of every .cmd launcher: marker, log setup and a header line.
    $cmdHead = @'
@echo off
rem __MARKER__ - generated by Build-PortableRE.ps1, which updates this file when the kit changes.
rem To keep your own edits instead, add a line: rem portable-re-lab: keep
setlocal
set "ROOT=%~dp0"
set "LOGDIR=%ROOT%logs"
if not exist "%LOGDIR%\" mkdir "%LOGDIR%"
set "LOG=%LOGDIR%\__NAME__.log"
if exist "%LOG%" for %%F in ("%LOG%") do if %%~zF GTR 1048576 move /y "%LOG%" "%LOG%.old" >nul
>>"%LOG%" echo(
>>"%LOG%" echo ==== __NAME__.cmd %DATE% %TIME% ====
>>"%LOG%" echo ROOT=%ROOT%
'@

    # Rewrites Ghidra's launch.properties with the kit's *current* location on every launch,
    # so the folder stays portable even if its drive letter or path changes.
    Write-Launcher (Join-Path $Destination 'data\fix-ghidra-paths.ps1') (@'
# __MARKER__ - generated by Build-PortableRE.ps1. Its output goes to logs\Ghidra.log.
param([string]$Root)
$ErrorActionPreference = 'Stop'
# Tolerate a stray quote or trailing backslash from the caller's command line.
$Root  = $Root.Trim().Trim('"').TrimEnd('\')
$props = Join-Path $Root 'ghidra\support\launch.properties'
Write-Output "Kit root: $Root"
Write-Output "Properties: $props"
$r     = $Root -replace '\\', '/'
$out = @(); $skip = $false
foreach ($l in Get-Content $props) {
    if ($l -eq '#PORTABLE-BEGIN') { $skip = $true; continue }
    if ($l -eq '#PORTABLE-END')   { $skip = $false; continue }
    if (-not $skip -and $l -notmatch '^JAVA_HOME_OVERRIDE=') { $out += $l }
}
$out += '#PORTABLE-BEGIN'
$out += "JAVA_HOME_OVERRIDE=$r/jdk"
# launch.bat passes VMARGS to java unquoted (a space splits them), and Ghidra's LaunchSupport reads
# application.settingsdir literally (quotes would become part of the path). So a path with a space
# uses its 8.3 short form; without one, settings stay in %APPDATA%\ghidra.
$vm = $r
if ($r -match ' ') {
    $vm = $null
    try { $vm = (New-Object -ComObject Scripting.FileSystemObject).GetFolder($Root).ShortPath -replace '\\', '/' } catch { $vm = $null }
    if ($vm -match ' ') { $vm = $null }
    if (-not $vm) { Write-Warning "Kit path has spaces and no 8.3 short name: Ghidra settings will be kept in %APPDATA%\ghidra." }
}
if ($vm) {
    $out += "VMARGS=-Dapplication.settingsdir=$vm/data/ghidra-settings"
    $out += "VMARGS=-Duser.home=$vm/data/home"
}
$out += '#PORTABLE-END'
Set-Content $props $out -Encoding ASCII
Write-Output "JAVA_HOME_OVERRIDE=$r/jdk"
if ($vm) { Write-Output "Ghidra settings: $vm/data/ghidra-settings" } else { Write-Output "Ghidra settings: %APPDATA%\ghidra" }
'@).Replace('__MARKER__', $LauncherMarker)

    # Ghidra.cmd [/check]
    Write-Launcher (Join-Path $Destination 'Ghidra.cmd') (($cmdHead + @'
rem Ghidra.cmd [/check]   /check updates the paths and checks Java, but doesn't start Ghidra.
rem Strip the trailing backslash: "C:\kit\" would reach PowerShell as C:\kit" (the \" escapes the quote).
>>"%LOG%" echo --- fix-ghidra-paths.ps1 ---
powershell -NoProfile -ExecutionPolicy Bypass -File "%ROOT%data\fix-ghidra-paths.ps1" -Root "%ROOT:~0,-1%" >>"%LOG%" 2>&1
set "RC=%ERRORLEVEL%"
>>"%LOG%" echo fix-ghidra-paths.ps1 exit code: %RC%
if "%RC%"=="0" goto paths_ok
echo Could not update Ghidra's paths for this location. Details: "%LOG%"
pause
exit /b 1
:paths_ok
set "JAVA_HOME=%ROOT%jdk"
set "PATH=%JAVA_HOME%\bin;%PATH%"
>>"%LOG%" echo --- Java ---
>>"%LOG%" echo JAVA_HOME=%JAVA_HOME%
"%JAVA_HOME%\bin\java.exe" -version >>"%LOG%" 2>&1
set "RC=%ERRORLEVEL%"
>>"%LOG%" echo java -version exit code: %RC%
if "%RC%"=="0" goto java_ok
echo The kit's Java doesn't run. Details: "%LOG%"
pause
exit /b 1
:java_ok
if /i "%~1"=="/check" goto check_done
>>"%LOG%" echo --- ghidraRun.bat ---
echo Starting Ghidra. Log: "%LOG%"
call "%ROOT%ghidra\ghidraRun.bat" >>"%LOG%" 2>&1
set "RC=%ERRORLEVEL%"
>>"%LOG%" echo ghidraRun.bat exit code: %RC%
if "%RC%"=="0" exit /b 0
echo Ghidra's launcher reported a problem. Details: "%LOG%"
pause
exit /b %RC%
:check_done
>>"%LOG%" echo /check: not starting Ghidra.
exit /b 0
'@).Replace('__MARKER__', $LauncherMarker).Replace('__NAME__', 'Ghidra'))

    # x64dbg.cmd / x32dbg.cmd [/check] [program [arguments]]
    $dbgTemplate = $cmdHead + @'
rem __NAME__.cmd [/check] [program [arguments]]   /check only checks that the debugger is there.
set "EXE=%ROOT%x64dbg\__DIR__\__NAME__.exe"
>>"%LOG%" echo EXE=%EXE%
if exist "%EXE%" goto found
>>"%LOG%" echo ERROR: debugger not found.
echo Debugger not found: "%EXE%". Run Build-PortableRE.ps1 again.
pause
exit /b 1
:found
if /i "%~1"=="/check" goto check_done
>>"%LOG%" echo starting __NAME__.exe
start "" "%EXE%" %*
>>"%LOG%" echo start exit code: %ERRORLEVEL%
exit /b 0
:check_done
>>"%LOG%" echo /check: not starting the debugger.
exit /b 0
'@
    Write-Launcher (Join-Path $Destination 'x64dbg.cmd') $dbgTemplate.Replace('__MARKER__', $LauncherMarker).Replace('__NAME__', 'x64dbg').Replace('__DIR__', 'x64')
    Write-Launcher (Join-Path $Destination 'x32dbg.cmd') $dbgTemplate.Replace('__MARKER__', $LauncherMarker).Replace('__NAME__', 'x32dbg').Replace('__DIR__', 'x32')

    # Remember the lab folder of the repo this script is in, so Devkit.cmd can open the shell there.
    # It's a plain setting (edit it freely), not a path baked into a launcher; if the folder is
    # gone (kit moved to another PC), Devkit.cmd falls back to the kit's own lab\.
    $repoLab = Join-Path $PSScriptRoot '..\lab'
    if (Test-Path -LiteralPath (Join-Path $repoLab 'Makefile')) {
        $repoLab = (Resolve-Path -LiteralPath $repoLab).Path
        if ($repoLab -match '[^\x20-\x7E]') {
            Write-Host "  Not saving lab path (non-ASCII characters): $repoLab; pass it to Devkit.cmd instead."
        } else {
            Write-IfMissing (Join-Path $Destination 'data\lab-path.txt') $repoLab
        }
    }

    # Devkit.cmd / Devkit32.cmd [/check] [lab folder]: a GCC shell in the lab folder (the argument,
    # else data\lab-path.txt, else the kit's lab\). Opens w64devkit's Unix-style shell, or a cmd
    # window with GCC on PATH if there is no sh.exe. Devkit.cmd is 64-bit, Devkit32.cmd 32-bit.
    # (No parenthesized blocks: a path with a ")" in it would end them early.)
    $devkitTemplate = $cmdHead + @'
rem __NAME__.cmd [/check] [lab folder]   /check finds the folder and the compiler, but opens no shell.
set "MODE=run"
if /i not "%~1"=="/check" goto args_done
set "MODE=check"
shift
:args_done
set "LAB=%~1"
if not defined LAB if exist "%ROOT%data\lab-path.txt" set /p LAB=<"%ROOT%data\lab-path.txt"
if not defined LAB set "LAB=%ROOT%lab"
>>"%LOG%" echo lab folder asked for: %LAB%
if exist "%LAB%\" goto lab_ok
echo Lab folder not found: %LAB%
echo Using %ROOT%lab instead. Edit data\lab-path.txt or run: __NAME__.cmd D:\path\to\lab
>>"%LOG%" echo not found; using the kit's lab folder
set "LAB=%ROOT%lab"
:lab_ok
cd /d "%LAB%"
>>"%LOG%" echo LAB=%CD%
set "PATH=%ROOT%__DEVKIT__\bin;%PATH%"
>>"%LOG%" echo toolchain: %ROOT%__DEVKIT__\bin
"%ROOT%__DEVKIT__\bin\gcc.exe" --version >>"%LOG%" 2>&1
>>"%LOG%" echo gcc --version exit code: %ERRORLEVEL%
if /i "%MODE%"=="check" goto check_done
rem A plain (non-login) shell, not w64devkit.exe: its login shell always starts in %HOME%.
if not exist "%ROOT%__DEVKIT__\bin\sh.exe" goto no_sh
>>"%LOG%" echo starting sh.exe
start "__DEVKIT__" "%ROOT%__DEVKIT__\bin\sh.exe"
exit /b 0
:no_sh
>>"%LOG%" echo sh.exe not found; starting cmd
start "__DEVKIT__" cmd /k "gcc --version"
exit /b 0
:check_done
>>"%LOG%" echo /check: not opening a shell.
exit /b 0
'@
    Write-Launcher (Join-Path $Destination 'Devkit.cmd') $devkitTemplate.Replace('__MARKER__', $LauncherMarker).Replace('__NAME__', 'Devkit').Replace('__DEVKIT__', 'w64devkit')
    if (Test-Path -LiteralPath (Join-Path $Destination 'w64devkit32\bin\gcc.exe')) {
        Write-Launcher (Join-Path $Destination 'Devkit32.cmd') $devkitTemplate.Replace('__MARKER__', $LauncherMarker).Replace('__NAME__', 'Devkit32').Replace('__DEVKIT__', 'w64devkit32')
    }

    # Atlas.cmd [/check] [port]: starts the Note Atlas server in its own window and opens the app in
    # the browser. Notes go in the kit's notes\ folder.
    Write-Launcher (Join-Path $Destination 'Atlas.cmd') (($cmdHead + @'
rem Atlas.cmd [/check] [port]   /check tests the app, the notes folder and the port, but starts no server.
set "MODE=run"
if /i not "%~1"=="/check" goto args_done
set "MODE=check"
shift
:args_done
set "PORT=%~1"
if not defined PORT set "PORT=8765"
set "PS1=%ROOT%atlas\Start-Atlas.ps1"
>>"%LOG%" echo PS1=%PS1%
>>"%LOG%" echo NOTES=%ROOT%notes
if exist "%PS1%" goto found
>>"%LOG%" echo ERROR: Start-Atlas.ps1 not found.
echo Note Atlas not found: "%PS1%". Run Build-PortableRE.ps1 again.
pause
exit /b 1
:found
if /i "%MODE%"=="check" goto check
>>"%LOG%" echo starting the server on port %PORT%
start "Note Atlas" powershell -NoProfile -ExecutionPolicy Bypass -File "%PS1%" -Notes "%ROOT%notes" -Port %PORT% -Log "%LOG%"
exit /b 0
:check
powershell -NoProfile -ExecutionPolicy Bypass -File "%PS1%" -Notes "%ROOT%notes" -Port %PORT% -Check -NoBrowser >>"%LOG%" 2>&1
set "RC=%ERRORLEVEL%"
>>"%LOG%" echo Start-Atlas.ps1 -Check exit code: %RC%
if "%RC%"=="0" goto check_done
echo The Note Atlas check failed. Details: "%LOG%"
exit /b %RC%
:check_done
>>"%LOG%" echo /check: not starting the server.
exit /b 0
'@).Replace('__MARKER__', $LauncherMarker).Replace('__NAME__', 'Atlas'))

    # Always re-apply paths (harmless if already set), so ghidraRun.bat also works when launched directly.
    & (Join-Path $Destination 'data\fix-ghidra-paths.ps1') -Root $Destination
}
finally {
    if (Test-Path $Work) { Remove-Item $Work -Recurse -Force }
}

Write-Host ""
Write-Host "Done: $Destination" -ForegroundColor Green
Write-Host "  Ghidra.cmd   - Ghidra with bundled JDK; settings in data\, save projects in projects\"
Write-Host "  x64dbg.cmd   - 64-bit debugger (x32dbg.cmd for 32-bit)"
Write-Host "  Devkit.cmd   - GCC shell opened in the repo's lab folder (see data\lab-path.txt); run 'make' there"
Write-Host "  Devkit32.cmd - the same with the 32-bit GCC (w64devkit32), for 32-bit programs"
Write-Host "  Atlas.cmd    - the Note Atlas: your analysis notes in the browser, saved as JSON in notes\"
Write-Host "  logs\        - each launcher logs to logs\<name>.log; any launcher takes /check to test it without starting anything"
