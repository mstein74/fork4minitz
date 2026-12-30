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
- Corporate Design: einen eigenen Ordner mit `theme.css` und `logo.svg` (oder `logo.png`) anlegen und in `.env` als `THEME_DIR` setzen. Eigene Logos und Wappen gehören nicht in dieses Repository. Name über `APP_NAME`.

## Lizenz

MIT, siehe [../LICENSE.md](../LICENSE.md). Copyright (c) 2015-2020 4Minitz-Team (ursprüngliches Konzept und Code).

## Administration

Serientypen (erlaubte Laufwerke und Dateitypen) pflegt ein Konto mit Administrationsrecht:

```bash
docker compose run --rm migrate user.mjs <E-Mail> --admin
```
