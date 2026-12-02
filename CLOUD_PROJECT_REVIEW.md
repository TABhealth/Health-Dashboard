# V2-Cloudprojekt – Verknüpfung und Migrationsplanung

## Aktueller Stand Teil 2B.2 – Cloud-Migration und Sicherheitsprüfung abgeschlossen

Stand: 2. Dezember 2026. Dieser Abschnitt ersetzt die früheren offenen Ausführungsstände darunter. Ausschließlich `xdldkdhzybggvtvkvedt` (Health OS, Frankfurt) wurde verändert. V1 blieb unberührt. Keine Freigabe für echte Daten oder Vercel-Deployment.

### Tatsächliche Migration

Unmittelbar vorher wurden gespeicherte Projektkennung, leeres Anwendungsschema, fehlende Anwendungsmigrationshistorie und null Auth-Benutzer bestätigt. Die direkte öffentliche Auth-Settings-API bestätigte `disable_signup=true`, `external.anonymous_users=false` und `external.email=true`. Der wiederholte Dry-Run plante alle 25 Dateien.

Der anschließend ausdrücklich freigegebene Befehl `npx.cmd --no-install supabase db push --remote=xdldkdhzybggvtvkvedt --skip-vault --yes` lief mit Exit-Code 0 durch. Tatsächlich angewendet: sämtliche 24 Migrationen `20261201000000` bis `20261201000023`, danach `20261202000000_explicit_application_permissions.sql`. Keine Seeds, lokalen Konten oder Vault-Inhalte übertragen. Keine fehlgeschlagene Anwendungsmigration, kein Cloud-Reset, kein manueller Eingriff in die Historie.

### Schema und Rechte tatsächlich verglichen

`v2-app/supabase/tests/cloud-schema-review.sql` wurde gegen die Cloud mit explizitem Ziel und `--read-only` sowie lokal ausgeführt. Verglichen wurden ausschließlich Metadaten; JSON-Schlüsselreihenfolge und die Darstellung mit/ohne `public.` wurden normalisiert. Übereinstimmung in allen geprüften Bereichen:

- 25 Migrationen, neun Anwendungstabellen mit identischen RLS-Einstellungen und ACLs.
- 89 Spalteneinträge einschließlich Snapshot-View, 67 Constraints und 35 RLS-Policies.
- 18 Health-OS-Funktionen einschließlich Besitzer, SECURITY-DEFINER-/INVOKER-Einstellung, Funktionskonfiguration und EXECUTE-ACLs.
- Dedizierte RPC-Rolle ohne LOGIN/BYPASSRLS/INHERIT, passende Mitgliedschaften, Auth-Anlagetrigger.
- Effektiv null DELETE/TRUNCATE/REFERENCES/TRIGGER/MAINTAIN-Rechte für anon/authenticated auf Anwendungstabellen. PUBLIC-Rechte und explizite Zeitzonenhelferrechte entsprechen dem lokal geprüften Schema.

Die zuvor offenen Rollen-, Eigentümerwechsel-, Trigger- und Funktionsausführungsrisiken haben sich bei dieser tatsächlichen Migration nicht bestätigt. Das ist eine Bestätigung für dieses konkrete Cloud-Testprojekt und diesen Schema-Stand, keine pauschale Zusage für andere Projekte oder spätere Migrationen.

### Reale Cloud-Tests

Das separate Werkzeug `v2-app/supabase/tests/cloud-security.mjs` prüft Zielkennung und eine ausdrückliche Ausführungsbestätigung. Administrative Berechtigungen werden ausschließlich zur Anlage, Suche und Passwortrotation der zwei synthetischen Konten verwendet. Alle Daten-/RPC-Zugriffe laufen mit Publishable-Key und echten Benutzersitzungen. Keine öffentlichen Signup-Freigaben, keine destruktiven lokalen Tests gegen die Cloud.

