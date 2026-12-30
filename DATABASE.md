## Migration 75 · Krafttrainingsvorlagen

[20261225000001_strength_plan_editor.sql](v2-app/supabase/migrations/20261225000001_strength_plan_editor.sql) ergänzt strength_save_plan. Der authentifizierte Aufruf speichert die Vorlage und ihre Sätze transaktional. Die bisherige Vorlagen-ID schützt vor veralteten Änderungen. Bestehende Trainings und Vorlagen werden bei der Migration nicht geändert.

## Migration 74 · Routinenverwaltung

[20261224000001_routine_management.sql](v2-app/supabase/migrations/20261224000001_routine_management.sql) ergänzt routine_category_changes. Schlüssel aus Konto, Routine und Revision. effective_day bezeichnet den lokalen Geltungsbeginn gemäß Profil, through_version die letzte zum Änderungszeitpunkt bekannte Regelfassung. Ohne Änderung gilt die bisherige Kategorie. Kein Umschreiben vorhandener Zeilen. Der Plansnapshot liest die Kategoriehistorie mit.

manage_routine sperrt die eigene Definition und vergleicht Änderungszeit, letzte Fassung und Kategorierevision. Nur authentifizierter Aufruf über die bestehende Identitäts- und MFA-Prüfung. Dedizierte Rolle ohne Login oder RLS-Umgehung, keine direkten Schreibrechte für Clients auf der neuen Tabelle. Endgültiges Löschen entfernt in einer Transaktion Verknüpfungen zu Krafteinheiten, instanzbezogene Statusereignisse, Instanzen und die Definition mit abhängigen Fassungen, Pausen, Kategorien und Messroutinenzuordnung. Eigenständige Aufgaben, Messungen und Trainings bleiben erhalten.

## Migration 73 · Tageszähler (V2-Produktion)

20261223000001_daily_counts.sql ergänzt activity_trackers.multiple (Standard aus) und activity_marks.executions (positiv, bisherige Markierungen jeweils 1). Der Schlüssel aus Konto, Tracker und lokalem Tag bleibt bestehen. edit_tracker prüft Revision und Profilzeitzone. Ein Wechsel zu Einzelerfassung bewahrt höhere historische Zahlen. Änderungen an solchen Tagen reduzieren den Wert schrittweise. Die Jahresansicht liest die vorhandenen Tageszeilen.

routine_versions.daily_target gilt für die jeweilige Version und ist standardmäßig 1. create_counted_routine verwendet die Rechte des aufrufenden Kontos und legt Definition und Version atomar an. routine_status_events speichert bei Mehrfachroutinen den erreichten Stand in executions und für wiederholte Anfragen die ursprüngliche Aktion in requested_status. Alte Ereignisse bleiben unverändert. Die Routinenrolle darf für den Mindeststand nur eigene Kraftverknüpfungen über instance_id und user_id prüfen. Keine direkten neuen Schreibrechte für Nutzer auf Ereignisse oder Markierungen.

## Dashboard-Tracker · V2-Produktion 20261222000001 bis 20261222000003

activity_trackers speichert je Konto ID, Namen, Archivstatus und Revision. activity_marks verwendet Konto, Tracker und lokales Datum als gemeinsamen Schlüssel. Löschen entfernt nur die zugehörigen Markierungen, Archivieren erhält sie unverändert. RLS beschränkt Lesezugriffe auf den Eigentümer mit bestehender MFA-Prüfung. Nur edit_tracker schreibt unter der Rolle hos_tracker_writer mit Identitäts-, Revisions- und Tagesprüfung in der Profilzeitzone. Jede Änderung sperrt zuerst den Tracker und scheitert bei veralteter Revision atomar. Layoutvalidierung akzeptiert zusätzlich tracker. Alte Anordnungen bleiben gespeichert und werden beim Laden vor sync ergänzt. Kein Backfill. Die zweite Migration verwendet den bestehenden reinen Identitätshelfer ohne Routinenzugriff und ergänzt restriktive MFA-Policies. Die dritte vergibt das Ausführungsrecht auf die MFA-Prüfung über deren Eigentümer.

# Health OS 2027 – Datenbankdesign

## Migration 69 · Dashboard-Bereiche

20261221000001_dashboard_supplements.sql erweitert ausschließlich die bestehende Validierung für die zusätzliche Bereichs-ID supplements. Sieben bisherige oder acht neue IDs sind zulässig. Keine Änderung gespeicherter Datensätze, Tabellen, Policies oder Rollen. Die Oberfläche ergänzt bei alten Layouts Supplements hinter Routinen und übernimmt deren Sichtbarkeit einmalig. Die neue Reihenfolge wird erst beim Speichern geschrieben. Die bisherigen IDs activity und strength stehen für die Aktivitätsansicht einschließlich Siebentagesdetails und die kombinierte Wochenübersicht. Zusammen mit Migrationen 68 und 70–72 angewendet.


## Migration 68 · Dashboard, Korrekturen und Ziele

20261216000001_finalization.sql legt drei zusätzliche Tabellen ohne Rückschreibung in Bestandsdaten an. Alle verwenden RLS mit Kontobindung, restriktiver MFA-Policy und expliziten Spaltenrechten. Kein anonymer Zugriff oder direktes Löschen. Bei Kontolöschung greifen die Fremdschlüssel.

- dashboard_layouts speichert pro Konto die Reihenfolge der sieben Bereiche und acht Kennzahlen sowie ausgeblendete IDs. Vor dem ersten Speichern gilt der Standard. Vollständigkeit, mindestens ein sichtbarer Inhalt und fortlaufende Revision werden geprüft. Die Oberfläche schreibt nur gegen die geladene Revision und lädt bei einem Konflikt neu.
- measurement_adjustments protokolliert Original, Ersatz oder Rücknahme mit Serverzeit. Schlüssel sind Konto, Domäne, lokaler Tag, Messidentität und Revision. Gleichzeitige Korrekturen werden pro Konto serialisiert. Nur Anhängen ist zulässig. Format und Revisionsfolge werden serverseitig kontrolliert, fachliche Grenzen zusätzlich beim Eingeben und Anwenden. Einträge ohne passendes Original bleiben wirkungslos.
- goal_changes erfasst vorigen und neuen Stand bei tatsächlichen Änderungen an Ernährungs-, Kraft- und Apple-Zielen im selben Schreibvorgang. Ein direkter Eintrag wird vom Trigger abgelehnt. Die Apple-Schreibrolle darf nur eigene Apple-Zieländerungen protokollieren. Ringziele und Körperziele behalten die bisherige eigene Versionierung. Kein nachträgliches Erfinden alter Zielstände. Ernährung und Schlaf verwenden für ausgewählte Tage den letzten Tagesstand in der Profilzeitzone. Kraft- und Wochenübersicht vergleichen mit dem aktuellen Ziel.

## Mobilität & Haltung · Migration 67

Am 15.12.2026 nach lokaler Prüfung als einzige ausstehende Migration im V2-Produktionsprojekt angewendet. Die anschließende Prüfung der Systemkataloge bestätigte Versionsstand, RLS, Eigentümer- und MFA-Regeln, Spaltenrechte und Funktionszugriffe. Keine Abfrage von Nutzerdaten.

