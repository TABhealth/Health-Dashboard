# Modul 1.2.1 – lokale Fehlerbehebung und erneute Abnahme

**Erneute manuelle Abnahme erfolgreich:** Der Nutzer bestätigt am 3. Dezember 2026 **13/13 bestandene Prüfungen**, einschließlich der Ergänzung zur Textreduktion. Modul 1.2/1.2.1 ist damit manuell abgenommen; Modul 1.1 bleibt mit 24/24 abgenommen. Dies dokumentiert die Nutzerprüfung, keinen zusätzlichen automatisierten Lauf. Frühere 26/29- und „Abnahme offen“-Stände darunter sind historisch. Keine Freigabe für echte Daten, Cloud-Bereitstellung oder echte Withings-Verknüpfung daraus ableiten. Die nächste ausdrücklich beauftragte Phase 1.3.1 ist ausschließlich die Planung in [WITHINGS_INTEGRATION.md](../../WITHINGS_INTEGRATION.md).

Stand: 3. Dezember 2026. Branch `health-os-v2`, ausschließlich synthetische lokale Daten. Die manuelle Abnahme von Modul 1.2 ergab laut Nutzer **26/29 bestandene Prüfungen**. Das ist keine abschließende Abnahme; nach diesen Korrekturen ist eine erneute manuelle Prüfung erforderlich.

## Ergänzung – weniger dauerhafte Oberflächentexte

Nach ausdrücklicher Nutzerergänzung: Seitenuntertitel entfernt, lange Kennzahlen- und Diagrammbegleittexte auf Abruf verschoben, Beschriftungen verkürzt und die doppelte sichtbare Progress-Beschriftung ausgeblendet. Dessen zugänglicher Name bleibt erhalten. Der Diagramm-Bedienungstext bleibt als zugängliche Beschreibung sowie unter „Diagramm lesen“ verfügbar; die sichtbare Caption enthält nur einen tatsächlich ausgewählten Wert. Keine Berechnung, fachliche Funktion oder Datenhistorie verändert.

`BodyInfo.tsx` verwendet native, zunächst geschlossene Details mit Info-Icon und benanntem Auslöser, mindestens 44 px Touchfläche, Klick/Enter/Touch und Escape mit Fokusrückgabe. Erklärung öffnet im Dokumentfluss, damit kein Popover auf kleinen Geräten abgeschnitten wird. Methoden zum 7-Tage-Trend, Zielfortschritt und Zielbeginn, Formulareinordnung sowie allgemeine medizinische Einordnung sind so optional erreichbar. Bei unzureichenden Daten bleibt die konkrete Mindestbasis direkt beim betroffenen Wert sichtbar. Messdatum, Einheit, Ersatzwertkennzeichnung, Fehlerzustände und Löschbestätigung bleiben erhalten. Das Leeren eines bestehenden Zielgewichts zeigt vor dem Speichern eine kontextbezogene Warnung. Keine Texte anderer Module überarbeitet; nur die bestehenden Körper-Gewichtskomponenten im Hauptdashboard gehören zum Umfang.

Verbindliche Textregeln für zukünftige Module: [DESIGN_SYSTEM.md](../../DESIGN_SYSTEM.md). Neue Verhaltenstests prüfen verborgene/erreichbare Methoden, Escape/Fokus, sichtbare Mindestbasis und die Warnung vor Zielentfernung. **114/114 Frontendtests in 21 Dateien**, **178/178 DB-Tests**; die unten aufgeführten bestehenden Parallel-/Service-/Auth-/Body-/Recovery-/Browserprüfungen erneut bestanden. Format, Typecheck, Lint, Build und CSP erneut geprüft. Aktuelles JavaScript: **824,64 kB**, gzip **241,45 kB**; bekannte Größenwarnung unverändert als Einschränkung, keine Optimierung. Ein erster Chart-Unit-Test traf nach Einfügen des Info-Icons versehentlich dessen SVG-Pfad; der Locator wurde auf die tatsächliche Datenreihe präzisiert, danach alle Tests erfolgreich.

