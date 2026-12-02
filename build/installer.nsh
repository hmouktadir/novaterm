; NovaTerm — personnalisation de l'installateur Windows (NSIS)
; Chargé automatiquement par electron-builder (build/installer.nsh).
;
; Mode actuel : installation « en un clic » (package.json → build.nsis.oneClick = true).
; Utilisé dans ce mode : la fenêtre de progression aux couleurs de NovaTerm (build/installer-style.nsh)
; et la désinstallation (customUnInstall).
; Les pages d'accueil / de fin et la barre latérale (installerSidebar) servent si l'on repasse
; en mode assistant (oneClick = false).

; ---------- Fenêtre de progression (installation en un clic) ----------
; electron-builder affiche normalement un petit bandeau SpiderBanner, impossible à styliser.
; Grâce au correctif patches/app-builder-lib+*.patch, la macro customOneClickWindow le remplace :
; c'est la vraie page de progression de l'installateur qui s'affiche, stylisée par installer-style.nsh.
!ifdef ONE_CLICK
  !ifndef BUILD_UNINSTALLER
    !define NV_HEADER_BMP "${BUILD_RESOURCES_DIR}\installerHeader.bmp"
    !include "installer-style.nsh"

    !macro customOneClickWindow
      ; Texte affiché au-dessus de la barre (electron-builder masque ensuite les détails)
      SetDetailsPrint textonly
      DetailPrint "$(nvInstStatus)"
      SetDetailsPrint none
    !macroend
  !endif
!endif

; ---------- Textes (1033 = anglais, 1036 = français) ----------
!macro customHeader
  LangString nvInstTitle 1033 "Installing NovaTerm ${VERSION}"
  LangString nvInstTitle 1036 "Installation de NovaTerm ${VERSION}"
  LangString nvInstSub 1033 "Just a few seconds, NovaTerm will open."
  LangString nvInstSub 1036 "Quelques secondes, NovaTerm va s'ouvrir."
  LangString nvInstStatus 1033 "Copying files…"
  LangString nvInstStatus 1036 "Copie des fichiers…"

  LangString nvWelcomeTitle 1033 "Welcome to NovaTerm ${VERSION}"
  LangString nvWelcomeTitle 1036 "Bienvenue dans NovaTerm ${VERSION}"

  LangString nvWelcomeText 1033 "NovaTerm is a modern SSH client for Windows: sessions in an encrypted vault, tabs, a command palette (Ctrl+K) and an SFTP file browser.$\r$\n$\r$\nThis wizard will install NovaTerm on this computer. Your existing sessions and vault are kept.$\r$\n$\r$\nClick Next to continue."
  LangString nvWelcomeText 1036 "NovaTerm est un client SSH moderne pour Windows : sessions dans un coffre chiffré, onglets, palette de commandes (Ctrl+K) et navigateur de fichiers SFTP.$\r$\n$\r$\nCet assistant va installer NovaTerm sur cet ordinateur. Tes sessions et ton coffre existants sont conservés.$\r$\n$\r$\nClique sur Suivant pour continuer."

  LangString nvFinishTitle 1033 "NovaTerm is installed"
  LangString nvFinishTitle 1036 "NovaTerm est installé"

  LangString nvFinishText 1033 "On first launch, create your master password: it protects all your sessions and is stored nowhere.$\r$\n$\r$\nNew versions will install automatically."
  LangString nvFinishText 1036 "Au premier lancement, crée ton mot de passe maître : il protège toutes tes sessions et n'est enregistré nulle part.$\r$\n$\r$\nLes prochaines versions s'installeront automatiquement."

  LangString nvFinishLink 1033 "NovaTerm on GitHub (help, what's new)"
  LangString nvFinishLink 1036 "NovaTerm sur GitHub (aide, nouveautés)"

  LangString nvRemoveData 1033 "Also delete your NovaTerm data?$\r$\n$\r$\nThis permanently erases the vault (sessions, passwords, fingerprints, saved commands) and the settings.$\r$\n$\r$\nChoose No to keep them (for example to reinstall later)."
  LangString nvRemoveData 1036 "Supprimer aussi tes données NovaTerm ?$\r$\n$\r$\nCela efface définitivement le coffre (sessions, mots de passe, empreintes, commandes enregistrées) et les réglages.$\r$\n$\r$\nChoisis Non pour les garder (par exemple pour réinstaller plus tard)."
!macroend

; ---------- Page d'accueil (sautée pendant une mise à jour) ----------
!macro customWelcomePage
  !insertmacro skipPageIfUpdated
  !define MUI_WELCOMEPAGE_TITLE "$(nvWelcomeTitle)"
  !define MUI_WELCOMEPAGE_TITLE_3LINES
  !define MUI_WELCOMEPAGE_TEXT "$(nvWelcomeText)"
  !insertmacro MUI_PAGE_WELCOME
!macroend

; ---------- Page de fin : lancer NovaTerm + lien GitHub ----------
!macro customFinishPage
  Function StartApp
    ${if} ${isUpdated}
      StrCpy $1 "--updated"
    ${else}
      StrCpy $1 ""
    ${endif}
    ${StdUtils.ExecShellAsUser} $0 "$launchLink" "open" "$1"
  FunctionEnd

  !define MUI_FINISHPAGE_TITLE "$(nvFinishTitle)"
  !define MUI_FINISHPAGE_TITLE_3LINES
  !define MUI_FINISHPAGE_TEXT "$(nvFinishText)"
  !define MUI_FINISHPAGE_RUN
  !define MUI_FINISHPAGE_RUN_FUNCTION "StartApp"
  !define MUI_FINISHPAGE_LINK "$(nvFinishLink)"
  !define MUI_FINISHPAGE_LINK_LOCATION "https://github.com/hmouktadir/novaterm"
  !insertmacro MUI_PAGE_FINISH
!macroend

; ---------- Désinstallation : proposer de supprimer les données ----------
; Jamais pendant une mise à jour (l'ancienne version est désinstallée en silence),
; et « Non » par défaut, y compris en mode silencieux (/S).
!macro customUnInstall
  ${ifNot} ${isUpdated}
    MessageBox MB_YESNO|MB_ICONQUESTION|MB_DEFBUTTON2 "$(nvRemoveData)" /SD IDNO IDNO nvKeepData
      ; Les données d'Electron sont toujours dans le profil de l'utilisateur
      ${if} $installMode == "all"
        SetShellVarContext current
      ${endif}
      RMDir /r "$APPDATA\novaterm"
      RMDir /r "$LOCALAPPDATA\novaterm-updater"
      ${if} $installMode == "all"
        SetShellVarContext all
      ${endif}
    nvKeepData:
  ${endIf}
!macroend
