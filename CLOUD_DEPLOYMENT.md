# Health OS V2 – kontrollierter Produktionswechsel

**Produktionskonfiguration vom 13.12.2026.** Nur zwei Umgebungen. Entwicklung und sämtliche synthetischen Tests ausschließlich lokal. Das bisherige V2-Projekt bleibt bestehen und ist für die Produktion reserviert. Keine zusätzliche Cloud. Dieser Abschnitt ersetzt ältere Bereitstellungsanweisungen einschließlich historischer Testskripte.

**Umstellungsnachweis.** Live-IDs und Kontozuordnung mit der wiederhergestellten Testkopie abgeglichen. Die einzige geänderte Anwendungstabelle war der anonyme Minutenbegrenzer (drei ungültige Anfragen im letzten Testzeitfenster). Sicherungen vor und nach der Bereinigung erfolgreich isoliert wiederhergestellt. Ausschließlich A und B entfernt. Danach keine Benutzer, Sitzungen, Profile, Einstellungen, Routinen, Ernährungseinträge, privaten Dateien, Importmessungen oder offenen Importzugänge. 53 Migrationen erhalten. Signup und anonyme Anmeldung gesperrt, E-Mail-Anmeldung und TOTP aktiv. Lokale Weiterleitungen nur im lokalen Stack. Der aktuelle Stand enthält keine Freigabe für echte Messwerte. Die folgenden Umstellungsschritte dienen als Nachweis, keine erneute Bereinigung durchführen.

## Vor dem Wechsel

1. Freigabe einholen. Unmittelbar vorher Ziel Health OS, Frankfurt, `xdldkdhzybggvtvkvedt`, Branch health-os-v2 und aktuellen veröffentlichten Stand erneut abgleichen. Schreibpause vereinbaren. Keine Änderungen an V1 oder main.
2. Live zunächst nur lesend prüfen. Die isolierte Sicherung vom 12.12.2026 um 19:19 UTC enthält genau ein synthetisches Konto A und B nach dem Muster `synthetic-cloud-[ab]-<UUID>@example.test`, keine weiteren Konten und keine privaten Dateien. Gefunden wurden je zwei Profile/Einstellungen, neun Routinen mit neun Versionen, acht Instanzen, zwölf Statusereignisse, drei Ausnahmen und ein Ernährungseintrag. Keine Doppelzählung der Ausnahmensicht. Die Bereinigung in der temporären Wiederherstellung wurde zurückgerollt. Kein Live-Nachweis.
3. IDs der Live-Konten mit der verschlüsselten Kopie und Entstehung aus dem Testskript abgleichen. Kein Löschen allein nach E-Mail-Muster. Alle privaten Buckets, Fremdschlüssel, kontobezogenen Tabellen, aktiven Tokens und Sitzungen prüfen. Bei unklaren Besitzern, abweichendem Bestand, neuen Dateien oder unklarer Datenherkunft stoppen. Referenzdaten, Migrationen und Rollen erhalten.
4. Vor der Bereinigung `npm.cmd run backup` aus v2-app ausführen und isoliert wiederherstellen. Nach ausdrücklicher Freigabe nur die zwei bestätigten IDs abmelden, Importzugänge sperren, Auth-Konten einzeln administrativ entfernen und abhängige Daten nachprüfen. Kein Reset, TRUNCATE oder pauschales Löschen. Bei Teilfehler sofort stoppen. Leeren Anwendungsbestand erneut sichern. Frühere Testkopien nicht in den laufenden Betrieb zurückspielen.
5. Alte Testanmeldungen auf jedem Gerät abmelden. Ungesicherte Offline-Entwürfe prüfen, danach nur für die Health-OS-Domain alte Browserdaten und Service Worker entfernen. Bei aktiven JWTs deren Restlaufzeit abwarten. Öffentliches Signup und anonyme Anmeldung gesperrt lassen. TOTP, E-Mail-Zustellung, Site URL und ausschließlich benötigte Weiterleitungen prüfen. Für Produktion nur `https://health-os-v2.vercel.app/passwort` als zusätzlichen Recovery-Pfad, keine lokalen oder Wildcard-Ziele.

