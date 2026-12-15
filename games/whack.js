// WHACK – hau die Maulwürfe! 30 Sekunden.
// Tippen/Klicken auf ein Loch, Tasten 1–9, oder Pfeiltasten + Leertaste/A.
// Normal +1, Gold +3, Bombe −2. Tickets = Punkte.

export function start(canvas, { color, best, sound, tickets, pay }) {
  const g = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;
  const FONT = '"Press Start 2P", monospace';
  const N = 3;
  const TOP = 70;
  const CS = (H - TOP - 20) / N;
  const LEFT = (W - CS * N) / 2;
  const ROUND = 30;

  let holes, cursor, score, timeLeft, state, spawnIn, pops, combo, shake;
  let raf, last;

  function reset() {
    holes = Array.from({ length: 9 }, () => ({ kind: null, up: 0, life: 0, hit: 0 }));
    cursor = 4; score = 0; timeLeft = ROUND; spawnIn = 0.5; pops = []; combo = 0; shake = 0;
  }

  function newGame() {
    if (pay && !pay()) return;   // Münze einwerfen (main.js)
    reset();
    state = 'play';
  }

  function spawn() {
    const free = holes.map((h, i) => (h.kind ? -1 : i)).filter((i) => i >= 0);
    if (!free.length) return;
    const h = holes[free[Math.floor(Math.random() * free.length)]];
    const r = Math.random();
    h.kind = r < 0.1 ? 'gold' : r < 0.25 ? 'bomb' : 'mole';
    // je weniger Zeit übrig, desto schneller
    const speed = 1 - (ROUND - timeLeft) / ROUND * 0.55;
    h.life = (h.kind === 'gold' ? 0.6 : 1.0) * speed + 0.25;
    h.hit = 0;
  }

  function whack(i) {
    if (state !== 'play') return;
    cursor = i;
    const h = holes[i];
    const cx = LEFT + (i % N) * CS + CS / 2, cy = TOP + Math.floor(i / N) * CS + CS / 2;
    if (!h.kind || h.hit || h.up < 0.4) {
      sound(140, 0.04, 'square', 0.05);   // daneben
      combo = 0;
      return;
    }
    h.hit = 0.25;
    let pts;
    if (h.kind === 'bomb') {
      pts = -2; combo = 0; shake = 0.3;
      sound(80, 0.35, 'sawtooth');
    } else {
      combo++;
      pts = (h.kind === 'gold' ? 3 : 1) + (combo >= 5 ? 1 : 0);
      sound(h.kind === 'gold' ? 1320 : 660 + combo * 30, 0.08, 'square');
    }
    score = Math.max(0, score + pts);
    pops.push({ x: cx, y: cy - 30, t: 0.8, txt: pts > 0 ? `+${pts}` : String(pts), c: pts > 0 ? (h.kind === 'gold' ? '#ffe600' : '#39ff14') : '#ff3b3b' });
  }

  function end() {
    state = 'over';
    const b = best.get();
    if (b === null || score > b) best.set(score);
    if (score > 0) tickets?.(score);
    [784, 659, 523].forEach((f, i) => setTimeout(() => sound(f, 0.15, 'square'), i * 120));
  }

  function onKey(e) {
    if (e.type !== 'keydown') return;
    const m = /^(Digit|Numpad)([1-9])$/.exec(e.code);
    if (m) {
      // Tasten wie auf dem Ziffernblock: 7 8 9 oben, 1 2 3 unten
      const n = Number(m[2]) - 1;
      const row = 2 - Math.floor(n / 3);
      if (state !== 'play') newGame();
      whack(row * 3 + (n % 3));
      return;
    }
    const dirs = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] };
    if (dirs[e.code]) {
      e.preventDefault();
      const [dx, dy] = dirs[e.code];
      const x = Math.max(0, Math.min(2, (cursor % N) + dx));
      const y = Math.max(0, Math.min(2, Math.floor(cursor / N) + dy));
      cursor = y * N + x;
    }
    if (e.code === 'Space' || e.code === 'Enter') {
      e.preventDefault();
      if (state !== 'play') { if (!e.repeat) newGame(); }
      else if (performance.now() - touchHit > 400) whack(cursor);
    }
  }

  // Finger/Maus: sofort hauen. Das Tippen erzeugt danach noch eine Leertaste (main.js) – die wird dann ignoriert.
  let touchHit = -1e9;
  function onDown(e) {
    if (state !== 'play') {
      if (e.pointerType === 'mouse') newGame();
      return;
    }
    const r = canvas.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * W - LEFT;
    const y = ((e.clientY - r.top) / r.height) * H - TOP;
    const cx = Math.floor(x / CS), cy = Math.floor(y / CS);
    if (cx < 0 || cy < 0 || cx >= N || cy >= N) return;
    whack(cy * N + cx);
    if (e.pointerType !== 'mouse') touchHit = performance.now();
  }

  function update(dt) {
    timeLeft -= dt;
    if (timeLeft <= 0) { timeLeft = 0; end(); return; }
    spawnIn -= dt;
    if (spawnIn <= 0) {
      spawn();
      if (timeLeft < 15 && Math.random() < 0.4) spawn();
      spawnIn = 0.35 + Math.random() * 0.5 * (timeLeft / ROUND + 0.3);
    }
    for (const h of holes) {
      if (!h.kind) { h.up = Math.max(0, h.up - dt * 8); continue; }
      if (h.hit > 0) {
        h.hit -= dt;
        h.up = Math.max(0, h.up - dt * 5);
        if (h.hit <= 0) { h.kind = null; h.hit = 0; }
        continue;
      }
      h.up = Math.min(1, h.up + dt * 8);
      h.life -= dt;
      if (h.life <= 0) {
        if (h.kind !== 'bomb') combo = 0;
        h.kind = null;
      }
    }
    pops.forEach((p) => { p.t -= dt; p.y -= 40 * dt; });
    pops = pops.filter((p) => p.t > 0);
    shake = Math.max(0, shake - dt);
  }

  function text(t, size, x, y, fill = '#fff', align = 'center') {
    g.font = `${size}px ${FONT}`;
    g.textAlign = align;
    g.fillStyle = fill;
    g.fillText(t, x, y);
  }

  function drawCritter(h, cx, cy) {
    const r = CS * 0.28;
    const y = cy + r * 1.4 - h.up * r * 1.5;
    g.save();
    // nur oberhalb des Lochrands zeichnen
    g.beginPath();
    g.rect(cx - CS / 2, cy - CS / 2, CS, CS / 2 + r * 0.35);
    g.clip();
    if (h.kind === 'bomb') {
      g.fillStyle = '#222';
      g.shadowBlur = 12; g.shadowColor = '#ff3b3b';
      g.beginPath(); g.arc(cx, y, r * 0.9, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#ffe600'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(cx + r * 0.5, y - r * 0.7); g.quadraticCurveTo(cx + r, y - r * 1.3, cx + r * 0.6, y - r * 1.4); g.stroke();
      g.fillStyle = Math.random() < 0.5 ? '#ffe600' : '#ff8a00';
      g.beginPath(); g.arc(cx + r * 0.6, y - r * 1.4, 4, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#ff3b3b';
      text('!', 18, cx, y + 8, '#ff3b3b');
    } else {
      const body = h.kind === 'gold' ? '#ffcc00' : '#a0652e';
      g.fillStyle = body;
      g.shadowBlur = h.kind === 'gold' ? 20 : 0; g.shadowColor = '#ffe600';
      g.beginPath();
      g.ellipse(cx, y + r * 0.3, r, r * 1.2, 0, 0, Math.PI * 2);
      g.fill();
      g.shadowBlur = 0;
      // Gesicht
      const dizzy = h.hit > 0;
      g.fillStyle = '#000';
      g.font = `${Math.round(r * 0.5)}px ${FONT}`;
      g.textAlign = 'center';
      if (dizzy) {
        g.fillText('x', cx - r * 0.35, y);
        g.fillText('x', cx + r * 0.35, y);
      } else {
        g.beginPath(); g.arc(cx - r * 0.35, y - r * 0.1, r * 0.12, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.arc(cx + r * 0.35, y - r * 0.1, r * 0.12, 0, Math.PI * 2); g.fill();
      }
      g.fillStyle = '#ff7fb0';
      g.beginPath(); g.arc(cx, y + r * 0.2, r * 0.14, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#fff';
      g.fillRect(cx - r * 0.12, y + r * 0.35, r * 0.24, r * 0.22);
    }
    g.restore();
  }

  function draw() {
    g.save();
    if (shake > 0) g.translate((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14);
    g.fillStyle = '#0a0612';
    g.fillRect(-10, -10, W + 20, H + 20);

    text(`SCORE ${score}`, 14, 16, 36, '#fff', 'left');
    const tl = Math.ceil(timeLeft);
    text(`${tl}s`, 14, W - 16, 36, tl <= 5 && state === 'play' ? '#ff3b3b' : color, 'right');
    if (combo >= 5 && state === 'play') text(`COMBO x${combo}`, 10, W / 2, 36, '#ffe600');

    for (let i = 0; i < 9; i++) {
      const cx = LEFT + (i % N) * CS + CS / 2, cy = TOP + Math.floor(i / N) * CS + CS / 2;
      // Loch
      g.fillStyle = '#000';
      g.strokeStyle = state === 'play' && i === cursor ? '#fff' : color;
      g.lineWidth = 3;
      g.shadowBlur = 10; g.shadowColor = g.strokeStyle;
      g.beginPath();
      g.ellipse(cx, cy + CS * 0.12, CS * 0.36, CS * 0.13, 0, 0, Math.PI * 2);
      g.fill(); g.stroke();
      g.shadowBlur = 0;
      if (state === 'play' && holes[i].up > 0.02 && holes[i].kind) drawCritter(holes[i], cx, cy);
    }

    pops.forEach((p) => {
      g.globalAlpha = Math.min(1, p.t * 2);
      text(p.txt, 16, p.x, p.y, p.c);
    });
    g.globalAlpha = 1;
    g.restore();

    if (state === 'ready') {
      g.fillStyle = 'rgba(0,0,0,0.6)';
      g.fillRect(0, 0, W, H);
      text('WHACK!', 40, W / 2, H / 2 - 40, color);
      text('GOLD +3   BOMB -2', 12, W / 2, H / 2);
      text('SPACE / TAP = START', 12, W / 2, H / 2 + 40, '#ffe600');
      text('TAP HOLES OR KEYS 1-9', 10, W / 2, H / 2 + 70, '#aaa');
    }
    if (state === 'over') {
      g.fillStyle = 'rgba(0,0,0,0.65)';
      g.fillRect(0, 0, W, H);
      text("TIME'S UP!", 28, W / 2, H / 2 - 10, '#ff2bd6');
      text(`SCORE ${score}`, 14, W / 2, H / 2 + 30);
      text('SPACE = AGAIN', 12, W / 2, H / 2 + 70, '#ffe600');
    }
  }

  function loop(t) {
    const dt = Math.min(0.05, (t - (last ?? t)) / 1000);
    last = t;
    if (state === 'play') update(dt);
    draw();
    raf = requestAnimationFrame(loop);
  }

  reset();
  state = 'ready';
  window.addEventListener('keydown', onKey);
  canvas.addEventListener('pointerdown', onDown);
  raf = requestAnimationFrame(loop);

  return () => {
    cancelAnimationFrame(raf);
    window.removeEventListener('keydown', onKey);
    window.removeEventListener('keyup', onKey);
    canvas.removeEventListener('pointerdown', onDown);
  };
}
