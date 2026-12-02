# Erstes Cloud-Testdeployment – tatsächlicher Zwischenstand

Stand: 2. Dezember 2026. **Noch kein Deployment: GitHub-Push ist durch die interaktive Git-Anmeldung blockiert.** Kein erfolgreicher Online-Testbetrieb behauptet.

## Erledigt

- Branch ausschließlich `health-os-v2`; erneute Prüfung aller vorgesehenen Dateien und lokal erreichbaren historischen Blobs auf Geheimnisse. Keine neuen tatsächlichen Schlüssel-/Token-/Kontopasswortwerte gefunden; bekannte V1-Public-Keys, Platzhalter und synthetische Mock-Werte bleiben unverändert.
- Freigegebener lokaler Commit erstellt: `400067c21e662bb14899233e8669f092241a3ceb`, `chore: prepare controlled Vercel cloud test deployment`. Enthält die bereits geprüften CLI-/Hosting-Vorbereitungen und eine zusätzliche dateibasierte Git-Deploymentsperre.
- Tatsächlicher V2-Remote-Stand zuletzt weiterhin `7030cbb486999c92d514a5dd4d380de443fab3ab`. main unverändert bei `4ceee9c17a5886cf27e3c5a5f4ed8f15607dff98`. Kein Merge oder neues Repository.
- Vercel-Projekt `health-os-v2`, Bereich `tab-f44a`, Projekt-ID `prj_62dyD1VjrSJbaStNpXm7MSYzFLOO`, bestehendes Repository **TABhealth/Health-Dashboard verknüpft**, Production Branch **health-os-v2** anschließend zurückgelesen und bestätigt.
- Git-Deployments waren vor, während und nach der Verknüpfung deaktiviert (`gitProviderOptions.createDeployments=disabled`). Vor und nach jedem Verknüpfungs-/Branchschritt wurden null Deployments bestätigt. `vercel.json` setzt zusätzlich `git.deploymentEnabled=false`; automatische Push-/PR-Deployments bleiben damit vollständig ausgeschaltet. Ein erster Build soll ausschließlich manuell an die vollständige geprüfte Commit-SHA und den erlaubten Branch gebunden werden.
- Vercel-Einstellungen und alle sechs gespeicherten öffentlichen Werte erneut geprüft: Root `v2-app`, Vite, Node `26.x`, `npm ci`, `npm run build`, Ausgabe `dist`, App-Modus `cloud-test`, feste Origin `https://health-os-v2.vercel.app`, ausschließlich V2-Supabaseziel. Keine Schlüsselwerte ausgegeben.
- Ausschließlich im erlaubten Supabase-V2-Projekt wurden die zwei Auth-URL-Felder über eine isolierte Teilkonfiguration geändert und danach ohne Abweichung zurückgelesen. Site URL `https://health-os-v2.vercel.app`; exakte Redirects `https://health-os-v2.vercel.app/passwort`, `http://127.0.0.1:5173/passwort`, `http://localhost:5173/passwort`. Keine Wildcards. Öffentliche und anonyme Registrierung weiterhin deaktiviert; E-Mail-Anmeldung weiterhin aktiviert. Andere Remote-only-Einstellungen blieben unangetastet. Reguläre lokale Konfiguration unverändert; keine Datenbankschemaänderung.
- Erneut bestanden: 46 Frontend-/Unit-Tests, Typecheck, Lint, App-Formatprüfung, lokaler Produktions-Build und `git diff --check`. Bekannte Bundle-Warnung besteht weiterhin. Keine erzwungenen Paketupdates.

## Blocker und fehlgeschlagene Versuche

Der normale `git push origin HEAD:refs/heads/health-os-v2` blieb im Git Credential Manager ohne Abschluss hängen. Der Remote-Branch wurde dadurch nicht aktualisiert. Der eindeutig eigene hängende Anmelde-/HTTPS-Prozess wurde beendet; auch der anschließende interaktive Push lieferte keinen sichtbaren Abschluss und wurde abgebrochen. Keine Credential-Datei ausgelesen, kein GitHub-Token extrahiert und keine globale Credential-/Sicherheitseinstellung geändert. Das ist ein Anmeldeblocker, keine fehlende Commit-/Push-Freigabe.

Zur Fortsetzung bitte in einem eigenen sichtbaren Terminal im Repository ausführen:

```powershell
cd 'C:\Users\Anwender\Desktop\Health OS\Health-Dashboard'
git push origin HEAD:refs/heads/health-os-v2
```

