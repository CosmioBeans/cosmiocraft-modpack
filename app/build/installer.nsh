; Additions to the Windows setup and its uninstaller. electron-builder includes this file by its name
; (build/installer.nsh, the default of nsis.include).

; Every install keeps a copy of the setup in %LOCALAPPDATA%\cosmiocraft-updater\installer.exe, for electron-updater,
; which the app doesn't use (it updates itself, src/core/app-update), and electron-builder's uninstaller leaves it
; there. The uninstall removes it. An update keeps it: the new setup runs the old uninstaller with --updated, then
; copies itself there again.
!macro customUnInstall
  ${ifNot} ${isUpdated}
    !ifdef APP_INSTALLER_STORE_FILE
      Delete "$LOCALAPPDATA\${APP_INSTALLER_STORE_FILE}"
    !endif
    RMDir "$LOCALAPPDATA\cosmiocraft-updater"
    ; A copy that was never there is no error for the steps after this one.
    ClearErrors
  ${endIf}
!macroend
