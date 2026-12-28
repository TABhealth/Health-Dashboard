# Health OS V2 – Designsystem und App Shell

## Dashboard · verbindliche Designreferenz

Tracker zeigen Tage und Durchführungen getrennt. Im Mehrfachmodus erhöht Antippen den Stand, Minus und Plus bearbeiten den ausgewählten Tag. Die Jahresübersicht verwendet zwölf kleine Monatskalender mit Montag als erster Spalte. Routinen verwenden denselben Tageszähler auf Dashboard, Tages- und Wochenplan. Schlafdauer wird erst zur Anzeige auf Minuten gerundet und in Stunden und Minuten ausgegeben, auch in Diagrammen und Detailwerten.

Die geschützte Seite /aktivitaetstracker verwendet dieselbe Trackerkarte mit einer Seitenüberschrift und begrenzter Kalenderbreite. Mobil über Mehr erreichbar. Der Aktivitätstracker bleibt frei verschiebbar. Montag eröffnet die Kalenderwoche. Petrolfläche und gedrückter Zustand zeigen Markierungen an, eine feine Kontur kennzeichnet heute. Archivierte Kalender bleiben lesbar. Plus und Einstellungen öffnen den Namensdialog.

Das abgenommene Dashboard ersetzt Körperentwicklung als verbindliche Referenz für alle Module. Bestehende Ansichten werden erst auf gesonderten Auftrag angepasst. Umsetzung in [dashboard.css](v2-app/src/features/dashboard/dashboard.css) und [Elements.tsx](v2-app/src/features/dashboard/Elements.tsx).

### Typografie und Hierarchie

Inter für Text, Zahlen und Überschriften. Fließtext 400, Überschriften und Bedienelemente 500, aufrecht. Zahlen mit fester Ziffernbreite. Überschriften mit ausgewogenem Umbruch. Angaben in Pixeln beziehen sich auf die Standardschriftgröße 16 px, die Implementierung skaliert in rem.

| Verwendung | Größe | Gestaltung |
| --- | --- | --- |
| Seitentitel | 24–32 | Zeilenhöhe 1,13, Laufweite −0,032 em |
| Abschnitt oder Dialog | 22 | eng, Zeilenhöhe 1,25 |
| Kartentitel | 17 | Laufweite −0,014 em |
| Kennzahl | 22–30 | Zeilenhöhe 1,16, Laufweite −0,028 em |
| Normaltext außen / Karte | 16 / 15 | Zeilenhöhe 1,5 / 1,45 |
| Schaltfläche außen / Karte | 15 / 14 | mindestens 44 px Bedienhöhe |
| Sekundärangabe | 13 | Datum, Einheit oder Kontext nur bei Bedarf |

### Oberflächen und Raster

