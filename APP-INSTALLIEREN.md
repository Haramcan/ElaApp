# FitLife aufs Handy bringen (ohne App Store, kostenlos)

Beide Handys bekommen ihre **eigene, getrennte** App. Daten bleiben auf dem jeweiligen Handy (kein Konto, keine Cloud).
Die App läuft danach komplett auf dem Handy – **dein PC muss nicht an sein**.

| | Android (Freundin) | iPhone (du) |
|---|---|---|
| Datei | `FitLife-<version>.apk` | `FitLife-<version>.ipa` |
| Gebaut von | Claude (in dieser Sitzung) | GitHub (kostenloser Mac in der Cloud) |
| Installation | Datei antippen | über **SideStore** mit kostenloser Apple-ID |
| Kosten | 0 € | 0 € |
| Erneuern | nie | alle 7 Tage – passiert **automatisch am Handy** |

---

## Android (Handy deiner Freundin)

1. Die Datei `FitLife-<version>.apk` aufs Handy schicken (z. B. per WhatsApp an sich selbst, Google Drive, E-Mail).
2. Auf dem Handy antippen → **Installieren**.
3. Android fragt einmal, ob Apps aus dieser Quelle installiert werden dürfen → **Erlauben** → zurück → **Installieren**.
4. Falls „Play Protect“ warnt („Unbekannte App“): **Trotzdem installieren**. Das kommt, weil die App nicht aus dem Play Store ist.

**Update:** neue APK genauso installieren → „Aktualisieren“. Alle Daten bleiben erhalten.

---

## iPhone (dein Handy) – mit SideStore

Apple erlaubt Apps außerhalb des App Stores mit einer **kostenlosen Apple-ID** nur für **7 Tage**. Danach muss die App „neu signiert“
werden. **SideStore** macht genau das – **direkt auf dem iPhone, ohne PC**, auch automatisch im Hintergrund.

### Einmalige Einrichtung (ca. 15–20 Minuten, einmalig mit einem PC/Mac)

> Nur für die allererste Einrichtung von SideStore braucht man **einmal** einen Windows-PC oder Mac (z. B. bei Freunden).
> Danach nie wieder.

1. Am iPhone: *Einstellungen → Datenschutz & Sicherheit → **Entwicklermodus*** einschalten (iPhone startet neu).
   Falls der Punkt fehlt, erscheint er nach Schritt 2.
2. SideStore nach der offiziellen Anleitung installieren: **[sidestore.io](https://sidestore.io)** → *Docs* → *Installation*.
   Dort mit deiner **normalen Apple-ID** anmelden (kostenlos, kein Entwicklerkonto nötig).
   Die Anleitung richtet auch die kleine VPN-App ein, mit der SideStore später ohne PC auffrischt.
3. In SideStore unter *Einstellungen* **Background Refresh** einschalten. Damit werden die Apps automatisch erneuert,
   solange das iPhone ab und zu im WLAN/am Laden ist.

### FitLife installieren

1. Die Datei `FitLife-<version>.ipa` aufs iPhone holen (z. B. in die **Dateien**-App, per AirDrop, iCloud Drive oder Download-Link).
2. SideStore öffnen → **My Apps** → **+** → die `.ipa` auswählen.
3. Fertig. FitLife erscheint auf dem Homescreen.

### Gut zu wissen

- **Erneuern:** passiert automatisch. Falls doch mal „abgelaufen“ angezeigt wird: SideStore öffnen → **My Apps** → **Refresh All**.
  Deine Daten in FitLife bleiben dabei immer erhalten.
- **Limit der kostenlosen Apple-ID:** max. **3 Apps** gleichzeitig. SideStore zählt selbst als eine, FitLife mit Widget zählt als zwei
  → das Limit ist damit genau voll. Weitere Sideload-Apps gehen nur, wenn man eine andere entfernt.
- **Update:** neue `.ipa` genauso in SideStore installieren (über die alte drüber) → Daten bleiben.
- **Was funktioniert:** Widgets, Dynamic Island / Live-Aktivität, Apple Health, Face ID-Sperre, Erinnerungen, Kamera/Barcode.
  Sollte etwas davon nach der Installation nicht gehen, sag Bescheid – dann wird der Build angepasst.
- Tipp: In FitLife unter *Mehr → Daten & Backup* ab und zu ein Backup exportieren (die App erinnert sonntags daran).

---

## So werden die Dateien gebaut (für Claude / zum Nachlesen)

**Android-APK** (lokal, ohne Expo-Konto):

```bash
ANDROID_HOME=/pfad/zum/android-sdk scripts/build-apk.sh
# → dist-apk/FitLife-<version>.apk
```

**iPhone-IPA** (unsigniert, auf GitHub Actions):

- Workflow *„iOS IPA“* (`.github/workflows/ios-ipa.yml`) starten – manuell unter *Actions → iOS IPA → Run workflow* oder per Tag `ios-<version>`.
- Ergebnis: `FitLife-<version>.ipa` als Download im Workflow-Lauf (bzw. als Release bei Tags). SideStore signiert die Datei beim Installieren.

<details>
<summary>Alternative: Expo EAS (mit kostenlosem Expo-Konto, Updates „over the air“)</summary>

```bash
npm install
npx eas-cli@latest login
npx eas-cli@latest init
npx eas-cli@latest update:configure
npm run build:android     # Android: Download-Link
npm run build:ios         # iPhone: nur mit bezahltem Apple-Entwicklerkonto (99 $/Jahr)
npm run update            # Code-Updates ohne Neuinstallation
```

</details>

---

## Nach der Installation einrichten

- **Erinnerungen**: beim ersten Start erlauben. Ruhezeiten: *Mehr → Erinnerungen → Feinschliff*.
- **Apple Health / Health Connect**: *Mehr → Apple Health / Health Connect* → einschalten.
  Android: Falls nötig, „Health Connect“ aus dem Play Store installieren/aktualisieren.
- **Widgets**: Homescreen lange drücken → Widgets → „FitLife“. Was angezeigt wird: *Mehr → Widgets & Live-Anzeige*
  (iPhone: zusätzlich pro Widget per „Widget bearbeiten“).
- **Dynamic Island / Live-Benachrichtigung**: *Mehr → Widgets & Live-Anzeige → Live-Anzeige* einschalten.
- **Aussehen**: *Mehr → Aussehen & Startseite* (Farbe, Schriftgröße, Karten der Startseite sortieren).
- **App-Sperre**: *Mehr → App-Einstellungen → Privatsphäre* (Face ID / Fingerabdruck).
- **Kalorien per Foto (KI)**: *Mehr → KI-Foto-Erkennung* → eigenen Claude-API-Schlüssel von console.anthropic.com eintragen
  (kostet grob 1–3 Cent pro Foto).