Zusätzlich ausgeführt: `node supabase/tests/body-review.mjs minimal`. Tatsächliches vorhandenes Demo-Konto, 390/768/1440 px in Light/Dark, kein horizontaler Überlauf, 36 erfolgreiche Reihen-Pixelvergleiche und drei historische Fixture-Vergleiche. Native Info-Bedienung per Enter und Escape einschließlich Fokus sowie separatem Touch-Kontext geprüft. Demo-Messungen und Zielversionen vor/nach unverändert, Passwort nicht geändert. Browserzustand für den Touch-Kontext nur im Arbeitsspeicher, keine gespeicherte Sitzungsdatei. 13 neue ignorierte Screenshots: `minimal-koerper-{Breite}-{Theme}.png`, `minimal-dashboard-{Breite}-{Theme}.png`, `minimal-historical-fixture.png` im bestehenden `qa-screenshots/body-review/`; ursprüngliche Vorher-/Nachher-Aufnahmen bleiben erhalten. Bildlich geprüft: Körper 390 Light und Dashboard 1440 Dark. Geräteemulation im lokalen Chrome, keine neue physische iOS-Abnahme.

Manuelle Ergänzungsprüfung: Lokale App wie unten starten, vorhandenes Demo-Konto verwenden; „7-Tage-Trend ⓘ“ öffnen und mit Escape schließen, Zielfortschritt und „Ziel seit …“ aufrufen. Diagrammhilfe unter „Datenreihen & Erläuterungen“ öffnen, einen Punkt per Tastatur/Touch auswählen. Gewichtskomponenten im Dashboard prüfen. Keine allgemeine Anleitung dauerhaft sichtbar; relevante Werte und alle Details weiterhin erreichbar. Warnung bei Zielentfernung nur in einem separaten synthetischen Konto testen. Erneute Nutzerabnahme steht aus.

Die folgenden Ergebnisse beschreiben den vorherigen Korrekturstand; die neue Ergänzung ersetzt dessen Textdarstellung und Testzahl.

## Ursachen und Korrekturen

| Anzeige                | Tatsächlicher Befund vor der Korrektur                                                                                                                                                                                                                                                               | Umsetzung                                                                                                                               |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| 7-Tage-Trend           | Im lokalen Chrome vorhanden: 88 berechnete Punkte, 87 verbundene Segmente im 90-Tage-Fenster. Ein vollständiges Verschwinden wurde nicht reproduziert. Gleiche Farbe wie Tagespunkte und dünner Strich erschwerten die Unterscheidung; der höhere Zielwert vergrößert außerdem die gemeinsame Skala. | Kräftige Petrol/Mint-Linie mit 3,5 px; Tagespunkte grau. Die Berechnung bleibt unverändert.                                             |
| 30-Tage-Trend          | 73 berechnete Punkte vorhanden, aber standardmäßig ausgeschaltet.                                                                                                                                                                                                                                    | Standardmäßig eingeschaltet, kontrastreiche gestrichelte Linie mit 2,5 px.                                                              |
| Zielpfad               | Demo-Ziel erst am 03.12.2026 gespeichert. In der geprüften Ansicht deshalb genau ein bekannter Zieltag; keine historische Linie möglich. Der bisherige kleine Einzelmarker war schwer erkennbar.                                                                                                     | Größerer Kreis, ausdrückliche Erklärung. Keine Rückdatierung von Einstellungen oder erfundene Zielhistorie.                             |
| Zielpunkt              | Ein verfügbarer Zielpunkt; der alte kleine Kreis hatte dieselbe Form wie andere Punkte.                                                                                                                                                                                                              | Zielgewicht als Raute mit Rand. Zielpfad und Zielgewicht bleiben getrennt schaltbar.                                                    |
| Hauptdashboard         | Kompakte Gewichtskarte enthielt Daten; das große Diagramm bekam außerhalb der Vorschau immer eine leere Liste aus dem alten Platzhalter.                                                                                                                                                             | Tatsächliche Tageswerte und 7-Tage-Trend der letzten 30 Kalendertage. Letztes Gewicht, Trend und Veränderung in der kompakten Karte.    |
| Isolierte Linienpunkte | Zusätzlich entdeckt: Bei mehreren durch Lücken oder Versionswechsel getrennten Einzelpunkten entstanden nur SVG-Move-Befehle ohne sichtbaren Strich. Die frühere Einzelpunkt-Ausnahme galt nur für eine insgesamt einpunktige Reihe.                                                                 | Jeder unverbundene Punkt erhält einen eigenen Marker innerhalb seiner schaltbaren Datengruppe. Lücken werden weiterhin nicht verbunden. |

