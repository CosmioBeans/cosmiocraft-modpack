; Inno Setup script for CosmioCraft-Setup.exe (Inno Setup 7). Plan: docs/windows-app/plan.md sections 2, 5 and 8.
;
; A per-user install: no administrator prompt. The app goes to %LOCALAPPDATA%\Programs\CosmioCraft, the folder the
; PowerShell menu used, with the same Start menu shortcut name, so installing it replaces the menu in place.
;
; Build (CI does this; see .github/workflows/check.yml and app-release.yml):
;   dotnet build app/src/CosmioCraft -c Release -p:Version=<x.y.z> -o artifacts/app
;   ISCC /DAppVersion=<x.y.z> /DAppBin=<repo>\artifacts\app /O<repo>\artifacts\installer app\installer\CosmioCraft.iss
;
; Not signed yet. Signing (SignTool= and SignedUninstaller=yes) comes in phase 2, with the app icon (SetupIconFile=).
; This file is plain ASCII: the Spanish wizard texts come from Inno's own Spanish.isl.

#ifndef AppVersion
  #error Pass the app version: ISCC /DAppVersion=x.y.z
#endif
#ifndef AppBin
  #error Pass the folder with the built app: ISCC /DAppBin=<folder with CosmioCraft.exe>
#endif

[Setup]
; Never change AppId: it is how Windows and Inno know a new version replaces the old one.
AppId={{33CF77A6-D819-4EBE-8C32-CEDB456BB620}
AppName=CosmioCraft
AppVersion={#AppVersion}
AppPublisher=CosmioCraft contributors
AppPublisherURL=https://github.com/CosmioBeans/cosmiocraft-modpack
AppSupportURL=https://github.com/CosmioBeans/cosmiocraft-modpack/issues
AppUpdatesURL=https://github.com/CosmioBeans/cosmiocraft-modpack/releases
VersionInfoVersion={#AppVersion}
VersionInfoProductName=CosmioCraft
VersionInfoDescription=CosmioCraft Setup

; Per user, never elevated: {autopf} is %LOCALAPPDATA%\Programs and {autoprograms} the user's Start menu.
PrivilegesRequired=lowest
DefaultDirName={autopf}\CosmioCraft
DisableDirPage=yes
DisableProgramGroupPage=yes
UninstallDisplayName=CosmioCraft
UninstallDisplayIcon={app}\CosmioCraft.exe

; .NET Framework 4.8 is part of Windows 10 1903 (build 18362) and later, so nothing else needs installing.
MinVersion=10.0.18362

; The app holds this mutex while it runs (Program.cs), so Setup and the uninstaller ask the player to close it.
AppMutex=Local\CosmioCraftApp
CloseApplications=yes
RestartApplications=no

; Spanish Windows gets the Spanish wizard and English Windows the English one, with no question; any other
; language is asked which of the two it wants.
ShowLanguageDialog=auto
WizardStyle=modern dynamic
OutputBaseFilename=CosmioCraft-Setup
Compression=lzma2
SolidCompression=yes

[Languages]
Name: "en"; MessagesFile: "compiler:Default.isl"
Name: "es"; MessagesFile: "compiler:Languages\Spanish.isl"

[CustomMessages]
en.ShortcutComment=Install, update and set up the CosmioCraft modpack
es.ShortcutComment=Instala, actualiza y configura el modpack CosmioCraft

[InstallDelete]
; What the PowerShell menu kept in the same folder (plan section 5.2). Windows servers are not affected: each
; server folder runs its own copy of the server scripts.
Type: filesandordirs; Name: "{app}\client"
Type: filesandordirs; Name: "{app}\server"
Type: filesandordirs; Name: "{app}\pack"
Type: files; Name: "{app}\CosmioCraft.cmd"
Type: files; Name: "{app}\README.txt"
Type: files; Name: "{app}\KEYBINDS.txt"
; The menu updated itself through CosmioCraft.new and CosmioCraft.old* folders next to its own.
Type: filesandordirs; Name: "{app}.new"
Type: filesandordirs; Name: "{app}.old"
Type: filesandordirs; Name: "{app}.old-*"

[Dirs]
; The uninstaller only removes folders that Setup created. For players who had the menu, the folder was already
; there, so without this an empty folder would stay behind (CI's install and uninstall check caught it).
Name: "{app}"; Flags: uninsalwaysuninstall

[Files]
Source: "{#AppBin}\CosmioCraft.exe"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#AppBin}\CosmioCraft.exe.config"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\..\LICENSE"; DestDir: "{app}"; DestName: "LICENSE.txt"; Flags: ignoreversion

[Icons]
; The same name as the menu's shortcut, so it is replaced rather than doubled.
Name: "{autoprograms}\CosmioCraft"; Filename: "{app}\CosmioCraft.exe"; Comment: "{cm:ShortcutComment}"

[Run]
Filename: "{app}\CosmioCraft.exe"; Description: "{cm:LaunchProgram,CosmioCraft}"; Flags: nowait postinstall skipifsilent

[UninstallDelete]
; The app's own data: settings, download cache, logs and the Java it downloaded. The pack and the player's game
; folder are not touched; the app's Uninstall page removes those when the player asks.
Type: filesandordirs; Name: "{localappdata}\CosmioCraft"
