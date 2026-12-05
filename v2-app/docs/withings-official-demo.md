# Modul 1.3.3a – Vorbereitung der offiziellen Withings-Demo

Die registrierte Development-App und der darauf aufbauende Implementierungsstand sind in [withings-demo-rollout.md](withings-demo-rollout.md) dokumentiert. Die folgenden Abschnitte halten den früheren Protokoll- und Planungsstand fest.

Stand: **4. Dezember 2026**. Branch `health-os-v2`. Keine Registrierung, Anbieterautorisierung, Datenabfrage, Cloud-Verbindung, Migration, Secret-Konfiguration oder Bereitstellung vorgenommen. Nur öffentliche Dokumentation wurde gelesen. Bestehende uncommittete Änderungen und lokale Demo-Daten bleiben erhalten.

## Abnahme und tatsächlicher Umfang

Der Nutzer hat Modul 1.3.3 am 4. Dezember 2026 erfolgreich manuell abgenommen: Verknüpfung, Neuladen, Trennung, erneute Verknüpfung und Datenbewahrung funktionieren. Die bestätigte Ausgangsbasis umfasst 157 Frontendtests, 250 Datenbanktests und 34 lokale Migrationen. Die Rückmeldung ist eine manuelle Nutzerabnahme, kein neuer automatisierter Lauf und keine Freigabe für echte Withings-Daten oder Cloud-Änderungen.

Neu vorbereitet sind `supabase/functions/_shared/withingsProtocol.ts` und `src/features/imports/withingsDemoAdapter.ts`. Sie sind **nicht** mit React, `withings-oauth/index.ts`, dem lokalen Importworker oder einem Cloud-Einstiegspunkt verbunden. Der Protokolladapter besitzt keinen voreingestellten Fetch-Transport; Tests injizieren ausschließlich synthetische Antworten. Das ist getestete Protokollvorbereitung, keine fertige offizielle Integration. Der vorhandene Mock bleibt unverändert nutzbar.

## Nachgelesene Anbieter-Verträge

| Thema         | Dokumentation / Entscheidung                                                                                                                                                                                                                                                                                                                                                                                         |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Autorisierung | `https://account.withings.com/oauth2_user/authorize2`, Authorization-Code-Flow, `response_type=code`, nur `scope=user.metrics`, ausdrücklich `mode=demo`, eigener zufälliger State. Code laut Dokumentation 30 Sekunden gültig. [W3]                                                                                                                                                                                 |
| Token         | `POST https://wbsapi.withings.net/v2/oauth2`, `action=requesttoken`; Client-Secret-Variante ist dokumentiert. Für Austausch: `grant_type=authorization_code`, Code und identische `redirect_uri`; für Refresh: `grant_type=refresh_token` und bisheriges Refresh-Token. [W5]                                                                                                                                         |
| Antwort       | Erfolgsumschlag `status=0` plus `body`, dort Token-Paar, numerische `userid`, Scope, `expires_in`, `token_type`. Normalisierung der ID ohne Präzisionsverlust; nur gepinnte Demo-ID und genau `user.metrics` akzeptieren. Zusätzliche Antwortfelder nicht vorsorglich speichern. [W5]                                                                                                                                |
| Rotation      | Access ungefähr drei Stunden, Refresh ein Jahr; alte Refresh-Version endet nach acht Stunden oder erster Verwendung des neuen Access-Tokens. Maßgeblich sind Antwort/Ablehnung. Neues Paar vor Nutzung dauerhaft verschlüsselt speichern; vorhandene Lease-/Fencing-Strategie erhalten, kein automatisches Wiederholen nach ungewissem Ausgang. Public API hat keinen zugesagten Partner-Recovery-Shortcut. [W4, W5] |
| Messungen     | OpenAPI nennt `POST https://wbsapi.withings.net/measure`, `action=getmeas`, `category=1`, Bearer-Header, `lastupdate` und Paging-Offset. Vorhandener Mapper bleibt maßgeblich; keine zweite Einheiten-/Analyselogik. [W5]                                                                                                                                                                                            |
| Widerruf      | Dokumentiert: `/v2/oauth2`, `action=revoke`, Client-ID, User-ID, Nonce, HMAC-Signatur. Nonce-Service `/v2/signature`; Signierreihenfolge für Nonce: action/client_id/timestamp, für signierten Folgeaufruf action/client_id/nonce. [W5, W6]                                                                                                                                                                          |

