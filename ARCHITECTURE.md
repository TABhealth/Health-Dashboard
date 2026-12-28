# Health OS 2027 – Architektur

**13.12.2026 – [verbindlicher Produktionswechsel](CLOUD_DEPLOYMENT.md) für V2 umgesetzt.** Entwicklung und synthetische Tests ausschließlich lokal. Das bestehende V2-Projekt ist für Produktion reserviert. Frühere Cloud-Testanleitungen sind historisch. Keine Freigabe für echte Daten.

## Modul 1.3.3a – inaktive offizielle Demo-Vorbereitung

Nach manueller Abnahme des lokalen OAuth-Moduls ist ein nicht angeschlossener serverseitiger Protokolladapter vorbereitet. Feste Withings-Endpunkte, obligatorisch injizierter Transport, Demo-Modus/Identitätspin und Typ-/Antwortvalidierung; die bestehende Mapping-/Analyseschicht bleibt unverändert. Kein aktiver Einstiegspunkt importiert dieses Modul. Der vorhandene Mock bleibt ausschließlich lokal; ein künftiger Cloud-Demo-Einstiegspunkt benötigt eigene Umgebungs-/Daten-/Schlüsselgrenzen und sichere HTTPS-/CSP-/Logging-Nachweise. Details und noch nicht ausgeführte Schritte: [withings-official-demo.md](v2-app/docs/withings-official-demo.md).

## Modul 1.3.3 – lokale Mock-Kontoverknüpfung

Eine lokale Edge Function trennt öffentliche Browser-Handoff-/Callback-Prüfung von intern bei Supabase Auth verifizierten Benutzeraktionen. Private einmalige Zustände und Refresh-Leases werden durch eine eigene minimale RPC-Rolle geschützt; vorhandene Import-/Körpermodelle bleiben bestehen. AES-GCM-Schlüssel liegen außerhalb der Datenbank in ignorierter serverseitiger Konfiguration. React sieht nur sichere Statusdaten und verlangt ausdrückliche Aktivierung/Trennung. Kein echter OAuth-Adapter, Cloud-Backend, Scheduler oder zusätzlicher Dienstanbieter. Implementierung, Rechte, erfolgreicher Replay und Freigabegrenzen: [local-oauth.md](v2-app/docs/local-oauth.md). Frühere Aussagen „kein OAuth“ darunter beschreiben den Stand vor dieser lokalen Mock-Phase.



## Modul 1.3.2 – implementierte lokale Importgrundlage

`features/imports` trennt normalisierte Verträge, Withings-Mapper, generischen begrenzten Worker, injizierten Store und ausdrücklich lokalen Mock-Transport. Reine Logik ohne React-Abhängigkeit, kein echter Anbieterzugang und keine neue UI. Der LocalStore benutzt ausschließlich Loopback; der Testanbieter bindet nur an `127.0.0.1`. Worker-/Testdateien sind kein Einstiegspunkt der ausgelieferten React-Anwendung, Secrets bleiben in lokalen Prozessspeichern.

Private Metadaten/Leases/Checkpoints und sieben eng berechtigte RPCs bilden die serverseitige Grenze. Bestehender Body-Service und unveränderte Analysen lesen normale importierte Messwertversionen unter RLS; kein zweites Analyse-/Körpermodell. Fortschritt wird mit der Seite transaktional bestätigt, Wiederanlauf liest den gespeicherten Stand. Ausführliche konkrete Verträge, Rechte und Nachweise: [local-import-foundation.md](v2-app/docs/local-import-foundation.md). Kein OAuth, Edge-Deployment oder Cron aktiviert; die folgenden Teile des 1.3.1-Entwurfs sind weiterhin Zukunftsplanung.

## Modul 1.3.1 – Withings-Architekturentwurf

