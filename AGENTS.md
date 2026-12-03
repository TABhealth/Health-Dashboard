# Verbindliche Entwicklungsrichtlinie – Health OS 2027

Diese Datei bündelt wiederkehrende Anforderungen. Modulaufträge ergänzen den konkreten Umfang; sie müssen diese Grundregeln nicht wiederholen. Datenschutz, Sicherheit und Korrektheit gehen Funktionsumfang und Optik vor.

## Priorität und maßgebliche Referenzen

Übergeordnete System-/Entwicklervorgaben und ausdrückliche aktuelle Nutzeranweisungen gehen Repository-Dokumenten vor. Danach gilt diese zentrale Arbeitsrichtlinie; Fachverträge stehen in den verlinkten Dokumenten. Frühere Freigaben gelten in ihrem konkreten Umfang weiter, erweitern sich aber nicht automatisch auf neue Phasen oder Umgebungen. Aktuelle Implementierungs-/Abnahmestände gehen älteren Planungsabschnitten vor; historische Stände entsprechend kennzeichnen. Widersprüche anhand Nutzerentscheidung, tatsächlichem Schema, Code und Tests auflösen, niemals Sicherheitsregeln still lockern. Entwurf, Implementierung, bestandener Test und produktive Freigabe sind unterschiedliche Zustände.

| Thema                                  | Verbindliche Referenz                                                                                                                |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Funktionsumfang und Phase              | [MASTERPLAN.md](MASTERPLAN.md), aktueller Status in [ROADMAP.md](ROADMAP.md)                                                         |
| Schichten und Umgebungen               | [ARCHITECTURE.md](ARCHITECTURE.md)                                                                                                   |
| Schema, Berechtigungen und Historie    | [DATABASE.md](DATABASE.md), versionierte Migrationen und generierte Typen                                                            |
| Design, Textmenge und Barrierefreiheit | [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md); spätere Wünsche in [UI_BACKLOG.md](UI_BACKLOG.md)                                              |
| Routinen und Kalender                  | [ROUTINE_ENGINE.md](ROUTINE_ENGINE.md)                                                                                               |
| Körpermessungen und Analysen           | [BODY_MODULE.md](BODY_MODULE.md), [BODY_ANALYTICS.md](BODY_ANALYTICS.md)                                                             |
| Importe und Anbietergrenzen            | [WITHINGS_INTEGRATION.md](WITHINGS_INTEGRATION.md)                                                                                   |
| Lokaler Betrieb und Prüfungen          | [LOCAL_QA.md](LOCAL_QA.md), README und Modul-Prüfberichte                                                                            |
| Cloud-/Hostinggrenzen                  | [CLOUD_DEPLOYMENT.md](CLOUD_DEPLOYMENT.md), [CLOUD_TEST_DEPLOYMENT.md](CLOUD_TEST_DEPLOYMENT.md), [VERCEL_SETUP.md](VERCEL_SETUP.md) |

## Auftrag und Grenzen

Arbeite an V2 ausschließlich auf `health-os-v2`; V1 und der Standardbranch dürfen nicht verändert werden. Ein Plan berechtigt nicht zu produktiven Änderungen oder externer Verknüpfung.

