# scripts/launch-mini.ps1
# Launches BoloHinglish as an isolated native-like floating application dialog (Windows 11 Win+H Voice Typing style)
# Stays docked at top of screen and pinned on top of all windows (HWND_TOPMOST)

param(
    [int]$port = 5178
)

$url = "http://localhost:$port/?compact=true"
$userDataDir = "$env:LOCALAPPDATA\BoloHinglish\mini-profile"

if (-not (Test-Path $userDataDir)) {
    New-Item -ItemType Directory -Path $userDataDir -Force | Out-Null
}

$edgePath = "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
if (-not (Test-Path $edgePath)) {
    $edgePath = "C:\Program Files\Microsoft\Edge\Application\msedge.exe"
}

# Win32 definitions for finding window and pinning TOPMOST
Add-Type @"
using System;
using System.Runtime.InteropServices;
using System.Text;

public class Win32Window {
    [DllImport("user32.dll")]
    public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);

    [DllImport("user32.dll", SetLastError = true)]
    public static extern bool SetWindowPos(IntPtr hWnd, IntPtr hWndInsertAfter, int X, int Y, int cx, int cy, uint uFlags);

    [DllImport("user32.dll")]
    public static extern int GetSystemMetrics(int nIndex);

    public delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);

    [DllImport("user32.dll")]
    public static extern bool EnumWindows(EnumWindowsProc enumProc, IntPtr lParam);

    [DllImport("user32.dll", CharSet = CharSet.Auto, SetLastError = true)]
    public static extern int GetWindowText(IntPtr hWnd, StringBuilder lpString, int nMaxCount);

    public static IntPtr FindBoloWindow() {
        IntPtr found = IntPtr.Zero;
        EnumWindows((hWnd, lParam) => {
            StringBuilder sb = new StringBuilder(256);
            GetWindowText(hWnd, sb, 256);
            string title = sb.ToString();
            if (title.Contains("BoloHinglish") || title.Contains("Bolo")) {
                found = hWnd;
                return false;
            }
            return true;
        }, IntPtr.Zero);
        return found;
    }
}
"@

$screenWidth = [Win32Window]::GetSystemMetrics(0) # SM_CXSCREEN
if ($screenWidth -le 0) { $screenWidth = 1920 }

$dialogWidth = 260
$dialogHeight = 160
$posX = [int](($screenWidth - $dialogWidth) / 2)
$posY = 28

$appArgs = @(
    "--user-data-dir=`"$userDataDir`"",
    "--no-first-run",
    "--no-default-browser-check",
    "--app=`"$url`"",
    "--window-size=$dialogWidth,$dialogHeight",
    "--window-position=$posX,$posY"
)

if (Test-Path $edgePath) {
    Start-Process -FilePath $edgePath -ArgumentList $appArgs
} else {
    Start-Process "chrome" -ArgumentList $appArgs -ErrorAction SilentlyContinue
}

# Allow Chromium a brief moment to initialize the isolated window
Start-Sleep -Milliseconds 900

$hWnd = [IntPtr]::Zero
for ($i = 0; $i -lt 8; $i++) {
    $hWnd = [Win32Window]::FindBoloWindow()
    if ($hWnd -ne [IntPtr]::Zero) { break }
    Start-Sleep -Milliseconds 400
}

if ($hWnd -ne [IntPtr]::Zero) {
    # 9 = SW_RESTORE (Forces window out of maximized state)
    [Win32Window]::ShowWindow($hWnd, 9)

    # HWND_TOPMOST = -1 (Pins the floating voice bar permanently above all applications)
    # SWP_SHOWWINDOW = 0x0040
    $HWND_TOPMOST = [IntPtr](-1)
    [Win32Window]::SetWindowPos($hWnd, $HWND_TOPMOST, $posX, $posY, $dialogWidth, $dialogHeight, 0x0040)
    Write-Host "[SUCCESS] BoloHinglish Voice Typing Bar (Win+H style) is floating on top!" -ForegroundColor Green
} else {
    Write-Host "[INFO] BoloHinglish mini window launched." -ForegroundColor Cyan
}
