# Erstes Vercel-Cloud-Testdeployment – Abnahmebericht

Stand: 2. Dezember 2026. **Erfolgreich veröffentlicht: https://health-os-v2.vercel.app.** Ausschließlich Cloud-Testbetrieb mit synthetischen Konten und Daten; keine produktive Freigabe.

## Manuelle Geräteabnahme und Abschluss des Cloud-Testaufbaus

Am 2. Dezember 2026 hat der Nutzer den erfolgreichen manuellen Praxistest auf **Windows-PC, iPhone und iPad** bestätigt. Anmeldung, Darstellung, Routineverwaltung und geräteübergreifende Datensynchronisierung funktionieren laut dieser Rückmeldung. Dies ist eine vom Nutzer durchgeführte Geräteabnahme, kein zusätzlicher automatisierter Testlauf durch Codex. Browsernamen/-versionen und die genaue Aktualisierungsart wurden nicht angegeben; daraus wird keine neue Echtzeit- oder Offline-Synchronisierung abgeleitet.

Die **Infrastrukturphase für den Cloud-Testbetrieb ist abgeschlossen**. Kleinere optische Verbesserungen an teilweise überladenen Übersichten und einzelnen Boxen werden für später in [UI_BACKLOG.md](UI_BACKLOG.md) gesammelt. Sie sind keine gemeldeten Funktionsblocker. In diesem Dokumentationsauftrag wurden keine App-, Design-, Infrastruktur- oder Kontoeinstellungen verändert und keine neuen Deployments durchgeführt. Die bisherige Anleitung zur Testkontoeinrichtung unten bleibt als Referenz erhalten, muss für den bereits bestandenen Test nicht erneut ausgeführt werden.

## Weiterhin offen vor einer produktiven Freigabe

| Thema                                           | Tatsächlicher Stand / notwendiger Nachweis                                                                                                                                                                                                                                                                                                                                                                                      |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Produktive Sicherheits- und Datenschutzfreigabe | Nicht erteilt. Vor echten Gesundheitsdaten gesonderte Abnahme von Zugriffsschutz, RLS-/Nutzertrennung, Geheimnisverwaltung, Abhängigkeiten sowie Datenschutz-, Lösch- und Betriebsverfahren durchführen. Bisherige Cloud-Testprüfungen ersetzen diese Freigabe nicht. Produktiver App-Modus bleibt gesperrt.                                                                                                                    |
| E-Mail-Zustellung und Kontowiederherstellung    | Vollständiger Cloud-E-Mail-Ende-zu-Ende-Test weiterhin offen. Geeignete freigegebene Testmailbox und Versandkonfiguration prüfen; Anforderung, tatsächlichen Empfang, Redirect, Passwortwechsel und anschließende Anmeldung nachweisen. Technischer Recovery-Link-Ablauf ist bereits geprüft; `.test`-Adressen können keine E-Mail-Abnahme liefern. Rein zeitlich abgelaufene Cloud-Links bleiben ungeprüft.                    |
| Datensicherung                                  | Tatsächliche Backup-Konfiguration, Umfang, Aufbewahrung, Zugriffsschutz und getrennte sichere Ablage sind für den Produktivbetrieb noch nicht verifiziert oder abgenommen. Datenbank, gegebenenfalls Storage-Dateien und zur Wiederinbetriebnahme benötigte Konfiguration getrennt berücksichtigen; keine Anbieterleistung oder Tarifabdeckung voraussetzen. Verantwortlichkeit und maximal akzeptablen Datenverlust festlegen. |
| Wiederherstellung nach Datenverlust             | Kein dokumentierter vollständiger Restore-Test als Produktivnachweis. Wiederherstellung mit synthetischen Daten in einer isolierten Zielumgebung planen und nachweisen; Datenintegrität, Auth-Zuordnung, Berechtigungen/RLS sowie Funktionsfähigkeit prüfen. Wiederanlaufzeit und Ablauf dokumentieren. Lokaler Migrationsreset und Passwort-Recovery sind kein Nachweis einer Datenwiederherstellung.                          |

