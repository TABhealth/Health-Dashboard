# GitHub-Zwischenstand und Vercel-Vorprüfung

**Aktueller Ausführungsstand:** Der manuelle Push von `6ac3a2f` wurde bestätigt. Das erste Cloud-Testdeployment ist nach gezielter CSP-Korrektur mit Anwendungscommit `7a5e962` veröffentlicht. Automatische Git-Deployments bleiben deaktiviert; main und GitHub Pages unverändert. Tatsächliche Online-Tests und verbleibende Grenzen: [CLOUD_TEST_DEPLOYMENT.md](CLOUD_TEST_DEPLOYMENT.md). Die folgende Vorprüfung beschreibt den historischen Vorbereitungsstand.

Stand: 2. Dezember 2026. Nur Vorbereitung; kein Staging, Commit, Push, Merge, Deployment oder Datenbankschreibzugriff.

## Git und Geheimnisprüfung

- Aktiver Branch `health-os-v2`. Vorhandene Änderungen aus den Cloud-Vorbereitungsphasen bleiben erhalten; kein Branchwechsel und kein Indexeintrag vorgenommen. V1-Dateien `index.html` und `supabase-sync.js` unterscheiden sich nicht vom lokal vorhandenen `origin/main`.
- Alle 111 bereits versionierten Dateien und sämtliche nicht ignorierten neuen Dateien wurden im Arbeitsstand geprüft. Zusätzlich 41 lokal erreichbare Commits mit 235 unterschiedlichen historischen Datei-Blobs aller vorhandenen Referenzen; Repository ist nicht flach geklont. Prüfung auf Schlüssel-/Tokenmuster, JWT-Rollen, private Schlüssel, Datenbank-URLs mit Passwort, wörtliche Zugangsdaten und E-Mail-Adressen. Verdachtsstellen wurden ohne Ausgabe ihrer Werte eingeordnet.
- Keine geheimen API-/Service-Role-Schlüssel, privaten Schlüssel, echten Sitzungstokens oder tatsächlichen Kontopasswörter in den geprüften Dateiinhalten gefunden. Treffer: öffentliche Publishable-Keys der unveränderten V1, ein historischer öffentlicher Key in `.env.example`, synthetische Mock-Passwörter sowie auskommentierte E-Mail-Platzhalter der lokalen Supabase-Konfiguration. Aktuelle `.env.example` enthält ausschließlich Platzhalter. Aktuelle Tests verwenden synthetische Adressen/IDs oder zur Laufzeit erzeugte Daten; keine persistierten Cloud-Testkontopasswörter oder Kontoexporte gefunden.
- Keine vollständige Garantie gegen jedes unbekannte Geheimnisformat. Nicht erfasst sind nicht erreichbare/gelöschte Git-Objekte, nicht lokal vorhandene Remote-Referenzen sowie separate GitHub-Artefakte/Serverprotokolle. Git-Autorenmetadaten sind keine Testdatensätze und wurden nicht als Geheimnisse umgeschrieben. Keine Historienbereinigung vorgenommen.
- `.env.local`, `.env.cloud-test.local`, die versehentliche `.env copy.example`, CLI-Zustand `.temp`/`.supabase`, Dependencies, Buildausgaben, Screenshots und Logs sind ignoriert und nicht getrackt. Zusätzliche Ignorierregeln schützen `.vercel`, `.tmp`, temporäre Dateien, TypeScript-Buildinfos, Playwright-Berichte/-Authdaten, übliche Storage-State-Dateien und HAR-Dateien. Keine tatsächlichen Browser-/CLI-Artefakte zur Aufnahme vorgesehen. Nur die ausdrücklich erlaubte `.env.example` wird versioniert.

## Vercel: exakte geplante Einstellungen

