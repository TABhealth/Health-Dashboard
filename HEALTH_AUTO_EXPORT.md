# Health Auto Export – Health OS V2

## Manuelle Berichtigungen ab Migration 68

Der Export bleibt manuell. In Vitalwerte, Schlaf und Ausdauer & Aktivität unter **Importwerte korrigieren** den Tag und den Wert mit Quelle wählen, speichern und bei Bedarf **Original wiederherstellen** nutzen. Für importierte Körperwerte die Messung in der Körperentwicklung öffnen. Zeitpunkte, Rohdaten, Provenienz und Importprotokoll bleiben unverändert.

Die Korrektur betrifft die angezeigte Messgröße, beispielsweise Tagesmittel, letzten Wert, Tagessumme, Schlafphase oder Trainingsdauer. Sie verändert keine einzelnen Rohproben hinter einem Aggregat. Die Ansichten wenden nur die letzte passende Revision an, wenn Messidentität und Originalwert übereinstimmen. Bei geändertem Wert gilt die neue Lieferung. Bei exakt gleicher Identität und erneut gleichem Original kann eine aktive Korrektur wieder greifen. Eine Rücknahme ist selbst eine neue Revision. Frühere Einträge bleiben in der Datenbank erhalten.

## HOS-01 · Korrektur vom 14.12.2026 nach dem Teilimport um 20:02 Uhr

Auf V2 als `health-export` Version 11 aktiv. Technische Bereitstellung geprüft. Die funktionalen Importprüfungen liefen ausschließlich lokal mit synthetischen Daten.

Die frühere Diagnose `LABEL:apple_stand_hour` grenzt die Ursache auf leere oder doppelte Bestandteile einer Quellenliste ein. Die konkrete Zeichenfolge ist unbekannt. Die Prüfung benötigt weder den Originalexport noch zusätzliche Protokollierung.

Für **eine einzelne JSON-v2-Tageszeile** aller HOS-01-Messarten entfernt der Parser Leerraum an den Rändern, leere Teile und exakt gleiche Namen aus der mit `|` getrennten Liste. Er sortiert den Rest wie bisher. `| Watch || Watch | Phone` und `Phone|Watch` bezeichnen damit dieselbe Herkunft. Keine unscharfe Namenssuche, keine Summierung. Die ursprüngliche Länge und verbotene Zeichen werden vor der Bereinigung geprüft.

Bleibt kein Name übrig, meldet die Importhistorie die Messart mit `LABEL`. Getrennte konkurrierende Gerätezeilen bleiben mit `SPLIT` gesperrt. Standzeit in Minuten ersetzt keine Stehstunden. Einzelwerte und Trainings behalten ihre bisherigen Regeln.

Nach dem Update HOS-01 für den betroffenen Tag mit dem bestehenden Tageszugang erneut senden. Unter **Ausdauer & Aktivität** den 14.12. auswählen. Die Statistik darf bereits gespeicherte unveränderte Reihen nicht erneut zählen. Keine automatische Nachholung ausgelassener Werte.

## Gemeinsame V2-Freigabe vom 14.12.2026

Die Veröffentlichung umfasst Migrationen 61 und 62, die Importverwaltung und die Funktion `health-export`. Vorhandene Zugänge bleiben gültig. Offene Pakete werden weder verworfen noch automatisch bestätigt. Ihre reguläre Gültigkeit von 48 Stunden bleibt bestehen. Die Betriebsprüfung verwendet ausschließlich technische Metadaten und öffentliche Anwendungsdateien. Ein erfolgreicher Geräteimport ist separat zu bestätigen.

## HOS-01 · Tagesquellen

Für den gemeldeten 422 um 19:25 Uhr ist die einzelne Messgröße im damaligen Fehlercode nicht enthalten. `MULTIPLE_SOURCES` umfasste konkurrierende Gerätewerte ebenso wie leere oder doppelte Einträge in der Quellenliste. Ein nachträgliches Zuordnen ohne Originalpaket ist nicht möglich. Kein Abruf von Produktionsdaten.

- **Eine gemeinsame Tagessumme** wird genau einmal verarbeitet. Die Reihenfolge der mit `|` getrennten Quellen ist unerheblich. Bei neuen Tagen dürfen sich die für dieselbe Messgröße bereits akzeptierten Geräte neu zusammensetzen. Neue unbekannte Quellen und nicht eindeutig zeitlich einzuordnende Korrekturen bleiben prüfpflichtig. Die Regeln für zeitnahe Zählerkorrekturen, Historie und Wiederholungen gelten weiter.
- **Mehrere getrennte Tageswerte** derselben Messgröße am selben Tagesbeginn aus verschiedenen Quellen werden weder addiert noch nach Höhe oder Reihenfolge ausgewählt. Die betroffene Reihe im Paket entfällt, einschließlich aller drei Herzfrequenzwerte bei Pulsdaten. Das gilt auch bei beschädigten Quellenlisten. Andere zulässige HOS-01-Reihen können gespeichert werden. Keine Teilübernahme bei fehlenden Berechtigungen, ungültigen Werten oder strukturellen Fehlern.
- **Ergebnis** unter Einstellungen → Health Auto Export → Aktualisieren prüfen. 207 kennzeichnet Teilübernahmen, 422 eine Ablehnung ohne Messwerte, 202 eine ausstehende Bestätigung. Bei einer offenen Quellenentscheidung können unabhängige Werte bereits gespeichert sein. Die Anzeige nennt betroffene Messgrößen und Gründe. Für Quellenfehler werden ausschließlich festgelegte Kategorien und Messartkennungen in der Diagnose gespeichert.
- Im Verlauf „Quellenkonflikt lösen“ öffnen. Nur die angezeigte Messgröße mit demselben Tageswerte-Zugang für den betroffenen Zeitraum erneut senden. In Health Auto Export JSON v2, Zusammenfassung ein und Tag verwenden. Eine eindeutige gemeinsame Summe oder eine geeignete Einzelquelle wählen. Mit Apple Health vergleichen, bevor eine vorgeschlagene Korrektur bestätigt wird. Bei abweichendem Quellenumfang kann der Gerätewert vom Apple-Health-Gesamtwert abweichen. Kein Tokenwechsel nötig.

**Gemeinsamer lokaler Nachweis für HOS-01 bis HOS-03.** 428 Datenbanktests, 226 Frontend- und Unit-Tests, Rollback-Replay aller 62 Migrationen unter restriktiven Rechten, lokale HTTPS- und Edge-Integration und 36 Browseransichten bestanden. Synthetisch geprüft wurden unter anderem zwei gleichzeitige Teilimporte, kontrollierte Nachlieferung, Rückweisung eines Quellenwechsels unter Erhalt der unabhängigen Distanz, Wiederholung, veraltete Korrekturen und das Bestätigen eines zuvor blockierten Trainings. Bei HTTP 429 wartete der Test bis zum nächsten Minutenfenster. Keine Änderung der Produktionslimits. Erneuter Geräteabgleich offen.

## HOS-03 · Trainingsquellen

