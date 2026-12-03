# Health OS 2027 – Modul 1.1: Körperentwicklung

**Modul 1.3.2:** Lokale synthetische Withings-Importe verwenden jetzt dieselben Messwertversionen und Analysen. Eigene eng berechtigte Importfunktionen schützen manuelle Daten/Ziele; bestehende manuelle RPCs unverändert. Keine UI-/Designänderung. 221 DB-/RLS- und 145 Frontendtests sowie bestehende Integrationstests und echter Import-Browser bestanden. Manuelle Abnahme und Grenzen: [local-import-foundation.md](v2-app/docs/local-import-foundation.md). Kein echter Anbieter, keine OAuth-Verbindung oder Cloud-Änderung; 1.3.3 gesperrt.

## Bestätigte Abnahme und nächster Planungsschritt

Am 3. Dezember 2026 bestätigt der Nutzer die erfolgreiche manuelle Abnahme von Modul 1.2 einschließlich 1.2.1 mit **13/13 erneuten Prüfungen**; Modul 1.1 ist bereits mit **24/24** abgenommen. Die folgenden offenen Abnahmehinweise beschreiben frühere Zwischenstände. Basis unverändert: 28 lokale Migrationen, 178 bestandene Datenbank-/RLS- und 114 Frontend-/Unit-Tests. Kein zusätzlicher automatisierter Test allein durch diese Nutzerbestätigung.

Modul 1.3.1 prüft ausschließlich die Withings-API und Integrationsarchitektur. Der Entwurf verwendet die vorhandenen Messwertversionen und Analysen, benötigt aber später einen getrennten sicheren Import-Schreibweg; bestehende manuelle RPCs bleiben geschützt. Keine Registrierung, OAuth-Implementierung, Migration oder Cloud-Änderung in diesem Schritt. Kosten-/Sicherheitsvoraussetzungen, Mapping und Implementierungsfolge: [WITHINGS_INTEGRATION.md](WITHINGS_INTEGRATION.md). Produktive Sicherheitsfreigabe und echte Gesundheitsdaten bleiben gesperrt.

**Ergänzung 1.2.1 – Textreduktion:** Beschreibungen und Hintergrundwissen im Körpermodul jetzt überwiegend auf Abruf über Info-Details; keine Funktion oder fachliche Information entfernt. Konkrete Fehler, Mindestdatenbasis, Messzeitpunkte und Folgen einer Zielentfernung bleiben sichtbar. Dashboard-Anpassung ausschließlich an den bereits zum Körpermodul gehörenden Gewichtskomponenten; keine Überarbeitung anderer Module. 114 Frontendtests, bestehende Datenbank-/Integrations-/Browserregressionen sowie Tastatur-/Touch-Bedienung der Infos geprüft. Details: [body-1.2.1-review.md](v2-app/docs/body-1.2.1-review.md), verbindliche Regeln: [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md). Erneute manuelle Abnahme steht aus.

## Aktueller Folgestand – Modul 1.2.1

Die Nutzerabnahme von Modul 1.2 ergab **26/29 bestandene Prüfungen**, noch keine endgültige Freigabe. Am 3. Dezember 2026 wurden lokal das leere Hauptdashboard-Diagramm, die Unterscheidbarkeit der Trendlinien und isolierte SVG-Punkte korrigiert sowie die Körperübersicht gezielt verdichtet. Das erst kürzlich gespeicherte Demo-Ziel wurde nicht rückdatiert. Das bestehende Messwert-/Zielmodell, alle 28 Migrationen, die RPC-/RLS-Architektur und das Demo-Passwort bleiben unverändert. Bestehende Demo-Messungen und Zielversionen wurden vor/nach dem Demo-Test auf Gleichheit geprüft.

112 Frontend-/Unit- und 178 Datenbanktests sowie sämtliche bestehenden lokalen Integrations-, Passwortwiederherstellungs- und Browserprüfungen bestanden; tatsächliche Zeichnung aller verfügbaren Diagrammreihen in sechs Breiten-/Theme-Kombinationen geprüft. Vollständiger aktueller Nachweis und erneute manuelle Abnahme: [body-1.2.1-review.md](v2-app/docs/body-1.2.1-review.md), Analyseregeln: [BODY_ANALYTICS.md](BODY_ANALYTICS.md). Die nachfolgende Beschreibung von Modul 1.1 bleibt als Historie erhalten. Modul 1.3, Cloud-Änderungen und Deployment sind weiterhin nicht freigegeben.

