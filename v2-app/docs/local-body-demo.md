# Lokales Demo-Konto für Modul 1.2

Stand: 3. Dezember 2026. Separates synthetisches Konto bereits angelegt. Ausschließlich lokale API `http://127.0.0.1:54321`, Zeitzone Europe/Berlin. Keine Cloud-Verbindung, keine Schema-/Funktionsänderung der App, keine Änderung bestehender Konten oder Daten. Der Bestandsvergleich vor/nach Anlage war identisch. Keine Migration, kein Reset, Commit, Push oder Deployment.

## Sichere Anmeldung

Im eigenen PowerShell-Terminal im Ordner `v2-app`:

```powershell
node supabase/tests/local-body-demo.mjs password
```

Das Hilfsprogramm zeigt die synthetische Konto-E-Mail und fragt zweimal **unsichtbar** nach deinem selbst gewählten Demo-Passwort. Mindestens 16 Zeichen, höchstens 72 UTF-8-Bytes; ein Passwortmanager kann ein zufälliges ASCII-Passwort erzeugen. Das Passwort wird weder als Argument noch in einer Datei, Umgebungsvariable oder Ausgabe gespeichert. Keine Zugangsdaten im Chat senden. Ctrl+C bricht ab.

Das Programm prüft zuerst die tatsächlich lokale CLI-Adresse, die genaue neue Benutzer-ID, E-Mail und den synthetischen Kontomarker. Ausschließlich die Passwortänderung dieses neuen lokalen Demo-Kontos nutzt lokale administrative Auth-Rechte im Arbeitsspeicher. Datenbefüllung und Lesetests verwenden normale Benutzersitzungen mit öffentlichem Client-Key und wirksamer RLS. Das Cloud-Passwortwerkzeug unter `hosting/` ist hierfür ausdrücklich nicht zu verwenden.

Nach Bestätigung wird die normale lokale Passwortanmeldung geprüft. Die eigene interaktive Passworteingabe steht noch aus; sie wurde nicht stellvertretend für den Nutzer ausgeführt. Die anfängliche Anmeldung mit einem zufälligen, nicht aufbewahrten Startpasswort wurde tatsächlich erfolgreich geprüft. Lokaler Admin-Zugriff und genaue Zielkonto-Zuordnung für die spätere Passwortwahl wurden außerdem lesend verifiziert.

Bei laufendem Docker/Supabase anschließend Vite starten:

```powershell
npm.cmd run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

`http://127.0.0.1:5173/koerper` öffnen und mit der vom Hilfsprogramm angezeigten synthetischen E-Mail und deinem eigenen Passwort anmelden. Kein `--mode cloud-test` verwenden. Bei Bedarf zuvor den bestehenden lokalen Stack starten: `npx.cmd --no-install supabase start --network-id health-os-v2-local`. Kein Datenbank-Reset nötig. Vite mit Strg+C stoppen.

## Datensatz und erwartete Ergebnisse

Der vorhandene Generator `syntheticHistory` wurde für 90 Tage wiederverwendet und ausschließlich für dieses Konto um stärkere tägliche Schwankungen und weitere erfundene Messwerte ergänzt. Keine Produktfunktion oder vorhandene Testfixture wurde dafür verändert. Alle Erfassungen sind als **SYNTHETISCHES DEMO** markiert, Quelle Manuell; keine Withings-Integration wird vorgetäuscht.

| Merkmal                        | Tatsächlich verifiziert                                                                                                                           |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Messzeitraum                   | 04.09.2026 bis 02.12.2026, genau 90 Kalendertage                                                                                                  |
| Messungen / Messtage           | 89 Messungen an 74 Tagen                                                                                                                          |
| Datenlücken                    | 16 Tage ohne Messung                                                                                                                              |
| Mehrfachmessungen              | 15 zusätzliche Messungen am Abend; Tagesauswahl bevorzugt die Morgenmessung                                                                       |
| Messwerttypen                  | Alle elf unterstützten Typen verfügbar, mit absichtlichen optionalen Lücken                                                                       |
| Wertarten                      | Gewicht und Waagen-Herzfrequenz als gemessen markiert; Körperzusammensetzung und Grundumsatz als geschätzt; sämtliche Zahlen vollständig erfunden |
| Körpergröße / Ziel             | Synthetische 180 cm, Ausgang 80 kg, aktives Ziel 88 kg bis 31.07.2027                                                                             |
| Letztes Gewicht                | 82,23 kg am 02.12.2026                                                                                                                            |
| 7-Tage-Trend, Stand 03.12.2026 | ca. 82,09 kg aus 6 Messtagen                                                                                                                      |
| 30-Tage-Trend, gleicher Stand  | ca. 81,86 kg aus 24 Messtagen                                                                                                                     |
| Zielfortschritt                | ca. 26,15 %, anhand des 7-Tage-Trends                                                                                                             |
| Beobachtete Rate               | ca. +0,17 kg/Woche bzw. +0,74 kg pro standardisiertem Monat                                                                                       |
| Bedingte Zielprognose          | ungefähr 03.08.2027, unter Fortsetzung der synthetischen Entwicklung; keine Zusage oder Empfehlung                                                |
| Zugriffsschutz / Bestand       | Anonyme Abfrage abgewiesen; bereits vorhandene Konten, Profile, Einstellungen, Routinen und Körperdaten beim Bestandsvergleich unverändert        |

