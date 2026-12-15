// PONG gegen den Computer. Pfeiltasten/WASD (gedrückt halten) oder Maus/Finger ziehen.
// Wer zuerst 7 Punkte hat, gewinnt. Punkt = 1 Ticket, Sieg = 15 Tickets. Bestwert = Siege.

export function start(canvas, { color, best, sound, tickets, pay }) {
  const g = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;
  const FONT = '"Press Start 2P", monospace';
  const PW = 12, PH = 76;      // Schläger
  const BS = 12;               // Ballgröße
  const WIN = 7;

  const me = { y: H / 2 };
  const cpu = { y: H / 2 };
  const ball = { x: W / 2, y: H / 2, vx: 0, vy: 0 };
  const keys = {};
  let target = null;
  let lastPointer = -1e9;     // wann zuletzt Maus/Finger bewegt wurde
  let score = [0, 0];
  let state = 'ready';         // ready | play | over
  let serveDelay = 0;
  let trail = [];
  let raf, last;

  function serve(toMe) {
    ball.x = W / 2; ball.y = H / 2;
    const a = (Math.random() - 0.5) * 0.8;
    const sp = 260;
    ball.vx = Math.cos(a) * sp * (toMe ? -1 : 1);
    ball.vy = Math.sin(a) * sp;
    serveDelay = 0.7;
    trail = [];
  }

  function newGame() {
    if (pay && !pay()) return;   // Münze einwerfen (main.js)
    score = [0, 0];
    me.y = cpu.y = H / 2;
    state = 'play';
    serve(Math.random() < 0.5);
  }

  function onKey(e) {
    keys[e.code] = e.type === 'keydown';
    if (e.type !== 'keydown') return;
    if (['ArrowUp', 'ArrowDown'].includes(e.code)) {
      e.preventDefault();
      // Tasten übernehmen – außer direkt nach dem Ziehen mit dem Finger (Wischen erzeugt auch Pfeiltasten)
      if (performance.now() - lastPointer > 300) target = null;
    }
    if (e.code === 'Space' || e.code === 'Enter') {
      e.preventDefault();
      if (state !== 'play') newGame();
    }
  }
  function onPointer(e) {
    lastPointer = performance.now();
    const r = canvas.getBoundingClientRect();
    target = ((e.clientY - r.top) / r.height) * H;
  }
  function onPointerDown(e) {
    onPointer(e);
    if (state !== 'play') newGame();
  }

  function point(mine) {
    if (mine) { score[0]++; tickets?.(1); sound(880, 0.15, 'square'); }
    else { score[1]++; sound(160, 0.3, 'sawtooth'); }
    if (score[0] >= WIN || score[1] >= WIN) {
      state = 'over';
      if (score[0] >= WIN) {
        best.set((best.get() || 0) + 1);
        tickets?.(15);
        [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => sound(f, 0.15, 'square'), i * 110));
      }
      return;
    }
    serve(!mine);
  }

  function update(dt) {
    // Spieler
    const sp = 380 * dt;
    if (keys.ArrowUp || keys.KeyW) me.y -= sp;
    if (keys.ArrowDown || keys.KeyS) me.y += sp;
    if (target !== null) me.y += Math.max(-sp * 1.6, Math.min(sp * 1.6, target - me.y));
    me.y = Math.max(PH / 2, Math.min(H - PH / 2, me.y));

    // Computer: folgt dem Ball, aber nicht perfekt
    const aim = ball.vx > 0 ? ball.y : H / 2;
    const cs = (230 + score[0] * 12) * dt;
    cpu.y += Math.max(-cs, Math.min(cs, aim - cpu.y));
    cpu.y = Math.max(PH / 2, Math.min(H - PH / 2, cpu.y));

    if (serveDelay > 0) { serveDelay -= dt; return; }

    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    trail.push({ x: ball.x, y: ball.y });
    if (trail.length > 8) trail.shift();

    if (ball.y < BS / 2) { ball.y = BS / 2; ball.vy *= -1; sound(300, 0.03); }
    if (ball.y > H - BS / 2) { ball.y = H - BS / 2; ball.vy *= -1; sound(300, 0.03); }

    // Abprallen an den Schlägern (Winkel hängt davon ab, wo der Ball trifft)
    const hit = (px, py, dir) => {
      if (Math.abs(ball.x - px) < PW / 2 + BS / 2 && Math.abs(ball.y - py) < PH / 2 + BS / 2 && Math.sign(ball.vx) === -dir) {
        const off = (ball.y - py) / (PH / 2);
        const speed = Math.min(640, Math.hypot(ball.vx, ball.vy) * 1.06);
        const a = off * 1.0;
        ball.vx = Math.cos(a) * speed * dir;
        ball.vy = Math.sin(a) * speed;
        ball.x = px + dir * (PW / 2 + BS / 2);
        sound(dir > 0 ? 520 : 440, 0.05, 'square');
      }
    };
    hit(28, me.y, 1);
    hit(W - 28, cpu.y, -1);

    if (ball.x < -20) point(false);
    else if (ball.x > W + 20) point(true);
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
    // Mittellinie
    g.fillStyle = 'rgba(255,255,255,0.15)';
    for (let y = 8; y < H; y += 28) g.fillRect(W / 2 - 2, y, 4, 14);

    text(String(score[0]), 36, W / 2 - 60, 60, color);
    text(String(score[1]), 36, W / 2 + 60, 60, '#ff2bd6');

    g.shadowBlur = 16;
    g.shadowColor = color;
    g.fillStyle = color;
    g.fillRect(28 - PW / 2, me.y - PH / 2, PW, PH);
    g.shadowColor = '#ff2bd6';
    g.fillStyle = '#ff2bd6';
    g.fillRect(W - 28 - PW / 2, cpu.y - PH / 2, PW, PH);

    if (state === 'play') {
      trail.forEach((p, i) => {
        g.fillStyle = `rgba(255,255,255,${(i / trail.length) * 0.25})`;
        g.fillRect(p.x - BS / 2, p.y - BS / 2, BS, BS);
      });
      g.shadowColor = '#fff';
      g.fillStyle = '#fff';
      if (serveDelay <= 0 || Math.floor(serveDelay * 8) % 2) g.fillRect(ball.x - BS / 2, ball.y - BS / 2, BS, BS);
    }
    g.shadowBlur = 0;

    if (state === 'ready') {
      text('PONG', 40, W / 2, H / 2 - 30, color);
      text(`FIRST TO ${WIN} WINS`, 12, W / 2, H / 2 + 10);
      text('SPACE / TAP = START', 12, W / 2, H / 2 + 50, '#ffe600');
      text('UP/DOWN OR DRAG', 10, W / 2, H / 2 + 80, '#aaa');
    }
    if (state === 'over') {
      g.fillStyle = 'rgba(0,0,0,0.65)';
      g.fillRect(0, 0, W, H);
      const won = score[0] > score[1];
      text(won ? 'YOU WIN!' : 'CPU WINS', 30, W / 2, H / 2 - 10, won ? '#39ff14' : '#ff2bd6');
      if (won) text('+15 TICKETS', 12, W / 2, H / 2 + 28, '#ffe600');
      text('SPACE = AGAIN', 12, W / 2, H / 2 + 70, '#ffe600');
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
