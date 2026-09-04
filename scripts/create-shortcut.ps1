$WshShell = New-Object -ComObject WScript.Shell
$DesktopPath = [System.Environment]::GetFolderPath('Desktop')
$ShortcutPath = Join-Path $DesktopPath "BoloHinglish Mini.lnk"

$Shortcut = $WshShell.CreateShortcut($ShortcutPath)
$Shortcut.TargetPath = "C:\Users\pathak.amitkumar\.local\bin\bolo.cmd"
$Shortcut.Arguments = "mini"
$Shortcut.WorkingDirectory = "D:\Trinno\hinglish-voice-typer"
$Shortcut.Hotkey = "Ctrl+Alt+B"
$Shortcut.WindowStyle = 7
$Shortcut.Description = "BoloHinglish Floating Mini Voice Bar"
$Shortcut.Save()

Write-Host "✅ Created shortcut at: $ShortcutPath"

# Also create in Start Menu Programs for maximum Windows Explorer hotkey reliability
$StartPrograms = [System.Environment]::GetFolderPath('Programs')
$StartShortcutPath = Join-Path $StartPrograms "BoloHinglish Mini.lnk"
$StartShortcut = $WshShell.CreateShortcut($StartShortcutPath)
$StartShortcut.TargetPath = "C:\Users\pathak.amitkumar\.local\bin\bolo.cmd"
$StartShortcut.Arguments = "mini"
$StartShortcut.WorkingDirectory = "D:\Trinno\hinglish-voice-typer"
$StartShortcut.Hotkey = "Ctrl+Alt+B"
$StartShortcut.WindowStyle = 7
$StartShortcut.Description = "BoloHinglish Floating Mini Voice Bar"
$StartShortcut.Save()

Write-Host "✅ Created Start Menu shortcut at: $StartShortcutPath"
