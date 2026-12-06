#Requires -RunAsAdministrator
<#
.SYNOPSIS
  Update HỮU NHÂN PANEL on Windows Server VPS (supports both git pull & manual ZIP update)
#>

$ErrorActionPreference = "Stop"
$ProjectDir = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path

Write-Host "=== CAP NHAT HUU NHAN PANEL (WINDOWS VPS) ===" -ForegroundColor Cyan

if ((Test-Path (Join-Path $ProjectDir ".git")) -and (Get-Command git -ErrorAction SilentlyContinue)) {
    Push-Location $ProjectDir
    $remote = git remote 2>$null
    if ($remote) {
        Write-Host "[0/3] Keo ma nguon moi nhat tu GitHub..." -ForegroundColor Yellow
        git pull origin main
    }
    Pop-Location
}

Write-Host "[1/3] Cap nhat & Build Backend..." -ForegroundColor Yellow
Push-Location (Join-Path $ProjectDir "backend")
pnpm install --no-frozen-lockfile
pnpm prisma:generate
pnpm prisma:push
pnpm build
Pop-Location

Write-Host "[2/3] Cap nhat & Build Website Admin..." -ForegroundColor Yellow
Push-Location (Join-Path $ProjectDir "admin-web")
pnpm install --no-frozen-lockfile
pnpm build
Pop-Location

Write-Host "[3/3] Khoi dong lai Backend & Caddy..." -ForegroundColor Yellow
powershell -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot "start-windows.ps1")

Write-Host "=== CAP NHAT HOAN TAT ===" -ForegroundColor Green