`20261215000002_mobility.sql` ergänzt ausschließlich neue Objekte. Kein Backfill. Eigene Übungen (`mobility_exercises`), Programme (`mobility_programs`) und Einheiten (`mobility_sessions`) haben getrennte, fortlaufende Revisionen pro Konto und ID. Die zwölf Bibliotheksschlüssel sind in der Anwendung und der Datenbankprüfung aufeinander abgestimmt. Ein Programm umfasst 1–100 geordnete Schritte mit Übungsreferenz, 1–3600 Sekunden und 1–999 Wiederholungen. Eigene Übungen werden bei Trainingsstart aus der aktuellen Bibliothek aufgelöst.

Einheiten referenzieren eine konkrete Programmfassung über einen kontogebundenen Fremdschlüssel. Lokaler Tag und Profilzeitzone bleiben bei reinen Dauerkorrekturen erhalten. Die letzte Revision entscheidet vor der Zeitraumfilterung, auch bei Verschiebungen und logischem Löschen. Alte Revisionen bleiben gespeichert. Die Lesefunktion `mobility_snapshot` arbeitet mit den Rechten des Aufrufers und liefert für den Routinenplan keine Übungsanleitungen oder Schrittlisten.

RLS mit Eigentümerprüfung und restriktiver MFA-Regel auf allen drei Tabellen. Nur authentifizierte Nutzer dürfen eigene Zeilen lesen und definierte Spalten anfügen. Kontokennung und Zeitzone werden serverseitig bestimmt. Eine Transaktionssperre je Konto, Revisionsprüfung und zusammengesetzte Primärschlüssel schützen vor konkurrierenden Überschreibungen. Keine direkten Änderungs- oder Löschrechte.

## Supplements und Routinen · Migration 66

Am 15.12.2026 lokal geprüft und im V2-Produktionsprojekt angewendet. Die anschließende Prüfung der Systemkataloge bestätigte den Migrationsstand, RLS mit Eigentümer- und MFA-Regeln, eingeschränkte Schreibrechte und die Ausführungsrechte beider öffentlichen Funktionen. Keine Abfrage von Nutzerdaten.

`20261215000001_supplements.sql` ergänzt zwei Tabellen ohne Bestandsänderung. `supplement_versions` enthält pro Konto und Supplement fortlaufende Fassungen mit lokalem Gültigkeitsbeginn, Name, Tagesmenge, Form und Aktivstatus. Die feste Wirkstoffliste einer Fassung ist ein gemeinsam validiertes JSONB-Array mit Name, positiver Tagesdosis und Einheit. Die Dosis gilt für die gesamte Tagesmenge. Keine Multiplikation mit der Stückzahl.

`supplement_intakes` referenziert die konkrete Fassung über Konto, Supplement und Versionsnummer. Jede Bestätigung, bewusste Auslassung oder Rücknahme erzeugt einen neuen Stand je lokalem Tag. Zeitstempel werden serverseitig erzeugt. RLS mit restriktiver MFA-Regel, Eigentümerprüfung und expliziten Spaltenrechten. Nur eigene Zeilen lesen und anfügen. Keine direkten Änderungen oder Löschungen. Eine Transaktionssperre je Konto und Supplement serialisiert parallele Eingaben. Veraltete Revisionen, künftige Einnahmen und nachträgliche Planänderungen auf bereits protokollierten Tagen werden abgewiesen.

`supplement_snapshot` liefert Fassungen und die jeweils letzte Entscheidung in einem gemeinsamen Lesestand. Die Routine-Engine leitet daraus den Tagesabschluss ab. Kein weiterer Statusdatensatz. `routine_versions.module_path` ist ein optionaler, auf interne Modulpfade begrenzter Verweis. `create_linked_routine` legt Definition und erste Fassung atomar unter den Rechten des Aufrufers an.

## Krafttraining · Migrationen 63–65

`20261214000008_strength_completed.sql` ergänzt `strength_sessions.calories_kcal` (optional, 0 bis 999999, höchstens zwei Nachkommastellen) und `strength_routine_links.completion_revision`. Kein Backfill. Ein fehlender Verbrauch bleibt NULL und wird nicht als Nahrungszufuhr oder Apple-Aktivitätsenergie verbucht.

`strength_correct_completed` prüft Anmeldung einschließlich MFA, Eigentümer, Abschluss und Revision unter Zeilensperre. Nur authenticated darf aufrufen. Die dedizierte Rolle health_os_strength_edit hat kein Login und keinen RLS-Bypass. Änderungen an Sätzen oder Verknüpfungen machen ältere Bearbeitungsstände ungültig. Datumskorrekturen erhalten Startuhrzeit und Zeitzone. Nicht existierende Ortszeiten werden abgelehnt.

Datumswechsel und Löschung lösen die bisherige Routinezuordnung atomar. Nur ein noch zuordenbarer Abschluss wird über den vorhandenen Statusdienst zurückgesetzt. Bei alten Links ohne gespeicherte Revision müssen Link und letztes Abschlussereignis aus derselben Transaktion stammen. Spätere unabhängige Statusänderungen bleiben erhalten. Bei einer Sperre scheitert der gesamte Vorgang. Ein neues Datum wird nicht automatisch einer anderen Routine zugewiesen.

Löschen entfernt Einheit und Trainingssätze. Die Routinenhistorie und die unabhängige Vorlage bleiben bestehen. Änderungen an abgeschlossenen Einheiten benötigen eine Verbindung. Die Offline-Warteschlange für Sätze bleibt erhalten.

Migration 64 übernimmt bestehende Vorlagen mit den bisherigen Planfeldern unter einer gemeinsamen Schreibsperre. Der Abgleich von Vorlagennamen und Satzanzahl bricht bei unvollständiger Übernahme die gesamte Migration ab. `strength_templates` gehört zum Konto. Die ursprüngliche Trainings-ID ist nur eine Herkunftskennung. `strength_template_sets` gehört ausschließlich zur Vorlage.

Beim Speichern einer Vorlage werden Übung, Reihenfolge, Seite, Satzart, Last, Wiederholungen und Haltedauer kopiert. Spätere Änderungen am Training verändern diese Kopie nicht. Der Start liest die Vorlage in einem konsistenten Datenbankstand und erstellt neue, offene Sätze. Verbrauch, Trainingsdauer und Abschlussstatus werden nicht übertragen. Entfernen bei bestehendem Training über dessen Vorlagenaktion, nach Löschung separat unter Vorlagen. Direkte Schreibrechte auf die beiden Tabellen sind für App-Nutzer gesperrt. Migration 65 erzwingt die bestehende restriktive MFA-Richtlinie zusätzlich zur Eigentümerprüfung.

## Health Auto Export · Tagesquellen, Migration 62

