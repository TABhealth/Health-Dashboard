# Health OS V2 – Designsystem und App Shell

## Geführte Programme

Mobilitätsroutinen verwenden auf dem Dashboard dieselbe Zeile, Checkbox, Typografie und Erledigt-Markierung wie manuelle Routinen. Die Checkbox zeigt den Status schreibgeschützt an. „Öffnen“ führt ins Modul. Screenreader geben den automatischen Abschluss aus.

Mobilität & Haltung folgt den Reitern und Kennzahlen der Körperentwicklung. Im Training stehen aktuelle Anleitung, Wiederholungen, Countdown und Fortschritt im Vordergrund. Zwischen Übungen wartet der nächste Countdown auf den Start. Wochenbalken zeigen Zeitraum und Wert direkt an. „Kein Plan“ unterscheidet einen fehlenden Nenner von null Prozent.

## Tageslisten, Routinen und Supplements

- Seitenkopf, Breite, Reiter und Abstände folgen der Körperentwicklung. Zusammengehörige Zeilen durch Trennlinien gliedern. Lange Namen und Einheiten dürfen umbrechen.
- Erstellen und Bearbeiten im Dialog. Nur die zur Regel passenden Eingaben anzeigen. Eine Klartextvorschau aktualisiert sich mit der Auswahl. Nebenaktionen ins Aktionsmenü.
- Manuell bestätigbare Aktivitäten direkt bedienbar machen. Automatische Abschlüsse mit Herkunft oder Modulzugang zeigen. Keine zweite Abschlussaktion für denselben Vorgang.
- Erledigte Einträge zurücknehmen, Korrekturen erreichbar lassen. Kalendertage zusätzlich zur Farbe mit Zahlen oder Symbolen unterscheiden und für Screenreader vollständig beschriften. Dosierungsverläufe mit Gültigkeitszeitraum, Zahlenwert und Originaleinheit anzeigen.

## Verbindliche Text- und Informationshierarchie

Seit Modul 1.2.1 (3. Dezember 2026) gilt für sämtliche zukünftigen Module: **Komplexität im Hintergrund, Einfachheit in der Bedienung.** Die Hauptansicht zeigt Werte, Zustände und Aktionen. Fachlich relevante Informationen bleiben erhalten; ihr Anzeigezeitpunkt richtet sich nach dem konkreten Bedarf.

- **Kurze Bezeichnungen:** präzise Überschrift und eindeutige Aktion. Kein allgemeiner Beschreibungsabsatz unter einer selbsterklärenden Seitenüberschrift, keine Wiederholung bereits sichtbarer Werte oder Funktionen.
- **Kennzahlen:** Bezeichnung, Wert mit Einheit, gegebenenfalls relevantes Datum und knapper Vergleich. Keine erklärenden Fließtextabsätze in gewöhnlichen Kennzahlenkarten. Fehlende Werte bleiben fehlend; nie durch Null oder Beispieldaten ersetzen.
- **Information auf Abruf:** Berechnungsformeln, wissenschaftliche Hintergründe, Mindestdatenregeln und ausführliche Interpretation über ein beschriftetes Info-Symbol oder eine Detailansicht öffnen. Beispiel: „7-Tage-Trend ⓘ“ und darunter „82,09 kg“. Die vollständige Methode erscheint erst nach Aktivierung.
- **Kontextbezogene Hinweise:** eine unzureichende Datenbasis direkt beim betroffenen nicht verfügbaren Wert erklären. Fehler beim betroffenen Formular oder Vorgang anzeigen, Warnungen vor einer folgenreichen Aktion rechtzeitig und sichtbar. Keine dauerhaft sichtbaren allgemeinen Hinweisabsätze.
- **Interpretationsschutz:** Einheiten, relevanter Zeitraum, gemessene/geschätzte/berechnete Herkunft, veraltete Messzeitpunkte sowie ein tatsächlich verwendeter Ersatzwert müssen erkennbar bleiben. Wesentliche Einschränkungen einer konkreten Prognose oder gefährliche bzw. irreversible Folgen dürfen nicht ausschließlich hinter einem Info-Symbol stehen. Allgemeine medizinische Einordnung und ausführliche Methoden können in den zugeordneten Details liegen.
- **Datenschutz und Sicherheit:** erforderliche Einwilligungen, Datenverwendung, tatsächliche Sicherheitsprobleme und Folgen einer Löschung kontextbezogen sichtbar halten. Keine Kürzung, die zu einer irreführenden Zusicherung führt. Synthetische Vorschauen bleiben ausdrücklich getrennt gekennzeichnet.
- **Barrierefreiheit:** Info-Aktionen besitzen verständliche zugängliche Namen, sichtbaren Tastaturfokus und ausreichend große Touch-Ziele (mindestens 44 × 44 CSS-Pixel). Informationen müssen durch Klick, Touch und Tastatur erreichbar sein; Hover oder das HTML-`title`-Attribut allein reichen nicht. Auf-/Zuklappzustand muss zugänglich sein. Escape schließt den geöffneten Infobereich und stellt den Fokus am Auslöser wieder her. Kein Abschneiden oder horizontales Überlaufen auf schmalen Geräten.
- **Diagramme:** kurze Legenden statt Bedienungsabsätzen. Ausgewählte Messwerte kontextbezogen anzeigen; Bedienung und Datentabelle zugänglich halten. Erklärungen zu Reihen, Lücken und Skala liegen bei der Reihenauswahl. Keine Daten oder Interpretationsgrenzen zur optischen Vereinfachung entfernen.

