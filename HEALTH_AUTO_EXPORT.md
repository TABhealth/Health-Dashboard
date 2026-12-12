# Health Auto Export – lokale und V2-Testumgebung

## Lokale Abnahme

Im Ordner `v2-app` den bestehenden lokalen Supabase-Stack und mit `npm.cmd run dev -- --host 127.0.0.1` die React-Anwendung starten. In einem zweiten Terminal desselben Ordners `npm.cmd run test:health-export` ausführen. Der Test startet einen echten TLS-Server auf einem freien Loopback-Port, vertraut ausdrücklich dessen Zertifikat und verwendet zwei frische synthetische Konten. Er prüft Parallelimport, Korrektur, Rückabwicklung, Tokenwiderruf, Nutzertrennung, Stundenaggregate, Importhistorie und Gewicht in Chrome. Anschließend entfernt er seine beiden Konten. Für den eigenständigen Betrieb `npm.cmd run dev:health-export` starten. Adresse am PC ist `https://127.0.0.1:54431/import`. Strg+C beendet den Dienst. Getestet mit Node 26 und OpenSSL aus Git für Windows. Das selbstsignierte Zertifikat und sein Schlüssel liegen ausschließlich in der ignorierten lokalen Arbeitsablage. Nach 30 Tagen ein neues Zertifikatspaar erzeugen.

## Einrichtung auf dem iPhone 15 Pro Max

Die folgenden Einstellungen sind für einen später freigegebenen Geräteversuch vorgesehen. Der lokale Server ist ausschließlich auf dem PC erreichbar. Auf dem iPhone zeigt 127.0.0.1 auf das iPhone selbst. Vor Aktivierung wird eine vom Gerät erreichbare HTTPS-Adresse mit gültiger Vertrauenskette und geprüfter Protokollierung benötigt. Die lokale Abnahme benötigt weder eine Freigabe im Heimnetz noch den Zugriff auf Apple Health.

1. In Health OS unter **Einstellungen → Health Auto Export** den exakten Namen der exportierenden Quelle eintragen. JSON-Version und Datenart auswählen. Die im Profil gespeicherte IANA-Zeitzone muss zum Export passen. Token erstellen und den einmalig angezeigten Wert direkt in die Automation übertragen. Der Zugang gilt 90 Tage und ist unter **Widerrufen** sofort sperrbar.
2. In Health Auto Export unter **Automations → New Automation** eine REST-API-Automation anlegen. Einen neutralen Namen wählen. Als Format JSON und als Ziel die erst nach Bereitstellung geprüfte V2-Adresse mit dem Pfad `/functions/v1/health-export` wählen. Die Adresse enthält weder Token noch Kontokennung.
3. Unter **HTTP Headers** den Schlüssel `Authorization` setzen. Der Wert besteht aus `Bearer`, einem Leerzeichen und dem persönlichen Import-Token. Die App setzt für JSON den Content-Type. Zugangsdaten ausschließlich auf dem Gerät hinterlegen.
4. **Health Metrics** wählen. Nur benötigte Messwerte freigeben. In den Quellenpräferenzen genau die zum Token passende Quelle auswählen, andere Quellen ausschließen. Für einen anderen Quellnamen eine separate Automation und einen eigenen Token verwenden. Pro Messwertfamilie gilt der bei der ersten Speicherung festgelegte Datenstrom.
5. Exportversion 2 wählen. **Summarize Data** für Einzelmessungen und Schlafintervalle ausschalten. Für aggregierte Exporte einen Token mit passender Gruppierung verwenden (Minute, Stunde, Tag, Woche oder Monat). Die Einstellung für bereits importierte Metriken beibehalten. Einheitenlokalisierung ausschalten. Für die Körperanalyse Einzelmessungen verwenden.
6. Für **Workouts** eine getrennte Automation anlegen, Version 2 und Einzelwerte wählen. Routen und freie Metadaten abwählen. Für sparsamen Betrieb Workout-Messreihen deaktivieren oder minutengenau exportieren. Daten ohne Quellnamen lassen sich nur unter der expliziten Herkunft `Health Auto Export (ohne Quellenangabe)` importieren. Dies setzt eine überprüfte Quellenauswahl am Gerät voraus.
7. **Batch Requests** aktivieren. Historische Daten über **Manual Upload → Start/End → Begin Export** in kleinen Abschnitten übertragen. Maximal 1 MiB und 10.000 normalisierte Werte je Anfrage. Bei HTTP 413 kleinere Zeiträume wählen. Bei 422 Quelle, Version, Einheiten und Gruppierung prüfen. Bei 409 einen konkurrierenden Datenstrom oder eine überholte Korrektur prüfen. Bei 401 Token erneuern. Nach bestätigter Speicherung antwortet der Endpunkt mit 204.
8. Nach der späteren Gerätefreigabe zunächst einen einzelnen synthetischen Testzeitraum kontrollieren. Unter **Letzte Importe** Zeitpunkt und Zähler prüfen. Erneut senden und die Anzahl unveränderter Werte vergleichen. Erst danach die gewünschte Sync-Frequenz setzen. Hintergrundläufe hängen von iOS und der Verfügbarkeit geschützter Daten ab.

