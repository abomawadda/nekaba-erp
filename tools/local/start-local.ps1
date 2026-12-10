# «النقابة المحلية»: تحديث (لو فيه نت) ← تشغيل القاعدة المحلية ← تشغيل الخادم ← فتح المتصفح
$ErrorActionPreference = 'Continue'
$Root = Join-Path $env:USERPROFILE 'nekaba-local'
$cfg  = Get-Content (Join-Path $Root 'config/settings.json') -Raw | ConvertFrom-Json
$Port = 8790
function Log($m) { $l = (Get-Date -Format 'yyyy/MM/dd HH:mm:ss') + '  ' + $m; Add-Content -Encoding UTF8 (Join-Path $Root ('logs/sync-' + (Get-Date -Format 'yyyy-MM') + '.log')) $l; Write-Host $l }
. (Join-Path $Root 'local-db.ps1')
$host.UI.RawUI.WindowTitle = 'النقابة المحلية'
Write-Host '== النقابة المحلية ==' -ForegroundColor Cyan

# 1) تحديث الواجهة والبيانات لو فيه إنترنت (النسخة الجديدة مرة كل 3 ساعات بحد أقصى)
Write-Host 'جاري التحديث...' -ForegroundColor Yellow
& powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $Root 'sync.ps1')

# 2) القاعدة المحلية
if (-not (Start-LocalPg)) { Write-Host 'تعذّر تشغيل القاعدة المحلية — راجع logs\postgres.log' -ForegroundColor Red; Read-Host 'Enter'; exit 1 }
$has = LocalSql 'postgres' "select 1 from pg_database where datname='nekaba'"
if ($has -ne '1') {
  $last = Get-ChildItem (Join-Path $Root 'backups') -Filter 'nekaba-*.dump' | Where-Object { $_.Name -notlike '*.auth.dump' } | Sort-Object LastWriteTime -Descending | Select-Object -First 1
  if (-not $last) { Write-Host 'مفيش نسخة على الجهاز لسه — شغّل وانت متصل بالنت مرة.' -ForegroundColor Red; Read-Host 'Enter'; exit 1 }
  Write-Host 'أول تشغيل: بجهّز القاعدة المحلية (دقيقة أو اتنين)...' -ForegroundColor Yellow
  [void](Restore-Local $last.FullName)
}

# 3) الخادم المحلي (لو مش شغال)
$busy = $false
try { $c = New-Object Net.Sockets.TcpClient; $c.Connect('127.0.0.1', $Port); $busy = $true; $c.Close() } catch {}
if (-not $busy) {
  Start-Process powershell -WindowStyle Minimized -ArgumentList @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', "`"$(Join-Path $Root 'local-server.ps1')`"", '-Port', $Port)
  for ($i = 0; $i -lt 40 -and -not $busy; $i++) { Start-Sleep -Milliseconds 300; try { $c = New-Object Net.Sockets.TcpClient; $c.Connect('127.0.0.1', $Port); $busy = $true; $c.Close() } catch {} }
}
# 4) المتصفح
Start-Process "http://localhost:$Port/"
Write-Host "اتفتحت على http://localhost:$Port — تقدر تقفل النافذة دي." -ForegroundColor Green
Start-Sleep 4
