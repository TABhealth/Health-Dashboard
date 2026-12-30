# Health OS V2 – Designsystem und App Shell

## Gemeinsame Modulansichten · lokale Abnahme

[modules.css](v2-app/src/styles/modules.css) bündelt die bisherigen Dashboard-Tokens. Neue Regeln für Karten, Eingaben, Dialoge, Tabellen, Diagrammtexte und Zustände bleiben auf den Modulbereich begrenzt. Dashboard und eigenständiger Aktivitätstracker verwenden weiter die Trackerkomponente im Dashboard-Stil. Farben kommen aus dem aktiven hellen oder dunklen Thema.

- [UI-Bausteine](v2-app/src/components/ui.tsx) für Überschriften, Karten, Aktionen, Leerzustände, Kennzahlen (StatValue) und Unterseiten (ModuleTabs) wiederverwenden. Der aktive Reiter bleibt bei schmalen Ansichten im sichtbaren Bereich.
- Inter 400/500, tabellarische Zahlen, Kartentitel 17 px, Fließtext in Karten 15 px, Nebenwerte 13 px. Eingabeschrift 16 px und mindestens 44 px Höhe für Standardaktionen. Einheiten und fachliche Diagrammfarben erhalten.
- Die verfügbare Inhaltsbreite nach Abzug der Navigation entscheidet. Modulraster ab 42 rem zweispaltig, ab 68 rem dreispaltig, Wochenplan dann vier Spalten. Kompakte Kennzahlenstreifen dürfen mehr Spalten nutzen. Tabellen und Reiter bei Bedarf intern scrollen.

## Dashboard · verbindliche Designreferenz

Tracker zeigen Tage und Durchführungen getrennt. Im Mehrfachmodus erhöht Antippen den Stand, Minus und Plus bearbeiten den ausgewählten Tag. Die Jahresübersicht verwendet zwölf kleine Monatskalender mit Montag als erster Spalte. Routinen verwenden denselben Tageszähler auf Dashboard, Tages- und Wochenplan. Schlafdauer wird erst zur Anzeige auf Minuten gerundet und in Stunden und Minuten ausgegeben, auch in Diagrammen und Detailwerten.

Die geschützte Seite /aktivitaetstracker verwendet die gemeinsame Trackerlogik mit eigener breiter Ansicht, Auswahlreitern, Aktionsmenü und zwei Zeitraumkennzahlen. Die eigenständige Jahresansicht zeigt zwölf anklickbare Heatmaps ohne Tageszahlen. Die Monatsnamen und Summen stehen über den Feldern. Die gemeinsame Legende unterscheidet leere Tage und vier Petrolstufen für 1, 2, 3 und mindestens 4 Durchführungen. Das Raster hat drei Spalten, ab 40 rem Inhaltsbreite vier und ab 62 rem sechs. Die Dashboard-Karte behält ihre kompakte Darstellung. Aktive Reiter und Markierungen kombinieren --primary mit --on-primary in beiden Farbmodi. Mobil über Mehr erreichbar. Der Aktivitätstracker bleibt frei verschiebbar. Montag eröffnet die Kalenderwoche. Petrolfläche und gedrückter Zustand zeigen Markierungen an, eine feine Kontur kennzeichnet heute. Archivierte Kalender bleiben lesbar. Plus und Einstellungen öffnen den Namensdialog.

Das abgenommene Dashboard ersetzt Körperentwicklung als verbindliche Referenz für alle Module. Die 13 Modulansichten übernehmen diese Referenz lokal. Das Dashboard bleibt optisch unverändert. Umsetzung in [dashboard.css](v2-app/src/features/dashboard/dashboard.css) und [Elements.tsx](v2-app/src/features/dashboard/Elements.tsx).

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

