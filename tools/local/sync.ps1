# تزامن نسخة النقابة المحلية: (1) تحديث ملفات الواجهة من GitHub  (2) نسخة كاملة من قاعدة البيانات
# بما فيها منظومة الكتب (قراءة فقط — pg_dump لا يعدّل أي شيء على الخادم).
param([switch]$Force)
$ErrorActionPreference = 'Continue'  # أوامر pg_dump/git تكتب على stderr؛ نلتقطها في السجل
$Root = Join-Path $env:USERPROFILE 'nekaba-local'
$cfg  = Get-Content (Join-Path $Root 'config/settings.json') -Raw | ConvertFrom-Json
$log  = Join-Path $Root ("logs\sync-" + (Get-Date -Format 'yyyy-MM') + '.log')
function Log($m) { $l = (Get-Date -Format 'yyyy/MM/dd HH:mm:ss') + '  ' + $m; Add-Content -Encoding UTF8 $log $l; Write-Host $l }
function Notify($title, $text) {
  try {
    Add-Type -AssemblyName System.Windows.Forms
    $n = New-Object System.Windows.Forms.NotifyIcon
    $n.Icon = [System.Drawing.SystemIcons]::Information; $n.Visible = $true
    $n.ShowBalloonTip(8000, $title, $text, 'Info'); Start-Sleep 9; $n.Dispose()
  } catch {}
}

# تشغيل واحد في نفس الوقت (المهمة المجدولة + زر «النقابة المحلية»)
$mtx = New-Object System.Threading.Mutex($false, 'Local\NekabaSync')
try { if (-not $mtx.WaitOne([TimeSpan]::FromMinutes(20))) { exit 0 } } catch [System.Threading.AbandonedMutexException] {}

# الإنترنت؟
$online = $false
try { $online = (Test-NetConnection 'github.com' -Port 443 -InformationLevel Quiet -WarningAction SilentlyContinue) } catch {}
if (-not $online) { Log 'لا يوجد إنترنت — تخطي التزامن، النسخة المحلية كما هي.'; exit 0 }

