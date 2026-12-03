# Modul 1.3.2 – lokale Importgrundlage und manuelle Abnahme

Stand: 3. Dezember 2026. Nur `health-os-v2`, lokale synthetische Daten. Keine echte Withings-API, Registrierung, OAuth-Verbindung, Cloud-Konfiguration oder Bereitstellung. Das seit März 2026 bestehende Withings-Konto wurde nicht aufgerufen; dessen tatsächliche kostenfreie Berechtigung bleibt später zu bestätigen. Zentrale Entwicklungsregeln sind in [AGENTS.md](../../AGENTS.md) konsolidiert; Modulverträge und Anbieterrecherche bleiben in [WITHINGS_INTEGRATION.md](../../WITHINGS_INTEGRATION.md).

## Umsetzung und Dateien

- `src/features/imports/contracts.ts`: normalisierte Importseite, Werte, Prüfeinträge und schlanke Adapter-Schnittstelle. Providername/Store sind vom Ablauf getrennt; Withings ist der erste und derzeit einzige im Schema erlaubte Adapter.
- `withings.ts`: geprüfter Mapper aus unbekannten API-Antworten, Zuordnung und Einheitenvalidierung. Keine Netzwerkaufrufe und keine Kopie der Analyselogik.
- `engine.ts`: begrenzter Worker mit dauerhaftem Checkpoint, maximal drei Seiten je Standardlauf, optional höchstens zehn, Fortsetzung bei Zeitbudget von 45 Sekunden. Vor Ablauf einer 90-Sekunden-Lease abgeben. Netzwerkzugriffe haben zehn Sekunden Timeout. Kein langes Schlafen und keine Browser-Hintergrundabhängigkeit.
- `mockAdapter.ts`: ausschließlich `http://127.0.0.1:<Port>`, keine Umleitungen oder echten Anbieterziele. API-/HTTP-Fehler, Retry-After und Payloadgrenze. Noch kein echter Withings-Transport.
- `localStore.ts`: ausschließlich feste lokale Supabase-URL, keine frei konfigurierbare Cloud-Adresse. Serverseitiger Schlüssel nur im Arbeitsspeicher der lokalen Test-/Workerprozesse; nicht von React importiert.
- `synthetic.ts`, `imports.test.ts`, `supabase/tests/import-mock.mjs`, `import-service.mjs`, `import-browser.mjs`: rein synthetische Fixtures, lokaler HTTP-Anbieter sowie Unit-, tatsächliche API- und Browserprüfungen. Kein neuer UI-Text oder Integrationsdialog eingebaut.
- `supabase/tests/generate-types.mjs`: reproduzierbare lokale Typengenerierung; `.prettierignore` schützt temporäre Testmanifeste/Artefakte vor Formatierungsänderungen.

Neue private Strukturen liegen im **nicht exponierten Schema `imports_private`**. Bestehende Körpermesswerttabellen und ihre Analysen bleiben die einzige Messwertdatenbank.

| Tabelle         | Inhalt / Integrität                                                                                                                                                                                                                                                                      |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `connections`   | UUID-PK, Owner-FK zu Auth, Provider, ausschließlich Umgebung `mock`, eindeutige Provider-Nutzer-ID/Owner-Zuordnung, Aktivstatus/Generation, Cursor und letzter erfolgreicher Lauf, Zeitpunkte.                                                                                           |
| `credentials`   | 1:1-FK zur Verbindung; ausschließlich AEAD-Ciphertext-/Tag-Grundlage, 12-Byte-Nonce, Schlüsselversion, Token-Generation/Ablauf und Zeitpunkte. Unique Schlüsselversion/Nonce. **Leer und ungenutzt**; keine OAuth-/Kryptografie- oder Schlüsselverwaltung als fertig behauptet.          |
| `jobs`          | UUID-PK, Verbindungs-FK, Anfrage-ID, Verbindungsgeneration, stabiler Ausgangscursor, Offset und Seitenrevision, Wasserstand, Lease, Fehler-/Versuchszähler, Fälligkeit, importierte/geprüfte Zähler und Zeitpunkte. Höchstens ein aktiver Job je Verbindung; Wiederholungs-ID eindeutig. |
| `records`       | Zusammengesetzter PK Verbindung/externe Gruppe; Owner-FK konsistent mit Verbindung, stabile lokale Messungs-ID, Revision, Quell-Erstellungs-/Änderungszeit, Zuordnung/Geräte-ID, SHA-256-Inhaltshash und strukturierte Prüfcodes. Keine dauerhaften Rohpayloads.                         |
| `page_receipts` | FK zum Job plus Seitenrevision als PK, Hash der angenommenen Seite und Zeitstempel. Verhindert doppelten Commit bei verlorener Antwort und veränderte Wiederholungen.                                                                                                                    |

