# Health OS – Sicherheit und Wiederanlauf

Stand 12.12.2026. Lokal und im V2-Cloud-Testprojekt mit synthetischen Konten geprüft. Kein echter Gerätebetrieb. Diese Anleitung ergänzt [Health Auto Export](HEALTH_AUTO_EXPORT.md) und [Datenbank](DATABASE.md).

## Cloud-Abnahme und Notfallzugang

Im V2-Testprojekt wurden vor der Migration 51 Migrationen, zwei Bestandskonten, keine privaten Dateien und keine offenen Alttokens festgestellt. Beide neuen Migrationen angewendet, 26 zusätzliche restriktive Richtlinien nachgewiesen. Die Hosted-Auth-Konfiguration erlaubte TOTP bereits. Eine Änderung weiterer Auth-Einstellungen war nicht erforderlich. Der Import prüft seinen eigenen Bearer-Zugang statt eines Supabase-Benutzer-JWT.

**Verlust des zweiten Faktors.** Ein synthetisches Konto konnte nach der Passwortanmeldung weder Profildaten lesen noch Importzugänge anlegen oder den bestätigten Faktor selbst entfernen. Mit TOTP gelang der Zugriff. Nach globaler Abmeldung, administrativer Entfernung genau dieses Faktors und neuer Anmeldung gelang der Zugriff wieder. Keine Umgehung per Passwort-Reset. Dies ist ein administrativer Notfallweg, kein automatisches Wiederherstellungsverfahren.

1. Vertrauenswürdige Identitätsprüfung außerhalb des verlorenen Geräts durchführen und bei möglicher Kompromittierung den Zugang sichern. Unabhängigen Supabase-Administratorzugang mit eigener MFA und Wiederherstellungscodes vorhalten.
2. Projektkennung und Benutzer-ID zweimal prüfen, alle Sitzungen widerrufen und Restlaufzeit ausgestellter JWTs abwarten. Bei Verdacht auch Passwort und Importzugänge wechseln. Im Test wurde die technische Wiederanmeldung geprüft, nicht das vollständige Ablaufen aller JWTs.
3. Im bestätigten Projekt unter Authentication → Users den richtigen Benutzer öffnen. Nur den verlorenen Faktor entfernen. Falls die Oberfläche diese Aktion nicht anbietet, die im Test verwendete Admin-Methode `auth.admin.mfa.deleteFactor({userId,id})` in einem geschützten Serverprozess verwenden. Keine direkten SQL-Änderungen.
4. Unverzüglich neu anmelden, TOTP erneut einrichten, erneut abmelden und den zweiten Faktor prüfen. Zwischen Entfernung und erneuter Einrichtung gilt nur Passwortschutz. Bei fehlendem Administratorzugang stoppen.

**Cloud-Testprotokolle.** Bei der synthetischen Probe in den zugänglichen Acht-Minuten-Fenstern 24 Function-Edge-, 3 Runtime-, 128 Gateway-, 49 PostgreSQL-, 18 PostgREST-, 46 Auth- und 18 Storage-Einträge geprüft. Keine Treffer für die geprüften Testmarkierungen, Importgeheimnisse, Anmeldungstokens, TOTP-Einrichtungsschlüssel oder das Testpasswort. Die Einträge können sich überschneiden. Weder ein vollständiger Nachweis für interne Anbieterprotokolle noch eine Garantie für künftige Fehlerpfade.

## Anmeldung und Import