`20261214000007_hae_daily_sources.sql` erweitert die private Prüfung um optionale Kategorien und ausgelassene Reihen ohne Backfill. Das bestehende Server-RPC prüft den Zugang einschließlich ausgelassener Messarten. Für HOS-01 sind nur festgelegte Kombinationen aus `SPLIT` oder `LABEL` und zulässiger Messart möglich. Die Quelle für einen neuen Tag darf ausschließlich bereits bestätigte Bestandteile derselben Messart, Zeitzone und Person kombinieren. Bestehende Werte behalten den Revisionsschutz.

Bei einer Quellenprüfung können unabhängige Messarten unter derselben Kontosperre sofort verarbeitet werden. Der Rest bleibt als separates Paket zur Entscheidung. Herzfrequenz-Minimum, -Mittel und -Maximum bleiben zusammen. Fehler rollen die Transaktion zurück. Die Bestätigung übernimmt die zugehörigen Diagnosekategorien in die Historie. Unveränderte öffentliche Signaturen und Ausführungsrechte.

V2 am 14.12.2026 nach Migration 61 und 62 rein lesend geprüft. Keine ausstehenden Migrationen. Die Definitionen von `hae_commit`, `hae_format_batch`, `hae_review`, `hae_status`, `process` und `protect_reading` entsprechen dem lokalen Prüfstand. RLS, Eigentümerrichtlinien, Rollengrenzen und gesperrter direkter Zugriff auf die neuen Spalten bestätigt. Keine Prüfung personenbezogener Inhalte oder produktiven Testimporte.

## Health Auto Export · Trainingsquellen, Migration 61

`20261214000006_hae_workout_sources.sql` prüft JSON-v2-Trainings unter der bestehenden Kontosperre nach Eigentümer und UUID. Die Zeile für die Trainingsdauer bindet Quelle, Zeitfenster und Sportart. Zusatzwerte benötigen dasselbe Training, Serien weiterhin ihre eigene Zeitidentität. Der bisherige Stream sichert Datenart und Zeitzone. Die Statusansicht zeigt die tatsächlich gespeicherten Trainingsquellen. Kein Backfill, keine neuen öffentlichen Rechte oder Signaturen. Bestehende Prüfungen behalten Paket-, Revisions- und Änderungsvergleich. Eine Mischung aus abgelösten und neuen Werten desselben Trainings wird abgewiesen.

## Health Auto Export · Sammeldiagnose, Migration 60

`20261214000005_hae_series_diagnostics.sql` ergänzt optionale feste Fehlerkategorien in `hae_private.runs` und `hae_private.failures` sowie ausgelassene Messarten in den Läufen. Keine Nachbefüllung. Bestehende RLS und Eigentümerprüfung in `hae_status()` bleiben erhalten. Nur der Server über `service_role` darf `hae_format_batch` aufrufen. Die Funktion läuft mit der beschränkten Rolle `health_os_hae` und leerem Suchpfad. Sie prüft Kategorien, sperrt pro Eigentümer, kontrolliert Token und Geltungsbereich erneut und verwendet die bestehende Importtransaktion. Eine ausstehende Bestätigung führt zum Rollback der Teilübernahme. Keine direkten neuen Tabellenrechte. Reihenfolge bei Veröffentlichung zuerst Migration, dann Anzeige und Edge Function. [Statuscodes und Grenzen](HEALTH_AUTO_EXPORT.md).

## Quellenwechsel und Korrekturen · 14.12.2026

Für V2 erweitert `20261214000004_hae_format_diagnostics.sql` ausschließlich die Liste zugelassener 422-Codes. Keine Nachbefüllung, Rechteänderungen oder neuen Datenfelder. Die 409-Liste und die Zulässigkeit eines fehlenden Detailcodes bleiben erhalten. Reihenfolge der Veröffentlichung ist zuerst die Migration, dann der Handler.

Migration `20261214000003_hae_stand_conflicts.sql` erlaubt bei 409 ausschließlich feste Fehlerkategorien oder einen leeren Grund. Die 422-Liste bleibt erhalten. Keine Nachbefüllung. Bei identischen Prüfdifferenzen vergleicht der Worker abweichend sortierte Tagespakete einschließlich aller Felder und Häufigkeiten. Bestehende Prüf-IDs und ursprüngliche Pakete bleiben erhalten. Keine neuen Rollen, Rechte oder öffentlichen Schnittstellen.

`20261214000002_hae_reconcile.sql` ergänzt die interne Revisionsmarke `auto_revision` mit Startwert 1. Bereits korrigierte Werte bleiben geschützt. Nur eine automatisch erlaubte Erhöhung zieht die Marke mit der Revision nach. Sobald eine Korrektur von Hand bestätigt wurde, bleiben weitere Abweichungen für diesen Wert prüfpflichtig. Der Worker erhält nur das zusätzliche Spaltenrecht UPDATE. Die Quellenfreigabe für Tagesdaten folgt aus tatsächlich übernommenen Werten und ihren Vorversionen je Konto und Messfamilie. Bekannte abgelöste Stände zählen als Wiederholungen, auch in gemischten Paketen.

`20261214000001_hae_review.sql` erweitert den Import um eine Prüfung vor der Übernahme. Kein Reset und keine Änderung bestehender Messwerte oder Zugangsrechte. Die bisherige letzte Ablehnung wird einmal je Zugang in die Fehlerhistorie übernommen. Alte Erfolge behalten eine leere Zugangszuordnung, frühere Fingerabdrücke bleiben gültig. Vor der Migration verlorene Vorversionen sind nicht rekonstruierbar.

- `hae_private.process` läuft mit den eingeschränkten Rechten des aufrufenden Workers. `hae_commit` bleibt ausschließlich serverseitig. `hae_review` steht ausschließlich authentifizierten Konten mit der bestehenden MFA-Prüfung zur Verfügung. Keine direkten Clientrechte. RLS trennt auch Prüfvorschläge, Vorversionen und Fehler.
- Der Worker prüft unter Kontosperre die gesamte Lieferung vor dem Schreiben. Gruppierung und Zeitzone bleiben je Messfamilie fix. Tageswerte haben genau einen Zeitanker pro lokalem Tag. Eine gemeinsame Quellenangabe wird für Tageswerte sortiert, keine Addition von Gerätezeilen. Die aktuelle Streamquelle beschreibt die letzte übernommene Auswahl, keine rückwirkende Zuschreibung. Bei Einzelwerten verhindert die Datumsgrenze im Stream überlappende Gerätewechsel.
- `reviews` enthält höchstens ein offenes, normalisiertes Paket pro Zugang und seine Änderungsübersicht. Kein vollständiger HTTP-Body und keine Zugangsdaten. 48 Stunden gültig, abgelaufene Einträge werden beim nächsten erfolgreichen Verarbeitungsvorgang desselben Kontos bereinigt. Widerruf, Rotation und Entscheidung entfernen den offenen Eintrag. Der Status liefert nur die kontogebundene Übersicht. Die Entscheidung prüft Gültigkeit, Bindung und Revision erneut. Ein konkurrierender Stand macht den Vorschlag unbrauchbar. Verwerfen und neu senden.
- `history` bewahrt künftig frühere Werte, Quelle, Zeitraum und Importzeit pro Revision. `superseded` verhindert die Rückkehr zu abgelösten Werten. `failures` enthält ausschließlich Zugang, Konto, Zeitpunkt und freigegebene Fehlercodes. `runs` enthält neue Zuordnungen und Zähler. Maximal 100 erfolgreiche und 100 klassifizierte Fehlerereignisse je Konto. Keine automatische Löschung von Messhistorie. Die Größenanzeige umfasst das private Schema.

