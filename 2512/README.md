# 2512 – eure Erinnerungen

Eigene, von FitLife/Ela komplett getrennte App (eigener Name, eigene Paket-ID `com.app2512.erinnerungen`, eigene Daten).

## Was die App kann

- **Erinnerungen anlegen**: Titel, Datum, Art (Date, Treffen, Besonderer Moment, Ausflug, Urlaub, Essen gehen, Alltag), Ort, Notiz, Favorit
- **Fotos**: mehrere auf einmal aus der Galerie oder direkt mit der Kamera; ein Foto als Titelbild wählen
- **Zeitstrahl** nach Monaten, **Alle Fotos** als Galerie, Filter (Favoriten, Art) und Suche
- **Vollbild-Ansicht** zum Durchwischen der Fotos
- **„Heute vor …“**: zeigt Erinnerungen vom gleichen Tag in früheren Jahren
- **Zusammen seit**: Tage-Zähler und Countdown zum nächsten Jahrestag (Einstellungen)
- **Bucketlist** mit drei Listen: **Date-Ideen**, **Reiseziele**, **Wunschorte** – mit Vorschlägen, Zufallsauswahl („Was machen wir heute?“) und beim Abhaken direkt eine Erinnerung anlegen
- **Herz-Bewertung** (1–5) pro Erinnerung
- **Rückblick**: Statistik (Arten, pro Jahr, Lieblingsorte, schönste Erinnerungen, erste Erinnerung)
- **Zufall**: öffnet eine zufällige alte Erinnerung
- **Backup**: alles (Daten + Fotos) in einen Ordner auf dem Handy sichern und wiederherstellen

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
