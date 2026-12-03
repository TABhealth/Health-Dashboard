# Health OS 2027 – Modul 1.2: Körper-Dashboard und Analysen

**Lokale Importprüfung 1.3.2:** Tatsächlich über HTTP-Mock und geschützte RPCs importierte synthetische Messungen werden unverändert vom Body-Service und dieser Analyseschicht gelesen. 7-/30-Tage-Trends, Statistik, Zielfortschritt und Diagramme im lokalen API-/Browsertest geprüft; keine neue Formel oder Persistenz berechneter Kennzahlen. Manuelle Quellen bleiben getrennt. 12 neue responsive Import-Aufnahmen und Testnachweise: [local-import-foundation.md](v2-app/docs/local-import-foundation.md). Noch keine echte Withings- oder Cloud-Integration.

**Manuelle Abnahme abgeschlossen:** Am 3. Dezember 2026 bestätigt der Nutzer **13/13 bestandene erneute Prüfungen** für Modul 1.2 einschließlich 1.2.1. Modul 1.1 bleibt mit 24/24 abgenommen. Frühere 26/29-Ergebnisse und Hinweise auf ausstehende Abnahme darunter bleiben als Historie erhalten. Für Modul 1.3.1 ist nur die Machbarkeits-/Sicherheitsplanung freigegeben, keine tatsächliche Withings-Verbindung. Bestehende Berechnungen und Daten bleiben unverändert. Entwurf: [WITHINGS_INTEGRATION.md](WITHINGS_INTEGRATION.md).

**Ergänzung Modul 1.2.1 – Texte auf Abruf (3. Dezember 2026):** Dauerhafte Seitenbeschreibung, Bedienungsabsatz am Diagramm, doppelte Fortschrittsbeschriftung und ausführliche Methoden in Kennzahlen entfernt bzw. in zunächst geschlossene, beschriftete Info-Details verschoben. Trend-/Zielmethode, jüngster Zielbeginn, Diagrammhilfe, Formulareinordnung und medizinische Einordnung bleiben erreichbar. Konkrete Mindestdatenhinweise, relevante Ersatzwertkennzeichnung, Messdatum, Fehler und Warnung beim Entfernen eines bestehenden Ziels bleiben kontextbezogen sichtbar. Werte, Berechnungen, Historie und Funktionen unverändert. Tastatur/Enter, Escape mit Fokusrückgabe und Touch im tatsächlichen lokalen Browser bestanden; 390/768/1440 px in beiden Themes, sichtbare Diagrammreihen und Demo-Erhalt erneut geprüft. **114 Frontend-/Unit-Tests**, 178 DB-Tests und die bisherigen lokalen Regressionen bestanden. Aktuelle Screenshots: `qa-screenshots/body-review/minimal-*`; ältere `after-*` bleiben als Vergleich erhalten. Verbindliche Regeln für zukünftige Module: [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md). Andere Module werden später angepasst; erneute Nutzerabnahme weiterhin offen.

## Korrekturstand Modul 1.2.1 – 3. Dezember 2026

Manuelle Abnahme laut Nutzer: **26/29 Prüfungen bestanden**, noch keine endgültige Freigabe. Die Korrekturen sind lokal umgesetzt und erneut zur manuellen Abnahme vorgelegt. Vollständige Ursachenanalyse, Testmatrix, Screenshots und Anleitung: [body-1.2.1-review.md](v2-app/docs/body-1.2.1-review.md).

Der 7-Tage-Trend war im geprüften Chrome bereits gezeichnet, aber schlecht von Tagespunkten unterscheidbar. Er ist jetzt kräftiger; der zuvor standardmäßig ausgeschaltete 30-Tage-Trend ist eingeschaltet und kontrastreich gestrichelt. Zielpfad und Zielgewicht haben sichtbare Einzelmarker; die Oberfläche erklärt den erst kürzlich gespeicherten Zielbeginn. Keine historischen Ziele ergänzt. Zusätzlich behoben: unsichtbare isolierte Punkte in mehrpunktigen, unterbrochenen Linienreihen.

Das große Hauptdashboard-Diagramm war tatsächlich noch ein leerer Vorschau-Platzhalter. Es nutzt jetzt tatsächliche Tageswerte und den 7-Tage-Trend aus derselben Analyselogik wie das Körpermodul. Ein benutzergebundener Provider teilt den Abruf zwischen Karte und Diagramm, liest die gespeicherte Zeitzone erneut und verwirft veraltete Antworten. Aktualisierung bei Seitenöffnung, Fokus/Rückkehr und Körperdatenänderung; keine Echtzeit-Synchronisierung. Die separate Beispieldatenvorschau bleibt getrennt.

