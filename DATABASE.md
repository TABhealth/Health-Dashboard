# Health OS 2027 – Datenbankdesign

## Prinzipien

PostgreSQL in Supabase ist die Quelle der Wahrheit. Alle fachlichen Tabellen liegen im Schema `public`, sind per RLS geschützt und haben `id uuid primary key default gen_random_uuid()`, `user_id uuid not null references auth.users(id) on delete cascade`, `created_at timestamptz not null default now()` und `updated_at timestamptz not null default now()` – sofern nicht ausdrücklich als globale Referenzdaten markiert. UUIDs werden nie aus dem Client als Berechtigung verwendet.

`source` ist ein Enum: `manual`, `import`, `device`, `derived`. `confidence` ist `high`, `medium`, `low`, `unknown`. Jede Mutation erhält optional `client_request_id uuid`; der Client erzeugt ihn einmal je Schreibversuch für sichere Wiederholungen.

## Kernschema

| Tabelle | Zweck | Wichtige Constraints |
|---|---|---|
| `profiles` | Sprache, Zeitzone, UI-Voreinstellungen | `id = auth.users.id`; `timezone` IANA-String |
| `user_settings` | private Ziele und Modulkonfiguration | unique (`user_id`, `key`); JSONB nur für versionierte Einstellungswerte |
| `daily_logs` | Tageskontext, Schlaf, Stress, Befinden | unique (`user_id`, `local_date`, `timezone`); Wertebereiche 1–10 wenn gesetzt |
| `measurements` | Gewicht, Umfang, sonstige Messwerte | `metric_code`, `value numeric`, `unit`; `measured_at`; `value > 0` je Metrikregel |
| `food_entries` | Mahlzeiten/Lebensmittel | `occurred_at`, `local_date`, `meal_type`; Mengen `> 0` |
| `food_nutrients` | Nährwerte je Food Entry | unique (`food_entry_id`, `nutrient_code`); `amount >= 0` |
| `hydration_entries` | Getränkevolumen | `volume_ml > 0` |
| `workouts` | Trainingseinheit | `started_at <= ended_at` wenn beide gesetzt; `session_type` |
| `workout_sets` | Übung, Sätze, Wiederholungen, Last | `reps >= 0`, `weight_kg >= 0`, Satznummer positiv |
| `activity_entries` | Ausdauer, Schritte, Mobilität, Koordination | Dauer/Distanz/Schritte nie negativ |
| `habit_definitions` | private Gewohnheitsvorlage | unique (`user_id`, `code`); aktiv/inaktiv |
| `habit_entries` | Erledigung/Skala je Tag | unique (`habit_id`, `local_date`); Status-Enum |
| `focus_sessions` | Lernen, Gedächtnis, Fokus | `duration_minutes > 0` |
| `journal_entries` | private Freitext-Notizen | Inhalt begrenzt; niemals in Logs ausgeben |
| `supplement_logs` | private Erledigungsprotokolle | kein Dosierungsrat; unique pro Plan/Tag falls geplant |
| `prevention_items` | private Erinnerungen | optionale Fälligkeit, kein Diagnosestatus |
| `experiments` | Hypothese und Zeitraum | `start_date <= end_date`; Status-Enum |
| `experiment_observations` | Messung/Notiz zum Experiment | gehört zum Experiment desselben Nutzers |
| `data_provenance` | Herkunft für importierte/abgeleitete Daten | Quelle, externe ID, Importzeit, Hash |
| `import_runs` | nachvollziehbare Importläufe | Status, Zähler, keine Rohdatei im Log |

## Referenz- und Erweiterungstabellen

`nutrient_definitions` (Code, Name, Einheit, Kategorie) darf als global lesbare Referenz dienen. `food_catalog` ist erst später zu entscheiden: private Lebensmittel gehören zum Nutzer, gemeinsam nutzbare Kataloge benötigen Lizenz-, Moderations- und Datenschutzkonzept. Ableitungen (Tages-/Wochenaggregate) werden als Views oder reproduzierbare Jobs erzeugt, nie als nicht nachvollziehbare Überschreibung der Rohdaten.