Diese Punkte blockieren die Freigabe echter Gesundheitsdaten, nicht den bereits abgenommenen synthetischen Cloud-Testbetrieb. Es wurden in diesem Auftrag keine Sicherungen oder Wiederherstellungen ausgeführt, keine Dienste aktiviert und keine kostenpflichtigen Leistungen gebucht. Die bekannte lokale Docker-Portfreigabe bleibt unverändert dokumentiert und wird durch die Cloud-Geräteabnahme nicht aufgehoben.

## Tatsächlich veröffentlichter Stand

| Merkmal                        | Bestätigter Wert                                            |
| ------------------------------ | ----------------------------------------------------------- |
| Projekt / Hobby-Bereich        | `health-os-v2` / `tab-f44a`                                 |
| Repository / Production Branch | `TABhealth/Health-Dashboard` / `health-os-v2`               |
| Aktiver Deployment-Commit      | `7a5e96246b840f043c685845e22d796f63800565`                  |
| Aktive Deployment-ID           | `dpl_FEFiTj2qeTQX3r6NHQ2jsAtiBniJ`                          |
| Deploymentzustand              | `READY`, `PROMOTED`, Production-Ziel auf diese ID bestätigt |
| Feste Adresse                  | `https://health-os-v2.vercel.app`                           |
| Unveränderliche Build-Adresse  | `https://health-os-v2-77na4d9o3-tab-f44a.vercel.app`        |
| Root / Framework / Node        | `v2-app` / Vite / `26.x` in den Deployment-Einstellungen    |
| Installation / Build / Output  | `npm ci` / `npm run build` / `dist`                         |
| App-Modus / Datenbankziel      | `cloud-test` / ausschließlich `xdldkdhzybggvtvkvedt`        |
| Automatische Git-Deployments   | Weiterhin deaktiviert, projektweit und in `vercel.json`     |

Die Build-Logs bestätigen Klonen des richtigen Branches/Commits, erfolgreichen npm-ci-Lauf, Vite-Build und Veröffentlichung. Hauptversion 26.x ist in den gespeicherten Deployment-Einstellungen bestätigt; eine genaue Node-Patchversion wurde im Buildlog nicht ausgegeben. Der erste Build von `6ac3a2f85ad4553663e86596a3a9ca0afb871245` war ebenfalls erfolgreich, zeigte aber einen anschließend behobenen CSP-Fehler. Beide Builds stammen ausschließlich aus dem erlaubten Branch. main blieb bei `4ceee9c17a5886cf27e3c5a5f4ed8f15607dff98`; kein Merge, kein neues Repository und keine Pages-Änderung. Der frühere Push-Blocker wurde durch den manuellen GitHub-Desktop-Push behoben; die gezielte CSP-Korrektur wurde ebenfalls über die vorhandene angemeldete Desktop-Anwendung übertragen. Keine Credentials ausgelesen.

## Tatsächlicher Fehler und Korrektur

Das vor React ausgeführte Theme-Startskript in `v2-app/index.html` war inline. Die unverändert strenge Richtlinie `script-src 'self'` blockierte es bei jedem vollständigen Seitenaufruf. Authentifizierung und Datenspeicherung funktionierten, aber die Browserkonsole meldete eine echte CSP-Verletzung.

Commit `7a5e962` verschiebt exakt diese Initialisierung nach `v2-app/public/theme-init.js` und bindet sie als eigene gleichnamige Datei derselben Domain ein. Keine Freigabe von Inline-Skripten, keine Sicherheitsabschwächung und keine Designänderung. Der neue Check `npm run test:hosting` prüft tatsächliche gebaute Skriptquellen gegen die konfigurierte CSP: am alten Build reproduzierbar fehlgeschlagen, am korrigierten Build bestanden. Die korrigierte Online-Version erzeugte im normalen geprüften Ablauf keine Browser-/CSP-Fehler mehr.