Nach bestätigter manueller Abnahme des Körpermoduls ist ausschließlich die Integrationsplanung erstellt: Supabase Edge Functions für OAuth und begrenzte Worker, private verschlüsselte Tokens mit getrenntem Schlüssel, dauerhafte Job-/Cursorzustände sowie Supabase Cron als Vorschlag. Der bestehende Body-Service und die Analysen bleiben die Leseschicht. Ein neuer enger serverseitiger Import-Schreibweg ist später nötig, da vorhandene RPCs bewusst nur manuell schreiben. Keine neue Implementierung oder Infrastruktur eingerichtet. Tatsächlich geprüfte Anbieterbedingungen, offene Kosten-/Callback-/Lösch-/Logging-Nachweise und Freigabegrenzen: [WITHINGS_INTEGRATION.md](WITHINGS_INTEGRATION.md). Frühere GitHub-Pages-Angaben unten gelten für V1; aktuelles V2-Hosting ist Vercel.

## Modul 1.2 – lokale Analyseschicht

Reine Funktionen unter `features/body/analytics` trennen Tagesauswahl/Zeiträume, Statistik, historische Ziele/Prognose und die Zusammenstellung der Reihen. `BodyAnalytics` und ein responsives, interaktives SVG-Diagramm bilden die Darstellung; keine neue Bibliothek. Der bestehende Service liest vollständige Historien nun über eigentümergebundene Cursor statt OFFSET; Filterwechsel bleiben reine Speicherberechnungen. Berechnete Kennzahlen werden nicht persistiert. Keine Schemaänderung und keine Änderung der Routine Engine. Datums-/Lücken-/Zielregeln, statistische Grenzen und Prüfnachweise: [BODY_ANALYTICS.md](BODY_ANALYTICS.md).

## Modul 1.1 – lokale Körperentwicklung

`features/body` trennt Messwert-/Zeit-/BMI-Logik, typisierten Supabase-Service und Formulare; `/koerper` ist eine geschützte Modulseite. Vorhandene Designbausteine, SDK, Temporal und Icons werden wiederverwendet, keine neuen Abhängigkeiten. Die stabile Dashboard-Widget-ID `weight` bindet tatsächliche Messungen ein; synthetische Vorschauwerte bleiben getrennt. Routine Engine und ihre Fortschrittsberechnung bleiben unverändert.

Relationale, unveränderliche Messwertversionen und eine normalisierte, versionierte Erweiterung von `user_settings` vermeiden unstrukturierte Tagesobjekte und doppelte aktuelle Ziele. Atomare RPCs schreiben unter einer eigenen minimal berechtigten Rolle mit wirksamer RLS. Dafür wird nur die bestehende Identitätsfunktion wiederverwendet; kein Routine-Funktionskörper wird geändert. Der Service bindet laufende Requests an die verifizierte SDK-Sitzung, die UI verwirft benutzerfremde oder verspätete Ergebnisse. Ausschließlich lokal implementiert, keine Cloud-Anwendung oder Bereitstellung. Modell, Alternativen, Sicherheitsdetails und spätere Analyse-/Import-/Foto-Schnittstellen: [BODY_MODULE.md](BODY_MODULE.md).

## Erster gehosteter Cloud-Test

Die V2-Anwendung ist unter https://health-os-v2.vercel.app mit Commit `7a5e962` veröffentlicht. Das Theme-Startskript liegt als externe Datei unter `public/theme-init.js`, damit `script-src 'self'` ohne Inline-Ausnahme wirksam bleibt. `npm run test:hosting` prüft die gebauten Skriptquellen gegen die Hosting-CSP. Datenbank- und Auth-Architektur bleiben erhalten. Automatische Git-Deployments sind deaktiviert. Online-Abnahme und Grenzen: [CLOUD_TEST_DEPLOYMENT.md](CLOUD_TEST_DEPLOYMENT.md). Die folgenden Vorbereitungsstände sind historisch.

## Absicherung vor dem ersten Hosting-Build