## Manuelle Abnahme von Modul 1.1

Der Nutzer hat vor Beginn von Modul 1.2 die erfolgreiche lokale Abnahme bestätigt: **24 von 24 manuellen Prüfungen bestanden**, einschließlich Grundfunktionen, Erfassung, Historie, Berechnungen, Integration, Bedienung und Nutzertrennung. Diese Angabe dokumentiert die Nutzerabnahme; sie ist kein zusätzlicher automatisierter Testlauf. Modul 1.2 ist ausschließlich zur lokalen Entwicklung mit synthetischen Daten freigegeben. Der nachfolgende Implementierungsbericht beschreibt den Stand von Modul 1.1; Analyseregeln und der neue Abschlussstand stehen in [BODY_ANALYTICS.md](BODY_ANALYTICS.md).

Stand: 2. Dezember 2026. **Lokal implementiert, zur manuellen Abnahme.** Ausschließlich synthetische Daten. Keine Cloud-Migration, kein Deployment, kein Commit/Push und keine produktive Sicherheitsfreigabe. Die vorherigen lokalen Dokumentationsänderungen bleiben erhalten.

## Fachliches Modell und Entscheidungen

Eine Messung ist ein Ereignis mit beliebig vielen der elf unterstützten Messwerttypen. Das aktuelle manuelle Formular verlangt Gewicht; weitere Werte sind optional. Mehrere Messungen am selben Tag sind erlaubt. Ein nicht erfasster Wert fehlt als Zeile und wird weder als Zahl null noch als Misserfolg ausgelegt. Ein ausdrücklich eingegebener Wert 0 bleibt bei geeigneten Messwerttypen dagegen ein tatsächlicher Wert.

Zusammengehörige Waagenwerte besitzen eine stabile `measurement_id`. Jede Korrektur erzeugt eine vollständige neue Version mit eigenen Messwertzeilen; frühere Versionen werden nicht überschrieben. Eine Löschung erzeugt eine neue, als gelöscht markierte Version ohne Messwertzeilen. Die aktuelle Historie und Übersicht berücksichtigen nur die höchste, nicht gelöschte Version je Messung. Frühere Werte bleiben in der Änderungshistorie nachvollziehbar. Eine gelöschte Messung kann derzeit nicht wiederhergestellt werden.

Körpergröße und Gewichtsziele sind eine private, typisierte und versionierte Erweiterung von `user_settings`: `body_setting_versions.user_id` verweist auf `user_settings.user_id`. Es werden keine Gesundheitsziele in öffentliche Defaults oder Seed-Dateien aufgenommen. Der aktuelle Stand ergibt sich aus der höchsten Revision; es gibt keine zweite, zusätzlich zu synchronisierende Kopie der Ziele in `user_settings`. Das Ausgangsgewicht wird ausdrücklich eingegeben. Ein optionaler Zieltermin darf nicht vor dem Startdatum liegen. Ein leeres Zielgewicht entfernt das aktuelle Ziel, ohne frühere Zielversionen zu löschen.

Der BMI wird nicht gespeichert: Gewicht in kg geteilt durch Körpergröße in Metern zum Quadrat. Maßgeblich ist die zuletzt erfasste Körpergrößenversion, deren `height_valid_from` spätestens beim Messzeitpunkt liegt. Ohne gültige Körpergröße gibt es keinen BMI. Eine spätere Größenänderung mit späterem Gültigkeitsbeginn verändert ältere BMI-Werte nicht. Eine ausdrücklich rückdatierte Größenänderung ist eine bewusste Korrektur und kann frühere berechnete BMI-Werte ändern; ihre Historie bleibt sichtbar. Ein Gewichtsziel gibt keine medizinische Bewertung oder Empfehlung vor.

Alternativen: Ein großer JSONB-Tagesdatensatz würde fehlende Einzelwerte, mehrere Tagesmessungen, Einheiten und Korrekturen vermischen. Ausschließlich veränderliche Messwertzeilen hätten keine verlässliche Historie. Ein zusätzliches vollständiges Event-Sourcing-/Importframework wäre für die erste manuelle Version unnötig. Gewählt wurden daher relationale, unveränderliche Versionsschnappschüsse und zwei kleine transaktionale Schreibfunktionen. JSONB wird nur als typisierter RPC-Transport für die Messwertliste verwendet, nicht als persistiertes Sammelfeld.

