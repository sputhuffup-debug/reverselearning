<#
.SYNOPSIS
    Checks the Note Atlas server: it starts, serves the app, saves and reads notes as JSON, refuses
    unsafe requests, and never removes a notes file.

    Starts atlas\Start-Atlas.ps1 (from the repo, or from a kit with -Kit) on a free port with an
    empty notes folder in %TEMP%, runs the checks over HTTP, then stops it.

.EXAMPLE
    powershell -ExecutionPolicy Bypass -File .\tests\Test-Atlas.ps1
    powershell -ExecutionPolicy Bypass -File .\tests\Test-Atlas.ps1 -Kit $env:TEMP\RE-Portable
#>
[CmdletBinding()]
param([string]$Kit = '')

$ErrorActionPreference = 'Stop'
$script:Failures = 0
$atlasDir = if ($Kit) { Join-Path $Kit 'atlas' } else { Join-Path $PSScriptRoot '..\atlas' }
$server = Join-Path $atlasDir 'Start-Atlas.ps1'
$notes = Join-Path ([IO.Path]::GetTempPath()) ('atlas-test-' + [IO.Path]::GetRandomFileName())
$logFile = "$notes.log"

function Write-Result {
    param([bool]$Ok, [string]$Name, [string]$Detail = '')
    if ($Ok) { Write-Host "  PASS  $Name" -ForegroundColor Green; return }
    $script:Failures++
    Write-Host "  FAIL  $Name  $Detail" -ForegroundColor Red
    if ($env:GITHUB_ACTIONS) {
        $msg = ("$Name $Detail" -replace '%', '%25' -replace "`r", '' -replace "`n", '%0A')
        Write-Host "::error title=Test-Atlas::$msg"
    }
}

function Get-FreePort {
    $l = New-Object Net.Sockets.TcpListener([Net.IPAddress]::Loopback, 0)
    $l.Start(); $p = $l.LocalEndpoint.Port; $l.Stop(); $p
}

function Invoke-HttpBody {
    # PUT raw bytes (an attachment).
    param([string]$Method, [string]$Path, [byte[]]$Bytes, [hashtable]$Headers = @{ 'X-Atlas' = '1' })
    $req = [Net.HttpWebRequest]::Create("http://localhost:$script:Port$Path")
    $req.Method = $Method
    $req.Timeout = 15000
    foreach ($k in $Headers.Keys) { $req.Headers[$k] = $Headers[$k] }
    $req.ContentType = 'application/octet-stream'
    $req.ContentLength = $Bytes.Length
    $s = $req.GetRequestStream(); $s.Write($Bytes, 0, $Bytes.Length); $s.Close()
    try { $res = $req.GetResponse() } catch [Net.WebException] {
        $res = $_.Exception.Response
        if ($null -eq $res) { return @{ Status = 0; Body = $_.Exception.Message } }
    }
    $reader = New-Object IO.StreamReader($res.GetResponseStream(), [Text.Encoding]::UTF8)
    $text = $reader.ReadToEnd(); $reader.Close()
    $r = @{ Status = [int]$res.StatusCode; Body = $text }
    $res.Close()
    $r
}

function Invoke-Http {
    # One HTTP request with HttpWebRequest (the same in PowerShell 5.1 and 7); returns status and body.
    param([string]$Method, [string]$Path, [string]$Body = $null, [hashtable]$Headers = @{ 'X-Atlas' = '1' }, [string]$HostHeader = '')
    $req = [Net.HttpWebRequest]::Create("http://localhost:$script:Port$Path")
    $req.Method = $Method
    $req.Timeout = 15000
    if ($HostHeader) { $req.Host = $HostHeader }
    foreach ($k in $Headers.Keys) { $req.Headers[$k] = $Headers[$k] }
    if (-not [string]::IsNullOrEmpty($Body)) {   # a [string] parameter turns $null into ""
        $bytes = (New-Object Text.UTF8Encoding $false).GetBytes($Body)
        $req.ContentType = 'application/json'
        $req.ContentLength = $bytes.Length
        $s = $req.GetRequestStream(); $s.Write($bytes, 0, $bytes.Length); $s.Close()
    }
    try { $res = $req.GetResponse() } catch [Net.WebException] {
        $res = $_.Exception.Response
        if ($null -eq $res) { return @{ Status = 0; Body = $_.Exception.Message; Type = '' } }
    }
    $reader = New-Object IO.StreamReader($res.GetResponseStream(), [Text.Encoding]::UTF8)
    $text = $reader.ReadToEnd(); $reader.Close()
    $r = @{ Status = [int]$res.StatusCode; Body = $text; Type = $res.ContentType; Csp = $res.Headers['Content-Security-Policy'] }
    $res.Close()
    $r
}

