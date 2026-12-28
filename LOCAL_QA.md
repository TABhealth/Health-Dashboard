## Dashboard und Tracker · Abschlussprüfung bis Migration 72

Lokale Regression mit synthetischen Konten bestanden. Der Browserablauf in apple-modules.mjs prüft die gemeinsame Markierung nach Neuladen und über die Navigation bei 390, 768 und 1440 Pixeln. Weitere Prüfungen umfassten Archiv, Reaktivierung, Umbenennung und Löschen einschließlich Abbruch. Alle 72 Migrationen unter restriktiven Standardrechten zurückgespielt und zurückgerollt. Der Bestandsvergleich in test:imports schlug parallel zu anderen Schreibtests fehl und bestand anschließend isoliert. Produktiv nur technische Zugriffsprüfung, keine persönlichen Datensätze.

# Lokaler Neuaufbau und Abschlussprüfung – Teil 2D

## Dashboard · Migration 69

Lokaler Replay aller 69 Migrationen bei eingeschränkten Standardrechten, 511 Datenbankprüfungen und 241 Frontend- und Unit-Tests bestanden. Neue Fälle prüfen die Übernahme bisheriger Layouts, die Sichtbarkeit von Supplements, Ernährung mit und ohne Ziele, Diagrammlücken und fehlende Ringziele. Im separaten Ernährungs-Browsertest werden drei Ziele gespeichert und genau drei zugehörige Fortschrittsbalken erwartet. Der Test apple-modules.mjs prüft zusätzlich zur Modulansicht auf dem Dashboard leere und gefüllte Zustände bei 320, 390, 768, 1024, 1440 und 1920 CSS-Pixeln mit beiden Farbmodi. Er misst die Spaltenanzahl, horizontale Überläufe und überlappende Bereiche ohne Bilddateien. Technische Browserprüfungen ersetzen die persönliche Designabnahme nicht.

Manuell mit lokalem synthetischem Konto unter Anpassen Bereiche umordnen, Supplements unabhängig von Routinen ausblenden und neu laden. Dann Einnahmen bestätigen, Tages- und Wochenfortschritt vergleichen sowie eine manuelle Routine korrigieren. Gewichtstrend, Ziele und Ringe mit den Detailseiten abgleichen. Abstände und Lesbarkeit auf den vorgesehenen Geräten prüfen.

## Finalisierung · lokaler Stand mit Migration 68

Vorwärtsmigration nach lokalem Zielabgleich, erneute Typgenerierung und Replay der 68 Migrationen unter restriktiven Standardrechten. 508 SQL-Prüfungen einschließlich RLS, Schreibrechten, Zielhistorie und Revisionskonflikten sowie 237 Frontend- und Unit-Tests bestanden. Format, Lint, Typecheck, Hostingprüfung und Build bestanden. Die Einstiegsdatei bleibt mit 571,05 kB (168,94 kB gzip) über der Warnschwelle. Die Seitentrennung verringert die initial auszuführende JavaScript-Menge. Der Offline-Worker speichert weiterhin ausschließlich statische Ressourcen und die Anwendungshülle. Seine Cacheversion berücksichtigt alle erzeugten Assetpfade.

Lokale Ausführung mit synthetischen Konten, ohne QA-Screenshots. Bestanden sind Anmeldung, MFA, Passwortwiederherstellung, Mock-OAuth, Importdienst und Importbrowser, Körperdaten einschließlich Fotos, Ernährung, Krafttraining einschließlich Offline-Neustart und Konflikten, Mobilität, Supplements sowie Routinen einschließlich Paralleltest. Dashboard-Reihenfolge, Übernahme in einer zweiten unabhängigen Browsersitzung, Ablehnung einer veralteten Änderung sowie Fortsetzung eines pausierten Programms nach Neuladen sind in mobility-ui.mjs enthalten. Die Apple-Prüfung umfasst HTTPS, lokale Edge Function, HOS-01 bis HOS-03, Wiederholungen, Widerruf, Kontoisolation sowie Änderung und Rücknahme einer Korrektur. Responsive Browserprüfungen bei 390, 768 und 1440 CSS-Pixeln in beiden Farbmodi ersetzen keine optische oder physische Geräteabnahme.

