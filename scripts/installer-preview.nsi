; Aperçu de la page de progression de l'installateur, SANS rien installer.
; Fabrication : makensis scripts/installer-preview.nsi  → dist/installer-preview.exe
; La progression est simulée (pauses) : aucun fichier n'est copié, aucun registre modifié.
Unicode true
!addincludedir "..\build"
!define NV_HEADER_BMP "..\build\installerHeader.bmp"
!include "MUI2.nsh"

Name "NovaTerm"
Caption "Installation de NovaTerm"
OutFile "..\dist\installer-preview.exe"
RequestExecutionLevel user
ShowInstDetails nevershow
BrandingText "NovaTerm 0.3.2"
Icon "..\build\icon.ico"

!include "installer-style.nsh"
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_LANGUAGE "French"
!insertmacro MUI_LANGUAGE "English"

LangString nvInstTitle 1036 "Installation de NovaTerm 0.3.2"
LangString nvInstTitle 1033 "Installing NovaTerm 0.3.2"
LangString nvInstSub 1036 "Quelques secondes, NovaTerm va s'ouvrir."
LangString nvInstSub 1033 "Just a few seconds, NovaTerm will open."

Section
  SetDetailsPrint textonly
  StrCpy $0 0
  loop:
    IntOp $0 $0 + 1
    DetailPrint "Extraction : NovaTerm.exe"
    Sleep 120
    IntCmp $0 60 done loop loop
  done:
SectionEnd
