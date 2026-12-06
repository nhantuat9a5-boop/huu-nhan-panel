<#
.SYNOPSIS
  Start HỮU NHÂN PANEL Backend via PM2 & optional Caddy HTTPS reverse proxy on Windows Server
#>

$ErrorActionPreference = "Stop"
$ProjectDir = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path

Write-Host "=== KHỞI ĐỘNG HỮU NHÂN PANEL (WINDOWS VPS) ===" -ForegroundColor Cyan

Push-Location (Join-Path $ProjectDir "backend")
pm2 startOrReload (Join-Path $ProjectDir "deployment\ubuntu\ecosystem.config.cjs") --env production
pm2 save
Pop-Location

$CaddyFile = Join-Path $PSScriptRoot "Caddyfile"
if ((Get-Command caddy -ErrorAction SilentlyContinue) -and (Test-Path $CaddyFile)) {
    Write-Host "Đang khởi chạy Caddy Reverse Proxy HTTPS..." -ForegroundColor Yellow
    Start-Process -FilePath "caddy" -ArgumentList "run --config `"$CaddyFile`"" -WindowStyle Hidden
} else {
    Write-Host "Lưu ý: Cài Caddy (winget install CaddyServer.Caddy) hoặc cấu hình IIS để bật HTTPS." -ForegroundColor DarkYellow
}

Start-Sleep -Seconds 2
try {
    $health = Invoke-RestMethod -Uri "http://127.0.0.1:4000/api/health" -Method Get
    Write-Host "Backend API ONLINE! Status: $($health.status)" -ForegroundColor Green
} catch {
    Write-Warning "Backend đang khởi động. Kiểm tra log bằng lệnh: pm2 logs huu-nhan-panel-api"
}