Cloud-Test ist zusätzlich auf die öffentliche Projektkennung `xdldkdhzybggvtvkvedt` beschränkt; auch ein anderes korrekt zusammenpassendes URL-/Kennungspaar wird abgelehnt. Die Vercel-CSP erlaubt externe API-/WebSocket-Verbindungen ausschließlich zu diesem Projekt. Lokal bleibt die bisherige Loopback-Datenbank unterstützt; eine lokale React-UI mit Cloud-Daten benötigt die ausdrückliche Loopback-Ausnahme. Die 25 Cloud-Migrationen und Cloud-Sicherheitstests sind inzwischen abgeschlossen. Der Hosting-Build ist vorbereitet, nicht bereitgestellt. Aktuelle Git-/Hosting-Prüfung: [GIT_DEPLOYMENT_REVIEW.md](GIT_DEPLOYMENT_REVIEW.md). Frühere offene Cloud-Ausführungsstände darunter sind historisch.

## Cloud-Testvorbereitung (2. Dezember 2026)

Die zentrale Konfiguration unterscheidet `local` und ausdrücklich freigegebenes `cloud-test`. Der spätere Produktivmodus ist technisch gesperrt. URL, Projektkennung, öffentliche Schlüsselklasse und App-Origin werden vor der Client-Erzeugung geprüft. Das öffentliche V1-Projekt ist explizit gesperrt; es gibt kein voreingestelltes Cloud-Ziel. Auth-Sitzungen verwenden einen eigenen Storage-Key je Umgebung und Projekt. Alte lokale Sitzungen werden nicht übernommen. Passwort-Wiederherstellung nutzt die konfigurierte App-Origin. Auf gehosteten Seiten ist lokale Konfiguration gesperrt; Cloud-Tests sind nur auf der ausdrücklich konfigurierten HTTPS-Origin nutzbar.

`v2-app/vercel.json` bereitet Vite-Build, SPA-Unterseiten und Sicherheitsheader vor. Es wurde weder ein Vercel-Deployment noch ein Cloud-Datenbankzugriff ausgeführt. Die Cloud-Kompatibilität der 24 Migrationen ist statisch vorgeprüft, insbesondere Rollen-/Ownership-Operationen benötigen aber einen tatsächlichen Test im freigegebenen leeren Cloud-Projekt. Anleitung und Grenzen: [CLOUD_DEPLOYMENT.md](CLOUD_DEPLOYMENT.md). Frühere Aussagen zur ausschließlich lokalen Client-URL sind damit für die Code-Konfiguration ersetzt; die tatsächliche Umgebung bleibt lokal.

**Teil 2D geprüft:** Der lokale Neuaufbau verwendet durchgängig das Projektnetz `health-os-v2-local`; dadurch entfällt die frühere manuelle Netzwerkreparatur nach Reset. Allgemeine Portabsicherung bleibt offen. Anleitung und Cloud-Checkliste: [LOCAL_QA.md](LOCAL_QA.md).

**Teil 2C Fertigstellung:** Der Routine-Service liefert vollständige Pläne aus einem RLS-geschützten Snapshot und dem bestehenden Wiederholungsrechner. Verschobene Instanzen und Aufgaben werden anhand ihrer stabilen Identität und der letzten Ereignisrevision zugeordnet. Wochenzielerfüllungen werden atomar erfasst. Dies ersetzt den älteren Hinweis auf die fehlende Planzusammenführung. Details: [ROUTINE_ENGINE.md](ROUTINE_ENGINE.md).

**Teil 2C, Zwischenstand:** Ein typisierter Routine-Service bietet grundlegende Schreib- und begrenzte Lesevorgänge; die vollständige Zusammensetzung historischer Tages- und Wochenpläne fehlt noch. Fortschrittsfunktionen benötigen vollständig aufbereitete Aktivitäten. Details: [ROUTINE_ENGINE.md](ROUTINE_ENGINE.md).