- Ab 68 rem nutzbarer Breite bilden die sieben großen Karten im Standardlayout drei Spalten. Von 42 bis unter 68 rem sind es zwei Spalten. Jede Rasterzeile richtet sich unabhängig nach ihrem höchsten Inhalt. Nur innerhalb derselben Zeile werden die Karten auf gleiche Höhe gestreckt. Bei längeren Listen oder geöffneten Details wächst das Raster ohne Abschneiden. Unter 42 rem stehen die Karten einspaltig und jeweils nur so hoch wie ihr Inhalt.
- Die gespeicherte Reihenfolge gilt auch für Tastatur und Screenreader. Kennzahlenleiste und Synchronisation belegen jeweils eine eigene Zeile mit natürlicher Höhe. Werden sie zwischen Karten platziert, beginnt danach eine neue Reihe. Es gibt keine automatische Umsortierung.
- Die Kennzahlenleiste nutzt unter 20 rem eine, danach zwei und ab 42 rem vier Spalten. Kennzahlenkarten derselben Zeile sind gleich hoch. Fehlende Werte erscheinen ausschließlich als Gedankenstrich. Auf allen Geräten zeigt die Gewichtskarte nur Icon, Titel und die jüngste gemessene Gewichtsangabe des heutigen Profilkalendertags in kg. Ohne heutige Messung steht dort ein Gedankenstrich. Der Pfeil der Verlaufskarte öffnet die Körperentwicklung.
- Bei Supplements stehen Name (15 px, 400) und Menge (13 px, muted) untereinander. Die Checkbox sitzt mittig neben dem gesamten Textblock. Gleiche vertikale Abstände trennen die Einträge.
- Kartentitel verlinken zum Modul. Kontrollkästchen mit vollständig anklickbarem Label und Pfeiltasten-Schaltflächen im nativen Dialog. Speichern übernimmt den Entwurf, Standard verändert nur den Entwurf. Escape bricht ab. Eingabefelder übernehmen die gemeinsamen Fokusfarben und bleiben auf Touch-Geräten mit 16 px lesbar.

### Visualisierung und Zustände

Spark zeigt ab drei Messungen die letzten sieben Kalendertage ohne Linien über Datenlücken. Die Gewichtsentwicklung im Dashboard zeigt ausschließlich gemessene Werte von heute und den sechs vorherigen Kalendertagen. Mehrere Messungen bleiben sichtbar, leere Tage unterbrechen die Linie. Keine Trends, Ziele oder Legende. Der schwebende Tooltip funktioniert mit Maus, Touch und Tastatur ohne Größenänderung. Die Aktivitätskarte zeigt Ringe, Tageswerte und Schritte ohne Wochenaufklapper. Sichtbare Werte und Einheiten bleiben auch ohne Berührung lesbar. AmountRow zeigt nur bei vorhandenem Wert und positivem Ziel einen Balken. Die Füllung endet bei 100 %, der tatsächliche Wert bleibt sichtbar. Ringe verwenden dieselben Tageswerte und Ziele wie die Aktivitätsseite. Fehlende Zuordnungen bleiben gestrichelt.

Ein Strich bezeichnet fehlende Messungen, eine explizite Null bleibt sichtbar. Ladezustände, unvollständige Summen, leere Listen und Fehler unterscheiden. Erledigte Einträge zurücknehmen, Korrekturen erreichbar lassen. Bei Konflikten den aktuellen Stand laden und den Nutzer informieren. Bei der Abnahme beide Farbmodi, Zoom, Touch, Tastatur, lange Namen, leere und gefüllte Ansichten prüfen. Keine QA-Screenshots.


### Startseite und Begrüßung

Die Standardadresse und das Web-App-Manifest verweisen auf das Dashboard unter `/`. Direkte Moduladressen bleiben erhalten. Bei einem älteren Home-Bildschirm-Symbol mit fest gespeicherter Unterseite die Verknüpfung von der Startadresse aus neu anlegen. Das Fortsetzen einer geöffneten Seite ist kein Neustart.

Der Dashboard-Titel wechselt nach lokalem Kalendertag und Tagesabschnitt der Profilzeitzone. Morgens vor 11 Uhr, tagsüber ab 11 Uhr und abends ab 18 Uhr stehen jeweils vier kurze Begrüßungen zur Verfügung. Reloads ändern die Auswahl innerhalb eines Abschnitts nicht.