Der Widerruf ist **nur als gesperrter Request-Plan vorbereitet**: OpenAPI beschreibt seine Parameter als Query-Parameter; die akzeptierte sichere POST-Body-Variante ist noch nicht praktisch bestätigt. Keine signierten Query-URLs erzeugen oder loggen, keinen vermeintlichen generischen RFC-Revoke-Endpunkt erfinden. Nach Freigabe gezielt sichere Kodierung und Redaktion prüfen; bei unklarem Widerruf `revocation_pending` behalten. Das vorbereitete Modul sendet keinen Revoke-Request. PKCE wird mangels belastbarer Bestätigung nicht vorausgesetzt.

Die Startseite zeigt im Quickstart `/v2/measure`, während API-Referenz und [offizielles Abrufbeispiel][W8] `/measure` nennen. Das Abrufbeispiel bestätigt POST-Formulardaten und Bearer-Header. Vorbereitung folgt diesen konkreten Belegen; die Abweichung bleibt bis zum autorisierten offiziellen Demo-Test ein offener Vertragsnachweis. Ein Endpunktfehler darf nicht zu automatischen Versuchen gegen andere Hosts führen. Die OAuth-Codeprüfung muss künftig opaque Codes erlauben; die bisherige 64-Hex-Prüfung ist eine Mock-Regel, kein bestätigter Anbieterstandard.

Kein dokumentierter Token-Marker beweist für sich allein „Demo“. `mode=demo` ist eine Autorisierungsoption, kein Ersatz für serverseitige Identitätsprüfung. Deshalb erwartet die Vorbereitung eine ausdrücklich gepinnte `expectedDemoUserId`. Diese ID ist **noch unbekannt**. Ein später freizugebender Bootstrap darf zunächst nur die offizielle Demo-Autorisierung und deren Identität prüfen, keine Messungen importieren. Die bestätigte ID wird anschließend serverseitig gepinnt. Keine vom Browser gelieferte ID übernehmen und keine echte Kontozuordnung zum Umgehen dieser Schranke verwenden.

Weitere Schranken: sichere Ganzzahl-/int64-Normalisierung; begrenzte Token-/Code- und Antwortgrößen; HTTP- und API-Fehler getrennt prüfen; keine Request-Redirects; Fehler ohne Response-Dumps; Rate-Limit mit `Retry-After`, ohne automatische Token-Request-Wiederholung. Test-Fixtures sind selbst erzeugt, keine kopierten Anbieter-Nutzerdaten. Typen 170/226 und Quelllöschung bleiben nach dem bestehenden Fachvertrag unbestätigt/gesperrt.

## Tarif und Registrierung – Eingabewerte nach gesonderter Freigabe

Am 5. Dezember 2026 hat der Nutzer Modul 1.3.3a freigegeben und die Anleitung für seine manuelle kostenlose App-Registrierung angefordert. Codex führt keine Registrierung, Cloud-Änderung oder Aktivierung aus. Die noch nicht bereitgestellte Callback-URL und eine gegebenenfalls verlangte Datenschutzerklärung bleiben die unten beschriebenen Voraussetzungen; diese Freigabe ersetzt deren Erfüllung nicht.

Die am 4. Dezember tatsächlich gelesene offizielle Tarifseite nennt **Start for Free, 100 aktive Nutzer, Review darüber hinaus**. Das ersetzt die ältere Zehn-Nutzer-Angabe des Planungsstands vom 3. Dezember. Die Zehn-Nutzer-Beschränkung bei nicht konformen Notification-URLs ist ein anderer Kontext und kein OAuth-Callback-Nachweis. Neue datenliefernde Konten nach dem genannten Oktober-Stichtag benötigen laut Tarif Withings+; ältere sind ausgenommen. Support und Tarif nennen den 13. bzw. 12. Oktober. Das März-2026-Konto liegt vor beiden Daten, die konkrete Berechtigung und tatsächlichen Dashboard-Bedingungen bleiben dennoch zu bestätigen. Keine Zahlung, kein Abo und kein Enterprise-Vertrag werden daraus autorisiert. [W1, W7]

Die folgende Tabelle legt die **Health-OS-Eingabewerte** fest. Die angemeldete Portalmaske wurde nicht geöffnet; es ist nicht bewiesen, dass alle Feldnamen vorhanden oder gleich beschriftet sind. Persönliche Kontaktangaben und eine noch nicht vorhandene Datenschutzerklärung dürfen nicht erfunden werden.