Die Zahlen gelten für den Analyse-Endtag **03.12.2026** und ändern sich bei späterem Endtag, anderer Tagesauswahl oder eigenen Korrekturen. Der Datensatz endet bewusst gestern; es wurden keine zukünftigen Messungen angelegt. Ein heute fehlender Messwert wird nicht als 0 interpretiert.

Für exakt 89 Messungen / 74 Messtage in der Statistik den individuellen Bereich **04.09.–02.12.2026** wählen. Die voreingestellte 90-Tage-Ansicht am 03.12. beginnt bereits am 05.09. und enthält dafür den noch messungsfreien 03.12.; ihre Zähler unterscheiden sich deshalb korrekt. „Gesamter Zeitraum“ reicht bis zum jeweiligen heutigen Tag, nicht nur bis zur letzten Messung.

Das Ziel wurde heute regulär angelegt und nicht künstlich rückdatiert. Historische Filter vor dem Erfassungstag zeigen deshalb noch kein damals bekanntes Ziel. Im Diagramm kann der Zielpfad zunächst nur als einzelner bekannter Zielpunkt erscheinen. Die aktuelle Zielverfolgung und Prognose sind aktiv. Das ist die vorhandene Schutzregel gegen rückwirkend erfundene Ziele, keine fehlende Demo-Befüllung.

## Empfohlener Abnahmeablauf

1. Gewichtskarte, 7-Tage-Trend und Fortschritt mit obigen Werten vergleichen.
2. „Einzelmessungen“ zuschalten: zusätzliche Abendwerte müssen sichtbar sein, ohne Tagesmittel übermäßig zu gewichten.
3. 7-, 30-, 90-Tage- und eigene Zeiträume prüfen; Datenlücken dürfen keine Nullwerte erzeugen.
4. Körperfett, Muskelmasse, Wasser, Knochenmasse, Viszeralfettindex, Herzfrequenz, Grundumsatz und BMI auswählen. Einheiten und Schätzkennzeichnung prüfen; fehlende Werte bleiben Lücken.
5. Ziel/Rate/Prognose, Statistik/Monatsvergleich und Datenqualität aufklappen. Dezember ist unvollständig; dünn besetzte Vergleichsgrundlagen dürfen kein scheinbar präzises Monatsdelta erzwingen.
6. Optional eine synthetische Messung korrigieren/löschen oder ein Ziel ändern. Danach weichen die erwarteten Werte bewusst ab. Ausschließlich dieses neue Demo-Konto verwenden, keine bestehenden Testkonten überschreiben.
7. Mit einem anderen Konto vergleichen und anschließend abmelden. Auf allen Geräten weiterhin ausschließlich synthetische Daten verwenden; es wurde keine LAN-Freigabe eingerichtet.

## Lokale Metadaten und Wiederholung

Die neue Konto-ID, E-Mail, Datenzahlen und Prüfergebnisse stehen in der ignorierten Datei `v2-app/.tmp/local-body-demo.json`. **Keine Passwörter, Admin-Keys, Sitzungs- oder Zugriffstokens.** Die Datei bleibt bei einem normalen `npm ci` erhalten und wird nicht versioniert. Angaben erneut anzeigen:

```powershell
node supabase/tests/local-body-demo.mjs info
```

Das Anlegen über `create` verweigert einen erneuten Lauf, sobald das Manifest vorhanden ist; kein stilles Überschreiben und keine Rücksetzung existierender Daten. Bei einem lokalen Datenbank-Reset verschwindet auch das Demo-Konto; das Manifest allein stellt keine Daten wieder her. Ein neues Demo nach Reset benötigt eine gesonderte bewusste Einrichtung. Das Passwortwerkzeug bricht ab, wenn das zugehörige Konto nicht mehr exakt vorhanden ist.

Tatsächlich ausgeführt: Befüllung über lokale Benutzer-RPCs, vollständiges Nachladen und Auswertung aller Typen, Mindestbasis beider Trends, Ziel/Prognose, echte Startpasswort-Anmeldung, anonymer Negativtest und Bestandsvergleich. Eigene TTY-Passworteingabe ist ein verbleibender manueller Schritt. Dies ist keine Freigabe echter Gesundheitsdaten und kein Beginn von Modul 1.3.
