# React-Verhaltenstests: Ergebnis

Ausgeführt am 1. Dezember 2026 mit Vitest und React Testing Library; alle Konten und Werte sind synthetisch.
Der Supabase-Client wird kontrolliert simuliert; diese Tests ersetzen keine Browser- oder Serverintegrationstests.

| Szenario                           | Konkreter Testfall                                                                                                              | Ergebnis  |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | --------- |
| 1. Geschützte Route ohne Anmeldung | Sitzung fehlt; geschützter Inhalt bleibt verborgen und Anmeldung wird angezeigt.                                                | Bestanden |
| 2. Geschützte Route mit Anmeldung  | Wiederhergestellte Sitzung gibt den geschützten Inhalt frei.                                                                    | Bestanden |
| 3. Sitzungswiederherstellung       | Asynchrone Sitzungsabfrage zeigt zunächst Ladezustand, danach geschützten Inhalt.                                               | Bestanden |
| 4. Ungültige/abgelaufene Sitzung   | Ein Auth-Ereignis ohne Sitzung entfernt den geschützten Inhalt und leitet zur Anmeldung um.                                     | Bestanden |
| 5. Abmeldung                       | Klick auf Abmelden löst das simulierte Abmeldeereignis aus und zeigt die Anmeldung.                                             | Bestanden |
| 6. Einstellungen laden             | Profil und Einheiten werden geladen und im Formular angezeigt.                                                                  | Bestanden |
| 7. Einstellungen speichern         | Gewichtseinheit ändern; gemeinsamer Datenbankaufruf erfolgt und Erfolg wird angezeigt.                                          | Bestanden |
| 8. Ungültige Eingaben              | Ungültige Zeitzone wird mit Fehlermeldung abgelehnt; es erfolgt kein Schreibzugriff.                                            | Bestanden |
| 9. Speicherfehler                  | Ein simulierter Fehler beim Profil-Speichern zeigt eine Fehlermeldung.                                                          | Bestanden |
| 10. Nutzerwechsel                  | Beim Wechsel werden alte Werte und Speichern-Schaltfläche verborgen; nach Laden werden nur Daten des neuen Nutzers gespeichert. | Bestanden |

Der Sitzungsablauf wird durch ein Auth-Ereignis mit leerer Sitzung simuliert; ein echter Tokenablauf
oder serverseitige Tokenprüfung ist nicht Gegenstand dieser Komponententests.