## Quellenbindung für Health Auto Export

`20261213000002_hae_stream_sources.sql` trennt das Zugangslabel (`tokens.source`, RPC-Parameter `p_source`) vom Quellenfeld der Messung. `hae_commit` prüft weiterhin Token, Gruppe, Datenart und die unter Kontosperre gebundene Kombination aus Quelle, Gruppierung und Zeitzone je Messfamilie. Körperrevisionen übernehmen den gemeldeten Gerätenamen. Keine Änderungen vorhandener Daten, Rollenrechte oder RPC-Signaturen. `hae_status()` projiziert aus `hae_private.streams` nur die eigenen Messfamilien mit Quelle, Gruppierung und Zeitzone. Die JSON-Rückgabe benötigt keinen neuen generierten Typ. Details im [Importvertrag](HEALTH_AUTO_EXPORT.md).

## Lokale Sicherheitsmigrationen vom 12.12.2026

- `20261212000001_health_mfa.sql` prüft über eine abgeschirmte Sicht auf bestätigte Faktoren den AAL-Wert der Sitzung. Restriktive Richtlinien ergänzen vorhandene RLS-Regeln in public und storage.objects. Die gemeinsame Aufruferfunktion prüft auch privilegierte Anwendungs-RPCs. Bei neuen Tabellen die zusätzliche Richtlinie ausdrücklich ergänzen. Keine Änderung verwalteter Auth-Tabellen.
- `20261212000002_hae_access.sql` ersetzt die bisherige Tokenausgabe. Keine implizite Gruppenzuteilung. Bei nicht widerrufenen Alttokens bricht die Migration ab. Erst Bestand prüfen und Widerruf separat klären. `hae_private.requests` hält je Konto und für unbekannte Tokens jeweils nur ein Minutenfenster. Zugriff ausschließlich über die bestehende Worker-Rolle. Fremde Ersetzung und abweichende Gruppen scheitern, Import prüft jede normalisierte Zeile transaktional. Neue Typen lokal generiert.
- [Betrieb und Grenzen](SECURITY_OPERATIONS.md). Stand 53 lokal und im bestätigten V2-Testprojekt, 26 zusätzliche restriktive Richtlinien in der Cloud.

**Cloud-Teststand vom 5. Dezember 2026:** Nach ausdrücklicher Freigabe alle elf ausstehenden Migrationen ausschließlich im V2-Projekt `xdldkdhzybggvtvkvedt` angewendet; lokal und Cloud jetzt 36 Migrationen. Privater JPEG-Fotobucket, Eigentümer-Policies, RLS und effektive ACLs lesend sowie mit normalen A/B-/anonymen API-Sitzungen geprüft. Zwei neue synthetische Cloud-Testkonten und deren Testdaten wurden anschließend entfernt. Withings-Strukturen bleiben leer/inaktiv, keine Edge Functions und kein Scheduler. Ältere Angaben zu 25 Cloud-Migrationen und ausschließlich lokalen Modulen sind historische Zwischenstände. [Ausführung und Prüfgrenzen](CLOUD_TEST_DEPLOYMENT.md)

**Module 1.4 und 1.5:** Migration `20261205000001_body_tape_and_photos.sql` ergänzt private Messpunkte, revisionsgeschützte Umfangswerte, eine Routinezuordnung pro Konto und den privaten Bucket `body-progress-photos`. Die Fotodatei ist der einzige persistente Fotodatensatz. Die Regeln gelten pro Eigentümer und validiertem Monat/Perspektivenpfad. Speicher- und Löschgrenzen stehen in [body-tape-photos.md](v2-app/docs/body-tape-photos.md).

## Modul 1.3.3a – unverändertes Schema, Demo-Isolation geplant

Weiterhin 34 lokale Migrationen; in diesem Vorbereitungsauftrag keine Schema-/Rechteänderung und keine Cloud-Abfrage. Bestehende Connections/OAuth/Worker sind fest auf Mock begrenzt. Ein späterer offizieller Demo-Test benötigt eine neue vorwärtsgerichtete Isolationsmigration für `withings-demo`, Umgebung/App-Bindung der OAuth-Vorgänge, getrennte Tokenkontexte und umgebungsgebundene externe Messwertidentitäten; keine Umwidmung vorhandener Daten. Dokumentierter Cloud-Stand 25 ist vor einer Freigabe erneut zu prüfen. Konkrete Migrationslücke und Sicherheitsanforderungen: [withings-official-demo.md](v2-app/docs/withings-official-demo.md).

## Modul 1.3.3 – private lokale Mock-OAuth-Grundlage

Zwei neue lokale Migrationen (`20261203000004_mock_oauth.sql`, `20261203000005_oauth_execute_boundary.sql`) ergänzen OAuth-Vorgänge, Laufzeitzustand und den verschlüsselten Tokenkontext. Lokal jetzt 34 Migrationen; keine Cloud-Anwendung, kein Reset und kein Backfill. Explizite service-only RPC, eigene NOLOGIN-/NOBYPASSRLS-Rolle, RLS auf sämtlichen neuen Metadaten; normale Nutzer erhalten weder Token- noch direkte Metadatenrechte. 29 zusätzliche und insgesamt 250 lokale DB-Tests bestanden. Der zweite Patch korrigiert einen durch effektive ACL-Tests entdeckten Besitzer-/Rechtefehler. Nach ausdrücklicher Nutzerfreigabe wurde die Reihenfolge in der neuen unveröffentlichten Migration korrigiert; vollständiger rollback-only Replay aller 34 Migrationen unter restriktiven Defaults bestanden. Tabellen-/Spaltenverträge, ACLs und Einschränkungen: [local-oauth.md](v2-app/docs/local-oauth.md).

## Modul 1.3.2 – lokale Importgrundlage

Vier neue vorwärtsgerichtete Migrationen `20261203000000` bis `20261203000003`, insgesamt **32 lokal**. Kein Reset oder Backfill, vorhandene Demo-Daten erhalten, kein Cloud-Zugriff. Das nicht exponierte Schema `imports_private` enthält `connections`, die ungenutzte verschlüsselte Tokenhülle `credentials`, `jobs`, `records` und `page_receipts`. Alle mit RLS, explizit ohne direkte API-Rollen-/PUBLIC-Rechte. Dedizierte `health_os_import_rpc` ohne LOGIN/INHERIT/BYPASSRLS, Tabellenbesitz oder dauerhaftes CREATE. Nur sechs Worker-RPCs für service_role und eine nach eigener `auth.uid()`/Wrapper gefilterte Status-RPC für authenticated. Keine fremden Owner- oder Provider-IDs im öffentlichen Status.