[REST-Automation und historische Übertragung](https://help.healthyapps.dev/en/health-auto-export/automations/rest-api/)

## Importvertrag

- Vitalwerte umfassen Herzfrequenz mit Minimum/Mittel/Maximum, Ruhe- und Gehherzfrequenz, HRV, Erholungspuls, Blutdruck, Atemfrequenz, Sauerstoffsättigung, Temperatur und unterstützte weitere Vitalwerte. Schlafsegmente behalten Start, Ende und Stadium. Tagessummen bleiben getrennt nach Stadium, Bettzeit und Gesamtschlaf.
- Aktivität umfasst unter anderem Schritte, Stockwerke, Energie, Distanzen, Geschwindigkeit, Leistung, Kadenz und Bewegungszeiten. Workout-Version 2 verwendet die Workout-ID. Bei Version 1 dient der Startzeitpunkt als Ersatzidentität. Ohne exportierte aktive Dauer wird die Zeitspanne als verstrichene Zeit gekennzeichnet. Distanz, Energie, verfügbare Serien und Erholungspuls haben eigene Identitäten innerhalb des Workouts.
- Gewicht, Fettanteil und fettfreie Masse erscheinen bei Einzelmessungen als Apple-Health-Revisionen im bestehenden Körpermodul. BMI, Größe und Umfang bleiben Importwerte. Manuelle Messungen sowie die Ziele des Körpermoduls werden unabhängig geführt. Gesundheitsmetriken und Workout-Serien dürfen für Tagesbilanzen nicht addiert werden.
- Die vollständige ausführbare Liste der unterstützten Namen, Einheiten und Umrechnungen steht im [Parser](v2-app/src/features/health-export/parser.ts). GPS, freie Workout-Metadaten, EKG, Beat-to-beat-Rohdaten, medizinische Akten und nicht modellierte Zusatzfelder gehören nicht zum Importvertrag. Unbekannte Metrikgruppen und ungültige Einheiten werden abgelehnt. Fehlende optionale Werte bleiben fehlend.
- Messwerte ohne Anbieter-ID werden innerhalb einer Quelle anhand Metrik und UTC-Zeit identifiziert. Mehrdeutige Einträge innerhalb eines Batches werden abgewiesen. Änderungen des Ursprungszeitpunkts lassen sich ohne stabile ID nicht zuverlässig als Korrektur erkennen. Bereits abgelöste Werte werden bei erneutem Empfang als Konflikt zurückgewiesen. Das Fehlen einer früheren Messung in einem späteren Export löst keine Löschung aus.

[Gesundheitsmetriken](https://help.healthyapps.dev/en/health-auto-export/export-format/health-metrics/) · [Workout-Formate](https://help.healthyapps.dev/en/health-auto-export/export-format/workouts/)

## Datenbank, Sicherheit und Größe

Die fünf lokalen Vorwärtsmigrationen vom 10. Dezember 2026 richten das private Schema, explizite Funktionsrechte, Quellenbindung, Korrekturschutz, Gruppierung und Fehlerstatus ein. RLS gilt auch für Tokens und Metadaten. Konten erhalten nur die eigenen Statusdaten sowie Funktionen zur Erstellung und Sperrung von Zugängen. Der Server erhält den Besitzer aus der Tokenprüfung. SHA-256-Digests schützen die zufälligen 256-Bit-Tokens. Derselbe Datenbankcommit umfasst Messungen, Körperrevisionen und Erfolgszähler. Kontobezogene Sperren serialisieren Parallelimporte. Die letzte klassifizierte Ablehnung je Token und die letzten 100 erfolgreichen Batches je Konto bleiben sichtbar. Die Datenbank speichert keine vollständigen Anfragekörper.

Die Messung mit [hae-storage.sql](v2-app/supabase/tests/hae-storage.sql) belegte für 100.000 synthetische Schrittwerte einschließlich der zugehörigen Tabellenindizes **29.556.736 Byte**. Die temporäre Tabelle wurde zurückgerollt. Für fünf Jahre zu 365 Tagen ergeben sich bei 50 Werten pro Tag ca. 27 MB, bei 300 ca. 162 MB, bei 1.440 ca. 777 MB. Das sind Hochrechnungen der Messtabelle. Körperrevisionen, Korrekturhistorie, sonstige Tabellen und freier Platz für PostgreSQL kommen hinzu. Das Free-Limit beträgt 500 MB pro Projekt. Hochfrequente Mehrjahresimporte überschreiten es bereits mit einem einzelnen Minutenwert. [Supabase-Kontingente](https://supabase.com/docs/guides/platform/billing-on-supabase)

## Frühere Prüfergebnisse der Importgrundlage

202 Frontend-/Unit-Tests und 323 Datenbanktests bestanden. Alle 48 Migrationen unter restriktiven Standardrechten im Rollback-Replay geprüft. Der echte lokale HTTPS-/PostgreSQL-/Chrome-Test bestätigte Parallelimport, Wiederholung, Korrektur, Ablehnung überholter Werte, Rollback, Zugriffstrennung, Widerruf, Stundenaggregate und Anzeige in Einstellungen und Körpermodul. Bestehende lokale Auth-, Recovery-, Routine-, Körper-, Import-, Mock-OAuth-, Ernährungs-, Krafttrainings- und Browserabläufe erfolgreich. Formatierung, Typecheck, Lint, Build und CSP-Prüfung bestanden. Vite meldet weiterhin den großen Hauptchunk. Synthetische Einstellungen-Screenshots liegen lokal unter `v2-app/.tmp/hae-qa/`. Eine Übertragung von einem physischen iPhone und der externe Betrieb sind offen.

## Module 4.2–4.4 – lokale Fachansichten

**Vitalwerte.** Unter Vitalwerte den Messwert und 7, 30, 90 oder 365 Tage wählen. Die jüngste Beobachtung trägt ihr Messdatum. Das Mittel gewichtet jeden erfassten Tag gleich. Das persönliche Band reicht vom 10. bis zum 90. Perzentil der Tagesmittel und erscheint ab sieben Messtagen. Exportierte Wochen- und Monatswerte stehen separat. Die Oberfläche verteilt sie nicht auf vermeintlich gemessene Tage. Die fünf Kurzverläufe laden unabhängig die letzten sieben Kalendertage einschließlich heute in der Profilzeitzone. Lücken werden nicht verbunden.

**Schlaf & Regeneration.** Nächte werden nach dem lokalen Ende jedes Segments einem Mittag-bis-Mittag-Fenster zugeordnet. Schlafdauer ist die Vereinigung der tatsächlichen Schlafintervalle in verstrichener Zeit, auch bei einer Zeitumstellung. Bettzeit und Wachintervalle werden separat ausgewiesen. Nickerchen innerhalb eines Fensters sind enthalten. Bei reinen Tagessummen stehen die verfügbaren Phasendauern zur Verfügung. Ein Hypnogramm erfordert zeitlich zugeordnete Segmente. Seit diesem Modul übernimmt der Import auch vorhandene Einschlaf- und Aufwachzeiten aus Tageszusammenfassungen. Ein erneuter Import kann diese Angaben für Altbestände ergänzen. Die [offizielle JSON-Spezifikation](https://help.healthyapps.dev/en/health-auto-export/export-format/health-metrics/) belegt keinen exportierbaren Apple-Schlafscore (Prüfung 11.12.2026). Der Schlafdauerverlauf bleibt erhalten. Health OS berechnet keinen Ersatzscore. Die Synchronisation bleibt zentral in den Einstellungen.

**Ausdauer & Aktivität.** Geh-/Lauf-, Rad- und Schwimmdistanzen werden getrennt geführt. Trainingshistorie und Trainingsminuten aus den Gesundheitsmetriken werden nicht addiert. Das Wochenziel nutzt den persönlichen Wochenbeginn und weist die Zahl der Tage mit Beobachtungen aus. Die Anzeige übersetzt bekannte Sportarten, bei unbekannten Namen bleibt der Originaltext sichtbar. Importierte Herzfrequenzreihen bleiben erhalten. Es gibt keine Zonenauswertung.

**Speicherbudget.** Unter „Quellen und Synchronisation“ zeigen alle drei Ansichten die Gesamtgröße der privaten Importtabellen einschließlich ihrer Indizes. Bei 250 Millionen Byte erscheint ein Hinweis. Die Messung gilt für das gesamte lokale Projekt und schließt die gemeinsam genutzten Körperrevisionstabellen aus. Stichprobe am 10. Dezember 2026: 221.184 Byte. Das Budget löst weder Löschungen noch eine Importsperre aus.

### Gemeinsame manuelle Abnahme

1. Im Ordner `v2-app` bei laufendem lokalem Supabase und Vite `npm.cmd run test:health-export -- --modules` ausführen. Die Prüfung erzeugt eigene synthetische Konten, besucht alle drei Module in Chrome und räumt diese Konten anschließend auf. Der aktuelle Modultest erstellt keine QA-Screenshots.
2. In einem lokalen synthetischen Konto mit Importdaten unter **Vitalwerte** zwischen Ruhepuls und HRV wechseln. Datum, Einheit, Verlauf und Datenlücken prüfen. Bei weniger als sieben Tagen bleibt der persönliche Bereich offen.
3. Unter **Schlaf & Regeneration** die Nacht wechseln und die dargestellten Intervalle mit Einschlafzeit, Aufwachzeit und Dauer vergleichen.
4. Unter **Ausdauer & Aktivität** VO₂max und eine Distanz wählen, die Historie nach Sportart filtern. Persönliche Ziele speichern und die Seite neu laden. Anschließend die Kennzahlen im Dashboard und die Trennung von der synthetischen Vorschau kontrollieren.

Eine manuelle Geräteabnahme und eine externe Bereitstellung stehen aus.

**Frühere gemeinsame lokale Prüfung vor der Oberflächenüberarbeitung:** 206 Frontend-/Unit-Tests und 327 Datenbanktests bestanden. Alle 49 Migrationen wurden mit restriktiven Standardrechten im Rollback geprüft. Der echte HTTPS-/PostgreSQL-/Chrome-Ablauf mit zwei synthetischen Konten bestätigte Datenisolation, Konflikterkennung beim Speichern der Ziele, Dashboardwerte, Hypnogramm und die Messwertauswahl nach einem Zeitraumwechsel. 18 Ansichten wurden bei 390, 768 und 1440 CSS-Pixeln in Hell und Dunkel auf horizontalen Überlauf geprüft. Beim Test entdeckter Auswahlverlust wurde korrigiert und erneut im Browser geprüft. Die bestehenden lokalen Integrations- und Browserabläufe bestanden; der Routine-Service-Test benötigte einen separaten Wiederholungslauf. Die Ursache des ersten Fehlers ist ungeklärt.

## Überarbeitete Moduloberflächen – aktuelle Abnahmegrundlage

Die drei Module sind eigenständige Seiten ohne gemeinsame obere Reiternavigation. Die oberen Kennzahlen stehen in kompakten Einzelkarten. Messwert- und Zeitraumwahl befinden sich in den Diagrammköpfen. Die Aktivitäts- und VO₂max-Diagramme verwenden denselben gewählten Zeitraum. Datumsausgaben erfolgen auf Deutsch, die native Datumauswahl folgt der Gerätesprache. Die Zielbearbeitung öffnet auf beiden relevanten Seiten denselben kompakten Dialog mit Tastaturfokus, Escape und Abbrechen.

| Bereich | Aktueller Umfang |
| --- | --- |
| Vitalwerte | Fünf Kennzahlen mit Kurzverläufen und Messdatum, großes auswählbares Diagramm, persönliche Perzentilgrenzen, Mittelwert und Messtage |
| Schlafübersicht | Datumsauswahl auch für Nächte ohne Daten, Dauer, Schlafzeiten, Wachzeit und -phasen, Schlafziel und berechenbare Effizienz |
| Schlafgrafiken | Großes Hypnogramm, Verteilung der übermittelten Phasen, Schlafdauerverlauf |
| Aktivität | Grafische Ringe mit verfügbaren Istwerten, Schritte, Distanz, VO₂max, Aktivitätsverlauf mit Messwertwahl und eigenständiges VO₂max-Diagramm |
| Training | Sportartfilter, Datum, Dauer, Distanz und aufklappbare Energie-, Höhen-, Geschwindigkeits- und Herzfrequenzwerte, soweit importiert |
| Ziele und Umfang | Private Tages-/Wochenziele, Fortschritt bei vorhandenen Werten, erfasste Tage und getrennt ausgewiesener Workout-Umfang |
| Fehlende Werte | Alle Hauptabschnitte bleiben vorhanden. Fehlende Messungen, Phasen, und Ringziele bleiben offen. |

Effizienz wird nur aus vorhandener Schlafdauer und passender Bettzeit berechnet. Bei Schlafintervallen außerhalb der Bettintervalle oder widersprüchlich überlappenden Phasen bleibt sie offen. Bettzeit geht nicht in die Phasenverteilung ein. Fehlende Phasen werden nicht ergänzt. Unterschiedliche gleichzeitig aufgezeichnete Schlafstadien verhindern eine eindeutige grafische Verteilung.

Migration 20261210000007 erweitert ausschließlich die bestehende, benutzergebundene Leseprojektion um bereits gespeicherte Workout-Leistungsdaten. Die mittlere Workout-Herzfrequenz ist das Mittel der verfügbaren exportierten Gruppenmittel. Sie wird ohne diese Messreihe nicht aus anderen Daten geschätzt.

### Manuelle Prüfung der überarbeiteten Oberfläche

1. Im lokalen synthetischen Konto Vitalwerte öffnen. Fünf Werte und Kurzverläufe kontrollieren. Im Diagrammkopf HRV und einen anderen Zeitraum wählen. Die Messwertauswahl muss erhalten bleiben.
2. Unter Schlaf die Nacht über das Datumsfeld wechseln. Schlafzeiten, Wachzeit, Hypnogramm, Phasenverteilung und gegebenenfalls Effizienz vergleichen. Einen Tag ohne Messungen wählen und die weiterhin vollständige Seitenstruktur prüfen.
3. Über „Ziele bearbeiten“ das Schlafziel oder Aktivitätsziele ändern, speichern und nach Neuladen kontrollieren. Abbrechen und Escape dürfen keinen Speichervorgang auslösen.
4. Unter Aktivität Ringwerte, Schrittverlauf und VO₂max prüfen. Eine importierte Trainingseinheit aufklappen und verfügbare Distanz, Leistungswerte und Herkunft kontrollieren.
5. Die gemeinsamen lokalen Funktionsprüfungen starten mit `npm.cmd run test:health-export -- --modules`. Sie verwenden zwei eigene Konten und löschen anschließend nur diese Konten. Die optische Abnahme erfolgt durch den Nutzer. Der aktuelle Modultest erstellt keine QA-Screenshots.

### Tatsächliche Abschlussprüfung der Oberflächenüberarbeitung

- 207 Frontend-/Unit-Tests und 327 Datenbanktests bestanden. Alle 50 lokalen Migrationen unter restriktiven Standardrechten im Rollback geprüft.
- Vollständiger lokaler Integrationslauf erfolgreich mit Auth/API, Routine-Parallelität, Routine-Service, Körper-Service und -Analyse, Körpermaßen/Fotos, Import-Service, Passwortwiederherstellung, Routine-, Körper-, Ernährungs-, Krafttrainings-, Import-, App-Shell- und Mock-OAuth-Browserprüfungen.
- Der Routine-Service-Test bestand innerhalb dieses vollständigen Laufs ohne Wiederholung. Der frühere sporadische Fehler wurde auch durch die vorangegangenen fünf Einzelläufe nicht reproduziert. Für seine ursprüngliche Ursache liegt weiterhin kein belastbarer Nachweis vor.
- Der echte Modulablauf über HTTPS und PostgreSQL bestand mit zwei synthetischen Konten, anschließend bereinigt. 36 gefüllte/leere Modulansichten bei 390/768/1440 CSS-Pixeln in Light/Dark bestanden, einschließlich Überlauf- und Tastaturprüfungen. Ziele, Abbrechen/Escape, Wiederladen, Konflikt, Nutzerwechsel, Datumsauswahl, Effizienz, Phasenverteilung, Workout-Leistungsdaten und Diagrammfilter geprüft.
- Ein bestehender OAuth-Unit-Test war ebenfalls zufallsabhängig: Seine Manipulation setzte das erste verschlüsselte Byte pauschal auf 00 und änderte es damit gelegentlich nicht. Die Prüfdaten verändern nun garantiert ein Hexzeichen. Der anschließende vollständige Frontendlauf bestand.
- Die neue Screenshot-Sperre wurde zunächst von einem älteren Krafttrainingsablauf mit persistentem Browserprofil umgangen. Sechs dadurch erzeugte lokale QA-Dateien wurden entfernt. Die Sperre wurde für persistente Kontexte ergänzt und mit Seiten- und Elementaufrufen auf ausbleibende Dateien geprüft. Die 36 aktuellen Modulansichten erzeugten keine QA-Screenshots.
- Typecheck, Lint, Formatprüfung, Build und CSP-Prüfung bestanden. Die vorhandene Warnung zum großen Hauptbundle bleibt dokumentiert. Die Prüfung erfolgte in Chrome mit simulierten Bildschirmbreiten; eine physische iPhone-/iPad-Abnahme und die optische Freigabe durch den Nutzer stehen aus.

## Synthetisches 90-Tage-Demokonto

Der separate lokale Account wurde für den Zeitraum 13.09.–11.12.2026 mit 865 Tageswerten und 37 Trainingseinheiten angelegt. Alle Messungen wurden über den echten lokalen HTTPS-Import übertragen. Die erste Seite wurde zum Duplikatnachweis zweimal gesendet. Die Daten bleiben für die manuelle Abnahme erhalten.

Im Ordner `v2-app`:

- `node supabase/tests/local-apple-demo.mjs info` zeigt das vorhandene Demokonto und den Zeitraum.
- `node supabase/tests/local-apple-demo.mjs password` fragt im interaktiven Terminal ein eigenes Passwort verdeckt ab. Mindestens zwölf Zeichen verwenden. Anschließend unter http://127.0.0.1:5173 anmelden. Das Skript speichert kein Passwort.
- `node supabase/tests/local-apple-demo.mjs create` erstellt eine neue Demo nur dann, wenn noch kein Manifest vorhanden ist.
- `node supabase/tests/local-apple-demo.mjs resume` setzt einen unterbrochenen Import fort. Dabei wird ausschließlich das Passwort dieses Demokontos zurückgesetzt. Danach das eigene Passwort erneut mit password setzen.
- Erst nach separater Freigabe `node supabase/tests/local-apple-demo.mjs remove --confirm-delete` verwenden. Der Löschpfad prüft lokale Zieladresse, Account-ID, E-Mail-Präfix und Demo-Markierung. Er löscht ausschließlich dieses Konto über Supabase Auth samt abhängigen Daten. Dieser Modus wurde am aufzubewahrenden Demokonto nicht ausgeführt.

Das ignorierte Manifest `v2-app/.tmp/apple-health-demo.json` enthält Identität und Importfortschritt. Es muss für die sichere Zuordnung erhalten bleiben. Parallele schreibende Skriptaufrufe werden über eine lokale Sperrdatei verhindert. Nach einem Prozessabsturz die Sperrdatei nur entfernen, wenn der zugehörige Prozess sicher beendet ist.

Enthalten sind fünf schwankende Vitalwerte, unterschiedlich lange Nächte mit Kern-/Tief-/REM-/Wachphasen und separater Bettzeit, gezielte Messlücken, Schritte, Geh-/Laufdistanz, Aktivitätsenergie, Trainingsminuten und Stehstunden. VO₂max steigt über den Zeitraum ungefähr von 40 auf 44 mL/min·kg. Laufen, Gehen und Radfahren besitzen Distanz, Dauer, Höhenmeter, Geschwindigkeit und Herzfrequenzreihen. Die Körperansicht erhält zusätzlich synthetisches Gewicht. Private Schlaf-, Schritt- und Wochenminutenziele wurden gesetzt.

**Ringziele.** Das vorhandene Demokonto hat persönliche Ziele erhalten. Neue Konten starten ohne Vorgaben. Unter Ausdauer & Aktivität → Ziele bearbeiten lassen sich die drei Tagesziele speichern oder leeren. Änderungen werden ab dem Speicherzeitpunkt historisiert. Die Ringe zeigen den aktuellen Tag, oberhalb des Ziels bleibt der Ring geschlossen und der Prozentwert steigt weiter. Ohne Ziel oder Messung erscheint ein gestrichelter Ring. Die persönliche Einrichtung für später steht lokal in `v2-app/.tmp/ring-setup.md` und wird nicht veröffentlicht.

Geprüft wurden der echte Import aller 90 Tage, Wiederholungsimport, 865 persistente Tageswerte, 37 Workouts sowie Anmeldung, 90-Tage-Diagramme, Schlafgrafik, Trainingshistorie und Dashboard im lokalen Chrome. QA-Screenshots wurden dabei nicht erstellt. Die generierten Daten sind ausschließlich synthetisch.

## Abschlussprüfung 12.12.2026

Manuelle Modulabnahme vom Nutzer bestätigt. Das bestehende lokale Demokonto mit 90 importierten Tagen wurde separat auf Identität und Importstand geprüft und bleibt erhalten. Keine Freigabe für echte Daten oder eine aktive iPhone-Automation.

### Import und Protokollierung

Der lokale Node-HTTPS-Server und die Supabase Edge Function `health-export` nutzen denselben Handler, Parser und RPC-Zugriff unter `supabase/functions/_shared/health-export`. Das Frontend bietet die Zugangsverwaltung lokal und im geprüften V2-Cloud-Testmodus an. Die Function akzeptiert als Backend nur den lokalen Docker-Gateway oder das bestätigte V2-Projekt. Die JWT-Prüfung am Gateway ist ausschließlich für diesen Import durch die eigene Prüfung des persönlichen Bearer-Tokens ersetzt. Der Import erwartet POST mit JSON ohne URL-Parameter. Der Server prüft den Token-Hash und die Datenbank kontrolliert Gültigkeit und Widerruf erneut unter Sperre. Nur der Server verwendet den privilegierten Schlüssel aus seiner Laufzeitumgebung. Keine eigenen Request-Logs, keine Fehlerdetails im Antworttext.

Lokale Wiederholung bei laufender App und Supabase im Ordner `v2-app`

- `node supabase/tests/hae-integration.mjs --modules` für HTTPS mit lokalem Zertifikat.
- `npx.cmd --no-install supabase functions serve health-export --network-id health-os-v2-local` und in einem weiteren Terminal `node supabase/tests/hae-integration.mjs --edge --modules` für die lokale Edge Runtime. Diese Variante nutzt den lokalen HTTP-Gateway auf Loopback. Für die gesamte App-Shell zusätzlich die ignorierte lokale Mock-Konfiguration mit `--env-file .tmp/oauth.env` laden, sofern sie aus dem lokalen OAuth-Test vorliegt. Ohne diese Konfiguration scheiterte die Withings-Mock-Statusabfrage mit HTTP 500. Der erneute Lauf mit Mock-Konfiguration bestand.

Bei beiden Varianten bestanden Parallel- und Wiederholungsimport, Revision einer Gewichtsmessung, Abweisung einer veralteten Korrektur mit Rollback, ungültige Daten, Widerruf, Nutzertrennung, Aggregation und die Anzeige im Browser. Beide verwendeten jeweils zwei neue synthetische Konten mit anschließender Löschung. Die Stichprobe der lokalen Docker-Ausgaben von Gateway, Datenbank und Edge Runtime ergab keine Treffer für das Importtoken-Muster, synthetische Kontomarker, Testquelle und ausgewählte Nutzdatenmarker. Der REST-Container lieferte im Prüfzeitraum keine Logzeilen. Dies ist kein universeller Ausschluss aller möglichen Logpfade. Laut [Supabase-Dokumentation](https://supabase.com/docs/guides/functions/logging) enthalten Aufrufprotokolle weder Authorization noch Nachrichtentexte. Pfade und ausgewählte Header werden erfasst. Keine Daten in URL, User-Agent oder sonstigen Metadaten unterbringen.

### Regression und Cloud-Grenze

- 207 Frontend-/Unit-Tests, 332 Datenbanktests, 51 Migrationen im Rollback unter restriktiven Standardrechten, Formatierung, Lint, Typecheck einschließlich separater Edge-Prüfung, Build und CSP bestanden.
- Lokale Auth-/Recovery-, Routine-/Parallel-, Körper-, Import-, Mock-OAuth-, Ernährungs-, Krafttrainings- und App-Shell-Abläufe bestanden, einschließlich Krafttraining im Offline-Build. Je Importvariante 36 gefüllte und leere Modulansichten bei 390/768/1440 CSS-Pixeln in Hell und Dunkel. Keine QA-Screenshots.

### V2-Cloud-Test am 12.12.2026

Nach Bestätigung der acht Migrationen 20261210000001 bis 20261210000007 und 20261211000001 sind 51 Migrationen im V2-Projekt angewendet. RLS der privaten Tabellen aktiv, keine direkte Schema-Nutzung für authenticated, keine anonyme Tokenausgabe oder Benutzerfreigabe der Importtransaktion.

Ausschließlich für synthetische Tests gilt `https://xdldkdhzybggvtvkvedt.supabase.co/functions/v1/health-export`. Keine echte Geräteautomation aktivieren. Der gehostete Gateway terminiert HTTPS. Die erste Version wies die interne Weiterleitung mit 400 ab. Die korrigierte Function verlangt im Cloudbetrieb HTTPS über den vom Gateway weitergereichten Protokollheader und arbeitet intern mit einer festen Zieladresse. Ohne gültigen Importzugang folgt 401.

Die erste Prüfung mit zwei frischen synthetischen Konten bestätigte parallele Wiederholung ohne Duplikate, Korrektur mit Revision, Rollback bei veraltetem Wert, Körperanbindung, Vitalwerte, Schlafsegmente, Workout, Zielhistorie, fremde Zugriffe und Widerruf. Beide Konten anschließend gelöscht und Nichtexistenz bestätigt. In den verfügbaren Protokollen für Function-Aufrufe, Runtime, Gateway, PostgreSQL und PostgREST gab es keine Treffer für die geprüften Import- und Sitzungsgeheimnisse, den Token-Hash, den serverseitigen Schlüssel, das Testpasswort oder die eindeutige Testquelle. Das ist eine zeitlich begrenzte Stichprobe. Verbindungsmetadaten einschließlich IP und Pfad können weiterhin erfasst werden. Keine Freigabe für echte Daten.

**Prüfung der veröffentlichten Anwendung.** Commit `439deaf` auf health-os-v2, HTTPS und Vercel-Zieladresse bestätigt. Im zweiten Durchlauf mit zwei weiteren frischen Konten wurden neben den API-Prüfungen die Anmeldung, Vitalwerte, Schlaf, Aktivitätsringe und Importverwaltung in Chrome bei 390, 768 und 1440 CSS-Pixeln auf sichtbare Testinhalte und horizontalen Überlauf geprüft. HSTS, CSP, Referrer-Policy und Schutz vor MIME-Sniffing vorhanden. Kein V1-Ziel und kein tatsächlicher geheimer Schlüssel im geprüften JavaScript gefunden.

Im zweiten achtminütigen Prüfzeitfenster wurden 20 Function-Aufrufe einschließlich 204, 401, 409 und 422, sieben Runtime-Einträge, 94 Gateway-, 122 PostgreSQL-, 24 PostgREST- und 22 Auth-Einträge im Arbeitsspeicher auf die Marker dieses Laufs geprüft. Keine Treffer. Die Zeitfenster können sich überschneiden. Die Prüfung deckt zugängliche Cloud-Logs ab, keine internen Anbieterarchive. Alle vier ausschließlich für diese Prüfungen erstellten Konten wurden entfernt und die Löschung über die Admin-API bestätigt. Abschließende Datenbankzählung ergab keine Testkonten, markierten Tokens, markierten Messungen oder verwaisten Importläufe. Das lokale Demo-Konto blieb bei 90 von 90 Tagen. Der reale Geräteexport und die produktive Datenschutzfreigabe bleiben offen.
