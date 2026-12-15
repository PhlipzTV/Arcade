// MEMORY – finde alle 8 Paare. Pfeiltasten bewegen den Rahmen, Leertaste/A dreht um.
// Mit der Maus/dem Finger direkt auf eine Karte tippen. Bestwert = wenigste Züge (weniger ist besser).
// Tickets: 30 minus Züge über 8 (mindestens 3).

export function start(canvas, { color, best, sound, tickets, pay }) {
  const g = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;
  const FONT = '"Press Start 2P", monospace';
  const N = 4;
  const PAD = 20, TOP = 60;
  const CS = (W - PAD * 2) / N;        // Zellgröße
  const SYMBOLS = [
    { s: 'star', c: '#ffe600' }, { s: 'heart', c: '#ff2bd6' }, { s: 'ring', c: '#00e5ff' }, { s: 'tri', c: '#39ff14' },
    { s: 'square', c: '#ff8a00' }, { s: 'bolt', c: '#ffffff' }, { s: 'moon', c: '#7c4dff' }, { s: 'cross', c: '#ff3b3b' },
  ];

  let cards, cursor, open, moves, found, state, lock, time, startTime, flipAnim;
  let raf, last;

  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function newGame() {
    if (pay && !pay()) return;   // Münze einwerfen (main.js)
    cards = shuffle([...Array(8).keys(), ...Array(8).keys()]).map((id) => ({ id, up: false, done: false, flip: 0 }));
    cursor = 0; open = []; moves = 0; found = 0; lock = 0;
    state = 'play';
    startTime = performance.now();
  }

  function flip(i) {
    if (state !== 'play' || lock > 0) return;
    const c = cards[i];
    if (c.up || c.done) return;
    c.up = true;
    open.push(i);
    sound(500 + c.id * 60, 0.06, 'triangle');
    if (open.length === 2) {
      moves++;
      const [a, b] = open.map((k) => cards[k]);
      if (a.id === b.id) {
        a.done = b.done = true;
        open = [];
        found++;
        setTimeout(() => sound(880, 0.08, 'square'), 80);
        setTimeout(() => sound(1320, 0.1, 'square'), 180);
        if (found === 8) win();
      } else {
        lock = 0.8;   // kurz zeigen, dann wieder umdrehen
      }
    }
  }

  function win() {
    state = 'over';
    time = Math.round((performance.now() - startTime) / 1000);
    const b = best.get();
    if (b === null || moves < b) best.set(moves);
    tickets?.(Math.max(3, 30 - (moves - 8)));
    [523, 659, 784, 1047, 1319].forEach((f, i) => setTimeout(() => sound(f, 0.14, 'square'), 300 + i * 100));
  }

  function onKey(e) {
    if (e.type !== 'keydown') return;
    const dirs = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1, ArrowUp: -N, KeyW: -N, ArrowDown: N, KeyS: N };
    if (dirs[e.code] !== undefined) {
      e.preventDefault();
      if (state !== 'play') return;
      const d = dirs[e.code];
      const x = cursor % N, y = Math.floor(cursor / N);
      if (Math.abs(d) === 1) cursor = y * N + ((x + d + N) % N);
      else cursor = (((y + Math.sign(d)) + N) % N) * N + x;
      sound(300, 0.02, 'square', 0.04);
    }
    if (e.code === 'Space' || e.code === 'Enter') {
      e.preventDefault();
      if (state !== 'play') newGame();
      else flip(cursor);
    }
  }

  function cellAt(e) {
    const r = canvas.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * W - PAD;
    const y = ((e.clientY - r.top) / r.height) * H - TOP;
    const cx = Math.floor(x / CS), cy = Math.floor(y / CS);
    if (cx < 0 || cy < 0 || cx >= N || cy >= N) return -1;
    return cy * N + cx;
  }
  function onDown(e) {
    const i = cellAt(e);
    if (state !== 'play') {
      if (e.pointerType === 'mouse') newGame();
      return;
    }
    if (i < 0) return;
    cursor = i;
    // Maus dreht direkt um; beim Finger macht main.js aus dem Tippen die Leertaste
    if (e.pointerType === 'mouse') flip(i);
  }

  // ---------- Zeichnen ----------
  function symbol(s, x, y, r, c) {
    g.fillStyle = c; g.strokeStyle = c; g.lineWidth = 5;
    g.shadowBlur = 14; g.shadowColor = c;
    g.beginPath();
    switch (s) {
      case 'star':
        for (let i = 0; i < 10; i++) {
          const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r;
          g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
        }
        g.closePath(); g.fill(); break;
      case 'heart':
        g.moveTo(x, y + r * 0.8);
        g.bezierCurveTo(x - r * 1.4, y - r * 0.2, x - r * 0.6, y - r * 1.2, x, y - r * 0.35);
        g.bezierCurveTo(x + r * 0.6, y - r * 1.2, x + r * 1.4, y - r * 0.2, x, y + r * 0.8);
        g.fill(); break;
      case 'ring': g.arc(x, y, r * 0.75, 0, Math.PI * 2); g.stroke(); break;
      case 'tri': g.moveTo(x, y - r); g.lineTo(x + r, y + r * 0.75); g.lineTo(x - r, y + r * 0.75); g.closePath(); g.fill(); break;
      case 'square': g.strokeRect(x - r * 0.7, y - r * 0.7, r * 1.4, r * 1.4); break;
      case 'bolt':
        g.moveTo(x + r * 0.2, y - r); g.lineTo(x - r * 0.6, y + r * 0.1); g.lineTo(x, y + r * 0.1);
        g.lineTo(x - r * 0.2, y + r); g.lineTo(x + r * 0.6, y - r * 0.1); g.lineTo(x, y - r * 0.1); g.closePath(); g.fill(); break;
      case 'moon':
        g.arc(x, y, r * 0.8, 0.3 * Math.PI, 1.7 * Math.PI, false);
        g.arc(x + r * 0.35, y - r * 0.1, r * 0.6, 1.6 * Math.PI, 0.4 * Math.PI, true);
        g.fill(); break;
      case 'cross':
        g.moveTo(x - r * 0.7, y - r * 0.7); g.lineTo(x + r * 0.7, y + r * 0.7);
        g.moveTo(x + r * 0.7, y - r * 0.7); g.lineTo(x - r * 0.7, y + r * 0.7); g.stroke(); break;
    }
    g.shadowBlur = 0;
  }

  function text(t, size, x, y, fill = '#fff', align = 'center') {
    g.font = `${size}px ${FONT}`;
    g.textAlign = align;
    g.fillStyle = fill;
    g.fillText(t, x, y);
  }

  function draw(dt) {
    g.fillStyle = '#05020a';
    g.fillRect(0, 0, W, H);

    if (state === 'ready') {
      text('MEMORY', 36, W / 2, H / 2 - 40, color);
      text('FIND ALL 8 PAIRS', 12, W / 2, H / 2);
      text('SPACE / TAP = START', 12, W / 2, H / 2 + 40, '#ffe600');
      text('ARROWS + SPACE OR TAP', 10, W / 2, H / 2 + 70, '#aaa');
      return;
    }

    text(`MOVES ${moves}`, 12, 20, 36, '#fff', 'left');
    text(`PAIRS ${found}/8`, 12, W - 20, 36, color, 'right');

    cards.forEach((c, i) => {
      // sanftes Umdrehen
      const goal = c.up || c.done ? 1 : 0;
      c.flip += Math.sign(goal - c.flip) * Math.min(Math.abs(goal - c.flip), dt * 7);
      const x = PAD + (i % N) * CS, y = TOP + Math.floor(i / N) * CS;
      const sx = Math.abs(Math.cos(c.flip * Math.PI));
      const showFront = c.flip > 0.5;
      const cw = (CS - 12) * sx;
      const cx = x + CS / 2;
      g.save();
      g.globalAlpha = c.done ? 0.45 : 1;
      if (showFront) {
        g.fillStyle = '#140a24';
        g.fillRect(cx - cw / 2, y + 6, cw, CS - 12);
        if (sx > 0.2) {
          g.translate(cx, y + CS / 2);
          g.scale(sx, 1);
          symbol(SYMBOLS[c.id].s, 0, 0, CS * 0.26, SYMBOLS[c.id].c);
        }
      } else {
        g.fillStyle = color;
        g.globalAlpha = 0.85;
        g.fillRect(cx - cw / 2, y + 6, cw, CS - 12);
        g.fillStyle = '#05020a';
        g.globalAlpha = 0.35;
        g.font = `${Math.round(22 * sx) || 1}px ${FONT}`;
        g.textAlign = 'center';
        g.fillText('?', cx, y + CS / 2 + 11);
      }
      g.restore();
    });

    // Rahmen
    if (state === 'play') {
      const x = PAD + (cursor % N) * CS, y = TOP + Math.floor(cursor / N) * CS;
      g.strokeStyle = '#fff';
      g.lineWidth = 3;
      g.shadowBlur = 10; g.shadowColor = '#fff';
      g.strokeRect(x + 2, y + 2, CS - 4, CS - 4);
      g.shadowBlur = 0;
    }

    if (state === 'over') {
      g.fillStyle = 'rgba(0,0,0,0.7)';
      g.fillRect(0, 0, W, H);
      text('ALL PAIRS!', 28, W / 2, H / 2 - 30, '#39ff14');
      text(`${moves} MOVES  ${time}s`, 14, W / 2, H / 2 + 10);
      text(`+${Math.max(3, 30 - (moves - 8))} TICKETS`, 12, W / 2, H / 2 + 40, '#ffe600');
      text('SPACE = AGAIN', 12, W / 2, H / 2 + 80, '#ffe600');
    }
  }

  function loop(t) {
    const dt = Math.min(0.05, (t - (last ?? t)) / 1000);
    last = t;
    if (lock > 0) {
      lock -= dt;
      if (lock <= 0) {
        open.forEach((k) => { cards[k].up = false; });
        open = [];
      }
    }
    draw(dt);
    raf = requestAnimationFrame(loop);
  }

  state = 'ready';
  window.addEventListener('keydown', onKey);
  canvas.addEventListener('pointerdown', onDown);
  raf = requestAnimationFrame(loop);

  return () => {
    cancelAnimationFrame(raf);
    window.removeEventListener('keydown', onKey);
    canvas.removeEventListener('pointerdown', onDown);
  };
}
