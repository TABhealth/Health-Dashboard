# Health OS V2 – Designsystem und App Shell

Die Oberfläche nutzt lokal eingebundenes Inter und Lucide-Icons. Semantische CSS-Variablen in
`v2-app/src/styles/global.css` werden über Tailwind verwendet. Die Ausgangswerte für Hintergrund,
Karten, Petrol und Haupttext folgen dem Briefing; gedämpfter Text und Rahmen sind für Lesbarkeit
angepasst. Bei Petrolflächen wechselt die Textfarbe im dunklen Modus auf dunklen Text.

| Zweck | Hell | Dunkel |
|---|---|---|
| Hintergrund | `#F5F7F9` | `#0E141B` |
| Karte | `#FFFFFF` | `#18222D` |
| Primär | `#0F766E` | `#5BC9B7` |
| Haupttext | `#17212B` | `#F1F5F9` |
| Sekundärtext | `#526478` | `#A9B8CB` |
| Rahmen | `#D6DFE6` | `#344655` |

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
