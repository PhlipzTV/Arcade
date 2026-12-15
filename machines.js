// Alle Automaten in der Halle.
// Ein neuer Automat = ein neuer Eintrag hier (+ eine Datei in /games, wenn er spielbar sein soll).
// Die Reihenfolge bestimmt den Platz: die ersten 4 stehen an der Rückwand, der Rest an den Seiten.
//
// Felder:
//   id     – eindeutiger Name (auch für den Highscore-Speicher)
//   title  – steht auf dem Bildschirm des Automaten
//   color  – Neonfarbe des Automaten
//   unit   – Einheit hinter dem Highscore (optional)
//   load   – lädt das Spiel; null = "COMING SOON"
//   cost   – Münzen pro Runde (ohne Angabe: 1, 0 = gratis)
//
// Spiele bekommen zusätzlich tickets(n): schenkt dem Spieler n Tickets (für die Preis-Theke).

export const MACHINES = [
  { id: 'snake',    title: 'SNAKE',    color: '#2dffc4', unit: ' PTS', load: () => import('./games/snake.js') },
  { id: 'reaction', title: 'REACTION', color: '#ff2d95', unit: ' ms', load: () => import('./games/reaction.js') },
  { id: 'pong',     title: 'PONG',     color: '#00e5ff', unit: ' WINS', load: () => import('./games/pong.js') },
  { id: 'breakout', title: 'BREAKOUT', color: '#ffc23d', unit: ' PTS', load: () => import('./games/breakout.js') },
  { id: 'space',    title: 'SPACE',    color: '#8a3dff', unit: ' PTS', load: () => import('./games/space.js') },
  { id: 'memory',   title: 'MEMORY',   color: '#ff7a1a', unit: ' MOVES', load: () => import('./games/memory.js') },
  { id: 'whack',    title: 'WHACK',    color: '#ff3b3b', unit: ' PTS', load: () => import('./games/whack.js') },
  { id: 'secret',   title: '???',      color: '#ffffff', unit: 'x', cost: 0, load: () => import('./games/secret.js') },
];

// Spiele, die nicht in einem normalen Automaten stecken (Greifautomat, Air-Hockey-Tisch)
export const PROP_GAMES = {
  claw:   { id: 'claw',   title: 'CLAW',       color: '#ff2d95', unit: ' PRIZES', cost: 2, load: () => import('./games/claw.js') },
  hockey: { id: 'hockey', title: 'AIR HOCKEY', color: '#00e5ff', unit: ' WINS',   cost: 2, load: () => import('./games/airhockey.js') },
  bowling: { id: 'bowling', title: 'BOWLING', color: '#ff3b3b', unit: ' PTS',   cost: 2, load: () => import('./games/bowling.js') },
};