`created_at`/`updated_at` werden bei unterstützten Änderungen ausdrücklich in den RPCs gepflegt; Messungen bleiben unveränderliche Versionen. Die Token-Tabelle besitzt keinen Schreib-Endpunkt. Ein Provider-/Mappingwechsel benötigt später eine explizite Schema-/Vertragsänderung; kein generisches Plugin-Framework.

## Migrationen und Rechte

Lokal sind **32 Migrationen** angewendet. Keine bestehenden angewandten Migrationen verändert, kein Reset oder Backfill:

1. `20261203000000_local_import_foundation.sql`: fünf private Tabellen, Indizes/Constraints, RLS und sieben RPCs.
2. `20261203000001_import_hardening.sql`: tatsächliche Mindestprivilegien, Retry-Zähler, Quellwasserstand und inhaltsgleiche Aktualisierungen ohne zusätzliche Messwertrevision.
3. `20261203000002_import_review_status.sql`: offene Prüfeinträge bleiben auch nach späteren erfolgreichen Delta-Jobs sichtbar.
4. `20261203000003_import_cursor_clock.sql`: erlaubte Anbieter-Uhrabweichung darf den gespeicherten Cursor nicht über die aktuelle Datenbankzeit verschieben.

Die Korrekturen wurden nach Anwendung jeweils vorwärts ergänzt. Frühe lokale Syntax-/Ownershipfehler wurden vor erfolgreicher Migration korrigiert; fehlgeschlagene Läufe zählen nicht als bestanden. Keine Cloud-Migration; der frühere Cloud-Stand wurde nicht neu abgefragt.

Alle fünf privaten Tabellen haben RLS. PUBLIC, anon, authenticated und service_role erhalten **keine direkten Tabellen-/Spaltenrechte und keine Schema-USAGE**. Ein Service-Key kann daher nicht über normale Tabellen-Requests am Importweg vorbeischreiben. Die dedizierte Rolle `health_os_import_rpc` hat kein LOGIN, INHERIT, BYPASSRLS, Tabellenbesitz oder dauerhaftes CREATE-Recht. Keine Mitgliedschaft der API-Rollen. Ihre RLS-Policies erlauben private Metadatenoperationen ausschließlich dieser serverseitigen Rolle; Body-Policies begrenzen sie auf Withings-Versionsköpfe und zugehörige Werte. Kein Body-UPDATE/DELETE und kein Zugriff auf Ziel-/Größeneinstellungen. Unbenutzte private DELETE-/UPDATE-Rechte wurden entzogen; an Credentials nur DELETE und SELECT der Verbindungs-ID, nicht des Ciphertexts.

Alle RPCs sind kontrollierte DEFINER-Funktionen mit leerem `search_path` und expliziter ACL. INVOKER würde hier wieder direkte private Tabellen-/Versionsschreibrechte erfordern und die atomare Grenze öffnen.

