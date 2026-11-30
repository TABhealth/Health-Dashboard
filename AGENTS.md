# Arbeitsregeln für Health OS 2027

## Auftrag und Grenzen

Arbeite an V2 ausschließlich auf `health-os-v2`; V1 und der Standardbranch dürfen nicht verändert werden. Diese Datei ist verbindlich für alle Änderungen. Priorität: Datenschutz und Korrektheit vor Funktionsumfang und Optik. Keine produktive Supabase-Änderung, kein Deployment, keine kostenpflichtige Aktivierung und keine externe Integration ohne ausdrücklichen Auftrag des Nutzers.

## Datenschutz und Geheimnisse

- Niemals echte Gesundheitsdaten, Diagnosen, Journaltexte, Exporte, Zugangsdaten, Tokens, private Schlüssel oder Service-Role-Keys in Code, Tests, Screenshots, Commits oder Logs aufnehmen.
- Nur `.env.example` mit Platzhaltern einchecken; `.env*` mit echten Werten ignorieren.
- Der veröffentlichbare Supabase-Key ist kein Ersatz für RLS. Jede private Tabelle und jeder Storage-Bucket benötigt getestete RLS-Policies.
- Persönliche Ziele stets als private, editierbare `user_settings` modellieren. Keine Zielwerte einer Person in Seed-Dateien, UI-Texten oder Dokumentation festschreiben.
- Verwende für Tests ausschließlich klar synthetische Daten.

## Implementierungsregeln

- React, TypeScript und Vite; `strict` TypeScript beibehalten. Technische Namen Englisch, UI-Text Deutsch.
- Kleine, thematisch geschlossene Änderungen. Keine großflächigen Umformatierungen oder Abhängigkeitswechsel ohne Bedarf.
- Eingaben clientseitig validieren und Datenbank-Constraints als maßgebliche zweite Schutzschicht verwenden.
- Zeitpunkte als UTC (`timestamptz`), lokale Tage mit `local_date` plus IANA-Zeitzone speichern.
- Jede neue Datenquelle erhält Herkunft, Importzeit und eine Dedupe-Strategie. Fehlende Daten nie in null/0 umdeuten.
- Medizinische Aussagen vermeiden; Hinweise neutral formulieren und keine Diagnosen oder Dosierungsanweisungen erzeugen.

## Datenbank und Migrationen

- Änderungen ausschließlich als neue vorwärtsgerichtete Migration unter `supabase/migrations` anlegen; bestehende angewandte Migrationen nicht umschreiben.
- Migration enthält Schema, Indizes, Constraints, RLS, Policies und Tests/Notizen zum Backfill.
- RLS-Negativtests sind Pflicht: anonymer Zugriff scheitert, Nutzer A kann Nutzer B weder lesen noch ändern, private Storage-Pfade sind isoliert.
- Niemals Schema-Änderungen direkt in einer produktiven Konsole ausführen, sofern der Nutzer das nicht ausdrücklich beauftragt hat.

## Tests und Qualitätscheck

Vor Abschluss einer Änderung: relevante Unit-/Komponententests, Typecheck, Build und bei Auth/DB die passenden RLS-/Integrationstests ausführen. Nicht bestandene oder nicht ausführbare Tests klar benennen, nicht verschweigen. Zusätzlich manuell prüfen: Mobilansicht, Tastaturbedienung, Lade-/Fehlerzustand, Zeitzone/DST bei Datumslogik und keine sensiblen Daten in Browser-Konsole.

## Arbeitsablauf und Kommunikation

1. Vor dem Ändern: betroffene Dokumentation und Git-Status lesen.
2. Plan in einem Satz nennen; bei unklarer oder riskanter Anforderung nachfragen.
3. Minimal implementieren, testen und nur aufgabenzugehörige Dateien ändern.
4. Dokumentation aktualisieren, wenn Architektur, DB-Modell, Sicherheit oder Roadmap betroffen sind.
5. Abschließend in einfachem Deutsch nennen: geändert, geprüft, offene Grenzen und nächster sicherer Schritt.

Keine Behauptungen über aktuelle Anbieter-APIs, Preise, Free-Limits oder Integrationsverfügbarkeit ohne Prüfung anhand offizieller Quellen. Externe Integrationen sind Optionen, keine Zusagen.

## Commit-Standard

Vor einem Commit: `git status`, Diff auf sensible Daten prüfen, Tests ausführen. Kleine Commit-Nachrichten im Imperativ, zum Beispiel `docs: add Health OS planning documents` oder `feat(nutrition): add meal entry validation`. Erst danach `git add` gezielt die gewünschten Dateien und committen. Kein `git add .`, wenn unklare oder fremde Änderungen vorhanden sind.
