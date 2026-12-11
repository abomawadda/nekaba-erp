# خادم النقابة المحلي: يعرض المنصة على http://localhost:8790 من آخر نسخة على الجهاز.
# للعرض والطباعة فقط: كل طلب يُنفَّذ داخل transaction يُلغى دائماً (ROLLBACK)، وعمليات الحفظ مرفوضة.
param([int]$Port = 8790, [string]$Root = (Join-Path $env:USERPROFILE 'nekaba-local'))
$ErrorActionPreference = 'Continue'
$cfg = Get-Content (Join-Path $Root 'config/settings.json') -Raw | ConvertFrom-Json
$exe = if ($env:OS -eq 'Windows_NT') { '.exe' } else { '' }
$psql = Join-Path $cfg.pgbin ('psql' + $exe)
$web  = Join-Path $Root 'app/web'
$utf8 = New-Object System.Text.UTF8Encoding($false)
$WRITE = 'SAVE|UPDATE|DELETE|DEL_|_DEL|ADD|APPROVE|REJECT|CREATE|SET|SUBMIT|POST|PAY|LOGOUT|STATUS|REACT|SEND|CANCEL|ISSUE|VOID|CLOSE|OPEN|UPLOAD|IMPORT|RESET|CHANGE|REGISTER|BATCH|TOGGLE|MARK|ASSIGN|REQUEST|PIN|PASS|REMOVE|RESTORE|MOVE|EDIT|GRANT|REVOKE|ARCHIVE|CAST|SIGN'
$RO_MSG = 'النسخة المحلية للعرض والطباعة فقط — نفّذ هذه العملية على المنصة أونلاين.'

function Q([string]$s) {   # نص آمن داخل SQL بعلامة $tag$ عشوائية
  do { $t = 'q' + [Guid]::NewGuid().ToString('N').Substring(0, 8) } while ($s.Contains('$' + $t + '$'))
  return '$' + $t + '$' + $s + '$' + $t + '$'
}
function RunSql([string]$sql) {
  $si = New-Object System.Diagnostics.ProcessStartInfo
  $si.FileName = $psql
  $si.Arguments = "-X -q -At -v ON_ERROR_STOP=1 -h 127.0.0.1 -p $($cfg.localPort) -U postgres -d nekaba -f -"
  $si.UseShellExecute = $false; $si.RedirectStandardInput = $true; $si.RedirectStandardOutput = $true; $si.RedirectStandardError = $true
  $si.StandardOutputEncoding = $utf8; $si.StandardErrorEncoding = $utf8; $si.CreateNoWindow = $true
  $si.EnvironmentVariables['PGCLIENTENCODING'] = 'UTF8'
  $p = [System.Diagnostics.Process]::Start($si)
  $b = $utf8.GetBytes($sql); $p.StandardInput.BaseStream.Write($b, 0, $b.Length); $p.StandardInput.Close()
  $errTask = $p.StandardError.ReadToEndAsync()
  $out = $p.StandardOutput.ReadToEnd(); $p.WaitForExit()
  return @{ code = $p.ExitCode; out = $out; err = $errTask.Result }
}
function Handle([string]$raw, [string]$tokenBody) {   # القاعدة نفسها تقرأ الطلب كما هو (بلا إعادة تحويل JSON)
  $s = if ($tokenBody) { '(' + (Q $tokenBody) + "::jsonb)->'s'" } else { 'null' }
  $sql = "begin;`ncreate temp table _r on commit drop as select api.handle(b->>'action', coalesce(b->'payload', '{}'::jsonb), $s) r from (select $(Q $raw)::jsonb b) x;`n" +
         "select (r - 'session')::text from _r;`nselect coalesce((r->'session')::text, '') from _r;`nrollback;`n"
  $r = RunSql $sql
  if ($r.code -ne 0) {
    $m = ([regex]::Match($r.err, 'ERROR:\s+(.+)')).Groups[1].Value.Trim()
    if (-not $m) { $m = 'تعذّر الاتصال بالقاعدة المحلية. شغّل «النقابة المحلية» من سطح المكتب مرة أخرى.' }
    return @{ body = (@{ success = $false; message = $m } | ConvertTo-Json -Compress); session = '' }
  }
  $lines = $r.out -split "`r?`n"
  return @{ body = $lines[0]; session = $(if ($lines.Count -gt 1) { $lines[1] } else { '' }) }
}
# ── جلسات موقّعة بنفس مفتاح المنصة (core.secrets) ──
$secret = (RunSql "select value from core.secrets where key='session_secret';").out.Trim()
$hmac = New-Object System.Security.Cryptography.HMACSHA256 (,$utf8.GetBytes($secret))
function B64U([byte[]]$b) { [Convert]::ToBase64String($b).TrimEnd('=').Replace('+', '-').Replace('/', '_') }
function FromB64U([string]$s) { $s = $s.Replace('-', '+').Replace('_', '/'); while ($s.Length % 4) { $s += '=' }; $utf8.GetString([Convert]::FromBase64String($s)) }
function Issue([string]$sessionJson) {
  $kind = ($sessionJson | ConvertFrom-Json).kind
  $ttl = if ($kind -eq 'staff') { 12 * 3600 } else { 30 * 24 * 3600 }
  $exp = [DateTimeOffset]::UtcNow.ToUnixTimeSeconds() + $ttl
  $body = B64U ($utf8.GetBytes('{"s":' + $sessionJson + ',"exp":' + $exp + '}'))
  return $body + '.' + (B64U ($hmac.ComputeHash($utf8.GetBytes($body))))
}
function Verify([string]$token) {
  $p = "$token".Split('.'); if ($p.Count -ne 2) { return $null }
  if ((B64U ($hmac.ComputeHash($utf8.GetBytes($p[0])))) -ne $p[1]) { return $null }
  $t = FromB64U $p[0]
  if (($t | ConvertFrom-Json).exp -lt [DateTimeOffset]::UtcNow.ToUnixTimeSeconds()) { return $null }
  return $t
}
function Api([string]$raw) {
  try { $req = $raw | ConvertFrom-Json } catch { return '{"success":false,"message":"طلب غير صالح."}' }
  $action = [string]$req.action
  if (-not $action -or $action.Length -gt 64) { return '{"success":false,"message":"طلب غير صالح."}' }
  if ($action -like 'LOGIN_*') {
    if ($action -eq 'LOGIN_LINK') { return (@{ success = $false; message = $RO_MSG } | ConvertTo-Json -Compress) }
    $r = Handle $raw ''
    if ($r.session -and $r.body -match '"success"\s*:\s*true') { return $r.body.Substring(0, $r.body.Length - 1) + ',"token":"' + (Issue $r.session) + '"}' }
    return $r.body
  }
  if ($action -match $WRITE) { return (@{ success = $false; message = $RO_MSG } | ConvertTo-Json -Compress) }
  $sess = Verify ([string]$req.token)
  if (-not $sess) { return '{"success":false,"expired":true,"message":"انتهت الجلسة. سجّل الدخول مرة أخرى."}' }
  return (Handle $raw $sess).body
}

