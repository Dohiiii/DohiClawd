# =====================================================================
#  Clawd web installer  -  KHONG can quyen admin.
#  Nguoi dung chay 1 dong (mo PowerShell va dan vao):
#    powershell -ExecutionPolicy Bypass -Command "irm https://dohiiii.github.io/DohiClawd/beta/install.ps1 | iex"
#  - tai Clawd.exe tu web ve %LOCALAPPDATA%\Clawd
#  - tro updateSource vao web -> tu dong cap nhat sau nay
#  - chay cung Windows (Startup shortcut) va mo luon
# =====================================================================
param(
    [string]$Target = (Join-Path $env:LOCALAPPDATA 'Clawd'),
    [switch]$NoStartup    # khong them shortcut khoi dong cung Windows
)
$ErrorActionPreference = 'Stop'
$Base = 'https://dohiiii.github.io/DohiClawd/beta'
$utf8 = New-Object System.Text.UTF8Encoding $false
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor 3072   # TLS 1.2

New-Item -ItemType Directory -Force -Path $Target | Out-Null

# dung Clawd dang chay tu thu muc nay de thay the duoc exe
Get-Process Clawd -ErrorAction SilentlyContinue |
    Where-Object { $_.Path -and $_.Path -like "$Target*" } |
    ForEach-Object { $_.CloseMainWindow() | Out-Null; Start-Sleep 1; if (-not $_.HasExited) { $_.Kill() } }

$exe = Join-Path $Target 'Clawd.exe'
Write-Host "Dang tai Clawd tu $Base ..."
Invoke-WebRequest -Uri "$Base/Clawd.exe" -OutFile $exe -UseBasicParsing
# bo "mark of the web" de khong bi SmartScreen chan khi mo (day la app do chinh nguoi dung chon cai)
Unblock-File $exe -ErrorAction SilentlyContinue
# thu vien WebView2 (Chromium) cho giao dien net - tai neu co tren server
foreach ($d in 'Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll','WebView2Loader.dll') {
    try { Invoke-WebRequest -Uri "$Base/$d" -OutFile (Join-Path $Target $d) -UseBasicParsing; Unblock-File (Join-Path $Target $d) -ErrorAction SilentlyContinue } catch {}
}
# pdftotext (xpdf) cho Clawd Brush doc PDF tieu chuan - tai vao tools\
try {
    $toolsDir = Join-Path $Target 'tools'; New-Item -ItemType Directory -Force -Path $toolsDir | Out-Null
    $pt = Join-Path $toolsDir 'pdftotext.exe'
    Invoke-WebRequest -Uri "$Base/pdftotext.exe" -OutFile $pt -UseBasicParsing; Unblock-File $pt -ErrorAction SilentlyContinue
} catch {}

# tro settings vao nguon cap nhat web (giu nguyen cac setting khac)
$ini = Join-Path $Target 'Clawd.ini'
$lines = @()
if (Test-Path $ini) { $lines = @(Get-Content $ini -Encoding UTF8 | Where-Object { $_ -notmatch '^\s*updateSource\s*=' }) }
$lines += "updateSource=$Base"
[IO.File]::WriteAllLines($ini, [string[]]$lines, $utf8)

$sh = New-Object -ComObject WScript.Shell

# shortcut trong Start Menu -> go "Clawd" o thanh tim kiem Windows la ra
try {
    $progs = [Environment]::GetFolderPath('Programs')
    $sm = $sh.CreateShortcut((Join-Path $progs 'Clawd.lnk'))
    $sm.TargetPath = $exe
    $sm.WorkingDirectory = $Target
    $sm.IconLocation = "$exe,0"
    $sm.Description = 'Clawd - con cua desktop / desktop pet'
    $sm.Save()
} catch {}

# khoi dong cung Windows
if (-not $NoStartup) {
    $startup = [Environment]::GetFolderPath('Startup')
    $lnk = $sh.CreateShortcut((Join-Path $startup 'Clawd.lnk'))
    $lnk.TargetPath = $exe
    $lnk.WorkingDirectory = $Target
    $lnk.Save()
}

Start-Process $exe -WorkingDirectory $Target
Write-Host "Xong! Clawd da cai vao $Target va dang chay."
Write-Host "Tu gio Clawd tu dong cap nhat tu $Base"
