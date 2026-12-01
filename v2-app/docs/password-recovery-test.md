# Lokaler Ende-zu-Ende-Test der Passwort-Wiederherstellung

Am 1. Dezember 2026 mit React, lokalem Supabase, Mailpit und Chrome headless ausgeführt. Ein
separates, zufällig erzeugtes synthetisches Konto wird ausschließlich lokal angelegt. Der Test
verwendet den lokalen veröffentlichbaren Schlüssel, keine privilegierten Schlüssel. Er gibt weder
Passwörter noch Wiederherstellungslinks oder Tokens aus.

| Szenario                                | Tatsächliches Ergebnis                                                                                               |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Anfrage über React                      | Bestanden: E-Mail eingegeben und Wiederherstellung angefordert.                                                      |
| Empfang in Mailpit                      | Bestanden: Nachricht für das synthetische Konto über die lokale Mailpit-API gefunden.                                |
| Tatsächlicher Link                      | Bestanden: Link aus der empfangenen Nachricht im Browser geöffnet.                                                   |
| Redirect                                | Bestanden: Weiterleitung auf `http://127.0.0.1:5173/passwort`.                                                       |
| Wiederherstellungssitzung               | Bestanden: Passwortformular nach tatsächlichem Recovery-Ereignis angezeigt; normale Sitzung allein erlaubt es nicht. |
| Neues Passwort setzen                   | Bestanden: React meldet erfolgreiche Änderung und meldet anschließend ab.                                            |
| Anmeldung mit neuem Passwort            | Bestanden: Anmeldung in React führt zur geschützten Oberfläche.                                                      |
| Altes Passwort                          | Bestanden: lokale Auth-API lehnt es ab.                                                                              |
| Ungültiger und bereits verwendeter Link | Bestanden: erneutes Öffnen des verbrauchten Links und direkter Aufruf ohne Recovery zeigen den Fehlerzustand.        |
| Zeitlich abgelaufener Link              | Nicht getestet: Ein tatsächlicher Zeitablauf wurde nicht reproduziert.                                               |

Wiederholbar mit `npm.cmd run test:recovery` in `v2-app`: Der lokale Supabase-Stack und Mailpit
müssen laufen, Chrome muss unter dem im Test angegebenen Windows-Standardpfad installiert und
Port 5173 frei sein. Der Test startet und beendet seinen eigenen Vite-Prozess. Die synthetischen
Konten und Nachrichten bleiben lokal bestehen; sie werden nicht automatisch gelöscht. Der Browser
wird headless verwendet, nicht auf Mobilgeräten. Vorhandene React-Unit-Tests simulieren dagegen den
Client und sind keine Ende-zu-Ende-Tests.

Der Wiederherstellungszustand wird nur während des aktuellen React-Lebenszyklus gehalten. Wird die
Wiederherstellungsseite nach der Linkprüfung neu geladen, muss ein neuer Link angefordert werden.
Die lokale Docker-Portfreigabe bleibt ein Sicherheitsblocker für echte Gesundheitsdaten.