| Prüfung                                                                              | Tatsächliches Ergebnis                                                                      |
| ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------- |
| Anmeldung/Abmeldung, automatische Profile und Einstellungen                          | Bestanden, beide Konten besitzen genau je einen Datensatz                                   |
| Anonyme Profil-/Einstellungsabfragen                                                 | Abgewiesen                                                                                  |
| Eigene Daten lesen und atomar Einstellungen speichern                                | Bestanden                                                                                   |
| Ungültige Einstellungen und Rollback des gleichzeitig geänderten Profilwerts         | Bestanden                                                                                   |
| Fremde Profile/Einstellungen lesen, fremdes Profil ändern                            | Keine fremden Zeilen lesbar oder änderbar                                                   |
| Profillöschung und direkte Instanz-/Statusmanipulation                               | Abgewiesen                                                                                  |
| Routineanlage, Tagesplan, Wochenplan, Materialisierung                               | Bestanden                                                                                   |
| Parallelmaterialisierung mit zwei unabhängig angemeldeten Sitzungen desselben Kontos | Identische Instanz-ID, keine Verdopplung                                                    |
| Widersprüchliche Statusänderungen derselben Revision mit unabhängigen Sitzungen      | Genau ein Erfolg und ein Revisionskonflikt                                                  |
| Flexibles Wochenziel tatsächlich erfassen und Fortschritt laden                      | Bestanden                                                                                   |
| Gemeinsame Pause für zwei Routinen und Anzeige im zukünftigen Plan                   | Bestanden                                                                                   |
| Rückwirkend/unzulässig beginnende Pause                                              | Kontrolliert abgewiesen; keine historische Neuberechnung                                    |
| Fremde Routine materialisieren und Tagesplan des zweiten Kontos                      | Fremde Operation abgewiesen, zweites Konto ohne fremde Aktivitäten                          |
| Echter Chrome-Browser mit lokalem React-Frontend und Cloud-Backend                   | Anmeldung, geschützte Einstellungsseite und Sitzungswiederherstellung nach Reload bestanden |

Ein erster Cloud-Lauf und der ergänzende Lauf waren erfolgreich. Der ergänzende Lauf verwendete dieselben zwei Konten, rotierte ihre Zufallspasswörter und ergänzte unabhängige Sitzungen, echte Mehrfachpausen und den Browserablauf. Synthetische Routine-Testdatensätze bleiben im Projekt; Wiederholung ergänzt weitere eindeutig synthetische Routinen. Abschließend lesend bestätigt: 25 Migrationen, genau zwei Auth-Benutzer, beide synthetisch, zwei Profile und zwei Einstellungszeilen. Zufallspasswörter, Admin-Schlüssel und Sitzungen wurden nicht in Dateien oder Testprotokollen gespeichert.

Zusätzlich erneut bestanden: 45 Frontend-/Unit-Tests, Typecheck, Lint, Formatprüfung und Produktions-Build. Bekannte Bundle-Warnung besteht weiter. Die lokalen 144 pgTAP-Tests und lokalen Recovery-/Integrationstests stammen aus Teil 2B.1; sie wurden hier nicht als Cloudtests ausgeführt. In diesem Auftrag keine erneute visuelle Mobil-/Tastaturprüfung und kein Cloud-E-Mail-/Recovery-Ende-zu-Ende-Test. Die Parallelprüfung verwendet unabhängige API-Sitzungen, keine zwei interaktiven Browserfenster.

### Lokales Cloud-Frontend und nächste manuelle Schritte

Die ignorierte `v2-app/.env.cloud-test.local` enthält ausschließlich das bestätigte V2-Ziel und einen öffentlichen Publishable-Key. `.env.local` bleibt unverändert. Start-/Bedienhinweise stehen in [CLOUD_DEPLOYMENT.md](CLOUD_DEPLOYMENT.md). Die neue explizite Loopback-UI-Ausnahme erlaubt HTTP nur lokal auf Port 5173; Supabase bleibt HTTPS, V1 und der produktive Modus bleiben gesperrt. Sitzungen sind pro Umgebung/Projekt getrennt.