Die Körperübersicht priorisiert Gewicht, Trend mit Veränderungsrate, Diagramm, Zielfortschritt und Erfassung. Statistik, Prognose, Datenqualität und Historie bleiben in flacheren Detailbereichen verfügbar. Keine globale Neugestaltung, neue Migration oder Abhängigkeit. **112 Frontend-/Unit-Tests und 178 Datenbanktests** sowie sämtliche bestehenden lokalen Integrations-, Recovery- und Browserprüfungen bestanden. 36 tatsächliche Pixelvergleiche der sechs Reihen bei 390/768/1440 px in Light/Dark plus drei separate historische Fixture-Prüfungen bestanden. Bestehende Demo-Messungen und Zielversionen vor/nach der Prüfung identisch; Passwort unverändert. Format, Typecheck, Lint, Build und CSP bestanden. Die folgenden älteren Zahlen bleiben als Implementierungshistorie erhalten.

Stand: 2. Dezember 2026. Ausschließlich lokale Entwicklung mit synthetischen Testkonten. Modul 1.1 wurde durch den Nutzer mit **24/24 bestandenen manuellen Prüfungen** abgenommen. Modul 1.2 wird separat zur manuellen Abnahme vorgelegt; keine Cloud-Migration oder Bereitstellung. Alle vorherigen lokalen Änderungen bleiben erhalten.

## Architektur und Datenabruf

Die bestehenden 28 Migrationen reichen aus. Keine neue Tabelle, Migration, berechnete Datenbankspalte, zusätzliche Abhängigkeit oder Änderung der Routine Engine. Die aus Modul 1.1 generierten Datenbanktypen bleiben unverändert gültig.

| Schicht          | Dateien / Aufgabe                                                                                                                                                                                                                                                                |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Datenzugriff     | Bestehender `features/body/service.ts`: vollständige Messungs- und Einstellungshistorie unter RLS und an die SDK-Sitzung gebunden. Jetzt Cursor-Paginierung in Seiten zu 500 statt wachsender OFFSET-Abfragen; Indizes `(user_id,id)` und `(user_id,revision)` bestehen bereits. |
| Aufbereitung     | `analytics/prepare.ts`: neueste Revisionen, Löschungen, Zeitzone, Tagesauswahl, Messwertprojektion und Zeiträume.                                                                                                                                                                |
| Statistik        | `analytics/statistics.ts`: Kalenderfenster, deskriptive Statistik, Monatsvergleich und lineare Regression.                                                                                                                                                                       |
| Ziele / Prognose | `analytics/goals.ts`: zeitbezogene Zielversion, linearer Pfad, Fortschritt, bedingte Schätzung mit Sperrkriterien.                                                                                                                                                               |
| Zusammensetzung  | `analytics/analyze.ts`: reine Zusammenstellung von Reihen und Kennzahlen; keine Netzwerk- oder Datenbankschreibvorgänge.                                                                                                                                                         |
| Visualisierung   | `analytics/BodyChart.tsx`, `BodyAnalytics.tsx`: responsives SVG, Interaktion, Auswahl und Detailbereiche.                                                                                                                                                                        |
| Testdaten        | `analytics/synthetic.ts`: ausschließlich von Tests importierte Mehrmonatshistorien mit Schwankungen, Lücken und Mehrfachmessungen; keine Beispieldaten im normalen Analysebetrieb.                                                                                               |

Historie wird einmal pro Datenladung vollständig gelesen; Filterwechsel berechnen aus dem Arbeitsspeicher neu, ohne weitere API-Abfragen. Neue Korrektur- und Löschversionen bleiben erhalten, gehen aber nur über die jeweils aktuelle Version in die Analysen ein. Es gibt keinen persistenten Messwert-Cache und keine Messwerte in URLs, LocalStorage, Konsolen- oder Analytics-Logs. Die bereits vorhandene getrennte Dashboard-Vorschau bleibt von den echten Kontodaten getrennt.

Die bisherigen Vorschau-Diagramme (`TrendChart`) besitzen weder echte Datumsachsen noch Lücken-/Quellen-/Interaktionslogik. Sie bleiben für ihre synthetische Vorschau erhalten. Das neue Diagramm verwendet SVG, ResizeObserver, native Checkboxen und vorhandene Designbausteine. Eine zusätzliche Chart-Bibliothek mit weiterem Lizenz-, Sicherheits- und Bundle-Prüfbedarf war deshalb nicht erforderlich. Pro Reihe werden gemeinsame SVG-Pfade statt eines DOM-Elements pro Messwert verwendet. Achsenbeschriftungen bleiben bei schmalen Breiten lesbar; die Ansicht reagiert auf die tatsächliche Containerbreite.

