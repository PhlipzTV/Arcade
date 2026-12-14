# the ARCADE. – Projektinfos für Claude Code

## Worum geht's
Eine spaßige, begehbare 3D-Website: eine Neon-Arcade-Halle im Browser.
Man läuft mit WASD herum, schaut mit der Maus, und an jedem Automaten startet man mit **E** ein kleines Minispiel.
Vorbild für Stil und Gefühl war „the MUSEUM of flomado.“ (https://flomado--museum.pages.dev): simpler Inhalt, starke Verpackung.

## Über den Nutzer
- Phillip, Hobby-Projekt, Spaß steht im Vordergrund.
- Erklärungen bitte in **einfacher Alltagssprache**, ohne Fachbegriffe (oder sie kurz erklären).
- Er will **mitüberlegen**: bei Entscheidungen kurz Optionen zeigen und fragen, statt alles still durchzuziehen.
- Antworten auf Deutsch.

## Technik
- Reines HTML/CSS/JavaScript, **kein Build-Tool**, kein npm nötig.
- 3D mit **three.js 0.160** über CDN (siehe Importmap in `index.html`).
- Schriften: „Press Start 2P“ (Pixel) und „Inter“ von Google Fonts.
- Highscores in `localStorage` (Schlüssel `arcade-best-<id>`).
- Sounds werden per Web Audio erzeugt (keine Sounddateien).

## Starten
ES-Module funktionieren nicht per Doppelklick auf die Datei. Einen lokalen Server starten, z. B.:
```
npx serve .
```
oder
```
python -m http.server 8000
```
Dann im Browser `http://localhost:3000` bzw. `http://localhost:8000` öffnen.

## Dateien
| Datei | Inhalt |
|---|---|
| `index.html` | Grundgerüst, Startbildschirm, Spiel-Fenster |
| `style.css` | Neon-Look, Startbildschirm, Overlay |
| `main.js` | Start, Automaten bauen, Laufen, Kollision, E-Interaktion (alle Dinge in `ACTIONS`), Tickets & Preise, Party-Modus, Ruhmeshalle füllen |
| `world.js` | Die Welt: helle Fläche + Straße + Autos draußen, Gebäude, Einrichtung, Tanzfläche, Jukebox, Ruhmeshalle, Licht, Stellplätze (`MACHINE_SPOTS`), interaktive Stellen (`spots`), Preisliste (`PRIZES`) |
| `music.js` | Chiptune-Jukebox: Songs werden live per Web Audio erzeugt |
| `machines.js` | Liste aller Automaten (Titel, Farbe, welches Spiel) + `PROP_GAMES` (Greifautomat, Air-Hockey) |
| `games/*.js` | Die Minispiele, eins pro Datei |

## Neues Minispiel hinzufügen
1. Neue Datei `games/<name>.js` mit genau dieser Form:
   ```js
   export function start(canvas, { color, best, sound, tickets }) {
     // canvas: 480x480 Zeichenfläche
     // color: Neonfarbe des Automaten
     // best.get() / best.set(wert): Highscore lesen/speichern
     // sound(freq, dauer, typ, lautstärke): kurzer Piepton
     // tickets(n): schenkt dem Spieler n Tickets (für die Preis-Theke)
     // ... Spiel starten, Tasten-Listener auf window ...
     return () => { /* alles aufräumen: Timer stoppen, Listener entfernen */ };
   }
   ```
2. In `machines.js` beim passenden Eintrag `load: () => import('./games/<name>.js')` setzen.
3. Texte auf dem Spielbildschirm in Englisch/Großbuchstaben halten (die Pixelschrift hat keine Umlaute).
4. **Esc** ist reserviert (schließt das Spiel). Leertaste/Enter = Start/Neustart.
5. Auf dem Handy wird Tippen zur Leertaste und Wischen zu Pfeiltasten – ein Spiel, das nur diese Tasten braucht, läuft also automatisch auch auf dem Handy.
   Außerdem gibt es im Spiel-Fenster ein Steuerkreuz + A-Knopf (schickt Pfeiltasten/Leertaste, gedrückt halten geht auch).

## Handy & Tablet
- Erkennung: `TOUCH` in `main.js` (Touchscreen ohne feine Maus). Body bekommt die Klasse `touch`.
- Laufen: linke Hälfte ziehen (Joystick), rechte Hälfte wischen (umsehen), Schild antippen (benutzen).
- Leistung: keine Kantenglättung, Auflösung max. 1,5-fach und passt sich automatisch an (`adaptQuality`), Halle steht still, solange ein Spiel offen ist, keine Unschärfe-Effekte.
- Blickwinkel passt sich dem Format an (`fitCamera`), damit man hochkant genug sieht.
- Vollbild beim Eintreten (Android/iPad); „Zum Home-Bildschirm“ startet als App (`manifest.json`, `icon.png`).

## Geheimnisse (nicht verraten, wenn Phillip es selbst rausfinden will)
- Code `↑↑↓↓←→←→` + Start am **???**-Automaten (oder `↑↑↓↓←→←→ B A` direkt in der Halle) = **PARTY MODE** (45 s Regenbogen-Licht, Musik, Konfetti). Beim ersten Mal +100 Tickets.
- Hinweis hängt als Kritzelei an der Rückwand neben dem ???-Automaten.

## Ideen-Liste (noch offen)
- [ ] PONG gegen Computer
- [ ] BREAKOUT
- [ ] SPACE (kleiner Space-Shooter)
- [ ] MEMORY
- [ ] WHACK (Maulwurf hauen)
- [x] ??? Geheimautomat – Code-Eingabe schaltet den Party-Modus frei
- [x] Hintergrundmusik: Jukebox mit 3 Chiptune-Songs (E = nächster Song / aus)
- [x] CLAW (Greifautomat) und AIR HOCKEY spielbar
- [x] Tickets & Preise: Spiele schenken Tickets, Preis-Theke tauscht sie ein
- [ ] Karte (Taste M) wie beim flomado-Museum
- [x] Gesamt-Highscore-Tafel an der Wand (HALL OF FAME)
- [x] Tanzfläche, Türglocke, Klingel, Snacks, flackerndes OPEN-Schild, Autos
- [ ] Ideen für später: gewonnene Preise im eigenen Regal ausstellen, Fotoautomat, Karte, Hupe bei Autos
- [x] Deko: Empfang mit Preistafel, Ticket-Automat, Preis-Theke, Greifautomat, Air-Hockey, Chill-Ecke, Snack-/Getränkeautomat
- [ ] Stores draußen (Platz ist da: helle Fläche rund ums Gebäude, Straße davor)
- [x] Handy-Steuerung: links ziehen = Joystick, rechts wischen = umsehen, Schild antippen = spielen; in Spielen Tippen = Leertaste, Wischen = Pfeiltaste
- [ ] Veröffentlichen über Cloudflare Pages

## Veröffentlichen
Cloudflare Pages (kostenlos): Ordner hochladen oder GitHub-Repo verbinden, kein Build-Befehl, Ausgabeordner = `/`.