Für eine manuelle Anmeldung in Supabase → Authentication → Users die beiden Konten mit `synthetic-cloud-a-` bzw. `synthetic-cloud-b-` und `@example.test` erkennen. Deren Zufallspasswörter sind bewusst nicht bekannt. Ein eigenes synthetisches Testpasswort ausschließlich über einen sicheren administrativen Dashboard-Weg setzen; nicht im Chat mitteilen. Die Example-Adressen empfangen keine reale E-Mail. Cloud-E-Mailversand, Recovery und erlaubte Redirects müssen separat mit einer geeigneten Testmailbox geprüft werden; der Browser-Anmeldetest benötigte keinen E-Mail-Link.

Vor Vercel: separate Freigabe, endgültige HTTPS-Origin festlegen, Site URL und genaue Redirect-URL `<Origin>/passwort` im V2-Auth-Dashboard prüfen/eintragen, Hosting-Variablen nur öffentlich und im Modus cloud-test hinterlegen, lokale UI-Ausnahme weglassen. Danach tatsächliche Header, SPA-Unterseiten, Nutzerwechsel und Cloud-Recovery prüfen. Kein Deployment ausgeführt. Echte Gesundheitsdaten bleiben gesperrt; die bekannte lokale Docker-Portfreigabe bleibt unverändert dokumentiert.

## Aktualisierung Teil 2B.1 – lokal korrigiert

Tatsächlich abgeschlossene Qualitätssicherung nach dem Neuaufbau: 144 Datenbank-/RLS-Tests, 45 Frontend-/Unit-Tests, sämtliche bisherigen Parallel-/Service-/Auth-/API-/Wiederherstellungs- und Routine-Browsertests bestanden. Formatprüfung, Typecheck, Lint und Build bestanden; die bekannte Größenwarnung bleibt. Keine frühere Migration wurde verändert. Keine Cloud-Schemaänderung oder Cloud-Kontoanlage.

Neue Migration `20261202000000_explicit_application_permissions.sql`: profiles/user_settings werden für PUBLIC/anon/authenticated einschließlich Spaltenrechten zurückgesetzt; authenticated erhält nur SELECT/INSERT/UPDATE. Alle Anwendungstabellen verlieren unnötige DELETE/TRUNCATE/REFERENCES/TRIGGER/MAINTAIN-Rechte dieser API-Rollen. Die Zeitzonenfunktion ist explizit nur für authenticated und die dedizierte RPC-Rolle ausführbar (Eigentümerrechte bleiben bestehen); direkte Triggerfunktionsaufrufe der normalen API-Rollen sind entzogen. Bestehende RLS, RPCs und Besitzer bleiben unverändert. Administrative Supabase-Systemrollen werden nicht pauschal verändert. Effektiv geerbte gefährliche Tabellenrechte führen zum Abbruch statt zu einer automatischen Änderung geteilter Elternrollen.

Der lokale Reset mit `--local --network-id health-os-v2-local` spielte alle 25 Migrationen erfolgreich ein. Automatische lokale API-Freigaben sind nun ausdrücklich deaktiviert; die danach gelesenen Default-ACLs entsprechen der restriktiven Cloud-Einstellung. Keine frühere Migration musste geändert werden: bis zum abschließenden ACL-Patch werden nur migrationsinterne Besitzeroperationen benötigt; die Anwendung darf erst nach vollständig angewendeter Folge freigegeben werden.

Zusätzlich wiederholt `node supabase/tests/replay-permissions.mjs` alle 25 Migrationen mit restriktiven globalen und Schema-Defaults in einer lokalen, anschließend zurückgerollten Transaktion. Weitere rollback-only Prüfungen bestätigen Abbruch bei geerbtem TRUNCATE sowie Korrektur permissiver PUBLIC-Rechte und Wiederherstellung expliziter Helferrechte. Die temporäre Testrolle ist danach nicht vorhanden. Der erste Replay-Versuch scheiterte am fehlenden Besitzerrecht; das Testwerkzeug erhält dafür jetzt ausdrücklich eine ausschließlich transaktionale lokale Rollenmitgliedschaft. Es verlangt keine Superuserrolle. Das ist keine Cloud-Simulation sämtlicher verwalteter Systemrechte.

