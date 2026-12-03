# Health OS 2027 – Withings-Integration, Modul 1.3.1

## Aktueller Implementierungsstand – Modul 1.3.2

Modul 1.3.1 ist freigegeben. Der Nutzer bestätigt ein Withings-Konto seit **März 2026**; die tatsächliche Bestandskundenberechtigung bleibt später am Anbieter zu bestätigen. Keine Verknüpfung oder Registrierung vorgenommen.

Die lokale Mock-Importgrundlage ist implementiert: anbietergetrennter Adapter/Worker, acht bestätigte Messwertzuordnungen, private Verbindungen/Tokenhülle/Jobs/Cursor/Herkunft/Seitenbelege und geschützte atomare Import-RPCs. Bestehende Körperdaten/Analysen werden wiederverwendet; keine neue UI oder parallele Körperdatenbank. Nur `mock` als Umgebung, keine echte API- oder OAuth-Funktion. Lokal jetzt **32 Migrationen**, **221 DB-/RLS-Tests** und **145 Frontend-/Unit-Tests** sowie bestehende Service-/Auth-/Recovery-/Browserregressionen bestanden. Reproduzierbarer rollback-only Replay, keine vorhandenen Demo-Daten gelöscht. Manual-Demo vorbereitet; Modul 1.3.2 wartet auf Nutzerabnahme, Modul 1.3.3 nicht begonnen.

Tatsächliche Tabellen, Funktionen/ACLs, Dateien, Einschränkungen, Tests und Abnahmeanleitung: [local-import-foundation.md](v2-app/docs/local-import-foundation.md). Dies ist der verbindliche konkrete Stand. Der folgende Entwurf von 1.3.1 bleibt für spätere OAuth-/Cloudschritte erhalten; dort geplante, hier nicht implementierte Dinge sind weiterhin keine fertigen Funktionen. Insbesondere fehlen OAuth-Vorgänge/Browserbindung, nutzbare Tokenverschlüsselung/Rotation, Worker-Deployment, Zeitplan, Webhooks und die Integrationsoberfläche.

Stand und Quellenabruf: **3. Dezember 2026**. Machbarkeitsprüfung und Architekturentwurf, keine fertige Integration. Keine Entwickleranwendung registriert, kein OAuth-Aufruf, kein Demo-API-Aufruf, keine Kontoverknüpfung, Datenbankänderung oder Bereitstellung. Alle vorhandenen lokalen Änderungen bleiben erhalten; Branch `health-os-v2`.

Modul 1.1 ist laut Nutzer mit **24/24**, Modul 1.2 einschließlich 1.2.1 mit **13/13 erneuten manuellen Prüfungen** abgenommen. Vorherige 26/29-Prüfung ist historisch. Bestehende Basis: 28 lokale Migrationen, 178 bestandene DB-/RLS- und 114 Frontend-/Unit-Tests. Diese Nutzerabnahme ist keine Freigabe für echte Gesundheitsdaten oder die tatsächliche Withings-Verknüpfung.

## 1. Ergebnis und Nachweisgrenzen

**Technisch realistisch, Kostenfreiheit nur bedingt bestätigt.** Die öffentlichen Unterlagen unterstützen OAuth, Körpermessungen, historische Abfragen und Benachrichtigungen. Unser Datenmodell und die Analyseschicht sind dafür grundsätzlich geeignet. Der tatsächliche Demo-/Geräteumfang und die vollständige Behandlung entfernter Messungen sind noch nicht praktisch geprüft.

Die aktuelle offizielle Tarifseite enthält eine wichtige Änderung: Start for Free ist für die Anwendung kostenlos, beginnt bei zehn verbundenen Nutzern und verlangt für darüber hinausgehende Nutzung eine Prüfung. Für **nach dem 12.10.2026 angelegte Withings-Konten** ist Withings+ zum Teilen mit einer Free-App erforderlich; ältere Konten sind ausgenommen. Das Datum genau am Stichtag ist nötigenfalls mit Withings zu klären. Deshalb zunächst das Alter des bestehenden Withings-Kontos prüfen, ohne es hier zu verknüpfen. Ein neu angelegtes Entwicklerkonto ist nicht automatisch das später datenliefernde Nutzerkonto. Kein Abo und kein Enterprise-Vertrag werden abgeschlossen. [W1, W2]

Die Quellen unterscheiden wir von eigenen Entscheidungen:

| Kennzeichnung            | Bedeutung                                                                                                                                |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Bestätigt                | Im tatsächlichen Repository oder in einer unten verlinkten offiziellen Quelle nachgelesen; kein Ersatz für einen erfolgreichen API-Test. |
| Entwurf                  | Eigene vorgeschlagene Umsetzung; noch kein Schema, Secret oder Dienst dafür eingerichtet.                                                |
| Offen / Freigabeschranke | Benötigt Demo-, Cloud-, Geräteprüfung oder manuelle Bestätigung. Kein stillschweigendes Versprechen.                                     |

## 2. Anbieterzugang, Umgebungen und Grenzen

- **Public API:** für Privatentwickler ohne Pro-/Cellular-Vertrag vorgesehen. EU-Endpunkt `https://wbsapi.withings.net`; keine zusätzliche Hardware-Verwaltung oder kostenpflichtige Mobil-SDK-Lösung nötig. [W2]
- **Standardlimit:** 120 Requests pro Minute über die Anwendung laut aktueller Benachrichtigungsdokumentation. Unser Entwurf arbeitet darunter, mit gemeinsamem Budget für alle Verbindungen. Keine unbegrenzte Nutzung und keine Echtzeitgarantie. [W7]
- **OAuth:** nur `user.metrics` für den Messwertimport. `user.info` nicht vorsorglich anfordern; erst falls eine getestete, erforderliche Geräteabfrage dies benötigt. Kein `user.activity` für dieses Modul. [W3]
- **Lokale Tests:** zunächst ausschließlich künstliche Antworten und simulierte OAuth-Endpunkte. Die Withings-Unterlagen zeigen einen localhost-OAuth-Beispielaufruf. Daraus folgt keine pauschale Zusage für jede Dashboard-Konfiguration. Lokale OAuth-Redirects müssen nach Registrierung ausdrücklich akzeptiert und getestet werden. [W4]
- **Webhooks:** getrennte URL-Anforderung: öffentliches HTTPS mit Domain, Standardport, höchstens 255 Zeichen und HEAD-2xx-Erreichbarkeit; localhost ist kein nutzbarer öffentlicher Empfänger. Die dokumentierte eingeschränkte Entwicklungsnutzung mit zehn Nutzern ist keine Ausnahme von der tatsächlichen Erreichbarkeit. [W8]
- **Demo:** `mode=demo` im Autorisierungsablauf ist dokumentiert. Welche Typen, Geräte, Zeiträume und Änderungsfälle das Demokonto heute liefert, ist **noch nicht getestet**. Keine Verfügbarkeit aller Body-Smart-Werte daraus ableiten. [W3]
- **Staging:** `https://staging-wbsapi.withings.net` dient laut Anbieter zum Test zukünftiger API-Änderungen. Das ist keine zugesicherte synthetische, datenschutzisolierte Sandbox. Zunächst nicht verwenden. Health-OS-Umgebungen `local` / `cloud-test` / später Produktion sind zusätzlich selbst zu trennen. [W10]
- **Freigabe:** Registrierung einer privaten Free-App ist dokumentiert; das tatsächliche Dashboard und individuelle Zusatzprüfungen sind ohne Anmeldung/Registrierung nicht bestätigt. Mehr als zehn Nutzer benötigen eine Anbieterprüfung. Keine alte Behauptung „pauschal 1.000 Nutzer kostenlos“ übernehmen. [W1, W2]

