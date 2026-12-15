// AIR HOCKEY gegen den Computer. Schläger mit Maus/Finger ziehen oder mit Pfeiltasten/WASD.
// Wer zuerst 5 Tore hat, gewinnt. Tor = 2 Tickets, Sieg = 20 Tickets.

export function start(canvas, { color, best, sound, tickets, pay }) {
  const g = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;
  const FONT = '"Press Start 2P", monospace';
  const M = 18;                // Rand
  const GOAL = 150;            // Torbreite
  const WIN = 5;
  const PR = 26;               // Schläger-Radius
  const KR = 14;               // Puck-Radius

  const me = { x: W / 2, y: H - 80, vx: 0, vy: 0 };
  const cpu = { x: W / 2, y: 80, vx: 0, vy: 0 };
  const puck = { x: W / 2, y: H / 2, vx: 0, vy: 0 };
  const keys = {};
  let target = null;           // wohin Maus/Finger zeigt
  let score = [0, 0];          // [ich, Computer]
  let state = 'ready';
  let flash = 0;
  let stuck = 0;               // wie lange der Puck schon fast stillsteht
  let raf;
  let last;

  function serve(towardMe) {
    puck.x = W / 2;
    puck.y = H / 2;
    puck.vx = (Math.random() - 0.5) * 120;
    puck.vy = towardMe ? 160 : -160;
  }

  function newGame() {
    if (pay && !pay()) return;   // Münze einwerfen (main.js)
    score = [0, 0];
    me.x = W / 2; me.y = H - 80;
    cpu.x = W / 2; cpu.y = 80;
    serve(Math.random() < 0.5);
    state = 'play';
  }

  // ---------- Steuerung ----------
  function onKey(e) {
    keys[e.code] = e.type === 'keydown';
    if (e.type !== 'keydown') return;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    if (e.code === 'Space' || e.code === 'Enter') {
      e.preventDefault();
      if (state !== 'play') newGame();
    }
  }
  function onPointer(e) {
    const r = canvas.getBoundingClientRect();
    target = { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  }
  function onPointerDown(e) {
    onPointer(e);
    if (state !== 'play') newGame();
  }

  // ---------- Physik ----------
  function hit(p, prevX, prevY, dt) {
    p.vx = (p.x - prevX) / dt;
    p.vy = (p.y - prevY) / dt;
    const dx = puck.x - p.x;
    const dy = puck.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d >= PR + KR || d === 0) return;
    const nx = dx / d;
    const ny = dy / d;
    puck.x = p.x + nx * (PR + KR);
    puck.y = p.y + ny * (PR + KR);
    const rel = (puck.vx - p.vx) * nx + (puck.vy - p.vy) * ny;
    if (rel < 0) {
      puck.vx -= 1.9 * rel * nx;
      puck.vy -= 1.9 * rel * ny;
      sound(300 + Math.min(600, Math.abs(rel)), 0.04, 'square', 0.04);
    }
    const sp = Math.hypot(puck.vx, puck.vy);
    if (sp > 950) { puck.vx *= 950 / sp; puck.vy *= 950 / sp; }
  }

  function clampPaddle(p, top) {
    p.x = Math.max(M + PR, Math.min(W - M - PR, p.x));
    const minY = top ? M + PR : H / 2 + PR;
    const maxY = top ? H / 2 - PR : H - M - PR;
    p.y = Math.max(minY, Math.min(maxY, p.y));
  }

  function moveToward(p, tx, ty, maxSpeed, dt) {
    const dx = tx - p.x;
    const dy = ty - p.y;
    const d = Math.hypot(dx, dy);
    const step = Math.min(d, maxSpeed * dt);
    if (d > 0) { p.x += (dx / d) * step; p.y += (dy / d) * step; }
  }

  function goal(mine) {
    score[mine ? 0 : 1]++;
    flash = 0.6;
    if (mine) { tickets?.(2); sound(880, 0.1); setTimeout(() => sound(1175, 0.2), 100); }
    else sound(160, 0.3, 'sawtooth');
    if (score[0] >= WIN || score[1] >= WIN) {
      state = 'over';
      if (score[0] >= WIN) {
        tickets?.(20);
        best.set((best.get() || 0) + 1);
      }
    } else {
      serve(!mine);
    }
  }

  function update(dt) {
    if (flash > 0) flash -= dt;
    if (state !== 'play') return;

    // ich
    const mx = me.x;
    const my = me.y;
    const kx = (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0);
    const ky = (keys.ArrowDown || keys.KeyS ? 1 : 0) - (keys.ArrowUp || keys.KeyW ? 1 : 0);
    if (kx || ky) { me.x += kx * 420 * dt; me.y += ky * 420 * dt; target = null; }
    else if (target) moveToward(me, target.x, target.y, 1400, dt);
    clampPaddle(me, false);

    // Computer: verteidigt, und greift an, wenn der Puck in seiner Hälfte ist
    const cx = cpu.x;
    const cy = cpu.y;
    const level = 230 + (score[0] - score[1]) * 25;
    if (puck.y < H / 2 + 20 && puck.vy < 120) {
      // von HINTEN an den Puck heran (Richtung meines Tors schießen), nicht draufdrücken
      const gx = W / 2 - puck.x;
      const gy = H - puck.y;
      const gl = Math.hypot(gx, gy) || 1;
      const ux = gx / gl;
      const uy = gy / gl;
      const bx = puck.x - ux * (PR + KR + 6);
      const by = puck.y - uy * (PR + KR + 6);
      cpu.chase = (cpu.chase || 0) + dt;
      if (Math.hypot(cpu.x - bx, cpu.y - by) < 12 || cpu.chase > 0.9) {
        moveToward(cpu, puck.x + ux * 40, puck.y + uy * 40, level * 1.6, dt);   // zuschlagen
        if (cpu.chase > 1.3) cpu.chase = 0;
      } else {
        moveToward(cpu, bx, by, level, dt);
      }
    } else {
      cpu.chase = 0;
      moveToward(cpu, W / 2 + (puck.x - W / 2) * 0.5, 70, level * 0.8, dt);
    }
    clampPaddle(cpu, true);

    // klemmt der Puck lange fest (z. B. in einer Ecke), bekommt er einen kleinen Schubs zur Mitte
    if (Math.hypot(puck.vx, puck.vy) < 20) stuck += dt; else stuck = 0;
    if (stuck > 2.5) {
      stuck = 0;
      puck.vx += (W / 2 - puck.x) * 1.2;
      puck.vy += (H / 2 - puck.y) * 1.2;
    }

    // Puck
    puck.x += puck.vx * dt;
    puck.y += puck.vy * dt;
    const fr = Math.pow(0.7, dt);
    puck.vx *= fr;
    puck.vy *= fr;
    // Banden
    if (puck.x < M + KR) { puck.x = M + KR; puck.vx = Math.abs(puck.vx); sound(220, 0.03); }
    if (puck.x > W - M - KR) { puck.x = W - M - KR; puck.vx = -Math.abs(puck.vx); sound(220, 0.03); }
    const inGoal = Math.abs(puck.x - W / 2) < GOAL / 2;
    if (puck.y < M + KR) {
      // im Tor: Puck wird hineingezogen, damit er nicht in der Öffnung liegen bleibt
      if (inGoal) { if (puck.vy > -90) puck.vy = -90; if (puck.y < 0) goal(true); }
      else { puck.y = M + KR; puck.vy = Math.abs(puck.vy); sound(220, 0.03); }
    }
    if (puck.y > H - M - KR) {
      if (inGoal) { if (puck.vy < 90) puck.vy = 90; if (puck.y > H) goal(false); }
      else { puck.y = H - M - KR; puck.vy = -Math.abs(puck.vy); sound(220, 0.03); }
    }
    hit(me, mx, my, dt);
    hit(cpu, cx, cy, dt);
  }

  function paddle(p, c) {
    g.shadowColor = c;
    g.shadowBlur = 18;
    g.fillStyle = c;
    g.beginPath(); g.arc(p.x, p.y, PR, 0, Math.PI * 2); g.fill();
    g.shadowBlur = 0;
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.beginPath(); g.arc(p.x, p.y, PR * 0.45, 0, Math.PI * 2); g.fill();
  }

  function draw() {
    g.fillStyle = flash > 0 ? '#1a0d2e' : '#070313';
    g.fillRect(0, 0, W, H);
    // Spielfeld
    g.strokeStyle = color;
    g.lineWidth = 4;
    g.shadowColor = color;
    g.shadowBlur = 12;
    g.strokeRect(M, M, W - 2 * M, H - 2 * M);
    g.shadowBlur = 0;
    g.strokeStyle = 'rgba(255,43,214,0.6)';
    g.lineWidth = 2;
    g.beginPath(); g.moveTo(M, H / 2); g.lineTo(W - M, H / 2); g.stroke();
    g.beginPath(); g.arc(W / 2, H / 2, 50, 0, Math.PI * 2); g.stroke();
    // Tore
    g.fillStyle = '#000';
    g.fillRect(W / 2 - GOAL / 2, 0, GOAL, M + 2);
    g.fillRect(W / 2 - GOAL / 2, H - M - 2, GOAL, M + 2);
    g.fillStyle = '#ffe600';
    g.fillRect(W / 2 - GOAL / 2 - 4, 0, 4, M + 4);
    g.fillRect(W / 2 + GOAL / 2, 0, 4, M + 4);
    g.fillRect(W / 2 - GOAL / 2 - 4, H - M - 4, 4, M + 4);
    g.fillRect(W / 2 + GOAL / 2, H - M - 4, 4, M + 4);

    paddle(cpu, '#ff3b3b');
    paddle(me, '#2f8bff');
    g.fillStyle = '#fff';
    g.shadowColor = '#fff';
    g.shadowBlur = 10;
    g.beginPath(); g.arc(puck.x, puck.y, KR, 0, Math.PI * 2); g.fill();
    g.shadowBlur = 0;

    // Spielstand
    g.font = `20px ${FONT}`;
    g.textAlign = 'right';
    g.fillStyle = '#ff3b3b';
    g.fillText(String(score[1]), W - 34, H / 2 - 16);
    g.fillStyle = '#2f8bff';
    g.fillText(String(score[0]), W - 34, H / 2 + 36);

    g.textAlign = 'center';
    if (state === 'ready') {
      g.fillStyle = 'rgba(0,0,0,0.6)';
      g.fillRect(0, H / 2 - 70, W, 140);
      g.fillStyle = color;
      g.font = `18px ${FONT}`;
      g.fillText('FIRST TO 5', W / 2, H / 2 - 20);
      g.fillStyle = '#fff';
      g.font = `10px ${FONT}`;
      g.fillText('DRAG OR ARROWS TO MOVE', W / 2, H / 2 + 14);
      g.fillStyle = '#ffe600';
      g.fillText('SPACE / TAP = START', W / 2, H / 2 + 42);
    }
    if (state === 'over') {
      const iWon = score[0] >= WIN;
      g.fillStyle = 'rgba(0,0,0,0.7)';
      g.fillRect(0, 0, W, H);
      g.fillStyle = iWon ? '#39ff14' : '#ff3b3b';
      g.font = `26px ${FONT}`;
      g.fillText(iWon ? 'YOU WIN!' : 'CPU WINS', W / 2, 200);
      g.fillStyle = '#fff';
      g.font = `14px ${FONT}`;
      g.fillText(`${score[0]} : ${score[1]}`, W / 2, 245);
      if (iWon) { g.fillStyle = '#ffe600'; g.fillText('+20 TICKETS', W / 2, 280); }
      g.fillStyle = '#aaa';
      g.font = `12px ${FONT}`;
      g.fillText('SPACE = RETRY', W / 2, 330);
    }
  }

  function loop(now) {
    const dt = Math.min((now - last) / 1000, 0.033);
    last = now;
    if (dt > 0) update(dt);
    draw();
    raf = requestAnimationFrame(loop);
  }

  window.addEventListener('keydown', onKey);
  window.addEventListener('keyup', onKey);
  canvas.addEventListener('pointermove', onPointer);
  canvas.addEventListener('pointerdown', onPointerDown);
  serve(true);
  puck.vx = puck.vy = 0;
  last = performance.now();
  raf = requestAnimationFrame(loop);

  return () => {
    cancelAnimationFrame(raf);
    window.removeEventListener('keydown', onKey);
    window.removeEventListener('keyup', onKey);
    canvas.removeEventListener('pointermove', onPointer);
    canvas.removeEventListener('pointerdown', onPointerDown);
  };
}