## Einheitliche Tagesauswahl

1. Nur die höchste, nicht gelöschte Revision jeder stabilen Messungs-ID berücksichtigen.
2. Tatsächlichen Messzeitpunkt in die **gespeicherte Nutzerzeitzone** projizieren. Diese Analyseprojektion ändert weder `local_date` noch Zeitzoneninformationen der Historie.
3. Pro lokalem Tag die erste gültige Gewichtsmessung im Fenster wählen. Standard: **04:00 einschließlich bis 10:00 ausschließlich**.
4. Ohne Fenstermessung die früheste gültige Gewichtsmessung des Tages wählen.
5. Gleiche Zeitpunkte nach der stabilen `measurement_id` ordnen; Eingangsreihenfolge und Revisions-ID entscheiden nicht.

Das Fenster ist unter „Tagesauswahl und Messfenster“ konfigurierbar. Es gilt für die aktuelle Körperanalyse-Ansicht und wird nicht gespeichert; nach Verlassen/Neuladen wieder 04–10 Uhr. Die kompakte Hauptdashboard-Karte verwendet immer das ausdrücklich beschriftete Standardfenster. Übernacht-Fenster werden kontrolliert abgewiesen. Sommer-/Winterzeit wird über Temporal und IANA-Zeitzonen berücksichtigt; Kalenderfenster zählen Tage und keine angenommenen 24-Stunden-Blöcke.

**Andere Messwerte stammen ausschließlich aus derselben ausgewählten Tagesmessung.** Fehlt etwa der Körperfettanteil darin, bleibt dieser Tageswert unbekannt, auch wenn am Abend ein Fettanteil erfasst wurde. Es wird kein künstlicher zusammengesetzter Waagendatensatz erzeugt. Die optional zuschaltbaren Einzelmessungen und die vollständige Historie enthalten weiterhin jeden tatsächlich verfügbaren Wert mit seinem eigenen Zeitpunkt und seiner Quelle. Die bestehende separate Übersicht „Weitere zuletzt verfügbare Messwerte“ zeigt nach wie vor ausdrücklich das jeweilige tatsächliche Datum, keinen als gemeinsam ausgegebenen Tagesdatensatz.

## Kalenderbasierte Trends und Zeiträume

Für einen Endtag `d` enthält das N-Tage-Fenster die lokalen Tage `d − (N − 1)` bis `d`, jeweils einschließlich. Pro Tag höchstens ein repräsentativer Gewichtswert. Mittelwert = Summe der vorhandenen Tageswerte geteilt durch deren Anzahl.

- 7-Tage-Trend: mindestens **4 verschiedene Messtage** im Fenster.
- 30-Tage-Trend: mindestens **15 verschiedene Messtage** im Fenster.
- Unterhalb dieser Basis: kein Trendwert, mit sichtbarer Erklärung und Zähler.
- Fehlende Tage werden weder mit 0 aufgefüllt noch interpoliert oder mit der letzten Messung fortgeschrieben.

Diese Schwellen sind technische Produktentscheidungen und keine medizinisch validierten Grenzen. Ein gleitender Mittelwert kann auch an einem Tag ohne Einzelmessung berechnet werden, wenn genügend echte Messtage in seinem Kalenderfenster liegen; das ist ein gekennzeichneter berechneter Trend, keine erfundene Tagesmessung. Die vollständige Historie liefert den erforderlichen Lookback vor dem sichtbaren Zeitraum. Berechnungen verwenden vor dem Anzeige-Runden die ursprüngliche numerische Genauigkeit.

Filter: 7/30/90/180/365 Kalendertage einschließlich heute, Gesamthistorie ab erster Gewichtsmessung und eigener Zeitraum. „1 Jahr“ bedeutet hier ausdrücklich 365 Tage. Eigene Zeiträume ab 1900 müssen geordnet sein und spätestens heute enden. Bei ungültigen Eingaben werden Diagramm und zugehörige Analyseergebnisse ausgeblendet; keine scheinbar gültigen Ersatzwerte. Historische Filter kennzeichnen das Gewicht als „Gewicht am Zeitraumende“.

## Diagramme und Datenlücken

