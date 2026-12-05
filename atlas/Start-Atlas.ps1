<#
.SYNOPSIS
    Note Atlas: the course's note-keeping app. A small web server on localhost that serves the app in
    app\ and keeps one JSON file per program in the notes folder.

    The server listens on http://localhost:<Port>/ only, so nothing outside this PC can reach it.
    Writes must carry the header "X-Atlas: 1", which a web page from another site can't send, and a
    Host header naming localhost. Saving replaces <id>.json and keeps the previous copy as
    <id>.json.bak; deleting moves the file to deleted\. Nothing in the notes folder is ever removed.

    Atlas.cmd in the kit starts it. Stop it by closing its window, pressing Ctrl+C, or using
    "Stop the server" in the app.

.EXAMPLE
    powershell -ExecutionPolicy Bypass -File .\atlas\Start-Atlas.ps1                   # notes in ..\notes, port 8765
    powershell -ExecutionPolicy Bypass -File .\atlas\Start-Atlas.ps1 -Notes D:\notes -Port 9000
    powershell -ExecutionPolicy Bypass -File .\atlas\Start-Atlas.ps1 -Check            # test the setup, start nothing
#>
[CmdletBinding()]
[Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSReviewUnusedParameter', 'Log',
    Justification = 'Used by Write-Log through script scope.')]
param(
    [string]$Notes = '',      # default: the notes folder next to this script's folder (the kit's notes\)
    [int]$Port = 8765,
    [string]$Log = '',        # also append the server's messages to this file
    [switch]$Check,           # check the app files, the notes folder and the port, then exit
    [switch]$NoBrowser        # don't open the app in the browser
)

$ErrorActionPreference = 'Stop'
$AtlasVersion = '2.3.0'
$SchemaVersion = 2      # the notes format; the app migrates older files when it opens them
$AppDir = Join-Path $PSScriptRoot 'app'
if (-not $Notes) { $Notes = Join-Path (Split-Path $PSScriptRoot -Parent) 'notes' }
$Notes = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Notes)
$Utf8 = New-Object Text.UTF8Encoding $false
$IdPattern = '^[a-z0-9][a-z0-9_-]{0,63}$'
$MaxBody = 20MB
$MaxAttachment = 10MB
$AttachTypes = @{ '.png' = 'image/png'; '.jpg' = 'image/jpeg'; '.jpeg' = 'image/jpeg'; '.gif' = 'image/gif'; '.webp' = 'image/webp'; '.txt' = 'text/plain; charset=utf-8'; '.log' = 'text/plain; charset=utf-8' }
$AttachPattern = '^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$'
$Types = @{
    '.html' = 'text/html; charset=utf-8'; '.css' = 'text/css; charset=utf-8'; '.js' = 'text/javascript; charset=utf-8'
    '.json' = 'application/json; charset=utf-8'; '.svg' = 'image/svg+xml'; '.png' = 'image/png'; '.ico' = 'image/x-icon'
}
# The Manual page reads the course (docs\ and lab\) through /api/course, read-only, and only these types.
$CourseTypes = @{
    '.md' = 'text/markdown; charset=utf-8'; '.c' = 'text/plain; charset=utf-8'; '.h' = 'text/plain; charset=utf-8'
    '.java' = 'text/plain; charset=utf-8'; '.py' = 'text/plain; charset=utf-8'; '.psd1' = 'text/plain; charset=utf-8'
    '.mk' = 'text/plain; charset=utf-8'; '.txt' = 'text/plain; charset=utf-8'; '.svg' = 'image/svg+xml'; '.png' = 'image/png'
}
$CourseSegment = '^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$'

