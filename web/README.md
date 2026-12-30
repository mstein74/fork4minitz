# Protokolle (Arbeitstitel)

Neubau nach dem Vorbild von [4Minitz](https://github.com/4minitz/4minitz): Nuxt 4, TypeScript, PostgreSQL 19, Distroless-Image.
Der alte Meteor-Code im Wurzelverzeichnis bleibt als Referenz unverändert.

## Start unter WSL

```bash
cd web
cp .env.example .env
sed -i "s/^POSTGRES_PASSWORD=.*/POSTGRES_PASSWORD=$(openssl rand -hex 24)/" .env
sed -i "s/^BETTER_AUTH_SECRET=.*/BETTER_AUTH_SECRET=$(openssl rand -hex 32)/" .env
sed -i "s/^E2E_PASSWORD=.*/E2E_PASSWORD=$(openssl rand -hex 16)/" .env
docker compose up -d --build
```

Danach: <http://localhost:3000>

### WSL mit Netzwerkmodus `mirrored`

Läuft Docker direkt in Ubuntu und zeigt `wslinfo --networking-mode` den Wert `mirrored`, in `.env` ergänzen:

```bash
COMPOSE_FILE=compose.yml:compose.wsl.yml
```

Danach gelten dieselben Befehle wie oben. PostgreSQL lauscht dann auf `127.0.0.1:5433` mit eigenem Datenbank-Volume.

Für den Zugriff von anderen Rechnern braucht es HTTPS (Reverse Proxy oder Ingress). Cookies und Sicherheitsheader sind darauf ausgelegt.

Hinter einem Proxy mit eigener Zertifizierungsstelle schlägt `npm ci` sonst fehl. Dann zuerst so bauen und danach ohne `--build` starten:

```bash
docker build --secret id=ca,src=/pfad/zur/ca.crt -t protokolle-web:dev .
```

## Konten anlegen

Eine Registrierung gibt es nicht. Konten legt man so an; das Passwort wird einmal angezeigt und lässt sich in der App ändern:

```bash
docker compose run --rm migrate user.mjs vorname.name@example.org "Vorname Name"
```

Derselbe Befehl setzt für ein vorhandenes Konto ein neues Passwort.

## Tests (nur Docker nötig)

```bash
docker compose run --rm --build unit
docker compose run --rm e2e
```

## Entwicklung

- Schema in `server/db/schema.ts` ändern, dann `npm run db:generate` (Node 26) und die SQL-Datei in `drizzle/` prüfen.
- Migrationen spielt der Dienst `migrate` vor dem Start der App ein.
- Corporate Design: siehe unten.

## Lizenz

MIT, siehe [../LICENSE.md](../LICENSE.md). Copyright (c) 2015-2020 4Minitz-Team (ursprüngliches Konzept und Code).

## Administration

Serientypen (erlaubte Laufwerke und Dateitypen) pflegt ein Konto mit Administrationsrecht:

```bash
docker compose run --rm migrate user.mjs <E-Mail> --admin
```

## Design anpassen

| Was | Wo | Wirksam nach |
|---|---|---|
| Überschrift in der Kopfzeile | `APP_NAME` in `.env` | `docker compose up -d` |
| Titel im Browserfenster | `BROWSER_TITLE` in `.env` (leer: wie `APP_NAME`) | `docker compose up -d` |
| Farben, Schrift | `theme.css` im Theme-Ordner | Seite neu laden |
| Logo | `logo.svg` oder `logo.png` im Theme-Ordner | Seite neu laden |
| Favicon | `favicon.svg`, `.png` oder `.ico` im Theme-Ordner (sonst Standard) | Seite neu laden, ggf. mit Strg+F5 |

Den Theme-Ordner außerhalb des Repositorys anlegen und in `.env` setzen, z. B. `THEME_DIR=/home/<benutzer>/protokolle-theme`. Eigene Logos und Wappen gehören nicht ins Repository.

```bash
mkdir -p ~/protokolle-theme && cp theme/theme.css ~/protokolle-theme/
echo "THEME_DIR=$HOME/protokolle-theme" >> .env
docker compose up -d
```

In `theme.css` die Kommentarzeichen `/*` und `*/` um den `:root`-Block entfernen, dann gelten die Werte.

## Anmeldung gegen Active Directory (LDAPS)

Ohne `LDAP_URL` gibt es nur lokale Konten. Mit AD gelten in `.env` (nie im Repository):

| Variable | Inhalt |
|---|---|
| `LDAP_URL` | `ldaps://<Domänencontroller>:636`, nur LDAPS wird akzeptiert |
| `LDAP_BIND_DN`, `LDAP_BIND_PASSWORD` | Dienstkonto mit Leserechten |
| `LDAP_BASE_DN` | Suchbasis für Benutzer und Gruppen |
| `LDAP_CA` | PEM-Datei der eigenen CA auf dem Rechner (Zertifikatsprüfung bleibt an) |
| `LDAP_LOGIN_GROUP` | optional: nur diese Gruppe darf sich anmelden |
| `ADMIN_GROUP` | Gruppe mit Zugang zur Administration |

Optional: `LDAP_GROUP_BASE_DN`, `LDAP_USER_FILTER` (`{login}`), `LDAP_GROUP_FILTER` (`{dn}`). Die Vorgaben passen zu Active Directory: aktive Konten, Anmeldung mit `sAMAccountName` oder `userPrincipalName`, Gruppen auch verschachtelt.

Die CA als PEM exportieren, z. B. mit `certutil -ca.cert ca.cer` auf einem Domänenrechner und `openssl x509 -inform der -in ca.cer -out ca.crt`. Der Name in `LDAP_URL` muss zum Zertifikat passen.

- Ein AD-Konto wird beim ersten Anmelden angelegt. Ein lokales Konto mit derselben E-Mail-Adresse wird dabei übernommen.
- Gruppen werden bei jeder Anmeldung neu gelesen; die Sitzung endet nach 12 Stunden.
- Die Rolle einer Gruppe stellt die Moderation auf der Serienseite ein. Es gilt die höchste Rolle aus Person und Gruppen.

### Zum Ausprobieren ohne AD

In `.env` `E2E_PASSWORD` setzen und `COMPOSE_FILE=compose.yml:compose.wsl.yml:compose.ldap.yml`, dann `docker compose up -d --build`. Konten: `erika` (Gruppen Leitung, Protokoll-Admins) und `max` (Abteilungsleitungen), Passwort ist `E2E_PASSWORD`. Das Test-Verzeichnis (GLAuth) ersetzt keinen Test gegen ein echtes AD.