Erneuter Dry-Run nach exaktem Vergleich der gespeicherten Projektkennung: **25 Migrationen** aufsteigend, einschließlich des neuen Patches, `dryRun=true`, keine Seeds. Die anschließende Read-only-Abfrage im V2-Cloudprojekt ergab weiterhin null Anwendungstabellen, null Auth-Benutzer und keine Migrationshistorientabelle. Es wurde keine Cloud-Anwendungsmigration ausgeführt. Die darunterstehenden Angaben zu 24 Migrationen und noch fehlendem Patch sind historische Vorbefunde.

Offen bleibt die tatsächliche Cloud-Ausführung einschließlich Rollenanlage, Rollenwechsel, Funktionsbesitzer und Auth-Trigger. Der Dry-Run bestätigt keine SQL-Ausführbarkeit im verwalteten Ziel. Auth-/Redirect- und Cloud-RLS-Prüfung bleiben vor Benutzerfreigabe notwendig.

Stand: 2. Dezember 2026. Nur Projektverknüpfung, Metadatenabfragen und Dry-Run durchgeführt. **Keine Anwendungsmigration, kein Cloud-Reset, kein Konto und kein Deployment.**

## Bestätigtes Ziel

- Projektliste: `Health OS`, `xdldkdhzybggvtvkvedt`, `eu-central-1` (Frankfurt), `ACTIVE_HEALTHY`.
- Freigegebene URL: `https://xdldkdhzybggvtvkvedt.supabase.co`.
- `supabase link --project-ref xdldkdhzybggvtvkvedt` erfolgreich, ohne Passwortabfrage.
- Danach und unmittelbar vor dem Dry-Run: `supabase/.temp/project-ref` stimmt exakt überein. Diese Datei ist ignoriert und wird nicht versioniert.
- V1-Referenz `fbloupbbyyfecgxognrt` wurde nicht verknüpft oder verändert. Der in der CLI angezeigte V1-Name weicht von der Benutzerbezeichnung TAB1 ab; die Sperre gilt unabhängig davon anhand der Referenz.

Die CLI bezeichnet den Zielzweig als `production`. Das ist der Supabase-Hauptzweig des neuen Projekts und keine Freigabe zur Verarbeitung echter Daten. Das Projekt bleibt ausdrücklich V2-Cloud-Testbetrieb.

## Lesend festgestellter Ausgangszustand

Abfragen mit `db query --remote=xdldkdhzybggvtvkvedt --read-only`; die CLI verwendete dabei `supabase_read_only_user`.

- PostgreSQL 17.12, laut Projektliste Release 17.12.0.002.
- Keine Tabellen oder Views in `public`, keine Anwendungstabellen, keine Auth-Benutzer.
- Keine Tabelle `supabase_migrations.schema_migrations`: noch keine dort gespeicherte Migrationshistorie.
- Vorhandene öffentliche Funktion `rls_auto_enable` passt zur gewählten automatischen RLS-Aktivierung und ist keine Health-OS-Anwendungsfunktion.
- Vorhandene Schemas: public, auth, storage, realtime, extensions, vault, graphql und graphql_public.
- Extensions: plpgsql 1.0, pg_stat_statements 1.11, uuid-ossp 1.1, pgcrypto 1.3, supabase_vault 0.3.2.
- `postgres`: kein Superuser, aber CREATEROLE und BYPASSRLS. Interne Rolle `supabase_admin` vorhanden; deren Superuserrechte stehen der Anwendung nicht automatisch zur Verfügung.
- `anon` und `authenticated`: kein LOGIN, kein BYPASSRLS; `service_role`: BYPASSRLS. Eigene Rolle `health_os_routine_rpc` noch nicht vorhanden, erwartungsgemäß vor Migration 09.
- USAGE auf public/auth für Standard-API-Rollen vorhanden; CREATE auf public für anon/authenticated nicht vorhanden. `authenticated` darf `auth.uid()` ausführen.