## Tabellen, Spalten und Einheiten

| Tabelle                     | Felder / Aufgabe                                                                                                                                                                                                                                                                                                                                             |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `body_metric_definitions`   | Globaler, nicht personenbezogener Katalog: `code text` PK, `unit text`, `minimum/maximum numeric`, `minimum_inclusive boolean`; eindeutiges Paar Code/Einheit. RLS erlaubt Lesen nur angemeldeten Benutzern und der RPC-Rolle. Keine API-Schreibrechte.                                                                                                      |
| `body_measurement_versions` | `id uuid` PK der Version; `measurement_id uuid` stabile Gruppierung; `user_id uuid` FK Auth; `revision integer`; `client_request_id uuid`; tatsächlicher `measured_at timestamptz`; `local_date date`; `timezone text`; `source text`; optionale `device`, `external_id`, `imported_at`, `notes`; `is_deleted boolean`; `created_at/updated_at timestamptz`. |
| `body_measurement_values`   | Zusammengesetzter PK `version_id, metric_code`; `user_id`; FK `(user_id,version_id)` zum gleichnamigen Eigentümer der Version; FK `(metric_code,unit)` zum Katalog; `value numeric(12,4)`; `value_kind` gemessen oder geschätzt. Metadaten und Zeitpunkte werden über die unveränderliche Elternversion geteilt.                                             |
| `body_setting_versions`     | `id uuid` PK; FK `user_id` zu `user_settings`; `revision integer`, `client_request_id uuid`; `height_cm numeric(6,2)`, `height_valid_from timestamptz`; `target_weight_kg/baseline_weight_kg numeric(8,4)`, optionale `target_date/start_date date`; `created_at/updated_at timestamptz`.                                                                    |

| Code                   | Messwert                           | Kanonische Einheit    | Technischer Bereich | Formular-Wertart als Ausgangsauswahl |
| ---------------------- | ---------------------------------- | --------------------- | ------------------- | ------------------------------------ |
| `weight`               | Körpergewicht                      | kg                    | größer 0 bis 1000   | gemessen                             |
| `body_fat_percent`     | Körperfettanteil                   | %                     | 0 bis 100           | geschätzt                            |
| `fat_mass`             | Körperfettmasse                    | kg                    | 0 bis 1000          | geschätzt                            |
| `fat_free_mass`        | Fettfreie Masse                    | kg                    | 0 bis 1000          | geschätzt                            |
| `muscle_mass`          | Muskelmasse                        | kg                    | 0 bis 1000          | geschätzt                            |
| `bone_mass`            | Knochenmasse                       | kg                    | 0 bis 1000          | geschätzt                            |
| `water_percent`        | Körperwasseranteil                 | %                     | 0 bis 100           | geschätzt                            |
| `water_mass`           | Körperwassermasse                  | kg                    | 0 bis 1000          | geschätzt                            |
| `visceral_fat_index`   | Viszeralfettindex                  | Index                 | 0 bis 1000          | geschätzt                            |
| `scale_heart_rate`     | Herzfrequenz bei der Waagenmessung | bpm                   | größer 0 bis 400    | gemessen                             |
| `basal_metabolic_rate` | Geschätzter Grundumsatz            | kcal/Tag (`kcal/day`) | größer 0 bis 20000  | geschätzt                            |

Die Bereiche sind technische Eingabegrenzen, keine klinischen Normalbereiche. Herkunft `manual` beschreibt die Erfassung; sie ist unabhängig davon, ob ein Waagenwert selbst gemessen oder vom Gerät geschätzt wurde. Die Wertart lässt sich pro Wert auswählen. BMI ist ausdrücklich berechnet. Es wird keine gegenseitige exakte Summengleichheit verschiedener Geräte-Schätzungen erzwungen.

Kanonische Einheiten werden von der Datenbank zugeordnet; der Client kann keine abweichende Einheit einschleusen. Die neue Oberfläche zeigt diese Einheiten ausdrücklich an, vorerst auch bei einer allgemeinen Anzeigepräferenz für Pfund. Eine Umrechnung dieser Modulansicht ist noch nicht implementiert. Messwerte unterstützen bis zu vier Nachkommastellen, Körpergröße bis zu zwei. Zusätzliche Präzision wird abgewiesen, nicht still gerundet. Körpergröße: größer 0 bis 300 cm. Ziele/Ausgangsgewicht: größer 0 bis 1000 kg.