Importe schreiben ausschließlich neue Withings-Versionen/Werte in die bestehenden Body-Tabellen, nie manuelle Datensätze oder Ziele. Seitenbeleg, Werte, Herkunft und Checkpoint werden atomar geschrieben; exklusiver Worker mit Generation/Lease, konservativer Abschlusscursor, Inhalts- und Anfrageidempotenz. Die vorhandenen acht bestätigten Typen werden doppelt validiert, unvollständige Gruppen zurückgestellt. Keine Annahme über echte Löschereignisse. Effektive Rechte, Rollback, Uhrabweichung, direkter Zugriff, Nutzertrennung und geschützte manuelle Quellen getestet. **221 pgTAP-Prüfungen bestanden**, Replay aller 32 Migrationen mit restriktiven Defaults zurückgerollt. Generierte öffentliche Datenbanktypen aktuell; private Secret-Tabellen bewusst nicht ins Frontend-Typmodell übernommen.

Tabellen/Spalten, Constraints, sämtliche RPCs/Rechte, Korrekturmigrationen und Grenzen: [local-import-foundation.md](v2-app/docs/local-import-foundation.md). OAuth-State und nutzbare Token-/Schlüsselverwaltung sind spätere Schritte, keine fertige Funktion. Der frühere Cloud-Stand wurde nicht neu geprüft oder verändert.

## Modul 1.2 – keine zusätzliche Migration

Analysen verwenden ausschließlich die aktuellen Revisionen und vorhandene Zielhistorie aus Modul 1.1. Gleitende Mittelwerte, Tagesauswahl, Statistik, Zielpfad und Prognosen werden nicht redundant gespeichert. Bestehende Indizes `(user_id,id)` bzw. `(user_id,revision)` unterstützen den jetzt cursorbasierten vollständigen Abruf. Lokal bleiben 28 Migrationen, Cloud unverändert 25; kein Schema-/Rechteeingriff und keine neue Typengenerierung. Regeln und Grenzen: [BODY_ANALYTICS.md](BODY_ANALYTICS.md).

## Modul 1.1 – ausschließlich lokales Körperdatenfundament

Drei neue Migrationen `20261202000001` bis `20261202000003` ergänzen `body_metric_definitions`, `body_measurement_versions`, `body_measurement_values` und die private, versionierte `user_settings`-Erweiterung `body_setting_versions`. Lokal sind jetzt 28 Migrationen angewendet; die Cloud bleibt unverändert bei 25. Keine V1-Daten oder persönlichen Zielwerte übernommen. Die Planungstabelle `measurements` weiter unten ist für dieses Modul durch diese konkrete Umsetzung ersetzt.

Eigene Daten sind ausschließlich lesbar und über zwei transaktionale, revisionsgeschützte RPCs änderbar. Korrektur/Löschung erzeugen neue Versionen; direkte API-Schreibrechte fehlen. RLS bleibt auch für die dedizierte RPC-Rolle ohne BYPASSRLS aktiv. BMI ist nicht gespeichert, sondern anhand der zum Messzeitpunkt gültigen Körpergröße berechnet. 34 neue und insgesamt 178 lokale pgTAP-Prüfungen bestanden; vollständiger transaktionaler Replay aller 28 Migrationen unter restriktiven Defaults bestanden. Spalten, Einheiten, Constraints, Rollen/Policies, Sicherheitsentscheidung für die Schreibfunktionen und Testgrenzen: [BODY_MODULE.md](BODY_MODULE.md). Frühere Phasenberichte darunter sind historisch.

## Cloud-Testprojekt nach Teil 2B.2

Am 2. Dezember 2026 wurden alle 25 geprüften Migrationen tatsächlich und erfolgreich auf `xdldkdhzybggvtvkvedt` angewendet: `20261201000000` bis `20261201000023`, anschließend `20261202000000`. Keine neue Migration für diesen Auftrag erforderlich. Lokaler Neuaufbau einschließlich Mehrfachpausen und Rechtepatch wurde bereits in Teil 2B.1 erfolgreich geprüft; ältere offene Reset-Hinweise unten sind überholt.

Lesender Vergleich mit lokal: neun Anwendungstabellen mit identischer RLS/ACL, Spalten/Constraints/Policies, 18 Anwendungsfunktionen mit passenden Besitzern und Sicherheitsmodi, RPC-Rolle/Mitgliedschaften und Auth-Trigger stimmen überein. Effektiv keine nicht benötigten DELETE/TRUNCATE/REFERENCES/TRIGGER/MAINTAIN-Rechte für normale API-Rollen. Tatsächliche Nutzer-/RPC-Tests bestätigten Eigentümertrennung, atomare Einstellungen mit Rollback, Routineplanung, Revisionskonflikte mit unabhängigen Sitzungen, Wochenzielerfassung und Mehrfachpausen. Zwei rein synthetische Cloud-Benutzer samt automatisch angelegten Profilen/Einstellungen verbleiben im Projekt. Keine Übernahme lokaler Konten, Seeds oder Gesundheitsdaten. Einzelne Prüfungen und Grenzen: [CLOUD_PROJECT_REVIEW.md](CLOUD_PROJECT_REVIEW.md). Keine Produktions- oder Hosting-Freigabe.

## Explizite Anwendungsberechtigungen (Teil 2B.1)

Migration `20261202000000_explicit_application_permissions.sql` normalisiert API-ACLs einschließlich PUBLIC und Spaltenrechten. Profile/Einstellungen behalten für authenticated ausschließlich SELECT/INSERT/UPDATE. Gefährliche nicht benötigte Tabellenrechte der normalen API-Rollen fehlen effektiv auf sämtlichen Anwendungstabellen. Die Zeitzonenfunktion erhält ausdrückliches EXECUTE für authenticated und health_os_routine_rpc; PUBLIC-/anon-Ausführung entfällt. Trigger bleiben funktionstüchtig, ihre direkte API-Aufrufbarkeit entfällt. RLS und atomare Schreiboperationen bleiben unverändert. Bei gefährlichen geerbten Tabellenrechten stoppt die Migration. Administrative Systemrollen und globale Defaults werden nicht durch die Migration umgeschrieben. Details: [CLOUD_PROJECT_REVIEW.md](CLOUD_PROJECT_REVIEW.md).

Mehrfachpausen: Migration `20261201000023_batch_routine_pause.sql` ergänzt eine transaktionale SECURITY-INVOKER-Funktion für bis zu 100 eigene aktive Routinen. Alle Einfügungen erfolgen unter bestehenden RLS- und Ausnahmeregeln; ein Fehler rollt die gesamte Auswahl zurück. Keine Tabellenänderung oder Datenübernahme. Ein vollständiger Reset wurde nach dieser zusätzlichen Migration noch nicht wiederholt; vor Cloud-Anwendung erneut prüfen.

**Teil 2D geprüft:** Vollständiger lokaler Neuaufbau aller 23 Migrationen ohne manuelle Korrektur; 126 Datenbank-/RLS-Tests bestanden. Typen stimmen mit dem Schema überein. Die Übernahmeschranken für ältere Instanzen und Statusereignisse bleiben bewusst bestehen. Siehe [LOCAL_QA.md](LOCAL_QA.md).

