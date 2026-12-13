# Vercel-Projektanlage ohne Deployment

**13.12.2026 – [verbindlicher Produktionswechsel](CLOUD_DEPLOYMENT.md) für V2 umgesetzt.** Entwicklung und synthetische Tests ausschließlich lokal. Das bestehende V2-Projekt ist für Produktion reserviert. Frühere Cloud-Testanleitungen sind historisch. Keine Freigabe für echte Daten.

**Aktueller Hostingstand vom 5. Dezember 2026:** Körpermodul erfolgreich mit Anwendungscommit `7a41ea7` bereitgestellt, Deployment `dpl_8epPGiAox3nDEMGMzHzp74J791jb` READY und der festen Domain zugewiesen. Cloud-Testmodus, ausschließlich V2, Withings inaktiv und automatische Git-Deployments weiterhin deaktiviert. Online-Abnahme und verbleibende Grenzen stehen in [CLOUD_TEST_DEPLOYMENT.md](CLOUD_TEST_DEPLOYMENT.md). Die nachstehenden früheren Anlage-/Deploymentstände sind historisch.

Stand: 2. Dezember 2026. Branch `health-os-v2`. Dieser Ablauf erstellt kein GitHub-Repository und verändert weder GitHub Pages noch main oder V1. Datenbank und Migrationen bleiben unberührt.

## Erstes Testdeployment ausdrücklich freigegeben – Durchführung

**Aktueller Stand:** Cloud-Testdeployment unter https://health-os-v2.vercel.app mit Anwendungscommit `7a5e962` erfolgreich. Der Nutzer bestätigt am 2. Dezember 2026 den manuellen Praxistest auf Windows-PC, iPhone und iPad. Die Infrastrukturphase für den synthetischen Cloud-Testbetrieb ist abgeschlossen; automatische Git-Deployments bleiben deaktiviert. Produktive Sicherheitsfreigabe, tatsächliche E-Mail-Zustellung, Datensicherung und Wiederherstellungsnachweis bleiben offen. Bericht: [CLOUD_TEST_DEPLOYMENT.md](CLOUD_TEST_DEPLOYMENT.md). Ältere Angaben unten sind historisch.

Der Nutzer hat Git-Verknüpfung, erforderlichen Commit/Push ausschließlich nach `health-os-v2` und das erste synthetische Cloud-Testdeployment freigegeben. Automatische Git-Deployments bleiben projektweit deaktiviert; zusätzlich setzt `v2-app/vercel.json` `git.deploymentEnabled=false`. Der erste Build wird nach korrekter Verknüpfung/Production-Branch-Prüfung ausdrücklich über Git-Quelle und vollständige Commit-SHA gestartet. Kein automatischer Build von main oder anderen Branches erforderlich.

Im erlaubten Supabase-V2-Projekt wurden ausschließlich `auth.site_url` und `auth.additional_redirect_urls` über einen isolierten Teilkonfigurationsvergleich geändert. Site URL: `https://health-os-v2.vercel.app`. Redirects exakt: `https://health-os-v2.vercel.app/passwort`, `http://127.0.0.1:5173/passwort`, `http://localhost:5173/passwort`. Keine Wildcards. Öffentliche und anonyme Registrierung bleiben deaktiviert, E-Mail-Anmeldung bleibt aktiviert. Nach Rücklesen keine Abweichung dieser Felder; die reguläre lokale Konfigurationsdatei wurde nicht verändert. Keine Datenbankschemaänderung. Ältere Aussagen über noch offene Auth-URLs unten sind historisch. Tatsächlicher Deployment-Commit und Online-QA werden nach Ausführung ergänzt.

## Tatsächlich vorbereitet