## 3. Messwert-Mapping und numerische Verarbeitung

**Gerät ist nicht gleich API.** Die Body Smart unterstützt laut Hersteller Gewicht, Körperzusammensetzung, stehende Herzfrequenz, Viszeralfett und Grundumsatz. Ein in der Withings-App sichtbarer Wert ist dadurch noch nicht für unser Konto als API-Feld bestätigt. Quellen: Gerätemerkmale [W11], API-Typkatalog/Modelle [W5], interaktive Verfügbarkeitsmatrix [W12]. Deren grafische Häkchen werden im reinen Textabruf nicht zuverlässig wiedergegeben; daher keine daraus erfundene Vollständigkeitszusage.

| API-Typ | Dokumentierter Wert / Einheit | Bestehender Health-OS-Code          | Importentscheidung                                                                                                                                       |
| ------- | ----------------------------- | ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1       | Gewicht, kg                   | `weight`                            | Kernwert; als gemessen kennzeichnen.                                                                                                                     |
| 5       | Fettfreie Masse, kg           | `fat_free_mass`                     | Als geschätzte Körperzusammensetzung übernehmen, wenn vorhanden.                                                                                         |
| 6       | Körperfettanteil, %           | `body_fat_percent`                  | Prozentwert, nicht automatisch mit 100 multiplizieren. Geschätzt.                                                                                        |
| 8       | Fettmasse, kg                 | `fat_mass`                          | Geschätzt.                                                                                                                                               |
| 11      | Herzfrequenz, bpm             | `scale_heart_rate`                  | Nur bei eindeutig zugeordneter Waagenherkunft; nicht als Ruhepuls interpretieren.                                                                        |
| 76      | Muskelmasse, kg               | `muscle_mass`                       | Geschätzt.                                                                                                                                               |
| 77      | Wasser-/Hydrationsmasse, kg   | `water_mass`                        | **Kein Prozentwert.** Geschätzt.                                                                                                                         |
| 88      | Knochenmasse, kg              | `bone_mass`                         | Geschätzt.                                                                                                                                               |
| 170     | Viszeralfett, dimensionslos   | `visceral_fat_index`                | API-Typ dokumentiert; Indexsemantik/Skala am Demo/Gerät validieren, vorher keine automatische Aktivierung.                                               |
| 226     | Grundumsatz/BMR               | `basal_metabolic_rate` (`kcal/day`) | API-Typ dokumentiert, aber Katalog nennt dort keine eindeutige Einheit. Import bis zu belastbarem Einheitenbeleg sperren; niemals kcal/Tag unterstellen. |
| –       | Körperwasseranteil            | `water_percent`                     | Kein eigenständiger direkter Typ in der geprüften Getmeas-Liste bestätigt. Nicht mit Typ 77 befüllen.                                                    |

Die acht ausdrücklich angefragten Typen sind dokumentiert, ihr Vorhandensein in einer individuellen Messgruppe ist nicht garantiert. Gewicht-only-/Athletenmodus, fehlende Körperzusammensetzung und Gerätefirmware können den tatsächlichen Inhalt beeinflussen. Die Wertart „geschätzt“ beschreibt BIA-/Herstellerableitungen; das API-Feld `attrib` ist dagegen ein **Zuordnungsstatus**, keine Aussage zur Messgenauigkeit.

**Dekodierung:** `physikalischer Wert = value × 10^unit`. Rein synthetisches Beispiel: Typ 1 mit `value=82340`, `unit=-3` ergibt 82,34 kg. `unit` ist ein Exponent, kein auswählbares Einheitensystem. Dezimalstellen exakt verarbeiten; Integer-/Exponentgrenzen, Endlichkeit, Datumsgrenzen und Katalog-Constraints prüfen. Keine stillen Umrechnungen, Rundungen oder Begrenzungen. Das bestehende Schema erlaubt vier Nachkommastellen; präzisere Werte benötigen eine ausdrücklich getestete Rundungsregel oder Quarantäne. IDs als dezimale Strings verlustfrei behandeln, da `grpid` int64 ist. [W5]

**Lokal berechenbar, kein vorgetäuschter Import:** BMI bleibt eine bestehende Analyse aus Gewicht und historisch gültiger Körpergröße. Wasseranteil wäre aus gleichzeitigem Wassergewicht / Körpergewicht × 100 berechenbar, ist aber keine direkt gelieferte Prozentmessung. Das aktuelle persistente Modell kennt nur gemessen/geschätzt; eine neue berechnete Prozentreihe wird deshalb hier weder gespeichert noch als bestehende Funktion zugesagt. Typ 4 (Größe in Metern) und `category=2` (Anbieterziele) dürfen die bewusst gepflegte Health-OS-Größe und Zielhistorie nicht automatisch überschreiben.

**Herkunft:** Getmeas-Gruppen dokumentieren `grpid`, `date`, `created`, `modified`, `attrib`, Kategorie sowie Geräte-/Modellfelder. Gerätefelder können fehlen. Keine Body-Smart-Modellnummer erfinden; die gelesene Modellaufzählung ist gegenüber dem aktuellen Geräteangebot lückenhaft. Nur vorhandene IDs/Bezeichnungen speichern. Für den ersten automatischen Waagenimport ausschließlich eindeutig gerätezugeordnete `attrib=0` bzw. `8`; mehrdeutige, manuelle oder unbekannte Zuordnungen zunächst zurückstellen. Keine Messung einem anderen Health-OS-Konto anhand eines Payload-`userid` zuweisen. [W5]

## 4. Empfohlene Backend-Architektur

**Entwurf:** Supabase Edge Functions mit dauerhaftem Jobzustand in Postgres; Vercel bleibt primär der bestehende React-Host. Kein neuer Server, keine zweite Job-Plattform, kein dauerlaufender lokaler PC.

```mermaid
flowchart TD
  UI[React: Einstellungen / Withings] -->|verifizierte Supabase-Sitzung| START[Edge: Start / Abschluss / Sync / Trennen]
  START --> STATE[Privat: OAuth-Vorgänge]
  UI -->|Autorisierung| CONSENT[Withings OAuth]
  CONSENT -->|Code + State| CALLBACK[Edge: Callback]
  CALLBACK -->|verschlüsselt, noch nicht aktiv| TOKENS[Privat: Tokens / Verbindungen]
  START --> JOBS[Privat: dauerhafte Sync-Jobs]
  CRON[Supabase Cron + pg_net] --> WORKER[Edge: begrenzter Worker]
  JOBS --> WORKER
  WORKER -->|nur feste Anbieter-Endpunkte| API[Withings API]
  WORKER -->|eng begrenzte atomare Import-RPC| BODY[Bestehende Körper-Messwertversionen]
  BODY --> ANALYSIS[Bestehender Body-Service und Analysen]
  ANALYSIS --> UI
  HOOK[Optional: abgesicherter Webhook] -->|nur zusammengefasster Abrufauftrag| JOBS
```

| Baustein            | Zuständigkeit / Authentifizierung                                                                                                                                    |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `withings-connect`  | Start, Abschluss, manueller Sync und Trennen; gültige Health-OS-Sitzung serverseitig verifizieren, UID daraus ableiten. Keine frei wählbare Nutzer-ID.               |
| `withings-callback` | Öffentlicher OAuth-Callback, ohne vorausgesetzten Browser-JWT; eigener einmaliger State-Prüfweg, noch keine aktive Verknüpfung allein aufgrund eines URL-Parameters. |
| `withings-worker`   | Nur serverseitige Auftragserteilung mit separatem Worker-Geheimnis; keine Nutzung des öffentlichen Client-Schlüssels als Berechtigung.                               |
| `withings-notify`   | Später optional öffentlich, HEAD/POST; keine Übernahme von Messwerten, nur authentisierte/dedupizierte Jobanregung.                                                  |