| Funktion                           | Ausführbar für / Verhalten                                                                                                                                                                                                  |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `health_os_v2_import_connect_mock` | Nur service_role: vertrauenswürdige lokale Testanlage, Provider/Umgebung fest `withings`/`mock`. Kein Nutzer-OAuth und keine normale Benutzeraktion.                                                                        |
| `health_os_v2_import_start`        | Nur service_role: idempotente Anfrage, aktive Jobs zusammenfassen, Cursor mit fünf Minuten Überlappung einfrieren.                                                                                                          |
| `health_os_v2_import_claim`        | Nur service_role: Verbindungs-/Generationsprüfung und exklusive, zeitlich begrenzte Lease.                                                                                                                                  |
| `health_os_v2_import_page`         | Nur service_role: atomare normalisierte Importseite einschließlich Versionen/Werten, Metadaten, Receipt und Checkpoint; finale Seite bestätigt erst den Verbindungscursor.                                                  |
| `health_os_v2_import_retry`        | Nur service_role: aktuelle Lease prüfen; exponentiell verzögerte Wiederholung, höchstens fünf Fehler pro Job, ungültige Daten permanent fehlgeschlagen; Budgetfortsetzung ohne Fehlerzählung.                               |
| `health_os_v2_import_disconnect`   | Nur service_role: Verbindung sperren, Generation erhöhen, laufende Jobs stoppen und Credentials entfernen; historische Messungen bleiben erhalten. Nur lokaler Mock-Lifecycle, kein Anbieterwiderruf.                       |
| `health_os_v2_import_status`       | Nur authenticated: eigene UID über bestehenden Identitätswrapper; Status/Zähler/Zeitpunkte, keine Provider-ID, Token, Lease oder privaten Rohdaten. Offene Einträge ergeben `review`, nicht scheinbar vollständigen Erfolg. |

Die Worker-Autorisierung ist ausdrücklich serverseitig. Ein normaler Benutzer kann weder einen beliebigen Owner wählen noch Job- oder Provider-IDs als Berechtigung verwenden. Nutzertrennung wird auch über tatsächliche A-/B-/anonyme Benutzeranfragen und bestehende Body-RLS geprüft. Der lokale Worker besitzt einen privilegierten Ausführungskey; dieser ist eine erhebliche Vertrauensgrenze und gehört vor einem späteren Cloudbetrieb in die geplante geschützte Backendumgebung, niemals ins Frontend.

## Mapping und Konsistenz

| Typ | Persistenter Code / Einheit | Wertart                                        |
| --- | --------------------------- | ---------------------------------------------- |
| 1   | `weight`, kg                | gemessen                                       |
| 5   | `fat_free_mass`, kg         | geschätzt                                      |
| 6   | `body_fat_percent`, %       | geschätzt                                      |
| 8   | `fat_mass`, kg              | geschätzt                                      |
| 11  | `scale_heart_rate`, bpm     | gemessen, nur bestätigte Waagen-Modellherkunft |
| 76  | `muscle_mass`, kg           | geschätzt                                      |
| 77  | `water_mass`, kg            | geschätzt; niemals als Prozentwert speichern   |
| 88  | `bone_mass`, kg             | geschätzt                                      |

170/226 und unbekannte Typen werden nicht importiert; sie erzeugen einen Prüfcode. Gewicht und andere bekannte Werte derselben vollständigen Gruppe können als kenntlicher Teilimport bestehen. Ohne gültiges Gewicht, bei ungültigen Werten, fremder/mehrdeutiger Zuordnung oder Zielkategorie wird die Gruppe ohne Messwerte zurückgestellt. Es werden weder Gewicht noch andere Werte aus einer anderen Gruppe ergänzt. Kategorie 1 und eindeutige Gerätezuordnung 0/8 sind erforderlich. Keine automatische Übernahme von Anbieterzielen oder Körpergrößen.

`value × 10^unit` wird über exakte Integer-Zwischenschritte dekodiert. Mehr als vier relevante Nachkommastellen werden abgelehnt statt still gerundet. Wertebereiche, Pflichtgewicht, eindeutige Metriken und Wertarten werden zusätzlich im SQL geprüft. Größere IDs als Strings verlustfrei; bereits gerundete unsichere JavaScript-Zahlen werden abgelehnt. Ein künftiger echter HTTP-Adapter benötigt zusätzlich eine geprüfte verlustfreie JSON-ID-Verarbeitung, falls Withings große numerische int64-IDs liefert. Der aktuelle Mock liefert sie kontrolliert als Strings. `updatetime` darf auch eine geprüfte dezimale Timestamp-Zeichenfolge sein; fehlende Zeitzone wird nicht durch die Hostzeitzone ersetzt.

