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
```

Die Verwendung von `npm.cmd` ist auf diesem Windows-System nötig, weil die lokale
PowerShell-Richtlinie `npm.ps1` blockiert. Sie verändert keine Systemeinstellung.

## Struktur

- `src/app`: Router und globale Fehlergrenze
- `src/components`: wiederverwendbare Oberfläche
- `src/config`: zentrale, nicht-fachliche Konfiguration
- `src/layouts`: gemeinsames Seitenlayout
- `src/pages`: Start-, Status- und Fehlerseite
- `src/styles`: globale Tailwind- und Basisstile
- `src/test`: Testeinrichtung
- `supabase/migrations`: Platz für spätere reviewte Migrationen

Weitere Fachbereiche (`features`), Datenzugriff (`services`), Hooks und Typen entstehen erst,
sobald sie für einen echten, kleinen Funktionsschritt benötigt werden.

## Abhängigkeiten und Entscheidungen

- React, TypeScript und Vite bilden die gewünschte Client-Grundlage.
- Tailwind CSS liefert eine kleine, responsive Stylingbasis ohne vorgegebenes Enddesign.
- React Router ist die einzige zusätzliche Laufzeitbibliothek: Sie stellt echte Seiten, Navigation
  und eine Route für Fehlerseiten bereit.
- ESLint, Prettier, Vitest und React Testing Library sichern Codequalität und Komponenten ab.
- Es gibt absichtlich keinen Supabase-Client, keine Authentifizierung, keine Datenbankmigration,
  keinen Service Worker und kein `localStorage`.

## Sicherheit und bekannte Grenzen

- `.env.example` enthält nur Platzhalter. Lokale `.env`-Dateien werden ignoriert.
- Es werden keine Gesundheitsdaten, Schlüssel oder Testkonten bereitgestellt.
- Die App ist nicht veröffentlicht und stellt keine Verbindung zu einem externen Dienst her.
- Die V2-Hülle ist noch keine PWA. Das folgt erst nach einer separaten Offline- und
  Datenschutzentscheidung.

## Nächster Schritt

Vor Authentifizierung oder Eingabemasken: eine reviewbare Erst-Migration mit minimalem
`profiles`-/`user_settings`-Schema, Constraints, RLS-Policies und Negativtests für zwei
synthetische Nutzer vorbereiten. Sie wird zunächst nur lokal bzw. in einer Preview-Umgebung
getestet, niemals produktiv ausgeführt.
