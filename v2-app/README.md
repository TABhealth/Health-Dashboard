# Health OS 2027 – V2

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