1. Mit einem separaten synthetischen Konto lokal anmelden. Unter Einstellungen den zweiten Faktor einrichten. QR-Code in einer vertrauenswürdigen Authenticator-App scannen. Den alternativ angezeigten Einrichtungsschlüssel nur separat in einem geschützten Passwortmanager sichern. Niemals teilen. Aktuellen sechsstelligen Code bestätigen.
2. Abmelden und erneut anmelden. Falscher Code darf keinen Zugriff geben. Richtiger Code öffnet Health OS. Nach Neuladen Einstellungen kontrollieren. Entfernen erst in einer bestätigten Sitzung. Für das produktive Konto Faktor beibehalten.
3. Bestehende Konten behalten bis zur Einrichtung Passwortzugriff. Erst nach Bestätigung erzwingen Datenbank und Storage die zweite Stufe (AAL2). Die zusätzliche Prüfung ersetzt keine Eigentümerprüfung. Alte Sitzungen haben keinen neuen Zugriff auf geschützte Tabellen. Schon heruntergeladene Daten, Offline-Entwürfe oder bestehende signierte Links werden dadurch nicht zurückgerufen. Verlorenes Gerät, Widerruf bestehender Sitzungen, abgebrochene Einrichtung und Support-Wiederherstellung vor dem Echtbetrieb separat proben. Keine selbstgebauten Ersatzcodes. [Supabase MFA](https://supabase.com/docs/guides/auth/auth-mfa)
4. Importzugänge sind separate Schreibberechtigungen. Ein Gerät muss keinen wechselnden MFA-Code senden. Einmalanzeige, Hash in der Datenbank, Ablauf nach 90 Tagen, Hinweis im geöffneten Status ab zehn Tagen Restlaufzeit. Gruppen und Quelle so eng wie möglich wählen. Der Austausch sperrt den Vorgänger und erstellt genau einen Nachfolger atomar. Bei Fehlermeldung Status neu laden. Keine automatische Übernahme von Alttokens.
5. Je Nutzer maximal 20 aktive Zugänge und 40 Ausgaben pro Stunde. Festes Minutenfenster für 60 Prüfungen je Konto, auch bei mehreren Tokens. Separates gemeinsames Fenster für 120 unbekannte syntaktisch gültige Zugänge. Persistente Zähler ohne IP, pro Konto nur eine Zeile, nach Kontolöschung entfernt. Ungültige Formate scheitern zum Teil vor der Datenbank. Das Limit schützt weder vor Netzüberlastung noch vor dem Verbrauch von Gateway-Aufrufen. Ein Angreifer mit gültigem Token kann die Quote aufbrauchen und Werte innerhalb der Gruppe verfälschen. Bei Verdacht widerrufen und Historie überprüfen. Keine Freigabe weiterer Daten bei 403.

## Sicherungen unter Windows

PowerShell im Ordner `v2-app`, mit dem normalen Windows-Konto und laufendem Docker Desktop. Keine Administratorrechte für den Auftrag einrichten. Der lokale Schlüssel ist auf diesem PC bereits initialisiert. `init local` nur bei einer **neuen** Erstinstallation ohne Sicherungen verwenden. Bei Verlust zuerst den Schlüssel wiederherstellen.

```powershell
node server/security-backup.mjs create local
node server/security-backup.mjs retention local
node server/security-backup.mjs key-test local
```

Die Ausgabe nennt den UTC-Ordner. In den nächsten Befehlen den tatsächlich ausgegebenen Namen einsetzen. Beispiel der geprüften Kopie auf dem Entwicklungs-PC

```powershell
node server/security-backup.mjs verify local 2026-12-12T09-07-12.821Z
node server/security-backup.mjs drill local 2026-12-12T09-07-12.821Z
```

- Ablage unter `%LOCALAPPDATA%\HealthOS\Backup\local`. Windows-DPAPI bindet den Hauptschlüssel an das Benutzerprofil. Pro Sicherung zufälliger neuer Datenschlüssel, AES-256-GCM mit frischen Nonces für Datenbank und jede Datei. Verschlüsseltes Manifest mit Schlüssel, Rollenliste, Objektinventar und SHA-256. Zeit, Anzahl und ungefähre Größen bleiben am Dateisystem sichtbar. PC, Auslagerungsdatei und Docker-Datenträger mit Laufwerksverschlüsselung und Bildschirmsperre schützen. DPAPI schützt nicht vor Schadsoftware im angemeldeten Konto.
- Vollständiger logischer Export der Health-OS-Schemata public, auth, storage, imports_private, hae_private und supabase_migrations. Zusätzlich alle Dateien nicht öffentlicher Buckets. Kein Klartextarchiv auf der Windows-Platte. Größenprüfung, Inventar vor und nach Kopie, authentisierte Rückleseprüfung vor Umbenennen. Bei Fehler bleibt ggf. ein verschlüsselter .partial-Ordner. Nicht als Sicherung verwenden. Während des Laufs keine Fotoänderungen, Migrationen oder administrativen Eingriffe. Datenbank und Objektspeicher haben keinen gemeinsamen atomaren Snapshot.
- Die Probe verwendet das lokal vorhandene Datenbankabbild mit Netzwerkmodus none, frischem PostgreSQL, temporärem Arbeitsspeicher und gesperrten Anmelderollen. Import in einer Transaktion. Inventar, RLS, anonymer Profilzugriff und alle wiederhergestellten Dateihashes werden geprüft. Der Prüfcontainer wird anschließend beendet. Kein Zurückschreiben ins Quellprojekt. Pro Dump oder Einzeldatei aktuell maximal 768 MiB Prozesspuffer. Genug RAM für mehrere Kopien vorhalten. Bei Zeit- oder Speicherüberschreitung gilt der Lauf als fehlgeschlagen.
- Keine Kopie von Plattformdiensten, Rollenpasswörtern, externen Schlüsseln, SMTP, Dashboard-Einstellungen oder verwalteten Systemdatenbanken. Separat Konfigurationsstand, Migrationsstand und erforderliche Schlüssel geschützt hinterlegen. Für einen echten Wiederanlauf isoliertes neues Projekt vorbereiten, Rollen und Berechtigungen abgleichen, Auth und App-Daten kontrolliert migrieren, Dateien über Storage mit korrekten Besitzern einspielen. Niemals blind ein Archiv über ein verwaltetes Projekt schreiben. Alte Sitzungen und Tokens vor Öffnung sperren, MFA-Geheimnisse berücksichtigen, gelöschte Datensätze nicht wieder freigeben. Login, Recovery, Fotoabruf, Kontentrennung und Import erneut prüfen. Erst dann Umschaltung freigeben.

### Zeitplan und Offline-Kopie

1. Nach eigener Entscheidung in der Windows-Aufgabenplanung täglich z. B. 20 Uhr im selben Benutzerprofil starten. Programm ist der absolute Pfad aus `(Get-Command node.exe).Source`, Argumente `server/security-backup.mjs create local`, Startordner der absolute Ordner v2-app. Nach verpasstem Start nachholen. Keine parallelen Instanzen, keine Zugangsdaten in Argumenten. Aufgabenverlauf und frischen Ordner täglich prüfen, nur Exitcode 0 zählt. Es wurde keine Windows-Aufgabe aktiviert.
2. Vorschlag für die Aufbewahrung gemäß `retention` sind ein Stand je Tag unter 14 Tagen, je Siebentagesfenster bis 56 Tage und je Monat bis 366 Tage. Nur Vorschläge, keine automatische Löschung. Erst nach erfolgreicher Verifikation der jüngeren Kopien und nach Freigabe aussortieren. Löschfristen auch auf Offline-Kopien anwenden.
3. Wöchentlich geprüften kompletten Zeitordner auf abwechselnde verschlüsselte USB-Datenträger kopieren, nach Kopie alle Dateien über SHA-256 vergleichen, sicher auswerfen, getrennt und offline lagern. Kein Cloud-Sync. Bei täglichem Erfolg bis zu 24 Stunden Datenverlust, bei PC-Verlust mit Wochenkopie bis zu sieben Tage. Vor Änderungen zusätzlich sichern.
4. Schlüssel auf **separatem** sicheren Datenträger sichern. Im Beispiel ist E das geprüfte Wechsellaufwerk. Die Abfrage liest verdeckt ein langes zufälliges separates Passwort, mindestens 20 Zeichen. Das Passwort unabhängig vom Datenträger verwahren. Vorhandene Dateien werden nicht überschrieben.

```powershell
node server/security-backup.mjs export local E:\HealthOS-local.key
node server/security-backup.mjs check-key local E:\HealthOS-local.key
```

5. Vierteljährlich und nach Schlüsseländerungen mit separatem Windows-Profil testen. Dort ohne init zuerst `node server/security-backup.mjs recover local E:\HealthOS-local.key` ausführen. Zeitordner in die dortige Ablage kopieren. Verifizieren und drill starten. Dafür die gleiche passende Datenbankversion lokal vorhalten. Rücksicherungszeit dokumentieren. Ohne Schlüssel und Passwort ist keine Wiederherstellung garantiert.

### Supabase Free und Pro

Der eigene Export braucht keinen kostenpflichtigen Backup-Dienst. [Supabase-Backups](https://supabase.com/docs/guides/platform/backups) enthalten keine Storage-Dateien. Pro bietet sieben Tage täglicher Datenbanksicherungen. Free erfordert eigenständige regelmäßige Exporte. Übertragungsvolumen vorab prüfen. Keine automatische kostenpflichtige Erweiterung.

### Geprüfte Cloud-Sicherung und Windows-Aufgabenplanung

Die Sicherung des V2-Testprojekts liegt separat in `%LOCALAPPDATA%\HealthOS\Backup\v2`. Der Modus `create-cli` prüft die Projektbindung, verwendet die bestehende CLI-Anmeldung für kurzlebige Datenbankzugangsdaten und verbindet sich über den Frankfurter Session-Pooler mit fest geprüfter Supabase-CA und verify-full. Der direkte Datenbankzugang war nicht erreichbar. Docker muss laufen, der lokale Datenbankcontainer liefert die passende PostgreSQL-Version. Für private Dateien wird ausschließlich im Sicherungsprozess der privilegierte Storage-Zugang des V2-Projekts verwendet. Keine Kennwörter in der Aufgabe. Abgelaufene Anmeldung, geändertes CLI-Ausgabeformat, abgeschaltete Legacy-Schlüssel oder Zertifikatswechsel erfordern erneute Prüfung. Keine Ausweichverbindung ohne TLS. Das Verhalten wurde im vorhandenen Projekt geprüft, nicht zusätzlich in einem separaten Pro-Tarif.

1. In PowerShell im Ordner v2-app `node server/windows-backup.mjs` ohne Argumente starten. Das gibt die genauen Pfade aus, ohne eine Sicherung oder Registrierung auszulösen.
2. Windows-Aufgabenplanung → Aufgabe erstellen → Health OS V2 Backup. Nur im angemeldeten Benutzerprofil ausführen, keine erhöhten Rechte. Täglich um 20 Uhr, verpassten Start nachholen, keine parallele Instanz. Docker Desktop muss laufen.
3. Aktion „Programm starten“. Die drei ausgegebenen Werte für Programm, Argumente und Startordner übernehmen. Der Parameter `--run` startet die V2-Sicherung. Keine Änderung der Windows-Skriptrichtlinie erforderlich.
4. Manuell starten, Ergebnis 0 und neuen vollständigen Ordner prüfen. `node server/security-backup.mjs retention v2` prüft alle abgeschlossenen Stände. Mit `node server/security-backup.mjs drill v2 ZEITORDNER` die isolierte Wiederherstellung testen. Bei Fehler keine alten Kopien entfernen.
5. Die Offline-Schritte oben mit `v2` statt `local` und eigenem Dateinamen HealthOS-v2.key durchführen. Das v2-Schlüsselpaar ist unabhängig vom lokalen Testschlüssel. Keine Offline-Kopie oder Aufgabe automatisch aktiviert.

Vor den Migrationen bestand die isolierte Probe mit zwei Konten ohne Dateien. Ein zweiter Stand mit den zwei zusätzlichen synthetischen Konten und einer privaten JPEG-Datei wurde einschließlich der Datei und ihrer Prüfsumme wiederhergestellt. Der fremde Benutzer konnte sie nicht lesen. Diese Testkopie enthält bewusst synthetische Testkonten. Für den Wiederanlauf den bereinigten Stand verwenden. Die Reparatur einer laufenden verwalteten Supabase-Instanz, ein zweiter physischer PC und eine echte Offline-Kopie sind nicht Bestandteil dieser Probe.

## Datenschutz und Freigabe

- Zuletzt bestätigte V2-Datenbankregion Frankfurt. Private Dateien und Auth-Daten im Supabase-Projekt. Tatsächliche Standorte von Dateireplikaten, Backups, Supportzugriffen und Subprozessoren vor produktiver Nutzung bestätigen. [Edge Functions](https://supabase.com/docs/guides/functions/regional-invocation) laufen standardmäßig nahe dem Aufrufer. Frankfurt als Datenbankregion garantiert keine reine EU-Verarbeitung. Besonders bei Reisen und bei Anforderungen an EU-Bindung vor Versand klären.
- Vercel stellt das Frontend bereit, HAE sendet direkt an Supabase. Apple Health, Health Auto Export, Gerätesicherungen und optional die vorgelagerte Withings-App haben eigene Berechtigungen. Gerätezugriffe, iCloud, Supportdiagnosen, Zwischenablagen und Exporthistorie am Gerät prüfen. Minimale Leserechte. Keine Nutzdaten oder Header in Supportanfragen. Keine direkten Withings-Zugangsdaten.
- Projektadministratoren, privilegierte Schlüssel und autorisierte Anbieterzugriffe können weiter reichen als Nutzer-RLS. Admin-MFA, Zugriffsliste, Anbietervereinbarungen, administrative Wiederherstellung und Löschwege vor Freigabe prüfen. Keine Ende-zu-Ende-Verschlüsselung gegenüber dem Datenbankbetreiber.
- Frühere synthetische Cloud-Stichproben siehe HAE-Dokument. Neue Stichprobe oben. Sichtbare [Supabase-Logs](https://supabase.com/docs/guides/observability/logs) Free ein Tag, Pro sieben Tage, [Vercel-Laufzeitlogs](https://vercel.com/docs/logs/runtime) Hobby eine Stunde. Das sind keine Löschgarantien für alle internen Protokolle. IP, Zeit, Pfad, Dateinamen und Status können sichtbar bleiben. Vor Echtbetrieb erneut mit synthetischen Markern prüfen, einschließlich Datenbankfehlern, Storage und Auth. Keine Weitergabe von Rohlogs.
- Entscheidungen offen: getrennte Produktivumgebung, verbindliche MFA und Notfallzugang, zulässige Regionen, Aufbewahrung von Messungen, Revisionen, Importhistorien und Backups, sichere Löschung, akzeptierter Datenverlust, offline gelagerter Schlüssel, E-Mail-Wiederherstellung sowie Gerätepilot. Lokale Docker-Portfreigaben bleiben ungeklärt. Nur synthetische Daten.

## Lokaler Nachweis

Am 12.12.2026 wurden 529 synthetische Konten und fünf private Dateien aus dem Windows-Archiv im getrennten Container wiederhergestellt. Zusätzlich bestand die isolierte fachliche HAE-Probe mit Rollen- und Datenprüfung. DPAPI, transportabler Schlüssel mit scrypt und AES-GCM, Passwortablehnung, Manipulationsschutz und Aufbewahrungsvorschlag geprüft. Kein physischer Medienwechsel, keine vollständige Wiederinbetriebnahme eines gehosteten Supabase-Projekts.

345 Datenbanktests im vorhandenen Gesamtlauf einschließlich elf neuer Prüfungen, 137 Frontend-/Unit-Tests ohne die zurückgestellten Importsuiten, restriktiver Migrations-Replay, Auth/API, TOTP im Browser, Recovery, Routineparallelität, Fachservices und Browserregressionen bestanden. Lokales HTTPS und lokale Edge Function einschließlich 36 Modulansichten, Kontowechsel, Sperren, parallelem Tokenersatz, Gruppenprüfung und Tageskorrekturen bestanden. Format, Lint, Typprüfung, Build und Hosting-CSP bestanden. Keine neue direkte Anbieterprüfung. Keine QA-Screenshots.