Eine angebotene GitHub-Anmeldung im Browser/Git Credential Manager mit dem bestehenden Konto abschließen. Falls auch dort kein Dialog erscheint, zunächst die konkrete Fehlermeldung mitteilen; keine Passwörter oder Tokens im Chat. Kein Force-Push, keine Änderung von main und keine globalen Credential-Anpassungen notwendig. Danach kann Codex die Remote-SHA lesend bestätigen und die bereits freigegebene Bereitstellung fortsetzen. Noch uncommittete Dateien aus diesem Zwischenstand separat prüfen; keine pauschale Aufnahme per `git add .`.

## Noch nicht durchgeführt

Vercel-Build und Veröffentlichung, tatsächliche Header-/HTTPS-/CSP-Auslieferung, Bundle-Prüfung der veröffentlichten Dateien, direkte SPA-Aufrufe, Online-Anmeldung/Sitzungswiederherstellung/Abmeldung, Nutzertrennung im veröffentlichten Browser, Online-Einstellungsspeicherung, Routineanlage/-Status, Smartphone-/Tablet-/Desktop-Ansichten, Screenshots sowie Cloud-Recovery. Diese Punkte sind **offen**, nicht bestanden oder simuliert. Die zugewiesene Adresse `https://health-os-v2.vercel.app` ist weiterhin kein Nachweis einer veröffentlichten Health-OS-App.

## Synthetisches Testkonto für die manuelle Abnahme

Es bestehen die bisherigen zwei synthetischen Konten. Im **Supabase-V2-Projekt** unter **Authentication → Users** das Konto mit Präfix `synthetic-cloud-a-` und Domain `@example.test` identifizieren; kein neues Konto nötig. Die bisherigen Zufallspasswörter sind nicht gespeichert. Der aktuelle offizielle Studio-Quellcode bietet bei diesem Konto **Reset password → Send password recovery** an; das versendet eine E-Mail und ist kein Formular zum direkten administrativen Setzen eines Passworts. Eine `.test`-Adresse hat keinen realen Posteingang. Deshalb funktioniert dieser reine Dashboard-E-Mail-Weg für die vorhandenen Konten nicht. Keine Passwortänderung über SQL mit sichtbarem Passwort in Query-Historie verwenden.

Als sichere Alternative ist die kleine lokale Hilfe `v2-app/hosting/set-synthetic-password.mjs` vorbereitet, formatiert, mit `node --check` und Lint geprüft, aber **noch nicht interaktiv ausgeführt**. Sie verwendet die reguläre Supabase-CLI-Anmeldung, prüft das feste V2-Ziel und genau das synthetische A-Konto und verarbeitet den administrativen Schlüssel nur im Arbeitsspeicher. Passwort zweimal unsichtbar im eigenen Terminal eingeben; keine Passwortparameter, Passwortdateien oder Passwortausgaben. Es wird nur dieses bestehende synthetische Konto geändert.

```powershell
cd 'C:\Users\Anwender\Desktop\Health OS\Health-Dashboard\v2-app'
node hosting/set-synthetic-password.mjs
```

Ein eigenes ausschließlich synthetisches Testpasswort mit mindestens 16 Zeichen wählen und sicher im eigenen Passwortmanager merken. Die synthetische Konto-E-Mail wird ausschließlich im lokalen Terminal angezeigt. Nach tatsächlichem Deployment dieselbe E-Mail und das selbst gewählte Testpasswort auf PC, iPhone und iPad verwenden. Kein Passwort im Chat mitteilen. Die interaktive Hilfe stellt keine bereits abgeschlossene Passwortänderung dar.

Ein vollständiger Cloud-E-Mail-Ende-zu-Ende-Test benötigt eine ausdrücklich freigegebene geeignete Testmailbox und tatsächlichen Versand. Admin-generierte Recovery-Links könnten den technischen Recovery-Linkfluss testen, würden aber keine E-Mail-Zustellung beweisen. Aktuell wurde beides nicht ausgeführt. Eine echte zeitliche Cloud-Linkablaufprüfung bleibt ebenfalls offen.

Grundlagen: [offizielle Supabase-Studio-Kontoansicht](https://github.com/supabase/supabase/blob/master/apps/studio/components/interfaces/Auth/Users/UserOverview.tsx), [administrative Passwortänderung](https://supabase.com/docs/reference/javascript/auth-admin-updateuserbyid), [Git-Deploymentkonfiguration](https://vercel.com/docs/project-configuration/git-configuration).