Die semantischen Farben stammen aus global.css. Hell und dunkel verwenden jeweils surface (#f5f7f9 / #0e141b), card (#ffffff / #18222d), ink (#17212b / #f1f5f9), muted (#526478 / #a9b8cb) und primary (#0f766e / #5bc9b7). Fokus bleibt über focus sichtbar. Erfolg, Warnung und Fehler benötigen zusätzlich ein Symbol oder eine Textaussage. Keine dekorativen Fotos oder Statusplaketten.

Die verfügbare Breite nach Abzug der Navigation entscheidet. Hauptfläche bis 128 rem, Außenabstand 16–44 px. Panel und Metric nutzen eine ruhige Fläche, 16 px Radius, einen dezenten 1-px-Rand und keine Schatten. Innenabstand 16–24 px, Kennzahlen 14–22 px. Abstand zwischen Bereichen 14–22 px. Untergruppen mit Abstand oder Trennlinie statt zweiter Karte.

- Ab 68 rem nutzbarer Breite bilden die sieben großen Karten im Standardlayout drei Spalten und gleich hohe Reihen. Von 42 bis unter 68 rem sind es zwei Spalten. Die höchste Karte bestimmt die Höhe der übrigen Karten. Bei längeren Listen oder geöffneten Details wächst das Raster ohne Abschneiden. Unter 42 rem stehen die Karten einspaltig und jeweils nur so hoch wie ihr Inhalt.
- Die gespeicherte Reihenfolge gilt auch für Tastatur und Screenreader. Kennzahlenleiste und Synchronisation belegen jeweils eine eigene Zeile mit natürlicher Höhe. Werden sie zwischen Karten platziert, beginnt danach eine neue Reihe. Es gibt keine automatische Umsortierung.
- Die Kennzahlenleiste nutzt unter 20 rem eine, danach zwei und ab 42 rem vier Spalten. Alle Kennzahlenkarten sind gleich hoch. Fehlende Werte erscheinen ausschließlich als Gedankenstrich. Unter 42 rem zeigt die Gewichtskarte nur Icon, Titel und Messwert mit Einheit. Der Verlauf bleibt in der großen Karte sichtbar. Ihr Pfeil oben rechts öffnet die Körperentwicklung, das Info-Symbol die Berechnungsdetails.
- Bei Supplements stehen Name (15 px, 400) und Menge (13 px, muted) untereinander. Die Checkbox sitzt mittig neben dem gesamten Textblock. Gleiche vertikale Abstände trennen die Einträge.
- Kartentitel verlinken zum Modul. Kontrollkästchen mit vollständig anklickbarem Label und Pfeiltasten-Schaltflächen im nativen Dialog. Speichern übernimmt den Entwurf, Standard verändert nur den Entwurf. Escape bricht ab. Eingabefelder übernehmen die gemeinsamen Fokusfarben und bleiben auf Touch-Geräten mit 16 px lesbar.

### Visualisierung und Zustände

Spark zeigt ab drei Messungen die letzten sieben Kalendertage ohne Linien über Datenlücken. Das Gewichtsdiagramm übernimmt Tagesmessungen, Trend und zugängliche Detailauswahl aus der Körperanalyse. Sichtbare Werte und Einheiten bleiben auch ohne Berührung lesbar. AmountRow zeigt nur bei vorhandenem Wert und positivem Ziel einen Balken. Die Füllung endet bei 100 %, der tatsächliche Wert bleibt sichtbar. Ringe verwenden dieselben Tageswerte und Ziele wie die Aktivitätsseite. Fehlende Zuordnungen bleiben gestrichelt.

Ein Strich bezeichnet fehlende Messungen, eine explizite Null bleibt sichtbar. Ladezustände, unvollständige Summen, leere Listen und Fehler unterscheiden. Erledigte Einträge zurücknehmen, Korrekturen erreichbar lassen. Bei Konflikten den aktuellen Stand laden und den Nutzer informieren. Bei der Abnahme beide Farbmodi, Zoom, Touch, Tastatur, lange Namen, leere und gefüllte Ansichten prüfen. Keine QA-Screenshots.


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

Die drei Gruppen aus MASTERPLAN.md und ihre Reihenfolge kommen aus src/config/navigation.ts. Ab 1024 CSS-Pixeln steht die einklappbare Sidebar bereit. Darunter führen Start, Heute, Eintragen, Woche und Mehr durch die App. Keine Links zu Platzhaltern.

Ernährung verwendet auf breiten Geräten zwei Spalten. Einheitliche Fokusflächen, Eingabefelder und aufklappbare Details gelten auch für Korrekturen und Zielverläufe. Im gemeinsamen Verlaufsdiagramm werden Werte mit Einheit nach verfügbarem Platz beschriftet. Alle Punkte bleiben einzeln abrufbar.

Hell, Dunkel und System werden gerätelokal unter `health-os-theme` gespeichert. Das ist eine
unkritische Darstellungspräferenz, keine Gesundheitsinformation. Die HTML-Initialisierung setzt
das Theme vor dem React-Start; Änderungen des Betriebssystem-Themes werden im Systemmodus verfolgt.
Dashboard-Anordnung und Sichtbarkeit sind pro Konto gespeichert. Im Dialog dienen beschriftete Pfeile und Kontrollkästchen der Bedienung per Tastatur und Touch. Standard setzt den Entwurf zurück. Mobile Safe Areas und reduzierte Bewegung werden berücksichtigt.
Das Dashboard zeigt ausschließlich Kontodaten. Synthetische Daten gehören in eigene lokale Testkonten. Die Datumsausgabe verwendet die gespeicherte Profilzeitzone, nach
Ladefehlern vorübergehend die Browserzeitzone.
