; NovaTerm — page de progression de l'installation, aux couleurs de NovaTerm
; Inclus par build/installer.nsh (installation en un clic) et par scripts/installer-preview.nsi (aperçu).
; À définir avant : NV_HEADER_BMP (bandeau 150×57) et les LangString nvInstTitle / nvInstSub.
;
; Ce qui change : bandeau du haut sombre avec le logo, titre et sous-titre NovaTerm,
; page intérieure sombre, barre de progression violette.
; Ce qui reste Windows : le cadre de la fenêtre et la zone du bouton « Annuler ».

!define MUI_BGCOLOR 0B0F17                 ; fond du bandeau du haut
!define MUI_TEXTCOLOR FFFFFF               ; texte du bandeau
!define MUI_HEADERIMAGE
!define MUI_HEADERIMAGE_RIGHT
!define MUI_HEADERIMAGE_BITMAP "${NV_HEADER_BMP}"
!define MUI_HEADERIMAGE_BITMAP_NOSTRETCH

!define MUI_PAGE_HEADER_TEXT "$(nvInstTitle)"
!define MUI_PAGE_HEADER_SUBTEXT "$(nvInstSub)"
!define MUI_INSTFILESPAGE_FINISHHEADER_TEXT "$(nvInstTitle)"
!define MUI_INSTFILESPAGE_FINISHHEADER_SUBTEXT "$(nvInstSub)"
!define MUI_PAGE_CUSTOMFUNCTION_SHOW nvInstFilesShow

Function nvInstFilesShow
  ; Page intérieure : fond sombre
  FindWindow $0 "#32770" "" $HWNDPARENT
  SetCtlColors $0 0xCFD7E4 0x0B0F17

  ; La page occupe toute la largeur entre le bandeau et le bas (plus de marges blanches)
  System::Call "*(i,i,i,i)p.r3"
  System::Call "user32::GetWindowRect(p r0, p r3)"
  System::Call "user32::MapWindowPoints(p 0, p $HWNDPARENT, p r3, i 2)"
  System::Call "*$3(i.r4,i.r5,i.r6,i.r7)"              ; gauche, haut, droite, bas (dans la fenêtre)
  System::Call "user32::GetClientRect(p $HWNDPARENT, p r3)"
  System::Call "*$3(i,i,i.r8,i)"                          ; largeur de la fenêtre
  IntOp $5 $5 - 17                                         ; recouvre aussi le trait sous le bandeau
  IntOp $7 $7 + 6
  IntOp $9 $7 - $5                                         ; nouvelle hauteur
  System::Call "user32::SetWindowPos(p r0, p 0, i 0, i r5, i r8, i r9, i 0x14)"   ; SWP_NOZORDER|SWP_NOACTIVATE

  ; Texte d'état et barre centrés verticalement, barre fine
  IntOp $6 $8 - 72                                         ; largeur utile (marges de 36)
  IntOp $4 $9 / 2
  IntOp $7 $4 - 30
  GetDlgItem $1 $0 1006
  SetCtlColors $1 0x8B97AB 0x0B0F17
  System::Call "user32::SetWindowPos(p r1, p 0, i 36, i r7, i r6, i 20, i 0x14)"
  IntOp $7 $4 - 4
  GetDlgItem $1 $0 1004
  ; Barre de progression : sans le thème Windows (sinon elle reste verte), violette sur fond sombre
  System::Call 'uxtheme::SetWindowTheme(p r1, w " ", w " ")'
  SendMessage $1 0x0409 0 0x00FF5C7C   ; PBM_SETBARCOLOR — #7c5cff (couleur au format BGR)
  SendMessage $1 0x2001 0 0x0036241C   ; PBM_SETBKCOLOR  — #1c2436
  System::Call "user32::SetWindowLong(p r1, i -20, i 0)"   ; sans bordure en relief (GWL_EXSTYLE)
  System::Call "user32::SetWindowPos(p r1, p 0, i 36, i r7, i r6, i 6, i 0x34)"   ; + SWP_FRAMECHANGED
  System::Free $3
FunctionEnd