Externe Identität: `withings:<provider_user_id>:<grpid>`. Die RPC erzeugt die stabile lokale Messungs-ID selbst; Payloads wählen keinen lokalen Owner und keine vorhandene manuelle ID. Gleiche Quelle/Gruppe bleibt eine Messung mit Revisionen. Andere Quellen bleiben getrennt, auch bei gleichem Zeitpunkt/Wert. Reihenfolge der Werte wird normalisiert. Inhaltshash ohne importierten/Quell-Änderungszeitstempel verhindert Scheinrevisionen; Quell-Änderungszeit wird trotzdem als Versionsschutz weitergeführt. Gleiche Quellrevision mit anderem Inhalt wird kontrolliert als Konflikt abgewiesen. Bereits importierte, später ungültig/unklar gewordene Gruppen brechen die Seite zur Prüfung ab, statt still zu verschwinden.

Messzeit UTC, gespeicherte IANA-Zeitzone und serverseitig daraus berechneter lokaler Tag bleiben erhalten. `imported_at` ist der tatsächliche Eingang. Cursor und Offset sind nicht dasselbe: Offset gilt pro festem Lauf; der globale Cursor wird erst auf der letzten bestätigten Seite gesetzt und konservativ begrenzt. Ein Seitenfehler rollt auch vorherige neue Gruppen dieser Seite zurück. Bereits bestätigte frühere Seiten bleiben erhalten und werden beim Wiederanlauf nicht doppelt importiert. Leases sperren Parallelworker; abgelaufene/ersetzte Worker können nicht committen. Eine unklare Commit-Antwort wird nicht durch einen erfundenen neuen Checkpoint ersetzt.

## Tatsächlich ausgeführte Prüfungen

| Prüfung                        | Ergebnis                                                                                                                                                                                                                                                                                                                                                            |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Frontend-/Unit-Suite           | **145/145**, 22 Dateien; alle bisherigen 114 plus 31 Mapper-/Workerfälle. Simulierte Tests für Dekodierung, Wertebereiche, alle acht Typen, große IDs, unbekannte/fehlende Werte, Quellenzuordnung, Zeitzone, API-Status, Paging-Schleifen, externe URL-Sperre, Retry-After/Backoff und fehlgeschlagene Commits.                                                    |
| DB-/RLS-/ACL-Suite             | **221/221**, 13 Dateien; 43 neue pgTAP-Prüfungen. Effektive Tabellen-/Spalten-/Schema-/Funktionsrechte, RLS, A/B/anonym, Owner-FK, geschützte manuelle Quelle, Replay, Rollback/Checkpoint, Cursorabschluss/-Uhrabweichung und Credentials-Constraints.                                                                                                             |
| Tatsächlicher Import-Service   | Lokaler HTTP-Mock → Mapper → echte RPCs/Postgres → normaler Body-Service bestanden. Pagination und neuer Store nach Fortsetzung, parallele Starts/Leases, Quellenisolation, vollständiger Reimport, Korrekturen, Rollback, verlorene Commit-Antwort, Rate-Limit, abgelaufene Lease/Workerersatz und Disconnect. Keine Provider-/Cloud-Anfrage.                      |
| Bestehende API-Regressionen    | Routine-Paralleltests, Routine-Service, Auth-/API-, Body-Service und Analyse-Service erneut bestanden; weiterhin 540 paginiert geladene synthetische Messungen im bestehenden Analyse-Service-Test.                                                                                                                                                                 |
| Migrations-Replay              | Alle **32** Migrationen unter restriktiven Defaults geprüft, vollständig zurückgerollt. Zusätzliche PUBLIC-/geerbte-Rechte-Prüfungen bestanden. Kein Reset und keine bleibende Datenlöschung.                                                                                                                                                                       |
| Tatsächlicher Import-Browser   | Lokaler Mock-Import, Anmeldung über React, bestehende Körper-/Dashboardansichten und Zielberechnung, tatsächlich gezeichneter 7-Tage-Trend, importierte Historie ohne manuelle Änderungsaktionen. 390/768/1440 px, Light/Dark, Tastaturfokus, kein horizontaler Überlauf, keine Laufzeitfehler/Cloud-Anfragen. 12 neue Screenshots unter `qa-screenshots/imports/`. |
| Bestehende Browserregressionen | React/Mailpit-Passwortwiederherstellung, Routineoberfläche, Shell/Einstellungen, Körpererfassung und Körperanalysen erneut bestanden.                                                                                                                                                                                                                               |
| Datenbewahrung                 | Vorhandene Körper-/Ziel-/Einstellungs-/Routinendaten vor/nach Import-Service-Läufen über Fingerprint unverändert. Separate neue Testkonten; bestehende Demo-Passwörter und Messungen nicht geändert.                                                                                                                                                                |
| Qualität                       | Formatprüfung, Typecheck, Lint, Build und CSP bestanden; keine Abhängigkeiten installiert. JavaScript unverändert 824,64 kB, gzip 241,45 kB; bekannte Größenwarnung bleibt.                                                                                                                                                                                         |

