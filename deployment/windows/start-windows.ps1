#Requires -RunAsAdministrator
<#
.SYNOPSIS
  Start HỮU NHÂN PANEL Backend (PM2) & Caddy HTTPS Reverse Proxy on Windows Server VPS
  Also registers auto-start on Windows boot.
#>

$ErrorActionPreference = "Stop"
$ProjectDir = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path

Write-Host "=== KHOI DONG HUU NHAN PANEL (WINDOWS VPS) ===" -ForegroundColor Cyan

# 1. Start Backend via PM2
Push-Location (Join-Path $ProjectDir "backend")
pm2 startOrReload (Join-Path $PSScriptRoot "ecosystem.config.cjs") --env production
pm2 save
Pop-Location

# 2. Start Caddy HTTPS Reverse Proxy
$CaddyFile = Join-Path $PSScriptRoot "Caddyfile"
$LocalCaddy = Join-Path $PSScriptRoot "caddy.exe"
$CaddyExe = if (Test-Path $LocalCaddy) {
    $LocalCaddy
} elseif (Get-Command caddy -ErrorAction SilentlyContinue) {
    (Get-Command caddy).Source
} else {
    $null
}

if ($CaddyExe -and (Test-Path $CaddyFile)) {
    # Stop old caddy instance if running so new Caddyfile applies cleanly
    Get-Process -Name "caddy" -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
    Start-Sleep -Milliseconds 500

    Write-Host "Dang khoi chay Caddy Reverse Proxy HTTPS..." -ForegroundColor Yellow
    Start-Process -FilePath $CaddyExe -ArgumentList "run --config `"$CaddyFile`" --adapter caddyfile" -WindowStyle Hidden

    # Register Windows Task Scheduler so Caddy auto-starts on VPS reboot
    $TaskName = "HuuNhanPanel-Caddy-HTTPS"
    $Action = New-ScheduledTaskAction -Execute $CaddyExe -Argument "run --config `"$CaddyFile`" --adapter caddyfile" -WorkingDirectory $PSScriptRoot
    $Trigger = New-ScheduledTaskTrigger -AtStartup
    $Principal = New-ScheduledTaskPrincipal -UserId "SYSTEM" -LogonType ServiceAccount -RunLevel Highest
    Register-ScheduledTask -TaskName $TaskName -Action $Action -Trigger $Trigger -Principal $Principal -Force | Out-Null
    Write-Host "[OK] Da bat tu dong khoi chay Caddy khi VPS khoi dong lai." -ForegroundColor Green
} else {
    Write-Warning "Chua tim thay caddy.exe hoac Caddyfile. Hay chay 1-CAI-DAT-WINDOWS.bat truoc."
}

Start-Sleep -Seconds 2
try {
    $health = Invoke-RestMethod -Uri "http://127.0.0.1:4000/api/health" -Method Get
    Write-Host ""
    Write-Host "[OK] Backend API ONLINE! Status: $($health.status) | DB Latency: $($health.database.latencyMs)ms" -ForegroundColor Green
} catch {
    Write-Warning "Backend dang khoi dong. Xem log chi tiet bang lenh: pm2 logs huu-nhan-panel-api"
}