Weitere anfängliche Testabbrüche lagen an zu engen Select-Label-Locators, einer nach dem neuen Bootstrap-Skript falschen Bundle-Auswahl und falsch kodierten deutschen Prüferwartungen im temporären Testskript. Diese Diagnostikfehler wurden korrigiert; sie waren keine weiteren nachgewiesenen Anwendungsfehler. Screenshots wurden nach vollständigem Laden neu erstellt.

## Online-Sicherheits- und Funktionstests

Alle folgenden Prüfungen verwendeten die tatsächlich veröffentlichte React-Anwendung bzw. die tatsächliche Cloud-API, keine gemockten Serverantworten. Administrative Berechtigungen wurden ausschließlich für die vorhandenen synthetischen Auth-Konten und die Erzeugung von Test-Anmeldelinks verwendet. Normale Daten-/RLS-Prüfungen liefen mit öffentlichem Client-Key und Benutzersitzungen.

| Prüfung                                   | Tatsächliches Ergebnis                                                                                                                                                                       |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| HTTPS und veröffentlichte App             | HTTP 200 über HTTPS auf der festen Adresse                                                                                                                                                   |
| Sicherheitsheader                         | HSTS `max-age=31536000`, nosniff, DENY, no-referrer, deaktivierte Kamera/Mikrofon/Geolocation, no-store und CSP tatsächlich ausgeliefert                                                     |
| CSP / Frontend-Geheimnisse                | Nur erlaubter V2-Host in connect-src; keine Secret-Keys oder Service-Role-JWTs im geprüften App-Bundle                                                                                       |
| V1-Schutz                                 | Ausschließlich `xdldkdhzybggvtvkvedt.supabase.co` als Supabase-Browserziel beobachtet; keine V1-Verbindung                                                                                   |
| Direkte SPA-Aufrufe                       | `/login`, `/passwort`, `/einstellungen`, `/routinen`, `/mein-tag`, `/wochenplan` liefern HTML und HTTP 200                                                                                   |
| Geschützte Route ohne Sitzung             | Direkter Aufruf von `/routinen` leitet innerhalb der App nach `/login`                                                                                                                       |
| Anmeldung / Wiederherstellung / Abmeldung | Mit synthetischem A-Konto bestanden, Sitzung nach Reload erhalten, Logout führt nach `/login`                                                                                                |
| Einstellungen                             | Energieeinheit über UI geändert, Erfolgsmeldung, nach Reload und über normale API identisch bestätigt                                                                                        |
| Routine / Status                          | Synthetische Routine über UI angelegt, im Tagesplan erledigt, Status nach Reload bestätigt                                                                                                   |
| Kontowechsel                              | Im selben Browser A abgemeldet, B angemeldet; A-Routine nicht im B-Katalog sichtbar                                                                                                          |
| Nutzertrennung / anonyme API              | Fremdes Profil nicht lesbar; fremde Einstellungsänderung verändert null Zeilen; A-Wert unverändert; anonyme Profilabfrage abgewiesen                                                         |
| Browserkonsole / Netzwerk                 | Nach Korrektur null unerwartete Konsolen-/Laufzeitfehler und null fehlgeschlagene Requests im normalen geprüften Ablauf; bewusst abgebrochene Navigationen nicht als Netzwerkfehler gewertet |
| Responsive Ansichten                      | Dashboard, Einstellungen, Mein Tag, Wochenplan, Routinen bei 390, 768 und 1440 CSS-Pixeln, jeweils Light/Dark; kein horizontales Überlaufen                                                  |
| Tastatur / mobile Bedienung               | Login-Feld per Tab erreichbar mit sichtbarer Fokuslinie; mobile Touchfläche mindestens 44 px; Eintragen-Vorschau, Escape, Mehr-Menü → Einstellungen und Theme nach Reload bestanden          |