## Beziehungen und Löschverhalten

`food_entries → food_nutrients`, `workouts → workout_sets` und `experiments → experiment_observations` löschen untergeordnet mit `on delete cascade`. Fachliche Primärdaten löschen Nutzer nur bewusst; bei künftigen Audit-Anforderungen wird Soft Delete (`deleted_at`) ergänzt. Referenzdaten dürfen keine privaten Nutzerdaten kaskadierend löschen.

## Provenance und Deduplizierung

Jeder importierte oder abgeleitete Datensatz verknüpft `provenance_id`. `data_provenance` speichert `source`, `provider`, `external_record_id`, `observed_at`, `imported_at`, `payload_hash` und optional Versionsinformationen – keine unnötigen Rohpayloads oder Tokens. Ein partieller Unique-Index verhindert Doppelimporte: (`user_id`, `provider`, `external_record_id`) für vorhandene externe IDs. Ohne externe ID wird ein stabiler `dedupe_key` aus Nutzer, Typ, Zeit, Einheit und normalisiertem Wert verwendet. Kollisionsfälle werden als Review markiert, nicht blind zusammengeführt.

## V2-Startmigration: Profile und Einstellungen

Die erste V2-Migration liegt in `v2-app/supabase/migrations/20261201000000_create_profiles_and_user_settings.sql`.
Sie verändert weder `daily_logs`, `dashboard_states` noch `food_vault` aus V1.

| Tabelle | Spalte | Typ | Zweck und Schutz |
|---|---|---|---|
| `profiles` | `id` | `uuid` | Primärschlüssel und Foreign Key auf `auth.users(id)`; genau ein Profil je Konto |
| `profiles` | `locale` | `text` | Sprach-/Gebietscode, Standard `de`, Format-Constraint |
| `profiles` | `timezone` | `text` | IANA-Zeitzone, Standard `UTC`, gegen PostgreSQL-Zeitzonenliste validiert |
| `profiles` | `created_at`, `updated_at` | `timestamptz` | UTC-Zeitstempel; `updated_at` wird per Trigger aktualisiert |
| `user_settings` | `user_id` | `uuid` | Primärschlüssel und Foreign Key auf `auth.users(id)`; genau eine Einstellung je Konto |
| `user_settings` | `weight_unit`, `distance_unit`, `volume_unit`, `energy_unit` | `text` | Private Anzeigeeinheiten mit engen erlaubten Werten und neutralen metrischen Defaults |
| `user_settings` | `week_starts_on` | `smallint` | Wochenbeginn 0–6, Standard Montag (`1`) |
| `user_settings` | `created_at`, `updated_at` | `timestamptz` | UTC-Zeitstempel; `updated_at` wird per Trigger aktualisiert |

Es gibt bewusst kein JSONB-Feld und keine Gesundheitsziele in dieser Phase. Neue Auth-Konten erhalten
per Trigger beide Datensätze mit den genannten Defaults. Beim späteren Anwenden der Migration
werden vorhandene Auth-Konten idempotent mit denselben nicht-sensitiven Defaults ergänzt; V1-Daten
werden dabei nicht gelesen oder kopiert.

### RLS- und Berechtigungsmodell der Startmigration

RLS ist für beide Tabellen aktiv. Die Rolle `authenticated` hat nur `SELECT`, `INSERT` und `UPDATE`;
es gibt bewusst kein `DELETE`-Recht. Jede Operation besitzt eine eigene Policy:

- Lesen: `id = auth.uid()` beziehungsweise `user_id = auth.uid()`.
- Einfügen: `WITH CHECK` erlaubt nur den eigenen Schlüssel.
- Ändern: `USING` wählt nur die eigene Zeile und `WITH CHECK` verhindert eine Änderung der
  Benutzerzuordnung.
- `anon` besitzt keinerlei Tabellenrechte. Dadurch scheitert anonymer Zugriff explizit.

