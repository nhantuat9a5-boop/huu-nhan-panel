<#
.SYNOPSIS
  Update HỮU NHÂN PANEL on Windows Server VPS
#>

$ErrorActionPreference = "Stop"
$ProjectDir = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path

Write-Host "=== CẬP NHẬT HỮU NHÂN PANEL (WINDOWS VPS) ===" -ForegroundColor Cyan

Push-Location $ProjectDir
git pull origin main
Pop-Location

Write-Host "[1/3] Cập nhật Backend..." -ForegroundColor Yellow
Push-Location (Join-Path $ProjectDir "backend")
pnpm install
pnpm prisma:generate
pnpm prisma:push
pnpm build
Pop-Location

Write-Host "[2/3] Cập nhật Admin Web..." -ForegroundColor Yellow
Push-Location (Join-Path $ProjectDir "admin-web")
pnpm install
pnpm build
Pop-Location

Write-Host "[3/3] Khởi động lại PM2..." -ForegroundColor Yellow
pm2 reload huu-nhan-panel-api --update-env

Write-Host "=== CẬP NHẬT HOÀN TẤT ===" -ForegroundColor Green
