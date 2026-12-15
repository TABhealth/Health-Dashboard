# Health OS 2027 – Roadmap

## 15.12.2026 · Modul 6 – Mobilität & Haltung

[Migration 67](DATABASE.md) im V2-Projekt angewendet und Berechtigungen geprüft. Veröffentlichung über `health-os-v2` auf [Mobilität & Haltung](https://health-os-v2.vercel.app/mobilitaet). Die abschließende lokale Regression einschließlich des separat ausgeführten Importdiensttests bestand vollständig.

Am 15.12.2026 manuell abgenommen. Fünf Reiter mit zwölf Bibliotheksübungen, eigenen Übungen, wiederverwendbaren Programmen, geführtem Training, korrigierbarer Historie und sechs Wochen Statistik. Die [automatische Zuordnung](ROUTINE_ENGINE.md) gilt für Dashboard, Mein Tag und Wochenplan. Die Dashboard-Zeile wurde nach der Abnahme an die übrigen Routinen angeglichen. Der Browserablauf prüft beide Checkboxzustände, den Schutz vor doppelter Bestätigung und den Modulzugang.

Die Dauer eines Schritts umfasst alle angegebenen Wiederholungen. Pausen, Wartezeiten und übersprungene Schritte zählen nicht zur Trainingsdauer. Der Starttag zählt in der Profilzeitzone. Ein laufendes Training bleibt bis zum Abschluss im geöffneten Reiter, ohne Wiederherstellung nach Neuladen. Erst „Training speichern“ bestätigt die Einheit.

Lokale Prüfung mit synthetischen Konten bestanden. 494 Datenbanktests, 232 Frontend- und Unit-Tests, 67 Migrationen im zurückgerollten Rechteprüflauf. API-Tests für Nutzertrennung und gleichzeitiges Speichern/Löschen. Browserprüfung mit 390, 768 und 1440 CSS-Pixeln in beiden Farbmodi einschließlich Tastatur, Touch-Emulation, Überlauf, Diagrammen und erneutem Laden nach simuliertem Fehler. Ein verspäteter Dashboard-Abruf bei Abmeldung wurde korrigiert und erneut geprüft. Bestehende Service-, Browser-, Import-, Offline-, Auth- und Recovery-Prüfungen bestanden. Der zunächst im Parallelbetrieb fehlgeschlagene Importdiensttest bestand isoliert einschließlich Bestandsvergleich. Format, Typprüfung, Lint, Build und Hostingprüfung bestanden. Die bekannte Größenwarnung bleibt bestehen.

## 15.12.2026 · Modul 5 und Routinen

- [Migration 66](DATABASE.md) im V2-Projekt angewendet und Berechtigungen geprüft. Gemeinsame Veröffentlichung der abgenommenen Ansichten über `health-os-v2` auf [Health OS](https://health-os-v2.vercel.app). Funktionsprüfungen ausschließlich lokal mit synthetischen Konten.

- Modul 4 durch den Nutzer funktional abgenommen. HOS-01, HOS-02 und HOS-03 funktionieren auf dem iPhone. Die Synchronisierung bleibt bewusst manuell.
- Supplements mit Tagesliste, nachträglichen Korrekturen, versionierten Plänen, Kalender, Quoten und Dosierungsverlauf. Der Nenner umfasst alle vorgesehenen Einnahmen bis einschließlich heute. Fehlende und ausdrücklich ausgelassene Einträge sind getrennt ausgewiesen. Tage ohne Plan zählen nicht. Nach einem Eintrag für heute beginnt die nächste Änderung frühestens morgen.
- [Routinen](ROUTINE_ENGINE.md) mit Gruppierung, Regeldialog, Tagescheckliste, Wochenplan, Modulzugängen und Dashboardaktionen. Supplements, Routinenverwaltung, Mein Tag und Wochenplan am 15.12.2026 gemeinsam manuell abgenommen. Keine Änderung der Apple-Health-Automatisierung.

Lokale Prüfung mit synthetischen Konten bestanden. 478 Datenbanktests, 229 Frontend- und Unit-Tests, 66 Migrationen im zurückgerollten Testlauf unter restriktiven Standardrechten. Getrennte API-Tests für konkurrierende Einnahmen und Planänderungen, Nutzertrennung und Schreibsperren. Browserabläufe bei 390, 768 und 1440 CSS-Pixeln in beiden Farbmodi einschließlich Kalender, Rücknahme, Wochenzielkorrektur und Dashboard. Bestehende Service-, Import-, Auth-, Wiederherstellungs- und Offline-Prüfungen sowie Format, Typprüfung, Lint, Build und CSP erfolgreich. Die bestehende Größenwarnung beim Build bleibt offen.

## 14.12.2026 · Gemeinsame Freigabe für HOS-01 und Krafttraining

- HOS-02 und HOS-03 auf dem iPhone vom Nutzer bestätigt. HOS-01 bereinigt uneindeutig formatierte Quellenlisten innerhalb eines Tagesaggregats. [Wiederholungsimport und Grenzen](HEALTH_AUTO_EXPORT.md).
- Krafttraining → Historie → Bearbeiten für Datum, Minuten, Sekunden, optionalen Verbrauch und bestätigtes Löschen. [Migration 63](DATABASE.md). Diagramme mit direkt beschrifteten Lasten, Volumen und Satzanzahlen, Bestlast oder geschätztem 1RM und horizontalem Scrollen bei langen Reihen.
- Manuelle Krafttrainingsabnahme erfolgreich. Gewünschte Entkopplung der Vorlagen umgesetzt. [Migrationen 64 und 65](DATABASE.md) übernehmen bestehende Vorlagen und schützen sie mit RLS und MFA. Veröffentlichung freigegeben, keine weitere lokale Abnahme erforderlich.

V2 am 14.12.2026 · Migrationen 63–65 angewendet, RLS, restriktive MFA-Richtlinien und Funktionsrechte anhand der Metadaten bestätigt. Importfunktion Version 11 aktiv. Keine produktiven Testimporte. Den Webstand über die Commit-ID des freigegebenen Branches und die Vercel-Domain prüfen.

Lokaler Abschlussstand mit synthetischen Konten am 14.12.2026

- 463 Datenbanktests und 226 Frontend- und Unit-Tests bestanden. Übernahme einer synthetischen Altvorlage mit anschließendem Löschen und Neustart separat in einer zurückgerollten Transaktion geprüft. Browserstart nach Löschung mit neun vorbereiteten Sätzen bestanden. Format, Lint, Typecheck und Build bestanden.
- Beide lokalen Importwege (HTTPS und Edge Function) bestanden. Stehstunden neu, unverändert und korrigiert, getrennte Gerätesummen, HOS-02/03 und 36 Apple-Health-Browseransichten geprüft.
- Krafttraining im Browser mit 30 synthetischen Folgeeinheiten, 390/430/768/1440 CSS-Pixeln und beiden Farbmodi geprüft. Korrektur, leere kcal, Löschabbruch und Löschung, neuer Rekordstand, Dashboard, Vorlagen und Offline-Neustart bestanden. Später unabhängig gesetzter Routinenabschluss bleibt im Datenbanktest erhalten.
- Lokale Service-, Parallel-, Browser-, Wiederherstellungs- und Anmeldetests bestanden. Der frühere MFA-Abbruch beim zweiten Anmelden war nicht reproduzierbar. Zwei erfolgreiche Läufe mit getrennter Diagnose für Verifizierung, Sitzung und Profil. Keine Codes oder Antwortinhalte protokolliert.
- Alle 65 Migrationen unter restriktiven Rechten im zurückgerollten Testlauf bestanden. Den Schema-Test getrennt von Browser- und Importtests starten. Paralleler Zugriff führte zu einem Deadlock. Die getrennten Wiederholungen bestanden.

## Apple Health · 14.12.2026

Gemeinsame V2-Freigabe für HOS-01 und HOS-03 mit Quellenbindung pro Trainings-ID, messwertbezogenen Tagesdiagnosen und Teilimporten. Migrationen 61 und 62 auf V2 angewendet. RLS, Zugriffsrechte und Übereinstimmung der sechs geprüften Importfunktionen mit dem damaligen lokalen Stand bestätigt. Die Freigabe umfasst Importverwaltung und Edge Function.

Importverwaltung grafisch abgenommen. Migration 60, Edge Function und Anzeige für Sammeldiagnosen und kontrollierte Teilimporte sind auf V2 veröffentlicht. Die Reaktion der iPhone-App auf HTTP 207 ist noch nicht separat bestätigt. [Einrichtung, Prüfregeln und Grenzen](HEALTH_AUTO_EXPORT.md).

## 13.12.2026 – V2-Produktivumstellung

Bestehendes Projekt auf persönlichen Betrieb umgestellt. [Sicherung und Bereinigung](CLOUD_DEPLOYMENT.md) abgeschlossen, keine Testkonten in der Cloud. Nächste Schritte sind persönliche Kontoeinrichtung, MFA, E-Mail-Wiederherstellung und erst nach weiterer Freigabe der [Ein-Tages-Pilot](HEALTH_AUTO_EXPORT.md#produktive-teilfreigabe). Frühere Planungsstände darunter sind historisch.

**13.12.2026 – [verbindlicher Produktionswechsel](CLOUD_DEPLOYMENT.md) lokal vorbereitet.** Entwicklung und synthetische Tests ausschließlich lokal. Das bestehende V2-Projekt ist für Produktion reserviert. Frühere Cloud-Testanleitungen sind historisch. Keine Freigabe für echte Daten.

## 13. Dezember 2026 – vereinfachter Betrieb

[Manuelle Sicherung](SECURITY_OPERATIONS.md) alle 3–7 Tage, fünf geprüfte Stände. Externe Monatskopie empfohlen, Zeitsteuerung optional. [Persönliches Konto und Schritte-Pilot](HEALTH_AUTO_EXPORT.md#produktive-teilfreigabe) vorbereitet. Vor einer Übertragung bleiben Zielumgebung und ausdrückliche Freigabe offen.

## 12. Dezember 2026 – Sicherheit vor Gerätebetrieb

Sicherheitspaket lokal und im V2-Testprojekt geprüft. 53 Migrationen, geschützte Importfunktion, TOTP mit administrativer Notfallprobe, isolierte Wiederherstellung einschließlich einer privaten Testdatei, bereinigte Sicherung und Cloud-Protokollstichprobe. 207 Frontendtests, 345 Datenbanktests sowie die früher zurückgestellten lokalen Mock-Import-, Browser- und OAuth-Prüfungen bestanden. [Betrieb, Windows-Aufgabe und Grenzen](SECURITY_OPERATIONS.md) · [iPhone-Pilot](HEALTH_AUTO_EXPORT.md). Echte Daten, Geräteautomation und produktive Freigabe bleiben gesperrt.

**Umfang verbindlich geändert.** Die direkte Withings-API entfällt dauerhaft. Kein Verbindungsdialog, keine Weiterentwicklung, keine Aktivierung und keine eigene Sicherheitsabnahme. Deaktivierter Altcode bleibt erhalten. Ausschließlich Withings → Apple Health → Health Auto Export ist vorgesehen. Frühere Erwähnungen sind historische Projektstände und keine Aufgaben.

## Frühere Modulstände

## Körpermodul: im synthetischen Cloud-Testbetrieb veröffentlicht

Am 5. Dezember 2026 nach lokaler Gesamtabnahme mit Anwendungscommit `7a41ea7` erfolgreich auf https://health-os-v2.vercel.app veröffentlicht. 188 Frontend-/Unit- und 285 DB-/RLS-Tests sowie sämtliche lokalen Integrations-/Browserregressionen bestanden. Alle elf freigegebenen Migrationen einschließlich privatem Fotobucket im V2-Testprojekt angewendet; 36 Cloud-Migrationen und effektive Sicherheitsgrenzen bestätigt. Echte Cloud-API-/React-/Storage-Abnahme mit zwei neuen synthetischen Konten bestanden, eigene Testkonten und Daten anschließend vollständig entfernt und Bereinigung lesend geprüft. Withings bleibt inaktiv; keine Edge- oder Scheduler-Bereitstellung. V1 und main unverändert. Keine produktive Freigabe; Cloud-E-Mail-Zustellung, Backups/Restore und produktive Sicherheitsabnahme bleiben offen. [Deployment und Nachweise](CLOUD_TEST_DEPLOYMENT.md)

## Körpermaße und Fortschrittsfotos lokal abgenommen

Module 1.4 und 1.5 ergänzen den Körperbereich um seitengenaue Messpunkte, Verlauf, Monatsroutine und eine private Monatsgalerie mit Vergleich. Der Nutzer bestätigte am 5. Dezember 2026 die manuelle Gesamtabnahme mit 8/8 bestandenen Prüfungen. Abschließend wurden Verbindungslinien und das Schließen der Messwertanzeige im Umfangsdiagramm sowie die chronologische Links-rechts-Anordnung im Fotovergleich gezielt korrigiert und getestet. Keine Cloud-Änderung; Withings bleibt zurückgestellt. [Abnahme und technische Grenzen](v2-app/docs/body-tape-photos.md)

**Modul 1.2 einschließlich 1.2.1 manuell abgenommen (3. Dezember 2026):** Nutzer bestätigt **13/13 bestandene erneute Prüfungen**; Modul 1.1 bleibt mit **24/24** abgenommen. Vorherige 26/29-Prüfung und darunterstehende Hinweise auf ausstehende Abnahme sind historische Zwischenstände. Bestehende Basis: 28 lokale Migrationen, 178 bestandene DB-/RLS- und 114 Frontend-/Unit-Tests. Diese manuelle Freigabe ist keine Freigabe für echte Gesundheitsdaten oder ein Cloud-Deployment des Körpermoduls.

**Ergänzung Modul 1.2.1 – minimale Oberflächentexte:** Im Körpermodul dauerhaft sichtbare Beschreibungen, redundante Beschriftungen und allgemeine Bedienungsabsätze reduziert. Fachinformationen über beschriftete native Info-Details auf Abruf; kontextbezogene Datenlücken-, Fehler- und Zielentfernungswarnungen erhalten. Designsystem-Regeln für alle zukünftigen Module verbindlich dokumentiert, bestehende andere Module bleiben der späteren globalen Überarbeitung vorbehalten. **114 Frontend-/Unit-Tests**, 178 DB-Tests und bestehende lokale Integrations-/Recovery-/Browserregressionen bestanden. Enter/Escape/Fokus/Touch, sechs responsive Theme-/Breitenkombinationen und 36 Diagramm-Pixelvergleiche erneut geprüft. 13 zusätzliche Aufnahmen `body-review/minimal-*`; vorhandene Demo unverändert. Keine fachliche Änderung, Migration, Cloud-Aktion oder Bereitstellung. Wartet weiterhin auf erneute Nutzerabnahme; Modul 1.3 gesperrt.

**Modul 1.2.1 lokal zur erneuten manuellen Abnahme (3. Dezember 2026):** Nutzerabnahme von Modul 1.2: **26/29 bestanden**, keine endgültige Freigabe. Leeren Dashboard-Platzhalter durch tatsächliche Gewichtsentwicklung ersetzt; gemeinsamer benutzergebundener Datenabruf, Profilzeitzone, Trendgleichheit und Aktualisierung geprüft. 7-Tage-Trend war lokal bereits vorhanden, jetzt deutlicher; 30-Tage-Trend standardmäßig sichtbar. Ziel-Einzelmarker und Erklärung des jüngst gespeicherten Ziels ergänzt; isolierte SVG-Punkte korrigiert. Körperübersicht gezielt verdichtet, Funktionen erhalten. **112 Frontend-/Unit- und 178 Datenbanktests**, bestehende Parallel-/Service-/Auth-/Recovery-/Browserprüfungen, Format, Typecheck, Lint, Build und CSP bestanden. Befüllte Demo bei 390/768/1440 px in Light/Dark geprüft, 36 Reihen-Pixelvergleiche und drei historische Fixture-Prüfungen bestanden. 25 Vorher-/Nachher-/Fixture-Screenshots; bestehende Demo-Messdaten unverändert. Keine Migration, Abhängigkeit, Cloud-Änderung, Deployment oder Commit/Push. Bericht: [body-1.2.1-review.md](v2-app/docs/body-1.2.1-review.md). **Wartet auf erneute Nutzerabnahme; Modul 1.3 nicht beginnen.** Globale UI-Wünsche und produktive Sicherheits-/E-Mail-/Backup-/Restore-Freigaben bleiben offen. Ältere Stände darunter sind historisch.

**Modul 1.2 lokal zur manuellen Abnahme:** Körper-Dashboard mit deterministischer Tagesauswahl, konfigurierbarem Ansichts-Messfenster, kalenderbasierten 7-/30-Tage-Trends, allen Messwertdiagrammen/BMI, Zeitraum- und Reihenauswahl, historischen Zielpfaden, bedingter Prognose, Statistik, Monatsvergleich und Datenqualität implementiert. Kompakter Dashboard-Trend; keine neue Bibliothek oder Migration. 178 Datenbanktests unverändert und 103 Frontend-/Unit-Tests (vorher 68) bestanden; sämtliche bestehenden lokalen Integrations-, Recovery- und Browserprüfungen sowie neue API-/Analyse-Browsertests bestanden. 540 echte synthetische API-Messungen bestätigen vollständige Paginierung; 24 neue Analyse-Screenshots bei 390/768/1440 px in Light/Dark. Formatierung, Typecheck, Lint, Build und CSP-Check bestanden. Lokal 28 Migrationen, Cloud unverändert 25; kein Deployment, Commit oder Push. Regeln, Grenzen und manueller Praxistest: [BODY_ANALYTICS.md](BODY_ANALYTICS.md). Modul 1.3, echte Gesundheitsdaten und produktive Sicherheitsfreigabe bleiben gesperrt.

**Modul 1.1 manuell abgenommen:** Der Nutzer bestätigt 24/24 bestandene lokale Prüfungen einschließlich Erfassung, Historie, Berechnungen, Bedienung, Integration und Nutzertrennung. Modul 1.2 ist zur lokalen Entwicklung freigegeben. Die folgenden älteren Abnahmestände bleiben als Historie erhalten. Keine Freigabe für echte Gesundheitsdaten, Cloud-Migrationen, Deployment oder Modul 1.3.

**Modul 1.1 lokal zur manuellen Abnahme:** Körpermesswerte mit elf unterstützten Typen, manueller Erfassung, nachvollziehbarer Korrektur/Löschung, Historie, versionierter Körpergröße und Gewichtszielen sowie berechnetem BMI implementiert. Körperübersicht, zentrale Schnelleingabe und bestehende Dashboard-Gewichtskarte angebunden. Drei neue lokale Migrationen, insgesamt 28; Cloud unverändert bei 25. 178 Datenbanktests und 68 Frontend-/Unit-Tests sowie lokale Body-/Routine-/Auth-/Recovery-/Browserprüfungen bestanden. 25 Body-QA-Screenshots bei 390/768/1440 px in Light/Dark. Keine Cloud-Migration, kein Deployment, kein Commit/Push. Modul 1.2 sowie echte Gesundheitsdaten bleiben ohne Freigabe gesperrt. Anleitung, Grenzen und Testnachweise: [BODY_MODULE.md](BODY_MODULE.md). Offene produktive Sicherheits-, E-Mail-, Backup- und Wiederherstellungsthemen bleiben erhalten.

**Infrastrukturphase für den Cloud-Testbetrieb abgeschlossen (2. Dezember 2026):** Der Nutzer bestätigt den erfolgreichen manuellen Praxistest auf Windows-PC, iPhone und iPad: Anmeldung, Darstellung, Routineverwaltung und geräteübergreifende Datensynchronisierung funktionieren. Cloud-Test unter https://health-os-v2.vercel.app, Anwendungscommit `7a5e962`, ausschließlich synthetische Daten. Kleinere optische Verbesserungen an überladenen Übersichten und einzelnen Boxen sind in [UI_BACKLOG.md](UI_BACKLOG.md) vorgemerkt; keine Umsetzung in diesem Auftrag. Automatische Git-Deployments bleiben deaktiviert. Produktive Sicherheits-/Datenschutzfreigabe, vollständige E-Mail-Zustellung, verifizierte Datensicherung und ein isolierter Wiederherstellungsnachweis bleiben offen. Echte Gesundheitsdaten sind nicht freigegeben. Abnahme und offene Nachweise: [CLOUD_TEST_DEPLOYMENT.md](CLOUD_TEST_DEPLOYMENT.md). Ältere Zwischenstände darunter sind historisch; der ursprüngliche Funktionsumfang bleibt erhalten.

**Cloud Teil 2B.2 abgeschlossen:** Alle 25 Migrationen im freigegebenen V2-Cloud-Testprojekt angewendet. Tatsächlicher Schema-/Rechtevergleich mit lokal und Cloud-Sicherheitstests mit genau zwei synthetischen Konten bestanden, einschließlich atomarer Einstellungen, Nutzertrennung, paralleler unabhängiger Sitzungen, Wochenzielen und Mehrfachpausen. Lokale React-App mit Cloud-Backend im echten Browser angemeldet, geschützte Einstellungen und Sitzungswiederherstellung geprüft. 45 Frontendtests, Formatprüfung, Typecheck, Lint und Build bestanden. Getrennte ignorierte Cloud-Test-Konfiguration vorhanden; `.env.local` unverändert. Cloud-E-Mail-/Recovery-Test und spätere Hosting-/Headerprüfungen bleiben offen. Vercel-Deployment wartet auf ausdrückliche Freigabe; echte Gesundheitsdaten bleiben gesperrt. Details: [CLOUD_PROJECT_REVIEW.md](CLOUD_PROJECT_REVIEW.md), [CLOUD_DEPLOYMENT.md](CLOUD_DEPLOYMENT.md). Ältere Zwischenstände unten sind historisch.

**Cloud Teil 2B.1:** Neue Berechtigungsmigration lokal umgesetzt, vollständiger Neuaufbau aller 25 Migrationen und Wiederholung mit restriktiven Defaults erfolgreich. Cloud-Dry-Run plant alle 25; Cloud-Anwendungstabellen, Migrationshistorie und Auth-Benutzer bleiben leer. Tatsächliche Anwendung wartet auf ausdrückliche Freigabe und Cloud-Rechteprüfung. Details: [CLOUD_PROJECT_REVIEW.md](CLOUD_PROJECT_REVIEW.md).

**Cloud-Bereitstellung Teil 1 vorbereitet:** Explizite Umgebungswahl, V1-Sperre, getrennte Sitzungen und öffentliche Schlüsselprüfung implementiert; Vercel-Konfiguration und anfängerfreundliche Anleitung erstellt. Lokale Regressionstests bestanden. Cloud-Migrationen, Auth-Konfiguration, Hosting-Header und Cloud-RLS sind noch nicht tatsächlich geprüft. Nächster Schritt erst nach ausdrücklicher Freigabe zur Verbindung mit einem neuen V2-Cloud-Testprojekt. Siehe [CLOUD_DEPLOYMENT.md](CLOUD_DEPLOYMENT.md).

**Abschließender UI-Feinschliff zur Abnahme:** Dashboard-Dopplungen entfernt, kompakte Wochenleiste, bedarfsgesteuerte Formulare und Aktionsmenüs sowie konsistente Kategorieauswahl umgesetzt. Vollständiger lokaler Neuaufbau aller 24 Migrationen einschließlich Mehrfachpausen erfolgreich. Alle bisherigen Tests danach bestanden; aktuelle Screenshots leerer und befüllter Konten liegen vor. Cloud-Bereitstellung wartet weiter auf ausdrückliche Freigabe.

**Routine-Oberfläche zur manuellen Abnahme:** Atomare Mehrfachpausen, deutsche Bezeichnungen, Dashboard-Wochenübersicht und Konflikt-/Kontowechselprüfungen ergänzt. 132 Datenbanktests, 41 Frontend-/Unit-Tests und sämtliche vorhandenen Integrationstests bestanden. Erweiterte echte Browserprüfungen und Screenshots aller Routine-Seiten liegen vor. Frühere offene Hinweise darunter werden durch diesen Stand ersetzt. Cloud-Bereitstellung wartet auf ausdrückliche Freigabe. Details: [ROUTINE_ENGINE.md](ROUTINE_ENGINE.md).

**Funktionale Routine-Oberfläche: in Arbeit.** Tages-/Wochenansicht, Verwaltung und Dashboardzusammenfassung sind eingebunden und grundlegende Abläufe im echten lokalen Browser geprüft. Mehrfachpausen, vollständige deutsche Regelbeschreibungen, kompakte Dashboard-Wochenauswertung und ergänzende UI-Regressionstests fehlen noch. Keine Freigabe zur Cloud-Vorbereitung aus diesem Zwischenstand ableiten. Details: [ROUTINE_ENGINE.md](ROUTINE_ENGINE.md).

**Teil 2D zur Abnahme:** Lokaler Neuaufbau, Migrationen und sämtliche vorhandenen Testgruppen erfolgreich geprüft. Die funktionale Benutzeroberfläche wartet auf Freigabe. Die Docker-Portfreigabe bleibt ein Blocker für echte Gesundheitsdaten. Details: [LOCAL_QA.md](LOCAL_QA.md).

**Routine Engine Teil 2C zur Abnahme:** Vollständige Tages-/Wochenpläne, verschobene Aktivitäten, tatsächliche Wochenzielerfassungen und Fortschrittsdaten sind über den Service verfügbar und lokal integriert getestet. Die darunterstehenden älteren Zwischenstände sind damit überholt. Teil 2D wartet auf Freigabe; kein vollständiger Reset wurde ausgeführt.

**Routine Engine Teil 2C: in Arbeit.** Atomare Routineanlage, grundlegende Servicevorgänge und unabhängige Fortschrittsberechnung sind lokal getestet. Vollständiges Laden und Zusammenführen von Tages-/Wochenplänen einschließlich Verschiebungen und Statushistorie sowie flexible Wochenziele über den Service stehen noch aus. Teil 2D ist noch nicht freigegeben. Siehe [ROUTINE_ENGINE.md](ROUTINE_ENGINE.md).

**Routine Engine Teil 2B:** Zukünftige Ausnahmen besitzen eine Revisionshistorie. Historische Kalenderdaten werden durch kontrollierte Sperren geschützt; rückwirkende Ausnahmen sowie Zeitzonen- und Wochenbeginnwechsel nach Routinenanlage sind vorläufig nicht möglich. Teil 2C wartet auf Freigabe. Siehe [ROUTINE_ENGINE.md](ROUTINE_ENGINE.md).

## Planungsannahmen

Die Roadmap beschreibt einen Dezember-2026-Plan mit rund **3 Stunden pro Tag** (ca. 93 Stunden). Sie ist ein Lern- und Priorisierungsplan, keine Zusage für Produktionsbetrieb. V1 bleibt erhalten, gearbeitet wird auf `health-os-v2`. Vor jeder kosten- oder kontorelevanten Entscheidung werden Supabase-Free-Limits und aktuelle Anbieterbedingungen geprüft.

## Prioritäten

| Priorität | Lieferumfang                                                      |
| --------- | ----------------------------------------------------------------- |
| P0        | Sicherheit, Auth, RLS, Migrationen, V1-Schutz, keine Secrets      |
| P1        | tägliche Erfassung, Dashboard, Wochenreview, PWA-Grundlage        |
| P2        | alle 16 Module als sinnvoller Kern, private Ziele, Import-Entwurf |
| P3        | externe Integrationen, erweiterte Charts, Automatisierung         |

## Wochenplan

| Zeitraum    | Ziel                            | Ergebnis / Abnahme                                                                           |
| ----------- | ------------------------------- | -------------------------------------------------------------------------------------------- |
| 1.–3. Dez   | Grundlagen und Schutz           | Repo geprüft, Branch bestätigt, `.gitignore`/Beispiel-Env vorhanden, V1 nicht verändert      |
| 4.–7. Dez   | Architektur und UI-Skelett      | React/TS/Vite-Struktur, Routen, Design-Tokens, responsive leere Ansichten                    |
| 8.–11. Dez  | Supabase-Entwurf                | reviewte Erst-Migration lokal/Preview, Auth-Fluss, RLS-Testmatrix; noch kein Produktionslauf |
| 12.–15. Dez | Tageskern                       | Einstellungen, Tageslog, Schlaf/Befinden/Gewohnheiten, Validierung und Fehlerzustände        |
| 16.–19. Dez | Ernährung und Bewegung          | Mahlzeiten/Nährwerte, Hydration, Training, Aktivität; Einheiten und Constraints getestet     |
| 20.–22. Dez | restliche Module                | Fokus, Journal, Prävention, Supplement-Check, Experimente, Datenqualität                     |
| 23.–25. Dez | Dashboard und Review            | Trends, Wochenansicht, Vollständigkeit; keine medizinischen Aussagen                         |
| 26.–27. Dez | PWA, Zeitzonen, Offline-Grenzen | installierbare App-Shell, DST-/Zeitzonentests, klarer Offline-Status                         |
| 28.–29. Dez | Datenschutz und Stabilisierung  | RLS/Storage-Negativtests, Import-Dedupe-Entwurf, Accessibility-/Mobilcheck                   |
| 30.–31. Dez | Abnahme und Dokumentation       | Testprotokoll, bekannte Grenzen, sichere Commit-/Release-Checkliste                          |

## Tagesablauf (3h-Rahmen)

1. 15 Min: Ziel und Akzeptanzkriterium lesen.
2. 120 Min: eine kleine, vertikale Änderung umsetzen.
3. 30 Min: Tests und Gegenprobe mit synthetischen Daten.
4. 15 Min: Dokumentation, Git-Status und nächster Schritt.

Ist eine Aufgabe größer, wird sie geteilt statt Sicherheit oder Tests zu überspringen.

## MVP-Abnahme am 31. Dezember

- V1 und Standardbranch sind unverändert; V2 ist nachvollziehbar getrennt.
- Anmeldung funktioniert in einer Test-/Preview-Umgebung; unauthentifizierte Nutzer sehen keine privaten Daten.
- Die 16 Module sind mindestens als begrenzter Kern oder klar als geplante Ansicht gekennzeichnet; kein vorgetäuschtes Feature.
- Ein Nutzer kann private Einstellungen, Tagesdaten, Ernährung/Trinken, Bewegung, Schlaf und Wochenreview erfassen bzw. einsehen.
- RLS-Tests beweisen, dass Nutzer A weder Daten noch Storage von Nutzer B lesen oder ändern kann.
- Keine Secrets, Exporte, Gesundheitsdaten oder echten Testkonten im Git-Verlauf.
- PWA-App-Shell lässt sich installieren; Offline- und Sync-Grenzen werden transparent gezeigt.
- Migrationen, Tests und bekannte Einschränkungen sind dokumentiert.

## Später prüfen (P3)

Wearables, Health-APIs, CSV-Import, Benachrichtigungen, Foto-/Beleg-Uploads, Datenexport, KI-gestützte Zusammenfassungen und Multi-Device-Sync. Für jede Option sind Datenschutz, Kosten, Anbieterzugang, Rate Limits, RLS-Auswirkung und Rückfall auf manuelle Eingabe vor Umsetzung zu bewerten.

## Stop-Kriterien

Keine produktive DB-Migration, kein Deployment und keine echte Gesundheitsdaten-Eingabe, solange RLS-Tests, Secrets-Check oder Review fehlen. Bei Sicherheitszweifel: stoppen, dokumentieren, kleineren sicheren Schritt wählen.

## Entwicklungsstatus – 30. November 2026

Der erste sichere V2-Grundschritt ist vorbereitet: Die neue React-/TypeScript-/Vite-Anwendung liegt
getrennt in `v2-app`, damit die vorhandene V1-Anwendung im Projektstamm unverändert bleibt.
Tailwind CSS, ESLint, Prettier, Vitest und React Testing Library sind lokal konfiguriert. Die
Grundhülle enthält Start-, Status- und Fehlerseite, ein responsives Layout sowie einen initialen
Komponententest.

Noch nicht umgesetzt und bewusst nicht vorgetäuscht: Supabase-Verbindung, Authentifizierung,
Migrationen, RLS-Policies, Gesundheitsmodule, lokale Datenspeicherung, PWA/Offline-Verhalten,
Deployment und externe Integrationen. Die nächste Phase bleibt der reviewte Datenbankentwurf mit
synthetischen RLS-Negativtests in einer lokalen oder Preview-Umgebung.

## Entwicklungsstatus – 1. Dezember 2026

Routine Engine Teil 1: Das lokale Datenbankfundament, RLS und synthetische Datenbanktests sind
vorbereitet. Eine Routine-Oberfläche, Terminberechnung, Wochenfortschritt und automatische
Erfüllung fehlen noch; die offenen Integritätsfragen stehen in `DATABASE.md`.

Nachtrag Designsystem V1.1: Kompakte mobile Kennzahlen, synthetischer Vorschau-Schalter und
Diagramm-/Zustandsbausteine sind ergänzt. Die gemeldete Störung der Einstellungsseite ließ sich mit
einem neu angelegten lokalen synthetischen Konto nicht reproduzieren; weitere Diagnose für den
konkreten Benutzerzustand bleibt offen. Der Browsertest prüft vier Zugangswege und Speichern.

Die App-Shell mit gruppierter Navigation, hellem und dunklem Theme und einer als Vorschau
gekennzeichneten Dashboard-Oberfläche ist implementiert. Gesundheitsmodule und individualisierbare
Widgets bleiben zukünftige Arbeit; die bekannten Sicherheitsgrenzen gelten weiterhin.

Aktueller Nachtrag: Profil und Einstellungen werden über eine lokale, RLS-geschützte Funktion
atomar gespeichert. Rollback und lokale Reproduzierbarkeit wurden mit Datenbanktests geprüft.
Der frühere Hinweis auf getrennte Speicherung beschreibt den vorherigen Entwicklungsstand.

Qualitätssicherung läuft: Datenbanktypen aus dem lokalen Schema sind eingebunden; erste React-Tests
decken Anmeldung und Wiederherstellungsanfrage ab. Der vollständige Mailpit-Ablauf, weitere
Sitzungs- und Einstellungstests sowie visuelle und Tastaturprüfungen stehen noch aus. Profil und
Einstellungen werden weiterhin getrennt gespeichert und sind nicht atomar.

React-Authentifizierung und eine lokale Einstellungsseite sind implementiert; Login, Sitzung,
Abmeldung, Wiederherstellung und Einstellungen benötigen noch vollständige automatisierte und
manuelle UI-Prüfung. Docker-Netzwerkfreigaben bleiben ein Blocker für echte Gesundheitsdaten.

Aktualisierung: Direkte lokale Auth-/API-Tests mit zwei synthetischen Konten sind ergänzt.
Die E-Mail-Bestätigung ist lokal deaktiviert und nicht getestet. Netzwerk-Loopback bleibt offen:
Docker Desktop veröffentlicht trotz projektspezifischer Netzwerkvorgabe Ports auf allen Interfaces.

Nachtrag: Analytics ist lokal deaktiviert; nach Neustart bestehen 20/20 RLS-Tests und alle
Frontend-Prüfungen. Docker Desktop veröffentlicht Ports weiterhin auf allen Schnittstellen;
Loopback-Absicherung und Auth/API-End-to-End-Tests bleiben offen.

Die erste vorwärtsgerichtete V2-Migration für `profiles` und `user_settings` ist als lokale,
reviewbare Datei vorbereitet. Sie enthält Constraints, automatische Zeitstempel, sichere
Konto-Initialisierung, RLS-Policies und einen pgTAP-Test mit synthetischen Nutzern. Die bestehenden
V1-Tabellen werden nicht berührt.

Die lokale Ausführung und der RLS-Nachweis sind offen: Supabase CLI und Docker Desktop fehlen noch
auf dem Entwicklungsrechner. Es wurde keine Verbindung zu einem Supabase-Projekt hergestellt und
keine Migration angewandt.

### Aktualisierung am 1. Dezember 2026

Docker und die projektlokale CLI sind verfügbar. Beide Migrationen wurden lokal angewendet; die 20
Datenbanktests bestanden vor und nach einem lokalen Reset. Die zusätzlichen DELETE-Rechte wurden
mit einer vorwärtsgerichteten Migration entfernt. Vector startet wegen einer nicht erreichbaren
Docker-API über IPv6 neu. Die Docker-Ports sind noch auf allen Netzwerkschnittstellen veröffentlicht;
Loopback-Bindung und eine dauerhafte Lösung für Analytics bleiben offen.

# Routine Engine Teil 2 – in Arbeit

Wiederholungsberechnung und erste serverseitige Integritätsregeln sind lokal erprobt. Teil 2 ist nicht abgeschlossen: Statuskonflikte, historische Ausnahmen, Wochenhistorie, Materialisierung, Services und parallele Integrationstests stehen aus. Einzelheiten und tatsächliche Testergebnisse: [ROUTINE_ENGINE.md](ROUTINE_ENGINE.md). Teil 3 bleibt bis zum Abschluss und zur Freigabe von Teil 2 zurückgestellt.

## Routine Engine Teil 2A ? lokaler Entwicklungsstand

Transaktionale Materialisierung und Status?nderungen mit wiederholbaren Anfragen, Konfliktmeldung und echten API-Paralleltests sind lokal implementiert. Die Gesamt-Routine-Engine bleibt nicht freigegeben: Historische Ausnahmen, Wochenhistorie und die sp?tere Service-Schicht geh?ren zu weiteren Arbeitspaketen. Der fr?here Hinweis auf fehlende Teil-2A-Statuskonflikte und Materialisierung ist durch diesen Abschnitt ersetzt. Die erneute vollst?ndige Reset-Reproduzierbarkeit ist nicht nachgewiesen; siehe [ROUTINE_ENGINE.md](ROUTINE_ENGINE.md).

## Modul 2 – Ernährung und Flüssigkeitsaufnahme

Am 06.12.2026 vom Nutzer funktional manuell abgenommen, lokal unter `/ernaehrung`. Tagebuch, eigene Lebensmittel, Rezepte, Mahlzeitenvorlagen, Favoriten, bestätigte Schätzungen, Trinkmengen und persönliche Ziele sind angebunden. Der Verlauf stellt die erfassten Tagessummen dem repräsentativen Gewicht des jeweiligen Tages gegenüber. Die Barcode-Kamera bleibt zurückgestellt. Der externe Produktdienst wurde im Modulabschluss nicht live geprüft.

Manuelle Abnahme mit synthetischem Konto: 250 ml Wasser buchen, ein Getränk mit Nährwerten hinzufügen und die Mengen auf dem Dashboard vergleichen. Eine geschätzte Mahlzeit vor dem Bestätigen prüfen. Ein Rezept aus zwei Zutaten anlegen und als Favorit wiederverwenden. Einen Eintrag kopieren, ändern und löschen. Persönliche Ziele speichern und die Wochen- und Monatsansicht einschließlich eines leeren Tages kontrollieren.

Die optische Abnahme von Modul 2 bleibt offen und ist f?r die abschlie?ende modul?bergreifende Designphase in UI_BACKLOG.md erfasst. Commit, Push, die beiden Ern?hrungsmigrationen und V2-Testdeployment sind vom Nutzer am 06.12.2026 freigegeben. Durchf?hrung und Cloud-Nachweis sind noch offen. Ausschlie?lich synthetischer V2-Testbetrieb.

Bereitstellungsvorpr?fung am 06.12.2026: Branch health-os-v2 best?tigt, verkn?pftes Projekt xdldkdhzybggvtvkvedt gepr?ft. Erfolgreicher Cloud-Dry-Run plant ausschlie?lich 20261205000002_nutrition.sql und 20261205000003_nutrition_sources.sql. Typecheck, Lint, Build und CSP-Pr?fung erneut bestanden. Bekannte Bundle-Warnung besteht weiter. Die gezielte Secret-Musterpr?fung der ge?nderten und neuen Dateien ergab keinen Treffer. Tats?chlicher Cloud-Push und Hosting-Nachweis stehen weiterhin aus.

### Modul 2 ? Cloud-Testbereitstellung am 06.12.2026

Beide Ern?hrungsmigrationen im best?tigten V2-Projekt erfolgreich angewendet. Anwendungscommit `5f5f89338fd3b23fd30cf27ab57629c7936322e5` auf health-os-v2 ver?ffentlicht und unter https://health-os-v2.vercel.app bereitgestellt. Deployment `dpl_5QzDUQaGUrQq2c2xwXYRDsWbXDU1` ist READY und dem Production-Slot zugewiesen. Dieser Nachweis ersetzt die unmittelbar vorausgehenden offenen Bereitstellungsangaben.

Gezielte echte Cloudpr?fung bestanden: zwei neue synthetische Konten, Nutzertrennung beim Lesen und L?schen, anonymer Tabellenzugriff abgelehnt; React-Anmeldung, Wasserbuchung, best?tigte gesch?tzte Mahlzeit, Neuladen und Dashboard-Summen. Sechs Browserkombinationen aus 390/768/1440 px und Light/Dark ohne horizontalen ?berlauf. Beide neu erstellten Testkonten anschlie?end erfolgreich entfernt. Bestehende Konten nicht ge?ndert. Die Ausgabe des tempor?ren Cloudtests bezeichnet den ?bernommenen Testablauf weiterhin als local; dessen tats?chliche Ziele waren ausschlie?lich die ver?ffentlichte V2-Anwendung und das best?tigte V2-Cloudprojekt.

HTTPS, direkte SPA-Route und ausgelieferte CSP mit ausschlie?lich V2-Supabase und Open Food Facts als externen API-Zielen best?tigt. Remote-main weiterhin `4ceee9c17a5886cf27e3c5a5f4ed8f15607dff98`. Withings bleibt deaktiviert. Produktive Freigabe und optische Abnahme bleiben offen. Live-Produktsuche, Cloud-E-Mail und Wiederherstellung sowie Backup-/Restore-Nachweise sind durch diese gezielten Ern?hrungstests nicht abgedeckt.

## Krafttraining – lokaler Abnahmestand, 9. Dezember 2026

Abgeschlossene Trainings lassen sich einer materialisierten Routine des eigenen lokalen Trainingstags zuordnen. Übungsgruppen und einzelne Sätze sind umsortierbar. Der Verlauf vergleicht drei geeignete Einheiten anhand ihres geschätzten 1RM. Eine Spannweite bis 2 % gilt als stabil. Ein gleichgerichteter Anstieg oder Rückgang über 2 % wird gesondert angezeigt, ein wechselnder Verlauf als schwankend. Tagesgewicht und Kalorien stehen beim Trainingstag, fehlende Werte bleiben offen. Diese Darstellung beschreibt zeitliches Zusammentreffen.

Für den Offlinebetrieb den lokalen Build einmal online bei gültiger Sitzung öffnen. Der Service Worker hält die Anwendungshülle bereit. IndexedDB hält den letzten Trainingsstand, Entwürfe und ausstehende Satzoperationen kontogebunden. Offline hinzugefügte, bearbeitete und gelöschte Sätze werden bei erneuter Verbindung abgeglichen. Bei konkurrierenden Änderungen den aktuellen Datenstand prüfen und die lokale Änderung ausdrücklich verwerfen oder anschließend neu erfassen. Browserdatenlöschung entfernt lokal ausstehende Eingaben. Hevy-Import zurückgestellt.

Lokale Modulprüfungen: 302 Datenbanktests, 193 Frontendtests, Replay von 42 Migrationen. Der Chromium-Test verwendet zwei synthetische Konten und ein separates Browserprofil. Er prüft Browserneustart ohne Netz, Änderung, Löschung, Konfliktauflösung und Wiederverbindung. Manuelle Geräteabnahme offen.
Übungsbibliothek und grafische Statistik lokal erweitert: 23 deutsche Standardübungen, Such-/Muskelgruppenfilter, eigener Dialog und zusätzliche Geräteauswahl. Migration 20261209000001 ausschließlich lokal angewendet. Grafische Volumen-, Kraft- und primäre Muskelreihen sowie Rekordkarten, Gesamtfilter. Browserprüfung mit 30 synthetischen abgeschlossenen Einheiten, mobilem und Desktop-Light/Dark und Screenshots unter v2-app/.tmp/strength-qa. Die synthetischen Einheiten dieses Laufs liegen am selben Tag, keine bestätigte Langzeitverlaufsprüfung. Primäre Muskelverteilung zeigt Arbeitssätze, sekundäre Zuordnung bleibt im Übungsdialog sichtbar. Lokale Datenbankprüfungen 302 bestanden. Visuell selbst geprüft: stats-430-dark und library-1440-light. Weitere Geräteabnahme offen.
Designabgleich Krafttraining/Körperentwicklung lokal: gemeinsame PageHeader- und Card-Komponenten, identische volle Inhaltsbreite, Reiterklassen sowie line/surface/primary/muted/ink-Tokens übernommen. Direkter Screenshotvergleich 1440 px Light durchgeführt. Browseraufnahmen beider Module bei 430/1440 Light/Dark unter v2-app/.tmp/strength-qa einschließlich body-reference. Körperreferenz dieses synthetischen Kontos zeigt den Leerzustand. Die Diagrammimplementierung des Trainings bleibt ein eigenes SVG und ist noch nicht identisch mit dem interaktiven Körperdiagramm. Keine Cloudänderung.

## Krafttraining – vorläufige Gestaltung akzeptiert, 9. Dezember 2026

Der Nutzer akzeptiert die aktuelle Gestaltung vorläufig. Weitere optische Verbesserungen werden in der globalen Designphase bearbeitet. Insbesondere interaktive Diagramme, Langzeitachsen, die Darstellung sekundärer Muskelgruppen und die visuelle Verdichtung der Bibliothek prüfen. Die manuelle funktionale Gesamtabnahme ist durch diese optische Akzeptanz nicht ersetzt. Abschlussprüfung und Bereitstellungsfreigabe getrennt dokumentieren.
Lokale Abschlussprüfung am 09.12.2026: 195 Frontendtests, 302 pgTAP-Tests und rollback-only Replay von 43 Migrationen bestanden. Trainingserfassung mit Dezimalgewicht, Übungsbibliothek, Analytics mit synthetischen Einheiten sowie Offline-Prozessneustart mit ausstehender Inline-Änderung bestanden. Dabei zwei Offlinefehler behoben: Query-Routen wurden vom Anwendungshüllen-Cache ausgeschlossen und Offline-Ladevorgänge warteten vor der Cachewiederherstellung auf Netzwerkversuche. Bestehende Auth-/API-, Routineparallel-, Routine-Service-, Körper-/Analyse-, Import- und Foto-/Maßprüfungen, Recovery über Mailpit und 16 Mock-OAuth-Szenariogruppen bestanden. Die neue vereinfachte Oberfläche besitzt noch keinen erneuten vollständigen Vorlagen-Editor-Browsernachweis oder Offline-Lösch-/Konfliktlauf. Diese offenen Nachweise vor tatsächlicher Bereitstellung ergänzen. Gezielte Secret-Musterprüfung ohne Befund, echte Env-Dateien und Browserartefakte ignoriert. Vorgesehene Cloudmigrationen ausschließlich die fünf neuen strength-Migrationen, Ziel V2 xdldkdhzybggvtvkvedt. Noch keine neue Cloudprüfung, kein Commit, Push oder Deployment.

Abschluss 09.12.2026: Die drei offenen Browserprüfungen sind bestanden. Vorlage speichern/starten erzeugt alle vorbereiteten offenen Sätze; Offline-Löschung synchronisiert; konkurrierende Änderung bleibt erhalten und ist explizit auflösbar. Fehlende Vorlagen-Speicheraktion wiederhergestellt. Fünf Migrationen nach erfolgreichem Dry-Run im bestätigten V2-Projekt angewendet. Hosting und Cloud-Abnahme folgen.
Cloud-Abschluss 09.12.2026: Commit 94d69862f5de459074b425764f81d15607b2f79c unter https://health-os-v2.vercel.app veröffentlicht. Deployment dpl_HAMuutrpvWuSG4fMPajM4vSGCJy2 READY und Production-Slot bestätigt. Alle fünf Krafttrainingsmigrationen angewendet. Echte Cloudtests mit zwei neuen synthetischen Konten bestanden: anonymer und fremder Zugriff abgelehnt, Training, Dezimalgewicht, Vorlagenstart mit zehn vorbereiteten Sätzen, direkte SPA-Route, Header/CSP und responsive Ansichten. Beide neu angelegten Konten anschließend erfolgreich über Admin-API gelöscht, Trainingsdaten kaskadierend entfernt. Bestehende Konten nicht geändert. Remote-main weiterhin 4ceee9c17a5886cf27e3c5a5f4ed8f15607dff98. Körperentwicklung verbindlich in AGENTS.md und DESIGN_SYSTEM.md als grafische Modulreferenz verankert. Physische Geräteabnahme, produktive Sicherheitsfreigabe, Cloud-E-Mail und Backup-/Restore-Nachweise weiterhin separat offen.
Modul 4.1 lokal mit synthetischem HTTPS-Import, PostgreSQL, Wiederholungsimport und Browseranzeige geprüft. 202 Unit-/Frontendtests und 323 Datenbanktests bestanden. Geräteabnahme und externer Betrieb offen. [Anleitung und Grenzen](HEALTH_AUTO_EXPORT.md).

Module 4.2–4.4 lokal implementiert. Vitalwerte, Schlaf und Ausdauer verwenden die Daten aus 4.1, die Diagrammkomponente der Körperentwicklung und private persönliche Ziele. Manuell abgenommen am 12.12.2026. [Fachregeln, Quellenbeschränkungen und Prüfanleitung](HEALTH_AUTO_EXPORT.md).

Für die nächste gemeinsame Abnahme wurden die Moduloberflächen 4.2–4.4 geschlossen überarbeitet. Maßgeblich sind der aktuelle Oberflächenabschnitt und die Prüfschritte in [HEALTH_AUTO_EXPORT.md](HEALTH_AUTO_EXPORT.md). Grafische Referenz bleibt Körperentwicklung. Die optische Abnahme liegt beim Nutzer; neue QA-Screenshots werden nur auf ausdrücklichen Auftrag erstellt.

Abschlussprüfung der Modul-4-Oberflächen bestanden mit 207 Frontend-/Unit- und 327 Datenbanktests, 50 Migrationen im restriktiven Rollback-Replay und vollständigem lokalen Integrationslauf einschließlich Routine-Service. Die drei Module sind funktional lokal abnahmebereit. Damals noch vor der manuellen Abnahme, siehe [Nachweise und verbleibende Grenzen](HEALTH_AUTO_EXPORT.md).

11.12.2026 · Modul 4 lokal angepasst. Unabhängige Siebentageskarten, vereinfachte Schlafübersicht und historisierte Ringziele im bestehenden Demokonto. Schlafscore im Export nicht bestätigt, Schlafdauerverlauf bleibt bestehen. Keine Herzfrequenzzonen vorgesehen. Am 12.12.2026 durch den Nutzer abgenommen.

### 12.12.2026 – Modul 4 lokal abgenommen

Der Nutzer hat die manuelle Abnahme bestätigt. Lokale Abschlussprüfung einschließlich der neuen Edge Function, HTTPS-Import, Browser, Offline-Build und restriktivem Migrations-Replay bestanden. 207 Frontend-/Unit- und 332 Datenbanktests. Das lokale Demokonto bleibt erhalten.

Nach ausdrücklicher Bestätigung der acht ausstehenden Migrationen wurden diese ausschließlich im V2-Testprojekt angewendet (51 insgesamt). Edge Function health-export für synthetische Tests bereitgestellt. Erste Zwei-Konten-Prüfung mit Protokollkontrolle und Bereinigung bestanden. [Prüfdetails und Grenzen](HEALTH_AUTO_EXPORT.md#abschlussprüfung-12122026).

**Cloud-Testbetrieb am 12.12.2026 bestätigt.** [V2-Anwendung](https://health-os-v2.vercel.app) mit Commit `439deaf292b9d7c3dfc49320c8cf026a1f0ef8fd` und Vercel-Deployment `dpl_HDWpRXZpkjNcycFTafXH1oomN3uG` (READY). Nur die Function health-export, Version 2, wurde bereitgestellt. Beide synthetischen Testläufe einschließlich Protokollkontrolle und Bereinigung bestanden. Keine Freigabe für echte Daten. Lokales Demokonto erhalten. Withings unverändert deaktiviert.

12.12.2026 · [Vorprüfung zur produktiven Teilfreigabe](HEALTH_AUTO_EXPORT.md#produktive-teilfreigabe) durchgeführt. Lokale synthetische Datenbank-Wiederherstellung bestanden. Unabhängige Sicherung und Wiederanlauf, Datenschutz- und Zugangsschutz sowie Geräteprüfung bleiben offen. Keine Aktivierung des iPhones, keine echten Daten.
