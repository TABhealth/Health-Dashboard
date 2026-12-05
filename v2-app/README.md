# Health OS 2027 – V2

## Modul 1.3.3a: offizieller Demo-Adapter vorbereitet, nicht aktiviert

Der lokale OAuth-Mock ist vom Nutzer manuell abgenommen. Ein separater, inaktiver Protokolladapter verwendet in Tests ausschließlich synthetische Antworten und den vorhandenen Messwert-Mapper. Keine neuen Variablen in `.env.local` setzen, keinen Cloud-Schalter aktivieren. Aktuelle Registrierungswerte, notwendige Freigaben, bekannte Vertragsgrenzen und Prüfstand: [withings-official-demo.md](docs/withings-official-demo.md). Lokale Bedienung bleibt unverändert.

## Modul 1.3.3: lokaler OAuth-Mock

`npm.cmd run dev:oauth` startet den lokalen Mock und die Edge Function. React separat mit `npm.cmd run dev -- --host 127.0.0.1` starten, synthetisch anmelden und unter Einstellungen „Mock verknüpfen“ wählen. Beide Prozesse mit Strg+C stoppen. Keine echte Withings-Anmeldung, kein automatischer Import. `npm.cmd run test:oauth` prüft den vollständigen Ablauf mit neuen synthetischen Konten. `.tmp/oauth*` enthält ausschließlich lokale Geheimnisse und bleibt ignoriert; niemals teilen. Detaillierte Abnahme, neue Migrationen, Sicherheitsgrenzen und erfolgreicher Replay: [local-oauth.md](docs/local-oauth.md).

## Modul 1.3.2 lokal zur Abnahme

Lokale Importgrundlage mit synthetischem Withings-HTTP-Mock, privaten Job-/Herkunftsdaten und geschützten atomaren Importfunktionen. Keine echte Kontoverknüpfung oder neue Oberfläche. 32 Migrationen, 221 Datenbank- und 145 Frontendtests; vorhandene API-/Browserregressionen bestanden. `npm.cmd run test:imports` prüft den tatsächlichen lokalen Import, `npm.cmd run test:imports:browser` die bestehenden Körper-/Dashboardansichten mit importierten Daten. `npm.cmd run db:types` aktualisiert die öffentlichen Typen aus der bestätigten lokalen Datenbank. Ein separates manuelles Abnahmekonto ist vorbereitet; `npm.cmd run demo:imports` erzeugt bei Bedarf ein weiteres, ohne bestehende zu überschreiben. Anmeldung über lokale Passwortwiederherstellung/Mailpit und Abnahmeschritte: [local-import-foundation.md](docs/local-import-foundation.md). Zentrale Entwicklungsregeln: [AGENTS.md](../AGENTS.md). Modul 1.3.3 noch nicht freigegeben.

## Modul 1.2 lokal zur Abnahme

Körper-Dashboard mit Tagesauswahl, Kalendertrends, eigenen Zeiträumen, interaktiven Diagrammen, Zielpfaden, bedingter Prognose, Statistik und Datenqualität. Keine zusätzliche Migration oder Bibliothek. Neue Befehle: `npm.cmd run test:body:analytics` und `npm.cmd run test:body:analytics:browser`. Manuelle Anleitung, Rechenregeln und offene Grenzen: [BODY_ANALYTICS.md](../BODY_ANALYTICS.md). Modul 1.1 ist vom Nutzer mit 24/24 manuellen Prüfungen abgenommen. Kein Cloud-Rollout dieses Moduls.

## Modul 1.1 ausschließlich lokal zur Abnahme

Körperentwicklung ist lokal implementiert: Messungen, Korrektur/Löschung, Historie, Körpergröße und Ziele. 28 lokale Migrationen; Cloud unverändert bei 25. Startanleitung mit synthetischem lokalem Konto, neue Testbefehle und Grenzen: [BODY_MODULE.md](../BODY_MODULE.md). Kein Deployment dieses Moduls. Der vorherige synthetische Cloud-Infrastrukturtest ist separat abgeschlossen; ältere Vorbereitungsstände darunter sind historisch.

## Aktuelle Umgebungskonfiguration

Lokal funktionieren die bisherigen URL-/Key-Einstellungen weiterhin; `.env.example` zeigt zusätzlich `VITE_APP_ENV=local` und die feste App-Origin. Auth-Sitzungen sind jetzt pro Umgebung und Projekt getrennt, deshalb lokal einmal erneut anmelden. Die App-Origin für lokale Entwicklung ist `http://127.0.0.1:5173` oder ausdrücklich `http://localhost:5173`. Passwortlinks verwenden die konfigurierte Origin. Nach Änderungen Vite neu starten.