- Offizielle Vercel CLI `68.2.0` als exakt fixierte lokale Entwicklungsabhängigkeit installiert; Node-Anforderung `>=20`, lokal Node `26.13.1`. Keine globale Installation. Die aktuelle Vercel-Dokumentation bestätigt `26.x` als verfügbaren Hosting-Runtimezweig.
- Reguläre CLI-Anmeldung als `tabhealth` nach manuellem Login bestätigt; einziger zurückgelieferter Kontobereich `tab-f44a`, Tarif `hobby`. Keine Credential-Datei ausgelesen, kein Token in Chat oder Repository kopiert.
- Lesende Projektsuche im bestätigten Bereich: bisher kein Projekt `health-os-v2` vorhanden.
- GitHub-Pages-Quelle durch den Nutzer bestätigt: Deploy from a branch, `main`, `/ (root)`. Der frühere offene Bestätigungspunkt in GIT_DEPLOYMENT_REVIEW.md ist damit erledigt. Das bestehende GitHub-Repository gehört einem persönlichen Konto und ist öffentlich; kein neues Repository erforderlich.
- Prüfbare Anlageparameter: `v2-app/hosting/vercel-project-create.json`. Absichtlich **kein** `gitRepository`; `skipGitConnectDuringLink=true`. Separate Sperrkonfiguration: `v2-app/hosting/vercel-disable-git-deployments.json` mit `gitProviderOptions.createDeployments=disabled` für den offiziellen Update-Endpunkt.

## Tatsächlich angelegt und verifiziert

Nach ausdrücklicher Nutzerbestätigung wurde das unverbundene Projekt erfolgreich über die regulär angemeldete native CLI/API angelegt. Projekt-ID: `prj_62dyD1VjrSJbaStNpXm7MSYzFLOO`, Hobby-Bereich `tab-f44a`.

| Gespeicherte Einstellung      | Bestätigter Wert                                    |
| ----------------------------- | --------------------------------------------------- |
| Projektname                   | `health-os-v2`                                      |
| Root Directory                | `v2-app`                                            |
| Framework                     | `vite`                                              |
| Node.js                       | `26.x`                                              |
| Installation                  | `npm ci`                                            |
| Build                         | `npm run build`                                     |
| Output                        | `dist`                                              |
| Von Vercel zugewiesene Domain | `health-os-v2.vercel.app`, API-Wert `verified=true` |
| App-Origin                    | `https://health-os-v2.vercel.app`                   |
| Git-Verknüpfung               | Keine, `link` nicht gesetzt                         |
| Git-Deployment-Erzeugung      | `gitProviderOptions.createDeployments=disabled`     |
| Tatsächliche Deployments      | 0                                                   |

Die HTTPS-Adresse ist tatsächlich im Projekt zugewiesen, aber die Anwendung wurde noch nicht veröffentlicht. Keine erfolgreiche Seitenauslieferung, kein Hosting-Build und keine ausgelieferten Security-Header behauptet. Kein GitHub-Repository erstellt oder verknüpft; keine kostenpflichtige Aktivierung. Änderungen an V1, GitHub Pages und Supabase fanden nicht statt.

## Anmeldung und Kontobereich

Im Terminal:

```powershell
cd 'C:\Users\Anwender\Desktop\Health OS\Health-Dashboard\v2-app'
npx.cmd --no-install vercel login
npx.cmd --no-install vercel whoami
```

Nur den Browser-Login mit dem bestehenden Konto verwenden. Keine Tokens in Befehle oder Dateien kopieren. Die CLI verwaltet ihre eigene Anmeldung außerhalb des Repositorys. Nicht `vercel` ohne Unterbefehl ausführen: der Standardbefehl kann deployen. Kein `vercel pull` oder `env pull` nötig; die bestehenden lokalen Env-Dateien werden nicht überschrieben.

## Ausgeführter Anlageweg und spätere Nachvollziehbarkeit

Tatsächlich ausgeführt: `POST /v11/projects` mit der geprüften Anlage-Datei, danach `PATCH /v9/projects/{id}` für Node `26.x` und deaktivierte Git-Deployments. Account/Tarif und leere Projektsuche wurden vorher erneut bestätigt. Die folgenden gleichwertigen CLI-Befehle dokumentieren den Weg; **nicht nochmals ausführen**, weil das Projekt bereits existiert. Kein bestehendes Projekt überschreiben.