$types = @{ '.html'='text/html; charset=utf-8'; '.js'='text/javascript; charset=utf-8'; '.css'='text/css; charset=utf-8'; '.json'='application/json'; '.webmanifest'='application/manifest+json';
            '.png'='image/png'; '.jpg'='image/jpeg'; '.jpeg'='image/jpeg'; '.webp'='image/webp'; '.svg'='image/svg+xml'; '.ico'='image/x-icon'; '.woff2'='font/woff2'; '.woff'='font/woff'; '.ttf'='font/ttf' }
$stamp = (Get-Content (Join-Path $Root 'config/last-restore.txt') -ErrorAction SilentlyContinue | Select-Object -First 1)
$L = New-Object System.Net.HttpListener
$L.Prefixes.Add("http://localhost:$Port/")
$L.Start()
Write-Host "النقابة المحلية تعمل على http://localhost:$Port  (آخر بيانات: $stamp) — اقفل النافذة دي للإيقاف" -ForegroundColor Green
while ($L.IsListening) {
  $ctx = $L.GetContext(); $q = $ctx.Request; $res = $ctx.Response
  try {
    $path = [Uri]::UnescapeDataString($q.Url.AbsolutePath)
    if ($path -eq '/functions/v1/erp-api') {
      $res.AddHeader('Access-Control-Allow-Origin', '*')
      if ($q.HttpMethod -eq 'POST') {
        $raw = (New-Object System.IO.StreamReader($q.InputStream, $utf8)).ReadToEnd()
        $bytes = $utf8.GetBytes((Api $raw)); $res.ContentType = 'application/json; charset=utf-8'
      } else { $bytes = $utf8.GetBytes('{"success":true,"service":"nekaba-local"}') }
    } elseif ($path -eq '/sw.js') { $res.StatusCode = 404; $bytes = @() }   # بلا Service Worker محلياً: كل فتح يقرأ آخر ملفات
    else {
      if ($path -eq '/' -or -not [IO.Path]::GetExtension($path)) { $path = '/index.html' }
      $f = [IO.Path]::GetFullPath((Join-Path $web $path.TrimStart('/')))
      if (-not $f.StartsWith([IO.Path]::GetFullPath($web)) -or -not (Test-Path $f -PathType Leaf)) { $res.StatusCode = 404; $bytes = $utf8.GetBytes('404') }
      else {
        $bytes = [IO.File]::ReadAllBytes($f)
        if ($path -eq '/js/config.js') { $stamp = (Get-Content (Join-Path $Root 'config/last-restore.txt') -ErrorAction SilentlyContinue | Select-Object -First 1); $bytes = $utf8.GetBytes($utf8.GetString($bytes) + "`nwindow.ERP_CONFIG.API='/functions/v1/erp-api';window.ERP_CONFIG.LOCAL='" + "$stamp".Replace("'", '') + "';`n") }
        $ct = $types[[IO.Path]::GetExtension($f).ToLower()]; if ($ct) { $res.ContentType = $ct }
        $res.AddHeader('Cache-Control', 'no-store')
      }
    }
    $res.ContentLength64 = $bytes.Length
    if ($bytes.Length) { $res.OutputStream.Write($bytes, 0, $bytes.Length) }
  } catch { Write-Host $_.Exception.Message -ForegroundColor Red; try { $res.StatusCode = 500 } catch {} }
  finally { try { $res.OutputStream.Close() } catch {} }
}