$shell = (Get-Process -Id $PID).Path     # powershell.exe on Windows PowerShell, pwsh on PowerShell 7
$script:Port = Get-FreePort
Write-Host "Note Atlas server: $server (port $script:Port, notes $notes)"

Write-Host "/check"
& $shell -NoProfile -ExecutionPolicy Bypass -File $server -Notes $notes -Port $script:Port -Check | Out-Host
Write-Result ($LASTEXITCODE -eq 0) '-Check exits 0 on a free port'
Write-Result (Test-Path -LiteralPath (Join-Path $notes 'programs')) '-Check creates the notes folders'

$start = @{ FilePath = $shell; PassThru = $true; ArgumentList = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', "`"$server`"",
    '-Notes', "`"$notes`"", '-Port', $script:Port, '-NoBrowser', '-Log', "`"$logFile`"") }
if ($PSVersionTable.PSVersion.Major -lt 6 -or $IsWindows) { $start['WindowStyle'] = 'Hidden' }   # not on Linux or macOS
$proc = Start-Process @start
try {
    $up = $false
    for ($i = 0; $i -lt 60 -and -not $up; $i++) {
        Start-Sleep -Milliseconds 500
        $r = Invoke-Http GET '/api/info'
        $up = $r.Status -eq 200
    }
    Write-Result $up 'server starts and answers /api/info' "($($r.Status) $($r.Body))"
    Write-Result ($r.Body -match '"schema":2') 'it reports notes schema 2' "($($r.Body))"
    if (-not $up) { throw 'server did not start' }

    Write-Host "Second server on the same port"
    & $shell -NoProfile -ExecutionPolicy Bypass -File $server -Notes $notes -Port $script:Port -Check | Out-Null
    Write-Result ($LASTEXITCODE -ne 0) '-Check fails while the port is in use'

    Write-Host "App files"
    $r = Invoke-Http GET '/'
    Write-Result ($r.Status -eq 200 -and $r.Body -match '<title>Note Atlas</title>' -and $r.Type -match 'text/html') 'GET / serves index.html'
    Write-Result ($r.Csp -match "default-src 'self'") 'pages carry a Content-Security-Policy'
    foreach ($f in 'app.js', 'atlas.css', 'markdown.js', 'pe.js', 'tools.js', 'util.js', 'model.js', 'flow.js', 'guide.js', 'quiz.js', 'sessions.js', 'graph.js', 'import.js', 'tools-more.js', 'parts.js', 'manual.js', 'review.js', 'tools-part7.js', 'icon.svg') {
        $r = Invoke-Http GET "/$f"
        Write-Result ($r.Status -eq 200) "GET /$f" "($($r.Status))"
    }
    foreach ($bad in '/../Start-Atlas.ps1', '/%2e%2e/Start-Atlas.ps1', '/..%5cStart-Atlas.ps1', '/nope.html', '/Start-Atlas.ps1') {
        $r = Invoke-Http GET $bad
        # Windows' http.sys answers some of these itself (400 or 403) before the server sees them.
        Write-Result (@(400, 403, 404) -contains $r.Status) "GET $bad is refused" "($($r.Status))"
    }

    $r = Invoke-Http GET '/api/glossary'
    Write-Result ($r.Status -eq 200 -and $r.Body -match '(?m)^### Register' -and $r.Type -match 'text/markdown') 'GET /api/glossary serves the course glossary' "($($r.Status))"

    Write-Host "The Manual (the course, read-only)"
    $r = Invoke-Http GET '/api/course'
    Write-Result ($r.Status -eq 200 -and $r.Body -match '"found":\s*true' -and $r.Body -match 'docs/chapters/README\.md') 'GET /api/course finds the course' "($($r.Status))"
    $r = Invoke-Http GET '/api/course/docs/chapters/README.md'
    Write-Result ($r.Status -eq 200 -and $r.Body -match '(?m)^# Chapters' -and $r.Type -match 'text/markdown') 'GET a chapter page' "($($r.Status))"
    $r = Invoke-Http GET '/api/course/lab/ch07/ex1_password.c'
    Write-Result ($r.Status -eq 200 -and $r.Body -match '#include' -and $r.Type -match 'text/plain') 'GET a lab source file' "($($r.Status))"
    $r = Invoke-Http GET '/api/course/lab/ch22'
    Write-Result ($r.Status -eq 200 -and $r.Body -match '"dir":\s*true' -and $r.Body -match 'PuzzleBox\.java') 'GET a lab folder lists its files' "($($r.Status))"
    $r = Invoke-Http GET '/api/course/docs/images/x64dbg-cpu.svg'
    Write-Result ($r.Status -eq 200 -and $r.Type -match 'image/svg') 'GET a course picture' "($($r.Status))"
    $r = Invoke-Http GET '/api/course/atlas/README.md'
    Write-Result ($r.Status -eq 200 -and $r.Body -match 'Note Atlas') 'GET the Atlas README' "($($r.Status))"
    foreach ($bad in '/api/course/scripts/Build-PortableRE.ps1', '/api/course/docs/%2e%2e/scripts/Build-PortableRE.ps1', '/api/course/docs/..%5c..%5catlas%5cStart-Atlas.ps1', '/api/course/lab/ch07/ex1_password.exe', '/api/course/docs/nope.md') {
        $r = Invoke-Http GET $bad
        Write-Result (@(400, 403, 404) -contains $r.Status) "GET $bad is refused" "($($r.Status))"
    }
    if ($Kit) {
        $copy = Join-Path $Kit 'atlas\course'
        Write-Result (Test-Path -LiteralPath (Join-Path $copy 'docs\chapters\README.md')) 'the kit has a copy of the course for the Manual'
        $built = @(Get-ChildItem -LiteralPath (Join-Path $copy 'lab') -Recurse -File -ErrorAction SilentlyContinue | Where-Object { $_.Extension -match '^\.(exe|o|obj|dll)$' })
        Write-Result ($built.Count -eq 0) 'the course copy holds no built programs' "($($built.Count))"
    }

    Write-Host "Saving and reading notes"
    # Non-ASCII text built from code points, so this file stays ASCII (Windows PowerShell 5.1 reads
    # a file without a BOM as ANSI).
    $uni = 'Caf' + [char]0xE9 + ' ' + [char]0x2713 + ' ' + [char]0xFC + 'n' + [char]0xEF + 'c' + [char]0xF6 + 'd' + [char]0xE9
    $doc = '{"revision":1,"schema":1,"id":"ch02-sample","name":"sample","chapter":"2","status":"triage","tags":["ch02"],"target":{"file":"bin/ch02/sample.exe","sha256":"abc"},"functions":[{"offset":"0x14d4","name":"main"}],"journal":[{"text":"' + $uni + '"}]}'
    $r = Invoke-Http PUT '/api/programs/ch02-sample' $doc
    Write-Result ($r.Status -eq 200 -and $r.Body -match '"revision":1') 'PUT saves a new program' "($($r.Status) $($r.Body))"
    $file = Join-Path $notes 'programs\ch02-sample.json'
    Write-Result (Test-Path -LiteralPath $file) 'it is saved as programs\<id>.json'
    $r = Invoke-Http GET '/api/programs/ch02-sample'
    Write-Result ($r.Status -eq 200 -and $r.Body.Contains($uni) -and $r.Body -match '"0x14d4"') 'GET returns it, Unicode intact' "($($r.Body))"
    $r = Invoke-Http GET '/api/programs'
    Write-Result ($r.Status -eq 200 -and $r.Body -match '"id":"ch02-sample"' -and $r.Body -match 'bin/ch02/sample.exe') 'the list summarizes it' "($($r.Body))"
    $r = Invoke-Http GET '/api/programs?full=1'
    Write-Result ($r.Body -match '"functions"') 'the full list includes every field'

    $r = Invoke-Http PUT '/api/programs/ch02-sample' $doc
    Write-Result ($r.Status -eq 409) 'a save that does not build on the stored revision gets 409' "($($r.Status))"
    $r = Invoke-Http PUT '/api/programs/ch02-sample' $doc.Replace('"revision":1', '"revision":2').Replace('"triage"', '"solved"')
    Write-Result ($r.Status -eq 200) 'the next revision saves'
    Write-Result (Test-Path -LiteralPath "$file.bak") 'the previous copy is kept as .json.bak'
    Write-Result ((Get-Content -LiteralPath "$file.bak" -Raw) -match '"triage"') 'the .bak holds the previous revision'

    $big = '{"revision":1,"schema":1,"id":"big","name":"big","journal":[{"text":"' + ('x' * 3000000) + '"}]}'
    $r = Invoke-Http PUT '/api/programs/big' $big
    Write-Result ($r.Status -eq 200) 'notes larger than 2 MB save' "($($r.Status) $($r.Body.Substring(0, [Math]::Min(200, $r.Body.Length))))"

    Write-Host "Attachments"
    $png = [byte[]](0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 1, 2, 3, 4)
    $r = Invoke-HttpBody PUT '/api/attachments/ch02-sample/e1-shot.png' $png
    Write-Result ($r.Status -eq 200) 'PUT saves an attachment' "($($r.Status) $($r.Body))"
    $att = Join-Path $notes 'attachments\ch02-sample\e1-shot.png'
    Write-Result ((Test-Path -LiteralPath $att) -and ([IO.File]::ReadAllBytes($att).Length -eq $png.Length)) 'it is stored byte for byte in attachments\<id>\'
    $r = Invoke-Http GET '/api/attachments/ch02-sample/e1-shot.png'
    Write-Result ($r.Status -eq 200 -and $r.Type -match 'image/png') 'GET serves it as image/png' "($($r.Status) $($r.Type))"
    $r = Invoke-Http GET '/api/attachments/ch02-sample'
    Write-Result ($r.Status -eq 200 -and $r.Body -match 'e1-shot.png') 'GET lists a program''s attachments' "($($r.Body))"
    $r = Invoke-HttpBody PUT '/api/attachments/ch02-sample/e1-shot.png' $png
    Write-Result ($r.Status -eq 409) 'an existing attachment is never overwritten' "($($r.Status))"
    foreach ($bad in '/api/attachments/ch02-sample/evil.exe', '/api/attachments/ch02-sample/..%5c..%5cx.png', '/api/attachments/Bad..Id/x.png') {
        $r = Invoke-HttpBody PUT $bad $png
        Write-Result (@(400, 403, 404) -contains $r.Status) "PUT $bad is refused" "($($r.Status))"
    }
    $r = Invoke-HttpBody PUT '/api/attachments/ch02-sample/x.png' $png @{}
    Write-Result ($r.Status -eq 403) 'an attachment without X-Atlas is refused' "($($r.Status))"

    Write-Host "Session snapshots"
    $r1 = Invoke-Http POST '/api/snapshots/ch02-sample' '{"label":"first","revision":2,"doc":{"id":"ch02-sample"}}'
    $r2 = Invoke-Http POST '/api/snapshots/ch02-sample' '{"label":"second","revision":2,"doc":{"id":"ch02-sample"}}'
    Write-Result ($r1.Status -eq 200 -and $r2.Status -eq 200 -and $r1.Body -ne $r2.Body) 'two snapshots in the same second get different names' "($($r1.Body) / $($r2.Body))"
    $snapDir = Join-Path $notes 'snapshots\ch02-sample'
    Write-Result (@(Get-ChildItem -LiteralPath $snapDir -Filter '*.json').Count -eq 2) 'both are kept in snapshots\<id>\'
    $r = Invoke-Http GET '/api/snapshots/ch02-sample'
    Write-Result ($r.Status -eq 200 -and ([regex]::Matches($r.Body, '"name"')).Count -eq 2) 'GET lists the snapshots' "($($r.Body))"
    $first = ($r1.Body | ConvertFrom-Json).name
    $r = Invoke-Http GET "/api/snapshots/ch02-sample/$first"
    Write-Result ($r.Status -eq 200 -and $r.Body -match '"first"') 'GET returns a snapshot' "($($r.Status))"
    foreach ($bad in '/api/snapshots/ch02-sample/..%5cprograms%5cch02-sample', '/api/snapshots/ch02-sample/not-a-name') {
        $r = Invoke-Http GET $bad
        Write-Result (@(400, 403, 404) -contains $r.Status) "GET $bad is refused" "($($r.Status))"
    }
    $r = Invoke-Http POST '/api/snapshots/ch02-sample' 'not json'
    Write-Result ($r.Status -eq 400) 'a snapshot that is not JSON is refused' "($($r.Status))"

    Write-Host "Refused requests"
    $r = Invoke-Http PUT '/api/programs/x1' '{"revision":1,"id":"x1","name":"x"}' @{}
    Write-Result ($r.Status -eq 403) 'a write without X-Atlas is refused' "($($r.Status))"
    $r = Invoke-Http GET '/api/info' $null @{ 'X-Atlas' = '1' } "evil.example:$script:Port"
    # HttpListener itself turns most foreign hosts away (400 on Windows, 404 elsewhere); the server's own check gives 403.
    Write-Result (@(400, 403, 404) -contains $r.Status) 'a request with a foreign Host header is refused' "($($r.Status))"
    $r = Invoke-Http PUT '/api/programs/Bad..Id' '{"revision":1,"id":"Bad..Id","name":"x"}'
    Write-Result ($r.Status -eq 400 -or $r.Status -eq 404) 'a bad id is refused' "($($r.Status))"
    $r = Invoke-Http PUT '/api/programs/other' '{"revision":1,"id":"ch02-sample","name":"x"}'
    Write-Result ($r.Status -eq 400) 'an id that does not match the URL is refused' "($($r.Status))"
    $r = Invoke-Http PUT '/api/programs/junk' 'not json'
    Write-Result ($r.Status -eq 400) 'a body that is not JSON is refused' "($($r.Status))"
    Write-Result (-not (Test-Path -LiteralPath (Join-Path $notes 'programs\junk.json'))) 'nothing is written for a refused save'

    Write-Host "Deleting keeps the file"
    $r = Invoke-Http DELETE '/api/programs/ch02-sample'
    Write-Result ($r.Status -eq 200) 'DELETE succeeds'
    Write-Result (-not (Test-Path -LiteralPath $file)) 'the program is gone from programs\'
    $moved = @(Get-ChildItem -LiteralPath (Join-Path $notes 'deleted') -Filter 'ch02-sample-*.json')
    Write-Result ($moved.Count -eq 1) 'its file is in deleted\' "(found $($moved.Count))"
    $r = Invoke-Http GET '/api/programs/ch02-sample'
    Write-Result ($r.Status -eq 404) 'GET after delete is 404'

    Write-Host "Stopping"
    $r = Invoke-Http POST '/api/shutdown' '{}'
    Write-Result ($r.Status -eq 200) 'POST /api/shutdown answers'
    $stopped = $proc.WaitForExit(15000)
    Write-Result $stopped 'the server exits after a shutdown request'
    $log = if (Test-Path -LiteralPath $logFile) { Get-Content -LiteralPath $logFile -Raw } else { '' }
    Write-Result ($log -match 'Saved ch02-sample' -and $log -match 'Note Atlas stopped') '-Log records saves and the stop' "(log: $log)"
} finally {
    if (-not $proc.HasExited) { Stop-Process -Id $proc.Id -Force }
}

# The Manual turns "<details><summary>Quiz: ..." blocks into quick checks. Each needs an answer:
# a checked option ("- [x] ...") or an "Answer: ..." line. Checked in the repo's chapters only.
$chapterDir = Join-Path $PSScriptRoot '..\docs\chapters'
if (-not $Kit -and (Test-Path -LiteralPath $chapterDir)) {
    Write-Host "Quick checks in the chapters"
    $quizCount = 0
    $badQuiz = @()
    $noWarmup = @()
    $twice = @()
    foreach ($file in (Get-ChildItem -LiteralPath $chapterDir -Filter '*.md' | Where-Object { $_.Name -match '^\d\d-' })) {
        $text = [IO.File]::ReadAllText($file.FullName, [Text.Encoding]::UTF8)
        # From Chapter 1 on, a Warm-up with two quick checks follows "Why am I learning this?".
        $warm = [regex]::Match($text, '(?ms)^## Warm-up\s*$(.*?)(?=^## )')
        if ([int]$file.Name.Substring(0, 2) -ge 1 -and -not ($warm.Success -and [regex]::Matches($warm.Groups[1].Value, '(?m)^<details><summary>Quiz:').Count -eq 2)) { $noWarmup += $file.Name }
        # The Review page knows a question by its text, so a chapter may not ask the same one twice.
        $seen = @{}
        $pattern = '(?ms)^<details><summary>Quiz:(.*?)</summary>\s*$(.*?)^</details>\s*$'
        foreach ($m in [regex]::Matches($text, $pattern)) {
            $quizCount++
            $question = $m.Groups[1].Value.Trim()
            if ($seen.ContainsKey($question)) { $twice += "$($file.Name):$question" }
            $seen[$question] = $true
            $body = $m.Groups[2].Value
            $options = [regex]::Matches($body, '(?m)^\s*[-*]\s+\[([ xX])\]\s+\S')
            $right = @($options | Where-Object { $_.Groups[1].Value -match '[xX]' }).Count
            $typed = [regex]::IsMatch($body, '(?mi)^\s*Answer:\s*\S')
            $ok = ($options.Count -ge 2 -and $right -ge 1 -and -not $typed) -or ($options.Count -eq 0 -and $typed)
            if (-not $ok) { $badQuiz += "$($file.Name):$($m.Groups[1].Value.Trim())" }
        }
    }
    # Every picture a chapter shows must be in the repo (docs/images).
    $missingImg = @()
    foreach ($file in Get-ChildItem -LiteralPath $chapterDir -Filter '*.md') {
        $text = [IO.File]::ReadAllText($file.FullName, [Text.Encoding]::UTF8)
        foreach ($m in [regex]::Matches($text, '!\[[^\]]*\]\(([^)\s]+)\)')) {
            if (-not (Test-Path -LiteralPath (Join-Path $chapterDir $m.Groups[1].Value))) { $missingImg += "$($file.Name): $($m.Groups[1].Value)" }
        }
    }
    Write-Result ($missingImg.Count -eq 0) 'every picture the chapters show exists' ($missingImg -join '; ')
    Write-Result ($quizCount -gt 0) "the chapters have quick checks ($quizCount)"
    Write-Result ($badQuiz.Count -eq 0) 'every quick check has two or more options with one checked, or an Answer: line' ($badQuiz -join '; ')
    Write-Result ($noWarmup.Count -eq 0) 'Chapters 1 on open with a Warm-up of two quick checks' ($noWarmup -join ', ')
    Write-Result ($twice.Count -eq 0) 'no chapter asks the same quick check twice' ($twice -join '; ')
}

Write-Host ""
if ($script:Failures -gt 0) {
    Write-Host "$($script:Failures) check(s) failed." -ForegroundColor Red
    exit 1
}
Write-Host "All checks passed." -ForegroundColor Green
exit 0   # the runner would otherwise report the last native exit code (the busy-port check's 1)