- Standard ist lokal mit synthetischen Konten/Daten. Cloud-Verbindung/-Konfiguration/-Migration, tatsächliche Anbieterregistrierung/-Verknüpfung, echte Gesundheitsdaten, Deployment, kostenpflichtige Aktivierung, systemweite Installation und globale Docker-/Firewall-/Windows-Sicherheitsänderungen benötigen eine jeweils passende ausdrückliche Freigabe. Cloud-Test ist keine Produktionsfreigabe.
- Freigegebener V2-Cloud-Test ausschließlich `xdldkdhzybggvtvkvedt`; V1 `fbloupbbyyfecgxognrt` ist gesperrt. Keine automatische Projektwahl, keine unkontrollierten Remote-Befehle, kein Cloud-Reset ohne gesonderten Auftrag. `main`, V1-Dateien und GitHub Pages schützen.
- Bestehende Änderungen, Konten, Passwörter, Demo-Messungen und Historien erhalten. Tests nutzen eigene synthetische Konten; keine pauschale Bereinigung. Reset/Löschung vorhandener Daten nur nach konkreter Freigabe und unmittelbar geprüfter lokaler Ziel-/Netzauswahl gemäß `LOCAL_QA.md`. Sonst vorwärts migrieren bzw. rollback-only Replay verwenden.
- Commit, Push, Merge und Deployment nur auf ausdrücklichen Auftrag, nicht aus „fertigstellen“ ableiten. Keine nicht beauftragten Module oder globale Design-/Bundle-/Netzwerkoptimierung; nächste Phase erst nach entsprechender Freigabe.

## Datenschutz und Geheimnisse

- Niemals echte Gesundheitsdaten, Diagnosen, Journaltexte, Exporte, Zugangsdaten, Tokens, private Schlüssel oder Service-Role-Keys in Code, Tests, Screenshots, Commits oder Logs aufnehmen.
- Nur `.env.example` mit Platzhaltern einchecken; `.env*` mit echten Werten ignorieren.
- Der veröffentlichbare Supabase-Key ist kein Ersatz für RLS. Jede private Tabelle und jeder Storage-Bucket benötigt getestete RLS-Policies.
- Persönliche Ziele als private, editierbare `user_settings` einschließlich normalisierter/versionierter Erweiterungen modellieren. Keine persönlichen Zielvorgaben in Seeds, UI oder Dokumentation; keine pauschale JSONB-Sammlung verlangen.
- Verwende für Tests ausschließlich klar synthetische Daten.
- CLI-Zugangsdaten, temporäre Dateien, Browserartefakte und lokale Testprotokolle ignorieren. Keine Secrets aus Statusbefehlen, vollständigen Fehlerobjekten, Request-URLs, HAR oder Traces ausgeben. Synthetische Vorschauen und Kontodaten strikt trennen.
- Frontend nur mit explizit geprüfter Umgebungs-/Projektkonfiguration und öffentlichem Schlüssel. Anbieter-Secrets/Tokens ausschließlich serverseitig, Tokens verschlüsselt mit getrennter Schlüsselverwaltung/Rotation. Supabase-Sitzungsverwaltung dem SDK überlassen; keine Passwörter oder zusätzlichen Sitzungsspeicher entwickeln.
- Keine Gesundheitsdaten in LocalStorage, URLs oder pauschalem Service-Worker-Cache; unkritische Theme-Präferenzen sind zulässig. Soft Delete/Revisionserhalt nicht als vollständige Datenschutzlöschung ausgeben.
- Produktive Sicherheits-/Datenschutzfreigabe, vollständige Löschung, E-Mail-Zustellung, Backups und getestete Wiederherstellung bleiben eigene Nachweise. Bekannte lokale Netzwerkgrenzen nicht verschweigen; echte Daten bleiben ohne Freigabe gesperrt.

## Implementierungsregeln

