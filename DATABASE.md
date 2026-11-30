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