Für Wiederholungen import-service.mjs vor anderen schreibenden Tests abschließen. Den lokalen OAuth-Mock und den Edge-Test separat betreiben. Der Mock startet eine eigene lokale Functions-Laufzeit. Ein zwischenzeitliches HTTP 503 erforderte den getrennten Wiederanlauf der lokalen Edge Function. Die Tests für Umfang und Vitalwerte prüfen die Kennzahlen getrennt von den hinzugekommenen Diagrammbeschriftungen.

Manuell mit synthetischem Konto Dashboard umordnen und in einer zweiten Sitzung laden, an einem Importwert Korrektur und Rücknahme prüfen, Ziel ändern und den vorherigen Tag vergleichen, Mobilität pausieren, neu laden und einmal abschließen. Tagesansicht und Wochenplan auf übereinstimmenden Status prüfen. Navigation, Fokus, Dialoge und Diagramme in beiden Themes auf eigenen Geräten abnehmen.

## Mobilität & Haltung

Mit lokalem V2-Stack einschließlich Migration 68 und Vite auf 127.0.0.1:5173 im Ordner `v2-app` zuerst `node supabase/tests/mobility-api.mjs`, dann `node supabase/tests/mobility-ui.mjs` ausführen. Beide nutzen eigene synthetische Konten. Der Browserablauf prüft auch die Auswirkung von Korrekturen und Löschungen. Die SQL-Prüfungen gehören zu `npm.cmd run db:test`. Den bestehenden Test `import-service.mjs` separat ausführen, da er den Bestand vor und nach dem Lauf vergleicht und parallele Änderungen anderer Tests diesen Vergleich beeinflussen können.

**13.12.2026 – [verbindlicher Produktionswechsel](CLOUD_DEPLOYMENT.md) für V2 umgesetzt.** Entwicklung und synthetische Tests ausschließlich lokal. Das bestehende V2-Projekt ist für Produktion reserviert. Frühere Cloud-Testanleitungen sind historisch. Keine Freigabe für echte Daten.

## Modul 1.3.3a – Protokollvorbereitung ohne Aktivierung

Am 4. Dezember 2026 Modul 1.3.3 durch den Nutzer manuell abgenommen (Verknüpfung, Neuladen, Trennung, Wiederverknüpfung, Datenbewahrung). Neu ausschließlich inaktive offizielle Demo-Protokolle/Adapter mit injiziertem synthetischem Transport getestet: 179 Frontend-/Unit-Tests und unverändert 250 DB-/RLS-Tests sowie bestehende lokale Import- und Auth-/API-Integrationen bestanden. Kein neuer Browser-/Recovery-/Cloud-Testlauf; bestehende manuelle Vite-/OAuth-Prozesse auf 5173/54328 blieben laufen, aktive UI/Handler unverändert. Format, Typecheck, Lint und Build bestanden. Weiterhin 34 Migrationen, keine Typenänderung und kein Reset. Details, Eingabewerte und tatsächliche Nachweisgrenzen: [withings-official-demo.md](v2-app/docs/withings-official-demo.md).

## Modul 1.3.3 – lokale OAuth-Prüfung

