# تثبيت نسخة النقابة المحلية (ويندوز) — يُشغَّل مرة واحدة
# ينشئ المجلد، يحفظ رابط قاعدة البيانات مشفّراً على الجهاز (DPAPI)، يتأكد من pg_dump 17،
# ويسجّل مهمة مجدولة "NekabaSync" تعمل عند تسجيل الدخول وكل 3 ساعات.
$ErrorActionPreference = 'Stop'
$Root = Join-Path $env:USERPROFILE 'nekaba-local'
foreach ($d in 'backups','logs','config','app') { New-Item -ItemType Directory -Force -Path (Join-Path $Root $d) | Out-Null }
foreach ($f in 'sync.ps1','restore-check.ps1','local-db.ps1','local-server.ps1','start-local.ps1','prep.sql') { Copy-Item -Force (Join-Path $PSScriptRoot $f) (Join-Path $Root $f) }

Write-Host '== نسخة النقابة المحلية ==' -ForegroundColor Cyan

# 1) pg_dump 17
function Find-PgBin {
  $c = Get-ChildItem 'C:\Program Files\PostgreSQL\*\bin\pg_dump.exe' -ErrorAction SilentlyContinue |
       Sort-Object { [int]($_.Directory.Parent.Name -replace '\D','') } -Descending | Select-Object -First 1
  if ($c -and [int]($c.Directory.Parent.Name -replace '\D','') -ge 17) { return $c.Directory.FullName }
  return $null
}
$bin = Find-PgBin
if (-not $bin) {
  Write-Host 'أدوات PostgreSQL 17 مش موجودة — هثبتها بـ winget (هيطلب موافقة ويندوز)...' -ForegroundColor Yellow
  winget install --id PostgreSQL.PostgreSQL.17 -e --accept-source-agreements --accept-package-agreements
  $bin = Find-PgBin
  if (-not $bin) { throw 'فشل تثبيت PostgreSQL 17. ثبّته يدوياً من postgresql.org ثم أعد التشغيل.' }
}
Write-Host "pg_dump: $bin" -ForegroundColor Green

# 2) رابط قاعدة البيانات (Session pooler) — يُحفظ مشفّراً لهذا المستخدم فقط
$secFile = Join-Path $Root 'config\db.sec'
if (-not (Test-Path $secFile) -or ($args -contains '-ResetDb')) {
  Write-Host ''
  Write-Host 'افتح Supabase > Connect > Session pooler وانسخ الرابط (URI) وحط كلمة السر مكان [YOUR-PASSWORD]' -ForegroundColor Yellow
  Write-Host 'مثال: postgresql://postgres.bulfwclnhbwpzqwnxjie:PASS@aws-0-eu-central-1.pooler.supabase.com:5432/postgres'
  $sec = Read-Host 'الصق الرابط هنا' -AsSecureString
  $sec | ConvertFrom-SecureString | Set-Content -Encoding ASCII $secFile
}
@{ pgbin = $bin; keep = 30; minHours = 3; localPort = 54329 } | ConvertTo-Json | Set-Content -Encoding UTF8 (Join-Path $Root 'config\settings.json')

# 3) المهمة المجدولة: عند الدخول + كل 3 ساعات + تعويض لو الجهاز كان مقفول
$ps = "$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe"
$act = New-ScheduledTaskAction -Execute $ps -Argument "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$Root\sync.ps1`""
$t1 = New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME
$t2 = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(5) -RepetitionInterval (New-TimeSpan -Hours 3)
$set = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -RunOnlyIfNetworkAvailable -ExecutionTimeLimit (New-TimeSpan -Minutes 30)
Register-ScheduledTask -TaskName 'NekabaSync' -Action $act -Trigger @($t1,$t2) -Settings $set -Description 'نسخ احتياطي وتحديث نسخة النقابة المحلية' -Force | Out-Null
Write-Host 'تم تسجيل المهمة NekabaSync (عند الدخول + كل 3 ساعات).' -ForegroundColor Green

# 4) اختصار «النقابة المحلية» على سطح المكتب
$lnk = (New-Object -ComObject WScript.Shell).CreateShortcut((Join-Path ([Environment]::GetFolderPath('Desktop')) 'النقابة المحلية.lnk'))
$lnk.TargetPath = $ps
$lnk.Arguments = "-NoProfile -ExecutionPolicy Bypass -File `"$Root\start-local.ps1`""
$lnk.WorkingDirectory = $Root
$ico = Join-Path $Root 'app\web\favicon.ico'; if (Test-Path $ico) { $lnk.IconLocation = $ico }
$lnk.Save()
Write-Host 'تم إنشاء اختصار «النقابة المحلية» على سطح المكتب.' -ForegroundColor Green

# 5) أول تشغيل الآن (نسخة كاملة + تجهيز القاعدة المحلية)
& $ps -NoProfile -ExecutionPolicy Bypass -File "$Root\sync.ps1" -Force
Write-Host ''
Write-Host "خلاص. النسخ في: $Root\backups — والسجل في: $Root\logs" -ForegroundColor Cyan
Write-Host 'افتح «النقابة المحلية» من سطح المكتب علشان تشتغل على المنصة من الجهاز.' -ForegroundColor Cyan