**Teil 2C Fertigstellung:** Migrationen 20–22 ergänzen den lesenden Plan-Snapshot, die atomare Wochenzielerfüllung und eine Snapshot-Grenzprüfung. RLS bleibt aktiv, anonyme Aufrufe sind gesperrt. Die Wochenzielerfassung läuft unter der bestehenden Rolle ohne RLS-Umgehung. Ausführliche Grenzen und Testergebnisse: [ROUTINE_ENGINE.md](ROUTINE_ENGINE.md).

**Teil 2C, Zwischenstand:** Die lokale Migration `20261201000019_create_routine_atomic.sql` legt eine Routinedefinition und ihre erste Version innerhalb einer Transaktion und unter den bestehenden RLS-Regeln an. Die weitere Datenbeschaffung für vollständige Tages- und Wochenpläne ist noch offen; siehe [ROUTINE_ENGINE.md](ROUTINE_ENGINE.md).

**Teil 2B:** Zukünftige Ausnahmen werden über unveränderliche Revisionen bearbeitet oder aufgehoben. Vergangene Änderungen und Konflikte mit materialisierten Instanzen werden abgelehnt. Zeitzone und Wochenbeginn sind nach Anlegen einer Routine serverseitig gesperrt; Routineversionen und Archivierung können historische Wochen nicht rückwirkend ändern. Die Einzelheiten und Einschränkungen stehen in [ROUTINE_ENGINE.md](ROUTINE_ENGINE.md).

## Prinzipien

PostgreSQL in Supabase ist die Quelle der Wahrheit. Alle fachlichen Tabellen liegen im Schema `public`, sind per RLS geschützt und haben `id uuid primary key default gen_random_uuid()`, `user_id uuid not null references auth.users(id) on delete cascade`, `created_at timestamptz not null default now()` und `updated_at timestamptz not null default now()` – sofern nicht ausdrücklich als globale Referenzdaten markiert. UUIDs werden nie aus dem Client als Berechtigung verwendet.

`source` ist ein Enum: `manual`, `import`, `device`, `derived`. `confidence` ist `high`, `medium`, `low`, `unknown`. Jede Mutation erhält optional `client_request_id uuid`; der Client erzeugt ihn einmal je Schreibversuch für sichere Wiederholungen.

## Kernschema

| Tabelle                   | Zweck                                       | Wichtige Constraints                                                              |
| ------------------------- | ------------------------------------------- | --------------------------------------------------------------------------------- |
| `profiles`                | Sprache, Zeitzone, UI-Voreinstellungen      | `id = auth.users.id`; `timezone` IANA-String                                      |
| `user_settings`           | private Ziele und Modulkonfiguration        | unique (`user_id`, `key`); JSONB nur für versionierte Einstellungswerte           |
| `daily_logs`              | Tageskontext, Schlaf, Stress, Befinden      | unique (`user_id`, `local_date`, `timezone`); Wertebereiche 1–10 wenn gesetzt     |
| `measurements`            | Gewicht, Umfang, sonstige Messwerte         | `metric_code`, `value numeric`, `unit`; `measured_at`; `value > 0` je Metrikregel |
| `food_entries`            | Mahlzeiten/Lebensmittel                     | `occurred_at`, `local_date`, `meal_type`; Mengen `> 0`                            |
| `food_nutrients`          | Nährwerte je Food Entry                     | unique (`food_entry_id`, `nutrient_code`); `amount >= 0`                          |
| `hydration_entries`       | Getränkevolumen                             | `volume_ml > 0`                                                                   |
| `workouts`                | Trainingseinheit                            | `started_at <= ended_at` wenn beide gesetzt; `session_type`                       |
| `workout_sets`            | Übung, Sätze, Wiederholungen, Last          | `reps >= 0`, `weight_kg >= 0`, Satznummer positiv                                 |
| `activity_entries`        | Ausdauer, Schritte, Mobilität, Koordination | Dauer/Distanz/Schritte nie negativ                                                |
| `habit_definitions`       | private Gewohnheitsvorlage                  | unique (`user_id`, `code`); aktiv/inaktiv                                         |
| `habit_entries`           | Erledigung/Skala je Tag                     | unique (`habit_id`, `local_date`); Status-Enum                                    |
| `focus_sessions`          | Lernen, Gedächtnis, Fokus                   | `duration_minutes > 0`                                                            |
| `journal_entries`         | private Freitext-Notizen                    | Inhalt begrenzt; niemals in Logs ausgeben                                         |
| `supplement_logs`         | private Erledigungsprotokolle               | kein Dosierungsrat; unique pro Plan/Tag falls geplant                             |
| `prevention_items`        | private Erinnerungen                        | optionale Fälligkeit, kein Diagnosestatus                                         |
| `experiments`             | Hypothese und Zeitraum                      | `start_date <= end_date`; Status-Enum                                             |
| `experiment_observations` | Messung/Notiz zum Experiment                | gehört zum Experiment desselben Nutzers                                           |
| `data_provenance`         | Herkunft für importierte/abgeleitete Daten  | Quelle, externe ID, Importzeit, Hash                                              |
| `import_runs`             | nachvollziehbare Importläufe                | Status, Zähler, keine Rohdatei im Log                                             |

## Referenz- und Erweiterungstabellen

`nutrient_definitions` (Code, Name, Einheit, Kategorie) darf als global lesbare Referenz dienen. `food_catalog` ist erst später zu entscheiden: private Lebensmittel gehören zum Nutzer, gemeinsam nutzbare Kataloge benötigen Lizenz-, Moderations- und Datenschutzkonzept. Ableitungen (Tages-/Wochenaggregate) werden als Views oder reproduzierbare Jobs erzeugt, nie als nicht nachvollziehbare Überschreibung der Rohdaten.

## Beziehungen und Löschverhalten

`food_entries → food_nutrients`, `workouts → workout_sets` und `experiments → experiment_observations` löschen untergeordnet mit `on delete cascade`. Fachliche Primärdaten löschen Nutzer nur bewusst; bei künftigen Audit-Anforderungen wird Soft Delete (`deleted_at`) ergänzt. Referenzdaten dürfen keine privaten Nutzerdaten kaskadierend löschen.

## Provenance und Deduplizierung

Jeder importierte oder abgeleitete Datensatz verknüpft `provenance_id`. `data_provenance` speichert `source`, `provider`, `external_record_id`, `observed_at`, `imported_at`, `payload_hash` und optional Versionsinformationen – keine unnötigen Rohpayloads oder Tokens. Ein partieller Unique-Index verhindert Doppelimporte: (`user_id`, `provider`, `external_record_id`) für vorhandene externe IDs. Ohne externe ID wird ein stabiler `dedupe_key` aus Nutzer, Typ, Zeit, Einheit und normalisiertem Wert verwendet. Kollisionsfälle werden als Review markiert, nicht blind zusammengeführt.

## Routine Engine – Datenbankfundament

Die neuen Tabellen tragen den Präfix `routine_`, um V1-Tabellen nicht zu berühren:

| Tabelle                 | Aufgabe                                                                                                                                                |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `routine_definitions`   | Stabile, private Routine-ID; Aktivierung und Archivierungszeit.                                                                                        |
| `routine_versions`      | Unveränderliche Version mit Titel, Beschreibung, Kategorie, Dauer, Tagesabschnitt, Uhrzeit, Priorität, Gültigkeitsbeginn/-ende und Wiederholungsregel. |
| `routine_instances`     | Bei Bedarf materialisierte Instanz mit ursprünglichem lokalem Tag, IANA-Zeitzone, Wochenbeginn und Bezug auf die konkrete Version.                     |
| `routine_tasks`         | Einmalige Aufgabe mit lokalem Tag und Zeitzone.                                                                                                        |
| `routine_status_events` | Anhängbare Statusereignisse für genau eine Instanz oder Aufgabe, optionales Verschiebedatum und eindeutige Client-Anfrage-ID.                          |
| `routine_exceptions`    | Private Zeiträume für Ruhetag, Krankheit, Urlaub, Pause oder eigenen Grund.                                                                            |

Regeltypen sind täglich, Wochentage (0 = Sonntag), Tages- und Wochenintervalle, monatlich
(Tag 1–31) sowie ein flexibles Wochenziel (1–7). Die Kombinationen der Regelparameter sind per
Constraint eingeschränkt. Ein Wochenziel ist keine tägliche Pflicht: Einzelinstanzen bezeichnen nur
tatsächlich geplante oder erfasste Aktivitäten. Der wöchentliche Fortschritt soll später aus den
erledigten Instanzen und dem gespeicherten Wochenbeginn berechnet werden; eine solche Berechnung
oder automatische Generierung ist noch nicht implementiert.

Versionen und Ereignisse sind für authentifizierte Nutzer nur lesbar und einfügbar, nicht änderbar
oder löschbar. Eine Änderung an Titel, Dauer oder Regel wird als neue Version mit eigenem
`effective_from` eingetragen. Bereits materialisierte Instanzen verweisen dauerhaft auf ihre
ursprüngliche Version; Archivieren löscht die Historie nicht. Es gibt höchstens eine Instanz pro
Routine und lokalem Tag. Eine Verschiebung wird als Ereignis mit Zieldatum gespeichert, ohne die
ursprüngliche Instanz umzuschreiben. Korrekturen sind neue Ereignisse; `planned`, `completed`,
`skipped`, `moved` und `paused` unterscheiden die Situationen. Fehlende Ereignisse sind unbekannt,
nicht automatisch ein Fehlschlag. `rest` ist eine Planungsausnahme, keine unerledigte Aktivität.

Der spätere Planer berechnet zukünftige Ansichten dynamisch aus der jeweils gültigen Version und
materialisiert Instanzen nur bei ausdrücklicher Planung oder Erfassung. Lokales Datum, Zeitzone und
Wochenbeginn werden dabei aus den aktuellen Nutzereinstellungen als Momentaufnahme übergeben.
Der Wochenbeginn wird je Instanz gespeichert; spätere Profiländerungen verschieben sie nicht.
Ereigniszeitpunkte sind `timestamptz`. Der Client muss bei lokalen Uhrzeiten DST-Lücken und
mehrdeutige Zeiten bewusst behandeln; eine solche Umrechnung ist noch nicht implementiert. Die
Migration für den Wochenbeginn stoppt bei bereits vorhandenen Instanzen, statt Historie zu erfinden.

Alle Tabellen haben RLS mit eigener `user_id`, explizite SELECT-/INSERT-Policies und für die
veränderlichen Definitionen, Aufgaben und Ausnahmen zusätzlich UPDATE-Policies. Zusammengesetzte
Fremdschlüssel binden Eigentümer und Elternobjekt zusammen; anonyme Zugriffe und fremde Verknüpfungen
scheitern. Die Migration gewährt kein DELETE an authentifizierte Nutzer. Es wird keine neue
SECURITY-DEFINER-Funktion eingeführt. Es gibt keinen Datenbackfill oder persönliche Seed-Werte.
Fremdschlüssel von Instanzen und Ereignissen sind bis zum Transaktionsende aufschiebbar, damit die
Löschung eines Auth-Kontos dessen zusammengehörige Historie vollständig kaskadierend entfernen
kann. Fremde Verknüpfungen bleiben spätestens beim Transaktionsabschluss unzulässig; beide Fälle
werden mit synthetischen Konten getestet.

Offene fachliche Grenzen: Die Datenbank erzwingt derzeit weder die chronologische Reihenfolge der
Versionseinträge noch die Übereinstimmung eines Instanzdatums mit dem Gültigkeitszeitraum einer
Version; der spätere Planer muss dies validieren, bevor echte Daten verwendet werden. Auch die
eindeutige Reihenfolge gleichzeitig oder rückdatiert eingetragener Statuskorrekturen, die
Berechnung des Wochenfortschritts bei Wechsel des Wochenbeginns innerhalb einer Woche, sowie
Monatsenden und DST-Mehrdeutigkeiten benötigen explizite Regeln und Tests. Ausnahmen sind derzeit
änderbar; für revisionssichere historische Ausnahmeänderungen ist eine Versionierung nachzurüsten.
Statusübergänge werden derzeit nicht als Zustandsautomat eingeschränkt: Ein neues Ereignis kann
einen bisherigen Status korrigieren. Welche Übergänge fachlich erlaubt sind und wie konkurrierende
Korrekturen aufgelöst werden, muss vor der Benutzeroberfläche festgelegt werden.
Eine spätere automatische Erfüllung durch Gesundheitsdaten benötigt zusätzlich explizite
Herkunft, Deduplizierung und überprüfbare Verknüpfungen.

Die lokalen Tests umfassen Eigentümerzugriffe, fremde IDs und Beziehungen, anonyme Zugriffe,
Regel- und Statusconstraints, doppelte Instanzen, Erhaltung alter Versionen, Archivierung,
Pausen und synthetische Daten an DST- und Jahresgrenzen. Diese Datumstests prüfen die Speicherung,
nicht eine noch nicht existierende Wiederholungs- oder Zeitzonenumrechnung.

## V2-Startmigration: Profile und Einstellungen

Die erste V2-Migration liegt in `v2-app/supabase/migrations/20261201000000_create_profiles_and_user_settings.sql`.
Sie verändert weder `daily_logs`, `dashboard_states` noch `food_vault` aus V1.

