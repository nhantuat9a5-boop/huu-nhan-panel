#Requires -RunAsAdministrator
<#
.SYNOPSIS
  HỮU NHÂN PANEL — Windows Server 2019 / 2022 VPS Automated Installer
#>

$ErrorActionPreference = "Stop"
$ProjectDir = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path

Write-Host "=====================================================" -ForegroundColor Magenta
Write-Host "   HỮU NHÂN PANEL — CÀI ĐẶT WINDOWS SERVER VPS" -ForegroundColor Cyan
Write-Host "=====================================================" -ForegroundColor Magenta
Write-Host "Project directory: $ProjectDir"

# 1. Verify prerequisites
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Error "Chưa cài Node.js LTS! Tải tại https://nodejs.org (chọn bản 20 LTS) rồi chạy lại script."
}
if (-not (Get-Command psql -ErrorAction SilentlyContinue)) {
    Write-Warning "Không thấy psql trong PATH. Hãy đảm bảo PostgreSQL 15/16 đã cài và chạy trên máy chủ."
}

$ApiDomain   = Read-Host "Nhập domain API (VD: api.domain.com)"
$AdminDomain = Read-Host "Nhập domain Admin Web (VD: admin.domain.com)"
$DbUrl       = Read-Host "Nhập PostgreSQL DATABASE_URL (VD: postgresql://postgres:MatKhau@127.0.0.1:5432/huu_nhan_panel?schema=public)"

if ([string]::IsNullOrWhiteSpace($ApiDomain) -or [string]::IsNullOrWhiteSpace($AdminDomain) -or [string]::IsNullOrWhiteSpace($DbUrl)) {
    Write-Error "Thiếu thông tin domain hoặc DATABASE_URL."
}

# 2. Install pnpm & PM2 globally
Write-Host "[1/6] Cài đặt pnpm và PM2..." -ForegroundColor Yellow
npm install -g pnpm pm2 pm2-windows-startup

# 3. Generate strong random JWT secrets
function New-HexSecret {
    $bytes = New-Object byte[] 48
    [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
    return ($bytes | ForEach-Object { $_.ToString("x2") }) -join ""
}

$JwtAdmin  = New-HexSecret
$JwtClient = New-HexSecret

Write-Host "[2/6] Tạo cấu hình môi trường .env..." -ForegroundColor Yellow
@"
NODE_ENV=production
PORT=4000
HOST=127.0.0.1
PUBLIC_API_URL=https://$ApiDomain
ADMIN_WEB_URL=https://$AdminDomain
CORS_ORIGINS=https://$AdminDomain
DATABASE_URL=$DbUrl
JWT_ADMIN_SECRET=$JwtAdmin
JWT_CLIENT_SECRET=$JwtClient
JWT_ADMIN_EXPIRES_IN=12h
JWT_CLIENT_EXPIRES_IN=30d
UPLOAD_DIR=./uploads
MAX_IMAGE_SIZE_MB=10
MAX_AUDIO_SIZE_MB=30
"@ | Set-Content -Encoding UTF8 (Join-Path $ProjectDir "backend\.env")

@"
VITE_API_BASE_URL=https://$ApiDomain
VITE_WS_URL=wss://$ApiDomain/ws
"@ | Set-Content -Encoding UTF8 (Join-Path $ProjectDir "admin-web\.env")

# 4. Build Backend & push Prisma schema + seed
Write-Host "[3/6] Cài đặt & Build Backend..." -ForegroundColor Yellow
Push-Location (Join-Path $ProjectDir "backend")
pnpm install
pnpm prisma:generate
pnpm prisma:push
pnpm db:seed
pnpm build
Pop-Location

# 5. Build Admin Web
Write-Host "[4/6] Cài đặt & Build Admin Website..." -ForegroundColor Yellow
Push-Location (Join-Path $ProjectDir "admin-web")
pnpm install
pnpm build
Pop-Location

# 6. Configure Windows Firewall (Ports 80, 443)
Write-Host "[5/6] Mở cổng Windows Firewall (80/TCP, 443/TCP)..." -ForegroundColor Yellow
New-NetFirewallRule -DisplayName "HuuNhanPanel HTTP"  -Direction Inbound -Protocol TCP -LocalPort 80  -Action Allow -ErrorAction SilentlyContinue | Out-Null
New-NetFirewallRule -DisplayName "HuuNhanPanel HTTPS" -Direction Inbound -Protocol TCP -LocalPort 443 -Action Allow -ErrorAction SilentlyContinue | Out-Null

# 7. Generate Caddyfile for Automatic HTTPS Reverse Proxy
Write-Host "[6/6] Tạo Caddyfile Reverse Proxy HTTPS..." -ForegroundColor Yellow
$AdminDistForward = (Join-Path $ProjectDir "admin-web\dist") -replace "\\", "/"
$CaddyTemplate = Get-Content (Join-Path $PSScriptRoot "Caddyfile.template") -Raw
$CaddyOut = $CaddyTemplate `
    -replace "__API_DOMAIN__", $ApiDomain `
    -replace "__ADMIN_DOMAIN__", $AdminDomain `
    -replace "__ADMIN_DIST__", $AdminDistForward
$CaddyOut | Set-Content -Encoding UTF8 (Join-Path $PSScriptRoot "Caddyfile")

Write-Host ""
Write-Host "=====================================================================" -ForegroundColor Green
Write-Host "CÀI ĐẶT WINDOWS VPS HOÀN TẤT!" -ForegroundColor Green
Write-Host "1. Tạo tài khoản ADMIN đầu tiên:" -ForegroundColor White
Write-Host "   cd `"$ProjectDir\backend`" && pnpm run create-admin" -ForegroundColor Cyan
Write-Host "2. Khởi chạy hệ thống:" -ForegroundColor White
Write-Host "   powershell -ExecutionPolicy Bypass -File `"$PSScriptRoot\start-windows.ps1`"" -ForegroundColor Cyan
Write-Host "3. HTTPS Reverse Proxy:" -ForegroundColor White
Write-Host "   Chạy Caddy với file `"$PSScriptRoot\Caddyfile`" (hoặc dùng IIS với iis-web.config.template)." -ForegroundColor Cyan
Write-Host "=====================================================================" -ForegroundColor Green