**Teil 2B:** Ausnahmen besitzen unveränderliche Revisionen; der Kalenderkontext wird vorläufig durch Sperre von Zeitzonen- und Wochenbeginnänderungen nach Routinenanlage geschützt. DST-Probleme werden einzelnen Aktivitäten zugeordnet. Kontrolliert abgelehnte Sonderfälle und Details stehen in [ROUTINE_ENGINE.md](ROUTINE_ENGINE.md).

## Entscheidungsübersicht

| Bereich | Entscheidung |
|---|---|
| Client | React + TypeScript + Vite |
| Hosting | GitHub Pages für statische Dateien |
| Daten/Auth | Supabase Free (Postgres, Auth, Storage, RLS) |
| Offline | PWA mit Cache für App-Shell; Schreibwarteschlange erst nach Tests |
| Versionierung | Git, neue Arbeit nur auf `health-os-v2` |
| Sprache | UI Deutsch, technische Bezeichner Englisch |

V1 und der Standardbranch bleiben unangetastet. Diese Dokumentation ist ein Plan, keine Freigabe für eine produktive Datenbank, ein Deployment oder eine externe Integration.

## Systemgrenzen

```text
Browser/PWA ── HTTPS ──> Supabase Auth / PostgREST / Storage
     │                         │
     └── GitHub Pages           └── private Postgres-Daten + RLS
```

GitHub Pages kann keine Geheimnisse schützen. Zulässig im Client sind nur die Supabase-URL und der veröffentlichbare/anon Key, sofern die RLS-Policies korrekt und getestet sind. Service-Role-Key, Datenbankpasswörter, OAuth-Client-Secrets, Exportdateien und personenbezogene Gesundheitsdaten dürfen nie eingecheckt oder in GitHub-Secrets-Ausgaben geloggt werden.

## Client-Struktur

```text
src/
  app/          routing, providers, error boundary
  features/     auth, dashboard, nutrition, training, sleep, ...
  components/   wiederverwendbare UI-Komponenten
  lib/          supabase client, date/time, validation, analytics helpers
  hooks/        fachübergreifende React hooks
  types/        TypeScript-Modelle aus DB-Schema
  styles/       tokens und globale Styles
supabase/
  migrations/   nur versionierte SQL-Migrationen
  seed/         ausschließlich synthetische Beispieldaten
docs/           optionale technische Erläuterungen
```

Features besitzen Anzeige, Eingabevalidierung, Datenzugriff und Tests. Keine riesige zentrale Dashboard-Datei und keine direkte SQL-Logik in React-Komponenten. Ein `feature` darf nur die minimal nötigen Tabellen nutzen.

## UX und PWA

Die V2-App-Shell verwendet semantische Theme-Tokens und gerätelokale Darstellungspräferenzen;
Navigation und responsive Layouts folgen DESIGN_SYSTEM.md. Seiten werden bei Aufruf geladen. Der Offline-Cache wird anhand der gesamten Assetliste versioniert. Der Wochenplan versorgt Tages- und Wochenübersicht gemeinsam. Apple-Kennzahlen teilen einen Bericht. Dashboard-Präferenzen liegen serverseitig, siehe DATABASE.md.

Für Mobilität bleiben nur Programm-ID, Revision, Tag, Lauf-ID und Timerzustand kontogebunden im Sitzungsspeicher des aktuellen Tabs. Nach Neuladen werden Programmversion, Timer und bereits gespeicherte Einheiten geprüft. Abschluss, Abbruch und Kontowechsel verwerfen den Entwurf. Keine geräteübergreifende Timer-Synchronisation. Für Krafttraining bleibt die eigene Offline-Logik maßgeblich.