Neue Befehle im Ordner `v2-app`: `npm.cmd run dev:oauth` (nur lokaler Mock/Edge, Strg+C stoppt), `npm.cmd run test:oauth` (echte lokale API-/React-Browserprüfung). Vor Browserprüfungen eigenen Vite-Server stoppen und Tests sequenziell ausführen: gemeinsame Vite-Caches können sonst HTTP-504-Modulfehler verursachen. 157 Frontend-/Unit-Tests, 250 DB-/RLS-Tests und 16 OAuth-Szenariogruppen bestanden. Keine vorhandene Demo zurückgesetzt. Der rollback-only Replay aller 34 Migrationen unter restriktiven Defaults besteht nach ausdrücklich freigegebener Korrektur der neuen Migration 33. Ursache, Freigabe und tatsächliche Regressionsergebnisse stehen in [local-oauth.md](v2-app/docs/local-oauth.md). Keine echte Withings- oder Cloudprüfung.

## Modul 1.3.2 – lokale Importgrundlage

Aktueller Stand: **32 lokale Migrationen, 221 DB-/RLS- und 145 Frontendtests**. Ausschließlich vorwärts migriert und rollback-only mit restriktiven Defaults geprüft; **kein Reset** und keine bestehende Demo gelöscht. HTTP-Mock, Import-RPCs, Parallelität, Rollback/Checkpoints, Retry/Wiederanlauf, A/B/anonym und bestehende Analysen im tatsächlichen lokalen API-/Browserablauf bestanden. Bestehende Routine-/Auth-/Recovery-/Browserregressionen erneut bestanden. Neue Befehle: `npm.cmd run test:imports`, `npm.cmd run test:imports:browser`, `npm.cmd run demo:imports`, `npm.cmd run db:types`. Der Demo-Befehl erstellt jedes Mal ein separates synthetisches Konto, überschreibt kein bestehendes. Tabellen/Rechte, vollständiger Nachweis und sichere manuelle Anmeldung: [local-import-foundation.md](v2-app/docs/local-import-foundation.md). Keine echte API, OAuth-Verbindung, Cloud-Änderung oder Bereitstellung. Frühere Resetbeschreibungen darunter sind Anleitungen, keine Freigabe zur Wiederholung in diesem Auftrag.

## Modul 1.2 – lokale Analyseabnahme

178 Datenbank-/RLS-Tests und nun 103 Frontend-/Unit-Tests bestanden. Alle bisherigen Parallel-, Service-, Auth/API-, Mailpit- und Browserprüfungen erneut bestanden. Neue Befehle `npm.cmd run test:body:analytics` (540 synthetische API-Messungen, vollständige Cursor-Paginierung) und `npm.cmd run test:body:analytics:browser` (24 Screenshots, 390/768/1440 px Light/Dark, Maus-/Touch-/Tastaturinteraktion und Kontowechsel) bestanden. Formatierung, Typecheck, Lint, Build und CSP-Check bestanden, bekannte Bundle-Warnung bleibt. Keine neue Migration: lokaler Stand weiterhin 28; transaktionaler Replay ebenfalls bestanden, kein persistenter Reset. Neue Rechenregeln und manuelle Anleitung: [BODY_ANALYTICS.md](BODY_ANALYTICS.md). Modul 1.1 ist durch den Nutzer mit 24/24 manuellen Prüfungen abgenommen. Keine Cloud-Verbindung oder Bereitstellung dieses Auftrags.

## Aktueller lokaler Zusatz: Modul 1.1

Körperdatenfundament ausschließlich lokal ergänzt: 28 Migrationen, 178 pgTAP-/RLS-Tests und 68 Frontendtests. Neuer Body-Service-/API-Test (`npm.cmd run test:body`) und echter lokaler Browsertest (`npm.cmd run test:body:browser`) mit 25 Screenshots bestanden. Bestehende Routine-, Auth-/API-, Mailpit- und Browserregressionen ebenfalls bestanden. Die neue Migrationsfolge wurde mit `node supabase/tests/replay-permissions.mjs` vollständig unter restriktiven Defaults transaktional und zurückgerollt neu aufgebaut; in diesem Auftrag kein persistenter Reset. Das Testskript `db:test` wählt jetzt ausdrücklich nur den pgTAP-Ordner, nicht das separate Cloud-Metadaten-SQL. Details, Qualitätsabschluss und manueller Praxistest: [BODY_MODULE.md](BODY_MODULE.md). Ältere Ergebniszahlen unten gehören zu früheren Phasen. Cloud bleibt bei 25 Migrationen, keine Verbindung in diesem Auftrag.

