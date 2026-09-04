# scripts/launch-mini.ps1
# Launches BoloHinglish as a true floating dialog box docked at top of screen (Win+H style)

$port = 5178
$url = "http://localhost:$port?compact=true"

# Launch Edge or Chrome in app mode
$edgePath = "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
if (-not (Test-Path $edgePath)) {
    $edgePath = "C:\Program Files\Microsoft\Edge\Application\msedge.exe"
}

if (Test-Path $edgePath) {
    Start-Process -FilePath $edgePath -ArgumentList "--app=`"$url`"", "--window-size=720,160", "--window-position=400,30"
} else {
    Start-Process "chrome" -ArgumentList "--app=`"$url`"", "--window-size=720,160", "--window-position=400,30" -ErrorAction SilentlyContinue
}

# Give the window a moment to render
Start-Sleep -Milliseconds 800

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
                return false; // Stop enumeration
            }
            return true;
        }, IntPtr.Zero);
        return found;
    }
}
"@

$hWnd = [IntPtr]::Zero
for ($i = 0; $i -lt 6; $i++) {
    $hWnd = [Win32Window]::FindBoloWindow()
    if ($hWnd -ne [IntPtr]::Zero) { break }
    Start-Sleep -Milliseconds 500
}

if ($hWnd -ne [IntPtr]::Zero) {
    # 9 = SW_RESTORE (Forces window out of maximized state)
    [Win32Window]::ShowWindow($hWnd, 9)

    $screenWidth = [Win32Window]::GetSystemMetrics(0) # SM_CXSCREEN
    $dialogWidth = 720
    $dialogHeight = 160
    $posX = [int](($screenWidth - $dialogWidth) / 2)
    $posY = 35

    # HWND_TOPMOST = -1 (Keeps the mini dictation bar floating on top of all apps like Win+H!)
    # SWP_SHOWWINDOW = 0x0040
    $HWND_TOPMOST = [IntPtr](-1)
    [Win32Window]::SetWindowPos($hWnd, $HWND_TOPMOST, $posX, $posY, $dialogWidth, $dialogHeight, 0x0040)
    Write-Host "[SUCCESS] BoloHinglish Mini Dialog Box floating on top (Win+H style)!" -ForegroundColor Green
} else {
    Write-Host "[INFO] BoloHinglish window launched." -ForegroundColor Cyan
}

