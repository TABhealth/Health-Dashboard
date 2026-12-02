# Sicherheitsbewertung der Vercel CLI

Stand: 2. Dezember 2026, installierte offizielle CLI `68.2.0`, Windows x64, Node `26.13.1`. Nur lesende Untersuchungen; keine Updates, Overrides, Skriptfreigaben, Archivtests oder Exploit-Ausführungen vorgenommen.

## Tatsächliche Befunde

| Prüfung                                                 | Ergebnis                                                                                  |
| ------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Vollständiges `npm audit`                               | 36 betroffene Paketnamen: 15 moderat, 20 hoch, 1 kritisch                                 |
| `npm audit --omit=dev`                                  | 0 Befunde                                                                                 |
| `npm audit --omit=optional`                             | 0 Befunde                                                                                 |
| Tatsächlich installiert unter den 36 gemeldeten Paketen | Nur `vercel`; dort ausschließlich weitergereichter Befund, kein eigenes direktes Advisory |
| Weitere 35 gemeldete Pakete                             | Alle betreffenden `package.json`-Pfade fehlen im aktuellen node_modules                   |
| Native CLI                                              | `vercel --version` meldet `68.2.0 (native)`                                               |

36 ist die Zahl betroffener Paketnamen, nicht die Zahl voneinander unabhängiger Sicherheitslücken. Zehn Pakete enthalten eigene Advisory-Einträge; 26 weitere erben Befunde über Abhängigkeiten. Manche Basispakete enthalten mehrere Advisories und verschachtelte Versionen. Das Lockfile enthält den optionalen Support-/Builder-Baum auch dann, wenn er auf diesem Betriebssystem nicht installiert wird.

Der tatsächlich installierte offizielle Launcher `node_modules/vercel/dist/vc.js` wählt für Windows x64 die native Binärdatei. Die Paketmetadaten von `@vercel/cli-support` erlauben ausdrücklich andere Betriebssysteme (unter anderem FreeBSD/AIX), nicht Windows, Linux oder macOS. Auf den unterstützten nativen Plattformen sieht der Launcher keinen automatischen JS-Support-Fallback vor. Das bestätigt die geringe aktuelle Relevanz **dieser npm-JS-Paketpfade** für die ausgeführten nativen API-Aufrufe. Es ist keine Sicherheitsprüfung der nativen Binärdatei oder sämtlicher ihrer intern gebündelten Komponenten. Der tatsächliche spätere Vercel-Build wurde nicht ausgeführt und bleibt separat zu prüfen.

## Basispakete mit eigenen Advisories

Alle hier aufgeführten Paketpfade sind aktuell nicht installiert. Angaben sind die Lockfile-Versionen und die npm-Gesamteinstufung je Paketname, nicht die Behauptung, dass jede einzelne Version von jedem Advisory betroffen ist.

| Paket             | Versionen im Lockfile | Einstufung | Relevante Problemklasse laut Advisories                                     |
| ----------------- | --------------------- | ---------- | --------------------------------------------------------------------------- |
| `tar`             | 7.5.11, 7.5.22        | kritisch   | Ressourcenerschöpfung beim Entpacken; weitere Parser-/Symlink-/Pfadprobleme |
| `undici`          | 5.28.4, 5.29.0        | hoch       | HTTP-/WebSocket-/TLS-Verarbeitung, Header und Ressourcenlimits              |
| `@fastify/busboy` | 2.1.1                 | hoch       | Multipart-Verarbeitung, DoS und Header-Injection                            |
| `js-yaml`         | 4.1.1                 | hoch       | CPU-Erschöpfung bei bestimmten YAML-Strukturen                              |
| `minimatch`       | 10.1.1, 10.2.6        | hoch       | Musterverarbeitung und reguläre Ausdrücke                                   |
| `path-to-regexp`  | 6.1.0, 8.3.0          | hoch       | Aufwendige reguläre Ausdrücke bei bestimmten Routenmustern                  |
| `smol-toml`       | 1.5.2                 | hoch       | Aufwendige Verarbeitung manipulierter TOML-Dateien                          |
| `zod`             | 4.1.11                | hoch       | Speichererschöpfung bei übergroßen Sammlungen                               |
| `ajv`             | 8.6.3                 | moderat    | ReDoS bei Verwendung der `$data`-Option                                     |
| `glob`            | 13.0.7                | moderat    | Fehlendes Expansionslimit für bestimmte Ignore-Muster                       |

