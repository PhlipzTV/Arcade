// CLAW – der Greifautomat. Der Greifer fährt hin und her, Leertaste (oder Tippen) lässt ihn fallen.
// 5 Versuche pro Runde. Jeder gewonnene Preis = 10 Tickets.

export function start(canvas, { color, best, sound, tickets, pay }) {
  const g = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;
  const FONT = '"Press Start 2P", monospace';
  const FLOOR = 410;           // Boden im Kasten
  const TOP = 70;              // höchster Punkt des Greifers
  const CHUTE = { x: 30, w: 70 };
  const COLORS = ['#ff2bd6', '#00e5ff', '#ffe600', '#39ff14', '#7c4dff', '#ff8a00'];
  const TRIES = 5;

  let prizes, claw, state, tries, won, raf, last, msg, msgT;

  function reset() {
    prizes = [];
    for (let i = 0; i < 11; i++) {
      prizes.push({
        x: 130 + i * 29 + (Math.random() - 0.5) * 10,
        y: FLOOR - 18 - (i % 2) * 14,
        stack: i % 2 === 1,
        r: 18,
        c: COLORS[i % COLORS.length],
        vy: 0,
        face: Math.random() < 0.5,
      });
    }
    claw = { x: 250, y: TOP, dir: 1, open: 1, held: null, t: 0 };
    tries = TRIES;
    won = 0;
    state = 'ready';
    msg = '';
  }

  function say(text) { msg = text; msgT = 1.4; }

  function onKey(e) {
    if (e.code !== 'Space' && e.code !== 'Enter') return;
    e.preventDefault();
    if (e.repeat) return;
    if (state === 'over') { reset(); return; }
    if (state === 'ready' && pay && !pay()) return;   // neue Runde = Münze einwerfen
    if (state === 'ready' || state === 'move') {
      state = 'down';
      sound(440, 0.08);
    }
  }

  // Preis unter dem Greifer suchen (der oberste zuerst)
  function prizeBelow() {
    let bestP = null;
    for (const p of prizes) {
      if (Math.abs(p.x - claw.x) < 20 && (!bestP || p.y < bestP.y)) bestP = p;
    }
    return bestP;
  }

  function update(dt) {
    if (msgT > 0) msgT -= dt;
    // fallende Preise
    for (const p of prizes) {
      if (p === claw.held) continue;
      // obere Reihe liegt nur auf, solange darunter noch ein Nachbar ist
      const supported = p.stack && prizes.some((q) => q !== p && !q.stack && q !== claw.held && Math.abs(q.x - p.x) < 30);
      if (p.stack && !supported) p.stack = false;
      const ground = FLOOR - p.r - (p.stack ? 14 : 0);
      if (p.y < ground) {
        p.vy += 900 * dt;
        p.y = Math.min(ground, p.y + p.vy * dt);
        if (p.y === ground) { p.vy = 0; sound(180, 0.05, 'triangle'); }
      }
    }

    if (state === 'ready' && pay && !pay()) return;   // neue Runde = Münze einwerfen
    if (state === 'ready' || state === 'move') {
      claw.x += claw.dir * 150 * dt;
      if (claw.x > W - 40) { claw.x = W - 40; claw.dir = -1; }
      if (claw.x < 130) { claw.x = 130; claw.dir = 1; }
    } else if (state === 'down') {
      claw.y += 230 * dt;
      const p = prizeBelow();
      const stopAt = p ? p.y - p.r - 6 : FLOOR - 30;
      if (claw.y >= stopAt) { claw.y = stopAt; state = 'grab'; claw.t = 0.35; }
    } else if (state === 'grab') {
      claw.t -= dt;
      claw.open = Math.max(0, claw.t / 0.35);
      if (claw.t <= 0) {
        const p = prizeBelow();
        if (p && Math.abs(p.x - claw.x) < 16 && Math.random() < 0.8) {
          claw.held = p;
          sound(660, 0.06);
        }
        state = 'up';
        claw.slip = Math.random() < 0.3;   // manchmal rutscht der Preis wieder raus ...
      }
    } else if (state === 'up') {
      claw.y -= 160 * dt;
      if (claw.held && claw.slip && claw.y < 230) {
        claw.held.vy = 0;
        claw.held = null;
        say('SO CLOSE!');
        sound(200, 0.2, 'sawtooth');
      }
      if (claw.y <= TOP) { claw.y = TOP; state = 'carry'; }
    } else if (state === 'carry') {
      claw.x -= 200 * dt;
      if (claw.x <= CHUTE.x + CHUTE.w / 2) {
        claw.x = CHUTE.x + CHUTE.w / 2;
        state = 'drop';
        claw.t = 0.5;
        claw.open = 1;
        if (claw.held) {
          won++;
          tickets?.(10);
          say('WINNER! +10');
          sound(880, 0.08);
          setTimeout(() => sound(1320, 0.2), 90);
          prizes.splice(prizes.indexOf(claw.held), 1);
          claw.held = null;
        } else if (msgT <= 0) {
          say('MISSED!');
        }
      }
    } else if (state === 'drop') {
      claw.t -= dt;
      if (claw.t <= 0) {
        tries--;
        if (tries <= 0 || prizes.length === 0) {
          state = 'over';
          const b = best.get();
          if (b === null || won > b) best.set(won);
        } else {
          state = 'move';
          claw.dir = 1;
        }
      }
    }
    if (claw.held) { claw.held.x = claw.x; claw.held.y = claw.y + 30; }
    if (state !== 'grab' && state !== 'drop' && !claw.held && state !== 'down') claw.open = Math.min(1, claw.open + dt * 3);
  }

  function drawPrize(p) {
    g.fillStyle = p.c;
    g.beginPath(); g.arc(p.x, p.y, p.r, 0, Math.PI * 2); g.fill();
    // Ohren + Gesicht
    g.beginPath(); g.arc(p.x - 12, p.y - 14, 6, 0, Math.PI * 2); g.arc(p.x + 12, p.y - 14, 6, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#000';
    g.fillRect(p.x - 7, p.y - 4, 4, 4);
    g.fillRect(p.x + 3, p.y - 4, 4, 4);
    if (p.face) g.fillRect(p.x - 4, p.y + 5, 8, 3);
  }

  function draw() {
    g.fillStyle = '#05020a';
    g.fillRect(0, 0, W, H);
    // Glaskasten
    g.strokeStyle = color;
    g.lineWidth = 4;
    g.shadowColor = color;
    g.shadowBlur = 14;
    g.strokeRect(14, 40, W - 28, FLOOR - 26);
    g.shadowBlur = 0;
    // Ausgabeschacht
    g.fillStyle = '#1b1030';
    g.fillRect(CHUTE.x, FLOOR - 70, CHUTE.w, 70);
    g.fillStyle = color;
    g.font = `8px ${FONT}`;
    g.textAlign = 'center';
    g.fillText('PRIZE', CHUTE.x + CHUTE.w / 2, FLOOR - 78);
    // Boden
    g.fillStyle = '#2a1a40';
    g.fillRect(CHUTE.x + CHUTE.w, FLOOR, W - CHUTE.w - 44, 4);

    prizes.forEach(drawPrize);

    // Seil + Greifer
    g.strokeStyle = '#bbb';
    g.lineWidth = 2;
    g.beginPath(); g.moveTo(claw.x, 40); g.lineTo(claw.x, claw.y); g.stroke();
    g.fillStyle = '#ddd';
    g.fillRect(claw.x - 14, claw.y - 6, 28, 12);
    g.strokeStyle = '#ddd';
    g.lineWidth = 4;
    const spread = 8 + claw.open * 14;
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(claw.x + s * 10, claw.y + 4);
      g.lineTo(claw.x + s * spread, claw.y + 22);
      g.lineTo(claw.x + s * (spread - 8), claw.y + 34);
      g.stroke();
    }

    // Anzeige
    g.textAlign = 'left';
    g.fillStyle = '#fff';
    g.font = `12px ${FONT}`;
    g.fillText(`TRIES ${tries}`, 16, 28);
    g.textAlign = 'right';
    g.fillText(`PRIZES ${won}`, W - 16, 28);
    g.textAlign = 'center';
    if (msgT > 0) {
      g.fillStyle = '#ffe600';
      g.font = `18px ${FONT}`;
      g.fillText(msg, W / 2, 200);
    }
    g.font = `11px ${FONT}`;
    g.fillStyle = '#aaa';
    if (state === 'ready') g.fillText('SPACE / TAP = DROP', W / 2, H - 30);
    if (state === 'over') {
      g.fillStyle = 'rgba(0,0,0,0.7)';
      g.fillRect(0, 0, W, H);
      g.fillStyle = color;
      g.font = `26px ${FONT}`;
      g.fillText('GAME OVER', W / 2, 200);
      g.fillStyle = '#fff';
      g.font = `14px ${FONT}`;
      g.fillText(`${won} PRIZES`, W / 2, 245);
      g.fillStyle = '#ffe600';
      g.font = `12px ${FONT}`;
      g.fillText('SPACE = RETRY', W / 2, 300);
    }
  }

  function loop(now) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    update(dt);
    draw();
    raf = requestAnimationFrame(loop);
  }

  window.addEventListener('keydown', onKey);
  reset();
  last = performance.now();
  raf = requestAnimationFrame(loop);

  return () => {
    cancelAnimationFrame(raf);
    window.removeEventListener('keydown', onKey);
  };
}