Datenbasis der unveränderten synthetischen Demo: 89 aktuelle Messungen. Im sichtbaren 90-Tage-Fenster liegen 87 Einzelgewichte, 73 repräsentative Tageswerte, 88 verfügbare 7-Tage- und 73 verfügbare 30-Tage-Trendpunkte. Der 7-Tage-Endwert beträgt am 03.12.2026 rund 82,09 kg (6 Messtage), der 30-Tage-Endwert rund 81,86 kg (24 Messtage). Diese Angaben sind Testreferenzen und keine persönlichen Gesundheitsziele. Mit fortschreitendem Kalenderdatum ändern sich aktuelle Trendfenster und gegebenenfalls die Datenbasis.

## Datenabruf und Informationshierarchie

- `BodyDashboardContext.tsx` lädt Messungen und die eigene Profilzeitzone gemeinsam; Karte und Diagramm verwenden denselben geladenen Datensatz und dieselbe bestehende `analyzeBody`-Logik. Keine zweite Trendformel.
- Standard-Messfenster 04–10 Uhr, Nutzerzeitzone und erforderlicher Lookback bleiben identisch zur Körperanalyse im Standardfenster. Ein nur in der Körperansicht geändertes Messfenster gilt weiterhin ausschließlich dort.
- Veränderung: aktueller 7-Tage-Mittelwert gegenüber dem 7-Tage-Mittelwert eine Woche zuvor; wenn nicht verfügbar, ausdrücklich beschriftete Differenz der letzten beiden Einzelmessungen. Ohne zwei geeignete Werte keine erfundene Differenz.
- Aktualisierung bei Seitenöffnung, Fensterfokus, Rückkehr zum sichtbaren Dokument und erfolgreicher Körperdatenänderung. Dabei wird auch die Profilzeitzone neu gelesen. Fehler leeren den alten Anzeigestand und ermöglichen Wiederholung. Keine Echtzeit-/Offline-Synchronisierung hinzugefügt.
- Der Provider wird bei Kontowechsel neu angelegt. Überholte und nach dem Unmount eintreffende Antworten werden verworfen. Keine Messwerte im persistenten Browser-Cache.
- Vordergrund: aktuelles Gewicht, 7-Tage-Trend mit beobachteter Veränderungsrate, kompakter Zielfortschritt, zentrales Diagramm und die vorhandene Erfassungsaktion.
- Körperzusammensetzung, Statistik/Monate, Prognose, Datenqualität, Messhistorie und Konfiguration bleiben als flachere aufklappbare Bereiche erhalten. Reihensteuerung und Berechnungsregeln ebenfalls aufklappbar. Keine Funktion entfernt und kein globales Redesign.
- Keine Schemaänderung, neue Migration oder Abhängigkeit. Die getrennte synthetische Dashboard-Vorschau bleibt erhalten.

## Tatsächlich ausgeführte Regressionstests