| Tabelle         | Spalte                                                       | Typ           | Zweck und Schutz                                                                      |
| --------------- | ------------------------------------------------------------ | ------------- | ------------------------------------------------------------------------------------- |
| `profiles`      | `id`                                                         | `uuid`        | Primärschlüssel und Foreign Key auf `auth.users(id)`; genau ein Profil je Konto       |
| `profiles`      | `locale`                                                     | `text`        | Sprach-/Gebietscode, Standard `de`, Format-Constraint                                 |
| `profiles`      | `timezone`                                                   | `text`        | IANA-Zeitzone, Standard `UTC`, gegen PostgreSQL-Zeitzonenliste validiert              |
| `profiles`      | `created_at`, `updated_at`                                   | `timestamptz` | UTC-Zeitstempel; `updated_at` wird per Trigger aktualisiert                           |
| `user_settings` | `user_id`                                                    | `uuid`        | Primärschlüssel und Foreign Key auf `auth.users(id)`; genau eine Einstellung je Konto |
| `user_settings` | `weight_unit`, `distance_unit`, `volume_unit`, `energy_unit` | `text`        | Private Anzeigeeinheiten mit engen erlaubten Werten und neutralen metrischen Defaults |
| `user_settings` | `week_starts_on`                                             | `smallint`    | Wochenbeginn 0–6, Standard Montag (`1`)                                               |
| `user_settings` | `created_at`, `updated_at`                                   | `timestamptz` | UTC-Zeitstempel; `updated_at` wird per Trigger aktualisiert                           |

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

# Routine Engine Teil 2 – vorläufiger Stand

Die lokale Migration `20261201000007_routine_version_integrity.sql` prüft chronologische Versionen und die Zuordnung von Instanzen zu gültigen Versionen. 74 lokale pgTAP-Tests bestanden nach einem Reset mit anschließend notwendiger Wiederherstellung des bestehenden Projektnetzes. Konfliktsichere Statusänderungen, unveränderliche Ausnahmehistorie und abgesicherte Wochenzielhistorie bleiben offen. Details und Einschränkungen stehen in [ROUTINE_ENGINE.md](ROUTINE_ENGINE.md).

## Routine Engine Teil 2A ? Stand nach den Transaktionsmigrationen

Die Beschreibungen weiter oben zum direkten Einf?gen von Instanzen/Ereignissen und zu fehlender Statuskonfliktpr?fung sind durch diesen Abschnitt ersetzt: Die Migrationen `20261201000008` bis `20261201000013` entziehen direkte Schreibrechte und erg?nzen transaktionale Funktionen f?r Materialisierung und Status?nderungen. Die Statushistorie hat eindeutige Revisionen je Aktivit?t und speichert die erwartete Vorg?ngerversion. Fremde und anonyme Zugriffe werden durch Identit?tspr?fung und RLS abgewiesen. Sicherheitsmodell, Konfliktregeln, Migrationseinschr?nkungen und die tats?chlichen Paralleltests sind in [ROUTINE_ENGINE.md](ROUTINE_ENGINE.md) beschrieben. Historische Ausnahmen und abgeschlossene Wochen bleiben ausdr?cklich offen.

## Ernährung

Die lokalen Migrationen 20261205000002 und 20261205000003 führen `nutrition_records` und `nutrition_goals` ein. Ein Datensatz speichert die Zutaten einer Mahlzeit gemeinsam als validierte Momentaufnahme. Spätere Änderungen an Vorlagen verändern frühere Mahlzeiten dadurch nicht. Werte in g/ml beziehen sich auf 100 g/ml, geschätzte Portionen auf die gesamte Mahlzeit. Unbekannte Nährstoffmengen bleiben NULL. Für übernommene externe Produkte werden Produktcode und Übernahmezeit gespeichert.

RLS beschränkt Tagebuch, Bibliothek und Ziele auf die angemeldete Person. Der Besitzer wird über die Sitzung bestimmt und ist über die API nicht schreibbar. Mengeneingaben und Tagesziele unterliegen Datenbankgrenzen. Änderungen an Einträgen vergleichen die geladene Revision, Zieländerungen die zuvor geladenen Werte.

## Krafttraining – Zuordnung und Reihenfolge

Migration 20261206000004 ergänzt die RLS-geschützte Tabelle strength_routine_links. Eine abgeschlossene Einheit und eine Routineinstanz können jeweils höchstens einmal zugeordnet werden. Ein Trigger prüft Eigentümer und lokalen Tag und verwendet die vorhandene revisionierte Statusfunktion in derselben Transaktion. Bei Konflikten werden Link und Statusänderung gemeinsam zurückgerollt. strength_reorder sperrt Training und betroffene Sätze, vergleicht die bisherige Reihenfolge und akzeptiert eine vollständige Permutation. Die Trainingsanalyse liest die vorhandenen Körper- und Ernährungseinträge ohne zusätzliche fachliche Kopie.

### Vitalwerte, Schlaf und Ausdauer (4.2–4.4)

Migration 20261210000006 ergänzt einen Kalenderindex auf den Importwerten und eine normalisierte, optionale Erweiterung von user_settings für Schlafminuten je Nacht, Schritte je Tag und Trainingsminuten je Woche. Ein leerer Zielwert bleibt NULL. Die Revision verhindert das Überschreiben zwischen Geräten. Authentifizierte Konten lesen ausschließlich die eigenen Ziele per RLS und schreiben über save_apple_goals. apple_health_report ermittelt das Konto serverseitig, begrenzt das Datumsfenster und liefert Tagesaggregate, Schlafintervalle, Trainingshistorie, letzten erfolgreichen Import und projektweite Speicherbelegung. Es werden keine Importmessungen in neue Tabellen kopiert. Rechenregeln und manuelle Prüfung stehen in [HEALTH_AUTO_EXPORT.md](HEALTH_AUTO_EXPORT.md).

Die lokale Migration 20261210000007 erweitert apple_health_report um die externe Workout-Identität, verfügbare Distanz, Energie, Höhenmeter, Geschwindigkeit und exportierte Herzfrequenz-Gruppenmittel. Die bisherige Identitätsprüfung, RLS und Ausführungsberechtigungen bleiben wirksam. Die Projektion liest ausschließlich vorhandene Importwerte derselben Person und Workout-Identität.

### Persönliche Aktivitätsringe

Migration 20261211000001 ergänzt drei optionale Tagesziele in `apple_health_goals`. Die authentifizierte Funktion `save_apple_targets` prüft die bestehende Revision über `save_apple_goals` und schreibt geänderte Ringziele einschließlich Löschungen atomar in `apple_ring_history`. Der Schlüssel besteht aus Konto und Revision, der Zeitstempel gibt den Änderungszeitpunkt an. Alte Aufrufe lassen die Ringziele unverändert. Kein Backfill. Nur eigene Historie ist über RLS lesbar, direkte API-Schreibrechte fehlen. Kontolöschung entfernt die abhängige Historie.

## Krafttraining · lokaler Vorlageneditor

[Migration 75](v2-app/supabase/migrations/20261225000001_strength_plan_editor.sql) ergänzt nur die Funktion `strength_save_plan`. Bestehende Tabellen, Trainings und Vorlagen bleiben bei der Migration unverändert. Neue Vorlagen erhalten eine unabhängige Quell-ID. Änderungen ersetzen den Satzbestand atomar unter derselben Quell-ID mit neuer Vorlagen-ID als Versionsprüfung. Veraltete oder fremde IDs liefern 40001. Die Funktion nutzt die vorhandene Rolle health_os_strength_edit und die MFA-gesicherte Nutzerprüfung. Keine direkten Tabellenrechte für das Frontend. Bei ungültigen Satzwerten bleibt der alte Stand erhalten. Keine Veröffentlichung erfolgt.