## Geführte Programme

Mobilitätsroutinen verwenden auf dem Dashboard dieselbe Zeile, Checkbox, Typografie und Erledigt-Markierung wie manuelle Routinen. Die Checkbox zeigt den Status schreibgeschützt an. „Öffnen“ führt ins Modul. Screenreader geben den automatischen Abschluss aus.

Mobilität & Haltung und Supplements teilen sich Seitenkopf, aktive Petrolreiter, Dialogabstände und Zeilen unter der Klasse `practice`. Ab 46 rem Inhaltsbreite stehen geplante und weitere Programme sowie Einnahmequote und Kalender paarweise. Die Tageskennzahl zählt bestätigte geplante Programme jeweils einmal. Ohne Plan steht ein Gedankenstrich. Die Wochenkennzahlen berücksichtigen auch freie und wiederholte Einheiten. Kennzahlenwerte stehen innerhalb jeder Zeile auf gleicher Höhe. Programme unter einer Minute zeigen Sekunden.

Der geführte Modus hebt Countdown, Anleitung und primäre Aktion hervor. Zwischen Übungen wartet der nächste Countdown auf den Start. Drei Säulendiagramme zeigen sechs Kalenderwochen einschließlich der laufenden Woche, ab 62 rem nebeneinander. Die X-Achse nennt den jeweiligen Montag, die Y-Achse trägt die Einheit direkt am oberen Ende. Tooltip und zugängliche Beschriftung nennen Zeitraum und Wert. Eine Woche ohne geplante Routine erhält „—“, eine unerfüllte Planung „0 %“. Erfolgshinweise verschwinden nach vier Sekunden, Fehlermeldungen bleiben sichtbar.

## Tageslisten, Routinen und Supplements

Die Einnahmeansicht übernimmt die Checkbox der Tagesliste und die Datumssteuerung der Aktivitätsringe. Die Tagesnavigation steht ab 46 rem Inhaltsbreite rechts, darunter mittig. „Heute“ erscheint nur bei einem früheren Datum. Bestätigte Einträge werden wie auf dem Dashboard zurückgenommen und durchgestrichen. Der Kalender unterscheidet vollständig, teilweise, ausgelassen, ohne Eintrag und nicht vorgesehen. Bei gleichzeitig offenen und ausgelassenen Einnahmen kombiniert er beide Kennzeichnungen. Geplante Wirkstoffdosen stehen als Liste mit Gültigkeitszeitraum und Einheit ohne relative Balken.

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

Ausdauer & Aktivität verwendet drei Kennzahlen mit den Kurzverläufen des Dashboards. Unter 42 rem Inhaltsbreite stehen Schritte und Gehen & Laufen nebeneinander, VO₂max folgt in voller Breite. Ab 42 rem stehen Aktivitätsringe und Ziele sowie die beiden Verlaufskarten paarweise nebeneinander. Trainingshistorie und Trainingsauswertung nutzen die volle Breite. Die Datumsauswahl betrifft die Ringe. Die Tages- und Wochenziele beziehen sich auf heute und die laufende Woche. Die Auswahl für Aktivität bestimmt auch den Zeitraum der Trainingsliste und Auswertung. Der VO₂max-Zeitraum ist separat wählbar.

Die Zeitachse reserviert für jeden Kalendertag denselben Platz. Fehlende Tage unterbrechen Linien, ein tatsächlicher Nullwert bleibt sichtbar. Schritte erscheinen ganzzahlig, VO₂max mit einer Nachkommastelle in ml/kg/min. Die VO₂max-Karte zeigt den letzten Messwert mit Datum, der Verlauf die Tagesmittel. Details schweben über dem Diagramm und sind per Maus, Touch und Tastatur erreichbar. Die Ausdaueransicht berücksichtigt gespeicherte Korrekturen ohne eigene Korrektur- und Synchronisationsbereiche.