`created_at` ist der serverseitige Erfassungszeitpunkt der jeweiligen Version, `measured_at` der tatsächliche Zeitpunkt. Da Versionen unveränderlich sind, ist `updated_at` beim Einfügen gleich dem Versionszeitpunkt; ein Update-Trigger ist nicht nötig. IANA-Zeitzone und lokaler Tag werden serverseitig validiert bzw. aus dem Zeitpunkt berechnet. Messzeitpunkte sind ab 1900 und höchstens fünf Minuten in der Zukunft erlaubt. DST-Lücken und mehrdeutige lokale Uhrzeiten werden im Formular kontrolliert abgewiesen. Unveränderte Zeitangaben bestehender Messungen erhalten ihre ursprünglichen Sekunden.

## Sicherheit und transaktionale Schreiboperationen

Alle vier Tabellen haben RLS. Auf den drei privaten Tabellen erlaubt `body_owner_read` authentifizierten Nutzern ausschließlich `user_id = auth.uid()`. `body_rpc_read` und `body_rpc_insert` beschränken die RPC-Rolle auf dieselbe serverseitige Identität. Der Katalog hat eine reine Lesepolicy. `anon` und PUBLIC erhalten keine Tabellen- oder RPC-Rechte. `authenticated` besitzt ausschließlich SELECT auf den neuen Tabellen, keine direkten INSERT-/UPDATE-/DELETE-/TRUNCATE-/REFERENCES-/TRIGGER-/MAINTAIN-Rechte. Bestehende Routine-RLS-Regeln werden nicht geändert.

- `health_os_v2_save_body_measurement`: Erfassung, Korrektur und Löschmarkierung einer eigenen manuellen Messung in einer Transaktion. Erwartete Revision, technische Wertebereiche, Pflichtgewicht, Zeitzone, Notizlänge und Wertarten werden geprüft. Importierte Datensätze können damit nicht verändert werden.
- `health_os_v2_save_body_settings`: Gemeinsame Speicherung von Körpergröße und Zielkonfiguration als neuer Schnappschuss. Constraints und erwartete Revision schützen vor ungültigen oder konkurrierenden Änderungen.