## Vercel nach Freigabe

Nur Projekt health-os-v2 im Bereich tab-f44a, bestehendes Repository TABhealth/Health-Dashboard. Automatische Git-Deployments aus. Nur Production-Slot, keine Preview-Schlüssel. Vite, Root v2-app, Node 26.x, npm ci, npm run build, dist. Entferne VITE_CLOUD_TEST_ACK und VITE_CLOUD_TEST_LOCAL_UI. Keine lokale Cloud-Umgebungsdatei verwenden.

| Variable | Wert |
|---|---|
| VITE_APP_ENV | production |
| VITE_PRODUCTION_ACK | health-os-v2 |
| VITE_APP_ORIGIN | https://health-os-v2.vercel.app |
| VITE_SUPABASE_PROJECT_REF | xdldkdhzybggvtvkvedt |
| VITE_SUPABASE_URL | https://xdldkdhzybggvtvkvedt.supabase.co |
| VITE_SUPABASE_PUBLISHABLE_KEY | Öffentlicher Publishable Key genau dieses Projekts, nur im Dashboard hinterlegen |

Die Bestätigung ist kein Geheimnis. Der Build akzeptiert nur die festgelegte Origin. Der Sitzungsname wechselt. Alte Bundles und abweichende Domains vor Produktionsstart sperren bzw. außer Betrieb nehmen. Keine neue Migration oder Änderung der Edge Function geplant. Nach dem Deployment Commit, Alias, HTTPS, CSP, geschützte Routen und tatsächliches API-Ziel prüfen. Keine Cloud-Testkonten. Erst danach [persönliche Einrichtung](HEALTH_AUTO_EXPORT.md#produktive-teilfreigabe). Keine echten Messungen vor separater Pilotfreigabe.

## Künftige Änderungen

- Entwicklung auf health-os-v2, nur lokaler Stack, `npm.cmd run dev`. Testkonten und Fixtures nur dort. Tests, lokale Migrationen und vollständige Regression vor Veröffentlichung. `npm.cmd run db:test` akzeptiert keine zusätzlichen Argumente. Cloud-Testskripte brechen ab. Kein Default-Reset oder produktiver Reset. Lokaler Neuaufbau ausschließlich nach separater Datenfreigabe und Zielprüfung gemäß LOCAL_QA.md.
- Die CLI-Verknüpfung bleibt für die Sicherung erhalten. Direkte Adminbefehle und Dashboard-Aktionen umgehen die Projektskripte. Keine CLI-Zugangsdaten in Entwicklungs- oder CI-Variablen. Keine freien Remote-SQL-Befehle, keine automatische Migration. Bei Änderungen zuerst explizite Zielprüfung, aktuelle Sicherung, Dry-Run und Prüfung der exakten Liste. Nur freigegebene Vorwärtsmigrationen. Bei Fehlern stoppen, keine automatische Rücksicherung.
- Veröffentlichung nur nach Freigabe auf exakt geprüftem Commit. Nachkontrolle lesend ohne synthetische Schreibtests. Bei Fehlern letzten produktionskompatiblen Stand einsetzen oder Zugriff pausieren. Keine Rückkehr zum Cloud-Testmodus. [Sicherung und Notfallverfahren](SECURITY_OPERATIONS.md).

## Historischer Cloud-Testbetrieb

**Cloud-Testinfrastruktur abgeschlossen:** https://health-os-v2.vercel.app, Anwendungscommit `7a5e962`. Zusätzlich zu den Online-Prüfungen bestätigt der Nutzer am 2. Dezember 2026 den erfolgreichen manuellen Praxistest auf Windows-PC, iPhone und iPad einschließlich Anmeldung, Darstellung, Routineverwaltung und geräteübergreifender Datensynchronisierung. Ausschließlich synthetischer Cloud-Testbetrieb; automatische Git-Deployments bleiben deaktiviert. Produktive Sicherheitsfreigabe, vollständige E-Mail-Zustellung sowie nachgewiesene Datensicherung und Wiederherstellung bleiben offen. Aktuelle Abnahme: [CLOUD_TEST_DEPLOYMENT.md](CLOUD_TEST_DEPLOYMENT.md); spätere optische Verbesserungen: [UI_BACKLOG.md](UI_BACKLOG.md). Die folgenden Phasenberichte sind historisch.
**CLI-Projekteinrichtung abgeschlossen:** Das bestätigte Projekt `health-os-v2` ist im Hobby-Bereich `tab-f44a` ohne Git-Verknüpfung angelegt. Die tatsächliche Domain ist `https://health-os-v2.vercel.app`; alle sechs Cloud-Test-Variablen sind für den Hosting-Slot Production gespeichert und durch Rücklesen verifiziert. Bestätigte Buildparameter, Node `26.x`, deaktivierte Git-Deployments und null Deployments. Die App ist noch nicht veröffentlicht. Aktueller Stand und offene Git-/Auth-Redirect-Schritte: [VERCEL_SETUP.md](VERCEL_SETUP.md). Sicherheitsbewertung der CLI: [CLI_SECURITY_REVIEW.md](CLI_SECURITY_REVIEW.md). Keine Änderung an Supabase oder V1.

**Git-/Vercel-Vorprüfung:** Exakte Einstellungen und Variablen sowie geprüfte Grenzen der Git-Historie und des V1-Pages-Schutzes stehen in [GIT_DEPLOYMENT_REVIEW.md](GIT_DEPLOYMENT_REVIEW.md). Cloud-Ziel ist nun zusätzlich im Client auf das freigegebene V2-Projekt beschränkt; die CSP enthält keine Supabase-Wildcard mehr. Kein Commit/Push/Deployment ausgeführt.

## Aktuell: Teil 2B.2 erfolgreich, Vercel noch nicht freigegeben

Alle 25 Migrationen sind im ausdrücklich erlaubten V2-Testprojekt `xdldkdhzybggvtvkvedt` angewendet. Schema-/Berechtigungsvergleich, reale Cloud-Sicherheits-/Serviceprüfungen mit zwei synthetischen Konten und ein echter lokaler React-/Chrome-Anmeldetest waren erfolgreich. Details und Testgrenzen: [CLOUD_PROJECT_REVIEW.md](CLOUD_PROJECT_REVIEW.md). Frühere Aussagen über eine noch ausstehende Migration unten dokumentieren die vorherigen Phasen.

### Lokal zwischen Datenbanken wechseln

Die bestehende `.env.local` wird weiterhin für die rein lokale Entwicklung verwendet. Die zusätzlich angelegte, von Git ignorierte `.env.cloud-test.local` überschreibt sie nur beim ausdrücklich gewählten Vite-Modus `cloud-test`. Dort sind `VITE_APP_ENV`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_PROJECT_REF`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_APP_ORIGIN`, `VITE_CLOUD_TEST_ACK` und `VITE_CLOUD_TEST_LOCAL_UI` gesetzt. Kein Admin-/Service-Role-Key gehört in diese Datei. Die konkrete öffentliche Key-Zuordnung wurde durch tatsächliche API-Anmeldung geprüft.

Im Ordner `v2-app` genau einen Server starten:

```powershell
# React lokal, Daten ebenfalls ausschließlich lokal:
npm.cmd run dev -- --host 127.0.0.1
# ODER React lokal, synthetische Daten im freigegebenen V2-Cloudprojekt:
npm.cmd run dev -- --mode cloud-test --host 127.0.0.1 --port 5173 --strictPort
```

Im Browser `http://127.0.0.1:5173` öffnen. Mit Strg+C stoppen, erst dann den anderen Modus starten. Die Auth-Speicherschlüssel unterscheiden lokale und Cloud-Sitzungen. Nicht gleichzeitig dieselbe Origin in mehreren Tabs für unterschiedliche Umgebungen verwenden. Beim manuellen Wechsel neu laden/anmelden.

Die Cloud-UI auf Loopback erfordert ausdrücklich `VITE_CLOUD_TEST_LOCAL_UI=synthetic-only` zusätzlich zu `VITE_CLOUD_TEST_ACK=synthetic-only`. Nur `http://127.0.0.1:5173` oder `http://localhost:5173` sind als HTTP-App-Origin erlaubt; die geöffnete Origin muss exakt dem konfigurierten Wert entsprechen. Die Cloud-Datenbankadresse erfordert weiterhin HTTPS. Für Vercel die lokale Ausnahme weglassen und die feste HTTPS-App-Origin verwenden. Produktiver App-Modus bleibt gesperrt. `npm run build` verwendet ohne `--mode cloud-test` weiterhin die lokale Konfiguration; ein späterer Hosting-Build braucht explizite Dashboard-Variablen und eine Deployment-Freigabe.

### Cloud-Prüfungen bewusst wiederholen

Das Werkzeug verändert ausschließlich synthetische Daten im genannten Projekt. Es erwartet null Benutzer zur ersten Einrichtung oder genau die beiden von ihm erzeugten synthetischen Konten. Bei unbekannten Konten stoppt es. Bei Wiederholung werden deren Zufallspasswörter administrativ ersetzt; weitere synthetische Routinen werden ergänzt. Ein zuvor manuell gesetztes Testpasswort wäre danach ungültig. Kein allgemeiner QA-/Reset-Befehl darf auf Cloud umgestellt werden.

```powershell
$env:HEALTH_OS_CLOUD_TEST_APPROVED='xdldkdhzybggvtvkvedt'
$env:HEALTH_OS_CLOUD_BROWSER_TEST='1'
try { node supabase/tests/cloud-security.mjs }
finally {
  Remove-Item Env:HEALTH_OS_CLOUD_TEST_APPROVED
  Remove-Item Env:HEALTH_OS_CLOUD_BROWSER_TEST
}
```

Die vorhandene CLI-Anmeldung muss administrative Kontoanlage/-verwaltung erlauben. Schlüssel werden intern ausschließlich im Arbeitsspeicher verarbeitet. Der optionale Browsertest benötigt Chrome unter dem im Skript angegebenen lokalen Installationspfad und einen freien Port 5173. Keine Screenshots, Traces oder Credential-Dateien werden angelegt.

### Vor der nächsten Freigabe manuell

1. Bericht prüfen; zum Anmelden ein synthetisches Passwort sicher administrativ setzen. Keine Zugangsdaten im Chat. Vorhandene `@example.test`-Konten sind für Passwortanmeldung, nicht für echten E-Mailempfang vorgesehen.
2. Endgültige Vercel-Testadresse festlegen und Site URL/Redirects im V2-Dashboard passend konfigurieren. Öffentliche und anonyme Registrierung bleiben deaktiviert. Keinen lokalen `config push` verwenden.
3. Online-Bereitstellung über Vercel ausdrücklich freigeben. Erst danach Hosting verbinden und deployen; anschließend SPA-Routing, Security-Header, Cloud-Recovery und Kontoisolation in der ausgelieferten App prüfen.

**Teil 2B.1:** Der Berechtigungspatch ist als 25. Migration lokal umgesetzt und mit restriktiven Defaults geprüft. Beim nächsten ausdrücklich freigegebenen Cloud-Lauf müssen sämtliche 25 Dateien einschließlich `20261202000000_explicit_application_permissions.sql` angewendet werden, bevor Benutzerzugriffe freigegeben werden. Cloud-Dry-Run für alle 25 bestanden, tatsächliche Migration noch nicht freigegeben. Bericht: [CLOUD_PROJECT_REVIEW.md](CLOUD_PROJECT_REVIEW.md).

**Aktualisierung Teil 2A:** Das ausdrücklich freigegebene V2-Testprojekt wurde verknüpft und lesend geprüft. Dry-Run plant 24 Migrationen, hat sie aber nicht angewendet. Überschüssige Tabellenrechte und nicht ausdrücklich abgesicherte Funktionsrechte sind vor einer tatsächlichen Migration zu bearbeiten; ein tatsächlicher Funktionsausfall ist nicht nachgewiesen. Bericht: [CLOUD_PROJECT_REVIEW.md](CLOUD_PROJECT_REVIEW.md). Frühere Aussagen „keine Cloud-Verbindung“ unten beschreiben ausschließlich den Vorbereitungsauftrag.

Stand: 2. Dezember 2026. **Vorbereitung, keine Cloud-Freigabe.** Es wurde kein Cloud-Projekt geöffnet, verknüpft oder verändert und kein Deployment ausgeführt. Nur synthetische Testkonten und Daten sind später vorgesehen. Eine produktive Umgebung für echte Gesundheitsdaten bleibt gesperrt.

## 1. Umgebungen verstehen

| Umgebung         | Konfiguration                                                                               | Daten und Sitzungen                                                              |
| ---------------- | ------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Lokal            | `VITE_APP_ENV=local`; nur `http://127.0.0.1:54321`                                          | Lokale synthetische Daten, eigener Sitzungsschlüssel                             |
| Cloud-Test       | ausdrücklich `cloud-test`, Projektkennung, HTTPS-URL, feste App-Origin und `synthetic-only` | Neues V2-Projekt, ausschließlich synthetische Daten; Sitzung je Projekt getrennt |
| Später produktiv | noch nicht verfügbar                                                                        | Modus `production` und andere Werte werden abgelehnt                             |

Ohne Modus bleibt aus Kompatibilitätsgründen ausschließlich die lokale Umgebung erlaubt. Eine lokale Konfiguration auf einer gehosteten Seite wird abgelehnt. Die bekannte öffentliche V1-Projektkennung ist als Sperreintrag hinterlegt; sie ist kein Zugangsschlüssel und wird nie als Ziel verwendet. Die richtige Auswahl eines neuen Projekts muss trotzdem unabhängig im Dashboard geprüft werden.

Der Sitzungsschlüssel enthält Umgebung und Projektkennung. Alte Sitzungen aus der bisherigen Konfiguration werden nicht übernommen; lokal ist einmaliges erneutes Anmelden erforderlich. Beim Wechsel der Umgebung Vite neu starten beziehungsweise neu bauen. Vite-Variablen sind im Browser-Bundle lesbar und niemals ein Geheimnisspeicher.

## 2. Was du selbst später im Supabase-Dashboard erledigst

Erst nach ausdrücklicher Freigabe zur Cloud-Verbindung:

1. Ein **neues, separates V2-Testprojekt** anlegen. Nicht das V1-Projekt verwenden. Namen eindeutig als synthetischen Testbetrieb kennzeichnen und eine angebotene EU-Datenbankregion auswählen. Projektname, Kennung und Region vor dem Fortfahren überprüfen. Die Region allein ersetzt keine Datenschutzprüfung.
2. Datenbankpasswort im Passwortmanager speichern, nicht im Repository oder im Chat. Projektkennung und öffentliche URL separat kontrollieren.
3. Unter Authentication die Option **Allow new users to sign up deaktivieren**. Die fehlende Registrierungsseite in React ist keine serverseitige Sperre. Nur administrativ angelegte Testkonten sollen sich anmelden können. [Offizielle Auth-Konfiguration](https://supabase.com/docs/guides/auth/general-configuration).
4. Noch keine Konten oder Daten importieren. Nach den geprüften Migrationen zwei neue, klar synthetische Benutzer manuell anlegen. E-Mail-Bestätigung und Passwortstatus bewusst prüfen. Für Wiederherstellung nur eigene Testpostfächer verwenden; keine echten Gesundheitsinformationen in E-Mails.
5. Später die **Site URL** auf die feste HTTPS-Testadresse setzen und exakt `https://YOUR_TEST_APP.vercel.app/passwort` als Redirect zulassen. Keine allgemeine Vercel-Wildcard. E-Mail-Vorlage auf korrekte Weiterleitung prüfen. E-Mail-Versand und eventuelle SMTP-Voraussetzungen müssen im Testprojekt tatsächlich getestet werden; lokale Mailpit-Ergebnisse beweisen keinen Cloud-Mailversand. [Redirect-Dokumentation](https://supabase.com/docs/guides/auth/redirect-urls).

## 3. Vercel vorbereiten – noch nicht deployen

Ein separates Vercel-Projekt verwenden. Bei einem Import kann Vercel bereits ein Deployment starten: Dies deshalb **erst nach Deployment-Freigabe** durchführen, nicht im Rahmen dieser Vorbereitung.

| Einstellung      | Wert                                                                                          |
| ---------------- | --------------------------------------------------------------------------------------------- |
| Root Directory   | `v2-app`                                                                                      |
| Framework        | Vite                                                                                          |
| Install Command  | `npm ci`                                                                                      |
| Build Command    | `npm run build`                                                                               |
| Output Directory | `dist` (relativ zu `v2-app`)                                                                  |
| Node-Version     | angebotene kompatible Version bewusst auswählen; Engine-Anforderung und lokale Tests beachten |

Für den ersten Test-Build Node **26.x** wählen. Die aktuelle offizielle Vercel-Dokumentation führt 26.x, 24.x und 22.x auf; die breite vorhandene Engine-Angabe kann auf Vercel ebenfalls die neueste unterstützte Hauptversion auswählen. Hier wurde mit Node 26.13.1 geprüft. Vercels tatsächliche Minor-/Patchversion und der Hosting-Build bleiben bis zum Deployment offen. Keine lokale Systeminstallation wurde geändert. [Unterstützte Vercel-Node-Versionen](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions).

`v2-app/vercel.json` bereitet SPA-Rewrites für direkte Unterseiten wie `/mein-tag` und `/passwort` vor. Die Header verhindern Framing und MIME-Sniffing, begrenzen Browserberechtigungen und Referrer und setzen CSP, HSTS und `no-store`. Die CSP erlaubt externe HTTPS-/WebSocket-Verbindungen ausschließlich zu `xdldkdhzybggvtvkvedt.supabase.co`. Inline-Styles sind wegen vorhandener React-/Chart-Styles erlaubt; Inline-Skripte nicht. Vercel-Header und HTTPS wurden hier nicht tatsächlich ausgeliefert oder überprüft. [Vite-SPA auf Vercel](https://vercel.com/docs/frameworks/frontend/vite), [Konfigurationsreferenz](https://vercel.com/docs/project-configuration/vercel-json).

Folgende Werte ausschließlich für das separate Vercel-Testprojekt setzen (Beispiel mit Platzhaltern, nicht unverändert nutzbar):

```text
VITE_APP_ENV=cloud-test
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_PROJECT_REF=YOUR_PROJECT_REF
VITE_SUPABASE_PUBLISHABLE_KEY=your-cloud-publishable-key
VITE_APP_ORIGIN=https://YOUR_TEST_APP.vercel.app
VITE_CLOUD_TEST_ACK=synthetic-only
```

Projektkennung ist die 20-stellige Kennung des ausdrücklich ausgewählten neuen Supabase-Projekts. URL und Kennung müssen übereinstimmen. `VITE_APP_ORIGIN` muss exakt der tatsächlich geöffneten HTTPS-Adresse entsprechen: wechselnde Preview-URLs sind dadurch bewusst gesperrt. Die Bezeichnung „Production“ im Vercel-Dashboard ist ein Hosting-Slot und **keine Freigabe für echte Daten**; auch dort wäre der App-Modus weiterhin `cloud-test`. Keine Variablen des V1-Projekts übernehmen. `.env.local` bleibt lokal ignoriert.

Nur einen veröffentlichbaren Schlüssel oder passenden öffentlichen `anon`-JWT verwenden. Secret-, Service-Role- und Datenbankschlüssel sind im Frontend verboten. JWT-Inhalte werden strukturell auf `anon` und Projektkennung geprüft; diese Prüfung ersetzt keine Signaturprüfung durch Supabase. Ein moderner Publishable-Key enthält keine von der App verifizierbare Projektkennung: seine Zuordnung muss im richtigen Dashboard kontrolliert und später gegen die API geprüft werden. [Offizielle Schlüsselbeschreibung](https://supabase.com/docs/guides/getting-started/api-keys).

## 4. Prüfung der 24 Migrationen – statisch, Cloud-Ausführung offen

Alle Dateien `20261201000000` bis `20261201000023` wurden anhand ihrer SQL-Abhängigkeiten geprüft. Sie enthalten keine Cloud-URL oder Verbindung zum V1-Projekt. Die lokal erfolgreiche Reihenfolge bleibt unverändert. **Eine erfolgreiche Anwendung im verwalteten Cloud-Projekt ist nicht nachgewiesen.** Keine vorhandene Migration wurde dafür umgeschrieben.

| Migrationen | Inhalt und Cloud-Prüfpunkt                                                                                                                                                                                                                                                                |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 00          | Profile/Einstellungen, Auth-Trigger und Backfill: `auth.users`, `auth.uid()`, Triggerrechte und tatsächlichen Funktionsbesitzer prüfen. Konten erst nach Migrationen anlegen.                                                                                                             |
| 01–03       | Explizite DELETE-/Funktionsrechte und atomare Einstellungen: effektive Rechte trotz Cloud-Standardprivilegien prüfen.                                                                                                                                                                     |
| 04–07       | Routinetabellen, RLS, FKs, Wochenbeginn und Versionsintegrität: vorhandene Instanzen stoppen Migration 05; vorhandene inkonsistente Versionen stoppen 07. Kein Datenimport.                                                                                                               |
| 08          | Statusrevisionen und transaktionale RPCs: vorhandene Statusereignisse führen bewusst zum Abbruch. Keine Reihenfolge erfinden.                                                                                                                                                             |
| 09–13       | **Besonderes Risiko:** `CREATE ROLE`, temporäre Rollenmitgliedschaft, `ALTER FUNCTION OWNER`, `SET LOCAL ROLE` und GRANT/REVOKE. Rechte der tatsächlichen Migrationsrolle und Ownership im Cloud-Testprojekt prüfen. Keine Superuserrechte oder Rechte von `supabase_admin` voraussetzen. |
| 14–18       | Ausnahmehistorie, RLS-gebundene Revisionen, Kalender-/Archivierungstrigger: weitere Eigentümerwechsel und Funktions-Neudefinition über `pg_get_functiondef`; effektive Definitionen und Rechte nach jedem Schritt prüfen.                                                                 |
| 19–23       | Atomare Anlage, lesender Snapshot, Wochenzielerfüllung und Mehrfachpause: Snapshot-Sicht benötigt `security_invoker` (PostgreSQL 15+); PostgreSQL-Version prüfen. Migration 21 ändert erneut Funktionsbesitz.                                                                             |

Für die Anwendung ist keine zusätzliche Extension in den Migrationen angelegt. UUID-, JSON-, Zeit- und Sperrfunktionen sind PostgreSQL-Funktionen; die Schema-Version und Verfügbarkeit im Ziel trotzdem prüfen. pgTAP ist eine **Testvoraussetzung**, nicht automatisch durch diese Migrationen installiert. Das Cloud-Testverfahren muss dies gesondert berücksichtigen. Zusammengesetzte, teilweise aufschiebbare Fremdschlüssel erhalten Nutzerbindung und Kontolöschung; beide Fälle erneut testen.

Managed Supabase vergibt keinen allgemeinen Superuserzugang; bestimmte administrative Operationen sind eingeschränkt. Die temporären Rollenwechsel der Migrationen sind deshalb ein offener Ausführungspunkt, kein bestätigter Fehler und keine bestätigte Kompatibilität. Bei Rollen-/Ownership-Fehlern stoppen und eine gezielte vorwärtsgerichtete Korrektur vorbereiten; niemals pauschal RLS oder Sicherheitssperren entfernen. [Supabase-Rollen](https://supabase.com/docs/guides/database/postgres/roles), [Superuser-Einschränkungen](https://supabase.com/docs/guides/database/postgres/roles-superuser).

`supabase/config.jsonc` konfiguriert den lokalen Stack. Lokale Registrierung, Mailpit und Redirects werden dadurch nicht automatisch sicher im Cloud-Projekt eingerichtet. Die bestehenden Integrationstests sind ausdrücklich auf Loopback und lokale synthetische Registrierung begrenzt. Sie dürfen nicht einfach mit Cloud-Schlüsseln umgebogen werden; ein gesondert freigegebener Cloud-Testlauf muss administrativ vorbereitete synthetische Konten und ein explizit geprüftes Ziel verwenden.

## 5. Was Codex später nach ausdrücklicher Freigabe ausführen kann

1. Projektkennung und leeres V2-Zielschema vor jeder Mutation unabhängig prüfen; V1 ausschließen. Nur den freigegebenen Cloud-Testzugang verwenden.
2. Migrationen in der dokumentierten Reihenfolge unter der passenden Migrationsrolle anwenden und nach jeder Phase Schema, Eigentümer, Rollen, RLS und effektive ACLs prüfen. Nicht mit einem Browser-Client oder Publishable-Key migrieren.
3. Typen mit dem tatsächlichen Cloud-Testschema vergleichen; RLS-/RPC-Tests mit zwei Benutzeridentitäten und anonymen Aufrufen durchführen. Privilegierte Zugänge ausschließlich für die nötige Administration verwenden, nie als Ersatz für RLS-Tests.
4. Nach separater Deployment-Freigabe Vercel bauen/deployen; keine lokalen Testdaten, Auth-Exporte oder Zugangsdaten übertragen.

Diese Schritte sind hier nur dokumentiert. Kein `supabase link`, Cloud-Push, Remote-Reset oder Deployment wurde ausgeführt.

## 6. Vor und nach einer späteren Bereitstellung

In diesem Vorbereitungsauftrag tatsächlich lokal ausgeführt und bestanden: 132 Datenbank-/RLS-Tests, 45 Frontend-/Unit-Tests (einschließlich neuer Konfigurationsfälle), Routine-Paralleltests, Service-Integration, Auth-/API-Integration, vollständige lokale Passwort-Wiederherstellung und der bestehende Routine-Browserablauf. Formatprüfung, Typecheck, Lint und Produktions-Build bestanden ebenfalls. Die bisherige Bundle-Größenwarnung bleibt. Es wurden weder ein Cloud-Build noch Cloud-Authentifizierung, Cloud-RLS oder die tatsächliche Auslieferung der Vercel-Header getestet. Kein lokaler Reset war erforderlich.

Vorher lokal: Formatierung, Typecheck, Lint, Build, Unit-/UI-Tests sowie lokale Datenbank-, Parallel-, Service-, Auth-/API- und Wiederherstellungstests. Der lokale Neuaufbau ist in `LOCAL_QA.md` beschrieben. Für Hosting-Variablen ist ein neuer Build erforderlich; ein bereits gebautes Bundle wechselt sein Projekt nicht nachträglich.

Nachher ausschließlich synthetisch prüfen: direkte Aufrufe von `/login`, `/mein-tag`, `/routinen`, `/wochenplan` und `/passwort`; statische Assets; tatsächliche Security-Header; erlaubte HTTPS-Origin; fehlende Sitzung; Anmeldung/Abmeldung; Wiederherstellung mit tatsächlicher E-Mail; abgelaufene/verbrauchte Links; Kontoanlage nur administrativ; direkte Signup-API abgewiesen; fremde und anonyme Datenzugriffe; gesperrte Direktoperationen; Multi-Geräte-Konflikte und Nutzerwechsel. Zwei Geräte dürfen keine Daten des anderen Kontos zeigen. CSP-Verletzungen und Browserkonsole prüfen, ohne Tokens zu protokollieren.

**Abbrechen** bei falschem Projekt, vorhandenen unbekannten Daten, unsicherem Schlüssel, Rollen-/Migrationsfehler, fehlendem RLS, erfolgreichem Fremdzugriff, offenem Signup, falscher Weiterleitung oder Echtdaten. Fehlgeschlagene Migrationen nicht blind wiederholen; Transaktions-/Migrationshistorie prüfen. Die lokale Docker-Portfreigabe bleibt ein lokales Echtdatenrisiko und wird durch Cloud-Vorbereitung nicht behoben.

Nächster manueller Schritt: diese Anleitung prüfen und danach die Cloud-Verbindung zum **neuen V2-Testprojekt** ausdrücklich freigeben. Ein Hosting-Import oder eine Projektverknüpfung erfolgt vorher nicht.
