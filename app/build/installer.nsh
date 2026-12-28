; Additions to the Windows setup and its uninstaller. electron-builder includes this file by its name
; (build/installer.nsh, the default of nsis.include).

; Every install keeps a copy of the setup in %LOCALAPPDATA%\cosmiocraft-updater\installer.exe, for electron-updater,
; which the app doesn't use (it updates itself, src/core/app-update), and electron-builder's uninstaller leaves it
; there. The uninstall removes it. An update keeps it: the new setup runs the old uninstaller with --updated, then
; copies itself there again.
;
; The app's server notices leave one more thing behind, which the uninstall removes as well: the registry key in which
; Windows keeps whether the app's notices are allowed.
!macro customUnInstall
  ${ifNot} ${isUpdated}
    !ifdef APP_INSTALLER_STORE_FILE
      Delete "$LOCALAPPDATA\${APP_INSTALLER_STORE_FILE}"
    !endif
    RMDir "$LOCALAPPDATA\cosmiocraft-updater"
    ; Windows keeps the choices made for the app's notices under its id, from the first notice on.
    !ifdef APP_ID
      DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Notifications\Settings\${APP_ID}"
    !endif
    ; A copy that was never there is no error for the steps after this one.
    ClearErrors
  ${endIf}
!macroend
