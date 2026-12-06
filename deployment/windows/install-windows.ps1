#Requires -RunAsAdministrator
<#
.SYNOPSIS
  HỮU NHÂN PANEL — Windows Server 2019 / 2022 VPS All-in-One Installer
  - Auto-installs pnpm & PM2
  - Optional auto-creation of PostgreSQL database
  - Auto-downloads Caddy (Windows AMD64) for free automatic Let's Encrypt HTTPS
  - Builds Backend + Admin Web, opens Firewall 80/443, and creates first ADMIN
#>

$ErrorActionPreference = "Stop"
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$ProjectDir = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path

Write-Host "==============================================================" -ForegroundColor Magenta
Write-Host "   HUU NHAN PANEL v1.0 — CAI DAT TU DONG WINDOWS SERVER VPS   " -ForegroundColor Cyan
Write-Host "==============================================================" -ForegroundColor Magenta
Write-Host "Thu muc du an: $ProjectDir"
Write-Host ""

# 1. Check Node.js
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host "[LOI] May chu chua cai Node.js 20 LTS!" -ForegroundColor Red
    Write-Host "Hay tai & cai Node.js 20 LTS tai: https://nodejs.org/en/download" -ForegroundColor Yellow
    Write-Host "Sau do mo lai 1-CAI-DAT-WINDOWS.bat." -ForegroundColor Yellow
    exit 1
}
Write-Host "[OK] Node.js: $(node -v)" -ForegroundColor Green

# 2. Gather Domain / DuckDNS Info
Write-Host ""
Write-Host "Luu y: Ban co the dung ten mien rieng hoac 2 ten mien DuckDNS mien phi" -ForegroundColor DarkCyan
Write-Host "  Vi du API Domain:   api-huunhan.duckdns.org  (hoac api.domain.com)" -ForegroundColor Gray
Write-Host "  Vi du Admin Domain: admin-huunhan.duckdns.org (hoac admin.domain.com)" -ForegroundColor Gray
Write-Host ""

$ApiDomain   = (Read-Host "Nhap API Domain (khong gom https://)").Trim().ToLower()
$AdminDomain = (Read-Host "Nhap Admin Web Domain (khong gom https://)").Trim().ToLower()

if ([string]::IsNullOrWhiteSpace($ApiDomain) -or [string]::IsNullOrWhiteSpace($AdminDomain)) {
    Write-Error "Khong duoc de trong API Domain hoac Admin Domain."
}

# 3. PostgreSQL Configuration (auto-detect psql or accept full DATABASE_URL)
Write-Host ""
Write-Host "=== CAU HINH CO SO DU LIEU POSTGRESQL ===" -ForegroundColor Yellow
$DbName = "huu_nhan_panel"
$DbUser = "postgres"

$PsqlCmd = Get-Command psql -ErrorAction SilentlyContinue
if (-not $PsqlCmd) {
    $FoundPsql = Get-ChildItem "C:\Program Files\PostgreSQL\*\bin\psql.exe" -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($FoundPsql) {
        $env:Path += ";$($FoundPsql.DirectoryName)"
        $PsqlCmd = Get-Command psql -ErrorAction SilentlyContinue
    }
}

$DbUrl = ""
if ($PsqlCmd) {
    Write-Host "[OK] Da tim thay PostgreSQL (psql)." -ForegroundColor Green
    $AutoDb = Read-Host "Tu dong tao database '$DbName' bang user 'postgres'? (Y/n)"
    if ($AutoDb -eq "" -or $AutoDb -match "^[Yy]") {
        $PgPass = Read-Host "Nhap mat khau user 'postgres' (luc ban cai PostgreSQL)"
        $env:PGPASSWORD = $PgPass
        $exists = & psql -U postgres -h 127.0.0.1 -tAc "SELECT 1 FROM pg_database WHERE datname='$DbName'" 2>$null
        if ($exists -ne "1") {
            Write-Host "Dang tao database $DbName..." -ForegroundColor Cyan
            & psql -U postgres -h 127.0.0.1 -c "CREATE DATABASE $DbName;"
        } else {
            Write-Host "Database $DbName da ton tai — su dung lai." -ForegroundColor Green
        }
        $env:PGPASSWORD = ""
        $EncodedPass = [System.Uri]::EscapeDataString($PgPass)
        $DbUrl = "postgresql://${DbUser}:${EncodedPass}@127.0.0.1:5432/${DbName}?schema=public"
    }
}

if ([string]::IsNullOrWhiteSpace($DbUrl)) {
    Write-Host "Neu chua cai PostgreSQL 16, tai tai: https://www.enterprisedb.com/downloads/postgres-postgresql-downloads" -ForegroundColor DarkYellow
    $DbUrl = (Read-Host "Nhap DATABASE_URL (VD: postgresql://postgres:MatKhau@127.0.0.1:5432/huu_nhan_panel?schema=public)").Trim()
    if ([string]::IsNullOrWhiteSpace($DbUrl)) {
        Write-Error "Thieu DATABASE_URL."
    }
}

# 4. Install pnpm & PM2
Write-Host ""
Write-Host "[1/7] Cai dat pnpm va PM2..." -ForegroundColor Yellow
npm install -g pnpm@10 pm2 pm2-windows-startup

