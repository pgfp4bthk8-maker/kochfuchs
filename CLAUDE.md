# CLAUDE.md – Übergabe für Claude Code

**Kochfuchs**: Koch-App für Familien mit Kindern (8–14 Jahre), Web-App fürs iPad (Home-Bildschirm). Entstanden am 08.12.2026.
Abgestimmte Pläne: **`docs/plan-kochfuchs.md`**, **`docs/plan-zusammen-kochen.md`**. **Persönliches** steht nur in **`CLAUDE.local.md`** (git-ignoriert).

## Harte Regeln

1. **Keine privaten Daten im Repository** (Repo ist öffentlich für GitHub Pages): keine Namen (auch nicht der Kinder), Mail-Adressen, lokalen Pfade, privaten Familienrezepte. Solches gehört in `CLAUDE.local.md`. Vor jedem Commit den Diff prüfen.
2. **Kein Build-Schritt, keine CDN-Abhängigkeiten.** Reines HTML/CSS/JS mit ES-Modulen (offline!). Node auf dem PC ist Version 6 – Hilfsskripte ohne moderne Node-Funktionen.
3. **Bei jeder neuen Version:** `APP_VERSION` in `js/app.js`, `CACHE` in `sw.js` hochzählen, neue Dateien in `FILES` von `sw.js` eintragen, `CHANGELOG.md` (deutsch, für Nutzer verständlich), Version in `README.md`, Git-Tag `vX.Y.Z`. Commit, Tag und Push nur auf Ansage des Nutzers.
4. **Alte Sicherungen müssen einspielbar bleiben.** `cleanRecipe()` in `js/store.js` liest jedes Feld so, dass es fehlen darf. Bei grundlegenden Änderungen `SCHEMA` hochzählen und beim Einspielen umwandeln.
5. **Nichts unwiderruflich löschen, ohne zu fragen.** Eigene Rezepte gehen erst in den Papierkorb (`deleted`), endgültiges Löschen nur mit `confirm()`. Einspielen einer Sicherung löscht nie.
6. **Texte für Kinder:** Du-Form, kurze Sätze, keine Babysprache. Gefährliche Schritte bekommen `adult` mit Begründung.

## Architektur

| Datei | Inhalt |
|---|---|
| `index.html` | Einstieg, Timer-Leiste `#timers`, `#app`, Tableiste unten, Klingel-Fenster `#ring` |
| `css/app.css` | Aussehen, hell; Farben als CSS-Variablen, Kategorie-Farbe über `.cat-<id>` → `--cat`; schmale Bildschirme unter 760 px |
| `js/app.js` | Hash-Router (`#/`, `#/rezept/:id`, `#/kochen/:id/:n`, `#/einkauf`, `#/neu`, `#/bearbeiten/:id`, `#/kopie/:id`, `#/mehr`, `#/regeln`, `#/kinder`, `#/abzeichen`), alle Ansichten außer dem Formular, Wake Lock, Sicherung erstellen/einspielen. Jede Ansicht liefert `{ acts, keys?, leave? }`; Klicks laufen über `data-act` |
| `js/edit.js` | Formular für eigene Rezepte (neu, bearbeiten, Kopie eines fertigen Rezepts), Entwurf bleibt im Speicher, Foto verkleinern (1200 px, JPEG) |
| `js/kitchen.js` | Kategorien, Geräte mit SVG-Symbolen (`DEVICES`), `deviceInfo()` (Umluft = −20 °C, Herdhitze → Stufe des eigenen Herds über `HEAT`), Mengen runden/anzeigen (`scaleAmount`, `ingText`), Zutatenzeilen einlesen (`parseIng`), Platzhalter `{n}` in Schritten (`stepHtml`, `stepPlain`) |
| `js/recipes.js` | Die 16 fertigen Rezepte; Aufbau oben in der Datei beschrieben |
| `js/store.js` | Einstellungen in `localStorage` (Schlüssel `kochfuchs`), eigene Rezepte in IndexedDB `kochfuchs`/`recipes`, `cleanRecipe()`, Papierkorb, Sicherung (`backupData`, `importBackup`), Erinnerung (`backupDue`) |
| `js/timer.js` | Timer über Endzeitpunkt (überleben Neuladen), Leiste und Klingeln mit Web Audio; `unlockAudio()` beim ersten Fingertipp (iPad) |
| `js/speak.js` | Schritte vorlesen (seit 1.1.0) mit der Web Speech API: `canSpeak()` (nur mit deutscher Stimme, Stimmen laden verzögert → `voiceschanged`), `speak()`, `stopSpeak()`, `speakable()` schreibt Abkürzungen und Zahlen für die Stimme aus („½ TL“ → „einen halben Teelöffel“) |
| `js/team.js` | Zusammen kochen und Abzeichen (seit 1.2.0): `stepLevel()` stuft Schritte ein, `assign()` verteilt sie, `teamOf()`/`setTeam()` laufende Verteilung (12 h), `whoHtml()` „… ist dran“, `BADGES`, `cookedRecipes()`, `newBadges()`, Ansichten `viewKids`, `viewBadges` |
| `sw.js` | Service Worker: App-Dateien offline (nur unter https registriert, also nicht beim lokalen Test) |
| `tools/server.js` | Testserver ohne Zusatzpakete (auch Node 6), Port 8011 |
| `tools/make-icons.py` | Erzeugt `icons/` (Fuchs mit Kochmütze) mit Pillow |

