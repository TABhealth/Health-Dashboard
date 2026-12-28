# Health OS 2027 – UI- und UX-Backlog

## Finalisierungsstand · 21.12.2026

Navigation, Dashboard-Reihenfolge, gemeinsame Gestaltung von Formularen, Tabellen und Dialogen sowie responsive Diagrammwerte sind lokal überarbeitet. Bei der visuellen Abnahme besonders lange Beschriftungen, dichte Diagramme, die Reihenfolge auf kleinen Bildschirmen und die Lesbarkeit in beiden Farbmodi prüfen. Frühere Einträge sind Befunde vom jeweils genannten Stand und ersetzen keine aktuelle Geräteabnahme.

Stand: 3. Dezember 2026. Sammlung für spätere, gesondert freizugebende Verbesserungen. Die folgenden globalen Wünsche bleiben offen. Die ausdrücklich freigegebene lokale Korrektur von Modul 1.2.1 ist darunter gesondert dokumentiert.

## Begrenzte Umsetzung in Modul 1.2.1

**Ergänzung:** Der Nutzer konkretisiert als Hauptursache der Überladung zu viele dauerhaft sichtbare Beschreibungen und Begleittexte. Im Körpermodul lokal umgesetzt: knappe Bezeichnungen/Werte, Info-Symbole mit optionalen Details, kontextbezogene Fehler und Mindestdatenhinweise. Keine rein dekorativen Erklärabsätze in Gewichtskarten. Die Regeln in [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) gelten verbindlich für neue Module. UI-01 bis UI-04 bleiben für andere bestehende Module offen; dort bei späterer Freigabe ausdrücklich auch Textmenge, Wiederholungen und Platzierung von Methoden prüfen. Keine globale Textänderung in diesem Auftrag.

Die manuelle Abnahme des Körpermoduls ergab 26/29 bestandene Prüfungen; überladene Körperübersicht und fehlende bzw. schwer unterscheidbare Anzeigen wurden konkret benannt. Lokal umgesetzt: einzelne Kennzahlenboxen durch flache Übersicht ersetzt, Gewicht/Trend mit Veränderungsrate/kompaktes Ziel priorisiert, zentrale Diagrammkarte erhalten, sekundäre Bereiche und Reihenerklärungen aufklappbar. Keine Funktion entfernt. Dashboard-Gewichtsentwicklung an tatsächliche Daten angebunden; Trend-/Zielreihen unterscheidbarer. Vorher-/Nachher-Aufnahmen und Testnachweise: [body-1.2.1-review.md](v2-app/docs/body-1.2.1-review.md). Erneute manuelle Abnahme steht aus.

**Weiterhin offen:** modulübergreifende Hierarchie, kompaktere globale Dashboard-/Routineübersichten, konsistente Kartendichte und eine mögliche spätere Unter-Navigation für umfangreiche Körperdetails. Die jetzige Korrektur ist keine globale Designfreigabe. Bei der späteren UI-Runde insbesondere die gemeinsame Diagrammskala bei weit entfernten Zielwerten und die Auffindbarkeit aufklappbarer Erklärungen mit dem Nutzer prüfen; keine automatische Skalierung einführen, die Zielwerte versteckt.

## Grundlage und Priorität

Der Nutzer hat den manuellen Cloud-Praxistest auf Windows-PC, iPhone und iPad erfolgreich abgeschlossen. Anmeldung, Darstellung, Routineverwaltung und geräteübergreifende Datensynchronisierung funktionieren. Gemeldet wurden lediglich kleinere optische Verbesserungsmöglichkeiten: teilweise überladene Übersichten und einzelne Boxen. Es wurden noch keine konkreten betroffenen Boxen oder zusätzlichen Screenshots benannt. Die folgenden Maßnahmen sind daher Prüfaufträge, keine bereits bestätigten Einzeldefekte.