## Berechtigungsprüfung Teil 2B.1

Abschließende Ergebnisse nach dem Reset: 144 pgTAP-Tests, 45 Frontend-/Unit-Tests sowie alle Parallel-, Service-, Auth-/API-, Passwort-Wiederherstellungs- und Routine-Browserprüfungen bestanden. Formatprüfung, Typecheck, Lint und Build ebenfalls bestanden; bekannte Bundle-Warnung bleibt. Der neue Patch ändert keine Typensignaturen, RLS-Regeln oder Produktfunktionen.

Am 2. Dezember 2026 wurden alle 25 Migrationen einschließlich ACL-Patch mit dem unten dokumentierten ausdrücklich lokalen Reset neu aufgebaut. Während der Initialisierung lud die CLI neue lokale Storage-/Auth-Images; anschließend endete der Reset erfolgreich ohne SQL- oder Netzwerkreparatur. Die lokale API-Konfiguration setzt nun `auto_expose_new_tables=false` und wurde nach dem Reset anhand der Default-ACLs kontrolliert. Der Cloud-Projektlink bleibt bestehen, ist bei Befehlen deshalb niemals ein Ersatz für ausdrückliche Zielangaben.

Zusatzprüfung im Ordner `v2-app`: `node supabase/tests/replay-permissions.mjs` (Docker erforderlich). Das Skript hat einen fest eingebauten lokalen Container, akzeptiert keine Remote-URL und wiederholt die Migrationsfolge mit restriktiven Defaults ausschließlich innerhalb einer zurückgerollten Transaktion. Es prüft außerdem absichtliche PUBLIC-Überprivilegierung und geerbtes TRUNCATE. Kein Backfill erfundener Historie. Temporäre CLI-Dateien sind nun zusätzlich von Prettier ausgeschlossen, damit Projektverknüpfungsdaten nicht als Quellcode formatiert werden.

Cloud-Testvorbereitung vom 2. Dezember 2026: Die Client-Konfiguration unterstützt jetzt ausdrücklich `cloud-test`, bleibt standardmäßig lokal und sperrt das V1-Projekt. Die Aussagen unten zur ausschließlich lokalen URL beschreiben den früheren Stand. Die lokale Regression bestand mit 132 Datenbanktests und nun 45 Frontend-/Unit-Tests sowie sämtlichen Integrations-/Browserabläufen. Es wurde keine Cloud-Verbindung hergestellt. Aktuelle Konfiguration und offene Cloud-Prüfpunkte: [CLOUD_DEPLOYMENT.md](CLOUD_DEPLOYMENT.md).

Aktualisierung nach UI-Feinschliff: Der lokale Neuaufbau wurde einschließlich Mehrfachpausen-Migration erneut durchgeführt. Jetzt sind es 24 Migrationen; 132 Datenbanktests und 41 Frontend-/Unit-Tests sowie alle Integrationsprüfungen bestanden danach. Aktuelle Browseraufnahmen liegen für leere und befüllte Konten vor. Die älteren Zahlen unten beschreiben den ursprünglichen Teil-2D-Lauf.

Am 1. Dezember 2026 wurde auf `health-os-v2` die lokale Datenbank vollständig zurückgesetzt. Ziel laut CLI war `127.0.0.1:54322`; ein Cloud-Projektverweis war nicht vorhanden. Alle 23 Migrationen wurden in Reihenfolge erfolgreich angewendet. Es waren weder manuelle SQL-Eingriffe noch eine Netzwerkreparatur erforderlich.

## Wiederholung

