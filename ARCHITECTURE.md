# Health OS 2027 – Architektur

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
Navigation und Platzhalter sind in `DESIGN_SYSTEM.md` beschrieben. Es werden ausschließlich
Oberflächeneinstellungen lokal gespeichert, keine Gesundheitsdaten.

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

1. Formular validiert Eingabe mit gemeinsamen TypeScript-Schema.
2. Client schreibt über Supabase mit Nutzer-Session.
3. Datenbank erzwingt Constraints, Herkunft und RLS.
4. UI aktualisiert nach bestätigter Antwort; bei Netzwerkfehler zeigt sie einen nicht gesendeten Zustand.
5. Import/Sync speichert Rohdatenherkunft, externe ID und Deduplizierungsschlüssel.

## Externe Integrationen – nur Optionen

Mögliche spätere Optionen: Apple Health, Health Connect, Garmin, Fitbit, Oura, Cronometer/CSV, Kalender oder Wearables. Verfügbarkeit, Kosten, OAuth-Anforderungen, Datenumfang, Lizenz und Supabase-Free-Grenzen müssen vor jeder Umsetzung separat geprüft werden. Keine Integration wird in Planung oder UI als garantiert dargestellt.

## Qualität, Betrieb und Limits

Vor MVP: Browser-Tests, Komponenten-Tests, RLS-Tests und ein PWA-Installationscheck. Vor Nutzung: Backup-/Exportkonzept und Supabase-Free-Limits prüfen. GitHub Pages liefert nur die App aus; Datenbankmigrationen werden kontrolliert über Supabase CLI/SQL-Review ausgeführt, nie durch eine Client-Schaltfläche.
