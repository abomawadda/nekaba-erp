# دوال القاعدة المحلية (تُستدعى من sync.ps1 وstart-local.ps1) — كل شيء على الجهاز فقط
$script:exe = if ($env:OS -eq 'Windows_NT') { '.exe' } else { '' }
function PgBin($n) { Join-Path $cfg.pgbin ($n + $script:exe) }
function PgArgs { @('-h', '127.0.0.1', '-p', "$($cfg.localPort)", '-U', 'postgres') }
function Start-LocalPg {
  $data = Join-Path $Root 'pgdata'
  if (-not (Test-Path (Join-Path $data 'PG_VERSION'))) {
    & (PgBin 'initdb') -D $data -U postgres -A trust -E UTF8 --no-locale 2>&1 | Out-Null
    Add-Content -Encoding ASCII (Join-Path $data 'postgresql.conf') "`nport = $($cfg.localPort)`nlisten_addresses = '127.0.0.1'`nmax_connections = 30`n"
  }
  & (PgBin 'pg_isready') @(PgArgs) -q 2>&1 | Out-Null
  if ($LASTEXITCODE -ne 0) {
    & (PgBin 'pg_ctl') -D $data -l (Join-Path $Root 'logs/postgres.log') -w -t 60 start 2>&1 | Out-Null
    & (PgBin 'pg_isready') @(PgArgs) -q 2>&1 | Out-Null
  }
  return ($LASTEXITCODE -eq 0)
}
function LocalSql([string]$db, [string]$sql) { (& (PgBin 'psql') @(PgArgs) -X -q -At -d $db -c $sql 2>&1) -join "`n" }
function Restore-Local([string]$dump) {
  if (-not (Start-LocalPg)) { Log 'تعذّر تشغيل القاعدة المحلية.'; return $false }
  $t0 = Get-Date
  LocalSql 'postgres' 'drop database if exists nekaba_new' | Out-Null
  LocalSql 'postgres' "create database nekaba_new template template0 encoding 'UTF8'" | Out-Null
  & (PgBin 'psql') @(PgArgs) -X -q -d nekaba_new -f (Join-Path $Root 'prep.sql') 2>&1 | Out-Null
  LocalSql 'postgres' 'alter database nekaba_new set search_path = "$user", public, extensions' | Out-Null
  $o = & (PgBin 'pg_restore') @(PgArgs) -d nekaba_new --no-owner --no-privileges -j 2 $dump 2>&1
  $ign = ([regex]::Match(($o -join "`n"), 'errors ignored on restore: (\d+)')).Groups[1].Value
  $n = LocalSql 'nekaba_new' 'select (select count(*) from core.users) + (select count(*) from finance.lines)'
  if (-not ($n -match '^\d+$') -or [int]$n -eq 0) { Log "الاسترجاع المحلي فشل (فحص: $n). القاعدة المحلية القديمة كما هي."; return $false }
  # تبديل فوري: القاعدة الجديدة مكان القديمة
  LocalSql 'postgres' "select pg_terminate_backend(pid) from pg_stat_activity where datname in ('nekaba','nekaba_old') and pid <> pg_backend_pid()" | Out-Null
  LocalSql 'postgres' 'drop database if exists nekaba_old' | Out-Null
  LocalSql 'postgres' "do `$`$ begin if exists (select 1 from pg_database where datname='nekaba') then alter database nekaba rename to nekaba_old; end if; end `$`$" | Out-Null
  LocalSql 'postgres' 'alter database nekaba_new rename to nekaba' | Out-Null
  LocalSql 'postgres' 'drop database if exists nekaba_old' | Out-Null
  $stamp = (Get-Item $dump).LastWriteTime.ToString('yyyy/MM/dd HH:mm')
  Set-Content -Encoding UTF8 (Join-Path $Root 'config/last-restore.txt') $stamp
  Log "القاعدة المحلية محدّثة من نسخة $stamp في $([int]((Get-Date) - $t0).TotalSeconds) ث (تحذيرات متوقعة: $(if ($ign) { $ign } else { 0 }))"
  return $true
}