- React, TypeScript und Vite; `strict` TypeScript beibehalten. Technische Namen Englisch, UI-Text Deutsch.
- Kleine, thematisch geschlossene Änderungen. Keine großflächigen Umformatierungen oder Abhängigkeitswechsel ohne Bedarf.
- Eingaben clientseitig validieren und Datenbank-Constraints als maßgebliche zweite Schutzschicht verwenden.
- Zeitpunkte als UTC (`timestamptz`), lokale Tage mit `local_date` plus IANA-Zeitzone speichern.
- Jede neue Datenquelle erhält Herkunft, Importzeit und eine Dedupe-Strategie. Fehlende Daten nie in null/0 umdeuten.
- Medizinische Aussagen vermeiden; Hinweise neutral formulieren und keine Diagnosen oder Dosierungsanweisungen erzeugen.
- UI, Fachlogik, Anbieteradapter und Datenzugriff trennen. Bestehende Services und reine Analyselogik wiederverwenden: keine parallele Körperdatenbank oder zweite Fortschritts-/Trendberechnung.
- Zusammengehörige Änderungen atomar mit Rollback speichern; kein unbemerkter Teilerfolg. Revisionen, Idempotenz und Parallelzugriffe ausdrücklich behandeln. Bei Konflikten aktuellen Stand laden und melden, nie still überschreiben.
- Historie und abgeschlossene Routinen/Wochen sowie Kalender-/Ausnahmesperren erhalten. DST und Zeitzonenwechsel nach Modulvertrag prüfen, keine stillen historischen Verschiebungen.
- Externe Identitäten und Herkunft erhalten; Quellen nicht anhand ähnlicher Werte automatisch zusammenführen. Gemessen/geschätzt/berechnet unterscheiden. Cursor/Checkpoints nur mit erfolgreichem atomarem Datencommit fortschreiben. Pagination, API-Fehler, Backoff/Rate-Limits, Wiederanlauf und konkurrierende Läufe testen; unbekannte Typen/Einheiten/Löschsemantiken kontrolliert zurückstellen oder ablehnen.
- Abmelden/Kontowechsel entfernt benutzerspezifische Daten/Entwürfe/Caches; verspätete Antworten dürfen nicht in ein anderes Konto gelangen. Keine Echtzeit-/Offline-Garantie behaupten, wenn nur Neuladen/Fokus unterstützt wird.

## Datenbank und Migrationen

- Änderungen ausschließlich als neue vorwärtsgerichtete Migration unter `v2-app/supabase/migrations` anlegen; bestehende angewandte Migrationen nicht umschreiben.
- Migration enthält Schema, Indizes, Constraints, RLS, Policies und Tests/Notizen zum Backfill.
- RLS-Negativtests sind Pflicht: anonymer Zugriff scheitert, Nutzer A kann Nutzer B weder lesen noch ändern, private Storage-Pfade sind isoliert.
- Niemals Schema-Änderungen direkt in einer produktiven Konsole ausführen, sofern der Nutzer das nicht ausdrücklich beauftragt hat.
- Bei Schemaänderungen Typen aus der tatsächlichen lokalen Datenbank generieren. Keine implizite API-Rechtevergabe voraussetzen.
- Effektive direkte/geerbte/PUBLIC- und Spaltenrechte prüfen. Kein unnötiges TRUNCATE, DELETE, REFERENCES oder TRIGGER für API-Rollen. Funktions-EXECUTE explizit begrenzen; Constraints-/Trigger-Aufrufkontexte erhalten.
- INVOKER bevorzugen, sofern die geschützte Schreibgrenze dies zulässt. Erforderliche DEFINER-Funktionen: minimale dedizierte NOLOGIN-/NOBYPASSRLS-Rolle, kein unnötiger Tabellenbesitz, leerer `search_path`, schemaqualifizierte Objekte und geprüfte Identität. Vorhandene atomare RPCs nicht durch direkte Tabellenrechte umgehen.
- Personenbezogene Metadaten/Jobs ebenfalls mit RLS schützen, Secrets nicht exponieren. Sichere Statusprojektion statt direktem Secret-Zugriff. Nutzeridentität aus verifizierter Sitzung/`auth.uid()` bzw. bestehendem Wrapper, nie aus ungeprüftem Client-/Webhook-Payload.
- Serverworker nur eng begrenzte Fähigkeiten: privilegierter Schlüssel ersetzt keine Owner-/Verbindungsprüfung. Zusätzliche Negativtests für manipulierte Zuordnung, direkte Tabellenzugriffe und überzählige Rechte. Zugriffstests nicht ausschließlich mit RLS-umgehender Service-Role ausführen.

## Tests und Qualitätscheck