Voraussetzungen: Docker Desktop mit laufender Linux-Engine, installierte Projektabhängigkeiten (`npm.cmd ci` im Ordner `v2-app`), vorhandenes Projektnetz `health-os-v2-local`. Bei einem neuen Docker-System zuerst `docker network create health-os-v2-local` ausführen; ein bereits vorhandenes Netz nicht erneut erstellen. Alle folgenden Befehle im Ordner `v2-app` ausführen.

```powershell
npx.cmd --no-install supabase start --network-id health-os-v2-local
npx.cmd --no-install supabase db reset --local --network-id health-os-v2-local
npm.cmd run db:test
npm.cmd run test:routines
npm.cmd run test:service
npm.cmd run test:integration
npm.cmd run test:recovery
npm.cmd run test
npm.cmd run format:check
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run build
```

Der Reset löscht sämtliche lokalen V2-Daten und lokalen Konten. Nur in einer ausschließlich synthetischen Testumgebung ausführen. Keine Remote-Option, keine Datenbank-URL und keinen Projektlink ergänzen. Ein anderer Stack oder andere lokale Datenbanken dürfen nicht damit zurückgesetzt werden. Die getestete lokale Datenbank enthält keine V1-Tabellen. Die Integrationstests legen ihre synthetischen Konten selbst an; die Passwortprüfung startet ihren eigenen kurzlebigen Vite-Prozess. Ein separat laufender Vite-Server ist dafür nicht nötig.

Das frühere Resetproblem entstand beim Reset ohne `--network-id`: der neue Datenbankcontainer lag zunächst in einem anderen Netz als die übrigen Dienste. Die explizite CLI-Option verbindet ihn beim Neuaufbau mit dem bestehenden Projektnetz. Der erfolgreiche Abschluss wurde diesmal ohne zusätzliche Docker-Eingriffe nachgewiesen. Das ist keine Lösung der getrennten Portfreigabeproblematik.

Zum Stoppen: `npx.cmd --no-install supabase stop`. Die Oberfläche startet mit `npm.cmd run dev`, beendet wird sie mit Strg+C. Dienstadressen: API `http://127.0.0.1:54321`, PostgreSQL `127.0.0.1:54322`, Studio `http://127.0.0.1:54323`, Mailpit `http://127.0.0.1:54324`.

## Tatsächliche Ergebnisse

- 126 pgTAP-Datenbank-/RLS-Tests bestanden.
- Echte Routine-Paralleltests, vollständiger Service-Test, Auth-/API- und Passwort-Wiederherstellungstest bestanden.
- 37 Frontend-/Unit-Tests bestanden.
- Formatierung, Typecheck, Lint und Build bestanden; die bekannte Bundle-Größenwarnung bleibt.
- Generierte Datenbanktypen nach Formatierung mit dem frischen lokalen Schema identisch.
- 23 Migrationseinträge vorhanden; alle Routine-Tabellen haben RLS aktiviert. Die RPC-Rolle besitzt weder LOGIN noch BYPASSRLS.
- Auth, API und synthetische Kontoanlage funktionieren nach dem Reset. Container mit Healthcheck sind gesund.

## Migrations- und Sicherheitsbefund

Migration 8 verweigert bereits vorhandene Statusereignisse, bevor Revisionen ergänzt werden. Eine historische Reihenfolge wird nicht erfunden. Migration 5 verweigert vorhandene Instanzen ohne geprüfte Wochenbeginnübernahme. Diese bewussten Schranken verhindern eine ungeprüfte Übernahme; der frische synthetische Neuaufbau benötigt keinen Backfill. Bereits angewendete Migrationen wurden nicht umgeschrieben.