# (1) الواجهة والتصميمات الجديدة
try {
  $app = Join-Path $Root 'app'
  if (Get-Command git -ErrorAction SilentlyContinue) {
    if (Test-Path (Join-Path $app '.git')) { git -C $app pull --ff-only -q 2>&1 | Out-Null } else { git clone -q --depth 1 https://github.com/abomawadda/nekaba-erp.git $app 2>&1 | Out-Null }
    $ver = (git -C $app log -1 --format='%h %cd' --date=format:'%Y/%m/%d %H:%M')
  } else {
    $zip = Join-Path $env:TEMP 'nekaba-main.zip'
    Invoke-WebRequest -UseBasicParsing 'https://codeload.github.com/abomawadda/nekaba-erp/zip/refs/heads/main' -OutFile $zip
    $tmp = Join-Path $env:TEMP 'nekaba-unzip'; Remove-Item -Recurse -Force $tmp -ErrorAction SilentlyContinue
    Expand-Archive $zip $tmp -Force
    Remove-Item -Recurse -Force $app -ErrorAction SilentlyContinue
    Move-Item (Join-Path $tmp 'nekaba-erp-main') $app; $ver = 'zip ' + (Get-Date -Format 'yyyy/MM/dd HH:mm')
  }
  Log "الواجهة محدّثة: $ver"
  # سكريبتات النسخة المحلية نفسها تتحدث مع المنصة
  foreach ($f in 'sync.ps1','restore-check.ps1','local-db.ps1','local-server.ps1','start-local.ps1','prep.sql') {
    $src = Join-Path $app ('tools/local/' + $f); if (Test-Path $src) { Copy-Item -Force $src (Join-Path $Root $f) }
  }
} catch { Log "تعذّر تحديث الواجهة: $($_.Exception.Message)" }

# (2) قاعدة البيانات — مرة كل minHours ساعة (أسبوعين = 336) إلا مع -Force
$bk = Join-Path $Root 'backups'
$last = Get-ChildItem $bk -Filter 'nekaba-*.dump' -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending | Select-Object -First 1
if (-not $Force -and $last -and ((Get-Date) - $last.LastWriteTime).TotalHours -lt $cfg.minHours) { Log 'آخر نسخة عمرها أقل من أسبوعين — لا حاجة لنسخة جديدة الآن.'; exit 0 }

$sec = Get-Content (Join-Path $Root 'config/db.sec') | ConvertTo-SecureString
$uri = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec))
$schemas = 'core','governance','finance','treasury','benefits','activities','grants','audit','legacy','hr','medical','social','api','books','public','supabase_migrations'
$name = 'nekaba-' + (Get-Date -Format 'yyyy-MM-dd_HHmm')
$out = Join-Path $bk ($name + '.dump')
$part = $out + '.part'
$dumpArgs = @('-Fc','-Z','6','--no-owner','--no-privileges','-f',$part)
foreach ($s in $schemas) { $dumpArgs += @('-n', $s) }
$t0 = Get-Date
$o = & (Join-Path $cfg.pgbin 'pg_dump.exe') @dumpArgs --dbname=$uri 2>&1
$code = $LASTEXITCODE
if ($o) { $o | ForEach-Object { Log "pg_dump: $_" } }
if ($code -ne 0) { Remove-Item $part -ErrorAction SilentlyContinue; Log 'فشل النسخ الاحتياطي (راجع السطور السابقة).'; Notify 'نسخة النقابة' 'فشل النسخ الاحتياطي — راجع السجل'; exit 1 }
# حسابات الدخول (auth.users) بيانات فقط — لاستعادة كاملة عند الحاجة
& (Join-Path $cfg.pgbin 'pg_dump.exe') -Fc --data-only --no-owner --no-privileges -t 'auth.users' -t 'auth.identities' -f ($bk + "\$name.auth.dump") --dbname=$uri 2>&1 | ForEach-Object { Log "auth: $_" }
# تحقق: الأرشيف قابل للقراءة وفيه جداول الكتب والقيود
$toc = & (Join-Path $cfg.pgbin 'pg_restore.exe') -l $part 2>$null
if (-not ($toc -match 'TABLE DATA books ') -or -not ($toc -match 'TABLE DATA finance ')) { Log 'تحذير: الأرشيف لا يحتوي على جداول الكتب/المالية!'; Notify 'نسخة النقابة' 'النسخة ناقصة — راجع السجل'; exit 1 }
Move-Item $part $out -Force
$mb = [math]::Round((Get-Item $out).Length / 1MB, 1); $sec2 = [int]((Get-Date) - $t0).TotalSeconds
$hash = (Get-FileHash $out -Algorithm SHA256).Hash.Substring(0,16)
Log "نسخة كاملة: $name.dump ($mb MB في $sec2 ث، SHA256 $hash)"

# الاحتفاظ بآخر N نسخة + نسخة أول كل شهر دائماً
$all = Get-ChildItem $bk -Filter 'nekaba-*.dump' | Where-Object { $_.Name -notlike '*.auth.dump' } | Sort-Object LastWriteTime -Descending
$monthly = $all | Group-Object { $_.LastWriteTime.ToString('yyyy-MM') } | ForEach-Object { $_.Group | Sort-Object LastWriteTime | Select-Object -First 1 }
$all | Select-Object -Skip $cfg.keep | Where-Object { $monthly -notcontains $_ } | ForEach-Object {
  Remove-Item $_.FullName -Force; Remove-Item ($_.FullName -replace '\.dump$','.auth.dump') -Force -ErrorAction SilentlyContinue
}
# تحديث القاعدة المحلية (للعرض والطباعة وقت انقطاع النت) من النسخة الجديدة
if ($cfg.localPort) { . (Join-Path $Root 'local-db.ps1'); [void](Restore-Local $out) }
Notify 'نسخة النقابة' "تم التزامن — نسخة $mb MB"