Browsertests liefen in echtem headless Chrome unter Windows. Smartphone-/Tablet-Breiten dieser automatisierten Tests sind Viewporttests. Ergänzend hat der Nutzer inzwischen den oben dokumentierten Test auf echten Geräten abgeschlossen; ein bestimmter Safari-Test wird mangels Browserangabe nicht separat behauptet. Wichtige Screenshots wurden zusätzlich bildlich angesehen; keine Behauptung, jedes einzelne Bild manuell geprüft zu haben. Die Schnelleingabe bleibt die bisherige Vorschau und erfasst keine neuen Gesundheitsmodule.

## Cloud-Passwortwiederherstellung: getestet und offen

Mit dem bestehenden synthetischen A-Konto tatsächlich bestanden: GoTrue-Recovery-Link administrativ erzeugt, tatsächlichen Link im Browser geöffnet, exakten Redirect zu `/passwort` bestätigt, Recovery-Sitzung in React erkannt, neues Zufallspasswort über React gesetzt, mit diesem angemeldet, altes Passwort abgewiesen, wiederverwendeten und tatsächlich ungültigen Link kontrolliert abgewiesen. Das ist ein realer Cloud-Link-/Passwortablauf, **kein Nachweis von E-Mail-Zustellung**. Link, Passwörter und Tokens wurden nicht protokolliert oder in Dateien gespeichert.

Die Wiederherstellung wurde zusätzlich über **Passwort vergessen?** der veröffentlichten Login-Seite angefordert. Tatsächliche Antwort: HTTP 400, `email_address_invalid`; UI: „Die Anfrage konnte nicht gesendet werden.“ Die vorhandene `@example.test`-Adresse ist kein nutzbarer Mailposteingang. Deshalb bleiben realer E-Mail-Empfang und Öffnen eines aus einem Postfach empfangenen Links offen. Eine rein zeitlich abgelaufene Cloud-URL wurde nicht durch längeres Warten reproduziert; ungültige und verbrauchte echte Links sind geprüft. Keine Laufzeit-/SMTP-Sicherheitsparameter dafür abgeschwächt. Für einen vollständigen Mailtest wäre eine freigegebene geeignete Testmailbox und gegebenenfalls geprüfter SMTP-Versand erforderlich; kein kostenpflichtiger Dienst aktiviert.

## Supabase-Auth-Konfiguration

Ausschließlich V2-Projekt `xdldkdhzybggvtvkvedt`: Site URL `https://health-os-v2.vercel.app`. Redirects exakt:

- `https://health-os-v2.vercel.app/passwort`
- `http://127.0.0.1:5173/passwort`
- `http://localhost:5173/passwort`

Keine Wildcards. Öffentliche und anonyme Registrierung bleiben deaktiviert; E-Mail-/Passwort-Anmeldung bleibt aktiviert. Die Einstellungen wurden im vorausgehenden freigegebenen Schritt zurückgelesen und durch die tatsächlichen Redirect-/Loginabläufe bestätigt. Keine neuen Schemaänderungen, Migrationen oder Resets.

## Dein synthetisches Testkonto sicher einrichten

Das bestehende A-Konto ist vorbereitet; die automatisierten Tests verwendeten bewusst nicht aufbewahrte Zufallspasswörter. Setze jetzt dein eigenes ausschließlich synthetisches Testpasswort:

1. Im Supabase-Dashboard **ausschließlich V2** auswählen und unter **Authentication → Users** das Konto `synthetic-cloud-a-…@example.test` identifizieren. Kein neues Konto erforderlich.
2. Das Dashboard bietet **Reset password → Send password recovery** an. Dieser E-Mail-Weg funktioniert für das vorhandene `.test`-Postfach nicht; er ist kein Formular zum direkten Setzen eines Passworts. Keine Passwortänderung über SQL mit sichtbarem Passwort in Query-Historie verwenden.
3. In deinem eigenen sichtbaren PowerShell-Terminal ausführen:

```powershell
cd 'C:\Users\Anwender\Desktop\Health OS\Health-Dashboard\v2-app'
node hosting/set-synthetic-password.mjs
```

