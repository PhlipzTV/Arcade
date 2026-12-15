// BOWLING – 5 Durchgänge, pro Durchgang 2 Würfe.
// 1. Leertaste: Startposition festlegen (Kugel wandert hin und her)
// 2. Leertaste: Richtung festlegen (Pfeil schwingt), dann rollt die Kugel.
// Punkte: umgeworfene Pins, Strike +10 extra, Spare +5 extra. Tickets = Punkte / 8.

export function start(canvas, { color, best, sound, tickets, pay }) {
  const g = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  const FONT = '"Press Start 2P", monospace';
  const LANE_L = 150, LANE_R = 330, GUTTER = 18;
  const BALL_R = 13, PIN_R = 8;
  const FRAMES = 5;

  let state = 'ready';   // ready | aim | angle | roll | over
  let frame = 0, roll = 0;
  let frames = [];       // [{ a, b, bonus }]
  let pins = [];
  let ball = null;
  let aimX = 0, aimT = 0, angle = 0;
  let msg = '', msgT = 0;
  let settle = 0;
  let raf, last;

  function rackPins() {
    pins = [];
    const cx = (LANE_L + LANE_R) / 2;
    for (let row = 0; row < 4; row++) {
      for (let i = 0; i <= row; i++) {
        pins.push({ x: cx + (i - row / 2) * 26, y: 150 - row * 24, vx: 0, vy: 0, down: false, gone: false, x0: 0, y0: 0 });
      }
    }
    pins.forEach((p) => { p.x0 = p.x; p.y0 = p.y; });
  }

  function newGame() {
    if (pay && !pay()) return;
    frame = 0; roll = 0; frames = [];
    rackPins();
    startAim();
  }
  function startAim() {
    state = 'aim';
    aimT = 0;
    ball = null;
  }
  function say(t, ms = 1.4) { msg = t; msgT = ms; }

  function throwBall() {
    const speed = 470;
    ball = { x: aimX, y: 440, vx: Math.sin(angle) * speed, vy: -Math.cos(angle) * speed, gutter: false };
    state = 'roll';
    settle = 0;
    sound(110, 0.4, 'triangle', 0.08);
  }

  function endRoll() {
    const knocked = pins.filter((p) => p.down && !p.gone).length;
    pins.forEach((p) => { if (p.down) p.gone = true; });
    const standing = pins.filter((p) => !p.gone).length;
    if (!frames[frame]) frames[frame] = { a: 0, b: null, bonus: 0 };
    const f = frames[frame];
    if (roll === 0) {
      f.a = knocked;
      if (standing === 0) {
        f.bonus = 10;
        say('STRIKE!', 1.8);
        [523, 659, 784, 1047].forEach((fr, i) => setTimeout(() => sound(fr, 0.1, 'square'), i * 80));
        return nextFrame();
      }
      say(knocked ? `${knocked} PINS` : 'GUTTER BALL...');
      roll = 1;
      // umgefallene Pins wegräumen, die anderen bleiben stehen
      pins.forEach((p) => { p.vx = p.vy = 0; });
      return startAim();
    }
    f.b = knocked;
    if (standing === 0) {
      f.bonus = 5;
      say('SPARE!', 1.6);
      [659, 880].forEach((fr, i) => setTimeout(() => sound(fr, 0.12, 'square'), i * 90));
    } else say(`${knocked} PINS`);
    nextFrame();
  }

  function nextFrame() {
    frame++;
    roll = 0;
    if (frame >= FRAMES) return gameOver();
    rackPins();
    startAim();
  }

  function total() {
    return frames.reduce((s, f) => s + (f?.a || 0) + (f?.b || 0) + (f?.bonus || 0), 0);
  }

  function gameOver() {
    state = 'over';
    const score = total();
    const b = best.get();
    if (b === null || score > b) best.set(score);
    const t = Math.floor(score / 8);
    if (t > 0) tickets(t);
    sound(392, 0.15); setTimeout(() => sound(523, 0.3), 150);
  }

  // ---------- Physik ----------
  function step(dt) {
    if (state === 'aim') {
      aimT += dt;
      aimX = (LANE_L + LANE_R) / 2 + Math.sin(aimT * 2.2) * ((LANE_R - LANE_L) / 2 - BALL_R - 4);
    }
    if (state === 'angle') {
      aimT += dt;
      angle = Math.sin(aimT * 2.6) * 0.16;
    }
    if (state !== 'roll') return;

    if (ball) {
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
      // Rinne
      if (!ball.gutter && (ball.x < LANE_L + BALL_R * 0.4 || ball.x > LANE_R - BALL_R * 0.4)) {
        ball.gutter = true;
        ball.x = ball.x < (LANE_L + LANE_R) / 2 ? LANE_L - GUTTER / 2 : LANE_R + GUTTER / 2;
        ball.vx = 0;
        sound(90, 0.3, 'sawtooth', 0.05);
      }
      if (!ball.gutter) {
        for (const p of pins) {
          if (p.gone) continue;
          const dx = p.x - ball.x, dy = p.y - ball.y;
          const d = Math.hypot(dx, dy);
          if (d < BALL_R + PIN_R && d > 0) {
            const nx = dx / d, ny = dy / d;
            const sp = Math.hypot(ball.vx, ball.vy);
            p.vx += nx * sp * 0.75 + ball.vx * 0.15;
            p.vy += ny * sp * 0.75 + ball.vy * 0.15;
            ball.vx -= nx * sp * 0.08;
            ball.vy *= 0.94;
            p.x = ball.x + nx * (BALL_R + PIN_R);
            p.y = ball.y + ny * (BALL_R + PIN_R);
            if (!p.down) { p.down = true; sound(300 + Math.random() * 300, 0.05, 'square', 0.05); }
          }
        }
      }
      // Kugel raus oder liegen geblieben → Wurf vorbei
      if (ball.y < -20 || ball.y > H + 20 || Math.hypot(ball.vx, ball.vy) < 40) ball = null;
    }
    // Pins untereinander
    for (const p of pins) {
      if (p.gone) continue;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.pow(0.12, dt);
      p.vy *= Math.pow(0.12, dt);
    }
    for (let i = 0; i < pins.length; i++) {
      const a = pins[i];
      if (a.gone) continue;
      for (let j = i + 1; j < pins.length; j++) {
        const b = pins[j];
        if (b.gone) continue;
        const dx = b.x - a.x, dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d < PIN_R * 2 && d > 0) {
          const nx = dx / d, ny = dy / d;
          const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
          if (rel > 0) {
            a.vx -= rel * nx * 0.9; a.vy -= rel * ny * 0.9;
            b.vx += rel * nx * 0.9; b.vy += rel * ny * 0.9;
            if (rel > 40) { a.down = true; b.down = true; sound(500 + Math.random() * 400, 0.04, 'square', 0.04); }
          }
          const push = (PIN_R * 2 - d) / 2;
          a.x -= nx * push; a.y -= ny * push;
          b.x += nx * push; b.y += ny * push;
        }
      }
    }
    // Pins, die aus der Bahn fliegen, sind um
    for (const p of pins) if (!p.gone && (p.x < LANE_L || p.x > LANE_R || p.y < 20)) p.down = true;

    const moving = pins.some((p) => !p.gone && Math.hypot(p.vx, p.vy) > 8);
    if (!ball && !moving) {
      settle += dt;
      if (settle > 0.5) endRoll();
    }
  }

  // ---------- Malen ----------
  function text(t, size, x, y, fill = '#fff', align = 'center') {
    g.font = `${size}px ${FONT}`;
    g.textAlign = align;
    g.fillStyle = fill;
    g.fillText(t, x, y);
  }

  function draw() {
    g.fillStyle = '#0b0718';
    g.fillRect(0, 0, W, H);
    // Bahn (Holz) + Rinnen
    const grd = g.createLinearGradient(LANE_L, 0, LANE_R, 0);
    grd.addColorStop(0, '#c98f45'); grd.addColorStop(0.5, '#e0b070'); grd.addColorStop(1, '#c98f45');
    g.fillStyle = grd;
    g.fillRect(LANE_L, 0, LANE_R - LANE_L, H);
    g.fillStyle = 'rgba(0,0,0,0.08)';
    for (let x = LANE_L; x < LANE_R; x += 15) g.fillRect(x, 0, 1, H);
    g.fillStyle = '#2a2238';
    g.fillRect(LANE_L - GUTTER, 0, GUTTER, H);
    g.fillRect(LANE_R, 0, GUTTER, H);
    // Zielpfeile auf der Bahn
    g.fillStyle = 'rgba(120,40,20,0.5)';
    for (let i = 0; i < 5; i++) {
      const x = LANE_L + 30 + i * 30;
      g.beginPath(); g.moveTo(x, 300); g.lineTo(x - 6, 312); g.lineTo(x + 6, 312); g.fill();
    }
    g.fillStyle = color;
    g.fillRect(LANE_L, 420 - 1, LANE_R - LANE_L, 2);   // Foullinie

    // Pins
    for (const p of pins) {
      if (p.gone) continue;
      if (p.down) {
        g.fillStyle = '#ddd';
        g.beginPath(); g.ellipse(p.x, p.y, PIN_R + 3, PIN_R - 2, Math.atan2(p.vy, p.vx), 0, Math.PI * 2); g.fill();
      } else {
        g.fillStyle = '#fff';
        g.beginPath(); g.arc(p.x, p.y, PIN_R, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#d8282a';
        g.beginPath(); g.arc(p.x, p.y, PIN_R * 0.45, 0, Math.PI * 2); g.fill();
      }
    }
    // Kugel
    const bx = ball ? ball.x : aimX;
    const by = ball ? ball.y : 440;
    if (state === 'aim' || state === 'angle' || ball) {
      g.fillStyle = '#1a2a55';
      g.beginPath(); g.arc(bx, by, BALL_R, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#7c4dff';
      g.beginPath(); g.arc(bx - 4, by - 4, 3, 0, Math.PI * 2); g.fill();
    }
    if (state === 'angle') {
      g.strokeStyle = '#ffe600'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(aimX, 440); g.lineTo(aimX + Math.sin(angle) * 120, 440 - Math.cos(angle) * 120); g.stroke();
    }

    // Anzeigetafel links
    g.fillStyle = 'rgba(0,0,0,0.5)';
    g.fillRect(8, 8, 128, 30 + FRAMES * 30);
    text('FRAME', 9, 72, 28, color);
    for (let i = 0; i < FRAMES; i++) {
      const f = frames[i];
      const y = 56 + i * 30;
      text(String(i + 1), 9, 22, y, i === frame && state !== 'over' ? '#ffe600' : '#888', 'left');
      const a = f ? (f.bonus === 10 ? 'X' : String(f.a)) : '-';
      const b = f ? (f.bonus === 10 ? '' : f.bonus === 5 ? '/' : f.b === null ? '-' : String(f.b)) : '-';
      text(`${a} ${b}`, 10, 124, y, '#fff', 'right');
    }
    text('SCORE', 9, W - 72, 28, color);
    text(String(total()), 20, W - 72, 60, '#fff');
    const bst = best.get();
    text('BEST', 8, W - 72, 90, '#888');
    text(bst === null ? '-' : String(bst), 12, W - 72, 110, '#aaa');

    // Hinweise
    if (state === 'aim') text('SPACE = POSITION', 10, W - 72, 440, '#ffe600');
    if (state === 'angle') text('SPACE = THROW!', 8, W - 72, 440, '#ffe600');
    if (msgT > 0) {
      g.globalAlpha = Math.min(1, msgT * 2);
      g.shadowColor = color; g.shadowBlur = 16;
      text(msg, 22, (LANE_L + LANE_R) / 2, 250, '#fff');
      g.shadowBlur = 0;
      g.globalAlpha = 1;
    }
    if (state === 'ready' || state === 'over') {
      g.fillStyle = 'rgba(5,2,10,0.8)';
      g.fillRect(0, 160, W, 170);
      g.shadowColor = color; g.shadowBlur = 18;
      text(state === 'over' ? `SCORE ${total()}` : 'BOWLING', 30, W / 2, 220, color);
      g.shadowBlur = 0;
      if (state === 'over') text(`+${Math.floor(total() / 8)} TICKETS`, 12, W / 2, 255, '#ffe600');
      text('5 FRAMES - STRIKE = +10 BONUS', 9, W / 2, 280, '#aaa');
      text('PRESS SPACE', 14, W / 2, 312, '#fff');
    }
  }

  function onKey(e) {
    if (e.code !== 'Space' && e.code !== 'Enter') return;
    e.preventDefault();
    if (e.repeat) return;
    if (state === 'ready' || state === 'over') newGame();
    else if (state === 'aim') { state = 'angle'; aimT = 0; sound(600, 0.05, 'square', 0.05); }
    else if (state === 'angle') throwBall();
  }

  function loop(t) {
    const dt = Math.min(0.033, (t - (last ?? t)) / 1000);
    last = t;
    // in kleinen Schritten rechnen, damit nichts durch Pins durchrutscht
    for (let i = 0; i < 4; i++) step(dt / 4);
    msgT = Math.max(0, msgT - dt);
    draw();
    raf = requestAnimationFrame(loop);
  }

  rackPins();
  window.addEventListener('keydown', onKey);
  raf = requestAnimationFrame(loop);
  return () => {
    cancelAnimationFrame(raf);
    window.removeEventListener('keydown', onKey);
  };
}
