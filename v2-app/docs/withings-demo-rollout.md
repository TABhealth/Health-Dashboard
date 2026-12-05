# Offizielle Withings-Demo vorbereiten

## Entscheidung zur weiteren Entwicklung

Die offizielle Anbindung ist zurückgestellt. Für den kostenlosen Cloud-Test wurde kein verlässlich geschützter Callback nachgewiesen. Die [Supabase-Logfeldreferenz](https://supabase.com/docs/guides/observability/log-field-reference) führt im API-Gateway URL und Query auf. Vercel erfasst bei serverseitigen Aufrufen ebenfalls die Suchparameter in den [Runtime-Logs](https://vercel.com/docs/logs/runtime). Die Redaktion von Web-Analytics-Ereignissen und Filter für Log-Exporte greifen an anderen Stellen. Eine dokumentierte Einstellung zur Redaktion vor der Speicherung für den jeweiligen Callback wurde nicht gefunden. Diese Bewertung beruht auf den offiziellen Plattformangaben. Ein produktiver Callback oder ein autorisierter Test mit echten Codes wurde dafür nicht aufgerufen.

Die [Withings-Dokumentation](https://developer.withings.com/developer-guide/v3/integration-guide/public-health-data-api/get-access/oauth-authorization-url/) und das [offizielle OAuth-Beispiel](https://github.com/withings-sas/api-oauth2-python) bestätigen den Web-Demomodus, nennen aber keine unabhängig nachprüfbare Demo-ID. Die [API-Referenz](https://developer.withings.com/api-reference/) nennt für `getdemoaccess` ein Demo-Token-Paar ohne `userid` im Antwortschema. Eine ID aus einem beliebigen ersten Token-Austausch genügt nicht als unabhängige Bestätigung. Auch ein vom Anbieter unterstützter Callback ohne sensible URL-Parameter wurde nicht bestätigt.

Für eine Wiederaufnahme braucht es eine Bestätigung der Demo-ID beziehungsweise einen gleichwertigen eindeutigen Demo-Nachweis durch Withings und einen belegten Schutz der Callback-Parameter vor der Speicherung. Danach gilt die bestehende Reihenfolge für die gemeinsame V2-Bereitstellung. Der vorbereitete Stand und die registrierte Development-App bleiben verfügbar. Körpermaße und Fortschrittsfotos sind von der Withings-Freigabe unabhängig.

Der ausstehende Mock-OAuth-Test ist nachgeholt. `npm.cmd run test:oauth -- --reuse-local-servers` verwendet die bereits laufenden lokalen Vite- und Edge-Server. Er startet nur den synthetischen Testanbieter auf dem freien Port 54328 und schließt anschließend seine eigenen Testressourcen. Der Test bestand alle 16 Prüfgruppen einschließlich echtem Browserablauf, Kontotrennung, Tokenrotation und Trennung der Verbindung. Die direkten Formularprüfungen senden die Metadaten einer Navigation, da Node Fetch sonst den Modus `cors` setzt. Der echte Browserablauf bleibt separat im Test enthalten.

## Cloud-Prüfung vor der Bereitstellung

Das V2-Projekt `xdldkdhzybggvtvkvedt` wurde lesend geprüft. Die Cloud hat 25 Anwendungsmigrationen. Der Dry-Run plant genau die zehn erwarteten Migrationen bis `20261205000000_withings_demo.sql`, ohne Seeds oder Rollenimport. Cloud-Migration, Secrets, Deployment und Cron bleiben vorerst ausgesetzt.

Withings übergibt den OAuth-Code im Callback-Query. Supabase dokumentiert URL und Query als Felder der API-Gateway-Logs. Eine wirksame Redaktion am vorgesehenen Callback ist nicht nachgewiesen. Die Edge Function kann vorgelagerte Gateway-Logs nicht durch das Weglassen eigener Logs schützen. Vor einer Aktivierung muss der Logschutz mit einem künstlichen Prüfwert belegt oder ein geeigneter Anbieterweg ohne den sensiblen Callback bestätigt werden. [Withings OAuth-Ablauf](https://developer.withings.com/developer-guide/v3/integration-guide/public-health-data-api/get-access/oauth-web-flow/) · [Supabase-Logfelder](https://supabase.com/docs/guides/observability/log-field-reference)

Withings dokumentiert auch `getdemoaccess` für Dummy-Daten. Das veröffentlichte Antwortschema enthält ein Token-Paar, aber keine `userid`. Verfügbarkeit für die kostenlose Development-App, sichere Übermittlung der signierten Felder sowie Rotation und Widerruf sind ungeprüft. Dieser Weg ersetzt die im vorhandenen Code vorgeschriebene bestätigte Demo-ID daher noch nicht. Die ausdrückliche Beschränkung auf offizielle Demodaten bleibt bestehen. [Withings API-Referenz](https://developer.withings.com/api-reference/)

Zur späteren manuellen Gesamtabnahme nach Auflösung dieser Punkte:

1. In einem frischen Browserprofil in Health OS mit dem dedizierten synthetischen Testkonto anmelden und unter **Einstellungen** die offizielle Demo wählen. Den sichtbaren Withings-Demomodus prüfen. Bei einer persönlichen Anmelde- oder Freigabemaske abbrechen.
2. Nach Rückleitung und geprüftem Identitätsabgleich die Verbindung bestätigen. Zunächst genau eine Seite abrufen und deren Anzahl, Zeitraum und Herkunft prüfen. Danach den 90-Tage-Import fortsetzen.
3. Nach einem weiteren Lauf den Datenbestand vergleichen. Bereits importierte Messungen dürfen nicht doppelt erscheinen. Ein zweites synthetisches Konto darf die Demo-Verbindung und Messungen des ersten Kontos nicht sehen.
4. Verbindung trennen. Gespeicherte Token müssen entfernt sein und der nächste Zeitplanlauf darf keine Daten abrufen. Den Anbieterwiderruf erst nach bestätigter Withings-Antwort als erfolgreich bewerten.

Die Development-App wurde laut Nutzer erfolgreich registriert. Die vorgesehenen Cloud-Schritte betreffen ausschließlich `xdldkdhzybggvtvkvedt` und ein dediziertes synthetisches Health-OS-Konto. Die bestätigte Withings-Demo-ID und der praktische Nachweis der Callback-Adresse bleiben offen. Die Kostenfreiheit des privaten März-Kontos ist für den Demo-Test unerheblich und praktisch weiterhin unbestätigt.

Die lokal angewendete Migration `20261205000000_withings_demo.sql` trennt Demo und Mock nach Umgebung und bindet OAuth-Vorgänge sowie Token an eine Konfigurationskennung. Sie verwendet die bestehenden verschlüsselten Tokenhüllen, Importjobs und Körperdatenrevisionen. Demo-Messungen erhalten eigene externe Identitäten. Der HTTPS-Callback nutzt einen kurzlebigen einmaligen State, ein sicheres HttpOnly-Cookie und die ursprüngliche Health-OS-Sitzung zur Bestätigung. Der Server akzeptiert ausschließlich die konfigurierte synthetische Health-OS-UID und die bestätigte Withings-Demo-ID. Der Withings-Scope bleibt `user.metrics`, die Autorisierung verwendet `mode=demo`.

Der erste Job friert ein Zeitfenster von 90 Tagen ein. Aufrufe verarbeiten je eine Seite anhand gespeicherter Offsets und Leases. Der Erstimport übernimmt als Cursor höchstens das Ende des Zeitfensters. Folgejobs verwenden `lastupdate` mit fünf Minuten Überlappung. Neue Jobs starten frühestens 15 Minuten nach Anlage des vorigen Jobs. Der alle zwei Minuten prüfende Zeitplan setzt fällige Seiten oder Warteläufe fort. Nach ausgeschöpften Versuchen pausiert die Verbindung bis zur erneuten Verknüpfung. Bei unterbrochener Tokenrotation bleiben automatische erneute Versuche gesperrt. Trennen löscht die gespeicherten Tokens und stoppt Jobs. Der Anbieterwiderruf bleibt bis zur Prüfung des Withings-Vertrags ausdrücklich ausstehend.

## Zugangsdaten hinterlegen

1. Client-ID und Client-Secret im Passwortmanager speichern. Für die spätere lokale Prüfung im Editor `v2-app/supabase/functions/.env.withings-demo.local` anlegen und nur die beiden Platzhalter ersetzen. Die lokale Ablage dient zunächst der Vorbereitung. Die Demo-Function prüft beim Start das fest vorgegebene Cloud-Testprojekt.

   ```dotenv
   WITHINGS_CLIENT_ID=DEINE_CLIENT_ID
   WITHINGS_CLIENT_SECRET=DEIN_CLIENT_SECRET
   ```

2. Im Repository-Hauptordner `git check-ignore -- v2-app/supabase/functions/.env.withings-demo.local` ausführen. Git muss den Pfad ausgeben. `git ls-files -- v2-app/supabase/functions/.env.withings-demo.local` muss leer bleiben. Die Datei enthält Klartext und gehört auf ein geschütztes Benutzerkonto. Passwörter und Secrets ausschließlich im Editor oder in der vorgesehenen Secret-Maske eingeben.
3. Nach Cloud-Freigabe dieselben zwei Werte direkt im Dashboard des bestätigten V2-Projekts unter **Edge Functions → Secrets** hinterlegen. Die Verschlüsselungs- und Scheduler-Schlüssel getrennt erzeugen und im Passwortmanager sichern. Der Scheduler-Schlüssel muss im Vault und in Edge Secrets übereinstimmen. Runtime-Secrets von Supabase werden serverseitig bereitgestellt. Für Vercel ist ausschließlich der öffentliche Schalter `VITE_WITHINGS_DEMO=true` vorgesehen.

| Serverseitige Variable                           | Vorgesehener Wert                                                                                                 |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------- |
| `WITHINGS_CLIENT_ID`, `WITHINGS_CLIENT_SECRET`   | Development-App aus dem Passwortmanager                                                                           |
| `WITHINGS_DEMO_OWNER_ID`                         | UUID eines dedizierten synthetischen Kontos im V2-Cloud-Test                                                      |
| `WITHINGS_DEMO_USER_ID`                          | Unabhängig bestätigte offizielle Withings-Demo-ID                                                                 |
| `WITHINGS_CALLBACK_URL`                          | `https://xdldkdhzybggvtvkvedt.supabase.co/functions/v1/withings-demo/callback`                                    |
| `OAUTH_APP_ORIGIN`                               | `https://health-os-v2.vercel.app`                                                                                 |
| `HEALTH_OS_ENV`, `WITHINGS_MODE`                 | `cloud-test`, `demo`                                                                                              |
| `WITHINGS_DEMO_KEYS`, `WITHINGS_DEMO_ACTIVE_KEY` | JSON-Schlüsselring mit 32 zufälligen Bytes als 64 Hexzeichen pro Version und Name der aktiven Version             |
| `WITHINGS_DEMO_SCHEDULE_SECRET`                  | Separater zufälliger 32-Byte-Schlüssel als 64 Hexzeichen, im Vault unter `withings_demo_schedule_secret` spiegeln |
| `WITHINGS_DEMO_ENABLED`                          | Bis zur Freigabe und geprüften Demo-Identität ausgeschaltet lassen                                                |

## Gesammelte Freigabe für den nächsten Schritt

1. Migrationshistorie des V2-Projekts lesend prüfen, lokalen Stand vergleichen, Dry-Run und vollständige relevante Regression durchführen. Auf dem letzten dokumentierten Cloud-Stand fehlen zehn Migrationen einschließlich der neuen Isolation. Ziel und Reihenfolge vor Anwendung bestätigen. Lokale Datenbestände bleiben lokal.
2. HTTPS-Function `withings-demo`, synthetisches Testkonto, Secret-Konfiguration und den Hosting-Build mit der eng begrenzten CSP für den Formular-Handoff freigeben. Vor dem offiziellen OAuth-Aufruf den exakten registrierten Redirect, TLS, Cookie-Erhalt, CORS und CSP im Browser sowie Redaktion sensibler Callback-Queries in Plattformlogs prüfen. Hosted Deno und Edge-Gateway separat verifizieren.
3. Die offizielle Demo-ID unabhängig bestätigen, etwa über Withings-Support. Falls dazu ein separater Identitätsablauf erforderlich wird, zunächst einen reinen Demo-Bootstrap ohne Messwertabruf freigeben und prüfen. Der Server akzeptiert keine geratenen IDs und übernimmt keine beliebige erste Tokenidentität als Demo-ID. Eine persönliche Einwilligungsmaske ist ein Abbruchsignal.
4. Nach separater Freigabe den offiziellen Demo-Ablauf mit einer einzelnen Seite prüfen. Bestätige Format, Tokenrotation, Anbieterwiderruf und Identität, bevor die Automatik aktiviert wird. Die vorbereitete SQL-Datei `supabase/ops/withings-demo-schedule.sql` benötigt freigegebene Erweiterungen pg_cron, pg_net und Vault. Ein Stopp erfolgt über Abschalten der Demo-Function und Deaktivieren des Cronjobs. Zeitplanung und Vault-Zugriff müssen praktisch geprüft werden. Die Supabase-Anleitung beschreibt das Hostingmodell. [Scheduling Edge Functions](https://supabase.com/docs/guides/functions/schedule-functions)

Der geplante Demo-Betrieb umfasst ausschließlich Anbieterdemodaten. Produktivfreigabe und die Verknüpfung des privaten Withings-Kontos sind getrennte Entscheidungen.

## Lokaler Prüfstand

- 183 Frontend- und Unit-Tests einschließlich vier neuer synthetischer Tests für Startschutz, Scheduler-Authentifizierung, HTTPS-Handoff und historischen Abruf.
- 268 pgTAP-Prüfungen einschließlich neuer Tests für effektive Rechte, Registrierungstrennung, Job-Fortsetzung, Cursor und gespeicherte Demo-Quellidentität. 35 Migrationen im transaktionalen Neuaufbau unter restriktiven Defaults geprüft. Typen aus der lokalen Datenbank generiert.
- Lokale Mock-Importintegration einschließlich Rollback, Parallelität, Wiederanlauf und unverändertem Datenfingerprint bestanden. Format, Lint, Typecheck im Build, Build und statischer Hosting-CSP-Check bestanden. Die bekannte Bundle-Warnung bleibt bestehen.
- Der Mock-OAuth-Browsertest konnte wegen des laufenden Mock-Servers auf Port 54328 nicht starten. Der vorhandene Mock- und Vite-Server blieb in Betrieb. Hosted Edge, echte Browserweiterleitung, Vault/Cron und der tatsächliche Withings-Demo-Vertrag sind noch zu prüfen. Die synthetischen Tests haben keine Anbieter- oder Cloud-Anfragen gesendet.