Gewicht: Einzelmessungen, repräsentative Tageswerte, 7-/30-Tage-Trend, Zielpfad und Zielgewicht sind getrennt schaltbar. Seit Modul 1.2.1 standardmäßig Tagesauswahl, beide Trends und bekannte Zielreihen; Einzelmessungen können zugeschaltet werden. Schalter und Erklärungen liegen unter „Datenreihen & Erläuterungen“. Bei Zeitraums- oder Messwertwechsel wird die Reihenansicht neu initialisiert. Alle elf Messwerttypen sowie BMI besitzen eine eigene Auswahl und eine ausdrücklich beschriftete Einheit, keine gemeinsame Skala inkompatibler Werte. Die vertikale Skala umfasst alle eingeschalteten Reihen; Zielreihen können zum genaueren Betrachten kleiner Gewichtsschwankungen ausgeschaltet werden. Leere Reihen werden erklärt, ihr Schalter ist deaktiviert.

Tagespunkte liegen auf dem jeweiligen Kalendertag; Einzelmessungen zusätzlich gemäß lokaler Uhrzeit. Linien verbinden nur aufeinanderfolgende Kalendertage mit tatsächlichem Reihenwert. Lücken und Zielversionswechsel erzeugen Linienunterbrechungen. Eine einzelne bekannte Zielposition wird als Punkt gezeigt. BMI wird mit der zum Messzeitpunkt gültigen Körpergröße aus Modul 1.1 berechnet, niemals gespeichert. Geschätzte Werte werden als solche angezeigt; es gibt keine Ableitung tatsächlich gewonnener Muskel-/Fettmasse aus kurzfristigen Änderungen.

Mausbewegung, Touch-Tippen sowie Pfeiltasten/Home/End wählen einen sichtbaren Punkt. Die hervorgehobene Auswahl hat eine lesbare Beschriftung mit Datum, Wert, Einheit, Quelle und Wertart; bei Einzelmessungen zusätzlich explizite UTC-Uhrzeit. Vertikales Scrollen bleibt auf Touch-Geräten möglich. Eine paginierte Textalternative enthält dieselben sichtbaren Reihen. Leere Daten, ausgeschaltete Reihen, Lade- und Fehlerzustände werden ausdrücklich unterschieden. Sehr nahe oder übereinanderliegende Punkte lassen sich zusätzlich über die Tastatur/Textansicht unterscheiden.

## Ziele und historische Stabilität

Es werden ausschließlich private Zielversionen aus Modul 1.1 verwendet. Für einen Analysetag gilt die höchste Revision, deren serverseitiger Erfassungszeitpunkt bis zum Ende dieses lokalen Tages liegt. Am selben Tag gilt dessen letzter Revisionsstand. Spätere Änderungen, Zielentfernung oder ein später neu gesetzter Starttermin verändern frühere Zielpfadabschnitte nicht. Der Pfad wird am Versionswechsel unterbrochen. Körpergrößenkorrekturen behalten die ausdrücklich dokumentierte rückwirkende BMI-Korrekturstrategie aus Modul 1.1.

**Vor der ersten gespeicherten Zielversion wird kein früher bekanntes Ziel erfunden.** Auch bei rückdatiertem Startdatum erscheint diese Zieldefinition im historischen Diagramm erst ab ihrem Erfassungstag. Ein gerade angelegtes Ziel kann deshalb zunächst nur einen Zielpunkt statt einer langen historischen Linie haben. Innerhalb der gültigen Version berechnet sich der Pfad dennoch aus deren konfiguriertem Ausgangsgewicht, Startdatum und Zieltermin.

Mit Ausgangsgewicht `B`, Ziel `Z`, Starttag `s`, Zieltag `t`:

- Linearer Pfad am Tag `d`: `B + (Z − B) × clamp((d − s)/(t − s), 0, 1)`; vor Start kein Pfad. Ohne Zieltermin kein zeitlicher Pfad. Bei gleichem Start-/Zieltag gilt ab diesem Tag `Z`, ohne Division durch 0.
- Primärer Bezugswert `C`: 7-Tage-Trend am Analyse-Endtag; wenn nicht verfügbar, ausdrücklich gekennzeichnete letzte Einzelmessung bis zu diesem Tag. Datum und mögliche Veraltung bleiben erkennbar.
- Veränderung: `C − B`. Verbleibende Veränderung: `Z − C`.
- Fortschritt bei Zunahme/Abnahme: `100 × (C − B)/(Z − B)`, für den Balken auf 0–100 begrenzt. Tatsächliche Veränderung und Restbetrag bleiben sichtbar; kein negatives Scoring.
- Verbleibende Zeit: lokaler Zieltag minus Analyse-Endtag. Negative Werte werden als überschrittener Termin angezeigt.
- Noch erforderliche rechnerische Wochenrate: `(Z − C) / verbleibende Tage × 7`, nur bei gestartetem, noch nicht erreichtem Ziel und positiver Restzeit.
- Pfadabweichung: `C − Pfad(d)`, ausdrücklich mit Vorzeichen in kg, ohne Gut-/Schlecht-Bewertung.

