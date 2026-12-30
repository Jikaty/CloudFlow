Unicode true
Name "CloudFlow"
OutFile "..\outputs\CloudFlow-0.9.4-Setup.exe"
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
File /r "bundle094\*"
WriteUninstaller "$INSTDIR\Uninstall.exe"
CreateShortcut "$SMPROGRAMS\CloudFlow.lnk" "$INSTDIR\CloudFlow.exe"
CreateShortcut "$DESKTOP\CloudFlow.lnk" "$INSTDIR\CloudFlow.exe"
WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\CloudFlow" "DisplayName" "CloudFlow"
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