| Feld, falls angeboten             | Exakter vorgesehener Wert / Umgang                                                                                                                                         |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Integration / API                 | `Public API`, EU Public Cloud; nicht Cellular, RPM, SDK oder Enterprise                                                                                                    |
| Tarif                             | `Start for Free`; nur bestätigen, wenn tatsächlich kostenlos angeboten                                                                                                     |
| Target environment                | `Development`, falls Auswahl vorhanden; keine Produktionsfreigabe daraus ableiten                                                                                          |
| Application name                  | `Health OS V2 – Demo`                                                                                                                                                      |
| Application description           | `Private Health-OS-Testanwendung für Körpermesswerte. Zunächst ausschließlich offizieller Withings-Demomodus; keine echten Gesundheitsdaten und kein produktiver Betrieb.` |
| Website, falls verlangt           | `https://health-os-v2.vercel.app` – bestehender synthetischer Cloud-Test, kein Nachweis bereits verfügbarer Withings-Funktionen                                            |
| Registered URLs / Callback URL    | `https://xdldkdhzybggvtvkvedt.supabase.co/functions/v1/withings-demo/callback` – **geplanter, noch nicht bereitgestellter Endpunkt**                                       |
| Scopes / Berechtigungen           | Nur `user.metrics`, falls im Portal auswählbar; verbindlich zusätzlich im Autorisierungsrequest                                                                            |
| Notification / Webhook URL        | Leer lassen, nicht Bestandteil des ersten Demo-Tests                                                                                                                       |
| Logo                              | Optional leer lassen; keine neue Grafik erforderlich                                                                                                                       |
| Organisation / Kontakt / E-Mail   | Nutzer trägt seine zutreffenden Angaben selbst im Portal ein. Nicht im Chat oder Repository dokumentieren                                                                  |
| Privacy policy URL, falls Pflicht | **Offen.** Keine vorhandene öffentliche Datenschutzerklärung nachgewiesen. Keine erfundene `/privacy`-URL verwenden; Registrierung bis zur Klärung anhalten                |

**Die geplante Callback-URL ist noch nicht nutzbar und ihre Portalakzeptanz nicht bestätigt.** Nicht den alten Entwurf `/withings-callback`, die Mock-Adresse, `/einstellungen`, `/login` oder Supabase-Auth-`/passwort` eintragen. Keine Wildcards und kein V1-Projekt. Die Function `withings-demo` soll als gesonderter gehärteter Einstiegspunkt vorbereitet/bereitgestellt werden; sie existiert jetzt noch nicht. Der Provider-Callback ist nicht die Weiterleitung nach der Health-OS-Passwortwiederherstellung.

Schrittfolge für den Nutzer, erst nach Registrierungserlaubnis:

1. Über [Setup your environment][W2] → „Create your application“ ins offizielle Developer Dashboard wechseln. Selbst anmelden; keine Zugangsdaten an Codex senden. Entwickler-App und datenlieferndes Konto sind unterschiedliche Rollen.
2. Kostenlose Public-API-Entwicklung wählen und aktuelle Bedingungen selbst lesen. Falls Vertrag, Review oder Bezahlangebot für diesen kleinen Test erforderlich erscheint: anhalten und klären, nichts kostenpflichtig bestätigen.
3. Die oben festgelegten Werte eintragen. Zusätzliche Pflichtfelder anhand der tatsächlichen Maske klären. Der konkrete Betreiberkontakt ist eine Nutzereingabe, kein vorbereiteter fiktiver Wert.
4. Nur die vorgesehene exakte HTTPS-Callback-URL registrieren. Verlangt das Portal bereits einen erfolgreichen Erreichbarkeitstest, anhalten: Backend-Bereitstellung benötigt eine separate Freigabe. Nicht auf eine beliebige existierende Loginseite ausweichen und keinen Tunnel einrichten.
5. Bei fehlender Pflicht-Datenschutzerklärung ebenfalls anhalten. Nach vollständiger Klärung darf der Nutzer die kostenlose App anlegen. Daraus entsteht noch keine Erlaubnis zur echten Kontoverknüpfung.
6. Client-ID und Client-Secret im eigenen Passwortmanager sichern. Nichts in Chat, Git, Screenshots, Browserartefakte oder `VITE_*` kopieren. Nur mitteilen, ob die App angelegt wurde, kostenlos blieb und welche Callback-URL akzeptiert wurde.
7. Erst nach weiterer Freigabe sichere Edge-Secret-Konfiguration und Demo-Bootstrap durchführen lassen. Während einer späteren Autorisierung muss der dokumentierte Demomodus verwendet werden. Bei normaler persönlicher Konto-/Dateneinwilligung stoppen. Keine eigene Body-Smart-Messung freigeben, um den Demo-Test zu beschleunigen.

