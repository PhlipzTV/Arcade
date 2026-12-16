# NEON ALLEY – Projektinfos für Claude Code

## Worum geht's
Eine spaßige, begehbare 3D-Website: **NEON ALLEY** – eine Neon-Arcade-Halle mit kleiner Stadt im Browser (früher „the ARCADE.“).
Man läuft in **Third Person** (Kamera hinter der eigenen Figur) mit WASD herum, schaut mit der Maus, und an jedem Automaten startet man mit **E** ein kleines Minispiel.
Vorbild für Stil und Gefühl war „the MUSEUM of flomado.“ (https://flomado--museum.pages.dev): simpler Inhalt, starke Verpackung.

## Über den Nutzer
- Phillip, Hobby-Projekt, Spaß steht im Vordergrund.
- Erklärungen bitte in **einfacher Alltagssprache**, ohne Fachbegriffe (oder sie kurz erklären).
- Er will **mitüberlegen**: bei Entscheidungen kurz Optionen zeigen und fragen, statt alles still durchzuziehen.
- Antworten auf Deutsch.

## Technik
- Reines HTML/CSS/JavaScript, **kein Build-Tool**, kein npm nötig.
- 3D mit **three.js 0.160** über CDN (siehe Importmap in `index.html`).
- Schriften (Google Fonts): **Orbitron** (Schilder, Überschriften), **Rajdhani** (Bedienoberfläche, Tafeln), „Press Start 2P“ nur noch auf Automaten-Bildschirmen und in Minispielen, „Inter“ als Ersatz.
- **Stil ab jetzt (überall):** realistischer Stadt-Look aus `townlook.js` – echte Oberflächen (Backstein, Putz, Stein, Holzdielen, Fliesen), 3D-Fassaden mit Fenstern an allen Seiten (`dressWall`), echte Autos (`car`), Läden + Wohnung innen mit Holz/Putz (`roomMat`, `tbox`). Die Halle ist außen ein Backsteinbau mit Neon (darf herausstechen), **innen bleibt sie Retro-Arcade**.
- Bedienoberfläche: Look „Cyberpunk-Nacht“ (Design 2.0): dunkle Flächen, wenige kräftige Neonfarben (Pink `#ff2d95`, Cyan, Violett `#8a3dff`, Amber `#ffc23d`, Mint `#2dffc4`), keine Emojis in der Oberfläche (`toast()` filtert sie raus), schmale Text-Chips oben statt bunter Kästen.
- Kein Sprinten (Shift macht nichts), Grundtempo `SPEED = 4.2`. Schneller: Kaffee/Milchshake (×1,5), Rollschuhe (×1,15), **Hoverboard** (×1,8).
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
| `main.js` | Start, Automaten bauen (freie Plätze bekommen Zweit-Automaten, `EXTRA_COPIES`), Laufen, Kollision, E-Interaktion (alle Dinge in `ACTIONS`), Fotoautomat, Tickets & Preise, Party-Modus, Ruhmeshalle füllen |
| `world.js` | Die Halle: Gebäude, Einrichtung, Tanzfläche + Discokugel, Jukebox, Flipper, Basketball, Fotoautomat, Pflanzen, Ruhmeshalle, Licht, Stellplätze (`MACHINE_SPOTS`), interaktive Stellen (`spots`), Effekte für main.js (`fx`), Preisliste (`PRIZES`) |
| `town.js` | Die Stadt draußen bei Nacht: begehbare Läden rund um einen **Platz mit Brunnen** gegenüber der Arcade (`layout` in `buildTown`: Laden, Vorderseite x/z, Blickrichtung), `buildShop(…, fx, fz, nx, nz)` kann in alle 4 Richtungen schauen, Bowling, Parkplatz, 2 Wohnhäuser, Laternen, Bäume, Bänke, Zebrastreifen, Lieferziele (`targets`), Münz-Plätze |
| `shops.js` | Welche Läden es gibt und was man dort kaufen kann (Preis + Wirkung), `isOnce` = für immer behalten |
| `avatar.js` | Figuren mit echten Proportionen (Glieder als Kapseln, Oberkörper gedrechselt, Gelenke für Arme/Beine/Kopf; Pony + Haar-Kappe fallen unter Mützen weg): `buildAvatar(look)`, `dressAvatar(figur, outfit)`, `animateAvatar(figur, phase, stärke)` = Laufen, `drawAvatar(...)` = flache Figur für den ARCADE PASS. Benutzt für dich selbst, Verkäufer und Schaufensterpuppen |
| `map.js` | Karte (Taste M / Karten-Knopf): Halle, Läden, Münzen, Pizza-Ziel, Pfeil = du |
| `admin.js` | Admin-Menü (Strg+Shift+A, `#admin` in der Adresse, Handy: 5× aufs Logo tippen) mit PIN |
| `money.js` | Münzen zum Aufsammeln (wachsen nach), Leuchtstrahl fürs Pizza-Ausliefern, Glüh-Effekt |
| `bake.js` | **Leistung**: klebt nach dem Aufbau alle Teile, die sich nie bewegen, zu wenigen großen Teilen zusammen (pro Material + 36-m-Gegend) und gibt einfarbigen Flächen eine feste Schattierung. Was sich bewegt, wird per Probe-Abspielen erkannt. Von Hand schützen: `obj.userData.dynamic = true`, `mat.userData.live = true` (Material ändert sich später); Figuren (`userData.rig`) bleiben einzeln, außer `userData.bakeable` (Verkäufer). Matte Lambert-Flächen (Stadt-Wände, Boden-Teile, Bäume) bekommen Himmel + Mond fest eingerechnet und werden MeshBasic → echte Lampen wirken dort nicht. |
| `portal.js` | **Leistung**: Blick durch die Tür – von drinnen wird draußen nur gemalt, was durch die Eingangstür passt (und umgekehrt). Versteckt über `layers`, nicht über `visible`. `bake.js` hält dafür drinnen/draußen/Wand getrennt (`split`) |
| `items3d.js` | `itemModel(artikel)`: echte kleine 3D-Modelle für alle Artikel (Essen, Spielzeug, Comics, Platten, Klamotten, Preise, geheime Preise) – benutzt in Läden-Regalen, Preis-Theke, Greifautomat, Wohnungs-Regal und im Schau-Regal |
| `showcase.js` | **Schau-Regal**: eigener kleiner 3D-Raum mit Sockeln; ◀ ▶ / A D / Wischen fährt von Artikel zu Artikel, Leertaste/Knopf = kaufen/anziehen. Klamotten an einer Puppe zum Anprobieren. Benutzt für alle Läden, Preis-Theke, Kleiderschrank, Regal „MY PRIZES“ |
| `townlook.js` | **Stadt-Look draußen** (aus `prototyp/platz-nacht.html` übernommen): selbst gemalte Oberflächen (Backstein, Putz, Stein, Schiefer, Steinplatten, Asphalt), `shopFacade()` = echte 3D-Fassade mit tiefen Fenstern, Gesimsen, Schaufenstern aus Glas, Markise und Neonschild (Tür bleibt offen = begehbar), verzweigte Bäume (Blätter je Gegend in einem Teil, `finishLeaves`), Gusseisen-Laternen mit weichem Lichtkegel, Parkbank, Poller, Stein-Brunnen mit Wasser + Sprühnebel, Himmel mit Farbverlauf (wandert mit der Kamera), `car()` (Autos, `CAR_COLORS`), `planterBox()`, `roomMat(art, farbe)` + `tbox()` (Innenräume: Dielen, Fliesen, Holz, Putz in echter Größe), `dressWall()` (Fenster + Gesimse an Seiten-/Rückwänden). `initLook(renderer)` zuerst aufrufen. `LITE` = Handy/Tablet: kleinere Bilder, einfacheres Material, weniger Blätter. Wie jeder Laden aussieht: `STYLE` oben in town.js |
| `prototyp/platz-nacht.html` | Eigenständige Test-Szene vom Platz (Stimmungen Klar/Abend/Regen, Glow) – Vorlage für den Stadt-Look |
| `build.js` | Kleine Bau-Helfer (Kasten, Zylinder, Leuchtschrift, Bild) + Ersatz für alte Browser (`roundRect`), benutzt von world.js und town.js |
| `music.js` | Chiptune-Jukebox: Songs werden live per Web Audio erzeugt (3 Songs gesperrt – Schallplatten im VINYL-Laden) |
| `machines.js` | Liste aller Automaten (Titel, Farbe, welches Spiel) + `PROP_GAMES` (Greifautomat, Air-Hockey) |
| `games/*.js` | Die Minispiele, eins pro Datei (`bowling.js` = Bowling-Bahn draußen) |
| `net.js` | **Online-Lobby** (Spiel-Seite): andere Spieler als Figuren mit Namensschild, weiches Hinterherziehen, Chat (Enter/T, Handy: Sprechblasen-Knopf), Emotes (Tasten 1–6: HI, TANZ, JUMP, ♥, HAHA, GG), Sprechblasen über den Köpfen. `LOBBY_URL` oben in der Datei = Server-Adresse (leer = Online aus, Felder bleiben versteckt). Zum Testen: `?lobby=ws://localhost:8787/ws` an die Adresse hängen |
| `server/lobby.js` + `server/wrangler.toml` | **Lobby-Server** bei Cloudflare (Worker `neon-alley-lobby` + Durable Object `Lobby`, ein Objekt pro Raum). Reicht nur Name, Outfit, Hoverboard, Position, Chat und Emotes weiter – Münzen/Tickets bleiben lokal. Max. 16 pro Raum, Namen ≤ 16 Zeichen, Chat ≤ 80, Spam-Bremse. Lokal testen: `cd server && npx wrangler dev`; hochladen: `npx wrangler deploy` |

## Neues Minispiel hinzufügen
1. Neue Datei `games/<name>.js` mit genau dieser Form:
   ```js
   export function start(canvas, { color, best, sound, tickets }) {
     // canvas: 480x480 Zeichenfläche
     // color: Neonfarbe des Automaten
     // best.get() / best.set(wert): Highscore lesen/speichern
     // sound(freq, dauer, typ, lautstärke): kurzer Piepton
     // tickets(n): schenkt dem Spieler n Tickets (für die Preis-Theke)
     // pay(): vor JEDER neuen Runde aufrufen – false = keine Münzen, Runde nicht starten
     //        (bei Spielen mit cost: 0 ist pay undefined, also: if (pay && !pay()) return;)
     // earn(n): zahlt n Münzen aus (für Jobs wie das Spülen)
     // ... Spiel starten, Tasten-Listener auf window ...
     return () => { /* alles aufräumen: Timer stoppen, Listener entfernen */ };
   }
   ```
2. In `machines.js` beim passenden Eintrag `load: () => import('./games/<name>.js')` setzen.
3. Texte auf dem Spielbildschirm in Englisch/Großbuchstaben halten (die Pixelschrift hat keine Umlaute).
4. **Esc** ist reserviert (schließt das Spiel). Leertaste/Enter = Start/Neustart.
5. Auf dem Handy wird Tippen zur Leertaste und Wischen zu Pfeiltasten – ein Spiel, das nur diese Tasten braucht, läuft also automatisch auch auf dem Handy.
   Außerdem gibt es im Spiel-Fenster ein Steuerkreuz + A-Knopf (schickt Pfeiltasten/Leertaste, gedrückt halten geht auch).

## Geld (Münzen 🪙)
- Start mit 10 Münzen (`arcade-coins`). Automaten kosten 1 pro Runde, CLAW + AIR HOCKEY 2, Flipper + Basketball 1, ??? gratis (`cost` in machines.js).
- Geld verdienen: Münzen liegen verteilt (ca. 16 Stück: Stadt, jeder 3. Laden, 2 in der Halle) und wachsen erst nach 3–5 Min. nach · Pizza-Job bei PIZZA (Lichtstrahl zeigt das Ziel, Lohn nach Strecke + Restzeit) · Teller spülen im DINER (`games/dishes.js`, 1 Münze pro Teller) · Sofa in der Chill-Ecke durchsuchen (alle 90 s).
- **THREADS** (Klamotten, links am Platz): Mütze, Brille, Oberteil, Schuhe – einmal gekauft = für immer (`arcade-items`), nochmal auswählen = an/aus (`arcade-outfit`). Puppe „YOUR LOOK“ im Laden trägt dein Outfit. Rollschuhe = 15 % schneller.
- **SUITS** (links am Platz, hinter THREADS): 5 Anzüge (mit passender Hose, Krawatte/Fliege), Zylinder, Monokel, Lackschuhe. Anzug = Oberteil-Platz.
- **Kleiderschrank**: Taste I (Handy: Kleiderbügel-Knopf) – alle gekauften Klamotten im Schau-Regal an-/ausziehen, „ALLES AUSZIEHEN“.
- **GADGETS** (rechts an der Straße): ARCADE PASS (Taste P / Ausweis-Knopf → `games/status.js`: Rang, Statistik, Highscores, Sachen), Münz-Magnet (sammelt aus 2 m ein) und **HOVERBOARD** (100 Münzen, `effect: 'hover'`): Taste H bzw. Board-Knopf auf dem Handy = auf-/absteigen (`setHover`, gespeichert in `arcade-hover`), schwebt, ×1,8 Tempo. Statistik steht in `arcade-stats`.
- Läden-Anordnung: Platz gegenüber der Arcade – hinten PIZZA, DINER (genau gegenüber der Hallentür), ICE CREAM; links THREADS + SUITS, rechts TOYS + COMICS (schauen zum Platz); an der Straße daneben DONUTS, VINYL (links) und GADGETS (rechts). HOUSE 7 bei x = −35, HOUSE 12 bei x = 41.
- Läden: an der Theke E → Schau-Regal (`openShop` in main.js → `showcase.js`), man sieht jeden Artikel vorher in 3D. `games/shop.js` gibt es nicht mehr. Wirkungen: Kaffee/Milchshake = schneller laufen, Glücks-Donut = doppelte Tickets, Regenbogen-Eis = Mini-Party, Party-Pizza = Tickets, Schallplatten = neue Jukebox-Songs, Comics/Spielzeug = Sammlung (`arcade-items`, steht in der HALL OF FAME).

## Third Person (main.js)
- `P` = wo du stehst (Augenhöhe 1,7). `aim` = unsichtbarer Blick-Punkt, den die Maus dreht (PointerLockControls hängt an `aim`, nicht an der Kamera).
- `hero` = deine 3D-Figur, dreht sich in Laufrichtung, Laufanimation über `animateAvatar`.
- `placeCamera()`: Kamera schräg hinter der Schulter (bis 3,2 m), rückt näher ran, wenn eine Wand im Weg ist (sanft, nicht schlagartig); ganz nah wird die Figur ausgeblendet. Nur `camSolids` halten die Kamera auf – dünne Hindernisse (Laternenmast, Poller, < 0,6 m) nicht. Höchste Kamera-Höhe: `world.camCeiling(P)` (Halle 5,6, Laden/Wohnung 2,85, draußen 4,2).
- Unsichtbare Hindernis-Kästen (`blocker` in town.js) haben eine echte Höhe (Baum-Zaun 0,5 m, Brunnen-Rand 0,6 m …), damit die Kamera nicht an Luft stößt.
- **Esc** in einem Spiel/Laden/Schau-Regal schließt es und zeigt nur „Klicken zum Weiterlaufen“ (`showResumeHint`), nicht den Startbildschirm. Der Browser erlaubt das Maus-Fangen nach Esc erst nach einem Klick.

## Wohnung, Tagesbonus, Bowling
- **HOUSE 7** (links draußen, neben der Bowling-Halle) kann man für 60 Münzen kaufen (`HOME_PRICE`, gehört dann zu `arcade-items` als `home`). Drinnen: Kleiderschrank, Regal mit deinen Preisen („MY PRIZES“), Bett (alle 5 Min. → neue Münzen überall, `arcade-sleep`), Fernseher. Gebaut in `buildApartment` (world.js), Haus in `buildHouse(..., open=true)` (town.js).
- **Tägliche Belohnung** (`dailyReward` in main.js, `arcade-daily`): Tag 1 = 5 Münzen, jeder Tag am Stück +3, höchstens 25. Tag verpasst = zurück auf Tag 1.
- **BOWLING** an der Bowling-Tür: 5 Durchgänge à 2 Würfe, 2 Münzen pro Runde (`PROP_GAMES.bowling`).

## Preis-Theke & geheime Preise
- Preise (`PRIZES` in world.js): NEON KEYCHAIN 10, CHROME DICE 40, CYBER FIGURE 80, RETRO HANDHELD 200, NEON KATANA 500 Tickets. Alte Preis-Namen werden beim Laden umbenannt (`OLD_PRIZE_NAMES`).
- Geheime Preise (`SECRET_PRIZES`): im Regal nur schwarzer Umriss + „???“, jeweils nur einmal. Freischalten (siehe `check`): GOLDEN TOKEN = Party-Modus gefunden · HOLO CARD = 5 Tage Tagesbonus am Stück · COURIER JACKET = 10 Pizzen ausgeliefert · BOWLING TROPHY = 80+ Punkte beim Bowling · NEON DIAMOND = insgesamt 500 Münzen verdient. Danach kann man sie für Tickets eintauschen.

## Automaten
- Gehäuse = ausgeschnittenes Seitenprofil (`CAB_PROFILE` in main.js, Breite `CAB_W`), Bildschirm sitzt genau in der schrägen Fläche, Bedienfeld mit Stick + Knöpfen, Münztür, Leuchtkanten. Bildschirm-Bild: `screenTexture`, Schild oben: `marqueeTexture`.

## Admin-Menü (admin.js)
- Öffnen: Strg+Shift+A · Adresse mit `#admin` · Handy: 5× schnell auf „NEON ALLEY“ im Startbildschirm. Start-PIN **2580** (im Menü änderbar, gespeichert in `arcade-admin-pin`).
- Kann: Münzen/Tickets geben, Gratis spielen, Turbo, alles freischalten, Party, Status ansehen, Teleport, Spielstand löschen.
- Gilt nur für den Browser, in dem man es benutzt (kein Server). Kein echter Schutz – wer sich auskennt, kann im Browser sowieso alles ändern.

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
- [x] PONG gegen Computer (erster bis 7)
- [x] BREAKOUT (Level, Steine mit 2 Leben)
- [x] SPACE (Drohnen-Schwärme, Dauerfeuer)
- [x] MEMORY (8 Paare, Bestwert = wenigste Züge)
- [x] WHACK (30 s, Gold-Maulwurf +3, Bombe −2)
- [x] Halle voll: Discokugel, 3 Flipper, 2 Basketball-Automaten, Fotoautomat (lädt ein echtes Foto herunter), Pflanzen, Zweit-Automaten
- [x] Draußen: Ladenzeile gegenüber, Bowling, Parkplatz, Laternen, Bäume, Bänke, Zebrastreifen
- [x] ??? Geheimautomat – Code-Eingabe schaltet den Party-Modus frei
- [x] Hintergrundmusik: Jukebox mit 3 Chiptune-Songs (E = nächster Song / aus)
- [x] CLAW (Greifautomat) und AIR HOCKEY spielbar
- [x] Tickets & Preise: Spiele schenken Tickets, Preis-Theke tauscht sie ein
- [x] Karte (Taste M) wie beim flomado-Museum
- [x] Gesamt-Highscore-Tafel an der Wand (HALL OF FAME)
- [x] Tanzfläche, Türglocke, Klingel, Snacks, flackerndes OPEN-Schild, Autos
- [x] Third Person + echtere Figuren, eigene Wohnung mit Preis-Regal, Tagesbonus, Bowling spielbar
- [ ] Ideen für später: Hupe bei Autos, gemeinsame Bestenliste für alle Besucher (braucht Online-Datenbank)
- [x] Deko: Empfang mit Preistafel, Ticket-Automat, Preis-Theke, Greifautomat, Air-Hockey, Chill-Ecke, Snack-/Getränkeautomat
- [x] Nacht, begehbare Läden mit Einkauf, Münzen + Jobs (Pizza ausliefern, Spülen)
- [x] Handy-Steuerung: links ziehen = Joystick, rechts wischen = umsehen, Schild antippen = spielen; in Spielen Tippen = Leertaste, Wischen = Pfeiltaste
- [x] Klamottenladen (für immer behalten), ARCADE PASS mit Status, Münz-Magnet, Admin-Menü
- [x] Name NEON ALLEY, SUITS-Laden, Kleiderschrank (Taste I), weniger Münzen
- [x] Halle „arcadiger“: Schwarzlicht-Teppich, Lauflichter um Schild + Tür, Neonröhren an der Decke, INSERT COIN / PRESS START / HI-SCORE (`buildArcadeVibe` in world.js)
- [x] Design 2.0 (Cyberpunk-Nacht), neue Automaten, Schau-Regal zum Ansehen vor dem Kauf, geheime Preise, 3D-Modelle statt flacher Bilder, Verkleben für mehr Tempo (Halle ca. 560 statt 1200 Zeichen-Aufträge), Sprinten entfernt
- [x] Online auf GitHub Pages: https://phlipztv.github.io/Arcade/
- [x] Neue Spielfigur (runde Glieder ohne Kugel-Gelenke, Schultern, Augen mit Iris, Haare mit Pony, Sneaker), Stadt als Platz statt langer Straße, Hoverboard, langsameres Grundtempo
- [x] Natürlicheres Licht (weiche Lichtkegel/-flecken an Laternen und Ladentüren, neutrales Mondlicht); Haare: unter Cap/Mütze nur Hinterkopf, unter Zylinder/Krone/Kochmütze bleiben die Haare
- [x] Online-Lobby gebaut (net.js + server/) – öffentlicher Raum „main“ oder eigener Raum-Code auf dem Startbildschirm. Muss noch zu Cloudflare hochgeladen und `LOBBY_URL` eingetragen werden
- [ ] Gemeinsame Bestenliste (könnte im selben Cloudflare-Server laufen)
- [x] Bugfix-Runde: CLAW zog jede Sekunde Münzen ab, Pause-Knopf auf dem Handy nicht antippbar, Spül-Job blitzte kurz die Pause auf
- [x] Neuer Stadt-Look draußen (townlook.js): echte 3D-Fassaden, Steinplatten, Asphalt mit Bordstein, Bäume mit Ästen, Gusseisen-Laternen, Stein-Brunnen, Himmel mit Verlauf; Häuser + Bowling passend; Halle innen bleibt Neon
- [x] Licht in den Läden: wärmere, hellere Raumfarben, runde Deckenlampen mit Lichtschein am Boden, EINE echte Lampe springt in den Laden, in dem man gerade ist (`shopLight` in town.js)
- [x] Tempo-Runde nach dem Stadt-Look: Licht-Zonen (Hallen-Lampen nur in der Halle, sonst EINE Laden- bzw. Wohnungs-Lampe, `setLightZone` in world.js, Shader werden vorab mit `prewarm` vorbereitet), Lambert statt Standard für große matte Flächen, Licht fest eingerechnet (bake.js), Blick-durch-die-Tür (portal.js), Boden zuletzt malen (`renderOrder`), Blätter je Gegend, weniger Anisotropie. Im Test etwa 2–2,5× schneller
- [x] Kamera springt nicht mehr an unsichtbaren Kisten (Bäume, Laternen, Brunnen, Poller), Esc wirft nicht mehr aus dem Spiel
- [x] Neuer Stil auf die ganze Welt: Halle außen Backstein (Sockel, Pfeiler, Gesims, Fenster, Neon bleibt, `buildHallShell`), Seitenwände von Läden/Häusern/Bowling mit Fenstern, echte Autos, Stein-Pflanzkübel, Läden + Wohnung innen mit Dielen/Fliesen, Holzvertäfelung und Holzmöbeln; Halle innen bleibt Retro
- [x] Spiel startet wieder in älteren Browsern (fehlendes `roundRect` nachgebaut), ehrliche Fehlermeldung statt „kein 3D“
- [ ] Idee: Stimmungen aus dem Prototyp ins Spiel (Regen mit nassem Boden, warmer Abend)

## Veröffentlichen
Cloudflare Pages (kostenlos): Ordner hochladen oder GitHub-Repo verbinden, kein Build-Befehl, Ausgabeordner = `/`.