Funktionsnamen sind Vorschläge, noch keine verfügbaren Endpunkte. Nicht global JWT-Prüfungen abschalten: unterschiedliche Schutzmechanismen je Endpunkt. Auch bei Plattformkonfiguration ohne automatische JWT-Prüfung müssen Benutzeraktionen intern eine verifizierte Sitzung verlangen. Feste HTTPS-Ziele/Redirect-Allowlist, keine frei übergebbaren Callback- oder Fetch-URLs; schützt auch vor SSRF.

**Free-Tier-Prüfung:** Supabase dokumentiert 500.000 Edge-Aufrufe pro Monat, 150 Sekunden Worker-Lebensdauer im Free-Tarif, 256 MB und zwei Sekunden aktive CPU-Zeit. `waitUntil` ersetzt keine dauerhafte Warteschlange und hebt Laufzeitgrenzen nicht auf. Erstentwurf: ein Worker-Aufruf höchstens etwa 30–60 Sekunden / begrenzte Seiten und danach Fortsetzung per gespeichertem Job. Tatsächliche CPU-/Payloadtests entscheiden über kleinere Limits. [S1–S3]

Supabase Cron mit `pg_cron` und `pg_net` kann den Worker serverseitig wecken. Vorschlag: zunächst alle 15 Minuten, fällige Jobs sowie Nachholbedarf je Verbindung prüfen; nicht in jeder leeren Runde Withings abfragen. 30 Tage × 24 × 4 ergeben **2.880 geplante Worker-Aufrufe** plus OAuth/Webhooks/Manualläufe, kein Lastnachweis. Einmal täglich breiteren Abgleich vorsehen. Secrets für Cron-Aufrufe nach offizieller Anleitung geschützt verwalten; Rechte auf entschlüsselte Vault-Sichten strikt einschränken. Noch keine Extension oder Zeitplanung aktivieren. [S4, S5]

Weitere Grenzen: 500 MB Datenbank und 5 GB Egress im Supabase-Free-Tarif, mögliche Pause nach einer Woche Inaktivität, keine zugesagten automatischen Free-Backups. Ein vorhandener Cron ist keine zugesicherte Umgehung der Pause. Keine garantierte Rund-um-die-Uhr-Verfügbarkeit; Rückstand nach Wiederanlauf aufholen. [S6] Alternative Vercel Functions würde ein zweites Secret-/Backend-System einführen; Hobby-Cron ist für einmal tägliche Ausführung begrenzt und deshalb nicht erste Wahl für die geplanten kurzen Nachholintervalle. [V1]

## 5. Sicherheitsarchitektur

### OAuth und sichere Kontozuordnung

1. Angemeldeter Benutzer startet eine Verknüpfung. Backend prüft gültige Supabase-Identität, erlaubte Umgebung und zulässige App-Origin. OAuth-State: kryptografisch zufällig, mindestens 256 Bit, in der Datenbank nur Hash; zehn Minuten Gültigkeit als **eigene Entscheidung**, einmaliger atomarer Verbrauch. Owner und ursprüngliche Health-OS-Sitzung serverseitig binden; keine UID/JWT im State.
2. Zusätzlich echte **Callback-Browserbindung**, nicht nur ein Verifier beim späteren Abschluss: Der authentifizierte Start erzeugt ein höchstens 60 Sekunden gültiges einmaliges Handoff. Die React-App übergibt es als Formular-POST bei einer Navigation zum Edge-Startendpunkt, nicht als URL oder Supabase-Token. Dieser akzeptiert ausschließlich die fest konfigurierte App-Origin und das Handoff, setzt beim Top-Level-Aufruf einen zufälligen `Secure; HttpOnly; SameSite=Lax; Path=/`-Cookie ohne Domain (Cloud: `__Host-`-Präfix) und leitet zu Withings weiter. Nur der Cookie-Hash wird dem Vorgang zugeordnet. So wird keine Drittanbieter-Cookie-Unterstützung bei einem Cross-Origin-Fetch vorausgesetzt. Ein weitergereichter reiner Withings-Autorisierungslink enthält diese Bindung nicht. Je Browser nur ein aktiver Vorgang; ein neuer ersetzt den alten.
3. Callback prüft **State und passenden Browser-Cookie vor dem Tokenaustausch** und verbraucht den Vorgang atomar; kein offener Redirect. Withings-Autorisierungscode gilt laut Dokumentation nur **30 Sekunden**: sofort serverseitig austauschen. Keine langen Jobs davor. Access-/Refresh-Token und `userid` ausschließlich aus der validierten Tokenantwort verwenden. Anbieter-Code, State und Token nie in eigenen Logs ausgeben. Cookie danach löschen. Bei fremdem/fehlendem Cookie kein Austausch und keine Verknüpfung. [W3, W4]
4. Callback speichert Tokens zunächst verschlüsselt als **pending** und leitet zur fest erlaubten Einstellungsseite zurück, ohne Tokens im Browser. Erst ein Abschluss-POST mit erneut verifizierter ursprünglicher Health-OS-Sitzung und Nutzerbestätigung aktiviert die Verbindung. **Die nachträgliche Sitzungsprüfung allein genügt nicht:** Ein Angreifer könnte seinen eigenen Vorgang starten, den Autorisierungslink weitergeben und später selbst abschließen. Die Cookie-Prüfung am tatsächlichen Callback verhindert diesen Ablauf. Abgebrochene Pending-Vorgänge zeitnah löschen/widerrufen; keine Messungen vorher importieren.
5. Eindeutigkeit: pro Health-OS-Konto eine aktive Withings-Verbindung und pro Withings-`userid` je Anbieterumgebung höchstens ein Health-OS-Konto. Keine Mailadressen als Identität; keine stille Übertragung einer bereits anderweitig verbundenen Identität. Kontowechsel oder abgelaufene Health-OS-Sitzung beendet den Abschlussversuch. [W4]

Diese Cookie-Bindung ist eine eigene Sicherheitsentscheidung, **kein behauptetes Withings-PKCE**. PKCE-Unterstützung ist in den geprüften Unterlagen nicht bestätigt. Die Top-Level-POST-/Redirect-/SameSite-Bindung wird zuerst mit simulierten Endpunkten geprüft, insbesondere auf iPhone/iPad. Für ausschließlich Loopback-HTTP ist ein getrennt benannter Entwicklungs-Cookie ohne Cloud-`__Host-`/Secure-Vorgabe nötig; eine solche lokale Prüfung ersetzt keinen späteren HTTPS-Test. Niemals diese Entwicklungs-Ausnahme für öffentliche Hosts erlauben. Falls Plattform oder Browser den sicheren Ablauf nicht unterstützen, stoppen und einen ausdrücklich geprüften Callback auf derselben Hosting-Origin als Alternative bewerten; kein stiller Rückfall auf State allein.

### Geheimnisse, Verschlüsselung, Berechtigungen