Nach dem Dry-Run nochmals bestätigt: Anwendungstabellenanzahl 0, Benutzeranzahl 0, Migrationshistorientabelle und Health-OS-Zeitzonenfunktion weiterhin nicht vorhanden.

## Dry-Run

Die installierte CLI 3.4.0 verwendet für `db push` standardmäßig **lokal**, auch nach einer Verknüpfung. Deshalb wurde das Ziel ausdrücklich ergänzt und Vault-Aktualisierung ausgeschlossen:

```powershell
# Im Ordner v2-app; davor tatsächliche project-ref erneut exakt prüfen.
npx.cmd --no-install supabase db push --remote=xdldkdhzybggvtvkvedt --dry-run --skip-vault
```

Exit-Code 0, `dryRun: true`. Vorgesehen sind alle 24 lokalen SQL-Dateien, lückenlos und aufsteigend von `20261201000000` bis `20261201000023`. Kein Seed und keine separate `roles.sql` vorgesehen; Rollenoperationen innerhalb der Migrationen bleiben davon unberührt. Die CLI meldete „Initialising login role“ für ihre Verbindungsinitialisierung; keine Anwendungsmigration wurde ausgeführt.

Das ist eine **erfolgreiche Planung**, keine SQL-Ausführungs-, Ownership-, RLS- oder Cloud-Kompatibilitätsbestätigung.

## Explizite API-Rechte – Anpassungsbedarf vor tatsächlicher Migration

Die beobachteten Standardprivilegien unterscheiden sich von Annahmen der lokalen Entwicklung:

1. Für durch `postgres` erstellte öffentliche Funktionen lautet die **schemaspezifische** Default-ACL `{postgres=X/postgres}`. Eine Gegenprüfung ergab keinen globalen Default-ACL-Eintrag, aber den eingebauten PostgreSQL-Standard `{=X/postgres,postgres=X/postgres}`. Schema- und globale Rechte dürfen nicht gleichgesetzt werden: Ein tatsächlich fehlendes effektives EXECUTE ist damit **nicht nachgewiesen**, PUBLIC kann es bereits vermitteln. Migration 00 erstellt `health_os_v2_is_valid_timezone(text)` jedoch ohne explizites EXECUTE für `authenticated`; Constraints rufen diese Funktion auf, Migration 09 gewährt das Recht ausdrücklich nur der RPC-Rolle. **Zur verlangten Unabhängigkeit von Standardrechten ein explizites EXECUTE für authenticated ergänzen und testen.** Die öffentlichen API-RPCs haben ansonsten ausdrückliche authenticated-GRANTs; Triggerfunktionen benötigen keine öffentliche direkte Aufrufbarkeit.
2. Für durch `postgres` erstellte Tabellen enthält die beobachtete Default-ACL für authenticated `Dxtm` (TRUNCATE, REFERENCES, TRIGGER, MAINTAIN), obwohl automatische Daten-API-Freigabe deaktiviert ist. Migration 00 gewährt SELECT/INSERT/UPDATE auf profiles/user_settings, setzt die bisherigen authenticated-Rechte aber nicht vollständig zurück. Migration 01 entfernt DELETE, nicht TRUNCATE. **Vor Benutzerfreigabe überschüssige Rechte beider Tabellen vollständig entziehen und nur SELECT/INSERT/UPDATE wieder gezielt vergeben.** TRUNCATE wird nicht durch gewöhnliche RLS-Zeilenpolicies geschützt. Das bedeutet keinen nachgewiesenen offenen REST-TRUNCATE-Endpunkt, ist aber ein unnötiges Datenbankprivileg.
3. Die Routine-Tabellen setzen ihre Rechte bereits ausdrücklich zurück. Die neue Revisions-Tabelle tut dies ebenfalls. Die eigene RPC-Rolle hat gezielte Tabellen- und Funktionsrechte; ihre effektive Rechtekette und Membership nach Anwendung trotzdem prüfen.
4. Schema-USAGE auf public und EXECUTE auf auth.uid() sind tatsächlich vorhanden. Die Robustheit einer ergänzenden expliziten public-USAGE-Vergabe an authenticated ist im späteren Berechtigungspatch zu berücksichtigen. Keine Schema-CREATE- oder RLS-Bypassrechte an API-Anwender vergeben.

