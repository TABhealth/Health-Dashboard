# Körpermaße und Fortschrittsfotos lokal abnehmen

**Cloud-Test vom 5. Dezember 2026:** Nach vollständiger lokaler Nutzerabnahme mit Commit `7a41ea7` auf https://health-os-v2.vercel.app veröffentlicht. Echte Cloud-API-/React-/Storage-Prüfung mit zwei neuen synthetischen Konten bestanden, einschließlich Nutzertrennung, atomarer Speicherung, privater Fotos und Dateilöschung. Eigene neue Testkonten und Daten danach entfernt, bestehende Konten erhalten. Details und weiterhin offene Produktivfreigabe: [Cloud-Bericht](../../CLOUD_TEST_DEPLOYMENT.md).

Im Körpermodul stehen Gewicht und Analyse, Körpermaße und Fortschrittsfotos über drei Ansichten zur Verfügung. Die Migration `20261205000001_body_tape_and_photos.sql` wurde lokal vorwärts angewendet. Die Datenbanktypen stammen aus dem lokalen Schema.

Körpermaße werden in Zentimetern mit bis zu einer Nachkommastelle gespeichert. Brust, Taille, Bauch, Hüfte und Schulterumfang sind einzelne Messpunkte. Oberarme, Unterarme, Oberschenkel und Waden sind jeweils nach links und rechts getrennt. Eigene Messpunkte erhalten stabile IDs und können umbenannt werden. Der älteste angezeigte Messwert eines Messpunkts ist der Ausgangswert. Die Liste zeigt Messdatum und bearbeitete Werte. Bei einer gleichzeitigen Korrektur schützt die Revision vor dem Überschreiben des neueren Stands.

Die Monatsroutine wird einmal pro Konto angelegt. Tag 1 bis 28 ist im Körpermodul auswählbar. Danach lässt sich die Routine in der Routine Engine verwalten. Eine Messung wird bewusst separat erfasst. Eine gespeicherte Messung hakt den Routineeintrag nicht automatisch ab.

Fotos belegen pro Monat je einen Platz für vorne, seitlich und hinten. Der Browser kodiert die Bildpixel neu als JPEG. Originaldatei, Originalname und EXIF bleiben auf dem Gerät. Die App begrenzt das gespeicherte Bild auf höchstens 1600 Pixel an der langen Seite und 300.000 Bytes. Bei komplexen Bildern sinkt nötigenfalls die Auflösung weiter. Die Dekodierung von HEIC hängt vom Gerät ab. JPEG oder PNG sind die Ausweichformate.

Der private Bucket `body-progress-photos` verwendet ausschließlich Pfade nach Eigentümer, Monat und Perspektive. Das Bild ist der einzige persistente Datensatz. Upload und Entfernen benötigen keinen getrennten Metadaten-Schreibvorgang. Der Browser lädt über die authentifizierte Storage-API und zeigt das Bild als kurzlebige Blob-URL an. Ein belegter Platz muss vor einem neuen Upload ausdrücklich gelöscht werden. Die App löscht die aktive Datei über die Storage-API. Backup-Aufbewahrung und Konto-Komplettlöschung sind getrennte Nachweise für den späteren Produktivbetrieb.

## Gemeinsame manuelle Abnahme

Am 5. Dezember 2026 hat der Nutzer die gemeinsame Abnahme des Körpermoduls mit **8/8 bestandenen Prüfungen** bestätigt. Dies ist eine manuelle Abnahme, kein zusätzlicher automatisierter Testlauf.

Anschließende gezielte UI-Korrekturen: Umfangsmessungen sind chronologisch durch Linien verbunden, auch bei messfreien Tagen. Die Messpunkte bleiben sichtbar. Mausbewegung, Klick oder Tastaturauswahl zeigt Datum und Umfang in cm; Verlassen des Diagramms mit der Maus beziehungsweise Antippen außerhalb schließt die Anzeige. Der Fotovergleich ordnet den älteren Monat links und den neueren rechts an, jeweils mit passender Monatsbeschriftung, unabhängig von der Auswahlreihenfolge.