Vor Abschluss einer Änderung: relevante Unit-/Komponententests, Typecheck, Build und bei Auth/DB die passenden RLS-/Integrationstests ausführen. Nicht bestandene oder nicht ausführbare Tests klar benennen, nicht verschweigen. Zusätzlich manuell prüfen: Mobilansicht, Tastaturbedienung, Lade-/Fehlerzustand, Zeitzone/DST bei Datumslogik und keine sensiblen Daten in Browser-Konsole.

- Formatprüfung und Lint gehören zum üblichen Check; bei Hostingänderung CSP prüfen. Für DB/Auth/Import auch ACL-/Rollback-/Parallel-/Service-/API-Prüfungen; betroffene echte Browserabläufe einschließlich Recovery erhalten. Neue Tests ersetzen keine bisherigen Regressionen.
- Aussagekräftiges Verhalten statt bloßer Implementierungsdetails testen; bei Diagrammfehlern tatsächliches Zeichnen prüfen. Bei UI-Änderungen 390/768/1440 CSS-Pixel in Light/Dark, Tastatur/Touch und Überlauf prüfen; Screenshots synthetisch und lokal ignoriert.
- Simulierte Tests, echte lokale API-/Browserprüfungen, Cloudtests und physische Geräteabnahme unterscheiden. Für reine Dokumentationsänderungen angemessen prüfen, nicht ausgeführte Funktionsprüfungen nicht als neu bestanden ausgeben.
- Designsystem verbindlich: Petrol/Mint, vorhandene Typografie, Light/Dark, Fokus/Touchflächen. Kurze Labels/Werte, Methoden auf Abruf, keine dauerhaft sichtbare Bedienungsanleitung. Notwendige Sicherheits-/Interpretationshinweise und konkrete Fehler/Warnungen erhalten; keine Funktionen zur optischen Vereinfachung entfernen.
- Leere/Lade-/Speicher-/Erfolgs-/Fehlerzustände unterscheiden. Keine veralteten Daten als aktuellen Erfolg darstellen.

## Arbeitsablauf und Kommunikation

1. Vor dem Ändern: betroffene Dokumentation und Git-Status lesen.
2. Plan in einem Satz nennen; bei unklarer oder riskanter Anforderung nachfragen.
3. Minimal implementieren, testen und nur aufgabenzugehörige Dateien ändern.
4. Dokumentation aktualisieren, wenn Architektur, DB-Modell, Sicherheit oder Roadmap betroffen sind.
5. Abschließend in einfachem Deutsch nennen: geändert, geprüft, offene Grenzen und nächster sicherer Schritt.

Regeln zentral hier bzw. im Designsystem pflegen, Fachverträge im Modulbericht und Status/Abnahme in der Roadmap. Keine konkurrierenden Regelkopien oder redundanten Auftragschecklisten anlegen. Abschluss enthält tatsächliche Migrationen/Prüfungen, Einschränkungen und konkrete manuelle Testschritte. Technisch fertig ist nicht manuell abgenommen: zur Nutzerprüfung anhalten und Freigabe dokumentieren; keine nächste Phase/Cloud-Bereitstellung vorwegnehmen. Nutzerbestätigte Abnahmezahlen sind kein neuer automatisierter Lauf. Bereits freigegebene reversible lokale Arbeit ohne erneute pauschale Bestätigung erledigen.

Keine Behauptungen über aktuelle Anbieter-APIs, Preise, Free-Limits oder Integrationsverfügbarkeit ohne Prüfung anhand offizieller Quellen. Externe Integrationen sind Optionen, keine Zusagen.

## Commit-Standard

Vor einem Commit: `git status`, Diff auf sensible Daten prüfen, Tests ausführen. Kleine Commit-Nachrichten im Imperativ, zum Beispiel `docs: add Health OS planning documents` oder `feat(nutrition): add meal entry validation`. Erst danach `git add` gezielt die gewünschten Dateien und committen. Kein `git add .`, wenn unklare oder fremde Änderungen vorhanden sind.
