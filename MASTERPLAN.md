# Health OS 2027 – Masterplan

## Zweck und Leitplanken

Health OS ist ein privates, langfristig erweiterbares System für Selbstbeobachtung, Planung und Reflexion. Es ersetzt keine ärztliche Diagnose oder Behandlung. V1 bleibt unverändert; V2 entsteht ausschließlich auf dem Branch `health-os-v2`.

Das System soll tägliche Eingaben auf **10–15 Minuten** begrenzen, Daten verständlich visualisieren und aus den eigenen Daten lernbare Muster sichtbar machen. Persönliche Ziele, Messwerte, Diagnosen, Medikamente, Zugangsdaten und API-Schlüssel gehören niemals in dieses Repository. Ziele werden pro Nutzerkonto als private, bearbeitbare Einstellungen gespeichert.

## Zielbild 2027

- Ein responsives, installierbares PWA-Dashboard für Desktop und Mobilgeräte.
- Private Anmeldung und private Datenhaltung in Supabase; eine statische GitHub-Pages-Auslieferung enthält nur den Client-Code und öffentliche Konfiguration.
- Ein Wochenrückblick mit Trends, Datenqualität und nächsten sinnvollen Schritten – keine medizinischen Empfehlungen.
- Manuelle Erfassung zuerst; Import und externe Integrationen nur als später zu prüfende Optionen.

## Die 16 Module

| # | Modul | Kernfrage | Standardintervall |
|---|---|---|---|
| 1 | Körper & Komposition | Wie entwickeln sich Gewicht und Umfänge? | Gewicht täglich/optional, Review wöchentlich |
| 2 | Ernährung & Mahlzeiten | Decken Energie, Makros und Lebensmittelmuster den Plan? | täglich |
| 3 | Mikronährstoffe | Sind Nährstoffziele und Quellen nachvollziehbar? | täglich, Wochenmittel |
| 4 | Hydration | Passt die Trinkmenge zum eigenen Ziel? | täglich |
| 5 | Krafttraining | Werden Übungen, Sätze und Progression dokumentiert? | je Training |
| 6 | Ausdauer & Alltagsbewegung | Wie sind Dauer, Intensität und Schritte? | täglich/je Einheit |
| 7 | Mobilität, Balance & Koordination | Werden Beweglichkeit und Koordination gepflegt? | 2–4×/Woche |
| 8 | Schlaf | Wie sind Dauer, Qualität und Regelmäßigkeit? | täglich |
| 9 | Erholung & Stress | Wie werden Belastung und Erholung wahrgenommen? | täglich, Review wöchentlich |
| 10 | Fokus, Gedächtnis & Lernen | Welche Routinen unterstützen kognitive Ziele? | täglich/je Session |
| 11 | Prävention & Vorsorge | Sind selbst gesetzte Erinnerungen und Termine im Blick? | monatlich/bei Termin |
| 12 | Gewohnheiten & Routinen | Welche wiederkehrenden Handlungen gelingen? | täglich |
| 13 | Befinden & Journal | Welche subjektiven Notizen geben Kontext? | täglich/bei Bedarf |
| 14 | Supplemente & Medikamente | Wurde etwas wie privat geplant eingenommen? | täglich; keine Dosierungsberatung |
| 15 | Experimente | Was wurde mit Hypothese und Sicherheitsrahmen getestet? | nach Protokoll |
| 16 | Datenqualität & Integrationen | Wie vollständig, verlässlich und herkunftsklar sind Daten? | täglich/monatlich |

## Wochenrhythmus (anpassbare Vorlage)

| Tag | Schwerpunkt | Minimaler Eintrag |
|---|---|---|
| Mo | Kraft A + Ernährung planen | Training, Mahlzeiten, Schlaf |
| Di | Ausdauer + Mobilität | Bewegung, Befinden |
| Mi | Kraft B + Lernblock | Training, Fokus |
| Do | lockere Ausdauer/Koordination | Bewegung, Schlaf |
| Fr | Kraft C + Wochenvorbereitung | Training, Mahlzeiten |
| Sa | längere Aktivität oder aktive Erholung | Bewegung, Journal |
| So | 10-Minuten-Wochenreview | Trends, Planung, Experiment-Check |

Der Wochenplan ist keine Vorgabe, sondern eine private Einstellung. Bei Krankheit, Schmerzen oder ärztlichen Anweisungen hat Gesundheit Vorrang vor jedem Ziel.

## Ernährung und Nährstoffe

Die App speichert keine universellen Sollwerte als Fakten. Nutzer können private Ziele nach eigener fachlicher Beratung festlegen. Das Datenmodell unterstützt Energie, Protein, Kohlenhydrate, Fett, Ballaststoffe, Zucker, gesättigte Fettsäuren, Salz/Natrium sowie Vitamine A, C, D, E, K, B1, B2, B3, B5, B6, B7, B9, B12 und Mineralstoffe Calcium, Eisen, Magnesium, Kalium, Zink, Jod, Selen und Phosphor. Weitere Nährstoffe bleiben erweiterbar.

Pro Nährwert wird Einheit, Quelle und Vertrauensgrad gespeichert. Tages- und Wochenansichten unterscheiden geschätzte, manuelle und importierte Werte. Lebensmittel- und Rezeptdaten sind private Nutzerdaten oder lizenzkonform gepflegte Referenzdaten; keine ungeprüften Gesundheitsversprechen.

## Trackingregeln

- **Täglich:** Datum, Schlaf, Befinden, Gewohnheiten; Ernährung/Trinken/Bewegung nur soweit erfasst.
- **Je Ereignis:** Mahlzeit, Training, Messung, Supplement-/Medikamenten-Check, Fokus-Session und Journalnotiz.
- **Wöchentlich:** Trend statt Tagesurteil, Trainingslast, Datenvollständigkeit, nächste Woche planen.
- **Monatlich:** Ziele, Vorsorge-Erinnerungen, Experimente und Datenexport prüfen.
- Fehlende Werte sind `unknown`, nicht automatisch null oder negativ.

## Experimente

Ein Experiment ist eine private, zeitlich begrenzte Beobachtung mit Name, Hypothese, Start/Ende, Messgrößen, erwarteter Belastung, Abbruchkriterien und Ergebnisnotiz. Es darf keine Diagnose, Therapie oder riskante Selbstbehandlung anleiten. Bei Warnzeichen oder Unsicherheit: Experiment beenden und medizinischen Rat einholen.

## Erfolgskriterien

1. Ein Nutzer kann ohne sensible Daten im Repository sein eigenes Dashboard einrichten.
2. Häufige Tageserfassung ist mobil in höchstens 10–15 Minuten möglich.
3. Jede Messung zeigt Herkunft, lokale Zeit, Zeitzone und Änderungsstatus.
4. Private Daten sind mit RLS für andere Nutzer nicht lesbar oder änderbar.
5. Der Wochenreview zeigt Trends nur bei nachvollziehbarer Datenbasis.

## Nicht im Umfang von V2-MVP

Keine medizinische Diagnostik, keine automatischen Therapieempfehlungen, keine Garantie für Wearable-/Health-API-Integrationen, kein öffentliches Teilen persönlicher Daten und keine Produktionseinrichtung in dieser Planungsphase.
