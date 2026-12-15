// BREAKOUT – Schläger mit Pfeiltasten/AD (halten) oder Maus/Finger bewegen, Leertaste schießt den Ball ab.
// 3 Leben, jede leere Wand = nächstes Level (schneller). Tickets = Punkte / 10.

export function start(canvas, { color, best, sound, tickets, pay }) {
  const g = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;
  const FONT = '"Press Start 2P", monospace';
  const COLS = 10, ROWS = 6;
  const BW = (W - 40) / COLS, BH = 18, TOP = 70;
  const ROW_COLORS = ['#ff3b3b', '#ff8a00', '#ffe600', '#39ff14', '#00e5ff', '#7c4dff'];

  const paddle = { x: W / 2, w: 84, y: H - 34 };
  const ball = { x: 0, y: 0, vx: 0, vy: 0, r: 7, stuck: true };
  const keys = {};
  let bricks = [], sparks = [];
  let target = null;
  let lastPointer = -1e9;     // wann zuletzt Maus/Finger bewegt wurde
  let score = 0, lives = 3, level = 1;
  let state = 'ready';          // ready | play | over
  let raf, last;

  function buildLevel() {
    bricks = [];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        // ab Level 2 haben die oberen Reihen 2 Leben
        const hp = level > 1 && r < Math.min(ROWS, level - 1) ? 2 : 1;
        bricks.push({ x: 20 + c * BW, y: TOP + r * (BH + 6), hp, color: ROW_COLORS[r], pts: (ROWS - r) * 10 });
      }
    }
    ball.stuck = true;
  }

  function newGame() {
    if (pay && !pay()) return;   // Münze einwerfen (main.js)
    score = 0; lives = 3; level = 1;
    buildLevel();
    state = 'play';
  }

  function launch() {
    if (!ball.stuck) return;
    ball.stuck = false;
    const sp = 300 + level * 25;
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 0.6;
    ball.vx = Math.cos(a) * sp;
    ball.vy = Math.sin(a) * sp;
    sound(600, 0.05, 'square');
  }

  function onKey(e) {
    keys[e.code] = e.type === 'keydown';
    if (e.type !== 'keydown') return;
    if (['ArrowLeft', 'ArrowRight'].includes(e.code)) {
      e.preventDefault();
      // Tasten übernehmen – außer direkt nach dem Ziehen mit dem Finger (Wischen erzeugt auch Pfeiltasten)
      if (performance.now() - lastPointer > 300) target = null;
    }
    if (e.code === 'Space' || e.code === 'Enter') {
      e.preventDefault();
      if (state !== 'play') newGame();
      else launch();
    }
  }
  function onPointer(e) {
    lastPointer = performance.now();
    const r = canvas.getBoundingClientRect();
    target = ((e.clientX - r.left) / r.width) * W;
  }
  function onPointerDown(e) {
    onPointer(e);
    if (e.pointerType === 'mouse') {
      if (state !== 'play') newGame(); else launch();
    }
    // Touch: main.js macht aus dem Tippen eine Leertaste
  }

  function burst(x, y, c) {
    for (let i = 0; i < 8; i++) {
      sparks.push({ x, y, vx: (Math.random() - 0.5) * 240, vy: (Math.random() - 0.5) * 240, life: 0.5, c });
    }
  }

  function loseLife() {
    lives--;
    sound(140, 0.4, 'sawtooth');
    if (lives <= 0) {
      state = 'over';
      const b = best.get();
      if (b === null || score > b) best.set(score);
      const t = Math.floor(score / 10);
      if (t > 0) tickets?.(t);
    } else {
      ball.stuck = true;
    }
  }

  function update(dt) {
    const sp = 460 * dt;
    if (keys.ArrowLeft || keys.KeyA) paddle.x -= sp;
    if (keys.ArrowRight || keys.KeyD) paddle.x += sp;
    if (target !== null) paddle.x += Math.max(-sp * 2, Math.min(sp * 2, target - paddle.x));
    paddle.x = Math.max(paddle.w / 2, Math.min(W - paddle.w / 2, paddle.x));

    sparks.forEach((s) => { s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt; });
    sparks = sparks.filter((s) => s.life > 0);

    if (ball.stuck) {
      ball.x = paddle.x;
      ball.y = paddle.y - ball.r - 6;
      return;
    }

    // in kleinen Schritten bewegen, damit der Ball nicht durch Steine "tunnelt"
    const steps = Math.ceil((Math.hypot(ball.vx, ball.vy) * dt) / 5);
    for (let s = 0; s < steps; s++) {
      ball.x += (ball.vx * dt) / steps;
      ball.y += (ball.vy * dt) / steps;

      if (ball.x < ball.r) { ball.x = ball.r; ball.vx = Math.abs(ball.vx); sound(320, 0.02); }
      if (ball.x > W - ball.r) { ball.x = W - ball.r; ball.vx = -Math.abs(ball.vx); sound(320, 0.02); }
      if (ball.y < ball.r) { ball.y = ball.r; ball.vy = Math.abs(ball.vy); sound(320, 0.02); }

      // Schläger
      if (ball.vy > 0 && ball.y + ball.r >= paddle.y - 6 && ball.y < paddle.y + 6 &&
          Math.abs(ball.x - paddle.x) < paddle.w / 2 + ball.r) {
        const off = (ball.x - paddle.x) / (paddle.w / 2);
        const speed = Math.hypot(ball.vx, ball.vy);
        const a = -Math.PI / 2 + off * 1.05;
        ball.vx = Math.cos(a) * speed;
        ball.vy = Math.sin(a) * speed;
        ball.y = paddle.y - 6 - ball.r;
        sound(440, 0.04, 'square');
      }

      // Steine
      for (const b of bricks) {
        if (b.hp <= 0) continue;
        if (ball.x + ball.r < b.x || ball.x - ball.r > b.x + BW - 4 || ball.y + ball.r < b.y || ball.y - ball.r > b.y + BH) continue;
        // von welcher Seite kam der Ball?
        const ox = Math.min(ball.x + ball.r - b.x, b.x + BW - 4 - (ball.x - ball.r));
        const oy = Math.min(ball.y + ball.r - b.y, b.y + BH - (ball.y - ball.r));
        if (ox < oy) ball.vx *= -1; else ball.vy *= -1;
        b.hp--;
        if (b.hp <= 0) {
          score += b.pts * level;
          burst(b.x + BW / 2, b.y + BH / 2, b.color);
          sound(700 + Math.random() * 300, 0.05, 'square');
        } else {
          sound(250, 0.05, 'triangle');
        }
        // etwas schneller mit jedem Treffer
        const f = Math.min(1.012, 620 / Math.hypot(ball.vx, ball.vy));
        ball.vx *= f; ball.vy *= f;
        break;
      }
    }

    if (ball.y > H + 20) loseLife();

    if (bricks.every((b) => b.hp <= 0)) {
      level++;
      score += 100;
      [523, 784, 1047].forEach((f, i) => setTimeout(() => sound(f, 0.12, 'square'), i * 100));
      buildLevel();
    }
  }

  function text(t, size, x, y, fill = '#fff', align = 'center') {
    g.font = `${size}px ${FONT}`;
    g.textAlign = align;
    g.fillStyle = fill;
    g.fillText(t, x, y);
  }

  function draw() {
    g.fillStyle = '#05020a';
    g.fillRect(0, 0, W, H);

    for (const b of bricks) {
      if (b.hp <= 0) continue;
      g.shadowBlur = 10;
      g.shadowColor = b.color;
      g.fillStyle = b.color;
      g.globalAlpha = b.hp > 1 ? 1 : 0.85;
      g.fillRect(b.x, b.y, BW - 4, BH);
      if (b.hp > 1) {
        g.fillStyle = 'rgba(255,255,255,0.7)';
        g.fillRect(b.x + 3, b.y + 3, BW - 10, 3);
      }
    }
    g.globalAlpha = 1;

    sparks.forEach((s) => {
      g.fillStyle = s.c;
      g.globalAlpha = s.life * 2;
      g.fillRect(s.x - 2, s.y - 2, 4, 4);
    });
    g.globalAlpha = 1;

    g.shadowBlur = 16;
    g.shadowColor = color;
    g.fillStyle = color;
    g.fillRect(paddle.x - paddle.w / 2, paddle.y - 6, paddle.w, 12);
    if (state === 'play') {
      g.shadowColor = '#fff';
      g.fillStyle = '#fff';
      g.beginPath();
      g.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
      g.fill();
    }
    g.shadowBlur = 0;

    text(`SCORE ${score}`, 12, 14, 30, '#fff', 'left');
    text(`LV ${level}`, 12, W / 2, 30, color);
    text('♥'.repeat(Math.max(0, lives)), 14, W - 14, 30, '#ff2bd6', 'right');

    if (state === 'play' && ball.stuck) text('SPACE / TAP = LAUNCH', 10, W / 2, H - 70, '#ffe600');
    if (state === 'ready') {
      text('BREAKOUT', 34, W / 2, H / 2 + 40, color);
      text('SPACE / TAP = START', 12, W / 2, H / 2 + 80, '#ffe600');
      text('LEFT/RIGHT OR DRAG', 10, W / 2, H / 2 + 110, '#aaa');
    }
    if (state === 'over') {
      g.fillStyle = 'rgba(0,0,0,0.65)';
      g.fillRect(0, 0, W, H);
      text('GAME OVER', 30, W / 2, H / 2 - 10, '#ff2bd6');
      text(`SCORE ${score}`, 14, W / 2, H / 2 + 30);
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

  buildLevel();
  window.addEventListener('keydown', onKey);
  window.addEventListener('keyup', onKey);
  canvas.addEventListener('pointermove', onPointer);
  canvas.addEventListener('pointerdown', onPointerDown);
  raf = requestAnimationFrame(loop);

  return () => {
    cancelAnimationFrame(raf);
    window.removeEventListener('keydown', onKey);
    window.removeEventListener('keyup', onKey);
    canvas.removeEventListener('pointermove', onPointer);
    canvas.removeEventListener('pointerdown', onPointerDown);
  };
}