| ID    | Bereich                                                        | Beobachtung / späterer Prüfauftrag                                                                                                                                                           | Abnahmekriterium                                                                                                            |
| ----- | -------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| UI-01 | Übersichten, insbesondere Dashboard und Tages-/Wochenansichten | Teilweise überladene Übersichten gemeldet. Im nächsten UI-Auftrag konkret verorten; Gewichtung wichtiger Informationen, Wiederholungen und gleichzeitig sichtbare Nebeninformationen prüfen. | Hauptaufgabe und Fortschritt schnell erkennbar; keine vorhandenen Funktionen oder tatsächlichen Fortschrittsdaten verloren. |
| UI-02 | Einzelne Boxen und Karten                                      | Kleinere optische Verbesserungen gemeldet, genaue Stellen noch zu bestimmen. Abstände, Innenabstände, Textmenge und Höhen auf Smartphone, Tablet und Desktop prüfen.                         | Kompakte, gut lesbare Boxen ohne abgeschnittene Inhalte oder horizontales Überlaufen.                                       |
| UI-03 | Visuelle Hierarchie und Konsistenz                             | Als mögliche Abhilfe zu UI-01/UI-02 Überschriften, sekundäre Texte, Statusangaben und Nebenaktionen auf einheitliche Gewichtung prüfen. Kein bestätigter zusätzlicher Fehler.                | Wichtigste Aktion klar erkennbar; bestehende Farben, Typografie sowie Light und Dark Mode bleiben konsistent.               |
| UI-04 | Mobile Bedienbarkeit                                           | Jede spätere Verdichtung auf iPhone/iPad gegen zu kleine Touchflächen oder versteckte Aktionen prüfen. Aktuell kein Funktionsmangel gemeldet.                                                | Tastaturfokus, Formularbeschriftungen, Touchflächen und vergrößerte Schrift bleiben nutzbar.                                |

## Vorgehen bei späterer Freigabe

1. Konkrete Seiten und Boxen anhand von ausschließlich synthetischen Beispielen und Screenshots benennen.
2. Kleine, getrennt prüfbare Anpassungen priorisieren; vorhandenes Designsystem, Petrol/Mint, Light/Dark und Service-/Routine-Architektur beibehalten.
3. Leere und befüllte Zustände auf Smartphone, Tablet und Desktop prüfen; vorhandene UI-/Regressionstests erhalten und bei Verhaltensänderungen ergänzen.
4. Änderungen erst nach gesonderter Freigabe umsetzen und erneut abnehmen lassen.

Keine neue Designbibliothek, Gesundheitsmodule, Fortschrittsberechnung oder Datenbankänderung aus diesem Backlog ableiten. Die Punkte verhindern den abgeschlossenen synthetischen Cloud-Testbetrieb nicht. Produktive Sicherheit, E-Mail-Zustellung, Datensicherung und Wiederherstellung sind davon getrennte offene Freigabethemen: [CLOUD_TEST_DEPLOYMENT.md](CLOUD_TEST_DEPLOYMENT.md).

## Ern?hrung ? manuelle Abnahme am 06.12.2026

Die funktionale manuelle Abnahme von Modul 2 ist erfolgreich abgeschlossen. Die optische Darstellung entspricht noch nicht den Vorstellungen des Nutzers. Nach Fertigstellung s?mtlicher Funktionen die Ern?hrungs?bersicht in die grundlegende modul?bergreifende Design- und UX-Optimierung einbeziehen. Informationsdichte, Hierarchie, Formulare und kompakte mobile Eingabe gemeinsam pr?fen. Die funktionale Abnahme ist keine visuelle Abnahme. Konkrete Einzel?nderungen werden in der sp?teren Designphase festgelegt.

## Krafttraining – vorläufige Gestaltung akzeptiert, 9. Dezember 2026

Der Nutzer akzeptiert die aktuelle Gestaltung vorläufig. Weitere optische Verbesserungen werden in der globalen Designphase bearbeitet. Insbesondere interaktive Diagramme, Langzeitachsen, die Darstellung sekundärer Muskelgruppen und die visuelle Verdichtung der Bibliothek prüfen. Die manuelle funktionale Gesamtabnahme ist durch diese optische Akzeptanz nicht ersetzt. Abschlussprüfung und Bereitstellungsfreigabe getrennt dokumentieren.