```powershell
# Ausschließlich nach Bestätigung; Ordner v2-app.
npx.cmd --no-install vercel api /v11/projects --method POST --input hosting/vercel-project-create.json --scope tab-f44a
npx.cmd --no-install vercel project update health-os-v2 --scope tab-f44a --node-version 26.x
npx.cmd --no-install vercel api /v9/projects/health-os-v2 --method PATCH --input hosting/vercel-disable-git-deployments.json --scope tab-f44a
```

Die zuerst angelegte Konfiguration lautet: Projekt `health-os-v2`, Vite, Root `v2-app`, Installation `npm ci`, Build `npm run build`, Ausgabe `dist`. Kein kostenpflichtiges Zusatzprodukt aktivieren. Vor einem späteren Deployment außerdem den Git-Commit-Autor mit dem Eigentümer des Hobby-Bereichs abgleichen; Vercel kann fremde Commit-Autoren im Hobby-Tarif ablehnen. Keine Identitäts- oder Tarifänderung automatisch vornehmen.

Danach ausschließlich lesend kontrolliert: Projektkennung und Kontobereich, sämtliche Buildparameter/Node-Version, `link` nicht gesetzt, Git-Deployments deaktiviert, Deploymentliste leer und tatsächlich zugewiesene Projektdomain. Vollständige rohe API-Antworten wurden nicht als Protokoll gespeichert. Nur benötigte Metadaten sind hier dokumentiert; die Adresse wurde aus der tatsächlichen Domainliste ermittelt.

## Git-Verknüpfung und Production Branch

Die CLI `project update` unterstützt tatsächlich `--git-branch health-os-v2`; `git connect` unterstützt die bestehende URL `https://github.com/TABhealth/Health-Dashboard.git`. Die Dokumentation gibt aber keine hinreichende Zusage, dass eine neue Git-Verknüpfung unter allen Bedingungen keinen initialen Deploymentauftrag anlegt. Eine nachträgliche Ignore-Command-Sperre wäre kein Nachweis, dass kein Deployment erzeugt wurde.

Deshalb zunächst **unverbunden bleiben**. Git-Verknüpfung und effektiver Production Branch sind in dieser sicheren Variante noch nicht abgeschlossen. Nach einer separaten Freigabe und geprüftem Zustand kann Codex die vorhandene Repository-URL verknüpfen, `health-os-v2` als Production Branch setzen und danach nochmals Repository, Branch und Deploymentliste lesen. Solange das Projekt unverbunden ist, existiert keine wirksame Git-Branch-Verknüpfung; keine erfolgreiche Branchkonfiguration behaupten. GitHub-Standardbranch und Pages bleiben immer `main`.

## Sechs gespeicherte und zurückgelesene Umgebungsvariablen

| Variable                        | Vorgesehener Wert                                               |
| ------------------------------- | --------------------------------------------------------------- |
| `VITE_APP_ENV`                  | `cloud-test`                                                    |
| `VITE_SUPABASE_URL`             | `https://xdldkdhzybggvtvkvedt.supabase.co`                      |
| `VITE_SUPABASE_PROJECT_REF`     | `xdldkdhzybggvtvkvedt`                                          |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Nur der öffentliche Publishable-Key des bestätigten V2-Projekts |
| `VITE_APP_ORIGIN`               | `https://health-os-v2.vercel.app`                               |
| `VITE_CLOUD_TEST_ACK`           | `synthetic-only`                                                |

Alle sechs Werte sind ausschließlich für den Hosting-Slot **Production** gespeichert (`type=encrypted`, Ziel `production`). Dies bezeichnet den Hosting-Slot des ersten Testdeployments, keine Freigabe für echte Daten. Keine Preview-/Development-Variablen angelegt. Kein lokales UI-Ausnahmeflag, kein Service-Role-/Secret-Key und kein CLI-Token hinterlegt. Der öffentliche Key wurde aus der vorhandenen ignorierten `.env.cloud-test.local` ausschließlich im Arbeitsspeicher übernommen; keine lokale Env-Datei verändert und kein Schlüsselwert protokolliert. Verschlüsselte Speicherung bei Vercel ändert nichts daran, dass Vite-Clientvariablen im späteren Browser-Bundle öffentlich sind.