- Client Secret und Token-Verschlüsselungsschlüssel nur als serverseitige Edge-Secrets; niemals `VITE_*`, React, Git, Dokumentation oder Browser-Testartefakte. Unterschiedliche Withings-Apps/Secrets, Schlüssel, Callback-Allowlisten und Datenbankzustände je Test-/späterer Produktivumgebung. [S7]
- **Entwurf:** AES-256-GCM mit zufälliger Nonce je Verschlüsselung, Tag und Schlüsselversion. Associated Data bindet Umgebung, Verbindung, Owner, Tokenart und Generation. Master-Schlüssel außerhalb der Datenbank in Edge-Secrets, weder in derselben Tabelle noch im DB-Dump. Separater kontrollierter Schlüsselbackup-/Rotationstest; kein selbst entwickelter Kryptografiealgorithmus. Projektadministratoren mit Zugriff auf Datenbank **und** Secrets bleiben eine Vertrauensgrenze, kein Hardware-KMS oder Ende-zu-Ende-Schutz behauptet.
- Private nicht exponierte Tabellen, RLS überall personenbezogen; PUBLIC/anon/authenticated einschließlich geerbter Rechte ausdrücklich minimieren. Benutzer lesen nur eine eng begrenzte Status-RPC unter eigener UID, keine Token-, State-, Anbieter-ID- oder Worker-Lease-Tabelle. Status-RPCs bevorzugt INVOKER, sofern benötigte minimale Leserechte sicher abbildbar sind.
- Worker erhält ausschließlich dedizierte RPC-Fähigkeiten für Verbindungen, Leases und **Withings-Importe**. Kein pauschales GRANT auf Body-Tabellen an `service_role`: das aktuelle Schema hat diese Rechte bewusst entzogen. Eventuell benötigte exponierte serverseitige RPC-Wrapper nur für die überprüfte serverseitige Rolle ausführbar; dahinter dedizierte NOLOGIN-/NOBYPASSRLS-Rolle, leerer `search_path`, kein Tabellenbesitz, explizite Verbindung-/Owner-/Umgebungsprüfung. Ein privilegierter Aufruf ist keine automatische Erlaubnis, Nutzer A aus einem Payload zu bestimmen. Das genaue SQL ist Aufgabe der nächsten lokalen Implementierung.
- Frontend-Sitzung/öffentlicher Supabase-Key dürfen niemals einen Worker-Auftrag für fremde Verbindungen erzeugen oder einen externen Messdatensatz schreiben. Keine Abschwächung vorhandener manueller Schreib-/Revisionsregeln.

### Rotation und Parallelität

Withings dokumentiert ungefähr drei Stunden Access- und ein Jahr Refresh-Gültigkeit; die alte Refresh-Version endet acht Stunden nach Neuausgabe oder sobald das neue Access-Token verwendet wird. Maßgeblich bleiben die tatsächliche `expires_in`-Antwort und widerrufene Rechte. Das neue Paar muss vor der ersten Nutzung atomar und verschlüsselt gespeichert werden. [W4]

**Entwurf:** dauerhafte Lease mit Ablauf, zufälligem Owner/Fencing-Token und Token-Generation pro Verbindung; Refresh und Sync teilen diesen Schutz. Nur ein Refresh gleichzeitig, keine offene SQL-Transaktion über den HTTP-Aufruf. Neues Tokenpaar per Compare-and-swap speichern; veralteter Worker darf weder Tokens noch Cursor überschreiben. Bei Netzwerkabbruch nach möglicher Tokenausgabe Status `refresh_uncertain`: keine konkurrierende Wiederholung mit altem Token starten. Alte-Token-Frist nicht als dauerhafte Rettung betrachten; kontrolliert erneut autorisieren, falls neue Tokens nicht sicher wiederhergestellt werden können. Eine atomare Transaktion über Withings und Postgres ist nicht möglich.

### Webhooks, Missbrauch und Logs

Bestätigt: URL-Shared-Secret und Quell-IP-Prüfung gegen veröffentlichte Withings-DNS-TXT-Netze werden empfohlen. In der geprüften Health-Data-Webhook-Dokumentation ist **keine kryptografische Payload-Signatur dokumentiert**. Die HMAC-Signatur aus der Request-Dokumentation authentisiert unsere ausgehenden API-Aufrufe; sie beweist nicht die Herkunft einer eingehenden Benachrichtigung. [W6, W7]

Entwurf für die spätere Aktivierung:

- Zufälliges, verbindungsspezifisches Subscription-Geheimnis prüfen; Hash speichern, konstantzeitnah vergleichen. Nur anhand der dadurch gefundenen aktiven Verbindung einen Job anregen. Payload-`userid` muss dazu passen, begründet aber allein keine Berechtigung.
- URL-Geheimnisse können in Proxy-/Plattform-Accesslogs gelangen. Vor Aktivierung Redaktion/Unterdrückung dieser URL-Teile **tatsächlich prüfen**. Keine Geheimnisse im `comment` oder Response spiegeln. Ist das in unserem Setup nicht sicher belegbar, Webhooks deaktiviert lassen und zeitgesteuerten/manuellen Abruf verwenden. Kein unsicherer Tunnel als Ersatz.
- Quell-IP nur aus einer nachweislich vertrauenswürdigen Proxyinformation lesen; frei gesetztes `X-Forwarded-For` nicht vertrauen. IP-Regeln sind Ergänzung, kein Ersatz für die Authentisierung. DNS-Änderungen kontrolliert nachziehen, keine globale Docker-/Firewalländerung.
- Kleine Payloadgrenzen, ausschließlich erwartetes Form-Format, bekannte `appli`, Zeitbereichsgrenzen, Rate-Limits, Cooldown und Job-Zusammenfassung. Replay darf höchstens denselben Abrufbedarf erzeugen, niemals Messwerte oder Cursor verändern. Keine angenommene einmalige Event-ID.
- Erst nach dauerhafter Jobannahme zügig 2xx; bei nicht verfügbarem Store kein falsches Erfolgs-ACK. Periodischer Abgleich bleibt nötig, da Benachrichtigungen verzögert/verloren gehen können. [W7]
- Logs enthalten nur interne zufällige Job-ID, Phase, Zähler, Dauer und neutrale Fehlercodes. Keine Messwerte, Rohpayloads, E-Mail, Anbieter-IDs, Auth-Header, Tokens, Callback-Queries oder Fehlerobjekt-Dumps. Plattformlogs für OAuth-Code-Queries und Webhook-Secret-URLs sind eine ausdrückliche Cloud-Freigabeschranke.

## 6. Vorgesehenes Datenmodell – noch keine Migration

Die vorhandenen Tabellen bleiben der Messwertspeicher. Keine parallele „Withings-Gewichtstabelle“ für Analysen.

| Vorgeschlagene private Tabelle | Minimaler Inhalt und Integrität                                                                                                                                                                                                                               |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `withings_connections`         | UUID, Health-OS-Owner-FK, Umgebung, eindeutige Provider-`userid`, Status, Generation, letzte erfolgreiche Synchronisierung, Cursor, Verbindungsrevision, Zeitpunkte. Eindeutig pro Owner/Umgebung und Provider-ID/Umgebung.                                   |
| `withings_credentials`         | 1:1-Verbindungs-FK, verschlüsselte Access-/Refresh-Tokens, Nonces/Tags, Key-Version, Ablauf und Token-Generation. Keine Benutzer-Leserechte.                                                                                                                  |
| `withings_oauth_attempts`      | State-/Handoff-/Browserbindungs-Hash, Owner-/Sitzungsbindung, Ablauf, einmaliger Status, Pending-Verbindung; zeitlich begrenzt aufräumen.                                                                                                                     |
| `withings_sync_jobs`           | Verbindung, Typ/Phase, Fortsetzungsfenster/Offset, Versuch, `next_attempt_at`, Lease/Fencing, neutrale Fehlerklasse. Höchstens ein aktiver Lauf je Verbindung; Wiederholungen zusammenfassen.                                                                 |
| `body_import_records`          | Provideridentität, stabile lokale Messungs-ID, Owner/Verbindung, Quellen-Zeitpunkte/Attrib/Geräte-ID, kanonischer Payload-Hash, Mappingversion, Verarbeitungs-/Prüfstatus. Unique Providerumgebung/Provider-User/Gruppe; gleiche Owner-FKs für Verknüpfungen. |

