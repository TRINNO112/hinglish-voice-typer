$WshShell = New-Object -ComObject WScript.Shell
$DesktopPath = [System.Environment]::GetFolderPath('Desktop')
$ShortcutPath = Join-Path $DesktopPath "BoloHinglish Mini.lnk"

$edgePath = "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
if (-not (Test-Path $edgePath)) {
    $edgePath = "C:\Program Files\Microsoft\Edge\Application\msedge.exe"
}

$Shortcut = $WshShell.CreateShortcut($ShortcutPath)
$Shortcut.TargetPath = "powershell.exe"
$Shortcut.Arguments = "-WindowStyle Hidden -ExecutionPolicy Bypass -File `"D:\Trinno\hinglish-voice-typer\scripts\launch-mini.ps1`""
$Shortcut.WorkingDirectory = "D:\Trinno\hinglish-voice-typer"
$Shortcut.Hotkey = "Ctrl+Alt+B"
$Shortcut.WindowStyle = 7
if (Test-Path $edgePath) {
    $Shortcut.IconLocation = "$edgePath,0"
}
$Shortcut.Description = "BoloHinglish Windows 11 Voice Typing Floating Pill (Ctrl+Alt+B)"
$Shortcut.Save()

Write-Host "✅ Created Desktop shortcut at: $ShortcutPath"

# Also create in Start Menu Programs for global Windows Explorer hotkey reliability
$StartPrograms = [System.Environment]::GetFolderPath('Programs')
$StartShortcutPath = Join-Path $StartPrograms "BoloHinglish Mini.lnk"
$StartShortcut = $WshShell.CreateShortcut($StartShortcutPath)
$StartShortcut.TargetPath = "powershell.exe"
$StartShortcut.Arguments = "-WindowStyle Hidden -ExecutionPolicy Bypass -File `"D:\Trinno\hinglish-voice-typer\scripts\launch-mini.ps1`""
$StartShortcut.WorkingDirectory = "D:\Trinno\hinglish-voice-typer"
$StartShortcut.Hotkey = "Ctrl+Alt+B"
$StartShortcut.WindowStyle = 7
if (Test-Path $edgePath) {
    $StartShortcut.IconLocation = "$edgePath,0"
}
$StartShortcut.Description = "BoloHinglish Windows 11 Voice Typing Floating Pill (Ctrl+Alt+B)"
$StartShortcut.Save()

Write-Host "✅ Created Start Menu shortcut at: $StartShortcutPath"