Diese Befunde sind **nur dokumentiert**. Keine zusätzliche Migration erstellt und keine Rechte geändert. Bestehende angewendete Migrationen nicht umschreiben. Nach gesonderter Freigabe einen kleinen vorwärtsgerichteten Berechtigungspatch lokal entwickeln, mit eingeschränkten Cloud-ähnlichen Defaults testen und vor jeglicher Benutzer-/App-Freigabe vollständig anwenden.

Weitere offene Ausführungspunkte: CREATE ROLE/temporäre Mitgliedschaften, SET ROLE und ALTER FUNCTION OWNER in 09–13, 15, 17 und 21; Rechte zum Anlegen des Auth-Triggers in 00; security_invoker-View und dynamische Funktions-Neudefinitionen. PostgreSQL 17 erfüllt die Versionsvoraussetzung für die View, beweist aber keine passenden Rechte. Bestehende Übernahmeschranken in 05/07/08 bleiben erhalten; keine historische Ereignisreihenfolge erfinden.

## Auth-Konfiguration

`config diff --remote=xdldkdhzybggvtvkvedt --output-format json` wurde ausschließlich lesend verarbeitet; nur Feldnamen und boolesche Werte wurden ausgegeben, keine SMTP-/OAuth-Geheimnisse oder vollständige Konfiguration gespeichert.

- Öffentliche Registrierung: Cloud-Wert `auth.enable_signup=false` unmittelbar im Vergleich bestätigt.
- Anonyme Anmeldung: lokale ausdrückliche Einstellung `enable_anonymous_sign_ins=false`; im CLI-Vergleich kein abweichender, maskierter oder als unmanaged markierter Wert. Dies spricht für Übereinstimmung, ist **kein separat ausgegebener direkter Cloud-Wert**. Vor Migration/Benutzerfreigabe im Dashboard ausdrücklich bestätigen.
- E-Mail-/Passwort-Anmeldung für bestehende Konten: mit diesem Vergleich **nicht direkt bestätigt**, im Dashboard manuell prüfen. Es wurden keine Anmeldung und keine Kontoanlage versucht.
- E-Mail-Bestätigung ist im Cloudprojekt laut Vergleich aktiviert. Die erlaubten Redirect-URLs sind noch nicht für die spätere Test-App eingerichtet. Kein `config push` ausführen: Die lokale Konfiguration erlaubt synthetische Registrierung und ist kein sicheres Cloud-Template.

## Nächste Freigabe und Grenzen

Vor tatsächlicher Migration: Projektkennung erneut prüfen, anonymen Login und E-Mail-Provider manuell bestätigen, Berechtigungspatch lokal vorbereiten und testen, Migrations-/Rollenrisiken berücksichtigen. Eine Freigabe muss das neue V2-Testprojekt eindeutig nennen. Benutzer erst nach angewendeten und geprüften Schutzregeln erstellen. Kein unqualifiziertes `db push`, kein Cloud-Reset und keine Übernahme lokaler Konten.

Es wurden keine Produktdateien oder Anwendungsmigrationen geändert. Die bestehenden lokalen Frontendtests wurden deshalb nicht erneut ausgeführt; die Cloud-Read-only-Abfragen und der Dry-Run sind die tatsächlich ausgeführten Prüfungen dieses Auftrags. Maßgebliche Anleitung: [CLOUD_DEPLOYMENT.md](CLOUD_DEPLOYMENT.md).
