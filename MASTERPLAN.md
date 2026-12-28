# Health OS 2027 – Masterplan

## Zweck und Leitplanken

Health OS ist ein privates, langfristig erweiterbares System für Selbstbeobachtung, Planung und Reflexion. Es ersetzt keine ärztliche Diagnose oder Behandlung. V1 bleibt unverändert; V2 entsteht ausschließlich auf dem Branch `health-os-v2`.

Das System soll tägliche Eingaben auf **10–15 Minuten** begrenzen, Daten verständlich visualisieren und aus den eigenen Daten lernbare Muster sichtbar machen. Persönliche Ziele, Messwerte, Diagnosen, Medikamente, Zugangsdaten und API-Schlüssel gehören niemals in dieses Repository. Ziele werden pro Nutzerkonto als private, bearbeitbare Einstellungen gespeichert.

## Startumfang zum 01.01.2027

Die folgende Navigation ersetzt die frühere Planung mit 16 Modulen. Priorität haben verlässliche Tagesabläufe, nachvollziehbare Korrekturen und ein langfristig wartbarer Betrieb.

- **Übersicht & Planung** umfasst Dashboard, Mein Tag, Wochenplan, Routinen und Aktivitätstracker.
- **Gesundheit & Fitness** umfasst Körperentwicklung, Ernährung, Krafttraining, Ausdauer & Aktivität, Vitalwerte, Schlaf, Supplements und Mobilität & Haltung.
- **System** führt zu den Einstellungen einschließlich Konto, MFA und Importverwaltung.

Medizin & Vorsorge bleibt eine mögliche spätere Erweiterung ohne Route oder Entwicklungsauftrag. Frühere Platzhalter gehören nicht zum Startumfang. Bestehende Daten und Routinen einschließlich historischer Kategorien bleiben erhalten.

## Betrieb und Erfassung

V2 läuft über Vercel und Supabase. Entwicklung und synthetische Tests bleiben lokal. Apple Health wird bewusst manuell über Health Auto Export importiert. Withings ist ausschließlich darüber vorgesehen. Kein Kernablauf benötigt eine kostenpflichtige KI oder einen KI-Schlüssel. Schätzwerte können direkt eingetragen werden.

Die Ernährung erfasst Energie, Protein, Kohlenhydrate, Fett, Zucker, Ballaststoffe und Flüssigkeit. Geschätzte, gemessene und berechnete Angaben müssen unterscheidbar bleiben. Fehlende Daten bleiben offen. Importwerte lassen sich in der Auswertung berichtigen, ohne die Ursprungsdaten zu ersetzen. Zieländerungen werden ab Einführung der Historie nachvollziehbar.

## Erfolgskriterien

1. Tageserfassung und Wochenplanung funktionieren auf Telefon, Tablet und Desktop. Ziel bleiben höchstens 10–15 Minuten täglicher Erfassungsaufwand.
2. Kennzahlen und Bereiche sind pro Konto einstellbar. Fehlende Messungen verfälschen keine Summen oder Vergleiche.
3. Private Daten bleiben über RLS und den bestehenden Zugriffsschutz isoliert. Sicherung und Wiederherstellung folgen SECURITY_OPERATIONS.md.
4. Eine lokale Abnahme ist von der Veröffentlichung zu unterscheiden. Den jeweils geprüften Stand dokumentiert ROADMAP.md.