### Datenmodell

```js
// Rezept (fertig oder eigen)
{ id, title, emoji, cat: 'haupt'|'backen'|'fruehstueck'|'gesund', time, level: 1|2|3, servings, yield?: [Einzahl, Mehrzahl], veg,
  intro, ings: [{ a: Zahl|null, u: Einheit, n: Name, p?: Mehrzahl, x?: Hinweis }], tools: [Text],
  steps: [{ t: Text mit {0} {1} …, dev?: { type, temp?, heat?, text? }, timer?: Minuten, tl?: Timername, adult?: Text|true, tip?, lv?: 1|2, same?: true }],
  // nur eigene:
  own: true, photo: 'data:image/jpeg;base64,…' | '', created, updated, deleted: 0|Zeitpunkt }
// Eigene Rezepte haben keine Platzhalter, kein temp/heat (nur dev.text), kein tl/tip/lv/same.

// Einstellungen (localStorage „kochfuchs“)
{ schema: 1, favs: [id], shopping: [{ id, t, from, done, g?: { a, u, n, p?, x? } }], have: { id: [Zutatnummer] }, servings: { id: n },
  herdMax: 3|6|9|12, ovenMode: 'umluft'|'ou', lastBackup, changedAt, snoozeUntil, timers: [{ id, label, end, total, ref: 'rezeptId/schritt' }],
  cooked: { id: [Zeitpunkte] }, cookAt: { id: { n: Schritt, at } }, shopView: 'rezept'|'zutat' }   // seit 1.1.0; cookAt und shopView nicht in der Sicherung
// seit 1.2.0 zusätzlich:
{ kids: [{ id, name, emoji, level: 1|2|3, updated, deleted }], cookedBy: { rezeptId: { Zeitpunkt: [Kind-IDs] } },
  team: { rezeptId: { at, kids, who: [Kind-ID | 'A' (Erwachsener) je Schritt] } }, lastKids: [IDs] }   // team und lastKids nicht in der Sicherung

// Sicherungsdatei kochfuchs-sicherung-JJJJ-MM-TT.json
{ app: 'kochfuchs', schema, version, exported, recipes: [eigene, auch gelöschte], settings: { favs, shopping, herdMax, ovenMode, cooked?, kids?, cookedBy? } }
```

## Fachliches

- **Backofen-Temperaturen** in `recipes.js` immer für Ober-/Unterhitze; Umluft zeigt die App mit 20 °C weniger.
- **Herd:** Rezepte sagen `niedrig`/`mittel`/`mittelhoch`/`hoch`; die Stufe ergibt sich aus `herdMax × Anteil` (gerundet).
- **Mengen runden** beim Umrechnen: g/ml ab 300 auf 10, ab 20 auf 5, darunter ganz; Stück/EL/TL auf halbe (ab 5 ganz), Löffel und Dosen unter 1 auf Viertel; „Prise“ nie umrechnen; unter 1 kg/l in g/ml.
- **Packungen umrechnen (seit 1.1.0):** Eine Klammer, die nur ein Gewicht enthält („400 g“, „etwa 1 kg“), rechnet `scaleNote()` mit – dafür muss die Grundmenge 1 sein. Angebrochene Päckchen Backpulver/Vanillezucker werden zu gestrichenen TL (`PACK_TL`).
- **Einkaufsliste:** `shopIng()` speichert die genaue Menge, `shopText()` rundet erst bei der Anzeige auf ganze Packungen, `mergeShop()` zählt gleiche Zutat mit gleicher Einheit zusammen. Mehrzahlen kennt die App aus dem Feld `p` der fertigen Rezepte. Alte Einträge ohne `g` werden aus dem Text gelesen.
- **Kochtagebuch:** Eintrag nur auf Knopfdruck; ein Eintrag aus den letzten 3 Stunden gilt als „schon eingetragen“.
- **Schritte verteilen (`assign`):** Stufe 3 (`adult` oder heißer Text) nur an das Kind mit der höchsten Stufe, immer „zusammen mit einem Erwachsenen“; nur Anfänger → Erwachsener allein. Stufe 2 (Messer, Herd, Mixer) ab „Geübt“. Stufe 1 an alle, wer am wenigsten hat. Bei Zweifel strenger einstufen.
- **Abzeichen** werden nie gespeichert, sondern immer aus `cooked` und `cookedBy` berechnet. Grenzen in `BADGES` nicht erhöhen, sonst verlieren Kinder ein Abzeichen.
- **Namen der Kinder** nie in Code, Tests oder Beispiele schreiben.
- **Timer:** über 2 Stunden abgelaufene verschwinden still (`STALE`). Solange der Ton gesperrt ist, plant `beep()` nichts ein – sonst kämen alle Töne beim Entsperren auf einmal.
- **Neue fertige Rezepte prüfen:** Jede Zutat sollte in einem Schritt als `{n}` vorkommen, jeder Timer braucht `tl`, heiße oder gefährliche Schritte `adult`. `stepLevel()` je Schritt ansehen und bei Bedarf `lv` setzen; `same`, wenn dasselbe Kind weitermachen muss (rohes Fleisch → Hände waschen). Auch mit halber und anderthalbfacher Menge ansehen (`ingText(g, 0.5)`, `shopText(shopIng(g, 0.5))`) und `speakable(stepPlain(…))` auf übrig gebliebene Abkürzungen prüfen. Prüfen im Browser per Skript über `RECIPES` (siehe Verlauf, Prüfung vom 08.12.2026).
- **Timer auf dem iPad:** Ist die App im Hintergrund oder das iPad gesperrt, klingelt es erst beim Zurückkommen. Deshalb hält Wake Lock den Bildschirm an, solange gekocht wird oder ein Timer läuft.
- **Sicherung auf dem iPad:** über `navigator.share({ files })` („In Dateien sichern“), am PC als Download.