Die Triggerfunktionen sind nicht direkt für `public` aufrufbar. Konto- und Einstellungenlöschung
erfolgen nicht über die App; beim Löschen eines Auth-Kontos entfernt der Foreign Key die eigenen
Datensätze kaskadierend.

### Teststatus und lokale Voraussetzungen

Die Migration `20261201000002_atomic_user_settings.sql` ergänzt die Funktion
`health_os_v2_save_settings`. Sie verwendet `SECURITY INVOKER`, ermittelt die Identität über
`auth.uid()` und akzeptiert keine Benutzer-ID. Beide Updates erfolgen innerhalb einer
Datenbanktransaktion unter den bestehenden RLS-Policies und Constraints. Nur `authenticated` darf
die Funktion ausführen. Fehlt eine der beiden Zeilen oder verletzt ein Wert einen Constraint,
schlägt der gesamte Aufruf fehl. Ein Backfill ist nicht erforderlich. Lokal wurden vor und nach
einem vollständigen Reset insgesamt 30 pgTAP-Tests erfolgreich ausgeführt, darunter Rollback und
anonymer Zugriff.

`v2-app/supabase/tests/database/20261201000000_profiles_and_user_settings.test.sql` prüft mit drei
synthetischen Konten die Auth-Trigger, Defaults, erlaubte eigene Zugriffe, fremde Lese-/Schreib-
versuche, Manipulation von `user_id`, Constraints, fehlende DELETE-Berechtigung und anonymen Zugriff.

Die Tests wurden am 1. Dezember 2026 lokal vor und nach einem lokalen Reset ausgeführt: jeweils 20/20
bestanden. Eine zweite Migration entzieht ausdrücklich DELETE-Rechte, die Supabase standardmäßig
gewährt. Der Vector-Logdienst kann die Docker-API über IPv6 nicht erreichen; die Datenbanktests sind
davon unabhängig. Docker veröffentlicht lokale Ports derzeit auf allen Schnittstellen; vor Nutzung
mit sensiblen Daten muss die Loopback-Bindung eingerichtet und geprüft werden.

Zur
reproduzierbaren Ausführung werden beide Werkzeuge benötigt, danach `npx supabase init`,
`npx supabase start`, `npx supabase db reset` und `npm.cmd run db:test` im Ordner `v2-app`. Diese
Schritte laufen lokal und stellen keine Verbindung zur produktiven Supabase-Datenbank her.

## RLS-Muster

Für jede private Tabelle gilt mindestens:

```sql
alter table public.measurements enable row level security;
create policy "Users manage own measurements"
on public.measurements for all to authenticated
using (auth.uid() = user_id) with check (auth.uid() = user_id);
```

Die konkrete Migration wiederholt und testet dieses Muster pro Tabelle. Child-Tabellen prüfen Besitz über Join zum Elternobjekt, falls sie kein eigenes `user_id` tragen; bevorzugt tragen sie zur Vereinfachung und Indexierung ebenfalls `user_id` mit passendem Foreign-Key-/Trigger-Schutz. Storage-Buckets sind privat; Objektpfade beginnen mit der User-ID, Policies erlauben ausschließlich den eigenen Präfix. Kein Bucket wird öffentlich für Exporte oder Gesundheitsanhänge gemacht.

## Migrationen und Tests

Migrationen sind nur vorwärtsgerichtete, nummerierte Dateien in `supabase/migrations`. Jede enthält Tabellen, Indizes, Constraints, RLS, Policies und gegebenenfalls sichere Backfills. Kein manuelles produktives SQL außerhalb einer reviewten Migration. Lokale/Preview-Tests verwenden ausschließlich synthetische Konten und Gesundheitsdaten.

Pflichttests: Migration auf leerer DB, Constraint-Fehler, Besitzer kann CRUD, Fremdnutzer erhält keine Zeilen/Objekte, anonymer Zugriff scheitert, Dedupe ist idempotent, lokales Datum am DST-Wechsel korrekt. Erst nach Review darf eine Migration separat in ein Zielprojekt angewandt werden.