Vitalwerte und Schlaf verwenden dieselbe Verlaufskarte wie Ausdauer. Die Zeitachse beschriftet je nach Breite drei bis fünf gleichmäßig verteilte Tage. Die fünf Vitalwertkarten zeigen den letzten Messwert der letzten sieben Tage und ab drei Messtagen einen Kurzverlauf. Fehlende Werte erscheinen als Gedankenstrich. Der persönliche Bereich zeigt ab sieben Messtagen das 10. bis 90. Perzentil der Tagesmittel im gewählten Zeitraum, ohne medizinische Bewertung.

Die sechs Schlafkennzahlen stehen je nach Platz in zwei, drei oder sechs Spalten. Nacht und Aktivitätsringe verwenden dieselbe Tagesnavigation. Hypnogramm und Verteilung benutzen dieselben Phasenfarben. Prozentangaben beziehen sich auf die erfassten Phasendauern ohne zusätzliche Bettzeit. Überlappungen verschiedener Phasen verhindern die Verteilung. Im Verlauf kennzeichnet die gestrichelte Linie das jeweils gültige Schlafziel. Der Durchschnitt berücksichtigt nur Nächte mit Dauer. Die drei Ansichten berücksichtigen Korrekturen weiterhin im Hintergrund. Erfolgreiches Speichern wird vier Sekunden schwebend bestätigt, Fehler bleiben sichtbar.

Die Kennzahlen nutzen gleich hohe Rasterzeilen auch bei 320 CSS-Pixeln. Große Dashboard-Karten bleiben innerhalb ihrer jeweiligen Zeile gleich hoch und mobil inhaltsabhängig. Der lokale Browsertest deckt 320, 390, 768, 1024, 1440 und 1920 CSS-Pixel in beiden Farbmodi ab. Die Vite-Warnung zur Bundle-Größe bleibt für die spätere Prüfung vorgemerkt.

Krafttraining nutzt dieselbe Modulbreite und Reiterleiste wie Ernährung. Start und Vorlagen zeigen eine kompakte Liste mit direkter Startaktion. In der Historie öffnen Zeilen die Satzdetails, der Stift die Korrektur. Das freie Training beginnt ohne Pflichtformular, der Name ist im Dreipunktmenü änderbar. Der kompakte Trainingskopf bleibt beim Scrollen sichtbar. Satznummer, Vorwert, Last, Wiederholungen und Abschluss teilen sich eine Zeile mit dem Aktionsmenü. Bei Halteübungen ersetzt die Zeit die Last- und Wiederholungseingabe. Abschlüsse sind durch Häkchen und dezente Grünfläche erkennbar. Auf breiten Bildschirmen nutzen Satzzeilen die Kartenbreite mit kompakten Eingabefeldern. Aktive Reiter verwenden Petrol mit kontrastierendem Text und innenliegendem Tastaturfokus. Die Übungssuche erhält ab 36 rem mehr Platz als der danebenliegende Filter. Erfolgsmeldungen schweben vier Sekunden über dem Inhalt und verschwinden beim Trainingsstart. Fehler und ausstehende Synchronisierung haben keinen automatischen Zeitablauf.

Die Statistik führt über Zeitraumwahl und Trainingsziele zu vier Kennzahlen. Volumensäulen beginnen bei null, die Kraftkurve skaliert auf die vorhandenen Werte. Die Zeichenfläche füllt auch für eine einzelne Einheit die Kartenbreite neben der Werteachse. Lange Reihen scrollen innerhalb der Karte bei fester Werteachse. Fehlende Werte lassen Lücken. Direkte Beschriftungen und schwebende Details bleiben ohne Layoutsprung erreichbar. Trainingsvergleiche und Übungsdetails folgen unter den Diagrammen.

