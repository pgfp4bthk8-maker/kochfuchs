# Kochfuchs 🦊

Koch-App für Familien: einfache Rezepte zum Kochen mit Kindern (etwa 8 bis 14 Jahre), Schritt für Schritt erklärt, mit klaren Angaben für Backofen, Herd, Mixer und Co. Gebaut fürs iPad als Web-App vom Home-Bildschirm, läuft aber auch auf Handy und PC.

**Version:** 1.2.0. Was sich in jeder Version geändert hat, steht in [`CHANGELOG.md`](CHANGELOG.md).

## Was die App kann

- **16 fertige Rezepte** in vier Bereichen: Hauptgerichte, Backen & Süßes, Frühstück & Snacks, Gesund & Gemüse.
- **Kochmodus:** ein Schritt pro Seite in großer Schrift mit großen Knöpfen, Wischen zum Blättern. Vorher eine Seite „Bereitlegen“ mit allen Zutaten zum Abhaken.
- **Geräte-Kasten** bei jedem Schritt, z. B. „Backofen · 160 °C Umluft“ oder „Herdplatte · Mittlere Hitze · Stufe 5 von 9“. Die Herdstufen rechnet die App auf euren Herd um.
- **„👋 Mit Erwachsenen“** bei heiklen Schritten (heißes Fett, scharfe Messer, Mixer, kochendes Wasser).
- **Vorlesen:** Ein Knopf liest den Schritt mit der deutschen Stimme des Geräts vor. Nach einer Pause geht es beim richtigen Schritt weiter.
- **Timer** mit Klingelton direkt im Schritt, mehrere gleichzeitig. Der Bildschirm bleibt beim Kochen an.
- **Portionen umrechnen**, Zutaten abhaken, **Einkaufsliste** nach Rezept oder nach Zutat zusammengezählt (auch teilen).
- **Zusammen kochen:** Die App verteilt die Schritte auf die Kinder, passend zum Können. Heiße und scharfe Schritte nur zusammen mit einem Erwachsenen.
- **Kochtagebuch und Abzeichen:** Was ihr schon gekocht habt, wer dabei war und welche Abzeichen ihr damit gesammelt habt.
- **Eigene Rezepte** anlegen, mit Foto von der iPad-Kamera, oder ein fertiges Rezept kopieren und ändern. Gelöschte Rezepte lassen sich zurückholen.
- **Lieblinge** ⭐, Suche nach Rezept oder Zutat, **Küchen-Regeln** für Kinder.
- **Sicherung** als Datei (z. B. in iCloud Drive) und Wiederherstellen.
- Funktioniert **ohne Internet**, ohne Konto, ohne Werbung. Alles bleibt auf dem Gerät.

## Aufs iPad holen

1. In Safari öffnen: **https://pgfp4bthk8-maker.github.io/kochfuchs/**
2. Teilen-Knopf (Quadrat mit Pfeil) → **Zum Home-Bildschirm**.
3. Unter **Mehr** einstellen, bis zu welcher Stufe euer Herd geht und ob ihr mit Umluft backt.

## Lokal testen

Im Projektordner:

```
node tools/server.js
```

Dann im Browser `http://localhost:8011` öffnen. Der Server braucht keine Zusatzpakete und läuft auch mit alten Node-Versionen.

## Technik

Reines HTML, CSS und JavaScript ohne Build-Schritt und ohne fremde Bibliotheken. Eigene Rezepte liegen in IndexedDB im Browser, Einstellungen in localStorage. Ein Service Worker hält die App offline bereit. Die App-Symbole erzeugt `tools/make-icons.py` (Python mit Pillow).

## Rechte und Lizenz

© 2026 pgfp4bthk8-maker. **Alle Rechte vorbehalten.**

Der Code von Kochfuchs liegt öffentlich auf GitHub, damit die App über GitHub Pages kostenlos erreichbar ist. Das ist **keine Open-Source-Lizenz**. Ansehen und die App benutzen ist erlaubt. Kopieren, Verändern, Weitergeben oder Veröffentlichen – ganz oder in Teilen, auch als Grundlage für eine eigene App – nur mit schriftlicher Erlaubnis.

Die Rezepte in der App sind selbst geschrieben.