Ein erfolgreicher offizieller Demo-Test würde weder die tatsächlichen Body-Smart-Felder noch die Bestandskundenberechtigung des privaten Kontos beweisen. Diese Nachweise benötigen später eine eigene Freigabe.

### Client-ID und Client-Secret sicher lokal hinterlegen

Nach manueller Registrierung zunächst beide Werte in einem eigenen Passwortmanager speichern. Für die spätere lokale serverseitige Konfiguration eine neue Datei `v2-app/supabase/functions/.env.withings-demo.local` im Editor anlegen; nicht die React-`.env.local`, die Mock-Konfiguration `.tmp/oauth.env` oder eine versionierte `.env.example` verwenden. Nur diese Platzhalter durch die eigenen Werte ersetzen, niemals die echten Werte in Chat oder Terminalbefehle einsetzen:

```dotenv
WITHINGS_CLIENT_ID=DEINE_CLIENT_ID
WITHINGS_CLIENT_SECRET=DEIN_CLIENT_SECRET
```

Die Datei wird nach den bestehenden `.gitignore`-Regeln ignoriert. Vom Repository-Hauptordner ohne Ausgabe des Inhalts prüfen:

```powershell
git check-ignore -- v2-app/supabase/functions/.env.withings-demo.local
git ls-files -- v2-app/supabase/functions/.env.withings-demo.local
```

Der erste Befehl muss den Pfad ausgeben, der zweite darf keinen Eintrag liefern. Falls das abweicht, nicht committen oder weiterarbeiten, sondern die Ignore-/Tracking-Situation klären. Der Dateiname wird von der aktuellen Mock-Konfiguration nicht eingelesen; die Speicherung aktiviert weder API noch Cloud. Noch keinen CLI-Aufruf zum Laden/Hochladen dieser Werte ausführen. Für spätere Verwendung braucht es weiterhin die freigegebene Implementierung und explizite Secret-Konfiguration.

Die Datei bleibt lokal im Klartext: Ignorieren schützt vor versehentlicher Versionierung, nicht vor Zugriff durch andere Rechnerbenutzer, Malware oder automatische Ordnersicherungen. Nur auf einem geschützten Benutzerkonto ablegen, nicht teilen/synchronisieren und den Passwortmanager als dauerhafte sichere Ablage nutzen. Keine `VITE_*`-Variablen, Screenshots oder Konsolenausgaben dieser Werte. Bei versehentlicher Offenlegung das Secret im Withings-Portal erneuern und nur die betroffene serverseitige Ablage aktualisieren; keine Secretwerte zur Fehlerdiagnose senden.

## Erforderliche nächste technische Schritte – noch nicht umgesetzt

### Cloud-Migrationen und Datenisolation

Der **zuletzt dokumentierte**, jetzt nicht remote abgefragte Cloud-Stand sind 25 Migrationen (siehe CLOUD_PROJECT_REVIEW.md). Lokal bestehen 34. Vor einer später freizugebenden Migration Historie erneut lesend vergleichen; nicht annehmen, dass Cloud unverändert geblieben ist. Nach diesem dokumentierten Stand fehlen zunächst:

1. `20261202000001_body_measurements.sql`
2. `20261202000002_body_identity_and_precision.sql`
3. `20261202000003_body_external_identity.sql`
4. `20261203000000_local_import_foundation.sql`
5. `20261203000001_import_hardening.sql`
6. `20261203000002_import_review_status.sql`
7. `20261203000003_import_cursor_clock.sql`
8. `20261203000004_mock_oauth.sql`
9. `20261203000005_oauth_execute_boundary.sql`

Sie sind lokal getestet, für Cloud aber noch nicht angewendet oder für diesen Auftrag freigegeben. Keine lokalen Konten/Demos/Secrets übertragen. Die bereits korrigierte ACL-Reihenfolge von Migration 33 und der explizite Sicherheitscheck in 34 müssen zusammen mit restriktiven Cloud-Defaults geprüft werden. Keine angewendete ältere Migration umschreiben.