Ernährung verwendet für Tagebuch, Bibliothek und Analyse dieselbe Inhaltsbreite, kompakte Abstände, mittige Datumsnavigation und einen sichtbaren Petrol-Fokus. Ab 48 rem Inhaltsbreite stehen Tageswerte und Flüssigkeit gleich hoch nebeneinander, darunter jeweils in eigener Höhe. Unter den Kalorien folgen fünf gleichwertige Nährstoffbereiche. Fehlende Werte erscheinen als Gedankenstrich, Teilsummen mit Kennzeichnung. Zucker hat eine Obergrenze („Überschritten“), Protein, Ballaststoffe und Flüssigkeit ein Mindestziel („Erreicht“). Kalorien, Kohlenhydrate und Fett bleiben neutral. Diese Darstellung ändert keine gespeicherten Ziele. Wasser lässt sich wie andere Einträge bearbeiten und löschen. Erfassung mit Vorschau und Tagesziele öffnen eigene Dialoge, auf kleinen Geräten am unteren Bildschirmrand. Die Bibliothek zeigt Einzelprodukte je 100 g oder 100 ml und zusammengesetzte Einträge pro gespeicherter Portion. Plus öffnet die vorausgefüllte Vorschau.

Die Analyse zeigt Kalendertage, Wochen ab Montag oder Kalendermonate, im laufenden Zeitraum bis heute. Die Säulen beginnen bei null. Fehlende Werte bleiben Lücken, gemessene Nullwerte erhalten einen Punkt. Eine gestrichelte Linie folgt dem jeweils gültigen Tagesziel. Schwebende Details sind per Maus, Touch und Tastatur erreichbar. Die Auswertung zählt nur Tage mit vollständiger Summe für den gewählten Wert. Reine Wassereinträge zählen allein zur Flüssigkeitsauswertung. Die Zielerreichung vergleicht die Summe der auswertbaren Werte mit der Summe ihrer historischen Ziele und lässt Tage ohne Ziel aus. Der Tagesvergleich zeigt bis zu sieben erfasste Tage pro Seite, inklusive Teilsummen und nur am jeweiligen Tag gemessenem Gewicht.

Hell, Dunkel und System werden gerätelokal unter `health-os-theme` gespeichert. Das ist eine
unkritische Darstellungspräferenz, keine Gesundheitsinformation. Die HTML-Initialisierung setzt
das Theme vor dem React-Start; Änderungen des Betriebssystem-Themes werden im Systemmodus verfolgt.
Dashboard-Anordnung und Sichtbarkeit sind pro Konto gespeichert. Im Dialog dienen beschriftete Pfeile und Kontrollkästchen der Bedienung per Tastatur und Touch. Standard setzt den Entwurf zurück. Mobile Safe Areas und reduzierte Bewegung werden berücksichtigt.
Das Dashboard zeigt ausschließlich Kontodaten. Synthetische Daten gehören in eigene lokale Testkonten. Die Datumsausgabe verwendet die gespeicherte Profilzeitzone, nach
Ladefehlern vorübergehend die Browserzeitzone.

## Körperentwicklung · lokale Überarbeitung

Gewicht, 7-Tage-Trend und Zielfortschritt stehen in einer kompakten Kennzahlenzeile. Fehlende Werte erscheinen als Gedankenstrich. Der Verlauf nutzt die ganze Inhaltsbreite auf der Kartenfläche. Messwert und Zeitraum bleiben sichtbar, Messfenster und Datenreihen teilen sich ein Menü. Zielgewicht und Zielpfad sind zunächst ausgeblendet und einzeln zuschaltbar. Nur sichtbare Reihen bestimmen die Y-Skala und die Legende. Die Trendkarte zeigt ausschließlich das 7-Tage-Mittel oder einen Gedankenstrich. Die langfristige Rate steht separat unter „Veränderungsraten“. Punktbeschriftungen richten sich nach dem verfügbaren Platz. Messpunkte zeigen bei Maus, Touch und Tastatur ein schwebendes Detailfenster innerhalb der Diagrammbreite. Die Auswahl verändert weder Kartenhöhe noch nachfolgenden Inhalt. Escape schließt das Fenster auch ohne Fokus im Diagramm. Unter den Analysekarten bündelt „Weitere Messwerte“ als eigenständige Klappkarte zusätzliche Werte und die Auswahl zur Korrektur. Versionsdaten bleiben gespeichert. Körpermaße und Fotos verwenden denselben Seitenkopf und dieselben Oberflächen.