Die 26 weitergereichten Paketbefunde: `vercel`, `@vercel/backends`, `@vercel/blob`, `@vercel/cervel`, `@vercel/cli-config`, `@vercel/cli-support`, `@vercel/container`, `@vercel/elysia`, `@vercel/express`, `@vercel/fastify`, `@vercel/fun`, `@vercel/h3`, `@vercel/hono`, `@vercel/hydrogen`, `@vercel/koa`, `@vercel/nestjs`, `@vercel/next`, `@vercel/node`, `@vercel/oidc`, `@vercel/python`, `@vercel/python-analysis`, `@vercel/redwood`, `@vercel/remix-builder`, `@vercel/rust`, `@vercel/static-build`, `@vercel/static-config`. Auch diese Builder werden von der statischen React-Anwendung nicht importiert.

## Kritischer tar-Befund

Der kritische Eintrag ist [GHSA-23hp-3jrh-7fpw / CVE-2026-59873](https://github.com/isaacs/node-tar/security/advisories/GHSA-23hp-3jrh-7fpw). Laut Maintainer betrifft er Versionen bis einschließlich 7.5.18; für dieses konkrete Problem ist 7.5.19 korrigiert. Manipulierte komprimierte Archive können beim Entpacken unverhältnismäßig viel Plattenplatz und CPU verbrauchen. Das ist ein Werkzeug-/Archivverarbeitungsrisiko, kein durch diese Meldung belegter Zugriff auf Supabase-Daten.

Im Lockfile führt insbesondere die optionale `@vercel/container`-Abhängigkeit mit festem `tar=7.5.11` in den betroffenen Bereich; zusätzlich verlangt `@mapbox/node-pre-gyp` `^7.4.0`. `@vercel/fun` verlangt separat `tar=7.5.22`. Diese neuere Kopie liegt außerhalb des genannten kritischen Versionsbereichs, wird aber wegen anderer tar-Advisories nicht pauschal als sicher bewertet. Keine der beiden Kopien ist hier installiert. Die ausgeführten nativen Projekt-/Env-API-Befehle haben keine fremden Archive an diese fehlenden JS-Pakete übergeben. Deshalb ist für diese konkrete Einrichtung kein aktiver Ausnutzungspfad dieses tar-Befunds nachgewiesen. Das rechtfertigt keine pauschale Entwarnung für alternative Plattformen oder spätere Support-/Builder-Nutzung.

## Sichere Abhilfe und Entscheidung

1. **Jetzt:** Exakt fixierte native CLI beibehalten, nur die freigegebenen Metadaten-/Konfigurationsbefehle verwenden. Keinen unbekannten JS-Support-Zweig manuell nachinstallieren, keine fremden Archive verarbeiten. Befunde nicht durch Abschalten des Audits verstecken. Keine Änderung der geprüften App-Abhängigkeiten nötig.
2. **Bevorzugt bei verfügbarer Herstellerkorrektur:** Eine offizielle CLI-Version mit bereinigtem optionalem Abhängigkeitsbaum gezielt prüfen und erst nach normaler Kompatibilitäts-/Regressionstestung übernehmen. Die Registry meldete bei dieser Prüfung weiterhin `68.2.0` als aktuelle CLI-Version; kein neuerer Fix wurde behauptet.
3. **Werkzeuge von der Anwendung trennen:** Für einen späteren kleinen Folgeauftrag ist ein eigenes lokales Werkzeugpaket sinnvoll. Dann benötigt `npm ci` der React-Anwendung die Verwaltungs-CLI nicht. Dies verkleinert die Build-Abhängigkeiten, repariert aber nicht automatisch verwundbare Pakete innerhalb des getrennten Werkzeugs. Nicht in diesem Auftrag umgesetzt.
4. **Kein blindes npm-Autofix:** npm schlägt `vercel@65.2.0` als SemVer-Major-Änderung vor. Gelesene Registry-Metadaten zeigen dort einen anderen, älteren Baum mit vielen direkten JS-/Builder-Abhängigkeiten, darunter undici 5.29.0, smol-toml 1.5.2 und zod 4.1.11. Ein solcher Downgrade ist kein bestätigter sicherer Fix und könnte die aktuelle CLI-Bedienung verändern. Nicht durchgeführt.
5. **Keine pauschalen Overrides:** Ein tar-Override auf 7.5.19 würde nur den genannten kritischen Eintrag adressieren, nicht alle weiteren Advisories. Die Registry meldete tar 8.0.5 als aktuelle Version mit Node-Anforderung >=22; ein Sprung über die Hauptversion und das Übergehen fest fixierter Builder-Abhängigkeiten benötigen eigene Kompatibilitätstests. Ein Override löst außerdem die übrigen neun Basispakete nicht. Nicht durchgeführt.

Produktive Frontend-Abhängigkeiten melden in den ausgeführten npm-Prüfungen null bekannte Befunde; RLS und Schlüsselbehandlung werden dadurch weder ersetzt noch verändert. Vor Freigabe eines späteren Deployments den Audit-Stand und die tatsächlich verwendete Build-Umgebung erneut prüfen. Keine Vermutung als erfolgreiche Reparatur oder allgemeine Sicherheitsgarantie ausgeben.
