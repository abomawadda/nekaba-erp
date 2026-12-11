# يعرض محتوى آخر نسخة (عدد الجداول لكل قسم) للتأكد أنها سليمة — لا يتصل بالإنترنت ولا يعدّل شيئاً
$Root = Join-Path $env:USERPROFILE 'nekaba-local'
$cfg  = Get-Content (Join-Path $Root 'config\settings.json') -Raw | ConvertFrom-Json
$last = Get-ChildItem (Join-Path $Root 'backups') -Filter 'nekaba-*.dump' | Where-Object { $_.Name -notlike '*.auth.dump' } | Sort-Object LastWriteTime -Descending | Select-Object -First 1
if (-not $last) { Write-Host 'لا توجد نسخ بعد.'; exit 1 }
Write-Host "آخر نسخة: $($last.Name)  ($([math]::Round($last.Length/1MB,1)) MB)" -ForegroundColor Cyan
& (Join-Path $cfg.pgbin 'pg_restore.exe') -l $last.FullName | Select-String 'TABLE DATA (\w+) ' | ForEach-Object { $_.Matches[0].Groups[1].Value } |
  Group-Object | Sort-Object Name | Format-Table @{n='القسم';e={$_.Name}}, @{n='جداول';e={$_.Count}} -AutoSize
Read-Host 'Enter للخروج'
