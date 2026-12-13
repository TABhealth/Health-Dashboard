# Erstes Vercel-Cloud-Testdeployment – Abnahmebericht

**13.12.2026 – [verbindlicher Produktionswechsel](CLOUD_DEPLOYMENT.md) für V2 umgesetzt.** Entwicklung und synthetische Tests ausschließlich lokal. Das bestehende V2-Projekt ist für Produktion reserviert. Frühere Cloud-Testanleitungen sind historisch. Keine Freigabe für echte Daten.

## Körpermodul: Cloud-Testbereitstellung erfolgreich abgeschlossen

Am 5. Dezember 2026 erfolgreich veröffentlicht unter **https://health-os-v2.vercel.app**:

| Merkmal                       | Tatsächlich bestätigter Wert                                                        |
| ----------------------------- | ----------------------------------------------------------------------------------- |
| Anwendungscommit              | `7a41ea79b562ef961ddbb492826a585fb0323fc2`                                          |
| Deployment-ID                 | `dpl_8epPGiAox3nDEMGMzHzp74J791jb`                                                  |
| Unveränderliche Build-Adresse | `https://health-os-v2-61apvydtd-tab-f44a.vercel.app`                                |
| Status / Domain               | `READY`, Alias zugewiesen, Production-Ziel auf diese Deployment-ID bestätigt        |
| Git / Hosting                 | `health-os-v2`, Root `v2-app`, Vite, Node `26.x`, `npm ci`, `npm run build`, `dist` |
| Cloud                         | ausschließlich V2 `xdldkdhzybggvtvkvedt`, Modus `cloud-test`, 36 Migrationen        |
| Automatische Git-Deployments  | weiterhin deaktiviert                                                               |

Der gezielte Git-Push wurde nach GitHub-Anmeldung erfolgreich abgeschlossen. Remote-main blieb `4ceee9c17a5886cf27e3c5a5f4ed8f15607dff98`; V1 und GitHub Pages wurden nicht geändert. Die gesonderte spätere Dokumentationsaktualisierung wird nicht als neuer Anwendungsbuild ausgegeben.

**Echte Cloud-Abnahme bestanden:** zwei neu angelegte synthetische Konten, Anmeldung/Sitzungswiederherstellung, Körperdaten-Service, idempotente und atomare Maßspeicherung, ungültige Werte mit Rollback, fremde/anonyme und unerlaubte direkte Zugriffe abgewiesen, idempotente monatliche Messroutine, OAuth-RPCs für Anwendungsnutzer gesperrt. Echter React-/Storage-Ablauf: Upload und Komprimierung geometrischer JPEG-Testbilder, authentifizierter Download, kein öffentlicher Download, fremder Upload/Download/Löschung abgewiesen, kein Upsert, chronologisch beschrifteter Fotovergleich, tatsächliche Dateilöschung. Ansicht bei 390/768/1440 CSS-Pixeln in Light/Dark ohne horizontalen Überlauf geprüft; keine neue physische Geräteabnahme. Tatsächlich ausgelieferte HTTPS-Seiten und Sicherheitsheader/CSP bestanden. Keine unerwarteten Provider- oder Edge-Requests und keine React-Laufzeitfehler im geprüften Browserablauf.

`supabase/tests/cloud-body.mjs` endete erfolgreich. Die anschließende lesende Prüfung bestätigte: keine neu angelegten Testkonten mehr, null Fotoobjekte, Körpermessversionen und Maßeinträge aus dem Test; keine Importverbindungen, Tokens oder Jobs. Nur die beiden vom Test angelegten Konten und deren eigene Daten wurden entfernt, keine bestehenden Passwörter geändert. Weiterhin keine Edge Functions und keine Cron-Aktivierung. Die ausgelieferten Skripte wurden ohne Ausgabe ihrer Werte auf Secret-/Private-Key-/Service-Role-JWT-Muster geprüft; keine gefunden. Withings bleibt in Vercel ohne Aktivierungsvariable und in der Oberfläche unsichtbar.

**Offen bleibt:** ausschließlich synthetischer Testbetrieb, keine produktive Sicherheits-/Datenschutzfreigabe. Cloud-E-Mail-Zustellung mit echter freigegebener Testmailbox und vollständiger Wiederherstellung, Backup-/Storage-Aufbewahrung und Restore-Nachweis bleiben offen. Die bekannten Bundle-/CLI-Werkzeugrisiken bleiben dokumentiert. Die Foto-Pixel-/Metadatenaufbereitung erfolgt im Browser; serverseitig werden MIME, Dateigröße und Eigentümerzugriff geprüft. Kein Nachweis eines serverseitigen Bilddecoders. Lokale Demo-Daten und Mock-Umgebung bleiben erhalten.

### Historische Vorbereitung und Freigabe