function Write-Log {
    param([string]$Message)
    $line = (Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + ' ' + $Message
    Write-Host $line
    if ($Log) { try { [IO.File]::AppendAllText($Log, $line + "`r`n", $Utf8) } catch { Write-Verbose "log: $($_.Exception.Message)" } }
}

function ConvertFrom-JsonText {
    # Parses JSON with no size limit. Windows PowerShell 5.1's ConvertFrom-Json stops at about 2 MB,
    # so 5.1 uses .NET's serializer with the limit raised. Returns $null if the text isn't JSON.
    param([string]$Text)
    try {
        if ($PSVersionTable.PSVersion.Major -ge 6) { return ($Text | ConvertFrom-Json) }
        Add-Type -AssemblyName System.Web.Extensions
        $s = New-Object Web.Script.Serialization.JavaScriptSerializer
        $s.MaxJsonLength = [int]::MaxValue
        $s.RecursionLimit = 256
        return $s.DeserializeObject($Text)
    } catch { return $null }
}

function Get-Field {
    # Reads a field from either kind of parsed object (PSCustomObject or Dictionary).
    param($Object, [string]$Name)
    if ($null -eq $Object) { return $null }
    # Windows PowerShell 5.1's parser returns a Dictionary; indexing it with a missing key gives $null.
    if ($Object -is [Collections.IDictionary]) { return $Object[$Name] }
    $p = $Object.PSObject.Properties[$Name]
    if ($p) { $p.Value } else { $null }
}

function ConvertTo-JsonText {
    param($Value)
    ConvertTo-Json -InputObject $Value -Depth 6 -Compress
}

function Initialize-NoteFolder {
    foreach ($d in @($Notes, (Join-Path $Notes 'programs'), (Join-Path $Notes 'deleted'), (Join-Path $Notes 'attachments'), (Join-Path $Notes 'snapshots'))) {
        if (-not (Test-Path -LiteralPath $d)) { New-Item -ItemType Directory $d | Out-Null }
    }
}

function Get-ProgramPath { param([string]$Id) Join-Path (Join-Path $Notes 'programs') "$Id.json" }

function Read-Program {
    param([string]$Id)
    $p = Get-ProgramPath $Id
    if (-not (Test-Path -LiteralPath $p)) { return $null }
    [IO.File]::ReadAllText($p, $Utf8)
}

function Save-Program {
    # Writes to a temp file first, then swaps it in, so a crash never leaves half a file.
    param([string]$Id, [string]$Text)
    $p = Get-ProgramPath $Id
    $tmp = "$p.tmp"
    [IO.File]::WriteAllText($tmp, $Text, $Utf8)
    if (Test-Path -LiteralPath $p) { [IO.File]::Replace($tmp, $p, "$p.bak") } else { [IO.File]::Move($tmp, $p) }
}

function Get-ProgramSummary {
    param([string]$Text, [string]$Id)
    $o = ConvertFrom-JsonText $Text
    if ($null -eq $o) { return @{ id = $Id; name = $Id; broken = $true } }
    $target = Get-Field $o 'target'
    @{
        id = $Id; name = (Get-Field $o 'name'); status = (Get-Field $o 'status'); chapter = (Get-Field $o 'chapter')
        updated = (Get-Field $o 'updated'); tags = @(Get-Field $o 'tags'); file = (Get-Field $target 'file')
        sha256 = (Get-Field $target 'sha256'); revision = (Get-Field $o 'revision')
    }
}

function Send-Response {
    param($Context, [int]$Status, [string]$Body, [string]$Type = 'application/json; charset=utf-8', [byte[]]$Bytes = $null)
    $res = $Context.Response
    $res.StatusCode = $Status
    $res.ContentType = $Type
    $res.Headers['Cache-Control'] = 'no-store'
    $res.Headers['X-Content-Type-Options'] = 'nosniff'
    $res.Headers['Content-Security-Policy'] = "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; object-src 'none'; frame-ancestors 'none'"
    if ($null -eq $Bytes) { $Bytes = $Utf8.GetBytes($Body) }
    $res.ContentLength64 = $Bytes.Length
    try { $res.OutputStream.Write($Bytes, 0, $Bytes.Length) } finally { $res.OutputStream.Close() }
}

function Send-Json { param($Context, [int]$Status, $Value) Send-Response $Context $Status (ConvertTo-JsonText $Value) }
function Send-Error { param($Context, [int]$Status, [string]$Message) Send-Json $Context $Status @{ error = $Message } }

function Read-Body {
    param($Request)
    if ($Request.ContentLength64 -gt $MaxBody) { throw 'too large' }
    $reader = New-Object IO.StreamReader($Request.InputStream, $Utf8)
    try { $reader.ReadToEnd() } finally { $reader.Close() }
}

function Send-Static {
    param($Context, [string]$UrlPath)
    if ($UrlPath -eq '/') { $UrlPath = '/index.html' }
    $rel = [Uri]::UnescapeDataString($UrlPath.TrimStart('/'))
    if ($rel -match '\.\.|\\|:|^/' -or $rel -eq '') { return Send-Error $Context 404 'not found' }
    $full = [IO.Path]::GetFullPath((Join-Path $AppDir $rel))
    $ext = [IO.Path]::GetExtension($full).ToLowerInvariant()
    if (-not $full.StartsWith($AppDir, [StringComparison]::OrdinalIgnoreCase) -or -not $Types.ContainsKey($ext) -or
        -not (Test-Path -LiteralPath $full -PathType Leaf)) { return Send-Error $Context 404 'not found' }
    Send-Response $Context 200 '' $Types[$ext] ([IO.File]::ReadAllBytes($full))
}

function Get-CourseRoot {
    # Where the course is: the repo this script is in (run from the repo), else the repo the kit
    # was built from (data\lab-path.txt names its lab folder), else the copy the build made in
    # atlas\course. The repo comes first so the Manual shows the course as it is now.
    $parent = Split-Path $PSScriptRoot -Parent
    $candidates = @($parent)
    $labFile = Join-Path $parent 'data\lab-path.txt'
    if (Test-Path -LiteralPath $labFile) {
        $lab = ([IO.File]::ReadAllText($labFile)).Trim()
        if ($lab) { try { $candidates += (Split-Path $lab -Parent) } catch { Write-Verbose "lab-path: $($_.Exception.Message)" } }
    }
    $candidates += (Join-Path $PSScriptRoot 'course')
    foreach ($c in $candidates) {
        if ($c -and (Test-Path -LiteralPath (Join-Path $c 'docs\chapters\README.md'))) {
            return @{ root = [IO.Path]::GetFullPath($c); source = $(if ($c -eq $candidates[-1]) { 'kit' } else { 'repo' }) }
        }
    }
    return $null
}

function Send-CourseFile {
    # GET /api/course/<docs|lab>/<path>: a course file, or a folder's contents as JSON.
    # GET /api/course/atlas/README.md: this app's own README. GET /api/course: where the course is.
    param($Context, [string[]]$Parts)
    $course = Get-CourseRoot
    if ($Parts.Count -eq 0) {
        if ($null -eq $course) { return Send-Json $Context 200 @{ found = $false } }
        $docs = Join-Path $course.root 'docs'
        $files = @(Get-ChildItem -LiteralPath $docs -Recurse -File -Filter '*.md' | ForEach-Object {
            'docs/' + $_.FullName.Substring($docs.Length + 1).Replace('\', '/') } | Sort-Object)
        return Send-Json $Context 200 @{ found = $true; source = $course.source; root = $course.root; files = $files }
    }
    foreach ($p in $Parts) { if ($p -notmatch $CourseSegment -or $p -match '\.\.') { return Send-Error $Context 400 'bad path' } }
    if ($Parts.Count -eq 2 -and $Parts[0] -eq 'atlas' -and $Parts[1] -eq 'README.md') {
        $full = Join-Path $PSScriptRoot 'README.md'
    } else {
        if ($Parts[0] -ne 'docs' -and $Parts[0] -ne 'lab') { return Send-Error $Context 404 'the course is docs/ and lab/' }
        if ($null -eq $course) { return Send-Error $Context 404 'the course files are not here' }
        $full = [IO.Path]::Combine([string[]](@($course.root) + $Parts))
    }
    if (Test-Path -LiteralPath $full -PathType Container) {
        $entries = @(Get-ChildItem -LiteralPath $full | Where-Object { $_.Name -match $CourseSegment -and ($_.PSIsContainer -or $_.Name -eq 'Makefile' -or
            $CourseTypes.ContainsKey($_.Extension.ToLowerInvariant())) } | Sort-Object Name | ForEach-Object { @{ name = $_.Name; dir = [bool]$_.PSIsContainer } })
        return Send-Response $Context 200 (ConvertTo-Json -InputObject @{ dir = $true; entries = @($entries) } -Compress -Depth 4)
    }
    $leaf = $Parts[-1]
    $ext = [IO.Path]::GetExtension($leaf).ToLowerInvariant()
    if ($leaf -eq 'Makefile') { $type = 'text/plain; charset=utf-8' } elseif ($CourseTypes.ContainsKey($ext)) { $type = $CourseTypes[$ext] } else { return Send-Error $Context 404 'not a course file' }
    if (-not (Test-Path -LiteralPath $full -PathType Leaf)) { return Send-Error $Context 404 'no such file' }
    Send-Response $Context 200 '' $type ([IO.File]::ReadAllBytes($full))
}

function Invoke-Api {
    param($Context, [string]$Method, [string]$UrlPath)
    $req = $Context.Request
    $parts = @($UrlPath.Substring(5).Split('/') | Where-Object { $_ -ne '' })   # after "/api/"
    $isWrite = $Method -ne 'GET'
    if ($isWrite -and $req.Headers['X-Atlas'] -ne '1') { return Send-Error $Context 403 'writes need the X-Atlas header' }

    if ($parts.Count -eq 1 -and $parts[0] -eq 'info' -and $Method -eq 'GET') {
        $count = @(Get-ChildItem -LiteralPath (Join-Path $Notes 'programs') -Filter '*.json').Count
        return Send-Json $Context 200 @{ app = 'Note Atlas'; version = $AtlasVersion; schema = $SchemaVersion; notes = $Notes; programs = $count
                                        powershell = $PSVersionTable.PSVersion.ToString() }
    }
    if ($parts.Count -ge 2 -and $parts[0] -eq 'snapshots') {
        # Session snapshots: notes\snapshots\<program id>\<time>.json, to compare how an analysis changed.
        # Each is written once and never overwritten or deleted.
        $pid_ = $parts[1]
        if ($pid_ -notmatch $IdPattern) { return Send-Error $Context 400 'bad program id' }
        $dir = Join-Path (Join-Path $Notes 'snapshots') $pid_
        if ($parts.Count -eq 2 -and $Method -eq 'GET') {
            $items = @()
            if (Test-Path -LiteralPath $dir) {
                $items = @(Get-ChildItem -LiteralPath $dir -Filter '*.json' -File | Sort-Object Name | ForEach-Object { @{ name = $_.BaseName; size = $_.Length } })
            }
            return Send-Response $Context 200 (ConvertTo-Json -InputObject @($items) -Compress)
        }
        if ($parts.Count -eq 2 -and $Method -eq 'POST') {
            try { $body = Read-Body $req } catch { return Send-Error $Context 413 'too large' }
            if ($null -eq (ConvertFrom-JsonText $body) -or $body.TrimStart()[0] -ne '{') { return Send-Error $Context 400 'not a JSON object' }
            if (-not (Test-Path -LiteralPath $dir)) { New-Item -ItemType Directory $dir | Out-Null }
            $name = Get-Date -Format 'yyyyMMdd-HHmmss'
            $n = 2
            while (Test-Path -LiteralPath (Join-Path $dir "$name.json")) { $name = (Get-Date -Format 'yyyyMMdd-HHmmss') + "-$n"; $n++ }
            [IO.File]::WriteAllText((Join-Path $dir "$name.json"), $body, $Utf8)
            Write-Log "Snapshot $name of $pid_."
            return Send-Json $Context 200 @{ name = $name }
        }
        if ($parts.Count -eq 3 -and $Method -eq 'GET') {
            if ($parts[2] -notmatch '^\d{8}-\d{6}(-\d+)?$') { return Send-Error $Context 400 'bad snapshot name' }
            $file = Join-Path $dir ($parts[2] + '.json')
            if (-not (Test-Path -LiteralPath $file)) { return Send-Error $Context 404 'no such snapshot' }
            return Send-Response $Context 200 ([IO.File]::ReadAllText($file, $Utf8))
        }
        return Send-Error $Context 405 'GET or POST'
    }
    if ($parts.Count -ge 2 -and $parts[0] -eq 'attachments') {
        # Evidence attachments: notes\attachments\<program id>\<name>. Saved once, never overwritten or deleted.
        $pid_ = $parts[1]
        if ($pid_ -notmatch $IdPattern) { return Send-Error $Context 400 'bad program id' }
        $dir = Join-Path (Join-Path $Notes 'attachments') $pid_
        if ($parts.Count -eq 2 -and $Method -eq 'GET') {
            $names = @()
            if (Test-Path -LiteralPath $dir) { $names = @(Get-ChildItem -LiteralPath $dir -File | Sort-Object Name | ForEach-Object { $_.Name }) }
            return Send-Response $Context 200 (ConvertTo-Json -InputObject @($names) -Compress)
        }
        if ($parts.Count -ne 3) { return Send-Error $Context 404 'not found' }
        $name = [Uri]::UnescapeDataString($parts[2])
        $ext = [IO.Path]::GetExtension($name).ToLowerInvariant()
        if ($name -notmatch $AttachPattern -or $name -match '\.\.' -or -not $AttachTypes.ContainsKey($ext)) { return Send-Error $Context 400 'attachments are .png, .jpg, .gif, .webp, .txt or .log files with a simple name' }
        $file = Join-Path $dir $name
        if ($Method -eq 'GET') {
            if (-not (Test-Path -LiteralPath $file)) { return Send-Error $Context 404 'no such attachment' }
            return Send-Response $Context 200 '' $AttachTypes[$ext] ([IO.File]::ReadAllBytes($file))
        }
        if ($Method -eq 'PUT') {
            if ($Context.Request.ContentLength64 -gt $MaxAttachment) { return Send-Error $Context 413 'attachments can be up to 10 MB' }
            if (Test-Path -LiteralPath $file) { return Send-Error $Context 409 'an attachment with that name exists' }
            if (-not (Test-Path -LiteralPath $dir)) { New-Item -ItemType Directory $dir | Out-Null }
            $ms = New-Object IO.MemoryStream
            try { $Context.Request.InputStream.CopyTo($ms); $bytes = $ms.ToArray() } finally { $ms.Dispose() }
            if ($bytes.Length -gt $MaxAttachment) { return Send-Error $Context 413 'attachments can be up to 10 MB' }
            [IO.File]::WriteAllBytes($file, $bytes)
            Write-Log "Attached $name to $pid_ ($($bytes.Length) bytes)."
            return Send-Json $Context 200 @{ name = $name; size = $bytes.Length }
        }
        return Send-Error $Context 405 'GET or PUT'
    }
    if ($parts.Count -eq 1 -and $parts[0] -eq 'glossary' -and $Method -eq 'GET') {
        # The kit has a copy next to this script; run from the repo, it reads docs\glossary.md.
        foreach ($g in @((Join-Path $PSScriptRoot 'glossary.md'), (Join-Path (Split-Path $PSScriptRoot -Parent) 'docs\glossary.md'))) {
            if (Test-Path -LiteralPath $g) { return Send-Response $Context 200 ([IO.File]::ReadAllText($g, $Utf8)) 'text/markdown; charset=utf-8' }
        }
        return Send-Error $Context 404 'no glossary'
    }
    if ($parts.Count -ge 1 -and $parts[0] -eq 'course' -and $Method -eq 'GET') {
        return Send-CourseFile $Context @($parts | Select-Object -Skip 1)
    }
    if ($parts.Count -eq 1 -and $parts[0] -eq 'shutdown' -and $Method -eq 'POST') {
        $script:StopRequested = $true
        Write-Log 'Stop requested from the app.'
        return Send-Json $Context 200 @{ stopping = $true }
    }
    if ($parts.Count -ge 1 -and $parts[0] -eq 'programs') {
        if ($parts.Count -eq 1 -and $Method -eq 'GET') {
            $full = $req.QueryString['full'] -eq '1'
            $items = foreach ($f in Get-ChildItem -LiteralPath (Join-Path $Notes 'programs') -Filter '*.json' | Sort-Object Name) {
                $id = [IO.Path]::GetFileNameWithoutExtension($f.Name)
                if ($id -notmatch $IdPattern) { continue }
                $text = [IO.File]::ReadAllText($f.FullName, $Utf8)
                if ($full) { $text } else { ConvertTo-JsonText (Get-ProgramSummary $text $id) }
            }
            return Send-Response $Context 200 ('[' + (@($items) -join ',') + ']')
        }
        if ($parts.Count -ne 2) { return Send-Error $Context 404 'not found' }
        $id = $parts[1]
        if ($id -notmatch $IdPattern) { return Send-Error $Context 400 'bad id: use a-z, 0-9, - and _ (up to 64)' }
        $stored = Read-Program $id
        switch ($Method) {
            'GET' {
                if ($null -eq $stored) { return Send-Error $Context 404 'no such program' }
                return Send-Response $Context 200 $stored
            }
            'PUT' {
                try { $body = Read-Body $req } catch { return Send-Error $Context 413 'too large' }
                $doc = ConvertFrom-JsonText $body
                if ($null -eq $doc -or $body.TrimStart()[0] -ne '{') { return Send-Error $Context 400 'not a JSON object' }
                if ((Get-Field $doc 'id') -ne $id) { return Send-Error $Context 400 'the id in the body must match the URL' }
                # Revisions stop two tabs from overwriting each other: a save must build on the stored copy.
                $rev = [int](Get-Field $doc 'revision')
                $storedRev = 0
                if ($null -ne $stored) { $storedRev = [int](Get-Field (ConvertFrom-JsonText $stored) 'revision') }
                if ($rev -ne $storedRev + 1) {
                    return Send-Json $Context 409 @{ error = 'changed elsewhere'; revision = $storedRev }
                }
                Save-Program $id $body
                Write-Log "Saved $id (revision $rev, $($body.Length) characters)."
                return Send-Json $Context 200 @{ id = $id; revision = $rev }
            }
            'DELETE' {
                if ($null -eq $stored) { return Send-Error $Context 404 'no such program' }
                $dest = Join-Path (Join-Path $Notes 'deleted') ("$id-" + (Get-Date -Format 'yyyyMMdd-HHmmss') + '.json')
                Move-Item -LiteralPath (Get-ProgramPath $id) $dest
                Write-Log "Deleted $id (moved to deleted\$(Split-Path $dest -Leaf))."
                return Send-Json $Context 200 @{ id = $id; movedTo = $dest }
            }
        }
    }
    Send-Error $Context 404 'not found'
}

function Invoke-Request {
    param($Context)
    $req = $Context.Request
    $host_ = "$($req.Headers['Host'])"
    if ($host_ -ne "localhost:$Port" -and $host_ -ne "127.0.0.1:$Port") { return Send-Error $Context 403 'use http://localhost' }
    $path = $req.Url.AbsolutePath
    if ($path.StartsWith('/api/')) { return Invoke-Api $Context $req.HttpMethod $path }
    if ($req.HttpMethod -ne 'GET') { return Send-Error $Context 405 'GET only' }
    Send-Static $Context $path
}

# --- start -------------------------------------------------------------------
Write-Log "Note Atlas $AtlasVersion (notes schema $SchemaVersion), PowerShell $($PSVersionTable.PSVersion)"
Write-Log "App: $AppDir"
Write-Log "Notes: $Notes"
if (-not (Test-Path -LiteralPath (Join-Path $AppDir 'index.html'))) { Write-Log 'ERROR: app\index.html is missing.'; exit 1 }
try { Initialize-NoteFolder } catch { Write-Log "ERROR: can't create the notes folder: $($_.Exception.Message)"; exit 1 }
$probe = Join-Path $Notes ('.write-test-' + [IO.Path]::GetRandomFileName())
try { [IO.File]::WriteAllText($probe, 'ok'); [IO.File]::Delete($probe) } catch {
    Write-Log "ERROR: the notes folder isn't writable: $($_.Exception.Message)"; exit 1
}
$count = @(Get-ChildItem -LiteralPath (Join-Path $Notes 'programs') -Filter '*.json').Count
Write-Log "Programs in the notes: $count"

$listener = New-Object Net.HttpListener
$listener.Prefixes.Add("http://localhost:$Port/")
try { $listener.Start() } catch {
    Write-Log "ERROR: can't listen on port $Port ($($_.Exception.Message)). Is the Atlas already running? Try another port: Atlas.cmd $($Port + 1)"
    exit 1
}
$url = "http://localhost:$Port/"
if ($Check) {
    $listener.Stop(); $listener.Close()
    Write-Log "/check: port $Port is free, the app and the notes folder are fine. Not starting the server."
    exit 0
}

Write-Log "Serving $url  (close this window or press Ctrl+C to stop)"
if (-not $NoBrowser) { try { Start-Process $url } catch { Write-Log "Open $url in your browser." } }
$script:StopRequested = $false
try {
    while ($listener.IsListening -and -not $script:StopRequested) {
        $pending = $listener.GetContextAsync()
        # Wait in short steps so Ctrl+C can stop the script between them.
        while (-not $pending.AsyncWaitHandle.WaitOne(250)) { }
        $ctx = $pending.GetAwaiter().GetResult()
        try { Invoke-Request $ctx } catch {
            Write-Log "ERROR in $($ctx.Request.HttpMethod) $($ctx.Request.Url.AbsolutePath): $($_.Exception.Message)"
            try { Send-Error $ctx 500 $_.Exception.Message } catch { Write-Verbose 'response already sent' }
        }
    }
} finally {
    $listener.Stop(); $listener.Close()
    Write-Log 'Note Atlas stopped.'
}