Zusätzlich ist mindestens eine **neue vorwärtsgerichtete Demo-Isolationsmigration** nötig, nicht bloß ein Wechsel der API-Adresse:

- `connections.environment` erlaubt bisher ausschließlich `mock`. `withings-demo` getrennt zulassen; keine produktive Variante aktivieren. Vorhandene Verbindungen nicht umetikettieren.
- OAuth-Attempts an Umgebung und App-Konfigurationskennung binden; bestehende Vorgänge bleiben Mock. Wechsel von Client-ID/Callback bricht alte Pending-Vorgänge kontrolliert ab.
- Eigene feste Demo-RPC-Grenze oder geprüfter interner gemeinsamer Kern. Kein vom Browser frei bestimmbarer Owner/Provider/Modus; service-only EXECUTE und dedizierte NOLOGIN-/NOBYPASSRLS-Rolle, RLS/ACL-Prüfungen beibehalten. Die derzeitige Mock-RPC hardcodiert `mock` und ist kein Cloud-Demo-Schreibweg.
- Eigenen Verschlüsselungskontext und getrennte Schlüssel verwenden: aktuelles AAD beginnt fest mit `mock:withings:`. Bestehende Ciphertexte nicht mit anderem AAD interpretieren oder kopieren.
- Quellenidentitäten neuer Demo-Importe müssen die Umgebung enthalten, beispielsweise `withings:withings-demo:<userid>:<grpid>`. Bisherige Mock-Identitäten bleiben unverändert. Sonst kann der eindeutige Körperdatenindex trotz getrennter Connections kollidieren.
- Der aktuelle Importvertrag und Worker akzeptieren ausschließlich `mock`. Das neue vorbereitete Adapterobjekt mit `environment='withings-demo'` ist absichtlich nicht dort einsetzbar. Später Umgebungsprüfung, Credentials-/Refresh-/Job-Leases, Generationen und atomare Commit-/Cursor-Grenze gemeinsam erweitern und testen. Kein Gesundheitsimport vor geprüftem Token-Commit und Demo-Identität.
- Direkte Tabellenrechte nicht erweitern. Projections/Status, Trennung, Cleanup abgelaufener Pending-Tokens und Wiederanlauf ebenso nach Umgebung trennen. Nutzer A/B, Mock/Demo, Duplikate, Rollback und konkurrierende Läufe vor Aktivierung prüfen.

In diesem Auftrag **keine neue Migration oder Typengenerierung**, da kein Schema geändert wird. Lokale Migrationszahl bleibt 34. Genaue zukünftige SQL-Dateizahl erst nach Umsetzung/Review nennen.

### Edge Functions, Hosting und Secrets

Geplant: eigene Function `withings-demo` für Start/Handoff/Callback/Bestätigung/Status/Trennung und geschützte Erneuerung. Den vorhandenen lokalen Mock-Einstiegspunkt nicht zu einem automatisch wechselnden Live-Adapter machen. Ein späterer begrenzter Importworker ist separat zu autorisieren; Cron und Webhooks bleiben zunächst aus. Keine allgemeine Abschaltung der JWT-Prüfung: öffentlicher Callback erhält eigene Proof-Prüfung, jede Benutzeraktion serverseitig verifiziertes JWT und feste Origin.

Vor einem Edge-Importworker muss der bestehende reine Mapper samt Verträgen als tatsächlich gemeinsam nutzbarer Code gebündelt und seine Temporal-Abhängigkeit über eine geprüfte Deno-Importkonfiguration gepinnt werden. Die derzeitige Node-/Vite-Dateilage unter `src` ist kein nachgewiesenes Cloud-Edge-Bundle. Keine Kopie des Mappers oder zweite Berechnungslogik anlegen; aktueller Vorbereitungsadapter und bestehender Mock verwenden dieselbe Funktion. Cloud-Deno-Bundling und Laufzeitprüfung bleiben Teil der späteren Freigabe.