| Einstellung                                     | Wert                                                             |
| ----------------------------------------------- | ---------------------------------------------------------------- |
| Projekt                                         | Neues separates V2-Testprojekt; kein V1-Hostingprojekt ändern    |
| Repository                                      | `TABhealth/Health-Dashboard`                                     |
| Zu deployender Git-Branch                       | `health-os-v2`, ausdrücklich auswählen; kein Merge nach main     |
| Branch Tracking für den dauerhaften V2-Testslot | `health-os-v2` im separaten Vercel-Projekt                       |
| Root Directory                                  | `v2-app`                                                         |
| Framework                                       | Vite                                                             |
| Install Command                                 | `npm ci`                                                         |
| Build Command                                   | `npm run build`                                                  |
| Output Directory                                | `dist`, relativ zu `v2-app`                                      |
| Node.js                                         | `26.x`, lokal geprüft mit `26.13.1`                              |
| Konfigurationsdatei                             | `v2-app/vercel.json`                                             |
| SPA-Rewrite                                     | `/(.*)` → `/index.html`, entsprechend offizieller Vite-Anleitung |

Root Directory und Branch Tracking werden im Dashboard gesetzt, nicht durch `vercel.json`. Das Vercel-Projekt darf erst nach gesonderter Deployment-Freigabe importiert/verbunden werden. Laut aktueller Vercel-Dokumentation ist das erste Deployment eines neuen Projekts immer im Hosting-Slot **Production**; das ist keine Freigabe für echte Daten. Die sechs Variablen deshalb auch für diesen Slot setzen; App-Modus bleibt `cloud-test`. Bei späteren Previews entsprechende Variablen und eine stabile exakt passende Origin verwenden. Wechselnde Vorschau-URLs sind durch die Origin-Prüfung gesperrt.

### Sechs benötigte Frontend-Variablen

Direkt aus `src/main.tsx`, `src/lib/environment.ts` und dem Recovery-Aufruf in `src/pages/LoginPage.tsx` abgeleitet:

| Variable                        | Wert für Vercel                                                                                                     |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `VITE_APP_ENV`                  | `cloud-test`                                                                                                        |
| `VITE_SUPABASE_URL`             | `https://xdldkdhzybggvtvkvedt.supabase.co`                                                                          |
| `VITE_SUPABASE_PROJECT_REF`     | `xdldkdhzybggvtvkvedt`                                                                                              |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Öffentlicher Publishable-Key genau dieses Projekts; Wert ausschließlich im Vercel-Dashboard eintragen               |
| `VITE_APP_ORIGIN`               | Endgültige feste `https://…vercel.app`-Origin oder eigene HTTPS-Domain, **ohne abschließenden Slash und ohne Pfad** |
| `VITE_CLOUD_TEST_ACK`           | `synthetic-only`                                                                                                    |

Die endgültige Hosting-Origin ist noch nicht bekannt und bleibt der einzige noch zu bestimmende Adresswert. `VITE_CLOUD_TEST_LOCAL_UI` im Hosting **nicht setzen**. Keine Secret-/Service-Role-Schlüssel, CLI-Token, Datenbankpasswörter oder `HEALTH_OS_CLOUD_TEST_APPROVED` in Vercel eintragen. Vite-Variablen sind öffentlich im Bundle. In Supabase später Site URL auf dieselbe Origin und erlaubten Recovery-Redirect exakt auf `<Origin>/passwort` setzen; keine Änderung an Auth-Konfiguration in diesem Auftrag. Die ignorierten lokalen Env-Dateien werden nicht gepusht; Vercel braucht die Variablen im Dashboard.

### Sicherheitsheader und V2-Bindung

Vorhanden: HSTS (`max-age=31536000`), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, deaktivierte Kamera/Mikrofon/Geolocation, `Cache-Control: no-store` und CSP. CSP beschränkt Skripte und Fonts auf eigene Assets, verbietet Objekte/Framing und erlaubt externe API-/WebSocket-Verbindungen nur zum bestätigten V2-Supabasehost. Inline-Styles bleiben für bestehende Komponenten erlaubt; Inline-Skripte bleiben gesperrt.

Gezielte Korrektur dieser Prüfung: Cloud-Konfiguration akzeptiert nun ausschließlich die öffentliche erlaubte V2-Kennung; ein anderes zusammenpassendes URL-/Kennungspaar wird ebenfalls abgewiesen. Fehlkonfiguration erzeugt eine Fehlerseite vor Clientanlage, statt eine fremde Datenbank zu kontaktieren. V1, Produktivmodus und geheime Schlüssel bleiben gesperrt; lokale Entwicklung bleibt möglich. Die CSP-Wildcards wurden entfernt. Die Prüfung des Publishable-Key-Formats beweist allein keine Projektzuordnung; ein falscher Key am festen V2-Endpunkt führt zu API-Fehlern und keinem Wechsel auf ein anderes Projekt.

