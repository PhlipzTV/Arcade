// SPACE – kleiner Weltraum-Shooter. Links/Rechts (halten) oder Finger ziehen, Leertaste/A halten = Dauerfeuer.
// Schwärme aus Drohnen fliegen in Wellen herein und schießen zurück. 3 Leben. Tickets = Punkte / 20.

export function start(canvas, { color, best, sound, tickets, pay }) {
  const g = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;
  const FONT = '"Press Start 2P", monospace';

  const ship = { x: W / 2, y: H - 40, inv: 0 };
  const keys = {};
  let shots = [], foes = [], bolts = [], sparks = [];
  const stars = Array.from({ length: 70 }, () => ({ x: Math.random() * W, y: Math.random() * H, s: 20 + Math.random() * 80 }));
  let target = null, lastPointer = -1e9, touchFire = false;
  let score = 0, lives = 3, wave = 0, cool = 0, waveTimer = 0;
  let state = 'ready';
  let raf, last, time = 0;

  const TYPES = [
    { c: '#ff2bd6', hp: 1, pts: 10, r: 12 },  // Flitzer
    { c: '#00e5ff', hp: 2, pts: 25, r: 14 },  // Schütze
    { c: '#ffe600', hp: 4, pts: 60, r: 18 },  // Brummer
  ];

  function spawnWave() {
    wave++;
    const n = Math.min(6 + wave * 2, 18);
    const lanes = 1 + Math.min(2, Math.floor(wave / 2));
    for (let i = 0; i < n; i++) {
      const lane = i % lanes;
      const kind = wave >= 3 && i % 6 === 5 ? 2 : (wave >= 2 && i % 3 === 1 ? 1 : 0);
      const t = TYPES[kind];
      foes.push({
        kind, hp: t.hp + Math.floor(wave / 5),
        // jeder Schwarm fliegt eine eigene Schlangenlinie
        delay: Math.floor(i / lanes) * 0.35,
        cx: W * (lane + 1) / (lanes + 1), amp: 70 + Math.random() * 60, freq: 1 + Math.random() * 0.8,
        phase: Math.random() * 6, speed: 34 + wave * 4, y: -30, x: -100,
        fire: 1.5 + Math.random() * 3,
      });
    }
  }

  function newGame() {
    if (pay && !pay()) return;   // Münze einwerfen (main.js)
    score = 0; lives = 3; wave = 0;
    shots = []; foes = []; bolts = []; sparks = [];
    ship.x = W / 2; ship.inv = 1.5;
    waveTimer = 0.8;
    state = 'play';
  }

  function onKey(e) {
    keys[e.code] = e.type === 'keydown';
    if (e.type !== 'keydown') return;
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.code)) {
      e.preventDefault();
      if (performance.now() - lastPointer > 300) target = null;
    }
    if (e.code === 'Space' || e.code === 'Enter') {
      e.preventDefault();
      if (state !== 'play' && !e.repeat) newGame();
    }
  }
  function onPointer(e) {
    lastPointer = performance.now();
    const r = canvas.getBoundingClientRect();
    target = ((e.clientX - r.left) / r.width) * W;
  }
  function onDown(e) {
    onPointer(e);
    if (state === 'play') touchFire = true;   // Finger drauf = feuern
    else if (e.pointerType === 'mouse') newGame();
  }
  function onUp() { touchFire = false; }

  function burst(x, y, c, n = 12) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = 40 + Math.random() * 180;
      sparks.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.6, c });
    }
  }

  function hitShip() {
    if (ship.inv > 0) return;
    lives--;
    burst(ship.x, ship.y, color, 24);
    sound(110, 0.5, 'sawtooth');
    ship.inv = 2;
    bolts = [];
    if (lives <= 0) {
      state = 'over';
      const b = best.get();
      if (b === null || score > b) best.set(score);
      const t = Math.floor(score / 20);
      if (t > 0) tickets?.(t);
    }
  }

  function update(dt) {
    time += dt;
    const sp = 330 * dt;
    if (keys.ArrowLeft || keys.KeyA) ship.x -= sp;
    if (keys.ArrowRight || keys.KeyD) ship.x += sp;
    if (target !== null) ship.x += Math.max(-sp * 1.8, Math.min(sp * 1.8, target - ship.x));
    ship.x = Math.max(16, Math.min(W - 16, ship.x));
    ship.inv = Math.max(0, ship.inv - dt);

    // Feuern
    cool -= dt;
    if ((keys.Space || keys.KeyX || touchFire) && cool <= 0) {
      shots.push({ x: ship.x - 7, y: ship.y - 12 }, { x: ship.x + 7, y: ship.y - 12 });
      cool = 0.18;
      sound(1200, 0.025, 'square', 0.04);
    }
    shots.forEach((s) => { s.y -= 560 * dt; });
    shots = shots.filter((s) => s.y > -10);

    // Wellen
    if (foes.length === 0) {
      waveTimer -= dt;
      if (waveTimer <= 0) { spawnWave(); waveTimer = 1.5; }
    }

    for (const f of foes) {
      if (f.delay > 0) { f.delay -= dt; continue; }
      f.y += f.speed * dt;
      f.x = f.cx + Math.sin(f.y / 60 * f.freq + f.phase) * f.amp;
      f.fire -= dt;
      if (f.fire <= 0 && f.y > 20 && f.y < H - 120) {
        f.fire = Math.max(0.8, 3.2 - wave * 0.15) + Math.random() * 2;
        const a = Math.atan2(ship.y - f.y, ship.x - f.x);
        const bs = 150 + wave * 8;
        bolts.push({ x: f.x, y: f.y, vx: Math.cos(a) * bs, vy: Math.sin(a) * bs });
      }
      // unten raus = kommt oben wieder
      if (f.y > H + 30) { f.y = -30; }
      // Zusammenstoß mit dem Schiff
      if (Math.hypot(f.x - ship.x, f.y - ship.y) < TYPES[f.kind].r + 12) { f.hp = 0; burst(f.x, f.y, TYPES[f.kind].c); hitShip(); }
    }

    // Treffer
    for (const s of shots) {
      for (const f of foes) {
        if (f.hp <= 0 || f.delay > 0) continue;
        if (Math.abs(s.x - f.x) < TYPES[f.kind].r && Math.abs(s.y - f.y) < TYPES[f.kind].r) {
          f.hp--; s.y = -100;
          if (f.hp <= 0) {
            score += TYPES[f.kind].pts;
            burst(f.x, f.y, TYPES[f.kind].c);
            sound(200 + Math.random() * 100, 0.12, 'sawtooth', 0.06);
          } else sound(500, 0.03, 'triangle', 0.05);
          break;
        }
      }
    }
    foes = foes.filter((f) => f.hp > 0);

    bolts.forEach((b) => { b.x += b.vx * dt; b.y += b.vy * dt; });
    bolts = bolts.filter((b) => b.y < H + 10 && b.y > -10 && b.x > -10 && b.x < W + 10);
    for (const b of bolts) {
      if (Math.abs(b.x - ship.x) < 10 && Math.abs(b.y - ship.y) < 12) { hitShip(); break; }
    }

    sparks.forEach((s) => { s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt; });
    sparks = sparks.filter((s) => s.life > 0);
  }

  function text(t, size, x, y, fill = '#fff', align = 'center') {
    g.font = `${size}px ${FONT}`;
    g.textAlign = align;
    g.fillStyle = fill;
    g.fillText(t, x, y);
  }

  function drawShip(x, y) {
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(x, y - 14);
    g.lineTo(x + 13, y + 10);
    g.lineTo(x + 4, y + 5);
    g.lineTo(x - 4, y + 5);
    g.lineTo(x - 13, y + 10);
    g.closePath();
    g.fill();
    // Flamme
    g.fillStyle = '#ff8a00';
    g.fillRect(x - 3, y + 6, 6, 4 + Math.random() * 6);
  }

  function drawFoe(f) {
    const t = TYPES[f.kind];
    g.shadowColor = t.c;
    g.fillStyle = t.c;
    g.strokeStyle = t.c;
    g.lineWidth = 3;
    g.beginPath();
    if (f.kind === 0) {          // Raute
      g.moveTo(f.x, f.y - t.r); g.lineTo(f.x + t.r, f.y); g.lineTo(f.x, f.y + t.r); g.lineTo(f.x - t.r, f.y);
      g.closePath(); g.fill();
    } else if (f.kind === 1) {   // Ring mit Kern
      g.arc(f.x, f.y, t.r - 2, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.arc(f.x, f.y, 4, 0, Math.PI * 2); g.fill();
    } else {                     // Sechseck
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3 + time;
        g.lineTo(f.x + Math.cos(a) * t.r, f.y + Math.sin(a) * t.r);
      }
      g.closePath(); g.stroke();
      g.globalAlpha = 0.35; g.fill(); g.globalAlpha = 1;
    }
  }

  function draw() {
    g.fillStyle = '#03010a';
    g.fillRect(0, 0, W, H);
    for (const s of stars) {
      s.y += s.s / 60;
      if (s.y > H) { s.y = 0; s.x = Math.random() * W; }
      g.fillStyle = `rgba(255,255,255,${s.s / 120})`;
      g.fillRect(s.x, s.y, 2, 2);
    }

    g.shadowBlur = 12;
    if (state === 'play') {
      g.shadowColor = '#fff';
      g.fillStyle = '#fff';
      shots.forEach((s) => g.fillRect(s.x - 1.5, s.y - 6, 3, 10));
      foes.forEach((f) => { if (f.delay <= 0) drawFoe(f); });
      g.shadowColor = '#ff3b3b';
      g.fillStyle = '#ff3b3b';
      bolts.forEach((b) => { g.beginPath(); g.arc(b.x, b.y, 4, 0, Math.PI * 2); g.fill(); });
      if (lives > 0 && (ship.inv <= 0 || Math.floor(ship.inv * 10) % 2)) {
        g.shadowColor = color;
        drawShip(ship.x, ship.y);
      }
    }
    g.shadowBlur = 0;
    sparks.forEach((s) => {
      g.globalAlpha = Math.min(1, s.life * 2);
      g.fillStyle = s.c;
      g.fillRect(s.x - 2, s.y - 2, 4, 4);
    });
    g.globalAlpha = 1;

    text(`SCORE ${score}`, 12, 14, 28, '#fff', 'left');
    if (wave) text(`WAVE ${wave}`, 12, W / 2, 28, color);
    text('▲'.repeat(Math.max(0, lives)), 12, W - 14, 28, color, 'right');

    if (state === 'ready') {
      g.shadowBlur = 14; g.shadowColor = color;
      text('SPACE', 44, W / 2, H / 2 - 30, color);
      g.shadowBlur = 0;
      text('HOLD SPACE = FIRE', 12, W / 2, H / 2 + 20);
      text('SPACE / TAP = START', 12, W / 2, H / 2 + 60, '#ffe600');
      text('TOUCH: HOLD + DRAG', 10, W / 2, H / 2 + 90, '#aaa');
    }
    if (state === 'over') {
      g.fillStyle = 'rgba(0,0,0,0.65)';
      g.fillRect(0, 0, W, H);
      text('GAME OVER', 30, W / 2, H / 2 - 10, '#ff2bd6');
      text(`SCORE ${score}  WAVE ${wave}`, 12, W / 2, H / 2 + 30);
      text('SPACE = RETRY', 12, W / 2, H / 2 + 70, '#ffe600');
    }
  }

  function loop(t) {
    const dt = Math.min(0.033, (t - (last ?? t)) / 1000);
    last = t;
    if (state === 'play') update(dt);
    draw();
    raf = requestAnimationFrame(loop);
  }

  window.addEventListener('keydown', onKey);
  window.addEventListener('keyup', onKey);
  canvas.addEventListener('pointermove', onPointer);
  canvas.addEventListener('pointerdown', onDown);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
  raf = requestAnimationFrame(loop);

  return () => {
    cancelAnimationFrame(raf);
    window.removeEventListener('keydown', onKey);
    window.removeEventListener('keyup', onKey);
    canvas.removeEventListener('pointermove', onPointer);
    canvas.removeEventListener('pointerdown', onDown);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onUp);
  };
}
