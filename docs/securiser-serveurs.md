# Sécuriser ses serveurs SSH

NovaTerm protège ce qui est **sur ton PC** (coffre chiffré, verrouillage).
Ce guide protège ce qui est **sur tes serveurs** : même si ton PC est piraté, un attaquant ne doit pas pouvoir y entrer facilement.

> ⚠️ **Avant de modifier la configuration SSH d'un serveur, garde une 2ᵉ session ouverte.**
> Si tu te trompes, tu pourras corriger sans te retrouver bloqué dehors.
> Teste toujours la configuration avec `sudo sshd -t` avant de redémarrer le service.

---

## 1. Passer aux clés SSH (et abandonner les mots de passe)

1. Dans NovaTerm : **⚙ Sécurité → Générer une clé SSH**, avec une passphrase.
2. Connecte-toi une dernière fois au serveur avec le mot de passe, puis colle la commande proposée par NovaTerm :
   ```bash
   mkdir -p ~/.ssh && chmod 700 ~/.ssh && echo 'ssh-ed25519 AAAA… novaterm-…' >> ~/.ssh/authorized_keys && chmod 600 ~/.ssh/authorized_keys
   ```
3. Dans la session NovaTerm : **Authentification → Clé privée**, puis choisis le fichier généré.
4. Vérifie que la connexion par clé fonctionne **avant** de passer à l'étape 2.

## 2. Durcir `sshd_config` (Linux)

Crée le fichier `/etc/ssh/sshd_config.d/10-durcissement.conf` :

```sshconfig
# Plus de mots de passe : clés uniquement
PasswordAuthentication no
KbdInteractiveAuthentication no
PubkeyAuthentication yes
PermitEmptyPasswords no

# Pas de connexion directe en root
PermitRootLogin no

# Seuls ces comptes peuvent se connecter (adapte la liste)
AllowUsers admin deploy

# Limiter les tentatives et les connexions inactives
MaxAuthTries 3
LoginGraceTime 30
ClientAliveInterval 300
ClientAliveCountMax 2

# Réduire la surface d'attaque
X11Forwarding no
AllowAgentForwarding no
PermitTunnel no
```

Puis :
```bash
sudo sshd -t && sudo systemctl reload ssh   # (ou sshd selon la distribution)
```

## 3. Ajouter la double authentification (2FA)

Avec Google Authenticator (TOTP), sur Debian/Ubuntu :

```bash
sudo apt install libpam-google-authenticator
google-authenticator          # à lancer avec TON utilisateur : scanne le QR code
```

Dans `/etc/pam.d/sshd`, ajoute :
```
auth required pam_google_authenticator.so
```

Dans le fichier de durcissement, remplace les lignes correspondantes :
```sshconfig
KbdInteractiveAuthentication yes
AuthenticationMethods publickey,keyboard-interactive
```

➡️ Il faut alors **la clé ET le code à 6 chiffres**. NovaTerm affiche la question « Verification code » dans une fenêtre.

## 4. Limiter qui peut se connecter

**Pare-feu**, pour n'autoriser SSH que depuis ton réseau ou ton VPN :
```bash
sudo ufw allow from 203.0.113.0/24 to any port 22 proto tcp
sudo ufw deny 22/tcp
sudo ufw enable
```

**Bloquer les attaques par force brute** avec fail2ban :
```bash
sudo apt install fail2ban
sudo systemctl enable --now fail2ban
```

**Restreindre une clé** à une adresse IP : dans `~/.ssh/authorized_keys`, préfixe la ligne :
```
from="203.0.113.10",no-agent-forwarding,no-X11-forwarding ssh-ed25519 AAAA…
```

## 5. Serveur rebond (bastion)

En entreprise, n'expose **qu'un seul serveur** SSH sur Internet : le bastion. Tous les autres n'acceptent SSH que depuis le bastion. On surveille et on durcit ce point d'entrée unique.

## 6. Serveur SSH Windows (OpenSSH)

Fichier : `C:\ProgramData\ssh\sshd_config` (à ouvrir en administrateur).

```sshconfig
PasswordAuthentication no
PubkeyAuthentication yes
MaxAuthTries 3
AllowUsers tonutilisateur
```

- Pour un compte **administrateur**, la clé publique va dans `C:\ProgramData\ssh\administrators_authorized_keys`, et non dans `~\.ssh\authorized_keys`.
- Redémarre le service : `Restart-Service sshd` (PowerShell administrateur).
- Si tu ne t'en sers que pour tester : `Stop-Service sshd; Set-Service sshd -StartupType Manual`.

---

## Récapitulatif

| Mesure | Protège contre |
|---|---|
| Clés SSH + passphrase | Vol ou devinette de mot de passe |
| `PasswordAuthentication no` | Attaques par force brute |
| 2FA (TOTP) | Clé volée sur un PC piraté |
| `PermitRootLogin no` + `AllowUsers` | Prise de contrôle totale en un coup |
| Pare-feu / bastion / `from=` | Connexions depuis n'importe où |
| fail2ban | Robots qui testent des mots de passe |