Am 5. Dezember 2026 hat der Nutzer Migration, Commit/Push, Vercel-Deployment und Cloudtests mit zwei neuen synthetischen Konten samt anschließender ausschließlicher Testdatenbereinigung ausdrücklich freigegeben. Die elf Migrationen wurden erfolgreich ausschließlich im V2-Projekt angewendet. Lesend bestätigt: 36 Migrationen, RLS auf allen sieben Körper- und sieben privaten Importtabellen, null überzählige Tabellenrechte, kein API-Zugriff auf private Tabellen, OAuth-RPCs für Anonyme/authentifizierte Nutzer gesperrt. Der private JPEG-Bucket und genau drei eigentümergebundene Storage-Policies sind vorhanden. Keine Withings-Verbindungen, Tokens, Jobs, Versuche oder Cron-Aktivierung. Keine Edge Functions bereitgestellt. Die nachstehende Vorprüfung bleibt als historischer Nachweis erhalten; erfolgreiche Durchführung siehe oben.

Stand 5. Dezember 2026: Das Körpermodul ist laut Nutzer lokal vollständig abgenommen (zuvor 8/8 manuelle Prüfungen, anschließend die gezielten Diagramm-/Fotovergleichskorrekturen). Dieser Abschnitt beschreibt die neue Vorbereitung, **keine bereits erfolgte Veröffentlichung**. Die älteren Deploymentangaben darunter beschreiben den damaligen Stand.