Die erste neue pgTAP-Prüfung unter der Workerrolle konnte die pgTAP-Hilfsfunktion mangels Schema-Zugang nicht auflösen. Der Test schaltet nun nur innerhalb des getesteten, zurückrollenden Statements die Rolle um; keine Produktionsrechte für das Testframework ergänzt. Frühe Fehler und Formatwarnungen wurden behoben und nicht als erfolgreiche Läufe gezählt. Temporäre Manifeste werden jetzt ausdrücklich von Prettier ausgeschlossen.

Visuell gesichtet: befüllte Körperansicht 390 Light und Hauptdashboard 1440 Dark. Responsive Prüfungen sind Chrome-CSS-Breiten, keine physische iPhone-/iPad-Abnahme. Kein Withings-Demo-, OAuth-, Tokenrotations-, echter Geräte- oder Cloudtest. Keine tatsächlichen Zugangstokens erzeugt/gespeichert. Die neue Token-Tabelle ist nur eine geschützte strukturelle Grundlage.

## Befehle und manuelle Abnahme

In PowerShell im Ordner `v2-app`, Docker/lokaler Supabase-Stack muss laufen:

```powershell
npm.cmd run test:imports
npm.cmd run test:imports:browser
npm.cmd run db:test
node supabase/tests/replay-permissions.mjs
npm.cmd run db:types
npm.cmd test
npm.cmd run format:check
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run build
npm.cmd run test:hosting
```

Browserprüfungen nacheinander (Port 5173). Kein Reset erforderlich. Der neue Migrationsstand ist lokal bereits angewendet. Auf einer anderen bestätigten lokalen Instanz nur `npx.cmd --no-install supabase migration up --local --network-id health-os-v2-local`; keine Remote-Alternative.

**Ein separates Konto für deine Abnahme ist bereits vorbereitet.** Die Datei `.tmp/import-demo-cdda6c7c-3518-48dc-a558-1683dc073a6c.json` enthält nur die synthetische E-Mail, lokale URL, Benutzer-ID und Messanzahl, kein Passwort/Token. Sie ist ignoriert. Für ein weiteres Konto `npm.cmd run demo:imports`: erzeugt jedes Mal ein neues Konto samt eigenem Manifest, überschreibt kein bestehendes. Der HTTP-Mock wird nach dem Import beendet; die importierten Daten bleiben lokal verfügbar.

