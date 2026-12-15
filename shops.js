// Die Läden draußen und was man dort kaufen kann.
// town.js baut die Häuser daraus, main.js kümmert sich ums Bezahlen und die Wirkung.
//
// Felder eines Artikels:
//   id     – eindeutiger Name (gekaufte Sammel-Sachen werden darunter gespeichert)
//   name   – steht auf der Speisekarte (Englisch, Großbuchstaben – Pixelschrift)
//   price  – kostet so viele Münzen (0 = gratis, z. B. Jobs)
//   desc   – kurze Erklärung (Englisch)
//   effect – was passiert:
//     'food'     nur lecker (Spruch + Geräusch)
//     'speed'    schneller laufen für `secs` Sekunden
//     'lucky'    doppelte Tickets für die nächsten `games` Spiele
//     'party'    Mini-Party (Regenbogen-Licht) für `secs` Sekunden
//     'tickets'  gibt `value` Tickets
//     'collect'  Sammel-Stück – kann man nur einmal kaufen
//     'song'     Schallplatte: schaltet den Song `song` in der Jukebox frei (nur einmal)
//     'job'      startet einen Job (`job`: 'pizza' = ausliefern, 'dishes' = Spülen-Minispiel)
//     'wear'     Klamotte für Körperteil `slot` ('hat' | 'glasses' | 'top' | 'shoes') – behält man für immer,
//                nochmal auswählen = an-/ausziehen. `color` = Farbe, `look` = wie sie aussieht (avatar.js)
//     'pass'     ARCADE PASS: Taste P (Handy: 🪪-Knopf) zeigt deinen Status – behält man für immer
//     'magnet'   Münz-Magnet: sammelt Münzen aus 2 m Entfernung ein – behält man für immer
//
// Sachen, die man nur einmal kauft und dann für immer hat:
export const ONCE = ['collect', 'song', 'wear', 'pass', 'magnet'];
export const isOnce = (it) => ONCE.includes(it.effect);

