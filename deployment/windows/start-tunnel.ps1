#Requires -RunAsAdministrator
<#
.SYNOPSIS
  HỮU NHÂN PANEL — Bat Tunnel HTTPS khong can mo cong 80/443 (cho Windows VPS bi chan Firewall / NAT)
  Ho tro 3 che do:
    [1] Cloudflare Quick Tunnel (Khong can tai khoan, 5 giay co link https:// dung thu ngay)
    [2] Ngrok Free Static Domain (MIEN PHI, link https:// CO DINH VINH VIEN, khong can mua domain!)
    [3] Cloudflare Named Tunnel Token (Link co dinh voi domain rieng)
#>

$ErrorActionPreference = "Stop"
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$ProjectDir = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
$BackendEnv = Join-Path $ProjectDir "backend\.env"
$AdminEnv   = Join-Path $ProjectDir "admin-web\.env"

Write-Host "==================================================================" -ForegroundColor Magenta
Write-Host "   HUU NHAN PANEL — TUNNEL HTTPS (KHONG CAN MO CONG 80/443)       " -ForegroundColor Cyan
Write-Host "==================================================================" -ForegroundColor Magenta

if (-not (Test-Path $BackendEnv)) {
    Write-Error "Chua thay file backend\.env! Hay chay 1-CAI-DAT-WINDOWS.bat truoc."
}

# Ask user choices FIRST (before pm2.cmd touches console stdin on Windows)
Write-Host ""
Write-Host "CHON LOAI TUNNEL HTTPS (KHONG CAN MO CONG VPS):" -ForegroundColor Cyan
Write-Host "  [1] Cloudflare Quick Tunnel — CHAY NGAY sau 5 giay, KHONG can tai khoan (link doi khi restart VPS)" -ForegroundColor White
Write-Host "  [2] Ngrok Free Static Domain — MIEN PHI 100%, LINK CO DINH VINH VIEN (khuyen dung cho App APK!)" -ForegroundColor Green
Write-Host "  [3] Cloudflare Named Tunnel  — Dung Token Cloudflare Zero Trust (neu ban co domain rieng)" -ForegroundColor White
Write-Host ""
$Choice = (Read-Host "Nhap so 1, 2 hoac 3 [mac dinh 2]").Trim()
if ([string]::IsNullOrWhiteSpace($Choice)) { $Choice = "2" }

$NgrokToken = ""
$NgrokDomain = ""
$CfToken = ""

if ($Choice -eq "2") {
    Write-Host ""
    Write-Host "Huong dan lay Token & Ten mien mien phi tai https://dashboard.ngrok.com :" -ForegroundColor DarkCyan
    Write-Host "  1. Dang ky mien phi bang Google -> vao 'Your Authtoken' copy token." -ForegroundColor Gray
    Write-Host "  2. Vao 'Domains' -> copy ten mien co dinh (VD: xxxx.ngrok-free.dev)." -ForegroundColor Gray
    Write-Host ""
    $NgrokToken  = (Read-Host "Dan Ngrok Authtoken").Trim()
    $NgrokDomain = (Read-Host "Dan Ngrok Static Domain (khong gom https://)").Trim()
} elseif ($Choice -eq "3") {
    $CfToken = (Read-Host "Dan Cloudflare Tunnel Token").Trim()
}

# 1. Switch to Single-URL mode (Backend serves Admin Web + API + WS + Uploads on 127.0.0.1:4000)
Write-Host "[1/3] Cau hinh che do 1-Link duy nhat (Web Admin + API chung 1 link HTTPS)..." -ForegroundColor Yellow

$envLines = Get-Content $BackendEnv
$newEnv = @()
$hasPublic = $false
$hasCors = $false
foreach ($line in $envLines) {
    if ($line -match "^PUBLIC_API_URL=") {
        $newEnv += "PUBLIC_API_URL=auto"
        $hasPublic = $true
    } elseif ($line -match "^CORS_ORIGINS=") {
        $newEnv += "CORS_ORIGINS=*"
        $hasCors = $true
    } else {
        $newEnv += $line
    }
}
if (-not $hasPublic) { $newEnv += "PUBLIC_API_URL=auto" }
if (-not $hasCors)   { $newEnv += "CORS_ORIGINS=*" }
$newEnv | Set-Content -Encoding UTF8 $BackendEnv

@"
VITE_API_BASE_URL=
VITE_WS_URL=
"@ | Set-Content -Encoding UTF8 $AdminEnv

Write-Host "[2/3] Build lai Backend + Website Admin (che do 1-Link)..." -ForegroundColor Yellow
Push-Location (Join-Path $ProjectDir "backend")
pnpm build
Pop-Location

Push-Location (Join-Path $ProjectDir "admin-web")
pnpm build
Pop-Location

# Stop Caddy if running (not needed in Tunnel mode) & restart PM2
Get-Process -Name "caddy" -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
Push-Location (Join-Path $ProjectDir "backend")
pm2 startOrReload (Join-Path $PSScriptRoot "ecosystem.config.cjs") --env production
pm2 save
Pop-Location

Start-Sleep -Seconds 2
try {
    $h = Invoke-RestMethod -Uri "http://127.0.0.1:4000/api/health" -Method Get
    Write-Host "[OK] Backend + Admin Web da chay tai http://127.0.0.1:4000 (Status: $($h.status))" -ForegroundColor Green
} catch {
    Write-Warning "Dang cho Backend khoi dong... Neu loi hay kiem tra: pm2 logs huu-nhan-panel-api"
}

# 2. Start Chosen Tunnel Mode
Write-Host "[3/3] Khoi chay Tunnel HTTPS (Che do $Choice)..." -ForegroundColor Cyan

if ($Choice -eq "2") {
    # NGROK FREE STATIC DOMAIN
    $NgrokExe = Join-Path $PSScriptRoot "ngrok.exe"
    if (-not (Test-Path $NgrokExe)) {
        Write-Host "Dang tai ngrok Windows AMD64..." -ForegroundColor Yellow
        $zipPath = Join-Path $env:TEMP "ngrok.zip"
        Invoke-WebRequest -Uri "https://bin.equinox.io/c/bNyj1mQVY4c/ngrok-v3-stable-windows-amd64.zip" -OutFile $zipPath -UseBasicParsing
        Expand-Archive -Path $zipPath -DestinationPath $PSScriptRoot -Force
        Remove-Item -Force $zipPath
    }

    & $NgrokExe config add-authtoken $NgrokToken

    # Register Windows Task Scheduler for reboot persistence
    $TaskName = "HuuNhanPanel-Ngrok-Tunnel"
    $Action = New-ScheduledTaskAction -Execute $NgrokExe -Argument "http --url=$NgrokDomain 4000" -WorkingDirectory $PSScriptRoot
    $Trigger = New-ScheduledTaskTrigger -AtStartup
    $Principal = New-ScheduledTaskPrincipal -UserId "SYSTEM" -LogonType ServiceAccount -RunLevel Highest
    Register-ScheduledTask -TaskName $TaskName -Action $Action -Trigger $Trigger -Principal $Principal -Force | Out-Null

    Write-Host ""
    Write-Host "==================================================================" -ForegroundColor Green
    Write-Host "   LINK CO DINH CUA BAN: https://$NgrokDomain" -ForegroundColor Cyan
    Write-Host "   - Mo Web Admin tren dien thoai: https://$NgrokDomain" -ForegroundColor Yellow
    Write-Host "   - Gan vao Android APK (API_BASE_URL_PROD): https://$NgrokDomain" -ForegroundColor Yellow
    Write-Host "==================================================================" -ForegroundColor Green
    Write-Host "Dang bat Ngrok (giu cua so nay hoac VPS tu chay lai khi reboot)..." -ForegroundColor Gray
    & $NgrokExe http "--url=$NgrokDomain" 4000
}
elseif ($Choice -eq "3") {
    # CLOUDFLARE NAMED TUNNEL
    $CfExe = Join-Path $PSScriptRoot "cloudflared.exe"
    if (-not (Test-Path $CfExe)) {
        Write-Host "Dang tai cloudflared Windows AMD64..." -ForegroundColor Yellow
        Invoke-WebRequest -Uri "https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe" -OutFile $CfExe -UseBasicParsing
    }
    Write-Host "Dang cai cloudflared chay ngam Windows Service..." -ForegroundColor Yellow
    & $CfExe service install $CfToken
    Write-Host "[OK] Cloudflare Tunnel da cai thanh Windows Service (tu chay khi khoi dong VPS)!" -ForegroundColor Green
}
else {
    # CLOUDFLARE QUICK TUNNEL (ZERO ACCOUNT, 5 SECONDS)
    $CfExe = Join-Path $PSScriptRoot "cloudflared.exe"
    if (-not (Test-Path $CfExe)) {
        Write-Host "Dang tai cloudflared Windows AMD64..." -ForegroundColor Yellow
        Invoke-WebRequest -Uri "https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe" -OutFile $CfExe -UseBasicParsing
    }
    Write-Host ""
    Write-Host "==================================================================" -ForegroundColor Green
    Write-Host "   DANG TAO LINK HTTPS MIEN PHI (CHO 5 GIAY)..." -ForegroundColor Cyan
    Write-Host "   Nhin dong link dang https://xxxx-xxxx.trycloudflare.com ben duoi" -ForegroundColor Yellow
    Write-Host "   va mo truc tiep tren dien thoai! (Khong tat cua so nay)" -ForegroundColor Yellow
    Write-Host "==================================================================" -ForegroundColor Green
    & $CfExe tunnel --url http://127.0.0.1:4000
}