1. `npm.cmd run dev -- --host 127.0.0.1 --port 5173 --strictPort` starten. **Kein Cloud-Modus.** `http://127.0.0.1:5173/login` öffnen.
2. Synthetische E-Mail aus dem Manifest ablesen. „Passwort vergessen“ verwenden. Die Nachricht nur im lokalen **Mailpit `http://127.0.0.1:54324`** öffnen, Wiederherstellungslink folgen und selbst ein Testpasswort wählen. Keine echten E-Mails werden versendet; kein Passwort an Codex übermitteln oder in Dateien speichern. Das anfängliche Zufallspasswort wurde nicht aufbewahrt. Bestehende Demo-Konten nicht auswählen.
3. Anmelden und `/koerper` öffnen. Das vorbereitete Service-Demo enthält **90 importierte aktuelle Gewichtsmessungen**, **eine getrennte manuelle Vergleichsmessung**, eine Importkorrektur als zusätzliche Version, eine Datenlücke, zwei Messungen eines Tages und ein synthetisches aktives Ziel. Eine Gruppe ohne Gewicht bleibt zurückgestellt; der unbestätigte BMR wird nicht als Wert angezeigt.
4. Bei Standardfenster und 90 Tagen: Gewichtszunahme mit Schwankungen, 7-/30-Tage-Trend und Zielfortschritt prüfen. Quelle „Withings“ ist sichtbar. Wasser als kg und Fettanteil als % wählen; keine erfundenen Nullwerte. Erwartete Werte im Browser können mit fortschreitendem Kalenderdatum variieren; keine festen persönlichen Zielwerte daraus ableiten.
5. „Messwerthistorie“ und „Änderungshistorie und Körperkonfiguration“ öffnen: Quelle und Korrekturversionen erhalten. Importierte Messungen haben keine manuellen Korrigieren-/Löschen-Aktionen; die separate manuelle Vergleichsmessung schon. Diese nicht ändern, wenn das Abnahmekonto unverändert bleiben soll.
6. Hauptdashboard prüfen: letztes Gewicht und derselbe 7-Tage-Trend bei gleichem Standardfenster. Zwischen Light/Dark sowie schmalem/mittlerem/breitem Fenster wechseln; Info-Bereiche bleiben auf Abruf. Keine neue „Verbinden“- oder „Jetzt synchronisieren“-Schaltfläche erwarten: die Integrationsoberfläche ist noch nicht implementiert.
7. Mit einem anderen lokalen Konto anmelden: keine fremden Kurven/Importdaten. Automatische Sicherheits-/Rollback-/Wiederanlauffälle über die Befehle prüfen, nicht durch Eingriffe in vorhandene Demo-Daten. Testausgaben nennen keine Passwörter oder Serverkeys.
8. Ergebnis der manuellen Abnahme mitteilen. Danach Vite mit Strg+C stoppen. Modul 1.3.3 erst nach Freigabe.

## Bewusste Grenzen

- Nur Mock-Umgebung; kein echter API-Transport, OAuth, Callback, Webhook, Cron, öffentlich erreichbarer Dienst oder vollständige Token-/Schlüsselverwaltung. Kein falscher Eindruck eines bereits verknüpften Geräts.
- Kein automatisches Löschen/Umhängen aufgrund unbestätigter Providersemantik. Kein Apple-Health-Import oder quellenübergreifendes Zusammenführen. Unbekannte Typen/BMR/Viszeralfett bleiben ungeklärt.
- Aktuelle Zuordnungsversion entspricht diesem festen Mapper. Eine neue Mappingversion oder Wiederverarbeitung zurückgestellter Gruppen ist vor einer künftigen Erweiterung explizit zu planen, nicht still unter gleichem Quellzeitstempel zu überschreiben.
- Maximal 100 Gruppen pro Seite, strenge lokale Mock-Verträge, begrenzte Jobs; kein Last-/Langzeitnachweis für große echte Historien oder veränderliche Anbieter-Offsets. Normale API-Status-RPC verfügbar, aber noch keine Integrations-UI.
- Allgemeine produktive Sicherheit, vollständige Datenschutzlöschung, E-Mail-Zustellung, Backups/Wiederherstellung und bekannte lokale Docker-Netzwerkgrenze bleiben offen. Echte Gesundheitsdaten sind nicht freigegeben.