Tabellennamen/Spalten sind ein Entwurf, keine fest zugesagte Migrationsanzahl. Kein unstrukturierter dauerhafter Rohdaten-JSONB-Speicher. Bekannte zusätzliche Quellfelder normalisiert; unbekannte Typen/Validierungsfehler als kleine private Prüfeinträge mit Codes erfassen. Vollständige unbekannte sensible Payloads nicht vorsorglich archivieren.

**Wichtiger Befund im vorhandenen Code:** `source='withings'`, `external_id`, `device`, `imported_at`, unveränderliche Revisionen und der Unique-Index `(user_id, source, external_id)` für Revision 1 bestehen. Die bestehende RPC `health_os_v2_save_body_measurement` setzt jedoch ausschließlich `manual`, verlangt Gewicht und schützt importierte Daten vor manueller Änderung. Ein Worker kann diese RPC nicht einfach mit zusätzlicher Quelle benutzen. Geplant ist eine separate atomare Import-RPC unter minimalen Rechten; vorhandene RPC nicht für normale Clients auf beliebige Quellen erweitern.

Externe Identität beispielsweise `withings:<provider-userid>:<grpid>`, mit verlustfreier Normalisierung und Längenprüfung. Die Provider-User-ID gehört dazu: nach Kontowechsel dürfen gleiche Gruppen-IDs nicht zusammenfallen. Zusätzlich Umgebung in der Importzuordnung führen; unterschiedliche Withings-Umgebungen nicht in denselben Messungs-Namensraum übernehmen. Stable `measurement_id` bei Korrekturen und Wiederverknüpfung erhalten. `imported_at` ist tatsächlicher Eingang, `measured_at` bleibt ursprünglicher Messzeitpunkt in UTC; Zeitzone aus validierter Antwort, andernfalls eindeutig markierte eingefrorene Profilzeitzonenannahme, lokales Datum daraus serverseitig ableiten. Keine spätere Verschiebung gespeicherter historischer Zeitpunkte.

Der generische Provenance-Abschnitt in `DATABASE.md` beschreibt Zukunftsplanung, keine bereits implementierte Tabelle. Die neue Importzuordnung erfüllt diese Herkunftsanforderung, ohne das bestehende Körpermodell unnötig zu ersetzen. Der Body-Service liest nach erfolgreichem Commit dieselben aktuellen Revisionen; bestehende Trends/Statistiken/BMI greifen darauf zurück. UI-Aktualisierung zunächst wie bisher bei neuem Laden/Fokus, keine neue Echtzeit-Synchronisierung versprechen.

## 7. Synchronisierung und Datenintegrität

### Historie und Cursor

Getmeas bietet Zeitbereichsabruf oder `lastupdate` und Pagination mit `more`/`offset`; die Antwort dokumentiert `updatetime`. Keine feste maximale Historientiefe, vollständige Aufbewahrung oder konsistente Mehrseiten-Snapshot-Garantie in den geprüften Unterlagen bestätigt. Existierende Withings-Cloud-Daten sind Voraussetzung; nicht synchronisierte lokale Gerätedaten können wir nicht abrufen. [W5, W9]

Entwurf:

1. Erstimport über begrenzte Messzeitfenster, z. B. Monate, von einem ausdrücklich gewählten Start bis zum festen Laufende. Keine unendliche Schleife bis zu einem geratenen Kontogründungsdatum. Bei Bedarf ältere Fenster schrittweise nachladen. Je Fenster Offset vollständig abarbeiten, leere Seiten korrekt behandeln, maximale Seiten/Payloads und unveränderte Offset-Schleifen begrenzen.
2. Pro Seite in **einer Transaktion**: normalisierte Gruppen deduplizieren, neue Revisionen/Metadaten schreiben, zurückgestellte Gruppen mit Grund dokumentieren und Job-Checkpoint fortschreiben. Fehler rollt Seite und Checkpoint zurück. Fortschritt = bestätigte Seiten/Gruppen, kein erfundener Prozentwert ohne Gesamtsumme.
3. Erst nach vollständigem Lauf Delta-Cursor fortschreiben. Kandidat konservativ aus Laufbeginn und erster gültiger Anbieter-`updatetime`, nie größter Messzeitstempel. Nachfolgender `lastupdate`-Abruf mit Überlappung (Entwurf: fünf Minuten). Kein gleichzeitiges Senden von `lastupdate` und Messzeitgrenzen entgegen der API-Dokumentation.
4. Auch während paginiertem Erstimport eintreffende Änderungen anschließend über Delta ab dem ursprünglichen Laufbeginn nachziehen. Überlappung und Hash verhindern Duplikate. Anbieterzeiten/Offset-Verhalten müssen im Demo überprüft werden; ohne stabilen Zeit-/Paging-Vertrag kein verlustfreier Import behauptet.
5. Endgültigen Cursor erst setzen, wenn jede Gruppe entweder erfolgreich importiert oder nachvollziehbar privat zurückgestellt wurde. Bei Quarantäne Status „Mit offenen Einträgen“, niemals „vollständig importiert“. Zurückgestellte Gruppen behalten einen separaten Wiederverarbeitungspfad; neues Mapping darf sie nicht durch den Cursor verlieren.

### Wiederholung, Korrekturen und unvollständige Gruppen

- Ein gemeinsamer laufender Job je Verbindung; erneuter manueller Sync/Webhook setzt nur Nachholbedarf. Lease und Generation vor jedem Commit prüfen. Bei Trennung stoppt jede noch laufende Schreibberechtigung.
- Hash über kanonisch sortierte relevante Gruppen-/Wertdaten, mit Mappingversion; keine Änderung nur wegen einer neuen `imported_at`. Identischer Inhalt erzeugt keine Revision. Geänderter Inhalt erzeugt vollständig neue Version unter derselben stabilen Messungs-ID. Provider-`modified` verhindert Übernahme älterer Antworten, gleiche Zeit mit anderem Inhalt wird als Konflikt erneut abgerufen.
- Mehrere Messungen an einem Tag bleiben erhalten. Nicht anhand ähnlich aussehender Gewichte, gleicher Tagesdaten oder eines Toleranzfensters zusammenführen.
- Getmeas-Waagenwerte möglichst ohne einschränkenden Typfilter je Gruppe vollständig abholen; sonst könnte ein Teilausschnitt fälschlich als Entfernen eines früheren Werts gelten. `category=1`; Geräteherkunft/Zuordnung zusätzlich prüfen. Unbekannte Typen ignorieren mit privatem Prüfcode, nicht als Null speichern. Bekannte unterstützte Werte dürfen zusammen mit eindeutig markiertem Teilimport verarbeitet werden.
- Ohne gültiges Gewicht zunächst zurückstellen: das existierende Gruppenmodell setzt Gewicht voraus. Weder Nullgewicht noch ein geratenes Gewicht aus einer anderen Messung ergänzen. Falls Gewicht später nachgeliefert wird, dieselbe Provideridentität erneut verarbeiten.
- HTTP-Fehler **und** API-JSON-Status prüfen; HTTP 200 allein reicht nicht. Bei Rate-Limit/Timeout/5xx begrenzte Wiederholung mit exponentiellem Backoff/Jitter, `Retry-After` berücksichtigen, Versuche über Jobs terminieren statt lange schlafen. Gemeinsames Budget unter 120/min und manuelle Start-Drosselung. Nach Versuchsgrenze nachvollziehbarer Fehlerzustand.
- Ungültige Berechtigungen: einmal kontrollierte Refresh-Prüfung, danach `reauth_required`, keine Endlosschleife. Fehlende Mitgliedschaft/Zugriffsrechte nicht automatisch als falsches Passwort ausgeben. Alte Messdaten bleiben historisch mit letztem Sync-Zeitpunkt, keine erfolgreiche Aktualität behaupten.