Cloud-Test ist nur mit explizitem Modus, passender Projektkennung, HTTPS-App-Adresse und Bestätigung `synthetic-only` möglich. Produktion bleibt gesperrt. Vercel muss `v2-app` als Root Directory verwenden; die vorbereitete `vercel.json` liegt dort. Es ist noch nichts deployt. Die verbindliche Anleitung, Variablen und offenen Cloud-Migrationsrisiken stehen in [CLOUD_DEPLOYMENT.md](../CLOUD_DEPLOYMENT.md). Dieser Abschnitt ersetzt ältere Hinweise auf die rein lokale URL-Sperre unten.

Aktueller Prüfstand aus Teil 2D: Alle 23 Migrationen wurden mit `npx.cmd --no-install supabase db reset --local --network-id health-os-v2-local` ohne manuelle Reparatur neu aufgebaut. Alle Testgruppen bestanden. Die verbindliche Anleitung, Ergebnisse und Cloud-Vorbereitung stehen in [LOCAL_QA.md](../LOCAL_QA.md); sie ersetzen ältere offene Prüfhinweise dieser Datei.

## Zweck

`v2-app` ist die getrennte, noch datenfreie technische Grundlage für Health OS 2027. Die bestehende
V1-Anwendung im Projektstamm bleibt unverändert.

## Starten

Voraussetzung: Node.js 26.13.1 und npm 11.20.0 wurden geprüft. Die V2-Pakete verlangen mindestens
Node.js 20.19.0; eine Änderung der Systeminstallation ist daher nicht nötig.

```powershell
cd v2-app
npm.cmd run dev
```

Vite zeigt anschließend eine lokale Adresse an, üblicherweise `http://localhost:5173`.

## Verfügbare Befehle

```powershell
npm.cmd run dev
npm.cmd run build
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run format:check
npm.cmd run test
npm.cmd run db:test
```

Die Verwendung von `npm.cmd` ist auf diesem Windows-System nötig, weil die lokale
PowerShell-Richtlinie `npm.ps1` blockiert. Sie verändert keine Systemeinstellung.

## Lokale Datenbanktests

## Lokale Anmeldung (Entwicklungsstand)

Die Datenbanktypen wurden aus dem lokalen `public`-Schema generiert. Zur Aktualisierung im Ordner
`v2-app` nach Start des lokalen Stacks: `npx.cmd --no-install supabase gen types typescript --schema public | Set-Content -Encoding utf8 src/lib/database.types.ts`, anschließend `npx.cmd prettier --write src/lib/database.types.ts`.
Der Produktions-Build vom 1. Dezember 2026 erzeugte ein JavaScript-Bundle von 545,06 kB
(159,15 kB gzip). Es enthält unter anderem React, Router und Supabase; eine genauere Analyse oder
Aufteilung wurde noch nicht durchgeführt.

Die React-App benötigt eine ignorierte Datei `.env.local` mit `VITE_SUPABASE_URL` und
`VITE_SUPABASE_PUBLISHABLE_KEY` gemäß `.env.example`. Die URL muss exakt
`http://127.0.0.1:54321` sein. Den lokalen veröffentlichbaren oder Anon-Schlüssel liefert
`npx.cmd --no-install supabase status`; keine Secret- oder Service-Role-Schlüssel verwenden.
Der Supabase-Client verwaltet seine Sitzung selbst im Browser und erneuert Tokens automatisch.
Die App erstellt keine eigene Kopie von Passwörtern oder Tokens.

Nach dem Start des lokalen Stacks und von Vite mit einem ausschließlich synthetischen lokalen
Konto anmelden, Einstellungen öffnen, Werte ändern und speichern, abmelden und erneut anmelden.
Die Oberfläche bietet keine Registrierung. Wiederherstellungsmails sind lokal in Mailpit
(`http://127.0.0.1:54324`) sichtbar; der vollständige Ablauf ist noch manuell zu prüfen.
Die lokale Docker-Portfreigabe bleibt ein Sicherheitsblocker für echte Gesundheitsdaten.

Profil und Einstellungen werden gemeinsam über eine Datenbankfunktion gespeichert. Schlägt eine
Prüfung oder eines der beiden Updates fehl, rollt PostgreSQL den gesamten Aufruf zurück.
Die Datenbanktypen sind derzeit nicht generiert. Tests für die React-Authentifizierungsabläufe,
Nutzerwechsel und Passwort-Wiederherstellung sind noch nicht vollständig.

`npm.cmd run test:integration` prüft Registrierung, Anmeldung, Sitzung, Profile, Einstellungen,
RLS und Abmeldung über die lokale API mit zwei zufälligen synthetischen Konten. Die Konten bleiben
in der lokalen Testdatenbank; ein ausdrücklich lokaler Reset entfernt sie. Die lokale Konfiguration
verlangt aktuell keine E-Mail-Bestätigung; dieser alternative Ablauf ist nicht geprüft.

Netzwerkbefund: Das projektspezifische Docker-Netzwerk enthält die Loopback-Option, die CLI setzt
aber bei veröffentlichten Containerports eine leere Host-IP. Docker Desktop zeigt deshalb IPv4
`0.0.0.0` und IPv6 `[::]`. Eine wirksame projektspezifische Lösung ist nicht nachgewiesen. Den
Stack nur in vertrauenswürdigen Netzwerken und ausschließlich mit synthetischen Daten betreiben.

