# Health OS 2027 – Roadmap

**Erstes Vercel-Testdeployment in Arbeit:** V2-Git-Verknüpfung und Production Branch bestätigt; sechs Hosting-Variablen und Supabase-Auth-URLs geprüft. Automatische Git-Deployments bleiben gesperrt. Lokaler Vorbereitungscommit erstellt, Push durch GitHub-Anmeldung blockiert; noch kein Deployment und keine Online-Abnahme. Details und offene Tests: [CLOUD_TEST_DEPLOYMENT.md](CLOUD_TEST_DEPLOYMENT.md).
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

| Priorität | Lieferumfang |
|---|---|
| P0 | Sicherheit, Auth, RLS, Migrationen, V1-Schutz, keine Secrets |
| P1 | tägliche Erfassung, Dashboard, Wochenreview, PWA-Grundlage |
| P2 | alle 16 Module als sinnvoller Kern, private Ziele, Import-Entwurf |
| P3 | externe Integrationen, erweiterte Charts, Automatisierung |

## Wochenplan

| Zeitraum | Ziel | Ergebnis / Abnahme |
|---|---|---|
| 1.–3. Dez | Grundlagen und Schutz | Repo geprüft, Branch bestätigt, `.gitignore`/Beispiel-Env vorhanden, V1 nicht verändert |
| 4.–7. Dez | Architektur und UI-Skelett | React/TS/Vite-Struktur, Routen, Design-Tokens, responsive leere Ansichten |
| 8.–11. Dez | Supabase-Entwurf | reviewte Erst-Migration lokal/Preview, Auth-Fluss, RLS-Testmatrix; noch kein Produktionslauf |
| 12.–15. Dez | Tageskern | Einstellungen, Tageslog, Schlaf/Befinden/Gewohnheiten, Validierung und Fehlerzustände |
| 16.–19. Dez | Ernährung und Bewegung | Mahlzeiten/Nährwerte, Hydration, Training, Aktivität; Einheiten und Constraints getestet |
| 20.–22. Dez | restliche Module | Fokus, Journal, Prävention, Supplement-Check, Experimente, Datenqualität |
| 23.–25. Dez | Dashboard und Review | Trends, Wochenansicht, Vollständigkeit; keine medizinischen Aussagen |
| 26.–27. Dez | PWA, Zeitzonen, Offline-Grenzen | installierbare App-Shell, DST-/Zeitzonentests, klarer Offline-Status |
| 28.–29. Dez | Datenschutz und Stabilisierung | RLS/Storage-Negativtests, Import-Dedupe-Entwurf, Accessibility-/Mobilcheck |
| 30.–31. Dez | Abnahme und Dokumentation | Testprotokoll, bekannte Grenzen, sichere Commit-/Release-Checkliste |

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