- Git: ausschließlich `health-os-v2`, lokaler Ausgangscommit `8a6c657`; veröffentlichter V2-Branch noch `7a5e96246b840f043c685845e22d796f63800565`. Remote-main unverändert `4ceee9c17a5886cf27e3c5a5f4ed8f15607dff98`. Die V1-Dateien im Repository-Root sind gegenüber `origin/main` unverändert. Kein Commit, Staging, Push oder Deployment in der Vorbereitung.
- Tatsächlich lesend bestätigt: Vercel-Projekt `prj_62dyD1VjrSJbaStNpXm7MSYzFLOO`, Bereich `tab-f44a`, Repository `TABhealth/Health-Dashboard`, Production Branch `health-os-v2`, Root `v2-app`, Vite, Node `26.x`, `npm ci`, `npm run build`, `dist`. Automatische Git-Deployments bleiben deaktiviert. Alle sechs gespeicherten Production-Variablen wurden ohne Ausgabe ihrer Werte im Speicher validiert; Cloud-Testmodus, feste App-Origin und ausschließlich V2. Der öffentliche Key funktioniert an der V2-Auth-API; öffentliche Registrierung und anonyme Anmeldung sind deaktiviert, E-Mail-Anmeldung ist aktiv.
- Supabase-V2 `xdldkdhzybggvtvkvedt`: 25 Migrationen angewendet, kein Storage-Bucket, keine Storage-Policies, keine Edge Functions und keine Cron-Tabelle vorhanden. Der explizite V2-Dry-Run plant genau die elf folgenden lokalen Migrationen in Reihenfolge, einschließlich der Körpergrundlage ab `20261202000001` und abschließend `20261205000001_body_tape_and_photos.sql`. Keine Cloud-Migration wurde in dieser Vorbereitung angewendet.
- Der Fotobucket wird von der letzten Migration privat mit JPEG-Beschränkung und 524.288-Byte-Serverlimit angelegt; die UI begrenzt auf 300.000 Bytes und 1600 Pixel. Eigentümerpfade und explizite SELECT-/INSERT-/DELETE-Policies trennen die Nutzer. Keine UPDATE-Policy, kein unbemerktes Überschreiben. Löschung ausschließlich über die Storage-API; Datenbank- und Storage-Backups bleiben eigene offene Produktivnachweise. Das entspricht dem [Storage-RLS-Modell](https://supabase.com/docs/guides/storage/security/access-control) und der [Trennung privater Buckets](https://supabase.com/docs/guides/storage/buckets/fundamentals).
- Withings bleibt im Cloud-Test ausgeschaltet: keine Aktivierungsvariable in Vercel, keine zu deployenden Edge Functions, keine neuen Anbieter-Secrets, kein Scheduler und keine Verknüpfung. Die drei vorbereiteten OAuth-/Demo-Migrationen `20261203000004`, `20261203000005`, `20261205000000` enthalten nur Strukturen/Funktionen, keine Tokens, Konten, Netzwerkanfragen oder Zeitpläne. OAuth-RPCs sind ausschließlich für `service_role` ausführbar; normale Nutzer und Anonyme haben keine Ausführungsrechte oder direkten Zugriff auf die privaten Tabellen. Die dedizierten Rollen besitzen weder LOGIN, SUPERUSER noch BYPASSRLS. Lokal wirksame ACLs und der restriktive Replay bestehen. Das ist noch kein Beleg ihrer tatsächlichen Ausführung in der Cloud. Bei Rollen-/Ownership-Fehlern stoppen, keine Rechte lockern. Die lokale Mock-Umgebung bleibt erhalten. Externe OAuth-Formularziele wurden aus der Hosting-CSP entfernt und durch eine statische Prüfung gegen Wiederöffnung geschützt; Blob-Bilder bleiben erlaubt.
- Geheimnisprüfung: 230 versionierbare Dateien und 402 lokal erreichbare historische Datei-Blobs geprüft. Verdachtsstellen sind ausschließlich synthetische Testliterale; keine geheimen Schlüssel oder tatsächlichen Kontopasswörter gefunden. Öffentliche V1-Keys sind keine Geheimnisse und bleiben unverändert. Ignorierte Env-/CLI-/Browser-/Screenshot-/Protokollartefakte werden nicht aufgenommen. Neue Prüfskripte enthalten keine festen Zugangsdaten; Schlüssel werden nur über die angemeldete CLI im Speicher gelesen. Musterprüfungen sind keine Garantie gegen jedes unbekannte Secret-Format oder entfernte Serverartefakte.

Tatsächlich erneut bestanden: **188 Frontend-/Unit-Tests**, **285 DB-/RLS-Tests**, restriktiver rollback-only Replay aller **36 Migrationen**, Routine-Parallel-/Service-, Auth-/API-, Körper-Service-/Analyse- und Importtests. Echte lokale Browserregressionen für Körper, Analysen, Importe, Routinen, App Shell, Mailpit-Passwortwiederherstellung, Maße/Fotos und alle 16 Mock-OAuth-Prüfgruppen bestanden. Format, Typecheck, Lint, Build und CSP-Prüfung bestanden. Zusätzlich lokaler Cloud-Test-Build mit den tatsächlich gespeicherten sechs Hostingwerten bestanden (843,38 kB JavaScript / 246,92 kB gzip); bekannte Bundle-Warnung, keine Optimierung. `npm audit --omit=dev` meldet null bekannte Befunde; die separat dokumentierten CLI-/Dev-Abhängigkeitsrisiken aus CLI_SECURITY_REVIEW.md werden dadurch nicht aufgehoben. Kein Reset vorhandener Daten und keine neue physische Geräteprüfung.

### Gesammelt freizugebender Ausführungsplan

1. Ausschließlich V2-Ziel unmittelbar erneut prüfen und die elf geplanten Migrationen vorwärts anwenden: `npx.cmd --no-install supabase db push --remote=xdldkdhzybggvtvkvedt --skip-vault --yes`. Kein Reset, kein Seed-/Kontenimport und keine Ausführung von `supabase/ops/withings-demo-schedule.sql`.
2. Mit `supabase/tests/body-deployment-review.sql` und `--read-only` ausschließlich das V2-Projekt prüfen: 36 Migrationen, RLS/ACLs, private Bucket-/Policykonfiguration, keine Importverbindungen/Tokens/Jobs oder Cron-Aktivierung. Dieser Prüfbericht wurde lokal validiert. Der ursprüngliche Cloud-Dry-Run bestätigt nur die Planung, keine Cloud-Kompatibilität. Bei unerwartetem Zustand oder fehlgeschlagener Sicherheitsprüfung stoppen.
3. Die geprüften Änderungen aus den lokal abgenommenen Phasen einschließlich inaktiver Mock-/Demo-Grundlage und Dokumentation gezielt committen und ausschließlich `health-os-v2` nach origin pushen. Kein `git add .`, kein Merge und kein Force-Push. Geplante Nachricht: `feat(body): ship private measurements and progress photos`. Der bereits vorhandene lokale Commit `8a6c657` wird beim normalen Branch-Push ebenfalls veröffentlicht.
4. Vercel-Konfiguration erneut lesen und das vorhandene Projekt über Git-Quelle, Branch und **vollständige veröffentlichte Commit-SHA** gezielt deployen. Keine neue Projekt-/Repositoryanlage, keine automatische Git-Deploymentfreigabe. READY, aktive Domainzuordnung und Commit prüfen, nicht nur den erfolgreichen API-Auftrag behaupten. Referenz: [Vercel Git-Deployments](https://vercel.com/docs/git).
5. Den vorbereiteten Test `supabase/tests/cloud-body.mjs` mit ausdrücklicher Umgebungsfreigabe `HEALTH_OS_CLOUD_BODY_APPROVED=xdldkdhzybggvtvkvedt` ausführen. Er erstellt zwei neue synthetische Konten, nutzt für Daten-/Storage-Zugriffstests ausschließlich normale Nutzersitzungen bzw. anonyme Clients und entfernt nur seine eigenen Fotos und neu erstellten Konten. Keine Passwortänderung bestehender Konten. Er prüft Körper-/Maß-RPCs, Rollback/Revisionen, Nutzertrennung, anonyme/Direktzugriffe, Monatsroutine, private Foto-Uploads/-Downloads/-Löschung, Vergleich, tatsächliche Header/CSP, Sitzungswiederherstellung und inaktives Withings im echten veröffentlichten React-Browser bei 390/768/1440 px Light/Dark. Das neue Cloud-Skript ist syntaktisch und per Lint geprüft, **noch nicht gegen die Cloud ausgeführt**. Fehler stoppen die Abnahme und werden dokumentiert. Cloud-E-Mail-Ende-zu-Ende bleibt davon getrennt offen.

Die vorstehend beschriebene gesammelte Freigabe wurde inzwischen erteilt. Keine produktive Freigabe und keine echten Gesundheitsdaten. Nach tatsächlicher Ausführung Deployment-ID/Commit, Cloud-Migrationsergebnis und Online-Testergebnisse hier ergänzen; diese Vorbereitung nicht als erfolgreiches Deployment ausgeben.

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
