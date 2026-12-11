<#
.SYNOPSIS
    Builds (or tops up) a self-contained, portable reverse-engineering kit:
      - Ghidra          (latest GitHub release)
      - Temurin JDK     (the version Ghidra requires, bundled so no Java install is needed)
      - x64dbg          (latest snapshot)
      - w64devkit       (portable GCC toolchain for compiling practice programs)
      - w64devkit32     (the same toolchain for 32-bit x86 programs)
      - the analysis toolbox, each from its publisher's latest release:
          ImHex (hex editor), Detect It Easy (file identification), PE-bear (PE viewer),
          FLOSS (strings, including decoded ones), capa (capabilities), Python (embeddable),
          Process Monitor and Process Explorer (Sysinternals), ScyllaHide (an x64dbg plugin)
      - Note Atlas      (the course's note-keeping app, copied from the repo's atlas\ folder)

    The toolbox is optional: if one of its downloads fails, the build warns, carries on, and
    lists what is missing at the end; re-run the script to add it.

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
    # The asset of $Repo's latest release whose name matches the first pattern that matches any.
    param([string]$Repo, [string[]]$Pattern)
    $rel   = Invoke-RestMethod "https://api.github.com/repos/$Repo/releases/latest" -Headers $Headers
    $asset = $null
    foreach ($pat in $Pattern) {
        $asset = $rel.assets | Where-Object { $_.name -match $pat } | Select-Object -First 1
        if ($asset) { break }
    }
    if (-not $asset) { throw "No asset matching '$($Pattern -join "' or '")' in $Repo release $($rel.tag_name)" }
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
$LauncherVersion = 5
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
$script:Missing = @()   # toolbox parts that could not be installed this run