Die frühere Prüfung behandelte alle Trainings als fortlaufende Messreihe. Ein unabhängiges Training von einer zweiten Quelle konnte deshalb zur Prüfung vorgemerkt werden. Nach einem weiteren Import der ersten Quelle scheiterte die erneute Prüfung mit `OVERLAPPING_DEVICE`. Dieser Ablauf ist synthetisch reproduziert. Die interne Fehlermeldung des konkreten Gerätevorgangs wurde nicht aus Produktionsdaten ermittelt.

Mit Migration 61 und dem aktualisierten Parser dürfen eigenständige JSON-v2-Trainings auch im selben Paket oder am selben Tag aus verschiedenen Quellen stammen. Pro Trainings-ID bleibt eine eindeutige Quelle Pflicht. Keine Vermischung von Leistungsdaten, kein Ersetzen bestehender Trainings durch eine andere Quelle. Verschiedene IDs mit exakt gleichem Start werden vorsorglich abgelehnt. Unterschiedliche IDs mit abweichenden Startzeiten lassen sich ohne weitere Belege nicht als dieselbe Aufzeichnung erkennen.

Den bestehenden Zugang beibehalten, die Einstellungen aktualisieren und ein noch offenes Paket nur bei übereinstimmenden Angaben einmal übernehmen. Ist es nach 48 Stunden abgelaufen, denselben Zeitraum erneut senden. Bei echtem Identitätskonflikt die Quellen im Export prüfen. Die Anzeige verwendet Minuten, die Speicherung weiterhin Sekunden.

## HOS-02 und HOS-03 · Sammeldiagnose und Teilimporte, 14.12.2026

Lokal geprüft und für V2 freigegeben. Die Geräteantworten `SLEEP_STAGE` und `VO2_UNIT` belegen eine unbekannte Phasenbezeichnung bzw. Einheit. Die konkreten Zeichenfolgen sind unbekannt. Die Diagnosen speichern ausschließlich feste Kategorien und bei Teilimporten die ausgelassenen Messarten. Keine Originaltexte, Werte, Gerätekennungen oder Eingabeausschnitte in Fehlermeldungen.