Die Zugriffstests verwenden Benutzerrechte und lokale veröffentlichbare Schlüssel. Direkte geschützte Schreibzugriffe, fremde Daten und anonyme Aufrufe werden in den vorhandenen Tests geprüft. Der Frontend-Client erlaubt nur die feste lokale API-Adresse. `.env.example` enthält wieder ausschließlich einen Schlüsselplatzhalter; Umgebungsdateien und Kopien sind ignoriert. In der Anwendungslogik nutzt nur die Theme-Präferenz explizit LocalStorage; die Supabase-Bibliothek verwaltet zusätzlich ihre Sitzung. Routine- und Gesundheitswerte werden dort nicht gespeichert. Vorschauwerte bleiben im lokalen Vorschaumodus und werden nicht in die Routine-Dienste übernommen.

Die Prüfung ist keine formelle Sicherheitszertifizierung. Die lokalen Ports 54321–54324 sind weiterhin an `0.0.0.0` und `[::]` veröffentlicht. Echte Gesundheitsdaten bleiben deshalb für diese Umgebung gesperrt. Analytics/Vector, Pooler und Imgproxy sind lokal deaktiviert. Die bisherigen Kalendergrenzen bleiben: keine rückwirkenden Ausnahmen, keine Ausnahmeänderungen über materialisierte Termine, gesperrte Zeitzonen-/Wochenbeginnwechsel nach Routinenanlage und höchstens eine Wochenzielerfüllung je Routine und Tag.

## Spätere Cloud-Bereitstellung – nur Checkliste

1. Separates, eindeutig benanntes V2-Testprojekt auswählen; V1-Projekt ausschließen. Projektkennung vor jedem späteren Schreibvorgang unabhängig prüfen.
2. Migrationen zuerst in einem leeren Cloud-Testprojekt prüfen. Bei vorhandenen Daten an den beschriebenen Übernahmeschranken stoppen und eine geprüfte Übernahme planen.
3. Öffentliche Registrierung serverseitig deaktivieren, gewünschte synthetische Testkonten administrativ vorbereiten. Verbergen der Registrierung in React genügt nicht.
4. Nur veröffentlichbaren Schlüssel im Frontend konfigurieren; Geheimnisse ausschließlich serverseitig verwalten. Lokale und Cloud-Umgebungsdateien trennen. Die derzeitige lokale URL-Sperre erst in einem gesondert freigegebenen Auftrag anpassen.
5. HTTPS-Hosting und konkrete Redirect-URLs für Anmeldung und Wiederherstellung festlegen; keine unnötigen Wildcards. Lokale URLs nicht ungeprüft übernehmen.
6. RLS, RPC-Ausführungsrechte, Nutzertrennung und Direktzugriffsverbote im Cloud-Testprojekt mit Benutzerrechten erneut testen.
7. Mit ausschließlich synthetischen Daten zwei Geräte prüfen: Sitzungen, Wiederherstellung, Revisionen, Parallelzugriffe und Nutzerwechsel.
8. Lokale Entwicklung, Cloud-Testbetrieb und späteren Produktivbetrieb ausdrücklich trennen. Vor echten Daten gesonderte Sicherheits-, Backup-, Wiederherstellungs- und Datenschutzabnahme durchführen.

Es wurde keine Cloud-Verbindung, kein Deployment, Commit oder Push ausgeführt.

## QA-Screenshots und funktionale Browserprüfungen

Seit der aktuellen Modul-4-Überarbeitung übernimmt der Nutzer die optische Abnahme. QA-Screenshot-Dateien werden standardmäßig unterdrückt. Die vorhandenen Browserskripte laden dafür browser-policy.mjs; die Regel gilt auch für persistente Browserprofile und Elementaufnahmen mit Dateipfad. Eine spätere ausdrücklich beauftragte Aufnahme benötigt HEALTH_OS_QA_SCREENSHOTS=1. Bestehende reine Pixelvergleiche zur funktionalen Zeichenprüfung laufen im Arbeitsspeicher. Responsive Prüfungen, Tastaturbedienung, Diagrammfunktion und leere/gefüllte Ansichten bleiben Bestandteil der Tests.