## Testen

- Im Projektordner `node tools/server.js`, dann `http://localhost:8011`. Für Claude Code: `.claude/launch.json` (Name `kochfuchs`).
- iPad quer 1180 × 820, hochkant 820 × 1180, Handy 375 × 812.
- Nach Code-Änderungen die Seite wirklich neu laden (nur den Hash zu wechseln lädt keine neuen Module).
- Der Browser in der Claude-App kann nicht sprechen (jede Ansage endet sofort). Vorlesen dort mit nachgebildetem `speechSynthesis` prüfen, die echte Stimme stumm in Edge.
- Testdaten danach im Testbrowser löschen (`localStorage.clear()`, `indexedDB.deleteDatabase('kochfuchs')`).

## Veröffentlichen (Ablauf für den Nutzer)

- GitHub-Repo: `kochfuchs` (**öffentlich**, nötig für kostenloses GitHub Pages). Der lokale Ordner heißt `kochrezepte-app`, das ist egal.
- Live-App: `https://pgfp4bthk8-maker.github.io/kochfuchs/` (GitHub Pages, Branch `main`, Ordner `/`).

**Erstes Mal** (Repo anlegen und Pages einschalten):

```
cd ~/Projekte/kochrezepte-app
git add .
git commit -m "Kochfuchs 1.0.0: erste Version"
git tag v1.0.0
gh repo create kochfuchs --public --source . --push
git push --tags
gh api -X POST repos/pgfp4bthk8-maker/kochfuchs/pages -f "source[branch]=main" -f "source[path]=/"
```

**Jede weitere Version:**

**Seit 13.12.2026 ist `main` geschützt** (GitHub-Ruleset „main schützen“, ohne Ausnahme): Ein direktes `git push` auf `main` wird abgewiesen. Jede Änderung läuft über einen eigenen Branch und einen Pull Request; der Tag kommt erst nach dem Übernehmen auf den Commit in `main` (beim Übernehmen mit `--rebase` ändert sich die Commit-Kennung). Ein Befehl pro Zeile, `1.x.y` durch die neue Versionsnummer ersetzen.

```
cd ~/Projekte/kochrezepte-app
git switch -c version-1.x.y
git add .
git commit -m "Version 1.x.y: Kurze Beschreibung"
git push -u origin version-1.x.y
gh pr create --fill
gh pr merge --rebase --delete-branch
git switch main
git pull
git tag v1.x.y
git push origin v1.x.y
```

Vor `git add .` prüfen, dass `CLAUDE.local.md` in `.gitignore` steht und keine Sicherungsdatei (`kochfuchs-sicherung-*.json`) im Ordner liegt (ist ebenfalls ausgeschlossen).

## Nachtschicht (seit 13.12.2026)

Eine geplante Cloud-Sitzung arbeitet nachts reihum an dieser und vier weiteren Apps. Anweisung und Plan: `docs/nachtschicht.md` und `docs/plan-nachtschicht.md` im Repo `soultape-stage`. Sie legt Vorschläge als Issues an (Etiketten `nachtschicht` + `fehler`/`bedienung`/`idee`) und baut nur Issues mit dem Etikett `bauen` – auf einem eigenen Branch `nacht/…` mit Pull Request. Übernehmen und Tag setzen nur nach Freigabe des Nutzers. Abgelehnte Vorschläge werden als „not planned“ geschlossen und nicht wieder vorgeschlagen.

**Bewusst zurückgestellt – nicht vorschlagen:**
- (noch nichts)