4. Die Hilfe zeigt nur die synthetische Konto-E-Mail. Ein eigenes Testpasswort mit mindestens 16 Zeichen zweimal **unsichtbar** eingeben und jeweils Enter drücken. Das Passwort sicher im eigenen Passwortmanager merken; nichts im Chat senden. Kein Passwortparameter und keine Passwortdatei. Die Hilfe nutzt die reguläre CLI-Anmeldung und administrative Rechte ausschließlich im Arbeitsspeicher für genau dieses bestehende synthetische A-Konto. Die interaktive Eingabe wurde nicht für dich ausgeführt; Format, Syntax und Quellcode wurden geprüft.
5. Auf PC, iPhone und iPad `https://health-os-v2.vercel.app` öffnen und mit der angezeigten synthetischen E-Mail und deinem selbst gewählten Testpasswort anmelden.
6. Einstellungen öffnen, eine Einheit ändern, speichern und neu laden. Zeitzone/Wochenbeginn sind nach Routinenanlage bewusst gesperrt. Eine eindeutig synthetische Routine erstellen und im Tagesplan erledigen; auf einem zweiten Gerät nach Neuladen prüfen. Keine Echtzeit-/Offline-Synchronisierung voraussetzen. Light/Dark und Navigation prüfen, anschließend abmelden.

Spätere Cloud-Testläufe können die synthetischen Zufallspasswörter erneut administrativ ersetzen. Nach einer solchen QA ist die manuelle Passwortwahl erneut nötig. Keine echten Gesundheitswerte eingeben. Ein vollständiger E-Mail-Reset ist für diese Testadresse nicht verfügbar; das administrative lokale Hilfswerkzeug bleibt der sichere Einrichtungsweg.

## QA-Artefakte, lokale Checks und Grenzen

30 aktuelle Seiten-/Größen-/Theme-Screenshots plus eine mobile Schnelleingabe-Vorschau liegen ausschließlich lokal unter `v2-app/qa-screenshots/cloud-first/`, etwa `dashboard-390-light.png`, `settings-1440-light.png`, `day-1440-dark.png` und `mobile-quick-entry-390.png`. Frühere diagnostische Bilder sind keine aktuellen Abnahmebilder. Screenshots und temporäre Testprotokolle sind ignoriert und wurden nicht committed.

Erneut bestanden: 46 Frontend-/Unit-Tests, Typecheck, Lint, App-Formatprüfung, lokaler Produktions-Build und zusätzlicher Hosting-/CSP-Regressionscheck. Datenbank-/pgTAP-Suiten wurden ohne Schemaänderung nicht erneut ausgeführt; Online-Nutzertrennung wurde tatsächlich geprüft. Browserdiagnostik und Recovery-Prüfungen stammen aus realen Online-Läufen, nicht aus den früheren lokalen Tests.

Bekannt bleiben: Bundle-Größenwarnung, 36 npm-Befunde im optionalen CLI-/Builder-Lockfilebaum (siehe `CLI_SECURITY_REVIEW.md`), breite Node-Engine-Angabe `>=20.19.0` mit Vercel-Warnung vor späterer Major-Auswahl sowie fehlender vollständiger E-Mail-Ende-zu-Ende-Test. Der manuelle Geräte-Praxistest ist inzwischen durch den Nutzer bestanden; Browserdetails wurden nicht angegeben. Keine erzwungenen Abhängigkeitsupdates oder Tarifwechsel. Echte Gesundheitsdaten bleiben nicht freigegeben; die bekannte lokale Docker-Portproblematik wurde nicht untersucht.

Die Infrastrukturphase ist für den synthetischen Cloud-Testbetrieb abgeschlossen. Spätere UI-Arbeiten stehen in [UI_BACKLOG.md](UI_BACKLOG.md); produktive Sicherheit, E-Mail-Zustellung, Datensicherung und Wiederherstellung bleiben gesonderte offene Aufgaben. Weitere Umsetzung benötigt eine neue Freigabe.