# 5. Generate strong random JWT secrets & .env files
function New-HexSecret {
    $bytes = New-Object byte[] 48
    [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
    return ($bytes | ForEach-Object { $_.ToString("x2") }) -join ""
}

$JwtAdmin  = New-HexSecret
$JwtClient = New-HexSecret

Write-Host "[2/7] Tao file .env cho Backend & Admin Web..." -ForegroundColor Yellow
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

# 6. Install & Build Backend
Write-Host "[3/7] Cai dat thu vien, khoi tao 13 bang DB & build Backend..." -ForegroundColor Yellow
Push-Location (Join-Path $ProjectDir "backend")
pnpm install --no-frozen-lockfile
pnpm prisma:generate
pnpm prisma:push
pnpm db:seed
pnpm build
Pop-Location

# 7. Install & Build Admin Web
Write-Host "[4/7] Cai dat thu vien & build Website Admin..." -ForegroundColor Yellow
Push-Location (Join-Path $ProjectDir "admin-web")
pnpm install --no-frozen-lockfile
pnpm build
Pop-Location

# 8. Download Caddy automatically for Windows Server 2019/2022 HTTPS
Write-Host "[5/7] Kiem tra & tu dong tai Caddy HTTPS Reverse Proxy..." -ForegroundColor Yellow
$LocalCaddy = Join-Path $PSScriptRoot "caddy.exe"
if (-not (Get-Command caddy -ErrorAction SilentlyContinue) -and -not (Test-Path $LocalCaddy)) {
    try {
        Write-Host "Dang tai Caddy Windows AMD64 tu GitHub Releases..." -ForegroundColor Cyan
        $release = Invoke-RestMethod -Uri "https://api.github.com/repos/caddyserver/caddy/releases/latest" -Headers @{ "User-Agent" = "HuuNhanPanel-Installer" }
        $asset = $release.assets | Where-Object { $_.name -like "*windows_amd64.zip" } | Select-Object -First 1
        if ($asset) {
            $zipPath = Join-Path $env:TEMP "caddy_windows_amd64.zip"
            $extractDir = Join-Path $env:TEMP "caddy_extract"
            Invoke-WebRequest -Uri $asset.browser_download_url -OutFile $zipPath -UseBasicParsing
            if (Test-Path $extractDir) { Remove-Item -Recurse -Force $extractDir }
            Expand-Archive -Path $zipPath -DestinationPath $extractDir -Force
            Copy-Item (Join-Path $extractDir "caddy.exe") $LocalCaddy -Force
            Remove-Item -Force $zipPath
            Remove-Item -Recurse -Force $extractDir
            Write-Host "[OK] Da tai Caddy thanh cong -> $LocalCaddy" -ForegroundColor Green
        }
    } catch {
        Write-Warning "Khong the tu tai Caddy ($($_.Exception.Message)). Ban co the tai thu cong tai https://caddyserver.com/download va dat caddy.exe vao $PSScriptRoot"
    }
} else {
    Write-Host "[OK] Caddy da san sang." -ForegroundColor Green
}

# 9. Configure Firewall & Caddyfile
Write-Host "[6/7] Mo cong Windows Firewall (80/TCP, 443/TCP) & tao Caddyfile..." -ForegroundColor Yellow
New-NetFirewallRule -DisplayName "HuuNhanPanel HTTP 80"  -Direction Inbound -Protocol TCP -LocalPort 80  -Action Allow -ErrorAction SilentlyContinue | Out-Null
New-NetFirewallRule -DisplayName "HuuNhanPanel HTTPS 443" -Direction Inbound -Protocol TCP -LocalPort 443 -Action Allow -ErrorAction SilentlyContinue | Out-Null

$AdminDistForward = (Join-Path $ProjectDir "admin-web\dist") -replace "\\", "/"
$CaddyTemplate = Get-Content (Join-Path $PSScriptRoot "Caddyfile.template") -Raw
$CaddyOut = $CaddyTemplate `
    -replace "__API_DOMAIN__", $ApiDomain `
    -replace "__ADMIN_DOMAIN__", $AdminDomain `
    -replace "__ADMIN_DIST__", $AdminDistForward
$CaddyOut | Set-Content -Encoding UTF8 (Join-Path $PSScriptRoot "Caddyfile")

# 10. Create First Admin Account
Write-Host ""
Write-Host "[7/7] Tao tai khoan SUPER_ADMIN dau tien..." -ForegroundColor Yellow
$CreateAdminNow = Read-Host "Tao tai khoan ADMIN ngay bay gio? (Y/n)"
if ($CreateAdminNow -eq "" -or $CreateAdminNow -match "^[Yy]") {
    Push-Location (Join-Path $ProjectDir "backend")
    pnpm run create-admin
    Pop-Location
}

Write-Host ""
Write-Host "=======================================================================" -ForegroundColor Green
Write-Host "   CAI DAT HUU NHAN PANEL TREN WINDOWS VPS HOAN TAT!" -ForegroundColor Green
Write-Host "=======================================================================" -ForegroundColor Green
Write-Host "Admin Website: https://$AdminDomain" -ForegroundColor Cyan
Write-Host "Backend API:   https://$ApiDomain/api/health" -ForegroundColor Cyan
Write-Host ""
Write-Host "Buoc tiep theo:" -ForegroundColor White
Write-Host "  1. Chay file 2-KHOI-DONG-WINDOWS.bat de bat Backend + HTTPS Caddy." -ForegroundColor Yellow
Write-Host "  2. Tren GitHub Secrets, dien API_BASE_URL_PROD = https://$ApiDomain" -ForegroundColor Yellow
Write-Host "     de GitHub Actions build HuuNhanPanel.apk ket noi thang vao VPS nay!" -ForegroundColor Yellow
Write-Host "=======================================================================" -ForegroundColor Green
