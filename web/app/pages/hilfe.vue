<script setup lang="ts">
const legend: [IconName, string][] = [
  ['info', 'Information hinzufügen'], ['task', 'Aufgabe hinzufügen'], ['subtopic', 'Unterpunkt hinzufügen'],
  ['plus', 'Thema oder Serie anlegen'], ['note', 'Erläuterung hinzufügen'], ['link', 'Dokument verlinken'], ['tag', 'Tag hinzufügen'],
  ['pencil', 'Bearbeiten'], ['check', 'Speichern'], ['close', 'Abbrechen oder schließen'], ['trash', 'Löschen'],
  ['arrowUp', 'Nach oben'], ['arrowDown', 'Nach unten'], ['clipboard', 'Pfad kopieren'],
  ['chevronsRight', 'Seitenleiste ausblenden'], ['chevronsLeft', 'Seitenleiste einblenden'],
  ['printer', 'Druckansicht'], ['lock', 'Protokoll abschließen'], ['unlock', 'Wieder öffnen'],
]
</script>

<template>
  <main class="help">
    <h1>Hilfe</h1>
    <p>Eine <strong>Sitzungsserie</strong> ist eine wiederkehrende Besprechung. Zu jeder Sitzung gibt es ein <strong>Protokoll</strong> mit <strong>Themen</strong>. Unter jedem Thema stehen Informationen und Aufgaben.</p>

    <h2>Ablauf einer Sitzung</h2>
    <ol>
      <li>Serie öffnen, Datum wählen, „Protokoll anlegen“. Je Serie gibt es höchstens einen Entwurf.</li>
      <li>Sitzungsform, Raum, Videokonferenzlink sowie Whiteboards und Tools eintragen und speichern. Ein neues Protokoll übernimmt diese Angaben aus dem letzten.</li>
      <li>„Teilnehmende“ aufklappen, Anwesende abhaken und die Protokollführung ankreuzen.</li>
      <li>Themen, Informationen und Aufgaben erfassen.</li>
      <li>„Protokoll abschließen“. Danach ist es nicht mehr änderbar.</li>
    </ol>

    <h2>Tagesordnung und Reihenfolge</h2>
    <p>Oben im Protokoll steht die Tagesordnung. Ein Klick springt zum Thema.</p>
    <p>Die Moderation kann Themen, Informationen und Aufgaben am Griff ⠿ mit Maus oder Finger ziehen, Einträge auch in ein anderes Thema. Ohne Maus gehen die Pfeile ↑ ↓, und beim Bearbeiten lässt sich das Thema wechseln. Die Reihenfolge gilt auch für die folgenden Protokolle.</p>

    <h2>Anmeldung und AD-Gruppen</h2>
    <p>Ist das Active Directory angebunden, meldest du dich mit deinem Windows-Anmeldenamen an. Die Moderation kann auf der Seite der Serie AD-Gruppen eine Rolle geben; gilt für dich mehr als eine, zählt die höchste. Gruppenmitglieder erscheinen nach ihrer ersten Anmeldung.</p>

    <h2>Unterpunkte</h2>
    <p>Mit „+ Unterpunkt“ gliederst du ein Thema, etwa „1. Bericht aus Abteilung A“ mit 1.1 und 1.2. Es gibt eine Ebene. Über die Auswahl neben dem Titel wird aus einem Thema ein Unterpunkt und umgekehrt.</p>

    <h2>Dokumente verlinken</h2>
    <p>Jedes Thema und jeder Unterpunkt kann Links haben: Webadressen (http, https), UNC-Pfade und Pfade auf freigegebenen Laufwerken. UNC- und Laufwerkspfade öffnet der Browser nicht direkt, „Pfad kopieren“ legt sie in die Zwischenablage. Links bleiben am Thema und erscheinen auch in späteren Protokollen.</p>
    <p>Den Pfad kopierst du im Explorer mit „Als Pfad kopieren“ und fügst ihn ein. Ein Auswahlfenster von Windows kann die Seite dafür nicht nutzen, weil Browser den vollständigen Pfad nicht herausgeben.</p>
    <p>Welche Laufwerke und Dateitypen erlaubt sind, legt der Serientyp fest (Menü „Administration“). Die Moderation wählt den Typ auf der Seite der Serie. C: und Z: sind immer gesperrt. Die Prüfung der Dateitypen gilt für UNC- und Laufwerkspfade, nicht für Webadressen.</p>

    <h2>Tags</h2>
    <p>Themen, Unterpunkte, Informationen und Aufgaben lassen sich mit „+ Tag“ verschlagworten. Ein Klick auf ein Tag über den Themen filtert das Protokoll. Tags bleiben am Eintrag, auch in späteren Protokollen.</p>

    <h2>Symbole</h2>
    <p>Jedes Symbol erklärt sich, wenn du mit der Maus darauf zeigst.</p>
    <ul class="legend">
      <li v-for="[name, text] in legend" :key="name"><Icon :name="name" /> {{ text }}</li>
    </ul>

    <h2>Gemeinsam bearbeiten</h2>
    <p>Moderation und Protokollführung können gleichzeitig am selben Entwurf arbeiten. Gespeichertes erscheint bei allen sofort, und unter der Überschrift steht, wer das Protokoll noch offen hat.</p>
    <p>Eine begonnene Eingabe wird dabei nicht überschrieben. Hat jemand anderes dasselbe Feld inzwischen gespeichert, siehst du dessen Stand unter deiner Eingabe. Du kannst abbrechen, deinen Text anpassen oder mit erneutem „Speichern“ überschreiben.</p>
    <p>Sichtbar wird eine Eingabe erst mit „Speichern“, nicht schon beim Tippen.</p>

    <h2>Was wird wohin übernommen?</h2>
    <table>
      <thead><tr><th>Inhalt</th><th>Gilt für</th><th>Im nächsten Protokoll</th></tr></thead>
      <tbody>
        <tr><td>Erläuterung zur Serie</td><td>die ganze Serie</td><td>immer sichtbar</td></tr>
        <tr><td>Erläuterung zum Thema</td><td>das Thema</td><td>sichtbar, solange das Thema erscheint</td></tr>
        <tr><td>Gesamtnotiz</td><td>nur dieses Protokoll</td><td>nein</td></tr>
        <tr><td>Information</td><td>nur dieses Protokoll</td><td>nein</td></tr>
        <tr><td>Offene Aufgabe</td><td>bis sie erledigt ist</td><td>ja</td></tr>
        <tr><td>Erledigte Aufgabe</td><td>das Protokoll, in dem sie abgehakt wurde</td><td>nein</td></tr>
        <tr><td>Thema</td><td>bis „Thema erledigt“</td><td>ja, auch erledigte mit offenen Aufgaben</td></tr>
      </tbody>
    </table>
    <p>Eine Aufgabe, die zwischen zwei Sitzungen erledigt wurde, steht noch einmal durchgestrichen im nächsten Protokoll.</p>

    <h2>Abgeschlossene Protokolle</h2>
    <p>Sie zeigen den Stand zum Zeitpunkt des Abschlusses, auch wenn sich Aufgaben oder Erläuterungen später ändern. Nur das neueste Protokoll einer Serie kann die Moderation wieder öffnen.</p>

    <h2>Löschen</h2>
    <p>Löschen lässt sich nur, was im aktuellen Entwurf neu ist (Kennzeichen „neu“). Ältere Themen werden als erledigt markiert, ältere Aufgaben abgehakt. So bleibt die Historie vollständig.</p>

    <h2>Rollen</h2>
    <table>
      <thead><tr><th>Rolle</th><th>Darf</th></tr></thead>
      <tbody>
        <tr><td>Moderation</td><td>Protokolle anlegen, bearbeiten, abschließen und Mitglieder verwalten</td></tr>
        <tr><td>Eingeladen</td><td>alle Protokolle lesen, eigene Aufgaben auf der Startseite abhaken</td></tr>
        <tr><td>Informiert</td><td>nur abgeschlossene Protokolle lesen</td></tr>
      </tbody>
    </table>
    <p>Wer eine Serie anlegt, moderiert sie. Mitglieder werden auf der Seite der Serie mit ihrer E-Mail-Adresse hinzugefügt. Sie brauchen dafür schon ein Konto. Die Rolle kann die Moderation jederzeit ändern, auf der Seite der Serie oder im Entwurf unter „Teilnehmende“. Sie gilt für die ganze Serie. Wer für einen Termin die Protokollführung hat, darf den Inhalt dieses Protokolls bearbeiten, auch als „Eingeladen“. Abschließen, Löschen, die Protokollführung vergeben, Rollen und die Erläuterung zur Serie bleiben bei der Moderation.</p>
    <p>Unter „Teilnehmende“ stehen im Entwurf alle Mitglieder außer „Informiert“, auch nachträglich hinzugefügte. Abgeschlossene Protokolle bleiben unverändert.</p>
    <p>Personen ohne Konto trägst du unter „Gäste“ ein, einen Namen je Zeile. Gäste gelten nur für dieses Protokoll und bekommen keine Aufgaben zugewiesen.</p>

    <h2>Meine Aufgaben</h2>
    <p>Die Startseite zeigt deine nächsten offenen und die zuletzt erledigten Aufgaben. Unter „Meine Aufgaben“ im Menü gibt es alle mit Suche, Statusfilter (offen, überfällig, erledigt, alle) und Seiten.</p>
    <p>Ein Klick auf den Text springt zur Aufgabe im Protokoll. Die Checkbox erledigt sie, ein weiterer Klick in „Zuletzt erledigt“ öffnet sie wieder. „Nicht zugewiesen“ heißt, dass noch niemand zuständig ist.</p>

  </main>
</template>
