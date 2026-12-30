#!/bin/sh
# Nur zum Testen: erzeugt eine eigene CA, ein Serverzertifikat und die GLAuth-Konfiguration.
# Kein Schlüssel und kein Passwort liegt im Repository.
set -eu
: "${LDAP_PASSWORD:?E2E_PASSWORD in .env setzen}"
cd /ldap
# Ein laufender Server hat das Zertifikat schon geladen: nur erzeugen, wenn keins mehr gültig ist
if ! openssl x509 -checkend 86400 -noout -in server.crt >/dev/null 2>&1; then
  openssl req -x509 -newkey rsa:2048 -nodes -days 30 -subj "/CN=Test-CA" -keyout ca.key -out ca.crt 2>/dev/null
  openssl req -newkey rsa:2048 -nodes -subj "/CN=localhost" -keyout server.key -out server.csr 2>/dev/null
  printf 'subjectAltName=DNS:localhost,IP:127.0.0.1\n' > san.cnf
  openssl x509 -req -in server.csr -CA ca.crt -CAkey ca.key -CAcreateserial -days 30 -extfile san.cnf -out server.crt 2>/dev/null
  rm ca.key server.csr san.cnf ca.srl 2>/dev/null || true
fi
hash=$(printf %s "$LDAP_PASSWORD" | sha256sum | cut -d' ' -f1)

cat > glauth.cfg <<CONF
[ldap]
  enabled = false
[ldaps]
  enabled = true
  listen = "127.0.0.1:1636"
  cert = "/ldap/server.crt"
  key = "/ldap/server.key"
[backend]
  datastore = "config"
  baseDN = "dc=example,dc=test"
[behaviors]
  LimitFailedBinds = false
CONF

group() { printf '[[groups]]\n  name = "%s"\n  gidnumber = %s\n' "$1" "$2" >> glauth.cfg; }
# Name, Anzeigename (Vor- und Nachname), Nummer, Hauptgruppe, weitere Gruppen
user() {
  cat >> glauth.cfg <<CONF
[[users]]
  name = "$1"
  givenname = "$2"
  sn = "$3"
  mail = "$1@example.test"
  uidnumber = $4
  primarygroup = $5
  othergroups = [$6]
  passsha256 = "$hash"
  [[users.capabilities]]
    action = "search"
    object = "*"
CONF
}

group Dienste 5500
group Leitung 5501
group Protokoll-Admins 5502
group Abteilungsleitungen 5503
user dienst Dienst Konto 5000 5500 ""
user erika Erika Beispiel 5001 5501 5502
user max Max Muster 5002 5503 ""
chmod 644 ca.crt server.crt server.key glauth.cfg