- Mobile-first; große Touch-Ziele, Tastaturbedienung, Kontrast und klare Fehlermeldungen.
- Startseite: heutiger Status, Schnellaktionen, unvollständige Einträge, kein moralisches Scoring.
- Wochenansicht: aggregierte Trends, Datenabdeckung und Links zu Details.
- Lokale Entwürfe dürfen verschlüsselt/geschützt nicht vorgetäuscht werden; sensible Klartextdaten nur nach bewusster Produktentscheidung lokal speichern.
- Service Worker darf statische Assets cachen. API-Antworten mit Gesundheitsdaten werden nicht pauschal persistent gecacht.

## Authentifizierung und Autorisierung

Supabase Auth liefert die User-ID. Nach Login wird ein `profiles`-Datensatz angelegt. Jeder personenbezogene Datensatz enthält `user_id`, und Zugriff erfolgt nur für `auth.uid() = user_id`. Die UI ist kein Sicherheitsmechanismus: jede Tabelle, View, Funktion und jeder Storage-Bucket benötigt eine passende RLS-Policy. Bei Session-Ablauf: Schreibvorgang klar abbrechen, Entwurf lokal anbieten, keine stillen Datenverluste.

## Zeitzonen und Zeit

Der Browser übergibt IANA-Zeitzone (z. B. `Europe/Berlin`) und lokales Datum. Ereigniszeitpunkte werden als `timestamptz` in UTC gespeichert; tagebasierte Logs speichern zusätzlich `local_date` und `timezone`. Tagesaggregation erfolgt nach der zum Ereignis gespeicherten Zeitzone, nicht nach Serverzeit. Zeitzonenwechsel erzeugt keinen rückwirkenden Datumswechsel ohne explizite Korrektur.

## Datenfluss und Fehlerverhalten

Das Routine-Datenbankfundament trennt stabile Definitionen, unveränderliche Versionen,
materialisierte Instanzen, einmalige Aufgaben, Statusereignisse und Ausnahmen. Künftige Planer
berechnen Ansichten aus Versionen und halten lokale Zeit- und Wochenkontexte bei der Materialisierung
fest. Eine automatische Erfüllung oder Wiederholungsberechnung ist noch nicht implementiert; Details
und offene Integritätsfragen stehen in `DATABASE.md`.

1. Formular validiert Eingabe mit gemeinsamen TypeScript-Schema.
2. Client schreibt über Supabase mit Nutzer-Session.
3. Datenbank erzwingt Constraints, Herkunft und RLS.
4. UI aktualisiert nach bestätigter Antwort; bei Netzwerkfehler zeigt sie einen nicht gesendeten Zustand.
5. Import/Sync speichert Rohdatenherkunft, externe ID und Deduplizierungsschlüssel.

## Externe Integrationen – nur Optionen

Mögliche spätere Optionen: Apple Health, Health Connect, Garmin, Fitbit, Oura, Cronometer/CSV, Kalender oder Wearables. Verfügbarkeit, Kosten, OAuth-Anforderungen, Datenumfang, Lizenz und Supabase-Free-Grenzen müssen vor jeder Umsetzung separat geprüft werden. Keine Integration wird in Planung oder UI als garantiert dargestellt.

## Qualität, Betrieb und Limits

Vor MVP: Browser-Tests, Komponenten-Tests, RLS-Tests und ein PWA-Installationscheck. Vor Nutzung: Backup-/Exportkonzept und Supabase-Free-Limits prüfen. GitHub Pages liefert nur die App aus; Datenbankmigrationen werden kontrolliert über Supabase CLI/SQL-Review ausgeführt, nie durch eine Client-Schaltfläche.
# Routine Engine Teil 2 – vorläufiger Stand

Ein unabhängig testbarer TypeScript-Prototyp berechnet begrenzte Zeiträume; die Datenbank prüft ergänzend Versions- und Instanzintegrität. Eine Service-Schicht, idempotente Materialisierung und konfliktfeste Statusverarbeitung fehlen noch. Der Prototyp ist nicht für die Benutzeroberfläche oder reale Daten freigegeben. Siehe [ROUTINE_ENGINE.md](ROUTINE_ENGINE.md).