### Löschung und Neuzuordnung – ausdrückliche offene Freigabeschranke

Die Referenz sagt, Gruppen würden bei Erzeugung/Änderung/Löschung aktualisiert. Der gelesene Gruppenvertrag enthält jedoch **kein ausdrücklich dokumentiertes Löschkennzeichen**; eine belastbare Tombstone-/Neuzuordnungszustellung ist nicht praktisch bestätigt. Aus einer leeren Deltaantwort oder einem fehlenden Punkt darf deshalb keine Löschung folgen. `lastupdate` allein ist kein bewiesener vollständiger Löschkanal. [W5]

Entwurf: regelmäßig vollständige, erfolgreiche Inventur bekannter Import-Zeitfenster; fehlende Gruppen erneut gezielt prüfen und auf `source_unavailable` setzen. Das bezeichnet fehlende Verfügbarkeit, keine bestätigte Quelllöschung. Unklare Zugehörigkeit sperrt weitere automatische Übernahme. Vor Produktivfreigabe muss die sichtbare aktuelle Projektion solche zur Prüfung gesperrten Importe ausschließen können, während alte Revisionen zugriffsgeschützt bleiben. Erst nach nachgewiesener Providersemantik automatische Tombstone-Revisionen mit ausdrücklichem Grund zulassen; keine destruktive Datenumschreibung.

Ein später neu zugewiesener Datensatz darf niemals anhand eines neuen Payload-Users in ein anderes Health-OS-Konto umgezogen werden. Das andere Konto benötigt eine eigenständig autorisierte Verbindung und eigene Importidentität. Sofortige Entfernung bereits importierter Daten nach einer nur bei Withings erfolgten Neuzuordnung kann ohne gesichertes Ereignis nicht garantiert werden. Diese Grenze und die Datenschutz-/Löschstrategie müssen vor echten Daten geklärt sein.

### Späteres Apple Health

Withings und Apple Health behalten getrennte Quellidentitäten. Nur eine ausdrücklich belegte übertragene Withings-Gruppen-ID bzw. ein bestätigter Quellbezug kann eine kanonische Verknüpfung begründen. Gleicher Zeitpunkt/Wert sind höchstens ein Dublettenhinweis. Vor dem späteren Apple-Import müssen Alias-/Reviewregeln und die Auswahl der kanonischen Messung definiert werden, damit Trends nicht doppelt zählen. Keine unkontrollierte Zusammenführung und kein Apple-Health-Import in diesem Schritt.

## 8. Verbindung trennen und Datenschutz

Health-OS-Sitzung und bewusste Bestätigung verlangen. Zuerst Verbindung deaktivieren, Generation erhöhen, Jobs stoppen, neue Commits verhindern. Tokens und offene OAuth-Vorgänge lokal löschen. Provider-Widerruf serverseitig mit dokumentiertem Revoke-Aufruf ausführen; dieser kann Client-Signatur/Nonce und Provider-ID verwenden, ohne auf ein weiter gespeichertes Benutzer-Refresh-Token angewiesen zu sein. Fehlschlag als `revocation_pending` mit begrenztem serverseitigem Wiederholungsauftrag dokumentieren; nicht fälschlich „bei Withings widerrufen“ melden. Nutzer kann Berechtigung zusätzlich direkt in Withings entfernen. [W5, W6]

Importierte Messungen bleiben bei bloßem Trennen standardmäßig erhalten, ohne weitere Synchronisierung. Dies muss im Bestätigungsdialog knapp sichtbar sein. Reconnect mit demselben Providerprofil dedupliziert gegen die vorhandenen Identitäten. Vollständige Löschung aller Importrevisionen/Zuordnungen und der Umgang mit Backups sind eine eigene noch offene Datenschutzfunktion, keine durch Soft Delete erfüllte Zusage. Bei Widerruf von außen erkennen wir spätestens den nächsten verweigerten API-/Refresh-Zugriff; kein unbestätigtes universelles Widerrufs-Webhook voraussetzen.

Rechtlich/organisatorisch vor tatsächlicher Registrierung prüfen: angezeigte aktuelle API-Bedingungen, informierte Einwilligung in die Weitergabe, Zweckbindung, minimale Daten, Aufbewahrung/Widerruf, eigene Datenschutzhinweise und Betreiberkontakt. Die offizielle EU-Seite verlinkt eine deutsche API-Vereinbarung vom 17.02.2023 sowie allgemeine Bedingungen mit neuerem Stand; die beim Registrieren tatsächlich geltende Fassung ist maßgeblich zu prüfen. Keine Vertragsannahme durch Codex. Private Nutzung ist keine automatische Sicherheitsfreigabe für Gesundheitsdaten bei Supabase/Vercel. [W13, W14]

## 9. Kompakte Integrationsansicht – nur Entwurf

Unter Einstellungen → Verbindungen; keine neue Seite implementiert:

```text
Withings                         Nicht verbunden   ⓘ
[Verbinden]

Withings                         Verbunden        ⓘ
Letzter Sync                     heute, 08:42
Import                           Aktuell
[Jetzt synchronisieren]          Verbindung trennen
```

Während Erstimport: „Import läuft · 240 Messungen“, nur bestätigte Zahl. Kein Dauertext über OAuth oder die API. Fehler unmittelbar am Vorgang: „Erneut verbinden“, „Später erneut versuchen“ bzw. „Import mit offenen Einträgen“. „Verbindung trennen“ ist eine Nebenaktion mit Bestätigung; „Importierte Messungen bleiben erhalten“ dort sichtbar. Methode, Umfang, Quellen, Datenhaltung und Zustellungsverzögerung auf Abruf. Aktueller Zeitpunkt/Status zugänglich, Statusänderungen per Live-Region, 44-px-Touchflächen, Tastatur-/Fokusbehandlung gemäß `DESIGN_SYSTEM.md`. Kein pauschales Erfolgsbadge bei einem nur angestoßenen Job.

## 10. Konkrete Registrierung – später durch den Nutzer

**Jetzt noch nicht ausführen:** Der Auftrag erlaubt die Anleitung, nicht die tatsächliche Registrierung. Keine bestehende Withings-Verbindung verändern.

