$ErrorActionPreference = "Stop"

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$BackendDir = Resolve-Path (Join-Path $ScriptDir "..")
$EnvFile = Join-Path $BackendDir ".env"

if (Test-Path $EnvFile) {
  Get-Content $EnvFile | ForEach-Object {
    $line = $_.Trim()
    if (-not $line -or $line.StartsWith("#")) { return }
    $idx = $line.IndexOf("=")
    if ($idx -gt 0) {
      $k = $line.Substring(0, $idx).Trim()
      $v = $line.Substring($idx + 1).Trim().Trim('"').Trim("'")
      if (-not (Test-Path "Env:$k")) {
        Set-Item -Path "Env:$k" -Value $v
      }
    }
  }
}

$BackupDir = if ($env:BACKUP_DIR) { $env:BACKUP_DIR } else { Join-Path $BackendDir "backups" }
if (-not [System.IO.Path]::IsPathRooted($BackupDir)) {
  $BackupDir = Join-Path $BackendDir $BackupDir
}
New-Item -ItemType Directory -Path $BackupDir -Force | Out-Null

$RetentionDays = if ($env:BACKUP_RETENTION_DAYS) { [int]$env:BACKUP_RETENTION_DAYS } else { 30 }
$Timestamp = (Get-Date).ToUniversalTime().ToString("yyyyMMddTHHmmssZ")

$PgDump = Get-Command "pg_dump" -ErrorAction SilentlyContinue
if ($env:DATABASE_URL -and $PgDump) {
  $SqlFile = Join-Path $BackupDir "st-peters-pg-$Timestamp.sql"
  $ZipFile = "$SqlFile.zip"
  & $PgDump.Source "--no-owner" "--no-acl" "--file=$SqlFile" $env:DATABASE_URL
  if ($LASTEXITCODE -ne 0) { throw "pg_dump failed with exit code $LASTEXITCODE" }
  Compress-Archive -Path $SqlFile -DestinationPath $ZipFile -Force
  Remove-Item $SqlFile -Force
  Write-Output "PostgreSQL backup written: $ZipFile"
} else {
  $SqliteRel = if ($env:SQLITE_PATH) { $env:SQLITE_PATH } else { ".\data\school-portal.sqlite" }
  $SqliteFile = if ([System.IO.Path]::IsPathRooted($SqliteRel)) { $SqliteRel } else { Join-Path $BackendDir $SqliteRel }
  if (-not (Test-Path $SqliteFile)) {
    throw "No pg_dump / DATABASE_URL available and SQLite database not found at $SqliteFile"
  }
  $StageFile = Join-Path $BackupDir "st-peters-sqlite-$Timestamp.sqlite"
  $ZipFile = "$StageFile.zip"
  Copy-Item -Path $SqliteFile -Destination $StageFile -Force
  Compress-Archive -Path $StageFile -DestinationPath $ZipFile -Force
  Remove-Item $StageFile -Force
  Write-Output "SQLite backup written: $ZipFile"
}

$Cutoff = (Get-Date).AddDays(-$RetentionDays)
Get-ChildItem -Path $BackupDir -Filter "st-peters-*.zip" | Where-Object { $_.LastWriteTime -lt $Cutoff } | Remove-Item -Force
