$ScriptDir = $PSScriptRoot
$RepoRoot = Split-Path -Parent $ScriptDir
$LaunchScript = Join-Path $ScriptDir "launch-mini.ps1"

$WshShell = New-Object -ComObject WScript.Shell
$DesktopPath = [System.Environment]::GetFolderPath('Desktop')
$ShortcutPath = Join-Path $DesktopPath "BoloHinglish Mini.lnk"

$edgePath = "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
if (-not (Test-Path $edgePath)) {
    $edgePath = "C:\Program Files\Microsoft\Edge\Application\msedge.exe"
}

$Shortcut = $WshShell.CreateShortcut($ShortcutPath)
$Shortcut.TargetPath = "powershell.exe"
$Shortcut.Arguments = "-WindowStyle Hidden -ExecutionPolicy Bypass -File `"$LaunchScript`""
$Shortcut.WorkingDirectory = $RepoRoot
$Shortcut.Hotkey = "Ctrl+Alt+B"
$Shortcut.WindowStyle = 7
if (Test-Path $edgePath) {
    $Shortcut.IconLocation = "$edgePath,0"
}
$Shortcut.Description = "BoloHinglish Floating Voice Bar (Ctrl+Alt+B)"
$Shortcut.Save()

Write-Host "Created Desktop shortcut at: $ShortcutPath"

$StartPrograms = [System.Environment]::GetFolderPath('Programs')
$StartShortcutPath = Join-Path $StartPrograms "BoloHinglish Mini.lnk"
$StartShortcut = $WshShell.CreateShortcut($StartShortcutPath)
$StartShortcut.TargetPath = "powershell.exe"
$StartShortcut.Arguments = "-WindowStyle Hidden -ExecutionPolicy Bypass -File `"$LaunchScript`""
$StartShortcut.WorkingDirectory = $RepoRoot
$StartShortcut.Hotkey = "Ctrl+Alt+B"
$StartShortcut.WindowStyle = 7
if (Test-Path $edgePath) {
    $StartShortcut.IconLocation = "$edgePath,0"
}
$StartShortcut.Description = "BoloHinglish Floating Voice Bar (Ctrl+Alt+B)"
$StartShortcut.Save()

Write-Host "Created Start Menu shortcut at: $StartShortcutPath"