Die erste Batch-Anfrage über die CLI wurde abgewiesen; danach lesend null Variablen bestätigt. Anschließend wurden sechs erfolgreiche Einzelaufrufe verwendet. Die Listen-Endpunkte gaben auch mit Entschlüsselungsparameter nur verschlüsselte Werte zurück; der anfängliche Vergleich scheiterte deshalb. Über den offiziellen Einzelabruf `GET /v1/projects/{id}/env/{envId}` wurden anschließend **alle sechs Werte vollständig im Arbeitsspeicher mit den Sollwerten verglichen**, einschließlich Ziel und Typ. Keine offene Abweichung. Die tatsächliche zurückgelesene Konfiguration besteht die vorhandene App-Konfigurationsvalidierung. API-Ziel und CSP bleiben auf das erlaubte V2-Projekt beschränkt; keine Supabase-Anfrage war nötig. Abschließend weiterhin null Deployments bestätigt.

Die später erforderlichen Supabase-Site-URL-/Recovery-Redirect-Einstellungen `<Origin>/passwort` bleiben offen; in diesem Auftrag keine Auth-Konfiguration verändern. Der erste Vercel-Build und tatsächliche HTTPS-/Header-/Routingtests benötigen eine gesonderte Deployment-Freigabe.

## Qualität und verbleibende Werkzeugbefunde

Die vertiefte Untersuchung aller 36 npm-Befunde, tatsächlich installierte Pakete, kritischer Archivbefund und sichere Abhilfemöglichkeiten stehen in [CLI_SECURITY_REVIEW.md](CLI_SECURITY_REVIEW.md). Keine Paketänderungen oder erzwungenen Updates in diesem Fortsetzungsauftrag.

`npm audit` meldet im gesamten Lockfile-Abhängigkeitsbaum 36 Befunde (15 moderat, 20 hoch, 1 kritisch bei `tar`) aus dem optionalen Vercel-CLI-Support-/Builder-Zweig. Der optionale `@vercel/cli-support` ist hier nicht installiert; `vercel --version` meldet die native CLI. `npm audit --omit=dev` meldet null Befunde für die produktiven Frontend-Abhängigkeiten. Das ist keine umfassende Entwarnung für den CLI-/Build-Werkzeugbaum oder andere Plattformen. Keine erzwungenen Fixes, ungeprüften Overrides oder automatischen Downgrades ausgeführt. Vor einem späteren vollständigen CLI-Deployment sind diese Befunde weiter einzuordnen. Reine native API-/Metadatenbefehle benötigen hier keinen Archivimport oder fremden Build.

Installationshinweis: npm meldete einen nicht in allowScripts freigegebenen esbuild-Postinstall. Keine globale Installations- oder Skriptfreigabe verändert. Tatsächlich bestanden nach Installation: 46 Frontend-/Unit-Tests, Typecheck, Lint, App-Formatprüfung, `git diff --check` und Produktions-Build. Die bekannte Bundle-Warnung bleibt (770,87 kB JavaScript, gzip 224,96 kB). `npm ls tar --all` bestätigt keinen installierten tar-Zweig; dessen Exit-Code 1 bei leerem Ergebnis ist kein fehlgeschlagener Anwendungstest. Keine Datenbank-, Cloud-RLS- oder Browsertests erneut ausgeführt, da keine Anwendungs- oder Datenbanklogik geändert wurde.

Offizielle Grundlagen: [CLI project](https://vercel.com/docs/cli/project), [CLI api](https://vercel.com/docs/cli/api), [Projektanlage](https://vercel.com/docs/rest-api/projects/create-a-new-project), [Projektänderung](https://vercel.com/docs/rest-api/projects/update-an-existing-project), [CLI Git-Verbindung](https://vercel.com/docs/cli/git), [CLI-Anmeldung](https://vercel.com/docs/cli/login), [Node-Versionen](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions), [Git-/Hobby-Regeln](https://vercel.com/docs/git).
