# 2512 – eure Erinnerungen

Eigene, von FitLife/Ela komplett getrennte App (eigener Name, eigene Paket-ID `com.app2512.erinnerungen`, eigene Daten).

## Was die App kann

**Erinnerungen**
- Titel, Datum (+ Uhrzeit), Art, Ort (mit Kartenposition oder aktuellem Standort), Fotos (Galerie/Kamera), Notiz, 1–5 Herzen, Favorit
- **Lied des Tages**: Spotify-Link (Titel + Cover werden geladen) oder Songname
- **Zwei Sichtweisen**: jede Person schreibt ihren eigenen Text und kann eine **Sprachnachricht** aufnehmen
- **Geplante Dates**: Datum in der Zukunft → „Demnächst“ mit Countdown auf der Startseite
- Zeitstrahl, „Alle Fotos“, Filter, Suche, Vollbild mit **Pinch-Zoom** und Doppeltipp-Zoom
- **Als Bild teilen**: Polaroid-, Story- (9:16) oder Collage-Karte für WhatsApp/Instagram

**Entdecken & Erinnern**
- **Karte** (OpenStreetMap/OpenFreeMap, ohne API-Schlüssel): Erinnerungen als Herz-Pins, offene Reiseziele/Wunschorte als gestrichelte Pins
- **„Heute vor …“** auf der Startseite und als **Benachrichtigung** am Morgen
- **Zeitkapseln**: Nachricht + Fotos, die sich erst an einem Datum öffnen lassen
- **Monatsrückblick**: automatische Collage eines Monats zum Teilen
- **Rückblick**: Statistik, Lieblingsorte, schönste Erinnerungen
- **Frage des Tages**: beide antworten verdeckt, aufgedeckt wird erst, wenn beide fertig sind
- **Widget** (Android): Tage zusammen + Foto des Tages

**Planen**
- **Bucketlist**: Date-Ideen, Reiseziele, Wunschorte – mit Vorschlägen und Zufallsauswahl
- Pro Eintrag: Zeitraum mit Countdown, **Budget & Ausgaben**, **Packliste/Checkliste**, Notizen

**Aussehen**
- Ruhiges „Fotoalbum“-Design: Serifenschrift (Fraunces) + Inter, warmes Papier-Weiß, gedämpfte Akzentfarben
- Tab-Leiste: Erinnerungen · Karte · Pläne · Mehr
- **Herzchen/Funkeln beim Tippen und Wischen** (oder aus)
- **Eigene Hintergrundbilder pro Seite** (Dezent/Mittel/Kräftig)
- Begrüßung und Zähler als Tage, „Jahre · Monate · Tage“ oder Wochen

**Neu in 1.4**
- **Automatisches Backup** (täglich/wöchentlich) in einen Ordner deiner Wahl – nur neue Dateien werden kopiert; Hinweis auf der Startseite, wenn lange kein Backup gemacht wurde
- **Schnell festhalten**: Kamera-Knopf auf der Startseite → Foto, Datum und aktueller Ort werden sofort gespeichert, Details später
- **Ort und Datum aus dem Foto** (EXIF) beim Auswählen übernehmen
- **Videos** (bis 60 s) in Erinnerungen, mit Vorschaubild und Abspielen im Vollbild
- **Reihenfolge der Fotos** per Pfeilen ändern
- **Jahresrückblick** als Story, **Diashow** (Erinnerung, Monat, Favoriten, alles), **Fotobuch als PDF**
- **Wichtige Tage** (Geburtstage, Jahrestage …) mit Countdown und Erinnerung 3 Tage vorher
- **Wunschliste** mit Geschenkideen pro Person – wird nie an den Partner gesendet
- **Start-Animation** und **App-Icon zur Auswahl** (Altrosa, Nacht, Minimal, Polaroid)
- **iPhone-Version** über GitHub Actions (`.github/workflows/ios-ipa-2512.yml`, Installation mit SideStore)

**Neu in 1.6**
- **Start-Animation „Gartentor“**: ein schmiedeeisernes Tor öffnet sich, dahinter euer eigenes Foto (Aussehen → Start-Animation; sonst euer erstes Favoriten-Foto oder eine gemalte Abendlandschaft). Antippen überspringt sie.

**Sonstiges**
- **Benachrichtigungen**: Heute vor …, Jahrestag & 100-Tage-Jubiläen, geplante Dates/Reisen, Zeitkapseln, Frage des Tages
- **App-Sperre** mit Fingerabdruck / Displaysperre
- **Design**: 8 gedämpfte Akzentfarben, Hell/Dunkel/Automatisch
- **An Partner senden**: einzelne Erinnerung oder alles als Datei (z. B. per WhatsApp) → auf dem anderen Handy „Von Partner übernehmen“ (wird zusammengeführt)
- **Backup** (Daten, Fotos, Sprachnachrichten) in einen Ordner und Wiederherstellen

Die Fotos werden in den privaten Speicher der App kopiert – auch wenn sie in der Galerie gelöscht werden, bleiben sie in 2512.
Deinstalliert man die App, sind sie weg → vorher **Einstellungen → Backup in Ordner speichern**.

## Entwickeln

```bash
cd 2512
npm install
npx expo start
npx tsc --noEmit && npx expo lint
```

## APK bauen (Android, ohne Expo-Konto)

```bash
ANDROID_HOME=/pfad/zum/android-sdk 2512/scripts/build-apk.sh
# → 2512/dist-apk/2512-<version>.apk
```

Installieren: APK aufs Handy schicken, antippen → Installieren (einmal „Apps aus dieser Quelle erlauben“).

## iPhone (SideStore, kostenlose Apple-ID)

- Build: GitHub Actions → „iOS IPA 2512“ (oder Datei `.github/ios-build-2512` ändern) → Artefakt `2512-<version>.ipa`.
- Installieren wie bei FitLife (siehe `APP-INSTALLIEREN.md`): `.ipa` in SideStore → My Apps → +.
- 2512 braucht **eine** App-ID (kein Widget auf dem iPhone). Mit kostenloser Apple-ID sind max. 3 Apps aktiv (SideStore zählt mit).
- WLAN-Abgleich: Auf dem iPhone kann nur gescannt werden; den Code zeigt das Android-Handy.
