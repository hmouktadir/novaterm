<div align="center">

<img src="build/icon.png" width="110" alt="NovaTerm logo" />

# NovaTerm

**The modern SSH client for Windows, in the spirit of PuTTY.**
Encrypted sessions, tabs, command palette, SFTP file browser.

🇬🇧 English · [🇫🇷 Français](README.md)

[![Latest release](https://img.shields.io/github/v/release/hmouktadir/novaterm?label=version&color=7c5cff)](https://github.com/hmouktadir/novaterm/releases/latest)
[![Downloads](https://img.shields.io/github/downloads/hmouktadir/novaterm/total?color=22d3ee&label=downloads)](https://github.com/hmouktadir/novaterm/releases)
![Windows](https://img.shields.io/badge/Windows-10%20%7C%2011-0078D4?logo=windows&logoColor=white)
![Electron](https://img.shields.io/badge/Electron-45-47848F?logo=electron&logoColor=white)
[![Tests](https://github.com/hmouktadir/novaterm/actions/workflows/tests.yml/badge.svg)](https://github.com/hmouktadir/novaterm/actions/workflows/tests.yml)
[![MIT License](https://img.shields.io/badge/license-MIT-94a3b8)](LICENSE)

### [⬇️ Download the Windows installer](https://github.com/hmouktadir/novaterm/releases/latest)

<img src="docs/screenshots/en/02-principal.png" alt="NovaTerm main window: grouped sessions on the left, tabs and terminal" width="900" />

</div>

---

## Contents
- [Why NovaTerm?](#why-novaterm)
- [Features](#features)
- [Installation](#installation)
- [Getting started](#getting-started)
- [Keyboard shortcuts](#keyboard-shortcuts)
- [Security](#security)
- [Development](#development)
- [License](#license)

## Why NovaTerm?

| | PuTTY | NovaTerm |
|---|:---:|:---:|
| Tabs | ❌ | ✅ |
| Passwords encrypted with a master password | ❌ | ✅ |
| Auto-lock | ❌ | ✅ |
| Built-in file browser (SFTP) | ❌ (separate WinSCP) | ✅ |
| Command palette & saved commands | ❌ | ✅ |
| Automatic updates | ❌ | ✅ |
| Two-factor authentication (2FA) | ✅ | ✅ |
| Select = copy, right-click = paste | ✅ | ✅ |
| Modern themes (light / dark) | ❌ | ✅ |
| English and French interface | ❌ | ✅ |

## Features

### 🗂️ Sessions and tabs
Organize your servers by **groups** and **colors**, find them with search, connect with a **double-click**.
Several connections open in **tabs**, and a green dot shows which sessions are connected.
For a one-off server, just type `user@host:port` in the top bar.

<p align="center"><img src="docs/screenshots/en/06-session.png" alt="Session creation form" width="760" /></p>

For each session, you choose whether to **remember the password** in the encrypted vault, or type it at every connection.
Login methods: **password**, **private key** (with passphrase) or the Windows **SSH agent**.

### ⌨️ Command palette — `Ctrl+K`
One shortcut for everything: **switch servers**, run a **saved command**, change theme, lock…
Search is fuzzy (“db” finds “Database”).

<p align="center">
  <img src="docs/screenshots/en/03-palette.png" alt="Command palette: open tabs and servers" width="440" />
  <img src="docs/screenshots/en/03b-palette-commandes.png" alt="Command palette filtered on saved commands" width="440" />
</p>

- **Saved commands**: `Enter` inserts the command into the terminal, `Ctrl+Enter` runs it.
- **Fields to fill in**: `systemctl restart {{service}}` asks for the value when you use it.
- **Filters**: `@` servers · `!` commands · `>` actions (or the `Tab` key).
- 12 useful commands included (disk, memory, services, logs, Docker…), all editable.

### 📁 SFTP file browser — `Ctrl+Shift+E`
A panel opens next to the terminal, **on the same connection**: no new password.

<p align="center"><img src="docs/screenshots/en/04-sftp.png" alt="SFTP panel next to the terminal with file list and transfers" width="900" /></p>

- **Drag and drop** from Windows Explorer to upload files **or whole folders** (subfolders included).
- Double-click to **download** a file; right-click → “Download folder…” for a whole folder. Progress bars included.
- ✏️ **Live editing**: right-click → “Edit” opens the file in your editor; **every save is sent back automatically** to the server.
  Files that would run instead of opening (`.js`, `.bat`, `.ps1`…) are opened in Notepad, for safety.
- New folder, **rename** (`F2`), **delete** (`Del`, with confirmation), copy path.
- “Open in terminal”: runs a `cd` to the displayed folder.

### 🔐 Encrypted vault and lock
On first launch, you choose a **master password**. It protects your sessions, passwords, server fingerprints and commands,
and it is **stored nowhere**.

<p align="center">
  <img src="docs/screenshots/en/01-coffre.png" alt="Creating the master password" width="440" />
  <img src="docs/screenshots/en/10-verrouille.png" alt="Lock screen" width="440" />
</p>

NovaTerm **locks** with the 🔒 button or `Ctrl+Shift+L`, after a period of inactivity, and when Windows locks (`Win+L`) or goes to sleep.
Once locked, secrets are wiped from memory and the keyboard no longer reaches the servers.

<p align="center"><img src="docs/screenshots/en/07-securite.png" alt="Settings" width="760" /></p>

### 🛡️ Connection protection
- **Server fingerprint** checked at every connection. On the first connection NovaTerm shows it to you; if it changes, NovaTerm **blocks** the connection and warns you (possible “man-in-the-middle” attack).
- **Two-factor authentication**: codes requested by the server (OTP…) are actually asked to you.
- **Safe paste**: confirmation before pasting multiple lines, invisible control characters removed.
- **SSH key generation**: ed25519 keys protected by a passphrase, with the command to install them on the server.

<p align="center"><img src="docs/screenshots/en/05-empreinte.png" alt="Confirming the fingerprint of a new server" width="760" /></p>

### 🎨 Themes and language
Four themes: **Midnight**, **Aurora**, **Ember** and **Paper** (light).
Interface in **English** or **French**: automatic (Windows language) or chosen in **⚙ Settings** — even from the lock screen.

<p align="center">
  <img src="docs/screenshots/en/09-theme-aurora.png" alt="Aurora theme" width="440" />
  <img src="docs/screenshots/en/08-theme-clair.png" alt="Paper light theme" width="440" />
</p>

## Installation

1. Download **`NovaTerm-Setup-x.y.z.exe`** from the [releases page](https://github.com/hmouktadir/novaterm/releases/latest).
2. Run it: NovaTerm installs **in one click**, in a few seconds, then opens (no administrator rights needed).
   The installer is not digitally signed: if Windows SmartScreen appears, click **More info → Run anyway**.
3. On first launch, create your **master password**.

> ⚠️ **Forgotten master password = lost sessions.** Nobody can recover it, not even NovaTerm.
> The “Forgot password?” link only lets you erase everything and start over.

To check the file has not been modified, compare its fingerprint with the one shown in the release:
```powershell
Get-FileHash .\NovaTerm-Setup-0.3.0.exe -Algorithm SHA256
```

### 🔄 Automatic updates
Since version **0.2.0**, NovaTerm updates itself:
1. At startup, then every 4 hours, it checks GitHub for a new version.
2. If there is one, it downloads it **in the background** (progress shown bottom right).
3. A **“Update ready — Restart”** button appears: one click and NovaTerm closes, installs and reopens.
   Otherwise, the update is simply installed the next time NovaTerm closes.

Your sessions and vault are kept. Every downloaded file is verified (SHA-512 fingerprint) before installation.
You can also check manually: **⚙ Settings → Check for updates**, or `Ctrl+K` → “Check for updates”.

> Version **0.1.0** does not include this system yet: install 0.2.0 once by hand, the next ones will arrive on their own.

## Getting started

1. Click **+** to create a session (or type `user@host` in the top bar).
2. Double-click the session to connect. On the first connection, check then accept the server **fingerprint**.
3. Open the **palette** with `Ctrl+K` to jump between servers or run a saved command.
4. Open the server **files** with `Ctrl+Shift+E`.

Just like PuTTY: **selecting text copies it**, **right-click pastes**. After a disconnection, press `Enter` to reconnect.

## Keyboard shortcuts

| Shortcut | Action |
|---|---|
| `Ctrl+K` / `Ctrl+Shift+P` | Command palette |
| `Ctrl+Shift+E` | SFTP file browser |
| `Ctrl+Shift+N` | New session |
| `Ctrl+Shift+L` | Lock NovaTerm |
| `Ctrl+Tab` / `Ctrl+Shift+Tab` | Next / previous tab |
| `Ctrl+Shift+W` · middle-click | Close tab |
| `Ctrl+Shift+C` / `Ctrl+Shift+V` | Copy / paste |
| `Ctrl+=` · `Ctrl+-` · `Ctrl+0` | Larger · smaller · default text |
| `Enter` (closed session) | Reconnect |

## Security

| Protection | Details |
|---|---|
| Vault | Key derived from the master password with **scrypt** (N = 2¹⁷), content encrypted and authenticated with **AES-256-GCM**, then protected by Windows (**DPAPI**) |
| Vault content | Sessions, passwords, passphrases, server fingerprints, saved commands |
| Brute force | Increasing delay after each wrong master password |
| Fingerprints | Stored **inside** the vault: malware cannot change them to make you accept a fake server |
| Electron | Context isolation, sandbox, navigation and new windows blocked, web permissions denied, strict Content Security Policy |
| Internal messages | Only the NovaTerm interface can drive the SSH engine; all received data is validated |
| Updates | Downloaded from GitHub Releases over HTTPS, SHA-512 checked before installation |
| Log | `%APPDATA%\novaterm\novaterm.log`: technical events only, **never** a password |

To protect your **servers** too (keys only, 2FA, no `root` login, firewall, fail2ban…), see the guide
**[Securing your SSH servers](docs/securiser-serveurs.md)** (in French).

**Local data:** `%APPDATA%\novaterm\novaterm.vault` (encrypted vault) and `settings.json` (settings, not sensitive).

## Development

Requirements: [Node.js](https://nodejs.org/) 20 or newer.

```bash
git clone https://github.com/hmouktadir/novaterm.git
cd novaterm
npm install
npm start               # run the app
npm test                # all tests (≈ 20 s)
npm run dist            # build the Windows installer in dist/
npm run screenshots     # regenerate the README screenshots (NOVATERM_LANG=en for English)
```

### Publishing a new version
1. Bump `"version"` in `package.json` (e.g. `0.2.0` → `0.2.1`), then commit and `git push`.
2. Run:
   ```bash
   npm run release
   ```
   The script checks everything is committed and the version is new, runs the tests, builds the installer
   and publishes it on GitHub Releases with `latest.yml`. Installed copies of NovaTerm pick it up automatically.

Requirement: [GitHub CLI](https://cli.github.com/) logged in (`gh auth login`). The token is never printed or stored in the project.

### Tests
| Command | Content |
|---|---|
| `npm run test:unit` | Vault encryption and data validation (< 1 s) |
| `npm run test:e2e` | The **real app**, driven automatically, against a local **fake SSH/SFTP server** |

Tests also run on **GitHub Actions** for every push (Windows), see the badge above.
End-to-end tests cover the vault (creation, import, lock, wrong password, change, reset), SSH connections
(new / remembered / changed fingerprint, password, key + passphrase, 2FA), SFTP (browsing, upload and download of files
and folders, live editing, deletion), safe paste, saved commands, the palette and both languages.
They use a temporary profile: your vault and your `.ssh` folder are never touched.

### Project structure
```
src/
├── main.js              Engine: SSH (ssh2), SFTP, encrypted vault, updates, internal messages
├── preload.js           Secure bridge between the engine and the interface
├── lib/
│   ├── vault-crypto.js  Vault encryption (scrypt, AES-256-GCM)
│   └── validate.js      Validation of received data
├── renderer/            Interface (xterm.js)
│   ├── renderer.js      Sessions, tabs, vault, settings
│   ├── i18n.js          English translation of the interface
│   ├── palette.js       Ctrl+K palette and saved commands
│   ├── sftp.js          File browser
│   └── update.js        Automatic updates (display)
└── assets/              Logo and icon
test/
├── unit/                Unit tests (Node)
└── e2e/                 End-to-end tests + fake SSH/SFTP server
docs/                    Server security guide, screenshots
```

## License

[MIT](LICENSE) © 2026 Houssam MOUKTADIR