| Prüfung                                             | Ergebnis                                                                                                                                                                                                                                                                                                                                                                                                                 |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Frontend/Unit, `npm.cmd test`                       | **112/112**, 20 Testdateien; vorher 103. Neue Tests für gemeinsamen Dashboard-Datenabruf/Trendgleichheit, Korrektur/Löschung, Fehler/Wiederholung, Profilfehler, erneutes Lesen der Zeitzone, verspätete fremde Antworten, unzureichende Trendbasis, isolierte Marker und nicht verfügbare Reihen. Diese Verhaltenstests simulieren den Service.                                                                         |
| Datenbank/RLS, `npm.cmd run db:test`                | **178/178**, 12 Dateien; tatsächliche lokale Datenbank.                                                                                                                                                                                                                                                                                                                                                                  |
| `test:routines`, `test:service`, `test:integration` | Parallel-/Revisionsschutz, Routine-Service, Auth-/API-Nutzertrennung bestanden.                                                                                                                                                                                                                                                                                                                                          |
| `test:body`, `test:body:analytics`                  | Body-RPCs, Konflikte, RLS, Rollback, Historie, Ziele und vollständiges Laden von 540 synthetischen API-Messungen bestanden.                                                                                                                                                                                                                                                                                              |
| `node supabase/tests/replay-permissions.mjs`        | Alle **28 Migrationen** mit restriktiven Defaults geprüft; Testtransaktionen zurückgerollt. Kein Datenbank-Reset.                                                                                                                                                                                                                                                                                                        |
| `test:recovery`                                     | Tatsächlicher lokaler Browserablauf mit React, Mailpit und Auth-API bestanden; verwendeter/ungültiger Link abgelehnt.                                                                                                                                                                                                                                                                                                    |
| `routine-ui.mjs`, `shell-viewport.mjs`              | Bestehende Routine-, Einstellungs-, Navigations- und responsive Browserprüfungen bestanden.                                                                                                                                                                                                                                                                                                                              |
| `test:body:browser`, `test:body:analytics:browser`  | Bestehende echte lokale Erfassung/Korrektur/Löschung, Vorschautrennung, alle Analysefilter/Messwerttypen, Tastatur-/Touch-Auswahl und Kontowechsel bestanden.                                                                                                                                                                                                                                                            |
| `node supabase/tests/body-review.mjs after`         | Echtes vorhandenes lokales Demo-Konto: Körperseite und Hauptdashboard bei **390/768/1440 px, jeweils Light/Dark**; kein horizontaler Überlauf. Für jede der sechs verfügbaren Reihen in allen sechs Ansichten sichtbarer Pixelbeitrag per SVG-Bildvergleich vor/nach gezieltem Verbergen nachgewiesen (**36 Prüfungen**). Alle sechs Schalter jeweils aus/ein geprüft. Dashboard-Trend stimmt mit Körperanalyse überein. |
| Separate historische Diagramm-Fixture               | Historischer Zielpfad, Zielgewicht und zwei isolierte Punkte tatsächlich im Browser gezeichnet: **3 zusätzliche Pixelvergleiche**. Ausschließlich Arbeitsspeicher-Testdaten, keine historischen Ziele in der Demo oder Datenbank erzeugt.                                                                                                                                                                                |
| Demo-Erhalt                                         | Vollständigen über den Service geladenen Messungs-/Versions-/Einstellungsdatensatz vor/nach dem Demo-Browsertest verglichen: identisch. Kein Reset, keine Änderung des Demo-Passworts.                                                                                                                                                                                                                                   |
| Formatprüfung, Typecheck, Lint, Build, CSP          | Bestanden. Build: JavaScript **822,21 kB**, gzip **240,67 kB**; bestehende Größenwarnung bleibt. Keine Bundle-Optimierung.                                                                                                                                                                                                                                                                                               |

Die erfolgreiche Testausführung ersetzt die erneute Nutzerabnahme nicht. Responsive Prüfungen liefen mit lokalem Chrome in angepassten CSS-Breiten, nicht auf echten iPhones/iPads. Die Diagramm-Pixeltests prüfen tatsächliches Zeichnen, keine medizinische Aussage oder vollständige Wahrnehmungs-/Kontrastvalidierung. Der bestehende Analyse-Browsertest prüft auch andere Zeiträume; die detaillierten Pixelvergleiche beziehen sich auf das 90-Tage-Demo-Fenster. Keine Cloud- oder Anbieterabfragen.

## Screenshots und Wiederholung

Ignorierte lokale Aufnahmen unter `v2-app/qa-screenshots/body-review/`:

- `before-koerper-{390|768|1440}-{light|dark}.png`
- `after-koerper-{390|768|1440}-{light|dark}.png`
- `before-dashboard-{390|768|1440}-{light|dark}.png`
- `after-dashboard-{390|768|1440}-{light|dark}.png`
- `after-historical-fixture.png`

Insgesamt 25 Vorher-/Nachher-/Fixture-Aufnahmen. Vorher-Aufnahmen wurden vor den Korrekturen erstellt; nicht mit dem neuen Code überschreiben. Bildlich geprüft wurden insbesondere Körper 390 Light/768 Dark und Dashboard 390 Dark/1440 Dark sowie die vorherige Desktop-Körperansicht. Die feste mobile Navigation erscheint bei langen Vollseitenaufnahmen innerhalb des Bilds; dies ist keine zusätzliche Navigation im Seiteninhalt.

Zusätzlich wurden die bestehenden ignorierten Browser-QA-Aufnahmen unter `body/`, `body-analytics/`, `routines/` sowie direkt unter `qa-screenshots/` (Dashboard/Einstellungen) erneuert. Der Demo-Prüfbericht unter `node_modules/.tmp/body-review-after.json` enthält nur numerische/stylebezogene Prüfmetadaten, keine Sitzungen oder Passwörter.

Aus `v2-app` bei laufender lokaler Supabase-Instanz:

```powershell
npm.cmd test
npm.cmd run db:test
npm.cmd run test:routines
npm.cmd run test:service
npm.cmd run test:integration
npm.cmd run test:body
npm.cmd run test:body:analytics
node supabase/tests/replay-permissions.mjs
npm.cmd run test:recovery
node supabase/tests/routine-ui.mjs
node supabase/tests/shell-viewport.mjs
npm.cmd run test:body:browser
npm.cmd run test:body:analytics:browser
node supabase/tests/body-review.mjs after
npm.cmd run format:check
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run build
npm.cmd run test:hosting
```

Browserprüfungen nacheinander ausführen (Port 5173). Die neue Demo-Prüfung benötigt die vorhandene ignorierte `.tmp/local-body-demo.json`, das bestehende lokale Demo-Konto und dessen ausreichend aktuelle Messbasis. Sie liest lokale CLI-Schlüssel nur im Arbeitsspeicher; die administrative Berechtigung dient ausschließlich einem lokalen synthetischen Anmeldelink. Körperdaten werden über die normale öffentliche API mit Benutzer-RLS gelesen. Ein normaler SDK-Login stellt die Browsersitzung her, ohne ein Passwort zu ändern. Keine Zugangsdaten, Links mit Tokens, HAR-Dateien oder Traces werden gespeichert. Die historische Fixture wird nur vom Test geladen und gehört nicht zum ausgelieferten App-Einstiegspunkt.

## Erneute manuelle Abnahme

1. Docker Desktop und gegebenenfalls den bestehenden lokalen Supabase-Stack starten. **Kein Reset** und keine neue Migration erforderlich.
2. In `v2-app` starten: `npm.cmd run dev -- --host 127.0.0.1 --port 5173 --strictPort`. Kein Cloud-Modus. `http://127.0.0.1:5173` öffnen und mit dem unveränderten lokalen Demo-Konto und deinem selbst vergebenen Passwort anmelden. Kontohinweise: [local-body-demo.md](local-body-demo.md).
3. Dashboard: letztes Gewicht, 7-Tage-Trend, beschriftete Veränderung und befüllte Gewichtsentwicklung prüfen. „Beispieldaten ansehen“ bleibt ein ausdrücklich getrennter Modus.
4. Körperentwicklung: Standardzeitraum 90 Tage und Standard-Messfenster verwenden. Am Prüftag 03.12.2026 sind gerundet 82,23 kg letztes Gewicht, 82,09 kg 7-Tage-Trend und 26,15 % synthetischer Zielfortschritt zu erwarten. Spätere aktuelle Fenster verändern diese Referenzen.
5. „Datenreihen & Erläuterungen“ öffnen: alle sechs Schalter einzeln bedienen. Petrol/Mint kräftig = 7 Tage, kontrastreich gestrichelt = 30 Tage, grau = Messpunkte. Der 30-Tage-Trend liegt bei etwa 81,86 kg am genannten Prüftag. Zielgewicht = Raute, erst bekannter einzelner Zielpfadtag = Kreis. Sichtbare Zielwerte sind Teil der gemeinsamen Skala; zum genaueren Betrachten der Messschwankung Zielreihen vorübergehend ausschalten.
6. Einen Zeitraum vor dem Speichern des Ziels wählen: keine rückwirkend erzeugte Zielhistorie erwarten. Die getrennte historische Test-Fixture ist keine Vorschau historischer Ziele des Demo-Kontos.
7. Mit Tab/Pfeiltasten bzw. Touch Messpunkte prüfen; Filter und alle Details öffnen. Smartphone-/Tablet-/Desktop-Breite sowie Light/Dark vergleichen. Erfassung, Historie und Einstellungen bleiben verfügbar.
8. Korrektur/Löschung nur in einem separaten synthetischen Konto testen, um die Demo unverändert zu bewahren. Danach zum Dashboard zurückkehren: aktualisierte Daten. Mit zweitem Konto keine fremden Werte. Browserfokus lädt auch Änderungen anderer Sitzungen neu; keine Echtzeitgarantie.
9. Ergebnis der erneuten Abnahme mitteilen. Modul 1.3, Cloud-Änderungen und Deployment bleiben gesperrt.

Offen bleiben globale Designwünsche aus `UI_BACKLOG.md`, die bekannte Docker-Netzwerkgrenze sowie produktive Datenschutz-/Sicherheitsfreigabe, E-Mail-Zustellung und Backup/Wiederherstellung. Kein neuer technischer Blocker für diese lokale Korrektur festgestellt.
