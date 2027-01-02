# Plan: Kochfuchs – Koch-App für die Familie

Abgestimmt am 08.12.2026 im Interview vor dem Bau.

**Ziel:** Eine iPad-Web-App, die eine Familie mit Kindern (8–14 Jahre) Schritt für Schritt durch einfache Rezepte führt – mit klaren Anweisungen für Backofen, Herd und Mixer.

## Entscheidungen

- **Name:** Kochfuchs 🦊
- **Rezepte:** 16 fertige Rezepte aus vier Bereichen (Hauptgerichte, Backen & Süßes, Frühstück & Snacks, Gesund & Gemüse), dazu eigene Rezepte (anlegen, bearbeiten, löschen mit Zurückholen).
- **Texte:** kurz und klar für 8- bis 14-Jährige. Heikle Schritte (Messer bei harten Sachen, heißes Fett, Mixer, kochendes Wasser, heißes Blech) bekommen den Hinweis „👋 Mit Erwachsenen“.
- **Kochmodus:** ein Schritt pro Seite, großer Weiter-Knopf, Geräte-Kasten mit Einstellung (z. B. „Backofen · 160 °C Umluft“, „Herdplatte · Mittlere Hitze · Stufe 5 von 9“), Timer mit Klingelton, Bildschirm bleibt an.
- **Weitere Helfer:** Portionen umrechnen, Zutaten abhaken, Einkaufsliste.
- **Gerät:** iPad als Web-App vom Home-Bildschirm, hoch und quer, große Knöpfe.
- **Bilder:** Emojis für die fertigen Rezepte, eigene Fotos (iPad-Kamera, automatisch verkleinert) für eigene Rezepte.
- **Speichern:** im Browser (IndexedDB für Rezepte und Fotos, localStorage für Einstellungen). Sicherungsdatei für iCloud Drive, Wiederherstellen, Erinnerung ans Sichern.
- **Aussehen:** hell und fröhlich, Farbe je Kategorie.
- **Technik:** reines HTML/CSS/JavaScript ohne Build-Schritt; offline per Service Worker.
- **Veröffentlichung:** GitHub Pages, öffentliches Repo, keine privaten Daten.

## Bewusst später oder gar nicht

- Abgleich zwischen mehreren Geräten (Online-Sync)
- Dunkelmodus
- Fotos für die fertigen Rezepte
- ~~Schritte vorlesen (Sprachausgabe)~~ – seit 1.1.0 eingebaut

## Annahmen (vorläufig)

- Offline-Betrieb: ja.
- Repo-Name `kochfuchs` (lokaler Ordner heißt anders, das ist egal).
- Mengen in g, ml, EL, TL, Stück.
- Erinnerung ans Sichern: sofort nach der ersten Änderung, wenn noch nie gesichert wurde, sonst nach 14 Tagen mit ungesicherten Änderungen.
- Herdstufen sind von Herd zu Herd verschieden: Die App rechnet die Hitze auf die Stufen des eigenen Herds um (Einstellung unter „Mehr“).
- Backofen: Rezepte stehen mit Ober-/Unterhitze, die App zeigt wahlweise Umluft (20 °C weniger).