Im Körpermodul setzt `BodyInfo.tsx` dies mit nativen, zunächst geschlossenen Info-Details um. Die gesamte beschriftete Zeile einschließlich Info-Symbol ist bedienbar; der Inhalt öffnet sich im Dokumentfluss, damit auf Smartphones keine schwebende Box abgeschnitten wird. Diagrammbedienung bleibt über die zugängliche Beschreibung verfügbar, ausgewählte Werte werden sichtbar. Der Fortschrittsbalken kann seine doppelte sichtbare Beschriftung ausblenden; sein zugänglicher Name bleibt erhalten. Bestehende andere Module werden erst in der späteren gesonderten globalen Designüberarbeitung angepasst.

Abnahmekriterien für neue Module: Hauptansicht ohne dauerhafte Anleitung, vollständige Informationen auf Abruf, sichtbare relevante Fehler/Warnungen, geprüfte Tastatur-/Touch-Bedienung sowie Smartphone-/Tablet-/Desktop-Ansicht in Light/Dark. Regressionstests müssen sowohl den geschlossenen Ausgangszustand als auch den Zugriff auf die vollständige Information prüfen.

Die Oberfläche nutzt lokal eingebundenes Inter und Lucide-Icons. Semantische CSS-Variablen in
`v2-app/src/styles/global.css` werden über Tailwind verwendet. Die Ausgangswerte für Hintergrund,
Karten, Petrol und Haupttext folgen dem Briefing; gedämpfter Text und Rahmen sind für Lesbarkeit
angepasst. Bei Petrolflächen wechselt die Textfarbe im dunklen Modus auf dunklen Text.

| Zweck        | Hell      | Dunkel    |
| ------------ | --------- | --------- |
| Hintergrund  | `#F5F7F9` | `#0E141B` |
| Karte        | `#FFFFFF` | `#18222D` |
| Primär       | `#0F766E` | `#5BC9B7` |
| Haupttext    | `#17212B` | `#F1F5F9` |
| Sekundärtext | `#526478` | `#A9B8CB` |
| Rahmen       | `#D6DFE6` | `#344655` |

Fokus, Erfolg, Warnung, Fehler und deaktivierte Zustände besitzen ebenfalls semantische Variablen.
Geprüfte Kontrastpaare: Primärfläche/Text 5,47:1 hell und 9,24:1 dunkel; Sekundärtext/Karte
6,08:1 hell und 7,97:1 dunkel. Fokus ist als sichtbarer 3-px-Rahmen implementiert.

Die UI-Bausteine umfassen Button, IconButton, Card, MetricCard, Badge, Input, Select, PageHeader,
EmptyState, LoadingState, ErrorState, Skeleton, ProgressBar, Tooltip und eine Auswahlleiste mit
Tastaturbedienung (`Tabs`). Die Shell verwendet ein natives Dialogelement. Die responsive
Diagrammgrundlage unterstützt leere, Lade- und Fehlerzustände und synthetische Werte.

Die Navigation gruppiert Übersicht, Körper & Performance, Ernährung, Geist & Wohlbefinden,
Gesundheit & Prävention sowie Analyse & System. Desktop und Tablet verwenden eine einklappbare
Sidebar; unter 768 px erscheint die untere Navigation mit vollständigem Menü und einer als Vorschau
markierten Schnelleingabe. Nicht implementierte Bereiche sind explizite Platzhalter.

Hell, Dunkel und System werden gerätelokal unter `health-os-theme` gespeichert. Das ist eine
unkritische Darstellungspräferenz, keine Gesundheitsinformation. Die HTML-Initialisierung setzt
das Theme vor dem React-Start; Änderungen des Betriebssystem-Themes werden im Systemmodus verfolgt.
Die Dashboard-Karten nutzen stabile Widget-IDs und leere Zustände; es gibt keine Persistenz oder
Drag-and-drop-Anordnung. Mobile Safe Areas und reduzierte Bewegung werden berücksichtigt.
Der optionale Beispieldatenmodus lebt ausschließlich im React-Arbeitsspeicher; die Werte sind klar
als synthetisch gekennzeichnet. Die Datumsausgabe verwendet die gespeicherte Profilzeitzone, nach
Ladefehlern vorübergehend die Browserzeitzone.

## Verbindliche grafische Modulreferenz

Körperentwicklung ist die grafische Referenz für alle zukünftigen Module. Vor Oberflächenänderungen die tatsächlichen Komponenten, Layoutklassen und Tokens in BodyPage und BodyAnalytics prüfen. PageHeader, Card, Reiternavigation, Inhaltsbreite, Typografie, Abstände und Formularbausteine wiederverwenden. Light/Dark und mobile Ansichten mit Körperentwicklung anhand synthetischer Screenshots vergleichen. Fachlich erforderliche Bedienmuster innerhalb dieses gemeinsamen Designs erhalten.