## Schutz des V1-GitHub-Pages-Deployments

Öffentlich lesend bestätigt: Standardbranch `main`, aktiver dynamischer Pages-Workflow und die letzten fünf Pages-Läufe erfolgreich jeweils auf `main`. Keine eigene Pages-Workflowdatei im lokalen V2-Branch oder den lokal vorhandenen main-Referenzen. V1-Dateien unverändert; ein Push nur nach `health-os-v2` ändert main nicht.

Die exakte aktuelle Einstellung unter **Repository → Settings → Pages → Build and deployment** ist öffentlich nicht abrufbar (HTTP 404). Deshalb keine uneingeschränkte Zusage, dass ein künftiger Push niemals Pages auslöst. Vor Push manuell bestätigen: Quelle weiterhin `main` und der bestehende Ordner (voraussichtlich `/ (root)`), nicht `health-os-v2`; bei Actions-basierter Quelle die Trigger/Checkout-Referenz auf V1 prüfen. Keine Pages-Einstellung ändern. Die bisherige Laufhistorie spricht für die erwartete Trennung, ersetzt diese Bestätigung aber nicht.

Die automatische Freigabeprüfung hat das Auslesen vorhandener GitHub-Credentials aus dem lokalen Credential-Store für eine authentifizierte Pages-Abfrage abgelehnt. Kein Credential ausgelesen und keine Umgehung versucht; stattdessen wurden ausschließlich öffentliche Repository-/Workflow-Metadaten gelesen. Für eine solche authentifizierte Prüfung wäre eine gesonderte Freigabe erforderlich; alternativ die Pages-Quelle manuell bestätigen. Keine Passwörter oder Tokens im Chat senden.

## Tatsächlich ausgeführte Abschlussprüfungen

- 46 Frontend-/Unit-Tests bestanden, einschließlich neuer Ablehnung eines anderen Cloudprojekts; Typecheck, Lint, App-Formatprüfung und normaler Produktions-Build bestanden.
- Zusätzlicher normaler `npm run build` mit ausdrücklich gesetzten öffentlichen V2-Cloudvariablen und synthetischer HTTPS-App-Origin `https://cloud-test.example.invalid` bestanden. Keine lokale Env-Datei überschrieben. Das prüft den Build mit Hosting-ähnlicher Konfiguration, keine tatsächliche Vercel-Auslieferung oder Anmeldung an einer veröffentlichten Seite.
- Cloudkonfiguriertes JavaScript-Bundle: 770,96 kB, gzip 224,99 kB. Bekannte Warnung über 500 kB bleibt; kein Buildfehler und keine Optimierung in diesem Auftrag.
- `git diff --check` bestanden. Keine Datenbank-, Cloud-RLS- oder Browserabläufe erneut ausgeführt: keine Änderung dieser Funktionen und keine Datenbankänderung. Header-Auslieferung, Vercel-Buildsystem, SPA-Unterseiten auf dem Hosting und echte HTTPS-Recovery-Links bleiben nach einer späteren Deployment-Freigabe zu prüfen.

Nächster sicherer Schritt: Pages-Quelle manuell bestätigen, feste V2-Test-Origin festlegen und den vorbereiteten Git-Zwischenstand prüfen. Commit/Push und tatsächliches Deployment benötigen weiterhin einen ausdrücklichen Auftrag.

Offizielle Grundlagen: [Vite-SPA-Rewrite](https://vercel.com/docs/frameworks/frontend/vite), [Vercel-Konfiguration](https://vercel.com/docs/project-configuration/vercel-json), [Node-Versionen](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions), [Git-Branch-Zuordnung](https://vercel.com/docs/git), [erstes Deployment und Umgebungen](https://vercel.com/docs/deployments/environments), [GitHub-Pages-Quelle](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).
