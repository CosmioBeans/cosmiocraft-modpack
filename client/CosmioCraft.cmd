@echo off
rem Starts the CosmioCraft menu (client\CosmioCraft.ps1) without changing any PowerShell setting.
if not exist "%~dp0client\CosmioCraft.ps1" goto notunzipped
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0client\CosmioCraft.ps1" %* & exit /b
:notunzipped
echo This has to run from the unzipped CosmioCraft folder, next to its client, server and pack folders.
echo Unzip the whole zip first (right-click it, Extract All), then run CosmioCraft.cmd in the new folder.
echo.
pause
exit /b 1