- **HOS-02** nutzt JSON v2, Einzelwerte und keine Zusammenfassung. Die [dokumentierten Phasen und Intervallfelder](https://help.healthyapps.dev/en/health-auto-export/export-format/health-metrics/) sowie die Prüfungen im Stand unten bleiben gültig. Zusätzlich akzeptiert werden eindeutige Schreibweisen wie Wach, Im Bett, Schlafend, Kernschlaf, Tiefschlaf, REM-Schlaf und Nicht spezifiziert. Allgemeiner Schlaf und unbekannte Phase bleiben getrennt. Widersprüchliche Zeitfelder und unpassende Dauer bleiben Fehler.
- VO₂max erfordert Milliliter pro Kilogramm und Minute. Schreibweisen wie `ml/(kg · Min.)`, `mL/kg/min` und `mL·kg⁻¹·min⁻¹` ändern den Zahlenwert nicht. Keine Umdeutung von Litern, absoluten Raten oder fehlendem Körpergewichtsbezug. Gewicht und magere Masse akzeptieren auch Kilogramm und eindeutige englische Pfundangaben, Körperfett auch Prozent. Kein Schätzen anhand des Zahlenbereichs.
- **HOS-03** behält den [Workout-v2-Vertrag](https://help.healthyapps.dev/en/health-auto-export/export-format/workouts/) und verlangt zusätzlich eine eindeutige Quelle pro Training. Geprüft werden unter anderem UUID, aktive Sekunden, Zeitgrenzen, Distanzen, Energie, Höhen, Geschwindigkeit und unterstützte Messreihen. Routen und zusätzliche Metadaten wie Wetter werden nicht übernommen. Trainingspakete bleiben atomar.
- **HTTP 207** bedeutet Teilimport. Nur unabhängige V2-Einzelreihen aus den fünf HOS-02-Messarten kommen infrage. Unbekannte Schlafphase oder unzulässige Einheit sperrt die gesamte betroffene Messart im Paket, auch über mehrere Blöcke hinweg. Die übrigen vollständigen Reihen werden erneut geprüft und gemeinsam gespeichert. Auch die ausgelassenen Messarten müssen vom Zugang abgedeckt sein. Keine Teilspeicherung bei gemischten Quellen, Struktur-, Identitäts-, Zeit- oder Berechtigungsfehlern oder nötiger manueller Prüfung.
- **HTTP 422** bedeutet keine Messwertübernahme, **409** einen Konflikt. Pro Paket zeigt die Importhistorie die unterschiedlichen erkannten Formatfehler gemeinsam. Bei nicht lesbarem JSON, Sicherheits- und Größenlimits endet die Prüfung frühzeitig. Keine Garantie für Folgefehler, die erst nach Behebung einer beschädigten Struktur erkennbar werden.

Nach Veröffentlichung vorhandenen Zugang beibehalten, Einheitenlokalisierung nach Möglichkeit ausschalten und HOS-02 mit Schlafanalyse und allen vier weiteren Messarten manuell senden. In Health OS unter Einstellungen die Importhistorie je Batch prüfen. Nach Korrektur denselben Zeitraum erneut senden. Identische Daten bleiben unverändert. Die Behandlung von 207 durch die iPhone-App ist noch am Gerät zu prüfen. HOS-03 separat mit einem Training ohne Route und optionale Serien testen.

**Lokaler Nachweis mit synthetischen Daten.** 224 Frontend- und Unit-Tests, 396 Datenbanktests, Berechtigungsprüfung aller 60 Migrationen, HTTPS-Server, Edge Function und 36 gefüllte bzw. leere Browseransichten in Light und Dark bestanden. Das fehlerhafte HOS-02-Paket meldete beide Codes gemeinsam. Drei Körperwerte wurden übernommen, bei Wiederholung blieben alle drei unverändert. Das korrigierte Paket ergänzte sieben Schlafintervalle und einen VO₂max-Wert ohne Duplikate. HOS-01 einschließlich Stehstunden und HOS-03 einschließlich Wiederholung bestanden. Die Prüfung umfasst keine persönlichen Daten oder realen Geräteexporte.

## Vorheriger Stand · V2-Korrektur vom 14.12.2026

HOS-01 vom Nutzer einschließlich Stehstunden und Wiederholungsimport bestätigt. Lokal bestanden 219 Frontendtests, 380 Datenbanktests, Replay aller 59 Migrationen, Formatprüfung, Typprüfung, Lint und Build. Der HTTPS-Server und die lokale Edge Function verarbeiteten synthetische sieben Nächte, VO₂max, drei Körperwerte und ein Training mit wiederholtem Import. Eine widersprüchliche Dauer führte zu `SLEEP_DURATION` ohne Teilspeicherung. Fremde Zugriffsbereiche abgelehnt. Zusätzlich 36 Browseransichten in beiden Farbmodi geprüft.

**Für V2 freigegeben.** Der am Gerät um 10:55 Uhr gemeldete 422 mit `INVALID_STRUCTURE` lässt keine eindeutige Rückbestimmung zu. Der bisherige Handler hat unter anderem Phasen-, Intervall-, Dauer- und Bereichsfehler zusammengefasst. Kein Zugriff auf Produktionsdaten. Einheitenfehler, fehlende Quellen und ein vollständig leerer Export hatten bereits eigene Codes.

Abgleich mit [JSON-Messwerten](https://help.healthyapps.dev/en/health-auto-export/export-format/health-metrics/), [unterstützten Datenarten](https://help.healthyapps.dev/en/health-auto-export/getting-started/supported-data/) und [Workouts v2](https://help.healthyapps.dev/en/health-auto-export/export-format/workouts/). Die konkreten Einheitenvarianten der folgenden Tabelle beschreiben den lokalen Parser. Der Anbieter zeigt nicht für jede Messgröße einen eigenen Beispielexport.

| Einzelwerte | Verarbeitung |
| --- | --- |
| Schlafanalyse | Start aus `date`, `start` oder `startDate`, Ende aus `end` oder `endDate`. Mehrere Angaben müssen denselben Zeitpunkt bezeichnen. Die sieben dokumentierten Phasen bleiben getrennt. Dauer in Stunden gegen tatsächlich verstrichene Sekunden prüfen, einschließlich Zeitumstellung. Keine Schätzung einer fehlenden Dauer. |
| VO₂max | Gleichwertige Angaben wie `mL/kg/min` und `mL/min·kg` auf die bestehende Einheit normalisieren. |
| Gewicht und magere Körpermasse | kg sowie lb und lbs in kg umrechnen. Magere Körpermasse wird als eigener Messwert übernommen. Keine Berechnung aus Gewicht und Körperfett. |
| Körperfett | Prozentwert, keine automatische Umdeutung eines Anteils. |
| Leere Reihen | Leeres Datenarray überspringen, auch ohne Einheit. Fehlende oder beschädigte Datenlisten ablehnen. Bei komplett leerem Paket weiterhin `EMPTY_EXPORT`, kein künstlicher Synchronisationserfolg. |
| Trainings | ID im UUID-Format, Name, Beginn, Ende und aktive Dauer in Sekunden. Fehlende optionale Werte offen lassen. Bei fehlendem `avgSpeed` kann `speed` die mittlere Geschwindigkeit liefern. Keine Doppelzählung. |

Health OS verlangt weiterhin eine eindeutige Quelle, auch wenn sie laut Hersteller fehlen darf. Für HOS-03 muss `source.name` vorhanden sein. Zusätzliche Serien mit fremder Quelle bleiben gesperrt. Trainingsrouten, Workout-Messreihen und Einheitenlokalisierung ausgeschaltet lassen.

**Beim Geräteabgleich** HOS-01 unverändert lassen. HOS-02 zunächst manuell über zwei zusammenhängende Tage mit einer vollständigen Nacht prüfen, anschließend sieben Tage erneut senden. In der Importhistorie auch einzelne Batchanfragen prüfen. Bei `SLEEP_TIME`, `INCONSISTENT_INTERVAL`, `SLEEP_STAGE` oder `SLEEP_DURATION` ist das Schlafintervall betroffen. `LEAN_MASS_UNIT` und `VO2_UNIT` grenzen Einheitenprobleme ein. Für HOS-03 einen abgeschlossenen Trainingstag wählen. Zur Diagnose genügen Fehlercode und Zeitpunkt. Keine Exporte, Quellen, Messwerte oder Tokens weitergeben.

## HOS-01 · Stehstunden und HTTP 409 · 14.12.2026

Lokale Abschlussprüfung mit synthetischen Konten bestanden. 215 Frontendtests, 380 Datenbanktests, 58 Migrationen unter restriktiven Rechten, Wiederherstellung, HTTPS- und Edge-Import, Browserabläufe einschließlich Tageswechsel per Datumsauswahl, gemeldeter Nullwerte und Aktualisierung bei Fokus nach Import. Keine produktiven Testimporte.

- Für den Stehring **Stunden mit Apple stehen** (Apple Stand Hour) auswählen. **Apple-Standzeit** (Apple Stand Time) abwählen. Die [Herstellerliste](https://help.healthyapps.dev/en/health-auto-export/getting-started/supported-data/) unterscheidet beide. [Apple](https://developer.apple.com/documentation/healthkit/data-types) zählt Stunden mit mindestens einer Minute Stehen und Bewegung. Standminuten ergeben keine verlässliche Zahl solcher Stunden.
- Importvertrag für JSON v2 und Tagesgruppierung gemäß [allgemeinem Messwertformat](https://help.healthyapps.dev/en/health-auto-export/export-format/health-metrics/) mit `qty`, `date` zum lokalen Tagesbeginn und `source`. Getrennte Messreihen für `apple_stand_hour` in `count` und `apple_stand_time` in `min`. Nur ganze Stundenzahlen bis zur Länge des Kalendertags zulassen. Die öffentliche Referenz enthält kein eigenes JSON-Beispiel für diese beiden Datenarten. Geräteabgleich ausstehend.
- **Ausdauer & Aktivität → Aktivitätsringe** öffnet immer heute in der Profilzeitzone. Über das Datum vergangene Tage auswählen. HOS-01 mit Yesterday liefert am 14.12. den 13.12. Alle drei Ringe bleiben auf demselben Tag. Fehlende Werte erscheinen als „Noch keine Daten“, gemeldete Nullwerte als 0. Die sichtbare Seite fragt beim Zurückkehren und alle 60 Sekunden neu ab. Eine ausgewählte Vergangenheit bleibt dabei erhalten.
- Am 14.12.2026 zwischen 10:00 und 10:01 Uhr Berliner Zeit ergab die rein technische V2-Protokollabfrage drei Treffer für den exakten Fehlercode `REVIEW_PENDING`. Mindestens ein abweichendes Paket wartete bereits auf Prüfung. Ob sich Werte, Auswahl oder nur die Reihenfolge unterschieden, lässt sich daraus nicht ableiten. Keine Anfrageinhalte, Tokens oder Messwerte abgerufen. Bei 409 keine Messwertübernahme aus dieser Anfrage. Bei mehreren Teilanfragen sind separate Erfolge möglich. In **Einstellungen → Health Auto Export → Aktualisieren** nach offenen Paketen sehen. Nur nach Abgleich übernehmen. Einen überholten Vorschlag verwerfen und den korrigierten Tag neu senden. Keine Zugänge löschen.
- Die Diagnose unterscheidet z. B. `REVIEW_PENDING` (anderes Paket wartet), `STREAM_CONFLICT` (Datenart oder Zeitzone) und `SOURCE_CONFLICT` (Quellenbindung). Bei offenem Tagespaket gilt dieselbe Lieferung auch in anderer Reihenfolge als Wiederholung. Tatsächliche Abweichungen bleiben gesperrt. Keine Rohmeldungen oder Messwerte in den Diagnosecodes.
- Synthetischer Vergleich mit zehn Messgrößen und bereits vorhandenen Schritten. Herzfrequenz erzeugt Minimum, Mittel und Maximum, damit zwölf normalisierte Werte. Ein höherer Schrittwert ergab 11 neu und 1 korrigiert. Wechsel von Minuten zu Stunden ergab 1 neu und 11 unverändert, identische Wiederholung 12 unverändert. Das Beispiel erklärt die Zählweise, keine Aussage über persönliche Messungen.

## Quellen und Korrekturen · 14.12.2026

Die Importverwaltung ist grafisch abgenommen. Bestehende Tokens behalten ihre Berechtigungen. Die Freigabe zur Veröffentlichung umfasst keinen automatischen Versand vom iPhone.

### Was ist belegt?

[Apple Health](https://support.apple.com/de-de/108779) berücksichtigt die Priorität der Datenquellen. [Health Auto Export](https://help.healthyapps.dev/en/health-auto-export/automations/rest-api/) beschreibt Filter und Summierung pro Zeitgruppe. Die [JSON-Referenz](https://help.healthyapps.dev/en/health-auto-export/export-format/health-metrics/) nennt die Quelle, sofern verfügbar. Die Herstellerangaben garantieren keine Übereinstimmung der beiden Berechnungen.

| Bevorzugte Quelle | Aussage und Prüfgrenze |
| --- | --- |
| Alle | Alle nicht ausgeschlossenen Quellen sind zugelassen. Ein einziger Tageswert mit mehreren Quellenangaben (z. B. durch `|` getrennt) bleibt **ein** Wert. Zwei separate Summen für dieselbe Messgröße und denselben Tag werden nicht addiert. Das frühere MULTIPLE_SOURCES belegt keine bestimmte Paketstruktur. |
| Health | Nur auswählen, wenn als Quelle angeboten. Kein dokumentierter Schalter für Apples priorisierte Gesamtsumme. Kann leer sein. |
| Einzelgerät | Nur die ausgewählte Quelle, ohne automatischen Ersatz. Tage mit zusätzlicher iPhone-Nutzung können vom Apple-Gesamtwert abweichen. |

**Gerätevergleich vor Aktivierung.** Auf dem iPhone einen abgeschlossenen Tag mit Watch- und iPhone-Nutzung wählen. In Health → Entdecken → Aktivität → Schritte Tag und Quellenpriorität prüfen. Wenn lokal in der Hersteller-App möglich, denselben Tag für Alle, Health und Uhr mit identischen Filtern und Tagessummierung nur auf dem Gerät vergleichen. Keine Dateien oder Messwerte teilen. Ein lokaler Dateiexport beweist nicht das Verhalten der REST-Automation. Die tatsächliche REST-Prüfung benötigt eine eigene Freigabe. Nicht drei konkurrierende Automationen parallel aktivieren. Wenn mehrere Tageszeilen vorliegen oder die Summe nicht passt, eine Quelle auswählen und den Unterschied dokumentieren. Eine spätere Änderung von Quelle oder Werten nur nach Vergleich mit Apple Health bestätigen.

### Wie Health OS entscheidet

- Pro Konto, Messgröße und lokalem Tagesbeginn gilt genau ein Tageswert. Quelle, Zugang und Upload-Reihenfolge sind keine zusätzlichen Zähler. Identische Pakete ändern keine Messwerte. Fehlende Werte werden nicht ergänzt. Unterschiedliche Geräte pro Messgröße sind möglich.
- Bei einer neuen Kombination mehrerer Quellen, einem Wechsel oder einem geänderten Wert kann **202** erscheinen. Unter **Einstellungen → Health Auto Export → Aktualisieren** Tag, Quelle, Alt- und Neuwert prüfen. **Paket übernehmen** bestätigt alle enthaltenen Änderungen zusammen. **Verwerfen** belässt den bisherigen Bestand. Offene Vorgänge sind keine erfolgreichen Importe.
- Steigende Summen für Schritte, aktive Energie, Geh- und Laufdistanz, Trainingsminuten und Stehstunden ersetzen den bisherigen Wert für heute oder gestern in der Zeitzone des Zugangs automatisch. Voraussetzung sind dieselbe Quelle und Einheit, keine offene abweichende Entscheidung für den Wert und keine frühere manuelle Korrektur. Ein Wechsel zu einer neuen Tagesquelle oder Quellenkombination braucht je Messfamilie einmal Zustimmung. Eine Änderung eines bereits belegten Tages durch eine andere Quelle bleibt ein eigener Konflikt.
- Die REST-Header liefern keinen belastbaren Änderungszeitpunkt je Messung. Die Richtung der Summe im kurzen Zeitfenster ist eine Annahme. Ein unbekannter alter höherer Wert bleibt technisch möglich. Sinkende, ältere oder anderweitig uneindeutige Änderungen daher mit Apple Health vergleichen. Bereits abgelöste Stände zählen als unverändert und blockieren neue Messungen im selben Paket nicht. Auch eine echte Rückkehr zum exakt abgelösten Stand ist damit nicht automatisch importierbar. Überholte Bestätigungen werden abgelehnt.
- Ein offenes Paket je Zugang, 48 Stunden gültig. Identisches erneutes Senden ersetzt die Entscheidung nicht. Andere konkurrierende Änderungen erhalten 409. Bei mehr als 500 Prüfpositionen Zeitraum teilen. Unabhängige neue Werte können weiter eingehen. Kontrollierte Teilübernahmen sind nur in den oben beschriebenen HOS-01- und HOS-02-Fällen möglich. Batch Requests sind einzelne Anfragen.
- Für Einzelmessungen außerhalb von JSON-v2-Trainings gilt eine Quelle pro Messfamilie. Gerätewechsel an einer Tagesgrenze nach dem letzten vorhandenen Tag, bei Schlaf erst nach Ende des letzten Intervalls. Für die alte Quelle die Automatik stoppen, dann einen abgeschlossenen Tag mit der neuen Quelle senden und prüfen. Frühere identische Messungen bleiben wiederholbar. Wechsel von Datenart oder Zeitzone und optionale Trainingsserien mit abweichender Quelle bleiben gesperrt. Die Angabe einer Quelle ist kein kryptografischer Gerätenachweis.
- Die Anzeige zeigt den zuletzt bestätigten Stand, keine Garantie für iOS-Hintergrundläufe. 100 erfolgreiche Pakete und bis zu 100 klassifizierte Ablehnungen bleiben getrennt gespeichert. Für alte Erfolge ohne Zugangskennung ist keine nachträgliche Zuordnung möglich. Authentifizierungsfehler und Fälle vor der Zuordnung zu einem gültigen Zugang können nur am Gerät erkennbar sein.

## Lokale Abnahme

14.12.2026 · Darstellung manuell abgenommen. 213 Frontendtests und 380 Datenbanktests bestanden, alle 57 Migrationen mit restriktiven Standardrechten geprüft. Lokaler HTTPS- und Edge-Test mit synthetischen Konten, Parallelimport, Korrekturen, Nutzertrennung, Widerruf, Wiederherstellung und 36 responsiven Modulansichten bestanden. Keine produktiven Testimporte. Die Quellenwahl am iPhone bleibt separat zu prüfen.

Im Ordner `v2-app` den bestehenden lokalen Supabase-Stack und mit `npm.cmd run dev -- --host 127.0.0.1` die React-Anwendung starten. In einem zweiten Terminal desselben Ordners `npm.cmd run test:health-export` ausführen. Der Test startet einen echten TLS-Server auf einem freien Loopback-Port, vertraut ausdrücklich dessen Zertifikat und verwendet zwei frische synthetische Konten. Er prüft Parallelimport, Korrektur, Rückabwicklung, Tokenwiderruf, Nutzertrennung, Stundenaggregate, Importhistorie und Gewicht in Chrome. Anschließend entfernt er seine beiden Konten. Für den eigenständigen Betrieb `npm.cmd run dev:health-export` starten. Adresse am PC ist `https://127.0.0.1:54431/import`. Strg+C beendet den Dienst. Getestet mit Node 26 und OpenSSL aus Git für Windows. Das selbstsignierte Zertifikat und sein Schlüssel liegen ausschließlich in der ignorierten lokalen Arbeitsablage. Nach 30 Tagen ein neues Zertifikatspaar erzeugen.

## Einrichtung auf dem iPhone 15 Pro Max

**13.12.2026 · Produktionsziel V2 festgelegt.** Die Adresse bleibt gleich. Bis zur separaten Pilotfreigabe weder Leserechte erteilen noch Tokens anlegen oder Daten senden. Auch bei deaktivierter Automation ist manueller Versand möglich.

### 1. Voraussetzungen vor dem ersten Versand

1. Erst die [Freigabekriterien](#produktive-teilfreigabe) erfüllen. Für einen reinen Gerätetest ein separates Gerät bzw. eine isolierte Health-Datenbasis mit ausschließlich synthetischen Daten verwenden. Ein synthetisches Health-OS-Konto allein schützt nicht vor dem Export echter iPhone-Daten. Keine synthetischen Werte in die persönliche Health-Historie schreiben.
2. Auf dem iPhone in Health Auto Export den aktiven Premium-Status und **Export → Automated → New Automation** prüfen. Premium umfasst REST-Automationen laut [Tarifübersicht](https://help.healthyapps.dev/en/health-auto-export/purchases/pricing/). Die konkrete Installation wurde nicht eingesehen.
3. Erst nach Freigabe in der Health-App über das Profil unter Apps und Dienste → Health Auto Export ausschließlich Lesezugriff für die unten gewählten Datenarten zulassen. Keine Schreibrechte, Standorte, Trainingsrouten, Herzschlagserien, EKG, Medikations- oder Gesundheitsakten freigeben. Andere Exportziele, Auto Sync und automatische iCloud-Backups für diesen Versuch ausgeschaltet lassen. Vorhandene persönliche Einstellungen nicht ungeprüft ändern. [Datenschutz des Anbieters](https://www.healthyapps.dev/health-auto-export/privacy-policy/)
4. In Health die Datenquellen pro Kategorie prüfen. Den obigen Gerätevergleich beachten. Keine JSON-Dateien, Quellnamen, Header oder Zugangsdaten weitergeben. Bei fehlender Quelle stoppen.
5. In Health OS die Profilzeitzone prüfen, für Deutschland `Europe/Berlin`. Unter **Einstellungen → Health Auto Export** einen freien **Zugangsnamen**, **Exportversion 2** und die passende **Datenart** aus der Tabelle wählen. Pro Automation einen separaten Zugang über **Import-Token erstellen** erzeugen. Den Wert nur einmal direkt in das Headerfeld der zugehörigen Automation übertragen. Keine Screenshots, Notizen oder geteilten Zwischenablagen. Nach dem Übertragen Zwischenablage überschreiben. Nur der Token selbst ist geheim, niemals das Health-OS-Passwort oder Supabase-Schlüssel eintragen.

### 2. Gemeinsame Eingaben in Health Auto Export

| Einstellung | Wert |
| --- | --- |
| Name | Neutral, z. B. HOS-01, HOS-02. Keine Namen oder Messwerte. |
| Ziel und Format | REST API → JSON → Continue, Export Version 2 |
| URL nach **Pilotfreigabe** | `https://xdldkdhzybggvtvkvedt.supabase.co/functions/v1/health-export` |
| Methode | POST, falls auswählbar. Kein zusätzlicher Schrägstrich, keine URL-Parameter. |
| HTTP Headers → Key | `Authorization` |
| HTTP Headers → Value | `Bearer <IMPORT-TOKEN>` – Platzhalter samt Klammern durch den kompletten Token ersetzen, genau ein Leerzeichen nach Bearer, keine Anführungszeichen. |
| Content-Type | `application/json` setzt die App bei JSON selbst. Keinen zweiten Eintrag anlegen. Kein apikey-Header. |
| Request Timeout | 30 Sekunden als Startwert, falls einstellbar. Bei Zeitüberschreitung Importstatus prüfen und Paket verkleinern. |
| Batch Requests | Ein. Jedes Paket ist eine eigene Transaktion. |
| Preferred Sources | Pro Messwert die geprüfte Auswahl verwenden. Excluded Sources hat Vorrang. Bei Einzelwerten eine eindeutige Quelle wählen. |
| Einheiten | Metrisch, Energie möglichst kcal. Einheitenlokalisierung aus, sofern angeboten. Keine Kompression aktivieren. |
| Date Range | HOS-01 Yesterday, HOS-02 und HOS-03 Default (gestern und heute). Beim ersten Test nur einen abgeschlossenen Tag manuell senden. |
| Enabled / Erinnerungen / Benachrichtigungen | Zunächst alles aus. Save speichert die Einrichtung. Run Now kann auch bei Enabled aus sofort senden. |

[Offizielle REST-Anleitung](https://help.healthyapps.dev/en/health-auto-export/automations/rest-api/) · [Messwertliste](https://help.healthyapps.dev/en/health-auto-export/getting-started/supported-data/)

### 3. Auswahl je Automation

Die englischen Bezeichnungen sind die Referenz. Verfügbarkeit und deutsche Übersetzung hängen von Gerät, App und Datenquelle ab. Alle nicht genannten Messwerte abwählen.

| Name | Data Type und Messwerte | Health OS / Summarize Data / Time Grouping | Späterer Startwert für Sync Frequency |
| --- | --- | --- | --- |
| HOS-01 | Health Metrics → Step Count, Walking + Running Distance, Active Energy, Apple Exercise Time, Apple Stand Hour, Heart Rate, Resting Heart Rate, Heart Rate Variability (SDNN), Respiratory Rate, Blood Oxygen Saturation | Tageswerte / ein / Day | 12 Hours |
| HOS-02 | Health Metrics → Sleep Analysis, VO2 Max, Weight & Body Mass, Body Fat Percentage, ggf. bestätigte Lean Body Mass | Einzelwerte / aus / keine Gruppierung | 6 Hours |
| HOS-03 | Workouts → verfügbare Ausdauerarten, sofern filterbar. Include Route Data und Include Workout Metrics aus. Keine Zusatzmetadaten | Einzelwerte / keine Gruppierung | 1 Day |

**Warum drei?** Bei Health Metrics gilt die Zusammenfassung für den gesamten Auftrag. Tageswerte reduzieren die Datenmenge bei Schritten und Vitalwerten. Schlafphasen und Körperrevisionen brauchen Einzelwerte. Trainings sind eine separate Datenart mit eigener Struktur. Ein gemeinsamer Einzelwert-Token für Trainings und Messungen wäre technisch möglich, würde den Schreibbereich erweitern und Rotation, Fehler und offene Prüfungen koppeln. Deshalb drei getrennte, einzeln widerrufbare Tokens. Ein sechsmaliges Einrichten ist nicht erforderlich.

1. In Health OS unter **Einstellungen → Health Auto Export → Neuer Importzugang** die Vorlage **Tageswerte** wählen. Für den ersten Versuch nur Schritte zulassen oder den bisherigen Tageszugang für Schritte weiterverwenden. Bei vorhandener Schrittreihe keine zweite Schritte-Automation aktivieren.
2. Auf dem iPhone in Health Auto Export → Automations → + → REST API die gemeinsamen Einstellungen oben setzen. Zu Beginn HOS-01 nur Step Count, Yesterday, Zusammenfassung an, Day. Enabled aus. Manuell wie unten testen.
3. Erst nach Pilot und Freigabe den vollständigen Zugang **Tageswerte** für Schritte, Aktivität und Vitalwerte erstellen. Für neue Gruppen einen neuen Token verwenden, da die Rotation vorhandene Berechtigungen beibehält. Alten Versand stoppen, Header ersetzen und die alte Berechtigung erst nach erfolgreicher Prüfung widerrufen.
4. Entsprechend **Einzelmessungen** für VO₂max, Schlaf, Körpermessungen und **Trainings** ausschließlich für Workouts separat einrichten. Jeweils nur tatsächlich verwendete Gruppen aktivieren. Vor jedem nächsten Schritt einen einzelnen Tag prüfen. Vorhandene Automationen nach Messwerten zuordnen, da die früheren sechs Namen anders belegt waren.
5. HOS-01 verwendet bewusst abgeschlossene Tage. Der heutige Tag ist dadurch erst morgen verfügbar. HOS-02 und HOS-03 mit Default nach einem Schlaf über Mitternacht und nach Abschluss eines Trainings gegenprüfen. Bei fehlenden Phasen beide Kalendertage manuell nachladen. Erst danach die freigegebenen Automationen einzeln aktivieren. Die Häufigkeit ist ein Wunschintervall, kein garantierter Takt.

### 4. Erstimport und laufender Betrieb nach Freigabe

#### Wechsel von Einzelwerten auf tägliche Schritte nach HTTP 413

- Der Import prüft maximal 1.048.576 Bytes je JSON-Anfrage vor der Auswertung. Ein größeres Paket erhält 413 ohne Messwert-Commit. Über 10.000 normalisierte Werte ergeben 422. Die Schrittzahl ist kein Zeilenlimit. Eine Tagessumme über 10.000 Schritte ist eine Messung. Andere Teilpakete können bereits gespeichert worden sein. Unter Einstellungen → Health Auto Export → Aktualisieren nachsehen. „Datei zu groß“ zum passenden Zeitpunkt belegt die Größenprüfung im Handler. Ohne Eintrag ist die genaue Ablehnungsstelle offen.
- Bei bereits angenommenen Schritt-Einzelwerten stoppen. Die Datenbank bindet die Messreihe an Quelle, Gruppierung und Zeitzone. Ein Wechsel könnte 409 verursachen. Weder Historie löschen noch die Quellbindung umgehen.
- Ohne vorherige Schrittimporte zuerst Europe/Berlin speichern (bei entsprechender iPhone-Zeitzone). Am aktiven Einzelwertzugang „Tageszugang für Schritte vorbereiten“ wählen. Das füllt nur das Formular aus. Zugangsnamen, Version 2, Tageswerte und ausschließlich Schritte prüfen. Mit „Import-Token erstellen“ einen neuen Zugang anlegen. „Token ersetzen“ behält die bisherige Datenart bei. Den Bearer-Wert in HOS-01 ersetzen. Den alten Einzelwertzugang nur dann widerrufen, wenn ihn keine weitere Automation benötigt. Kein paralleler Versand.
- Am iPhone ausschließlich Step Count, eine bevorzugte Apple Watch, Yesterday, Summarize Data an, Time Grouping Day, Batch Requests an, Enabled aus. Ein Datensatz mit der Tagessumme in count und Tagesbeginn 00:00 in der Token-Zeitzone wird erwartet. Bei fehlender oder abweichender Quelle nicht raten. Zum Vergleich in Health dieselbe Quelle wählen. Die Gesamtanzeige kann weitere Geräte enthalten.

#### Historischer Stand beim Schrittepilot · HTTP 422 am 13.12.2026

Im Fenster 20:23:55 bis vor 20:23:57 Uhr (Berlin) war genau eine letzte Ablehnung mit 422 gespeichert. Nur Status und Anzahl wurden gelesen. Der bisherige Handler meldet 422 ausschließlich beim Dekodieren von UTF-8/JSON oder bei der Validierung vor dem Schreibvorgang. Kein rückwirkender Detailnachweis. Ein ungültiger Zugang ergibt 401, ein fehlender Messbereich nach erfolgreicher Validierung 403, ein Konflikt 409 und ein zu großes Paket 413.

Die [JSON-Struktur](https://help.healthyapps.dev/en/health-auto-export/export-format/) und [Messwertreferenz](https://help.healthyapps.dev/en/health-auto-export/export-format/health-metrics/) beschreiben `data.metrics[]`, `step_count`, `units: count`, numerisches `data[].qty`, `date` mit Offset und `source` bei Verfügbarkeit. [REST-Automationen](https://help.healthyapps.dev/en/health-auto-export/automations/rest-api/) summieren Schritte bei Tagesgruppierung. Zum damaligen Zeitpunkt waren exakter Quellenname und Mitternacht in der Zeitzone des Zugangs zusätzliche Health-OS-Prüfungen. Weder ein fehlender Quellenname noch eine Zeitabweichung sind für diesen Versuch belegt.

Die Diagnose ab Migration `20261213000001_hae_diagnostics.sql` erfordert die aktualisierte Funktion `health-export` und das zugehörige Frontend. Keine Nachbefüllung. Vor Einführung der Importhistorie blieb pro Zugang nur die letzte Ablehnung sichtbar. Alte Aufrufe ohne Detailcode bleiben kompatibel. Nur feste Kategorien sind zulässig, keine Fehlermeldungen aus Nutzdaten. Der HTTP-Antwortkörper bleibt leer.

Nach Bereitstellung und gesonderter Nutzerentscheidung einmal manuell einen abgeschlossenen Tag senden. Automatik aus lassen. Unter Einstellungen → Health Auto Export → Aktualisieren den Zeitpunkt prüfen und nur den Code mitteilen. Keine Exporte, Namen, Werte, Header oder Bildschirmfotos weitergeben.

- Damals unterschieden `SOURCE_MISSING`, `SOURCE_NOT_SELECTED`, `MULTIPLE_SOURCES` fehlende, abweichende und kombinierte Quellen. Keine Quelle erfinden, keinen Zugang auf Verdacht ersetzen.
- `INVALID_TIMESTAMP` betrifft Datum oder Offset. `INVALID_AGGREGATE_BOUNDARY` betrifft die Zeitgrenze. Gruppierung Tag und Zeitzone des Zugangs mit dem iPhone vergleichen. Keine Zeitstempel umdeuten.
- `INVALID_UNIT`, `INVALID_VALUE`, `UNSUPPORTED_METRIC`, `UNSUPPORTED_DATA_TYPE`, `INVALID_STRUCTURE` und `INVALID_JSON` grenzen Formatfehler ein. `EMPTY_EXPORT`, `BATCH_LIMIT` und `AMBIGUOUS_IDENTITY` unterscheiden leere Pakete, zu viele Werte und doppelte Identitäten.

#### Manuelle Prüfung und Folgebetrieb

1. **Enabled aus lassen.** Im genehmigten Datenbestand einen abgeschlossenen Tag mit genau einer Quelle wählen. Automation → Manual Upload → Start und End → Begin Export. Zuerst sicherstellen, dass die App tatsächlich nur diesen Tag umfasst. Kein pauschales Run Now.
2. In Health OS → Einstellungen → Health Auto Export → Aktualisieren den neuen Lauf und die Zähler prüfen. Wert, Datum, Einheit und Quelle mit Health vergleichen. Denselben abgeschlossenen Zeitraum erneut senden. Erwartet werden nur unveränderte Einträge, keine weiteren Messungen. Bei wechselnden Tageswerten einen unveränderten abgeschlossenen Tag nehmen.
3. Nach Freigabe des historischen Umfangs die ältesten gewünschten Tage zuerst in 7-Tage-Blöcken übertragen, bei Schlaf und Workouts zunächst nur 1–3 Tage. Zeitgrenzen und letztes erfolgreich geprüftes Datum getrennt von Gesundheitswerten notieren. Bei Schlaf je eine Nacht überlappen lassen und die Phasen auf beiden Seiten von Mitternacht prüfen. In der Sommerzeitumstellung Dauer und UTC-Offset vergleichen. Dann in Richtung gestern fortfahren. Nach dem ersten Monat Speicherzuwachs prüfen, erst danach längere Zeiträume. Nur die letzten 100 erfolgreichen Pakete bleiben im Status.
4. Jedes Paket einzeln kontrollieren. Bei Teilfehlern keine Gesamterfolgsmeldung annehmen. Identische Pakete können erneut gesendet werden. Abweichende ältere Werte können als Konflikt abgewiesen werden. Ein geänderter Zeitstempel ohne stabile Anbieter-ID kann eine neue Messung erzeugen. Fehlende Einträge löschen keine früheren Messungen. Keine parallelen historischen und automatischen Läufe.
5. Für die spätere Automatik erst mit gesonderter Freigabe Enabled einschalten und Update wählen. Unter iOS Einstellungen → Allgemein → Hintergrundaktualisierung die App erlauben, Stromsparmodus ausschalten und regelmäßig entsperren. iOS garantiert keinen Takt. Für Tageswerte Yesterday beibehalten. Bei mehrtägiger Lücke oder verspäteten Korrekturen gezielt per Manual Upload nachladen. Änderungen von Quelle, Gruppierung oder Zeitzone nicht durch einen neuen Token erzwingen.
6. Token laufen nach 90 Tagen ab. Beim Öffnen des Status erscheint ab zehn Tagen Restlaufzeit ein Hinweis. Zusätzlich lokale Erinnerung für Tag 80 setzen. Automation pausieren und in Health OS **Token ersetzen** bestätigen. Der alte Zugang wird in derselben Transaktion gesperrt. Gleiche Quelle, Zeitzone, Gruppierung, Version und Gruppen bleiben erhalten. Header auf dem iPhone ersetzen und abgeschlossenen Tag nochmals prüfen. Bei Verbindungsverlust zuerst den aktuellen Status prüfen, gegebenenfalls erneut ersetzen. Geheimnis ist nicht nachlesbar. Bei Verlust sofort widerrufen. Messungen bleiben erhalten.
7. **Fehler** – 202 zur Prüfung vorgemerkt, 204 gespeichert, 400 Adresse oder Transport prüfen, 401 Token ungültig oder abgelaufen, 403 unzulässige Messwertgruppe (gesamtes Paket abgewiesen), 429 Minutenlimit (mindestens eine Minute warten, dann einzeln fortsetzen), 405 falsche Methode, 409 offene Prüfung, Überschneidung oder überholte Korrektur, 413 über 1 MiB, 415 falsches Format, 422 ungültige Daten oder mehr als 10.000 normalisierte Werte, 503 Verarbeitung fehlgeschlagen. Bei 413 das Paket verkleinern, bei 422 den Detailcode prüfen. Keine weiteren Importe bei unerklärten Duplikaten, Datenverlust oder Fehlern. Keine Protokolle mit Tokens oder Nutzdaten teilen.

### 5. Withings über Apple Health

Erst in Health prüfen, ob Gewicht und Körperfett bereits aus Withings vorliegen und bis zu welchem Datum. Ist das der Fall, genügt HOS-02 ohne neue Verbindung. Sonst erst nach ausdrücklicher Freigabe in der Withings-App Profil → Zahnrad → Export health data to Apple Health → Next → nur Gewicht und Körperfett auswählen → Allow → Done. Kein Rückimport in Withings erforderlich. Withings öffnen, Health öffnen, zu Withings zurückkehren und auf der Startseite nach unten ziehen. Älteste und jüngste Messung erneut kontrollieren. Ein vollständiger rückwirkender Abgleich ist nicht zugesichert.

Das im März 2026 angelegte Konto liegt vor dem von Withings genannten Stichtag 13.10.2026. Kostenfreiheit für diesen Übertragungsweg ist daher zu erwarten, am Konto noch zu bestätigen. Bei einer Zahlungsaufforderung stoppen. Fettfreie Masse nur als explizit vorhandene Lean Body Mass übernehmen. Muskelmasse, Wasser und Knochenmasse nicht umdeuten. Bestehende manuelle Werte bleiben eigenständig. Überlappungen mit früheren manuellen oder direkten Importen vorab abgleichen und ausschließen. Der direkte Withings-Adapter bleibt deaktiviert.

[Withings-Anleitung](https://support.withings.com/hc/en-us/articles/46746224229777-Partner-Apps-Apple-Health-Exporting-Withings-data-into-Apple-Health) · [Datenkategorien](https://support.withings.com/hc/en-us/articles/203934573-Partner-Apps-What-is-Apple-Health)

## Importvertrag

- Vitalwerte umfassen Herzfrequenz mit Minimum/Mittel/Maximum, Ruhe- und Gehherzfrequenz, HRV, Erholungspuls, Blutdruck, Atemfrequenz, Sauerstoffsättigung, Temperatur und unterstützte weitere Vitalwerte. Schlafsegmente behalten Start, Ende und Stadium. Tagessummen bleiben getrennt nach Stadium, Bettzeit und Gesamtschlaf.
- Aktivität umfasst unter anderem Schritte, Stockwerke, Energie, Distanzen, Geschwindigkeit, Leistung, Kadenz und Bewegungszeiten. Workout-Version 2 verwendet die Workout-ID. Bei Version 1 dient der Startzeitpunkt als Ersatzidentität. Ohne exportierte aktive Dauer wird die Zeitspanne als verstrichene Zeit gekennzeichnet. Distanz, Energie, verfügbare Serien und Erholungspuls haben eigene Identitäten innerhalb des Workouts.
- Gewicht, Fettanteil und fettfreie Masse erscheinen bei Einzelmessungen als Apple-Health-Revisionen im bestehenden Körpermodul. BMI, Größe und Umfang bleiben Importwerte. Manuelle Messungen sowie die Ziele des Körpermoduls werden unabhängig geführt. Gesundheitsmetriken und Workout-Serien dürfen für Tagesbilanzen nicht addiert werden.
- Die vollständige ausführbare Liste der unterstützten Namen, Einheiten und Umrechnungen steht im [Parser](v2-app/supabase/functions/_shared/health-export/parser.ts). GPS, freie Workout-Metadaten, EKG, Beat-to-beat-Rohdaten, medizinische Akten und nicht modellierte Zusatzfelder gehören nicht zum Importvertrag. Unbekannte Metrikgruppen und ungültige Einheiten werden abgelehnt. Fehlende optionale Werte bleiben fehlend.
- Messwerte ohne Anbieter-ID werden innerhalb einer Quelle anhand Metrik und UTC-Zeit identifiziert. Mehrdeutige Einträge innerhalb eines Batches werden abgewiesen. Änderungen des Ursprungszeitpunkts lassen sich ohne stabile ID nicht zuverlässig als Korrektur erkennen. Bereits abgelöste Werte werden bei erneutem Empfang als Konflikt zurückgewiesen. Das Fehlen einer früheren Messung in einem späteren Export löst keine Löschung aus.

[Gesundheitsmetriken](https://help.healthyapps.dev/en/health-auto-export/export-format/health-metrics/) · [Workout-Formate](https://help.healthyapps.dev/en/health-auto-export/export-format/workouts/)

## Datenbank, Sicherheit und Größe

Die fünf lokalen Vorwärtsmigrationen vom 10. Dezember 2026 richten das private Schema, explizite Funktionsrechte, Quellenbindung, Korrekturschutz, Gruppierung und Fehlerstatus ein. RLS gilt auch für Tokens und Metadaten. Konten erhalten nur die eigenen Statusdaten sowie Funktionen zur Erstellung und Sperrung von Zugängen. Der Server erhält den Besitzer aus der Tokenprüfung. SHA-256-Digests schützen die zufälligen 256-Bit-Tokens. Derselbe Datenbankcommit umfasst Messungen, Körperrevisionen und Erfolgszähler. Kontobezogene Sperren serialisieren Parallelimporte. Die letzte klassifizierte Ablehnung je Token und die letzten 100 erfolgreichen Batches je Konto bleiben sichtbar. Die Datenbank speichert keine vollständigen Anfragekörper.

### Speicherplanung am 12.12.2026

Lesende Momentaufnahme im V2-Testprojekt: 14.694.067 Byte Datenbank, davon 253.952 Byte private HAE-Tabellen einschließlich Indizes. [Supabase Free](https://supabase.com/docs/guides/platform/billing-on-supabase) nennt 500 MB pro Projekt. Das interne Planungsbudget von 250 MB für Importe ist keine technische Sperre.

Die erneute lokale [Messung](v2-app/supabase/tests/hae-storage.sql) einschließlich aktuellem Kalenderindex ergab 30.572.544 Byte für 100.000 synthetische Schrittwerte, rund 306 Byte je Zeile. Die temporäre Tabelle wurde zurückgerollt. Hochrechnung mit 365 Tagen pro Jahr und dezimalen MB:

| Normalisierte Zeilen pro Tag | Ein Jahr | Fünf Jahre |
| ---: | ---: | ---: |
| 50 | 5,6 MB | 27,9 MB |
| 100 | 11,2 MB | 55,8 MB |
| 300 | 33,5 MB | 167,4 MB |
| 1.440 | 160,7 MB | 803,4 MB |

Ein Minutenwert rund um die Uhr sprengt das Budget in ungefähr 19 Monaten, drei Herzfrequenzwerte je Minute in rund sechs Monaten. Zeilenlängen, Workout-IDs, Schlafsegmente, Revisionen, Körperprojektionen und sonstige Tabellen verändern den Verbrauch. Eine geringere Sendefrequenz reduziert dieselben Einzelmessungen nicht. Die Gruppierung entscheidet. Planungsziel zunächst höchstens 300 Zeilen täglich im Mittel. Die vorgeschlagenen drei Automationen ergeben nominell sieben Läufe pro Tag vor Batching und Aufteilung nach Quellen. Nach dem Pilot, nach 30 Tagen und danach monatlich Tabellen- und Projektgröße prüfen. Bei 200 MB Importanteil oder 400 MB Gesamtgröße vor weiteren historischen Importen neu planen. Keine automatische Löschung.

## Produktive Teilfreigabe

**13.12.2026 – kein Echtimport freigegeben.** Das bestehende V2-Projekt ist das einzige künftige Produktionsziel. [Umstellungsplan](CLOUD_DEPLOYMENT.md) und [Datenschutz](SECURITY_OPERATIONS.md) beachten.

### Persönliches Konto und Reihenfolge vor dem Pilot

1. Erst nach geprüfter Umstellung, Bereinigung und Sicherung des bestehenden Projekts beginnen. Keine synthetischen Konten umbenennen.
2. Im bestätigten Projekt unter Authentication → Users → Add user → Create new user die eigene E-Mail-Adresse und ein im Passwortmanager erzeugtes Passwort selbst eintragen. Öffentliche Registrierung geschlossen lassen. Kontoinhaber und E-Mail-Zustellung prüfen. Keine Passwörter oder Links an Codex senden. Passwortwiederherstellung über die App am leeren Konto testen. Der Passwortdialog erwartet einen Recovery-Link. Bei falscher Weiterleitung oder fehlender Zustellung stoppen.
3. In Health OS unter Einstellungen den zweiten Faktor einrichten, Schlüssel getrennt sichern, abmelden und erneut mit Code anmelden. Administrativen Notfallzugang unabhängig vorhalten. Zeitzone Europe/Berlin und Einheiten prüfen. Sicherstellen, dass keine Testmessungen sichtbar sind.
4. Eine geprüfte Sicherung und Wiederherstellung der Zielumgebung bestätigen. Danach gesonderte Freigabe für genau einen abgeschlossenen Tag, eine Quelle und ausschließlich Schritte einholen. Erst jetzt die Anleitung oben ab Abschnitt 1 ausführen. Für den Pilot nur Schritte lesen lassen. Bei fehlender Quelle oder abweichender Summierung stoppen. Nach der Wiederholung Token widerrufen, solange kein Folgebetrieb freigegeben ist.
5. Historie erst nach eigener Freigabe wie in Abschnitt 4 importieren. Automatik anschließend getrennt freigeben. Für Withings ausschließlich bereits in Apple Health verfügbare und eindeutig zugeordnete Daten nach Abschnitt 5 berücksichtigen. Keine direkte API-Verbindung.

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