1. Zunächst prüfen, wann das **datenliefernde** Withings-Konto angelegt wurde. Für neue Konten die Kostenbedingung aus Abschnitt 1 klären; bei kostenpflichtigem Angebot abbrechen. Keine Mitgliedschaft zum Test aktivieren.
2. Nach gesonderter Freigabe `https://developer.withings.com/` öffnen und über „Setup your environment“ → „Create your application“ bzw. das verlinkte Developer Dashboard anmelden. Nicht die normale Health-OS-Anmeldung verwenden; keine Zugangsdaten an Codex übermitteln.
3. Öffentliche API-/EU-Public-Cloud-Integration auswählen, **keine Cellular-, RPM-, SDK- oder Enterprise-Lösung**. Für Entwicklung eine getrennte App, vorgeschlagener Name „Health OS V2 – Demo“. Falls Dev/Beta/Prod-Auswahl angeboten wird, Test/Entwicklung wählen; exakte Dashboard-Felder und mögliche Prüfanforderungen wurden nicht angemeldet überprüft.
4. Wahrheitsgemäße Beschreibung: persönliche Gesundheitsübersicht, zunächst ausschließlich synthetischer Demo-Test, Import von Körpermessungen. Die verlangten Kontakt-/Website-/Datenschutzfelder selbst ausfüllen; keinen erfundenen Betreiber oder eine noch nicht vorhandene Datenschutzerklärung behaupten. Falls für Registrierung eine öffentliche Policy nötig ist: als offenen Schritt klären, kein stilles Deployment.
5. Callback nach dem **erst noch zu implementierenden Backendpfad** festlegen. Geplanter lokaler Kandidat: `http://localhost:54321/functions/v1/withings-callback` – nur wenn das Dashboard dies akzeptiert und lokale CLI-Tests bestätigen. Geplanter späterer Cloud-Test-Kandidat: `https://xdldkdhzybggvtvkvedt.supabase.co/functions/v1/withings-callback`. Dieser öffentliche Projektbezug ist keine Zugangsinformation; der Endpunkt existiert noch nicht. **Nicht die React-Login- oder Supabase-Auth-Recovery-URL verwenden.**
6. Nur exakte bestätigte Redirects, keine Wildcards. Kein V1-Projekt und keine echte spätere Produktiv-URL eintragen. Der OAuth-`redirect_uri` muss später identisch sein. Callback/HEAD-Anforderungen der Webhooks separat behandeln; zunächst keine öffentliche Notification-URL erfinden.
7. Bedingungen und gegebenenfalls Free-Tarif selbst prüfen/akzeptieren. Bei Review, fehlender lokaler Callback-Zulassung oder Zahlungsanforderung stoppen und Ergebnis ohne Secrets mitteilen. Keine Registrierung heute durch Codex vorgenommen.
8. Nach tatsächlicher Anlage Client-ID/Client-Secret im eigenen Passwortmanager sichern. Nichts in Chat, Git, Screenshots oder Vercel-`VITE_*` kopieren. Später geführte sichere Einrichtung als lokale ignorierte Backend-Secrets bzw. nach gesonderter Cloud-Freigabe Edge-Secrets. Noch keine Secret-Konfiguration ändern.
9. Erst nach implementierten lokalen Sicherheitsprüfungen mit `mode=demo` verbinden. Keine echte Profilfreigabe, auch nicht „kurz zum Prüfen“. Demo-Datenumfang und eventuelle Membership-Ausnahme des offiziellen Demos sind dann zu verifizieren.

Die öffentliche Dokumentation bestätigt Client-ID/Secret und Developer-Dashboard-Verwaltung, keine garantierte Reihenfolge sämtlicher aktuell sichtbarer Formularfelder. Fehlende Callback-Unterstützung ist ein gezielter offener Test, kein Anlass für einen öffentlichen Tunnel. [W2–W4, W8]

## 11. Teststrategie und nächste Implementierungsfolge

| Stufe                     | Nachweis / Freigabe                                                                                                                                                                                                                                                          |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1: lokale reine Fixtures  | Mapper, Zehnerpotenz, Integergrenzen, Einheiten, unbekannte/fehlende Typen, Zuordnung, Zeitzone/DST, Reihenfolge und Hash. Keine echten Payloads.                                                                                                                            |
| 2: lokaler Fake-Anbieter  | OAuth-State/Handoff/Cookie/Sessionbindung, weitergereichter Autorisierungslink, fremde Start-Origin, Replay, falscher Owner, Codeablauf, paralleler Refresh, Crashfenster, Pagination, Fehlerstatus, Backoff, Wiederanlauf und Widerruf. Keine externen Anmeldungen.         |
| 3: offizieller Demo-Modus | Erst nach registrierter Test-App und Freigabe: tatsächliche Scopes/Redirects/Tokenrotation, Gruppenfelder, Typ-/Einheitenmatrix und verfügbare Historie aufzeichnen; sensible Antworten nicht in Logs/Fixtures übernehmen. Nicht gelieferte Fälle weiter synthetisch testen. |
| 4: späterer Cloud-Test    | Nur V2 und synthetisch; zusätzliche Freigabe für Migration, Secrets, Functions, HTTPS-Callbacks, Cron und optional Webhook. Logging, JWT/Worker-Auth, ACL/RLS, Nutzer A/B, Limits und Wiederherstellung tatsächlich prüfen.                                                  |
| 5: echtes Gerät           | Erst nach produktiver Sicherheits-/Datenschutz-/Lösch-/E-Mail-/Backup-/Restore-Freigabe: echtes Konto und Body Smart, Typ 170/226 und Löschung/Neuzuordnung validieren. Die Freigabe dieses Plans ist keine Freigabe dafür.                                                  |

**Vorschlag für Modul 1.3.2:** ausschließlich lokale Import- und Sicherheitsgrundlage: (1) typisierte synthetische API-Verträge/Mapper, (2) neue vorwärtsgerichtete private Metadaten-/Jobmigration mit eng begrenzter Import-RPC, (3) RLS-/ACL-/Rollback-/Idempotenz-/Paralleltests inklusive verbotener direkter Zugriffe, (4) Fake-Anbieter für Token-/State-/Jobzustandsmaschine und Wiederanlauf. Entscheidung über genaue Callback-Browserbindung und Schlüsselbackup festhalten. Keine echte OAuth-Registrierung/Verbindung oder Cloud-Freigabe daraus ableiten. Danach gesonderte Freigabe für echte Demo-OAuth-Endpunkte und die kompakte UI.

Pflichttests für spätere Implementierung: anonyme/benutzerfremde/private Tabellenzugriffe scheitern, Status-RPC liefert keine Secrets, manipulierte Verbindung/Provider-ID wird abgelehnt, alte Generation kann nach Trennung nicht schreiben, paralleles Refresh rotiert genau einmal, Seitenfehler bewegt keinen Checkpoint, ungültige Gruppen verschwinden nicht ohne Prüfspur, Korrekturen erhalten Historie, unbekannte Gruppen werden nach Mappingänderung erneut verarbeitet. DB-Reset ausschließlich lokal mit synthetischen Testdaten und ausdrücklicher Freigabe; kein Reset in diesem Planungsauftrag.

## 12. Offene Fragen und Abbruchkriterien

1. **Kosten:** Alter des echten Withings-Nutzerkontos / tatsächliche Start-for-Free-Zulassung prüfen. Bei fehlender kostenfreier Berechtigung keine Zusage unter der Vorgabe „keine kostenpflichtigen Dienste“.
2. **Demo/Callbacks:** Registrierung noch nicht erlaubt, exakte Dashboard-Felder und localhost-Zulassung ungetestet. Ohne sicheren zulässigen Callback kein echter OAuth-Test.
3. **Messwerte:** Demo-Typumfang, Body-Smart-Gerätefelder, BMR-Einheit und Indexsemantik erst bestätigen; einzelne unbekannte Metriken sperren, nicht den gesamten bestätigten Kernimport erfinden oder verwerfen.
4. **Datenintegrität:** Lösch-/Neuzuordnungssemantik und Paging unter gleichzeitigen Updates offen. Ohne ausreichenden Nachweis keine vollständige automatische Konsistenz oder Produktionsreife behaupten.
5. **Sicherheit:** Callback-/Webhook-URL-Logging, verifizierbare Proxy-IP und Secret-Redaktion offen; Webhooks bis dahin optional deaktiviert. Getrennter Schlüsselbackup-/Rotationstest erforderlich.
6. **Betrieb:** Cron-/Extension-/Edge-Verfügbarkeit im konkreten V2-Testprojekt und Free-Verbrauch später prüfen; kein Cloud-Zugriff in diesem Auftrag. Kostenlose Infrastruktur ermöglicht Entwicklung, garantiert aber keine Verfügbarkeit oder Datensicherung.
7. **Produktivfreigabe:** vollständige Datenschutzlöschung, E-Mail-Zustellung, Backups, isolierter Wiederherstellungsnachweis und allgemeine Sicherheitsfreigabe bleiben offen. Bestehende lokale Docker-Netzwerkgrenze wird nicht untersucht.