Beide Funktionen benötigen `SECURITY DEFINER`, weil normale Benutzer keine einzelnen Versionsköpfe oder nachträglich ergänzten Wertzeilen direkt schreiben dürfen. Ein einfacher INVOKER mit INSERT-Rechten würde diese atomare Grenze nicht erzwingen. Besitzer ist die dedizierte Rolle `health_os_body_rpc` ohne LOGIN, INHERIT, BYPASSRLS, Tabellenbesitz oder Mitgliedschaft normaler API-Rollen. Sie erhält nur SELECT/INSERT auf den benötigten neuen Tabellen. `search_path` ist leer, Objekte sind schemaqualifiziert. Funktionen sind ausschließlich für `authenticated` ausführbar. Das entspricht dem bereits vorhandenen Prinzip der geschützten Routine-RPCs, ohne diese zu verändern. Offizielle Grundlage: [Supabase: Datenbankfunktionen](https://supabase.com/docs/guides/database/functions).

Die Benutzeridentität wird über die bereits vorhandene, eng begrenzte `health_os_v2_routine_caller_id()`-Funktion ermittelt, die ausschließlich `auth.uid()` zurückgibt. Ihr Funktionskörper bleibt unverändert. Der erste lokale Test zeigte, dass Auth die ACL seines verwalteten Schemas zurücksetzt; ein einfaches USAGE für eine neue RPC-Rolle war deshalb nicht dauerhaft ausreichend. Migration 27 verwendet den bestehenden Wrapper auch für die Body-RLS-Policies und vergibt ausschließlich dessen notwendiges EXECUTE-Recht.

Schreibvorgänge desselben Benutzers werden durch eine transaktionsgebundene Sperre serialisiert. Jede Mutation besitzt eine stabile Client-Anfrage-ID. Unveränderte Wiederholungen liefern dieselbe Versions-ID; Wiederverwendung einer Anfrage-ID mit verändertem Inhalt wird abgewiesen. Veraltete Revisionen erzeugen einen Konflikt, die UI lädt den aktuellen Stand. Ein Fehler innerhalb der Messwertliste rollt auch den neuen Versionskopf zurück. Bei Kontowechsel werden UI und Entwürfe neu aufgebaut und verspätete Antworten verworfen. Zusätzlich bindet der Service jede Anfrage an die zuvor per SDK verifizierte Sitzung; ein zwischenzeitlicher Kontowechsel kann einen alten Entwurf nicht unter dem Token des neuen Kontos speichern. Keine zusätzlichen Tokenkopien oder Messwert-Caches werden persistent gespeichert.

Löschung in Modul 1.1 ist bewusst eine nachvollziehbare Ausblendung, keine vollständige Entfernung aus sämtlichen historischen Versionen. Eine vollständige Datenschutzlöschung/Retention benötigt vor Produktivfreigabe eine eigene überprüfte Regel. Auth-Kontolöschung kaskadiert technisch auf die neuen Datensätze; eine produktive Kontolöschoberfläche wird hier nicht ergänzt. Datenbankfehler werden in neutrale UI-Meldungen übersetzt; keine Messwerte, Notizen, Passwörter oder Tokens werden protokolliert oder in URLs geschrieben. `?erfassen=1` enthält lediglich den Zustand zum Öffnen des Formulars.

## Migrationen und Reproduzierbarkeit

Neue vorwärtsgerichtete Migrationen, bereits ausschließlich lokal angewendet:

1. `20261202000001_body_measurements.sql`: Katalog, drei private Tabellen, Constraints, Indizes, RLS, minimale Rechte und zwei atomare RPCs.
2. `20261202000002_body_identity_and_precision.sql`: tatsächlich entdecktes Auth-Schemarechteproblem und Schutz gegen stillen Präzisionsverlust. Die bereits angewendete erste Migration wird nicht umgeschrieben.
3. `20261202000003_body_external_identity.sql`: eindeutige externe Gruppenidentität für spätere Importe.

Lokal sind es jetzt 28 Migrationen; die Cloud bleibt unverändert bei 25. Kein Datenbackfill. `replay-permissions.mjs` hat alle 28 Migrationen unter restriktiven Defaults in einer zurückgerollten lokalen Transaktion erfolgreich neu aufgebaut. Das ist kein ausgeführter persistenter Datenbank-Reset. Bestehende lokale Testdaten wurden nicht pauschal gelöscht. Ein später ausdrücklich gewünschter Reset verwendet weiterhin den in `LOCAL_QA.md` dokumentierten lokalen Befehl mit explizitem Projektnetz.

Die Typen in `src/lib/database.types.ts` wurden aus dem tatsächlich lokalen Schema generiert. Wiederholung in `v2-app`:

```powershell
npx.cmd --no-install supabase gen types typescript --local --schema public | Set-Content -Encoding utf8 src/lib/database.types.ts
npx.cmd --no-install prettier --write src/lib/database.types.ts
```

Die Generierung kann SQL-NULL bei Funktionsparametern nicht vollständig ausdrücken. Der Service erweitert deshalb ausschließlich die tatsächlich optionalen Konfigurationsparameter um `null`; die serverseitigen Constraints bleiben maßgeblich.

## Benutzeroberfläche und Dateien

`/koerper` ist eine geschützte Route „Körperentwicklung“. Übersicht: letztes Gewicht mit Datum/Zeitzone, Veränderung zur unmittelbar vorherigen Gewichtsmessung, Zielgewicht und BMI. Sekundäre Messwerte zeigen jeweils ihre eigene letzte verfügbare Messung mit Datum und Wertart in einem eingeklappten Abschnitt. Formulare öffnen erst bei Bedarf. Historie zeigt zunächst 20 Messungen und kann erweitert werden. Änderungshistorie und Konfiguration sind getrennt eingeklappt. Die Datenerfassung unterstützt deutsche Dezimalzeichen, Notizen, individuelle Zeitangaben, Lade-/Fehler-/Erfolgszustände und bestätigte Löschungen.

Die bestehende zentrale Schnelleingabe führt zur Gewichtserfassung. Die vorhandene Dashboard-Karte mit stabiler ID `weight` zeigt das tatsächliche letzte Gewicht; die übrigen drei Gesundheitskarten bleiben erhalten. Im ausdrücklich getrennten Vorschaumodus erscheinen ausschließlich die bisherigen synthetischen Beispiele, keine Mischung mit Benutzermessungen. Komplexe Gewichtskurven und Fortschrittsberechnungen bleiben Modul 1.2 vorbehalten. Die Routine Engine wird weder automatisch erfüllt noch verändert.

Neue Dateien:

- `src/features/body/model.ts`, `service.ts`, `BodyForms.tsx`, `BodyWeightCard.tsx`
- `src/features/body/model.test.ts`, `service.test.ts`, `src/pages/BodyPage.test.tsx`
- `src/pages/BodyPage.tsx`
- Drei oben genannte SQL-Migrationen und `supabase/tests/database/20261202000001_body.test.sql`
- `supabase/tests/body-service.mjs`, `supabase/tests/body-ui.mjs`
- Dieses Dokument.

Angepasst: Router, Navigationsbezeichnung, zentrale Schnelleingabe, bestehende Gewichtskarte auf der Startseite, generierte Typen, npm-Testskripte, Berechtigungs-Replay sowie Shell-Browsertest und Projektdokumentation. Keine neuen Abhängigkeiten installiert. Wiederverwendet werden Supabase SDK, Temporal, Lucide und die vorhandenen Card-/Button-/Input-/Select-/Zustandsbausteine. Eine im Browser gefundene 404-Anfrage nach einem nicht vorhandenen Favicon wurde in der V2-HTML durch einen expliziten leeren Icon-Verweis vermieden. V1-HTML bleibt unverändert.

## Tatsächlich ausgeführte Tests

| Prüfung                      | Ergebnis / Abdeckung                                                                                                                                                                                                                                                                                                                                                                 |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Gesamte pgTAP-/RLS-Suite     | 178 bestanden, vorher 144; 34 neue Body-Prüfungen zu Rechten, Eigentümertrennung, Anfragewiederholung, Konflikten, Validierung/Rollback, lokaler Tageszuordnung, Korrektur, Historie, Konfiguration und eindeutigen externen Gruppen.                                                                                                                                                |
| Gesamte Frontend-/Unit-Suite | 68 bestanden, vorher 46; 22 neue Tests zu Dezimalwerten, fehlenden/optionalen Werten, Mehrfachmessungen, DST, BMI-Höhenhistorie, Formularverhalten, Fehlern, Korrektur/Löschung, Zielen, Konflikten, Nutzerwechsel und sitzungsgebundenen Anfragen.                                                                                                                                  |
| Body-Service/API             | Echte lokale Konten A/B mit öffentlichem Schlüssel; Erfassung, Lesen, anonymer/fremder Zugriff, direkte Schreibversuche, Rollback, Idempotenz, konkurrierende Korrekturen, zwei Tagesmessungen, Zielhistorie/BMI und Löschung bestanden. Keine Service-Role-Zugriffe.                                                                                                                |
| Migrations-Replay            | Alle 28 Migrationen unter restriktiven Defaults erfolgreich; zusätzliche bestehende Tests für geerbtes TRUNCATE und PUBLIC-Rechte bestanden; alles zurückgerollt.                                                                                                                                                                                                                    |
| Bestehende Regression        | Routine-Paralleltests, Routine-Service, Auth-/API-Tests, vollständiger lokaler React-/Mailpit-Recoverytest, Routine-Browser und App-Shell-/Einstellungstests bestanden.                                                                                                                                                                                                              |
| Body-Browser                 | Echter lokaler Chrome: Anmeldung, Erfassung über Schnelleingabe, Ziel/Größe, Validierung, Neuladen, Korrektur, Dashboard-/Vorschaudatentrennung, Löschbestätigung und Tastaturfokus bestanden. Leere/befüllte Übersicht und beide Formulare bei 390/768/1440 px in Light/Dark ohne horizontalen Überlauf. Keine Laufzeit-/Konsolenfehler oder Cloud-Anfragen im abschließenden Lauf. |
| Qualität                     | Formatprüfung, Typecheck, Lint, Produktionsbuild und Hosting-CSP-Prüfung bestanden. Haupt-JavaScript-Bundle 792,75 kB, gzip 230,56 kB; bekannte Größenwarnung bleibt, keine Optimierung durchgeführt.                                                                                                                                                                                |

Die React-Verhaltenstests verwenden einen simulierten Service; Service-/API-, pgTAP- und Browsertests prüfen die tatsächliche lokale Datenbank. Die Smartphone-/Tablet-Breiten wurden im Chrome-Browser geprüft, nicht auf echten iOS-Geräten. Bildlich geprüft wurden insbesondere die befüllte mobile Light-Ansicht, die befüllte Desktop-Dark-Ansicht und das mobile Dark-Formular. 25 aktuelle Aufnahmen liegen ignoriert unter `v2-app/qa-screenshots/body/`; sie enthalten ausschließlich synthetische Werte.

Wiederholbare Befehle in `v2-app`, Browserprüfungen nacheinander (alle verwenden Port 5173):

```powershell
npm.cmd run db:test
npm.cmd run test:body
node supabase/tests/replay-permissions.mjs
npm.cmd run test:routines
npm.cmd run test:service
npm.cmd run test:integration
npm.cmd run test:recovery
node supabase/tests/routine-ui.mjs
node supabase/tests/shell-viewport.mjs
npm.cmd run test:body:browser
npm.cmd test
npm.cmd run format:check
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run build
npm.cmd run test:hosting
```

`db:test` wählt nun ausdrücklich `supabase/tests/database`, damit das bereits vorhandene reine Cloud-Metadaten-SQL nicht versehentlich als pgTAP-Test ohne Testplan ausgeführt wird. Alle bestehenden pgTAP-Dateien bleiben enthalten. Erste Testabbrüche wegen fehlender Auth-Schemarechte wurden durch Migration 27 behoben; zu enge Browser-Locators und noch nicht gestartete asynchrone Test-Mocks wurden im Test korrigiert. Diese frühen Fehler werden nicht als bestandene Läufe gezählt.

## Lokaler manueller Praxistest

1. Docker Desktop starten. PowerShell im Projektordner `v2-app` öffnen. Keine Cloud-Befehle und keinen Cloud-Vite-Modus verwenden.
2. Falls der lokale Stack gestoppt ist: `npx.cmd --no-install supabase start --network-id health-os-v2-local`. Eventuell fehlende lokale Migrationen mit `npx.cmd --no-install supabase migration up --local --network-id health-os-v2-local` anwenden. **Kein Reset erforderlich.** Die Migrationen sind auf diesem Rechner bereits angewendet.
3. Lokales Studio unter `http://127.0.0.1:54323` öffnen. Ausschließlich dieses lokale Studio verwenden, nicht das Cloud-Dashboard. Unter Authentication → Users über Add user einen neuen, eindeutig synthetischen Benutzer anlegen, zum Beispiel `synthetic-body-manual@example.test`, und ein eigenes Testpasswort wählen. Falls angeboten, E-Mail-Bestätigung für dieses lokale Testkonto direkt bestätigen. Keine echten Adressen/Gesundheitsdaten und keine Passwörter im Chat oder Repository speichern. Die automatisierten Tests verwenden eigene Zufallskonten, deren Passwörter nicht aufbewahrt werden.
4. Vorhandene `.env.local` enthält auf diesem Rechner die lokale API-Konfiguration; diese wurde ohne Schlüsselausgabe geprüft. `npm.cmd run dev -- --host 127.0.0.1 --port 5173 --strictPort` starten. **Nicht** `--mode cloud-test` ergänzen. `http://127.0.0.1:5173` öffnen und mit dem synthetischen lokalen Konto anmelden.
5. Unter Körper & Performance → Körperentwicklung die leeren Zustände ansehen. Über Körpergröße & Ziel ausschließlich frei erfundene Werte eingeben, den Gültigkeitsbeginn der Größe vor den synthetischen Messzeitpunkt legen und speichern. Die Konfigurationshistorie kontrollieren.
6. Über Messung erfassen ein erfundenes Gewicht mit Komma eingeben; optionale Werte erst bei Bedarf aufklappen. Speichern und neu laden. Eine zweite Messung desselben Tages anlegen: beide müssen erhalten bleiben, die Veränderung wird zur vorherigen Messung angezeigt. Für einen fehlenden optionalen Wert erscheint keine Null.
7. Einen unzulässigen Prozentwert versuchen: Fehlermeldung statt Speicherung. Eine Messung korrigieren, frühere Version in der Änderungshistorie prüfen. Löschen zuerst abbrechen und anschließend bestätigen; die Messung verschwindet aus der aktuellen Übersicht, bleibt als gelöscht nachvollziehbar.
8. Dashboard-Gewichtskarte, getrennten Beispieldatenmodus und zentrale Schnelleingabe prüfen. Light/Dark sowie schmale Browserfenster prüfen. Routinen, Tages-/Wochenplan und Einstellungen müssen weiterhin funktionieren.
9. Abmelden und optional mit einem zweiten lokalen synthetischen Konto anmelden: keine Messungen/Ziele des ersten Kontos sichtbar. Testkonten nicht mit bestehenden Cloud-Konten verwechseln.
10. Vite mit Strg+C stoppen. Bei Bedarf lokalen Stack mit `npx.cmd --no-install supabase stop` stoppen. Nicht zwischenzeitlich eine zweite Instanz starten.

Die bekannte lokale Docker-Portfreigabe bleibt unverändert: nur synthetische Daten verwenden. Es wurde für diesen Auftrag keine LAN-Freigabe eingerichtet. Der vorherige manuelle Cloud-Gerätetest ist keine Geräteabnahme dieses noch ausschließlich lokalen Moduls.

## Bewusste Grenzen und spätere Schnittstellen

- **Modul 1.2:** `createBodyService.load()` liefert aktuelle Messungen, vollständige Korrekturhistorie und Größen-/Zielversionen. Analysen müssen zunächst definieren, wie mehrere Tagesmessungen, Lücken, Schätzwerte und Korrekturen behandelt werden. Erst danach 7-/30-Tage-Trends, Wochen-/Monatsvergleiche, Zunahmerate, Zielpfad und transparente Prognosen mit ausreichender Datenbasis umsetzen. Hier keine vorweggenommene Trend- oder Fortschrittsberechnung.
- **Modul 1.3:** Datenquelle und optionale Geräte-/Importmetadaten sind vorbereitet. Eindeutigkeit `(user_id, source, external_id)` für erste Gruppenversionen verhindert später mehrere Gruppen desselben externen Datensatzes; Korrekturversionen können dieselbe Identität behalten. Importfunktionen sind noch nicht vorhanden. Externe IDs müssen im späteren Import stabil und eindeutig definiert werden. Fehlende externe IDs benötigen dann eine geprüfte Fingerprint-/Reviewstrategie; manuelle Messungen werden bewusst nicht anhand gleicher Tageswerte zusammengeführt. OAuth 2.0, ausschließlich serverseitige Tokens, historische Importe, manueller Sync, Status und gegebenenfalls Webhooks sind später zu prüfen. Keine Withings-App oder Kontoverknüpfung eingerichtet; tatsächliche verfügbare API-Messwerttypen nicht behauptet.
- **Modul 1.4:** Individuelle Messpunkte und Umfangswerte erhalten später eigene Definitionen und Historie, statt den festen Waagenkatalog mit Freitext zu vermischen. Noch nicht implementiert.
- **Modul 1.5:** Noch kein Bucket oder Upload. Später privater Storage mit eigener Nutzer-RLS, Bildkomprimierung, Entfernung unnötiger Metadaten, Ansichten/Galerie/Vergleich, Speichergrenzen und vollständiger Löschbarkeit; Dateien ausdrücklich im Backup-/Restore-Konzept berücksichtigen.
- Der erste Service lädt Historie paginiert vollständig in den Arbeitsspeicher; sichtbare Messungen werden schrittweise angezeigt. Kein Lasttest mit großen Importhistorien und kein transaktionaler Lesesnapshot über mehrere HTTP-Seiten. Vor umfangreichen Importen serverseitige aktuelle Lesesichten und gezielte Abfragen prüfen. Schreiboperationen sind bereits atomar und konfliktgeschützt.
- Keine Echtzeit-/Offline-Synchronisierung, automatische Routineerfüllung, medizinische Bewertung, komplexen Diagramme, Prognosen oder produktive Lösch-/Backupverfahren hinzugefügt. Lokale Daten-/Auth-Konfiguration und Routine Engine bleiben erhalten.
- Produktive Sicherheit/Datenschutz, Cloud-E-Mail-Zustellung, Datensicherung und getestete Wiederherstellung bleiben offen wie in [CLOUD_TEST_DEPLOYMENT.md](CLOUD_TEST_DEPLOYMENT.md). Keine Nutzung echter Gesundheitsdaten und kein Rollout dieses Moduls ohne weitere Freigabe.

Nächster Schritt: manuelle lokale Abnahme von Modul 1.1. Modul 1.2 beginnt erst nach ausdrücklicher Freigabe.
