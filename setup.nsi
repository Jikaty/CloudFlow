Unicode true
Name "CloudFlow"
OutFile "..\outputs\CloudFlow-1.1.0-Setup.exe"
VIProductVersion "1.1.0.0"
VIAddVersionKey "ProductName" "CloudFlow"
VIAddVersionKey "FileDescription" "CloudFlow Setup"
VIAddVersionKey "FileVersion" "1.1.0"
VIAddVersionKey "ProductVersion" "1.1.0"
VIAddVersionKey "LegalCopyright" "Copyright 2026 Jikaty"
RequestExecutionLevel user
InstallDir "$LOCALAPPDATA\Programs\CloudFlow"
Icon "app.ico"
UninstallIcon "app.ico"
SetCompressor zlib
LoadLanguageFile "${NSISDIR}\Contrib\Language files\Russian.nlf"
Page directory
Page instfiles
UninstPage uninstConfirm
UninstPage instfiles
Section
SetOutPath "$INSTDIR"
File /r "bundle0120\*"
WriteUninstaller "$INSTDIR\Uninstall.exe"
CreateShortcut "$SMPROGRAMS\CloudFlow.lnk" "$INSTDIR\CloudFlow.exe"
CreateShortcut "$DESKTOP\CloudFlow.lnk" "$INSTDIR\CloudFlow.exe"
WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\CloudFlow" "DisplayName" "CloudFlow"
WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\CloudFlow" "DisplayVersion" "1.1.0"
WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\CloudFlow" "DisplayIcon" "$INSTDIR\CloudFlow.exe"
WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\CloudFlow" "UninstallString" '"$INSTDIR\Uninstall.exe"'
SectionEnd
Section "Uninstall"
Delete "$SMPROGRAMS\CloudFlow.lnk"
Delete "$DESKTOP\CloudFlow.lnk"
!include "remove.nsh"
Delete "$INSTDIR\Uninstall.exe"
RMDir "$INSTDIR\resources"
RMDir "$INSTDIR\locales"
RMDir "$INSTDIR"
DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\CloudFlow"


SectionEnd