## 13. Offizielle Quellen und Prüfstand

Alle folgenden Quellen wurden am **03.12.2026** öffentlich lesend abgerufen. Keine Anmeldung an einem Anbieter-/Cloud-Projekt. Die API-Referenz wird clientseitig gerendert; ergänzend wurden die darin publizierten OpenAPI-Definitionen aus dem offiziellen Website-JavaScript gelesen, nicht ausgeführt. Flüchtige Asset-URL ist ein Prüfbeleg, keine Integrationsabhängigkeit.

| ID  | Offizielle Quelle                                                                                                                                                                                                                                                                                                  | Verwendet für                                                        |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------- |
| W1  | [API plans](https://developer.withings.com/developer-guide/v3/withings-solutions/withings-api-plans/) / [offiziell eingebettete Tarifseite](https://static.withings.com/content/api/plans/plans.html)                                                                                                              | Free, zehn Nutzer/Review, Withings+-Stichtag.                        |
| W2  | [Setup your environment](https://developer.withings.com/developer-guide/v3/integration-guide/public-health-data-api/developer-account/create-your-accesses-no-medical-cloud/)                                                                                                                                      | EU-Public-Cloud, Registrierung und Clientdaten.                      |
| W3  | [Authorization URL](https://developer.withings.com/developer-guide/v3/integration-guide/public-health-data-api/get-access/oauth-authorization-url/)                                                                                                                                                                | Scopes, State, Code und Demo-Modus.                                  |
| W4  | [Access and refresh tokens](https://developer.withings.com/developer-guide/v3/integration-guide/public-health-data-api/get-access/access-and-refresh-tokens-no-recover/)                                                                                                                                           | Laufzeiten, Rotation und feste Nutzer-ID.                            |
| W5  | [API Reference](https://developer.withings.com/api-reference/) / [offizielles Website-Asset mit OpenAPI](https://developer.withings.com/assets/js/main.7449cae6.js)                                                                                                                                                | Getmeas, Typen, Gruppenmodell, Exponent, Paging, Zeitfelder, Revoke. |
| W6  | [Request signatures](https://developer.withings.com/developer-guide/v3/integration-guide/public-health-data-api/get-access/sign-your-requests/)                                                                                                                                                                    | Ausgehendes HMAC-/Nonce-Verfahren.                                   |
| W7  | [Notifications overview](https://developer.withings.com/developer-guide/v3/integration-guide/public-health-data-api/data-api/notifications/notification-overview/)                                                                                                                                                 | App-Limit, ungarantierte Zustellung, IP/URL-Secret.                  |
| W8  | [Subscribe](https://developer.withings.com/developer-guide/v3/integration-guide/public-health-data-api/data-api/notifications/notification-subscribe/)                                                                                                                                                             | Öffentliche HTTPS-/HEAD-Anforderung.                                 |
| W9  | [Fetch data after a notification](https://developer.withings.com/developer-guide/v3/integration-guide/public-health-data-api/data-api/fetch-data-example/) / [Categories](https://developer.withings.com/developer-guide/v3/integration-guide/public-health-data-api/data-api/notifications/notification-content/) | Abruf statt Payload-Import, Kategorie 1 / ggf. 4.                    |
| W10 | [Test upcoming changes](https://developer.withings.com/developer-guide/v3/maintain-your-integration/test-upcoming-changes/)                                                                                                                                                                                        | Staging ist Änderungstest, keine angenommene synthetische Sandbox.   |
| W11 | [Body Smart – Herstellermerkmale](https://support.withings.com/hc/en-us/articles/48036485965585-Scales-Comparing-Metrics-and-Features) / [Produktdaten](https://www.withings.com/en-eu/products/body-smart-black)                                                                                                  | Geräteangebot getrennt vom API-Vertrag.                              |
| W12 | [Available Health Data](https://developer.withings.com/developer-guide/v3/data-api/all-available-health-data/)                                                                                                                                                                                                     | Offizielle interaktive Geräte-/Biomarker-Matrix, Textgrenzen.        |
| W13 | [EU-Nutzungsbedingungen und Versionsverzeichnis](https://www.withings.com/en-eu/policies/terms-of-service) / [deutsche API-Vereinbarung 17.02.2023](https://media.withings.com/web/legal/legal-pdf/api-terms-of-use/wo-de-api-terms-of-use-20230217.pdf)                                                           | Bedingungen vor Registrierung manuell bestätigen.                    |
| W14 | [Privacy policy](https://www.withings.com/en-eu/policies/privacy-policy)                                                                                                                                                                                                                                           | Datenschutzkontext, keine Freigabe unserer Weiterverarbeitung.       |
| S1  | [Edge Function limits](https://supabase.com/docs/guides/functions/limits)                                                                                                                                                                                                                                          | Laufzeit, CPU, Speicher.                                             |
| S2  | [Edge pricing](https://supabase.com/docs/guides/functions/pricing)                                                                                                                                                                                                                                                 | 500.000 Free-Aufrufe pro Monat.                                      |
| S3  | [Background tasks](https://supabase.com/docs/guides/functions/background-tasks)                                                                                                                                                                                                                                    | `waitUntil`, keine dauerhafte Queue daraus abgeleitet.               |
| S4  | [Scheduling Edge Functions](https://supabase.com/docs/guides/functions/schedule-functions)                                                                                                                                                                                                                         | Cron, pg_net, geschützte Aufrufdaten.                                |
| S5  | [Cron](https://supabase.com/docs/guides/cron) / [Vault](https://supabase.com/docs/guides/database/vault)                                                                                                                                                                                                           | Zeitplanung und Secret-Verwaltung.                                   |
| S6  | [Supabase pricing](https://supabase.com/pricing)                                                                                                                                                                                                                                                                   | Daten-/Egressgrenzen, Pause, Backupgrenzen.                          |
| S7  | [Edge Secrets](https://supabase.com/docs/guides/functions/secrets)                                                                                                                                                                                                                                                 | Serverseitige lokale/gehostete Umgebungsvariablen.                   |
| V1  | [Vercel Cron usage](https://vercel.com/docs/schedules/cron-jobs/usage-and-pricing)                                                                                                                                                                                                                                 | Hobby-Tagesintervall als Nachteil der Alternative.                   |

Heute tatsächlich geprüft: Dokumentation, vorhandene Migrationen/Schreibrechte/Body-Service/Analysestruktur und bestehende Umgebungsgrenzen. **Nicht getestet:** Withings OAuth, echte/synthetische Anbieterantworten über die API, Demo-Messwertumfang, Cloud-Functions/Cron, Webhooks, Tokenrotation im realen Dienst und echtes Gerät. Es gibt keine bestandenen Withings-Integrationstests zu melden. Die Implementierung wartet auf gesonderte Freigabe.

Für diesen reinen Dokumentationsauftrag erneut ausgeführt und bestanden: **114/114 Frontend-/Unit-Tests in 21 Dateien**, Formatprüfung der App und bearbeiteten Abnahme-/Withings-Dokumente, Typecheck, Lint, Build und Hosting-CSP-Check. Build unverändert: 824,64 kB JavaScript / 241,45 kB gzip, bekannte Größenwarnung. Die 178 DB-/RLS-Tests und früheren Integrations-/Browsertests sind der bereits bestandene und vom Nutzer bestätigte Ausgangsstand; sie wurden hier **nicht erneut ausgeführt**, weil weder App-Code noch Schema geändert wurden. Keine neue visuelle oder mobile Funktionsprüfung für eine noch nicht existierende Integrationsoberfläche behauptet.