Stand 1. Dezember 2026: Analytics ist lokal deaktiviert; Vector wird nicht benötigt. Der Stack
läuft mit `npx.cmd --no-install supabase start --network-id health-os-v2-local`. Das einmalig
angelegte Docker-Netzwerk nutzt `com.docker.network.bridge.host_binding_ipv4=127.0.0.1`; Docker
Desktop veröffentlicht die Ports dennoch auf allen IPv4- und IPv6-Schnittstellen. Deshalb nur
synthetische Daten verwenden und den Stack nicht in nicht vertrauenswürdigen Netzwerken betreiben.
Stoppen: `npx.cmd --no-install supabase stop` (ohne `--no-backup`). Datenbanktests:
`npm.cmd run db:test`. Ein Reset mit `npx.cmd --no-install supabase db reset --local` löscht
lokale Testdaten. Die Loopback-Bindung und Auth/API-End-to-End-Tests sind noch offen.

Adressen: API/Auth/REST/Storage/Realtime `http://127.0.0.1:54321`, Studio
`http://127.0.0.1:54323`, Mailpit `http://127.0.0.1:54324`, PostgreSQL `127.0.0.1:54322`.
Vite im Ordner `v2-app` mit `npm.cmd run dev` starten und mit Strg+C stoppen.

Die Migration und die RLS-Tests benötigen die **Supabase CLI** und **Docker Desktop**. Beide sind
vorhanden; die 20 Datenbanktests bestanden vor und nach einem lokalen Reset.

1. Docker Desktop von der offiziellen Docker-Website installieren, starten und die Lizenzbedingungen
   für die eigene Nutzung prüfen.
2. Nach gesonderter Freigabe die Supabase CLI projektlokal installieren:
   `npm.cmd install --save-dev supabase`.
3. Im Ordner `v2-app` mit `npx supabase init` die von der installierten CLI erwartete lokale
   Konfiguration erstellen.
4. Den lokalen Stack mit `npx supabase start` starten.
5. Die Migrationen nur lokal mit `npx supabase db reset` anwenden.
6. Die RLS-Tests mit `npm.cmd run db:test` ausführen.

Diese Befehle betreffen den lokalen Docker-Stack, nicht das bestehende Supabase-Projekt. Erst nach
einem separaten Review darf die Migration später gezielt in ein Supabase-Zielprojekt übernommen
werden.

## Struktur

- `src/app`: Router und globale Fehlergrenze
- `src/components`: wiederverwendbare Oberfläche
- `src/config`: zentrale, nicht-fachliche Konfiguration
- `src/layouts`: gemeinsames Seitenlayout
- `src/pages`: Start-, Status- und Fehlerseite
- `src/styles`: globale Tailwind- und Basisstile
- `src/test`: Testeinrichtung
- `supabase/migrations`: vorwärtsgerichtete SQL-Migrationen
- `supabase/tests/database`: pgTAP-Tests mit synthetischen Nutzern

Weitere Fachbereiche (`features`), Datenzugriff (`services`), Hooks und Typen entstehen erst,
sobald sie für einen echten, kleinen Funktionsschritt benötigt werden.

## Abhängigkeiten und Entscheidungen

- React, TypeScript und Vite bilden die gewünschte Client-Grundlage.
- Tailwind CSS liefert eine kleine, responsive Stylingbasis ohne vorgegebenes Enddesign.
- React Router ist die einzige zusätzliche Laufzeitbibliothek: Sie stellt echte Seiten, Navigation
  und eine Route für Fehlerseiten bereit.
- ESLint, Prettier, Vitest und React Testing Library sichern Codequalität und Komponenten ab.
- Es gibt absichtlich keinen Supabase-Client, keine Authentifizierung, keinen Service Worker und
  kein `localStorage`.

## Sicherheit und bekannte Grenzen

- `.env.example` enthält nur Platzhalter. Lokale `.env`-Dateien werden ignoriert.
- Es werden keine Gesundheitsdaten, Schlüssel oder Testkonten bereitgestellt.
- Die App ist nicht veröffentlicht und stellt keine Verbindung zu einem externen Dienst her.
- Die V2-Hülle ist noch keine PWA. Das folgt erst nach einer separaten Offline- und
  Datenschutzentscheidung.
- Die Datenbanktests sind vorbereitet, aber ohne Supabase CLI und Docker Desktop noch nicht lokal
  ausführbar.

## Nächster Schritt

Die Erst-Migration für `profiles` und `user_settings` ist vorbereitet. Vor Authentifizierung oder
Eingabemasken müssen ihre RLS-Tests in einer lokalen Supabase-Umgebung ausgeführt und überprüft
werden. Erst danach folgt die Client-Anbindung ohne produktive Datenbankänderung.