Vor Start wird kein Fortschritt behauptet. Bereits erreichte Ziele werden richtungsabhängig erkannt, nicht an exakt gleichem Float-Wert festgemacht. Ohne Zieltermin bleiben Fortschritt und Gewichtsänderungen verfügbar; Restzeit, erforderliche Zeitrate und Pfadabweichung fehlen nachvollziehbar. Bei identischem Start-/Zielgewicht gilt Gewichtserhaltung: kein künstlicher Prozentwert oder prognostizierter Zielerreichungstag, stattdessen tatsächlicher Abstand zum Ziel.

## Veränderungsraten und bedingte Prognosen

Deskriptive Rate: gewöhnliche lineare Regression (OLS) auf repräsentativen Tagesgewichten der letzten höchstens 90 Kalendertage bis zum Analyse-Endtag. `x` sind tatsächliche Kalenderabstände vom ersten Messtag, `y` die Gewichte. Steigung `b = Σ((x − x̄)(y − ȳ)) / Σ((x − x̄)²)`, Achsenabschnitt `a = ȳ − b×x̄`. Mindestens vier Messtage über sieben Kalendertage für die Ratenanzeige. Wochenrate = `7b`, standardisierte Monatsrate = `30,4375b`; kein angeblich tatsächlich gemessener Kalendermonatszuwachs. Methodische Referenz: [NIST – Least Squares](https://www.itl.nist.gov/div898/handbook/pmd/section4/pmd431.htm).

Die Zielprognose verwendet ebenfalls höchstens die letzten 90 Tage, zusätzlich erst ab dem konfigurierten Zielstart. Datenbasis und inklusive Kalender-Zeitspanne werden in der UI gezeigt. Alle folgenden technischen Sperrkriterien gelten gemeinsam:

1. Mindestens 14 verschiedene Messtage über mindestens 28 Kalendertage (erster bis letzter beobachteter Tag einschließlich).
2. Letzter repräsentativer Messtag höchstens sieben Tage alt; gültiges, noch nicht erreichtes Ziel und aktueller Bezugswert vorhanden; kein Erhaltungsziel.
3. Steigung zeigt in die Zielrichtung und liegt betragsmäßig zwischen 0,002 und 0,5 kg/Tag. Die untere Schranke vermeidet extrem instabile Fernprognosen bei nahezu waagerechten Linien; die obere unterdrückt extreme Extrapolationen. Keine medizinischen Normalgrenzen.
4. `R² ≥ 0,2` und Betrag der Steigung mindestens zweimal ihr rechnerischer Standardfehler. Standardfehler aus `sqrt((SSE/(n−2))/Σ((x−x̄)²))`. Dies ist ein konservativer technischer Filter, kein klinisch validierter Signifikanznachweis.
5. Beide chronologischen Beobachtungshälften zeigen zum Ziel; die stärkere Halbsteigung höchstens dreimal so groß wie die schwächere. So werden starke Richtungs-/Phasenwechsel nicht als stabile Fortsetzung ausgegeben.
6. Rechnerische Restdauer `(Z − C)/b` positiv, endlich und höchstens 730 Tage.

Der auf ganze Tage aufgerundete Termin wird ausdrücklich als **ungefähre, bedingte lineare Schätzung bei Fortsetzung der beobachteten Entwicklung** ausgegeben. Ein überschrittener persönlicher Zieltermin ist keine Garantie für oder gegen diesen Schätzwert. Bei fehlender Grundlage erscheint der konkrete Grund statt eines Datums.

## Statistik, Monate und Datenqualität

Die gewählte Kennzahl erhält Rohmessungsanzahl, repräsentative Messtage, Durchschnitt, Median (bei gerader Anzahl Mittel der beiden mittleren Werte), Minimum, Maximum und Veränderung vom ersten zum letzten repräsentativen Tag. Unter zwei Messtagen keine Veränderung. Alle Lage-/Streuungsbezüge gewichten Tage gleich, nicht Tage mit vielen Messungen stärker.

Datenvollständigkeit = verfügbare repräsentative Tage / ausgewählte Kalendertage. Fehlende Tage = Nenner minus verfügbare Tage. Messhäufigkeit = gültige Einzelwerte / Kalendertage. Auswahl und Kennzahl bleiben erkennbar. Verfügbarkeit der elf Typen und BMI zählt tatsächliche Einzelwerte im Zeitraum; sie ist von der strengeren Tagesauswahl getrennt. Quellen und Schätzwerte werden sichtbar. Kein Gesundheitsscore.

Monatsmittel basieren ebenfalls auf repräsentativen Tagen. Jeder Eintrag zeigt Einzelmessungsanzahl, verfügbare Tage, betrachtete Kalendertage und Mittel. Delta = Monatsmittel minus Mittel des direkt vorangehenden Monats, ausschließlich wenn beide Kalenderzeiträume vollständig sind, jeweils mindestens vier Messtage und mindestens 50 % Abdeckung vorliegen. Diese Produktregel verhindert irreführende Vergleiche dünn besetzter bzw. angeschnittener Monate. Ein leerer Monat wird nicht übersprungen. Laufende und durch Filter angeschnittene Monate werden als unvollständig markiert; keine Hochrechnung auf einen vollen Monat.

## Statistische und betriebliche Grenzen

- Keine Kausalität, medizinischen Empfehlungen oder Unterscheidung echter Muskel-/Fettzunahme aus Waagenkurven. Geschätzte Gerätemesswerte bleiben unsicher.
- OLS ist empfindlich gegenüber Ausreißern und nichtlinearen Entwicklungen. Werte werden nicht still entfernt. Autokorrelation, systematische Messfehler und selektive Messhäufigkeit können die Aussagekraft mindern. Die Sperrwerte sind Produktregeln, keine validierte Prognosegenauigkeit. Es wird kein scheinbar belastbares Konfidenzintervall gezeigt.
- Kalenderfenster benutzen vorhandene repräsentative Tage, nicht eine gleichmäßig erhobene Stichprobe. Eine morgendliche Auswahl verbessert Vergleichbarkeit nicht automatisch für alle Nutzungsarten. Die Ersatzregel und fehlende Werte bleiben nachvollziehbar.
- Gesamthistorie bleibt im Browser-Arbeitsspeicher. Cursor-Abfragen vermeiden OFFSET-Kosten und die Standard-Zeilenbegrenzung; ein echter API-Test bestätigt 540 Messungen über 550 Kalendertage. Das ist kein Lasttest mit Millionen Datensätzen. Vor umfangreichen Importen gegebenenfalls serverseitige aktuelle Lesesichten, Bereichsabfragen mit Lookback und Renderingstrategien separat prüfen.
- Mehrere HTTP-Seiten sind kein transaktionaler Datenbanksnapshot. Gleichzeitige Einfügungen können einen erneuten Ladevorgang erfordern. Kein Echtzeit-/Offline-Sync hinzugefügt; bestehende atomare Schreib-/Konfliktregeln bleiben wirksam.
- Keine neue Persistenz des Analysefensters oder der Diagrammfilter; keine zusätzliche API-Integration. Die bekannte Bundle-Warnung ist kein Auftrag zur Optimierung.
- Produktive Sicherheitsfreigabe, vollständige Datenschutzlöschung, E-Mail-Zustellung, Datensicherung und Wiederherstellung bleiben offen. Ausschließlich lokale synthetische Daten. Der vorherige Geräte-Praxistest für Cloud-Infrastruktur ist keine Geräteabnahme dieses lokalen Moduls.

## Dateien und Testnachweise

Neu: `analytics/prepare.ts`, `statistics.ts`, `goals.ts`, `analyze.ts`, `BodyChart.tsx`, `BodyAnalytics.tsx`; Testfixture `synthetic.ts`; `analytics.test.ts`, `BodyChart.test.tsx`, `BodyAnalytics.test.tsx`; `supabase/tests/body-analytics-service.mjs`, `body-analytics-ui.mjs`; dieses Dokument.

Angepasst: `BodyPage.tsx` (kompakte Hauptansicht, Historie einklappbar), `BodyWeightCard.tsx` (kompakter Standardtrend), `service.ts` (Cursor-Paginierung), bestehende Service-/Seiten-/Browsertests passend zu den erhaltenen Funktionen, npm-Skripte sowie Projektdokumentation. Keine alte Prüfung entfernt. Keine neue Abhängigkeit, Migration oder Typengenerierung erforderlich.

| Gruppe                     | Tatsächlicher Nachweis                                                                                                                                                                                                                                                                                                                      |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Frontend/Unit              | 103 bestanden, vorher 68. Auswahlregeln, Fenstergrenzen, Ersatzregel/ID, Zeitzonen/DST, Revisionen/Löschungen, Lücken, beide Trendfenster/Lookback/Schwellen, Zeiträume, Mittel/Median, Monats-/Jahresgrenzen, Gewinn/Verlust/Erhaltung, historische Ziele/Pfade, Termine, Prognose/Sperren, alle Messwerttypen und Komponenteninteraktion. |
| Bestehende Datenbank/RLS   | 178 unverändert bestanden; 28 Migrationen unverändert. Restriktiver Migrations-Replay bestanden und zurückgerollt, kein persistenter Reset.                                                                                                                                                                                                 |
| Neue echte API-Integration | 540 synthetische Messungen über normale Benutzer-RPCs gespeichert, über Cursor vollständig geladen, Analysen mit Fixture verglichen; fremdes Konto leer, Löschung berücksichtigt. Keine Service-Role-Zugriffe.                                                                                                                              |
| Neue echte Browserprüfung  | Alle Filter und Messwertauswahlen, leere/befüllte Reihen, Reihenumschaltung, Kalenderfenster-Validierung, Tastatur-/Touch-Auswahl, Ziel-/Statistik-/Datenqualitätsansichten, Dashboard-Trend und Kontowechsel bestanden. 390/768/1440 px, jeweils Light/Dark, ohne horizontalen Überlauf oder Browserfehler; nur lokale Request-Hosts.      |
| Bestehende Regression      | Routine-Parallel-/Service-, Auth/API-, Body-Service-, lokaler React/Mailpit-Recovery-, Routine-, Shell/Einstellungs- und Body-1.1-Browsertest erneut bestanden.                                                                                                                                                                             |
| Qualitätsprüfung           | Formatierung, Typecheck, Lint, Build und CSP-/Hosting-Regressionscheck bestanden. JavaScript-Bundle 817,16 kB, gzip 238,83 kB laut Vite; bekannte Größenwarnung bleibt. Keine umfangreiche Bundle-Optimierung durchgeführt.                                                                                                                 |

Reine Rechenfunktionen und React-Komponenten werden mit synthetischen bzw. simulierten Daten getestet. API-/Browserprüfungen verwenden die tatsächliche lokale Supabase-Datenbank. Eine reale iPhone-/iPad-Prüfung von Modul 1.2 wurde in diesem Auftrag nicht durchgeführt; Touch wurde in Chrome emuliert. Screenshots: `v2-app/qa-screenshots/body-analytics/`, 24 Dateien mit Präfix `empty`, `overview`, `composition` und `details`, jeweils drei Breiten und zwei Themes. Ausgewählte mobile Light- und Desktop-Dark-Ansichten wurden zusätzlich bildlich geprüft. Artefakte sind ignoriert und nicht versioniert.

Frühe Testabbrüche wurden behoben: synthetische Zufallswerte mussten dieselbe Vier-Nachkommastellen-Regel wie echte Eingaben erfüllen; zwei Browser-Select-Locators waren zu eng auf den gesamten Labeltext festgelegt. Diese abgebrochenen Läufe sind keine bestandenen Tests. Die Sicherheits-/Eingabegrenzen wurden dafür nicht gelockert.

## Wiederholung und lokaler Praxistest

Im Ordner `v2-app`, mit laufendem lokalen Supabase und gestopptem separatem Vite-Server:

```powershell
npm.cmd run test:body:analytics
npm.cmd run test:body:analytics:browser
npm.cmd run db:test
npm.cmd run test:routines
npm.cmd run test:service
npm.cmd run test:integration
npm.cmd run test:body
npm.cmd run test:recovery
node supabase/tests/routine-ui.mjs
node supabase/tests/shell-viewport.mjs
npm.cmd run test:body:browser
node supabase/tests/replay-permissions.mjs
npm.cmd test
npm.cmd run format:check
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run build
npm.cmd run test:hosting
```

Browserprüfungen nacheinander, da sie jeweils Port 5173 verwenden und ihren Vite-Prozess selbst beenden. Sie erzeugen separate synthetische lokale Konten mit nicht aufbewahrten Zufallspasswörtern. Diese Konten sind keine neuen manuellen Zugangsdaten. Keine Cloud-Umgebungsdatei wird dafür geladen, keine bestehenden Testkontopasswörter verändert und keine Daten pauschal gelöscht.

Für deine manuelle Abnahme:

1. Docker Desktop starten. Falls nötig `npx.cmd --no-install supabase start --network-id health-os-v2-local`. **Kein Reset und keine neue Migration für Modul 1.2 erforderlich.**
2. Mit deinem bereits für Modul 1.1 verwendeten synthetischen lokalen Konto arbeiten. Für einen getrennten Leertest im **lokalen** Studio `http://127.0.0.1:54323` einen weiteren eindeutig synthetischen Benutzer anlegen. Anleitung in [BODY_MODULE.md](BODY_MODULE.md). Kein Cloud-Dashboard verwenden.
3. `npm.cmd run dev -- --host 127.0.0.1 --port 5173 --strictPort` starten und `http://127.0.0.1:5173/koerper` öffnen. Kein `--mode cloud-test`.
4. Mit wenigen Daten müssen klare Leer-/Mindestdatenhinweise erscheinen. Bei mindestens vier verschiedenen Messtagen innerhalb der letzten sieben Kalendertage muss der 7-Tage-Trend erscheinen; für 30 Tage mindestens 15 Tage. Alte und fehlende Tage dürfen nicht als 0 gelten. Voll befüllte synthetische Beispielverläufe kannst du zunächst in den erzeugten QA-Screenshots prüfen.
5. Für einen vertieften manuellen Test optional erfundene Gewichte an den relativen Tagen **−35, −29, −27, −25, −23, −21, −19, −17, −15, −13, −11, −9, −7, −5, −3, −1 und heute** erfassen, jeweils z. B. morgens. Eine rein synthetische lineare Reihe lässt sich aus einem frei gewählten Ausgangswert plus einem kleinen gleichmäßigen Betrag pro vergangenem Tag bilden. Damit sind 7-/30-Tage-Mindestbasis und eine über 28 Tage verteilte Prognosebasis prüfbar, sofern ein passendes synthetisches Ziel eingerichtet ist. Keine persönlichen Ausgangs- oder Zielwerte übernehmen.
6. Eine zusätzliche späte Messung desselben Tages und eine frühe Messung außerhalb des Fensters erfassen. Unter „Tagesauswahl und Messfenster“ die Regel lesen und das Fenster ändern. Einzelmessungen zuschalten: alle Messungen bleiben sichtbar; der repräsentative Tageswert muss zur Regel passen. Fenster nach Neuladen wieder Standard, wie beschriftet.
7. Alle Zeiträume und einen eigenen Bereich prüfen. Am Anfang einer kurzen Ansicht muss vorhandener vorheriger Lookback weiterhin zählen. Bei ungültigem Zeitraum/Fenster keine falschen Diagramme. Reihen einzeln schalten; per Maus, Touch bzw. Tab und Pfeiltasten Datum/Wert/Quelle prüfen.
8. Körperfett, Muskelmasse, Wasser, Grundumsatz usw. wählen: korrekte eigene Einheit, fehlende Werte leer; BMI nur mit gültiger Körpergröße. Unter „Statistik und Monatsvergleich“ Messanzahl, Messtage und laufenden/unvollständigen Monat prüfen.
9. Ziel einrichten/ändern/entfernen. In einem Zeitraum vor dem Erfassungstag dürfen neu gespeicherte Ziele nicht rückwirkend auftauchen. Ziel ohne Termin und Erhaltungsziel ausprobieren. Unter Prognose kann ein nachvollziehbarer Sperrgrund korrekt sein; es darf kein Datum erzwungen werden.
10. Messung in einem separaten synthetischen Konto korrigieren/löschen: Historie und Analysen müssen die aktuelle Revision berücksichtigen. Dashboard zeigt letztes Gewicht, kompakten Standardtrend, beschriftete Veränderung und tatsächliche 30-Tage-Gewichtsentwicklung. Mit zweitem Konto anmelden: keine fremden Kurven/Ziele. Light/Dark und schmale/weite Browseransichten prüfen. Bestehende Demo-Daten für die erneute Abnahme unverändert bewahren.
11. Vite mit Strg+C stoppen. Bei Bedarf `npx.cmd --no-install supabase stop`. Die offene lokale Docker-Portfreigabe bleibt ein Grund, hier ausschließlich synthetische Daten zu verwenden.

## Vorbereitung auf Modul 1.3

Die Analyse hängt an tatsächlichem Messzeitpunkt, stabiler Messungs-ID, Quelle, Wertart und vorhandenen Einzelwerten. Vorhandene externe Identitäten und Idempotenzregeln aus Modul 1.1 bleiben erhalten. Ein späterer Import kann dieselbe Analyseschicht verwenden, ohne neue berechnete Tageswerte zu persistieren. Zu prüfen bleiben Withings-OAuth, ausschließlich serverseitige Tokens, tatsächlich verfügbare Messwerttypen und Einheiten, historische Importe, Deduplizierung, manuelle Synchronisierung, gegebenenfalls Webhooks, Fehler-/Synchronisationsstatus und größere Datenmengen. Noch keine Withings-App, Kontoverknüpfung oder API-Verfügbarkeitszusage. Modul 1.3 beginnt erst nach gesonderter Freigabe.