Cloud-Cookie muss `__Host-`-Präfix, `Secure`, `HttpOnly`, `SameSite=Lax`, `Path=/` und keine Domain haben. Handoff bleibt Top-Level-Formular-POST, Browserbindung bereits vor Codeaustausch, Abschluss nur mit ursprünglicher Sitzung und Nutzerbestätigung. Token-/Codewerte werden nicht mit in React-Redirects genommen. Plattform-/Proxylogs für Callback-Queries müssen tatsächlich auf Redaktion/Unterdrückung geprüft werden; eigene neutrale Fehlerlogs reichen dafür nicht.

Die bestehende Vercel-CSP enthält `form-action 'self'` und würde den geplanten Cloud-Handoff blockieren. Nach Freigabe die exakt erforderlichen Form-Ziele zulassen und Redirect-Verhalten in Chrome/Safari/iOS prüfen, gegebenenfalls das feste Withings-Autorisierungsziel berücksichtigen; keine pauschalen Wildcards. `connect-src` benötigt für React keine direkte Withings-Freigabe. Cloud-Verbindungsansicht ist aktuell verborgen; zukünftige Aktivierung ausschließlich explizit für `cloud-test`, festes V2-Projekt und Demo, niemals anhand eines vorhandenen Secrets automatisch.

Geplante serverseitige Konfiguration, **heute weder angelegt noch gelesen**:

| Name                              | Wert / Zweck                                                                                                          |
| --------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `WITHINGS_CLIENT_ID`              | Von der erst zu registrierenden Demo-App; keine echte ID im Repository                                                |
| `WITHINGS_CLIENT_SECRET`          | Ausschließlich Edge-Secret dieser App, kein Frontendwert                                                              |
| `WITHINGS_MODE`                   | Fest `demo`; Änderung allein darf keinen echten Betrieb freischalten                                                  |
| `WITHINGS_CALLBACK_URL`           | Exakt die oben festgelegte HTTPS-URL                                                                                  |
| `WITHINGS_DEMO_USER_ID`           | Nach getrennt freigegebenem Bootstrap verifizierte Demo-ID; jetzt unbekannt, kein geratenes Beispiel aktivieren       |
| `HEALTH_OS_ENV`                   | `cloud-test`, zusätzlich feste V2-Projekt-/URL-Prüfung                                                                |
| `OAUTH_APP_ORIGIN`                | `https://health-os-v2.vercel.app`                                                                                     |
| `OAUTH_ACTIVE_KEY` / `OAUTH_KEYS` | Eigene Demo-Key-Version und neuer zufälliger AES-256-Schlüsselring; niemals lokale Mock-Schlüssel wiederverwenden     |
| Supabase-Runtime-Konfiguration    | Erwartete V2-URL und privilegierte serverseitige RPC-Fähigkeit aus geprüfter Edge-Umgebung; kein Schlüssel im Browser |

Diese Namen sind ein zukünftiger Konfigurationsvertrag, noch keine von einer Demo-Function gelesenen Variablen. Keine zusätzlichen Vercel-Secrets erforderlich; der Browser behält nur seine öffentliche geprüfte Supabase-Konfiguration. Key-Backup/Rotation getrennt sichern und Wiederherstellung testen. Ein gemeinsamer Zugriff auf DB und Key-Secrets bleibt Administrator-Vertrauensgrenze, kein Ende-zu-Ende-/KMS-Nachweis.

## Prüfstand und nächste Freigaben

Neue synthetische Vertragstests prüfen feste Endpunkte, Callback-/V1-Sperre, erzwungenen Demomodus/minimale Scopes, Konfigurationsmutation, opaque Codes, Formular-POST ohne URL-Secrets, verschachtelte Antworten/ID-Präzision/Demo-Pinning, Rotation ohne automatisches Replay, Fehler/Größengrenzen/Rate-Limit, Wiederverwendung des bestehenden Mappers und gesperrten HMAC-Revoke-Plan. Kein Test sendet Requests an Withings.

Tatsächlich am 4. Dezember ausgeführt:

| Prüfung                                            | Ergebnis                                                                                                                                     |
| -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm.cmd test`                                     | **179/179**, 25 Dateien; bisherige 157 erhalten, 22 neue synthetische Protokoll-/Adapterprüfungen                                            |
| `npm.cmd run db:test`                              | **250/250**, 14 Dateien; einschließlich bestehender OAuth-/RLS-/ACL-Prüfungen; kein Reset                                                    |
| `npm.cmd run test:imports`                         | Bestehende echte lokale Mock-/API-/Parallel-/Rollback-/Wiederanlauf-/Analyseintegration bestanden, Fingerprint bestehender Daten unverändert |
| `npm.cmd run test:integration`                     | Bestehende echte lokale Auth-/API-Tests bestanden                                                                                            |
| Formatprüfung, Typecheck, Lint, Build, Hosting-CSP | Bestanden; aktive App unverändert gebaut, bekannte Größenwarnung 828,01 kB JS / 242,45 kB gzip bleibt                                        |

Zusätzlich bestanden: gezielte Prüfung gegen die tatsächlichen lokalen Server-/Verschlüsselungsgeheimnisse in geänderten/neuen Repository-Dateien; Cache und Secrets sind ignoriert. Der vorbereitete offizielle Adapter, seine Endpunkte und synthetischen Test-Secrets sind im gebauten Browser-JavaScript nicht enthalten. Die laufende Anwendung erhielt keine neue Netzwerkanbindung.

Keine neue Browser-/Recovery-/Cloud- oder offizielle Demo-Prüfung als bestanden ausgeben: Aktive UI und OAuth-Handler wurden nicht verändert. Auf 5173/54328 liefen bereits manuelle Entwicklungsprozesse; diese wurden nicht beendet oder durch einen zweiten OAuth-/Browser-Teststack ersetzt. Der vorherige 16-Szenarien-Browsertest und die jetzt bestätigte manuelle Abnahme bleiben Ausgangsnachweise aus 1.3.3, kein erneuter Lauf in 1.3.3a. Keine neue visuelle Geräteabnahme behauptet. Keine neue Migration, daher kein neuer Reset, Typengenerierungs- oder Migrations-Replaylauf erforderlich.

Erforderliche Freigaben sind getrennt: **(1)** kostenlose Entwickler-App registrieren und Bedingungen selbst prüfen; **(2)** zusätzliche Demo-Isolation lokal implementieren und abnehmen; **(3)** ausschließlich V2-Cloud-Migration, Secrets, Function-/Hosting-Deployment und Online-Sicherheitsprüfung; **(4)** echten offiziellen Demo-OAuth-/API-Test einschließlich sicherem Widerruf und Identitätspin erlauben. Reihenfolge von Registrierung und Backend-Bereitstellung hängt vom tatsächlichen Portal ab; bei nicht erreichbarem Callback stoppen. Echte Gesundheitsdaten/privates Withings-Konto und produktiver Betrieb bleiben separat gesperrt. Kein Beginn von Modul 1.3.4 durch diesen Auftrag.

## Offizielle Quellen und Nachweisgrenzen

Abruf am 4. Dezember 2026. Nur öffentliche Anbieterquellen. Die interaktive Referenz wurde zusätzlich anhand des von der Website selbst geladenen JavaScript-Assets statisch ausgelesen; kein fremder Code ausgeführt. Die privaten Portal-Pflichtfelder, Callback-Akzeptanz, tatsächliche Demo-ID/-Messungen, Tarifzuordnung des März-Kontos und sichere Revoke-Kodierung sind nicht praktisch bestätigt.

[W1]: https://static.withings.com/content/api/plans/plans.html
[W2]: https://developer.withings.com/developer-guide/v3/integration-guide/public-health-data-api/developer-account/create-your-accesses-no-medical-cloud/
[W3]: https://developer.withings.com/developer-guide/v3/integration-guide/public-health-data-api/get-access/oauth-authorization-url/
[W4]: https://developer.withings.com/developer-guide/v3/integration-guide/public-health-data-api/get-access/access-and-refresh-tokens-no-recover/
[W5]: https://developer.withings.com/api-reference/
[W6]: https://developer.withings.com/developer-guide/v3/integration-guide/public-health-data-api/get-access/sign-your-requests/
[W7]: https://support.withings.com/hc/en-us/articles/51863011995409-Withings-Withings-AI-Connector-FAQ
[W8]: https://developer.withings.com/developer-guide/v3/integration-guide/public-health-data-api/data-api/fetch-data-example/

Zusätzlicher konkret gelesener Schema-Beleg: [offizielles Website-Asset mit eingebetteter OpenAPI](https://developer.withings.com/assets/js/main.7449cae6.js). Die gecachten öffentlichen Assets unter `.tmp` bleiben ignoriert. Alte Planungsabschnitte in WITHINGS_INTEGRATION.md sind historische Nachweise; diese Vorbereitung und die tatsächlichen späteren Anbieterantworten entscheiden über die nächste Freigabe.