Gezielte Nachprüfung dieser Korrekturen: acht React-Tests in `BodyChart.test.tsx` und `PhotosSection.test.tsx` bestanden. Im echten lokalen Chromium wurden eine tatsächlich gezeichnete Verbindungslinie, Hover und Ausblenden bei Mausverlassen (1440 px) sowie Auswahl und Schließen durch Antippen außerhalb (390 px, Touch-Emulation) geprüft. Formatprüfung der betroffenen Dateien, gezieltes Linting, Typecheck und Build bestanden; die bekannte Bundle-Größenwarnung bleibt bestehen. Keine neue vollständige Regression oder Screenshot-Serie; die unten aufgeführten umfassenden Ergebnisse stammen vom vorherigen Modulabschluss. Physische Geräte wurden dabei nicht erneut geprüft.

1. Lokal mit einem synthetischen Testkonto anmelden und **Körperentwicklung** öffnen. Prüfen, ob Gewicht und Analyse weiterhin erreichbar sind.
2. Unter **Körpermaße** beispielsweise am linken Oberarm zwei Werte an unterschiedlichen Tagen erfassen und den neueren Wert bearbeiten. Verlauf und Änderung zum älteren Wert prüfen. Auf **Oberarm rechts** wechseln. Dort erscheint eine separate Historie. Einen eigenen Messpunkt anlegen und umbenennen.
3. **Monatliche Messroutine anlegen** wählen, einen Tag von 1 bis 28 speichern und über **Messroutine verwalten** die monatliche Wiederholung prüfen.
4. Unter **Fortschrittsfotos** drei synthetische JPEG- oder PNG-Dateien für einen Monat hochladen. Für einen zweiten Monat dieselbe Perspektive ergänzen. Unter **Monate vergleichen** prüfen, dass dieselbe Perspektive nebeneinander erscheint und fehlende Bilder sichtbar gekennzeichnet sind.
5. Vergleich schließen, ein Foto löschen, die Seite neu laden und prüfen, dass der Platz leer ist. Mit einem zweiten synthetischen Konto anmelden. Dieses Konto darf keine Fotos, eigenen Messpunkte oder Maße des ersten Kontos sehen.
6. Tastaturbedienung und Bildauswahl in hell und dunkel prüfen. Für die lokale Abnahme auf dem PC die Smartphone- und Tablet-Ansicht im Browser simulieren. Physische Geräte benötigen eine separat freigegebene, von dort erreichbare Testumgebung. Für den späteren iPhone-Test ein synthetisches Bild aus „Dateien“ oder der Fotomediathek verwenden.

Der reproduzierbare lokale Browser- und Storage-Test startet über `npm.cmd run test:body:tape-photos` in `v2-app`, während Supabase und Vite auf den lokalen Standardports laufen. Screenshots mit geometrischen Testbildern liegen ignoriert unter `qa-screenshots/body-tape-photos/`.

## Prüfergebnis

- 184 Frontend- und Unit-Tests, 285 Datenbanktests und der zurückgerollte Neuaufbau aller 36 Migrationen unter restriktiven Standardrechten bestanden. Der Neuaufbau verwendet einen temporären Prüfbucket innerhalb der Transaktion.
- Im echten lokalen Chromium-Browser wurden Körpermaße, Bearbeitung, Diagramm, Routine, Monatsvergleich und Entfernung der gespeicherten Fotodatei geprüft. Synthetische JPEGs mit EXIF-Prüfkennung bestätigten die Komprimierung und das Entfernen der Kennung. Mit anonymem und fremdem Konto wurden Lesen, Schreiben und Löschen über die echte Storage-API abgewiesen. Die Datei blieb für den Eigentümer bis zum bestätigten Löschen lesbar.
- Beide neuen Ansichten wurden bei 390, 768 und 1440 CSS-Pixeln in hell und dunkel geprüft. Der Test erzeugte zwölf lokale Screenshots. Geräteprüfungen auf echtem Smartphone oder Tablet stehen noch aus.
- Die bestehenden Browserprüfungen für Körper, Analysen, Importe, Passwort-Recovery, Routinen, App Shell und Mock-OAuth sowie die entsprechenden lokalen API-, Service- und Paralleltests bestanden. Für die bestehenden Browserprüfungen konnte ein laufender Vite-Server über `--reuse-local-vite` gemeinsam verwendet werden.
- Formatprüfung, Typecheck, Lint, Build und statische CSP-Prüfung bestanden. Die bekannte Vite-Warnung zur Bundle-Größe bleibt sichtbar.