export const SHOPS = [
  {
    name: 'SUITS', sign: '#ffd23f', wall: '#e6dccb', trim: '#3a2e22', awning: ['#14110d', '#ffd23f'], w: 9, h: 10, goods: 'suits',
    floor: ['#2a2420', '#3a322c'], keeper: { shirt: '#14110d', hat: 'tophat' },
    items: [
      { id: 'suit-black', name: 'BLACK TUXEDO', price: 40, desc: 'SUIT - WITH BOW TIE', effect: 'wear', slot: 'top', look: 'suit', color: '#16161c', pants: '#16161c', tie: '#111111', bow: true },
      { id: 'suit-white', name: 'WHITE SUIT', price: 45, desc: 'SUIT - FRESH & CLEAN', effect: 'wear', slot: 'top', look: 'suit', color: '#f2f2f2', pants: '#e6e6e6', tie: '#ff2bd6' },
      { id: 'suit-neon', name: 'NEON SUIT', price: 55, desc: 'SUIT - PINK POWER', effect: 'wear', slot: 'top', look: 'suit', color: '#ff2bd6', pants: '#c41fa6', tie: '#00e5ff' },
      { id: 'suit-blue', name: 'MIDNIGHT SUIT', price: 50, desc: 'SUIT - DARK BLUE', effect: 'wear', slot: 'top', look: 'suit', color: '#1c2a5a', pants: '#1c2a5a', tie: '#ffd23f' },
      { id: 'suit-gold', name: 'GOLD SUIT', price: 120, desc: 'SUIT - SHOWSTOPPER!', effect: 'wear', slot: 'top', look: 'suit', color: '#ffd23f', pants: '#d9a400', tie: '#16161c', bow: true },
      { id: 'wear-tophat', name: 'TOP HAT', price: 20, desc: 'HAT - VERY FANCY', effect: 'wear', slot: 'hat', look: 'tophat', color: '#16161c' },
      { id: 'wear-monocle', name: 'MONOCLE', price: 12, desc: 'GLASSES - INDEED.', effect: 'wear', slot: 'glasses', look: 'monocle', color: '#ffd23f' },
      { id: 'wear-loafers', name: 'SHINY LOAFERS', price: 15, desc: 'SHOES - SO SHINY', effect: 'wear', slot: 'shoes', look: 'loafers', color: '#16161c' },
    ],
  },
  {
    name: 'THREADS', sign: '#ff4fa3', wall: '#e9d4f7', trim: '#7a3f9a', awning: ['#2a1238', '#ff4fa3'], w: 9, h: 8, goods: 'clothes',
    floor: ['#f6eefc', '#d9c4ec'], keeper: { shirt: '#2a1238', hat: 'beanie' },
    items: [
      { id: 'wear-cap', name: 'NEON CAP', price: 8, desc: 'HAT - FITS EVERY HEAD', effect: 'wear', slot: 'hat', look: 'cap', color: '#ff2bd6' },
      { id: 'wear-beanie', name: 'COZY BEANIE', price: 10, desc: 'HAT - WARM & COOL', effect: 'wear', slot: 'hat', look: 'beanie', color: '#00e5ff' },
      { id: 'wear-crown', name: 'GOLD CROWN', price: 60, desc: 'HAT - ARCADE ROYALTY', effect: 'wear', slot: 'hat', look: 'crown', color: '#ffd23f' },
      { id: 'wear-shades', name: 'SUNGLASSES', price: 6, desc: 'GLASSES - AT NIGHT?!', effect: 'wear', slot: 'glasses', look: 'shades', color: '#111111' },
      { id: 'wear-3d', name: '3D GLASSES', price: 9, desc: 'GLASSES - RED + BLUE', effect: 'wear', slot: 'glasses', look: '3d', color: '#ff3b3b' },
      { id: 'wear-tee', name: 'ARCADE TEE', price: 8, desc: 'TOP - CLASSIC', effect: 'wear', slot: 'top', look: 'tee', color: '#ff2bd6' },
      { id: 'wear-hoodie', name: 'NEON HOODIE', price: 15, desc: 'TOP - WITH HOOD', effect: 'wear', slot: 'top', look: 'hoodie', color: '#39ff14' },
      { id: 'wear-jacket', name: 'GOLD JACKET', price: 35, desc: 'TOP - SHINY!', effect: 'wear', slot: 'top', look: 'jacket', color: '#ffd23f' },
      { id: 'wear-sneakers', name: 'SNEAKERS', price: 10, desc: 'SHOES - FRESH', effect: 'wear', slot: 'shoes', look: 'sneakers', color: '#ffffff' },
      { id: 'wear-skates', name: 'ROLLER SKATES', price: 25, desc: 'SHOES - 15% FASTER!', effect: 'wear', slot: 'shoes', look: 'skates', color: '#7c4dff' },
    ],
  },
  {
    name: 'TOYS', sign: '#ff2bd6', wall: '#f4c6d9', trim: '#c2577f', awning: ['#ff2bd6', '#ffffff'], w: 9, h: 7, goods: 'toys',
    floor: ['#ffe3f0', '#ffc3dd'], keeper: { shirt: '#ff2bd6', hat: 'cap' },
    items: [
      { id: 'toy-yoyo', name: 'NEON YO-YO', price: 6, desc: 'WALK THE DOG!', effect: 'collect' },
      { id: 'toy-cube', name: 'PUZZLE CUBE', price: 10, desc: '43 QUINTILLION WAYS', effect: 'collect' },
      { id: 'toy-robot', name: 'WIND-UP ROBOT', price: 15, desc: 'BEEP BOOP', effect: 'collect' },
      { id: 'toy-rc', name: 'RC CAR', price: 25, desc: 'VROOOM', effect: 'collect' },
    ],
  },
  {
    name: 'COMICS', sign: '#ffe600', wall: '#c9d6f2', trim: '#4a5c9a', awning: ['#2b3a78', '#ffe600'], w: 9, h: 10, goods: 'books',
    floor: ['#dfe6f7', '#c3cfee'], keeper: { shirt: '#2b3a78', hat: 'glasses' },
    items: [
      { id: 'comic-1', name: 'CAPTAIN PIXEL #1', price: 4, desc: 'ORIGIN STORY', effect: 'collect' },
      { id: 'comic-2', name: 'CAPTAIN PIXEL #2', price: 4, desc: 'THE GLITCH ATTACKS', effect: 'collect' },
      { id: 'comic-3', name: 'CAPTAIN PIXEL #3', price: 4, desc: 'LAG OF DOOM', effect: 'collect' },
      { id: 'comic-4', name: 'CAPTAIN PIXEL #4', price: 4, desc: 'FINAL BOSS', effect: 'collect' },
    ],
  },
  {
    name: 'PIZZA', sign: '#ff3b3b', wall: '#f2dcc2', trim: '#9a4a2a', awning: ['#d8282a', '#ffffff'], w: 9, h: 8, goods: 'pizza',
    floor: ['#ffffff', '#d8282a'], keeper: { shirt: '#ffffff', hat: 'chef' },
    items: [
      { id: 'job-pizza', name: 'JOB: DELIVERY', price: 0, desc: 'DELIVER FAST = COINS', effect: 'job', job: 'pizza' },
      { id: 'slice', name: 'PIZZA SLICE', price: 3, desc: 'HOT & CHEESY', effect: 'food' },
      { id: 'family', name: 'PARTY PIZZA', price: 12, desc: '+40 TICKETS', effect: 'tickets', value: 40 },
    ],
  },
  {
    name: 'DINER', sign: '#00e5ff', wall: '#e8eef2', trim: '#3a7f95', awning: ['#00b8d4', '#ffffff'], w: 11, h: 6, goods: 'diner',
    floor: ['#ffffff', '#1a1a1a'], keeper: { shirt: '#00b8d4', hat: 'paper' },
    items: [
      { id: 'job-dishes', name: 'JOB: WASH DISHES', price: 0, desc: 'SCRUB = COINS', effect: 'job', job: 'dishes' },
      { id: 'coffee', name: 'COFFEE', price: 2, desc: 'RUN FASTER 30S', effect: 'speed', secs: 30 },
      { id: 'shake', name: 'MILKSHAKE', price: 4, desc: 'RUN FASTER 90S', effect: 'speed', secs: 90 },
      { id: 'burger', name: 'BURGER', price: 5, desc: 'BIG & JUICY', effect: 'food' },
    ],
  },
  {
    name: 'VINYL', sign: '#7c4dff', wall: '#d9cff2', trim: '#4b3592', awning: ['#3b2a72', '#b9a3ff'], w: 9, h: 11, goods: 'records',
    floor: ['#2b2140', '#3b2d58'], keeper: { shirt: '#111111', hat: 'headphones' },
    items: [
      { id: 'rec-sunset', name: 'SYNTH SUNSET', price: 8, desc: 'NEW JUKEBOX SONG', effect: 'song', song: 'SYNTH SUNSET' },
      { id: 'rec-funk', name: 'ROBO FUNK', price: 8, desc: 'NEW JUKEBOX SONG', effect: 'song', song: 'ROBO FUNK' },
      { id: 'rec-star', name: 'STARDUST', price: 8, desc: 'NEW JUKEBOX SONG', effect: 'song', song: 'STARDUST' },
    ],
  },
  {
    name: 'ICE CREAM', sign: '#39ff14', wall: '#d6f2e0', trim: '#3f9a62', awning: ['#ff9ec7', '#ffffff'], w: 9, h: 7, goods: 'ice',
    floor: ['#ffd6e8', '#d6f2e0'], keeper: { shirt: '#ff9ec7', hat: 'paper' },
    items: [
      { id: 'cone', name: 'VANILLA CONE', price: 2, desc: 'CLASSIC', effect: 'food' },
      { id: 'rainbow', name: 'RAINBOW SCOOP', price: 4, desc: 'RAINBOW LIGHTS 20S', effect: 'party', secs: 20 },
      { id: 'split', name: 'BANANA SPLIT', price: 6, desc: 'TOO BIG TO FINISH', effect: 'food' },
    ],
  },
  {
    name: 'DONUTS', sign: '#ff8a00', wall: '#f2e6c4', trim: '#a37a2a', awning: ['#ff8a00', '#fff4d6'], w: 9, h: 9, goods: 'donuts',
    floor: ['#fff4d6', '#ffd9a0'], keeper: { shirt: '#ff8a00', hat: 'cap' },
    items: [
      { id: 'glazed', name: 'GLAZED DONUT', price: 2, desc: 'SWEET!', effect: 'food' },
      { id: 'lucky', name: 'LUCKY DONUT', price: 5, desc: '2X TICKETS NEXT 3 GAMES', effect: 'lucky', games: 3 },
    ],
  },
  {
    name: 'GADGETS', sign: '#2b8cff', wall: '#cfe0f2', trim: '#2a4f7a', awning: ['#10243f', '#2b8cff'], w: 9, h: 9, goods: 'gadgets',
    floor: ['#e6eef7', '#b9cbe0'], keeper: { shirt: '#10243f', hat: 'glasses' },
    items: [
      { id: 'pass', name: 'ARCADE PASS', price: 15, desc: 'PRESS P = SEE YOUR STATUS', effect: 'pass' },
      { id: 'magnet', name: 'COIN MAGNET', price: 30, desc: 'GRAB COINS FROM 2M AWAY', effect: 'magnet' },
    ],
  },
];

// alle Artikel nach id
export const ITEMS = Object.fromEntries(SHOPS.flatMap((sh) => sh.items.map((it) => [it.id, it])));

// lustige Sprüche zum Essen
export const YUM = ['MMMH! 😋', 'LECKER! 😋', 'NOM NOM NOM 😋', 'ZWEITER MAGEN AKTIVIERT 😋'];