try {
    # --- Ghidra --------------------------------------------------------------
    Write-Host "[1/6] Ghidra"
    Install-Component 'Ghidra' 'ghidra' 'ghidraRun.bat' {
        $a = Get-LatestAsset 'NationalSecurityAgency/ghidra' '^ghidra_.*_PUBLIC_.*\.zip$'
        $f = Join-Path $Work $a.name
        Save-File $a.browser_download_url $f (Get-AssetSha $a)
        Expand-ToTemp $f
    }

    # --- JDK -----------------------------------------------------------------
    Write-Host "[2/6] Temurin JDK"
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
    Write-Host "[3/6] x64dbg"
    Install-Component 'x64dbg' 'x64dbg' 'x64\x64dbg.exe' {
        $a = Get-LatestAsset 'x64dbg/x64dbg' '^snapshot_.*\.zip$'
        $f = Join-Path $Work $a.name
        Save-File $a.browser_download_url $f (Get-AssetSha $a)
        $root = Expand-ToTemp $f
        $rel  = Join-Path $root 'release'
        if (Test-Path $rel) { $rel } else { $root }
    }

    # --- w64devkit (GCC) -----------------------------------------------------
    Write-Host "[4/6] w64devkit (GCC compiler)"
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
    Write-Host "[5/6] w64devkit32 (32-bit GCC compiler)"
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

    # --- the analysis toolbox -------------------------------------------------------
    # The other tools professionals keep next to a disassembler and a debugger. Each is optional:
    # a failed download is reported and skipped, and the next run adds it.
    Write-Host "[6/6] Analysis toolbox"
    function Install-Tool {
        param([string]$Label, [scriptblock]$Body)
        Write-Host "  - $Label"
        try { & $Body } catch {
            Write-Warning "$Label not installed: $($_.Exception.Message)"
            $script:Missing += $Label
        }
    }
    function Install-GitHubTool {
        # One portable zip from a GitHub release, SHA-256 checked against GitHub's digest.
        # The parameters are used inside the script blocks below, which the analyzer doesn't follow.
        [Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSReviewUnusedParameter', '',
            Justification = 'Used by the nested script blocks (Install-Tool and Install-Component run them).')]
        param([string]$Name, [string]$Folder, [string]$Marker, [string]$Repo, [string[]]$Pattern)
        Install-Tool $Name {
            Install-Component $Name $Folder $Marker {
                $a = Get-LatestAsset $Repo $Pattern
                $f = Join-Path $Work $a.name
                Save-File $a.browser_download_url $f (Get-AssetSha $a)
                Expand-ToTemp $f
            }
        }
    }
    # ImHex's NoGPU build draws without a graphics card, so it also runs in a VM without 3D support.
    Install-GitHubTool 'ImHex (hex editor)' 'imhex' 'imhex.exe' 'WerWolv/ImHex' @(
        '^imhex-[\d.]+-Windows-Portable-NoGPU-x86_64\.zip$', '^imhex-[\d.]+-Windows-Portable-x86_64\.zip$')
    Install-GitHubTool 'Detect It Easy (file identification)' 'die' 'die.exe' 'horsicq/DIE-engine' @(
        '^die_win64_(portable_)?[\d.]+(_x64)?\.zip$', '^die_win64_qt6_[\d.]+\.zip$')
    Install-GitHubTool 'PE-bear (PE viewer)' 'pe-bear' 'PE-bear.exe' 'hasherezade/pe-bear' @(
        '^PE-bear_[\d.]+_qt6_x64_win_vs\d+\.zip$', '^PE-bear_[\d.]+_qt5_x64_win_vs\d+\.zip$')
    Install-GitHubTool 'FLOSS (strings)' 'floss' 'floss.exe' 'mandiant/flare-floss' @('^floss-v?[\d.]+-windows\.zip$')
    Install-GitHubTool 'capa (capabilities)' 'capa' 'capa.exe' 'mandiant/capa' @('^capa-v?[\d.]+-windows\.zip$')

    # Python: the official embeddable package (a zip, no installer) of the newest 3.x release,
    # found through python.org's release API. It runs the course's helper scripts (keygens, parsers).
    Install-Tool 'Python (embeddable)' {
        Install-Component 'Python' 'python' 'python.exe' {
            $rels = Invoke-RestMethod 'https://www.python.org/api/v2/downloads/release/?is_published=true&pre_release=false' -Headers @{ 'User-Agent' = 'Build-PortableRE' }
            $best = @($rels | Where-Object { $_.name -match '^Python 3\.\d+\.\d+$' } |
                Sort-Object { [version]($_.name -replace '^Python ', '') } -Descending)[0]
            if ($rels.PSObject.Properties['objects']) { $rels = $rels.objects }   # in case the API pages its answer
            $best = @($rels | Where-Object { $_.name -match '^Python 3\.\d+\.\d+$' } |
                Sort-Object { [version]($_.name -replace '^Python ', '') } -Descending)[0]
            if (-not $best) { throw 'python.org lists no 3.x release' }
            $ver = $best.name -replace '^Python ', ''
            $id  = ($best.resource_uri.TrimEnd('/') -split '/')[-1]
            $files = Invoke-RestMethod "https://www.python.org/api/v2/downloads/release_file/?release=$id" -Headers @{ 'User-Agent' = 'Build-PortableRE' }
            if ($files.PSObject.Properties['objects']) { $files = $files.objects }
            $file = @($files | Where-Object { $_.url -match "/python-$([regex]::Escape($ver))-embed-amd64\.zip$" })[0]
            if (-not $file) { throw "no embeddable package for Python $ver" }
            Write-Host "  python.org -> Python $ver ($(Split-Path $file.url -Leaf))"
            $sha = $null
            if ($file.PSObject.Properties['sha256_sum'] -and $file.sha256_sum) { $sha = $file.sha256_sum }
            else { Write-Host '  python.org lists no SHA-256 for it; the download is not hash-checked.' }
            $f = Join-Path $Work (Split-Path $file.url -Leaf)
            Save-File $file.url $f $sha
            Expand-ToTemp $f
        }
    }

    # Sysinternals: Microsoft serves the current build at a fixed address and publishes no hash,
    # so the build checks Microsoft's code signature on the programs instead.
    foreach ($si in @(@{ Name = 'Process Monitor'; Zip = 'ProcessMonitor.zip'; Exe = 'Procmon64.exe' },
                      @{ Name = 'Process Explorer'; Zip = 'ProcessExplorer.zip'; Exe = 'procexp64.exe' })) {
        Install-Tool "$($si.Name) (Sysinternals)" {
            Install-Component $si.Name 'sysinternals' $si.Exe {
                $f = Join-Path $Work $si.Zip
                Save-File "https://download.sysinternals.com/files/$($si.Zip)" $f $null
                $dir = Expand-ToTemp $f
                foreach ($exe in Get-ChildItem -LiteralPath $dir -Filter '*.exe') {
                    $sig = Get-AuthenticodeSignature -LiteralPath $exe.FullName
                    if ($sig.Status -ne 'Valid' -or $sig.SignerCertificate.Subject -notmatch 'O=Microsoft Corporation') {
                        throw "$($exe.Name) is not signed by Microsoft ($($sig.Status))"
                    }
                }
                Write-Host '  Microsoft signature verified.'
                $dir
            }
        }
    }

    # ScyllaHide: an x64dbg plugin that hides the debugger from a program's debugger checks. Its
    # plugin files go in x64dbg\x64\plugins and x64dbg\x32\plugins; existing files (your
    # scylla_hide.ini settings) are kept.
    Install-Tool 'ScyllaHide (x64dbg plugin)' {
        $plugins = Join-Path $Destination 'x64dbg\x64\plugins'
        if (-not $Force -and @(Get-ChildItem -LiteralPath $plugins -Filter '*Scylla*.dp64' -ErrorAction SilentlyContinue).Count -gt 0) {
            Write-Host '  ScyllaHide already installed in x64dbg\ - skipping.'
            return
        }
        if (-not (Test-Path -LiteralPath (Join-Path $Destination 'x64dbg\x64\x64dbg.exe'))) { throw 'x64dbg is not installed' }
        $a = Get-LatestAsset 'x64dbg/ScyllaHide' @('^ScyllaHide.*\.zip$')
        $f = Join-Path $Work $a.name
        Save-File $a.browser_download_url $f (Get-AssetSha $a)
        $root = Expand-ToTemp $f
        $stage = Join-Path $Work ('scyllahide-' + [IO.Path]::GetRandomFileName())
        foreach ($bits in @(@{ Ext = '*.dp64'; Dir = 'x64' }, @{ Ext = '*.dp32'; Dir = 'x32' })) {
            $plugin = Get-ChildItem -LiteralPath $root -Recurse -Filter $bits.Ext | Select-Object -First 1
            if (-not $plugin) { throw "no $($bits.Ext) plugin in $($a.name)" }
            $dst = Join-Path $stage "$($bits.Dir)\plugins"
            New-Item -ItemType Directory $dst -Force | Out-Null
            Get-ChildItem -LiteralPath $plugin.DirectoryName -File | Copy-Item -Destination $dst
        }
        Merge-Tree $stage (Join-Path $Destination 'x64dbg')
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

    # x64dbg.cmd, x32dbg.cmd and the toolbox's programs: __NAME__.cmd [/check] [file [arguments]]
    # starts the program (with a file to open, if given); /check only checks that it is there.
    $appTemplate = $cmdHead + @'
rem __NAME__.cmd [/check] [file [arguments]]   /check only checks that __TITLE__ is there.
set "EXE=%ROOT%__EXE__"
if not exist "%EXE%" if not "__ALT__"=="" set "EXE=%ROOT%__ALT__"
>>"%LOG%" echo EXE=%EXE%
if exist "%EXE%" goto found
>>"%LOG%" echo ERROR: __TITLE__ not found.
echo __TITLE__ not found: "%EXE%". Run Build-PortableRE.ps1 again.
pause
exit /b 1
:found
if /i "%~1"=="/check" goto check_done
>>"%LOG%" echo starting %EXE%
start "" "%EXE%" %*
>>"%LOG%" echo start exit code: %ERRORLEVEL%
exit /b 0
:check_done
>>"%LOG%" echo /check: not starting __TITLE__.
exit /b 0
'@
    $apps = @(
        @{ Name = 'x64dbg';  Title = 'x64dbg';           Exe = 'x64dbg\x64\x64dbg.exe';     Alt = '' }
        @{ Name = 'x32dbg';  Title = 'x32dbg';           Exe = 'x64dbg\x32\x32dbg.exe';     Alt = '' }
        @{ Name = 'ImHex';   Title = 'ImHex';            Exe = 'imhex\imhex-gui.exe';       Alt = 'imhex\imhex.exe' }
        @{ Name = 'DIE';     Title = 'Detect It Easy';   Exe = 'die\die.exe';               Alt = '' }
        @{ Name = 'PE-bear'; Title = 'PE-bear';          Exe = 'pe-bear\PE-bear.exe';       Alt = '' }
        @{ Name = 'ProcMon'; Title = 'Process Monitor';  Exe = 'sysinternals\Procmon64.exe'; Alt = 'sysinternals\Procmon.exe' }
        @{ Name = 'ProcExp'; Title = 'Process Explorer'; Exe = 'sysinternals\procexp64.exe'; Alt = 'sysinternals\procexp.exe' }
    )
    foreach ($app in $apps) {
        Write-Launcher (Join-Path $Destination "$($app.Name).cmd") $appTemplate.Replace('__MARKER__', $LauncherMarker).Replace('__NAME__', $app.Name).Replace('__TITLE__', $app.Title).Replace('__EXE__', $app.Exe).Replace('__ALT__', $app.Alt)
    }

    # Workbench.cmd [/check] [/32] [/atlas] [program]: starts Ghidra and the debugger (with the
    # program, if given) and, with /atlas, the Note Atlas; then data\arrange-windows.ps1 puts them
    # side by side on the main screen as their windows appear (halves, or thirds with the Atlas).
    Write-Launcher (Join-Path $Destination 'data\arrange-windows.ps1') (@'
# __MARKER__ - generated by Build-PortableRE.ps1. Started by Workbench.cmd; logs to logs\Workbench.log.
# Places Ghidra (left), the debugger (middle or right) and the Note Atlas (right, with -Layout thirds)
# on the main screen's work area as each window appears. Each window is placed once, so you can move
# it afterwards; a window that opens later (Ghidra's CodeBrowser, after you open a program) is placed
# when it appears. Stops after -TimeoutSec. -Check loads the window functions and reports the screen.
param([ValidateSet('halves', 'thirds')][string]$Layout = 'halves', [string]$Debugger = 'x64dbg',
      [int]$TimeoutSec = 900, [string]$Log = '', [switch]$Check)
$ErrorActionPreference = 'Stop'
function Write-Line { param([string]$Text) $t = (Get-Date -Format 'HH:mm:ss') + ' arrange: ' + $Text; if ($Log) { Add-Content -LiteralPath $Log -Value $t -Encoding ASCII } else { Write-Output $t } }
Add-Type -TypeDefinition @"
using System; using System.Collections.Generic; using System.Runtime.InteropServices; using System.Text;
public static class KitWindows {
    public delegate bool EnumProc(IntPtr h, IntPtr p);
    [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc f, IntPtr p);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
    [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
    [DllImport("user32.dll")] public static extern IntPtr GetWindow(IntPtr h, uint cmd);
    [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int cmd);
    [DllImport("user32.dll")] public static extern bool MoveWindow(IntPtr h, int x, int y, int w, int ht, bool repaint);
    [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
    [DllImport("user32.dll")] public static extern bool SystemParametersInfo(uint a, uint b, out RECT r, uint c);
    [DllImport("dwmapi.dll")] public static extern int DwmGetWindowAttribute(IntPtr h, int a, out RECT r, int size);
    [StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left, Top, Right, Bottom; }
    public static List<IntPtr> TopLevel() {
        var list = new List<IntPtr>();
        EnumWindows((h, p) => { if (IsWindowVisible(h) && GetWindow(h, 4) == IntPtr.Zero) list.Add(h); return true; }, IntPtr.Zero);
        return list;
    }
    public static string Title(IntPtr h) { var s = new StringBuilder(512); GetWindowText(h, s, 512); return s.ToString(); }
}
"@
$area = New-Object KitWindows+RECT
[void][KitWindows]::SystemParametersInfo(0x30, 0, [ref]$area, 0)   # SPI_GETWORKAREA: the main screen without the taskbar
$areaW = $area.Right - $area.Left; $areaH = $area.Bottom - $area.Top   # (PowerShell names ignore case: not $W and $w)
if ($Check) { Write-Line "check: work area ${areaW}x${areaH} at $($area.Left),$($area.Top); layout $Layout"; exit 0 }
# Each role: which windows it takes, and its share of the screen's width (from, to).
$roles = @(
    @{ Name = 'Ghidra'; From = 0.0; To = 0.5; Match = { param($t, $p) $p -match '^javaw?$' -and $t -match '^(CodeBrowser|Ghidra)\b' } }
    @{ Name = $Debugger; From = 0.5; To = 1.0; Match = { param($t, $p) $p -match '^x(32|64)dbg$' } }
)
if ($Layout -eq 'thirds') {
    $roles[0].To = 0.4; $roles[1].From = 0.4; $roles[1].To = 0.72
    $roles += @{ Name = 'Note Atlas'; From = 0.72; To = 1.0; Match = { param($t, $p) $t -match 'Note Atlas' -and $p -notmatch '^(powershell|pwsh|cmd|conhost|OpenConsole|WindowsTerminal)$' } }
}
Write-Line "work area ${areaW}x${areaH}; layout $Layout; watching for $TimeoutSec s"
$done = @{}
$until = (Get-Date).AddSeconds($TimeoutSec)
while ((Get-Date) -lt $until) {
    foreach ($h in [KitWindows]::TopLevel()) {
        if ($done.ContainsKey([long]$h)) { continue }
        $title = [KitWindows]::Title($h)
        if (-not $title) { continue }
        $procId = [uint32]0
        [void][KitWindows]::GetWindowThreadProcessId($h, [ref]$procId)
        $proc = ''
        try { $proc = (Get-Process -Id $procId -ErrorAction Stop).ProcessName } catch { continue }
        foreach ($r in $roles) {
            if (-not (& $r.Match $title $proc)) { continue }
            $done[[long]$h] = $true
            [void][KitWindows]::ShowWindow($h, 9)   # SW_RESTORE: un-maximize first
            $x = $area.Left + [int]($areaW * $r.From); $width = [int]($areaW * ($r.To - $r.From))
            # Windows 10 and 11 draw an invisible border around windows; widen by it so the edges meet.
            $outer = New-Object KitWindows+RECT; $frame = New-Object KitWindows+RECT
            [void][KitWindows]::GetWindowRect($h, [ref]$outer)
            $bl = 0; $br = 0; $bb = 0
            if ([KitWindows]::DwmGetWindowAttribute($h, 9, [ref]$frame, 16) -eq 0) {
                $bl = $frame.Left - $outer.Left; $br = $outer.Right - $frame.Right; $bb = $outer.Bottom - $frame.Bottom
            }
            [void][KitWindows]::MoveWindow($h, $x - $bl, $area.Top, $width + $bl + $br, $areaH + $bb, $true)
            Write-Line "placed $($r.Name): '$title' ($proc) at x=$x width=$width"
            break
        }
    }
    Start-Sleep -Milliseconds 700
}
Write-Line 'done watching'
'@).Replace('__MARKER__', $LauncherMarker)

    Write-Launcher (Join-Path $Destination 'Workbench.cmd') (($cmdHead + @'
rem Workbench.cmd [/check] [/32] [/atlas] [program]   Ghidra and the debugger side by side.
rem   /32     x32dbg instead of x64dbg      /atlas  also the Note Atlas (three columns)
rem   program a program for the debugger to open, with its full path, such as C:\RE\reverselearning\lab\bin\ch07\ex1.exe
rem   /check  checks the parts and the screen, but starts nothing
set "MODE=run"
set "DBG=x64dbg"
set "LAYOUT=halves"
set "WITHATLAS="
:parse
if /i "%~1"=="/check" goto opt_check
if /i "%~1"=="/32" goto opt_32
if /i "%~1"=="/atlas" goto opt_atlas
goto parsed
:opt_check
set "MODE=check"
shift
goto parse
:opt_32
set "DBG=x32dbg"
shift
goto parse
:opt_atlas
set "WITHATLAS=1"
set "LAYOUT=thirds"
shift
goto parse
:parsed
set "PROG=%~1"
>>"%LOG%" echo debugger=%DBG% layout=%LAYOUT% program=%PROG%
if not exist "%ROOT%Ghidra.cmd" goto missing
if not exist "%ROOT%%DBG%.cmd" goto missing
if not exist "%ROOT%Atlas.cmd" goto missing
if not exist "%ROOT%data\arrange-windows.ps1" goto missing
powershell -NoProfile -ExecutionPolicy Bypass -File "%ROOT%data\arrange-windows.ps1" -Layout %LAYOUT% -Debugger %DBG% -Log "%LOG%" -Check
set "RC=%ERRORLEVEL%"
>>"%LOG%" echo arrange-windows.ps1 -Check exit code: %RC%
if not "%RC%"=="0" goto arrange_failed
if /i "%MODE%"=="check" goto check_done
echo Starting Ghidra and %DBG%. They are put side by side as their windows appear.
echo In Ghidra, the CodeBrowser takes the left side when you open a program. Log: "%LOG%"
call "%ROOT%Ghidra.cmd"
if defined PROG call "%ROOT%%DBG%.cmd" "%PROG%"
if not defined PROG call "%ROOT%%DBG%.cmd"
if defined WITHATLAS call "%ROOT%Atlas.cmd"
start "" /min powershell -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File "%ROOT%data\arrange-windows.ps1" -Layout %LAYOUT% -Debugger %DBG% -Log "%LOG%"
exit /b 0
:missing
>>"%LOG%" echo ERROR: a part is missing.
echo A part of the kit is missing (Ghidra.cmd, %DBG%.cmd, Atlas.cmd or data\arrange-windows.ps1). Run Build-PortableRE.ps1 again.
pause
exit /b 1
:arrange_failed
echo The window arranger did not start. Details: "%LOG%"
if /i "%MODE%"=="check" exit /b 1
pause
exit /b 1
:check_done
>>"%LOG%" echo /check: not starting anything.
exit /b 0
'@).Replace('__MARKER__', $LauncherMarker).Replace('__NAME__', 'Workbench'))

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
rem Every command-line tool in the kit comes after the compiler: python, floss, capa, diec, the
rem ImHex command line, Process Monitor's options, java and javac, Ghidra's analyzeHeadless, and the
rem kit's own launchers (Ghidra.cmd, x64dbg.cmd, PE-bear.cmd ...) from any folder.
set "JAVA_HOME=%ROOT%jdk"
set "PATH=%ROOT%__DEVKIT__\bin;%ROOT%python;%ROOT%python\Scripts;%ROOT%floss;%ROOT%capa;%ROOT%die;%ROOT%imhex;%ROOT%sysinternals;%ROOT%jdk\bin;%ROOT%ghidra\support;%ROOT%;%PATH%"
rem analyzeHeadless reads Ghidra's launch.properties, so point it at this kit's Java and settings,
rem as Ghidra.cmd does. A failure only matters for analyzeHeadless, so the shell opens anyway.
if not exist "%ROOT%ghidra\support\launch.properties" goto ghidra_paths_done
>>"%LOG%" echo --- fix-ghidra-paths.ps1 ---
powershell -NoProfile -ExecutionPolicy Bypass -File "%ROOT%data\fix-ghidra-paths.ps1" -Root "%ROOT:~0,-1%" >>"%LOG%" 2>&1
>>"%LOG%" echo fix-ghidra-paths.ps1 exit code: %ERRORLEVEL%
:ghidra_paths_done
rem The 32-bit GCC's folder, with forward slashes, for the lab's 32-bit programs (lab/common.mk).
if exist "%ROOT%w64devkit32\bin\gcc.exe" set "CC32DIR=%ROOT:\=/%w64devkit32/bin"
>>"%LOG%" echo CC32DIR=%CC32DIR%
>>"%LOG%" echo toolchain: %ROOT%__DEVKIT__\bin
>>"%LOG%" echo toolbox on PATH: python, floss, capa, diec, imhex, procmon, java, javac, analyzeHeadless, kit launchers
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
Write-Host "  Workbench.cmd - Ghidra and x64dbg side by side (/32 for x32dbg, /atlas adds the Note Atlas)"
Write-Host "  ImHex.cmd, DIE.cmd, PE-bear.cmd, ProcMon.cmd, ProcExp.cmd - the analysis toolbox"
Write-Host "                 (from the Devkit.cmd shell: floss, capa, diec, python, imhex, java, javac,"
Write-Host "                  analyzeHeadless.bat, and every launcher above by name, such as x64dbg.cmd)"
Write-Host "  logs\        - each launcher logs to logs\<name>.log; any launcher takes /check to test it without starting anything"
if ($script:Missing.Count -gt 0) {
    Write-Warning "Not installed this time: $($script:Missing -join ', '). Run the script again to add them."
}
