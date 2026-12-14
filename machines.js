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

export const MACHINES = [
  { id: 'snake',    title: 'SNAKE',    color: '#39ff14', load: () => import('./games/snake.js') },
  { id: 'reaction', title: 'REACTION', color: '#ff2bd6', unit: ' ms', load: () => import('./games/reaction.js') },
  { id: 'pong',     title: 'PONG',     color: '#00e5ff', load: null },
  { id: 'breakout', title: 'BREAKOUT', color: '#ffe600', load: null },
  { id: 'space',    title: 'SPACE',    color: '#7c4dff', load: null },
  { id: 'memory',   title: 'MEMORY',   color: '#ff8a00', load: null },
  { id: 'whack',    title: 'WHACK',    color: '#ff3b3b', load: null },
  { id: 'secret',   title: '???',      color: '#ffffff', load: null },
];
