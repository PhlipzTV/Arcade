// JOB: TELLER SPÜLEN im DINER. 40 Sekunden.
// Auf jedem Teller zeigen Pfeile, in welche Richtung man schrubben muss – der Reihe nach drücken
// (Pfeiltasten, WASD, Wischen oder Steuerkreuz). Falsche Richtung = kurz Seifenschaum im Gesicht.
// Lohn: 1 Münze pro sauberem Teller (über earn(n) von main.js). Bestwert = Teller.

export function start(canvas, { color, best, sound, earn }) {
  const g = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;
  const FONT = '"Press Start 2P", monospace';
  const ROUND = 40;
  const DIRS = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'];
  const ARROW = { ArrowUp: '↑', ArrowRight: '→', ArrowDown: '↓', ArrowLeft: '←' };
  const KEYMAP = { KeyW: 'ArrowUp', KeyD: 'ArrowRight', KeyS: 'ArrowDown', KeyA: 'ArrowLeft' };

  let state = 'ready', timeLeft = 0, plates = 0, seq = [], pos = 0, dirt = [], foam = 0, bubbles = [], shine = 0;
  let raf, last;

  function newPlate() {
    const n = Math.min(3 + Math.floor(plates / 3), 7);
    seq = Array.from({ length: n }, () => DIRS[Math.floor(Math.random() * 4)]);
    pos = 0;
    dirt = Array.from({ length: n }, () => ({ a: Math.random() * Math.PI * 2, r: 30 + Math.random() * 60, s: 10 + Math.random() * 14 }));
  }

  function newGame() {
    state = 'play';
    timeLeft = ROUND;
    plates = 0; foam = 0; bubbles = []; shine = 0;
    newPlate();
  }

  function end() {
    state = 'over';
    const pay = plates;
    const b = best.get();
    if (b === null || plates > b) best.set(plates);
    if (pay > 0) earn?.(pay);
    [523, 659, 784].forEach((f, i) => setTimeout(() => sound(f, 0.12, 'square'), i * 110));
  }

  function onKey(e) {
    if (e.type !== 'keydown') return;
    const code = KEYMAP[e.code] || e.code;
    if (e.code === 'Space' || e.code === 'Enter') {
      e.preventDefault();
      if (state !== 'play' && !e.repeat) newGame();
      return;
    }
    if (!ARROW[code]) return;
    e.preventDefault();
    if (state === 'ready') { newGame(); }
    if (state !== 'play' || foam > 0) return;
    if (code === seq[pos]) {
      pos++;
      sound(600 + pos * 80, 0.04, 'triangle', 0.05);
      for (let i = 0; i < 5; i++) bubbles.push({ x: W / 2 + (Math.random() - 0.5) * 200, y: 250 + (Math.random() - 0.5) * 160, r: 4 + Math.random() * 10, t: 0.8 });
      if (pos >= seq.length) {
        plates++;
        shine = 0.5;
        sound(1568, 0.1, 'square', 0.05);
        newPlate();
      }
    } else {
      foam = 0.8;   // kurz nichts sehen
      sound(120, 0.25, 'sawtooth', 0.06);
    }
  }

  function text(t, size, x, y, fill = '#fff', align = 'center') {
    g.font = `${size}px ${FONT}`;
    g.textAlign = align;
    g.fillStyle = fill;
    g.fillText(t, x, y);
  }

  function draw(dt) {
    // Spülbecken
    g.fillStyle = '#0b1e2a';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#123a4f';
    for (let y = 0; y < H; y += 40) for (let x = (y / 40) % 2 ? 20 : 0; x < W; x += 40) g.fillRect(x, y, 38, 38);
    g.fillStyle = '#7fb6c9';
    g.fillRect(40, 130, W - 80, 250);
    g.fillStyle = '#3d7f9a';
    g.fillRect(50, 140, W - 100, 230);

    if (state !== 'ready') {
      // Teller
      const cx = W / 2, cy = 250;
      g.fillStyle = '#f4f4f8';
      g.beginPath(); g.arc(cx, cy, 105, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#d0d6e0'; g.lineWidth = 6;
      g.beginPath(); g.arc(cx, cy, 75, 0, Math.PI * 2); g.stroke();
      // Dreck (verschwindet Stück für Stück)
      dirt.forEach((d, i) => {
        if (i < pos) return;
        g.fillStyle = i % 2 ? '#8a5a2b' : '#c0392b';
        g.beginPath(); g.arc(cx + Math.cos(d.a) * d.r * 0.8, cy + Math.sin(d.a) * d.r * 0.8, d.s, 0, Math.PI * 2); g.fill();
      });
      if (shine > 0) {
        shine -= dt;
        g.fillStyle = `rgba(255,255,255,${shine * 1.6})`;
        g.beginPath(); g.arc(cx, cy, 110, 0, Math.PI * 2); g.fill();
        text('SPARKLING!', 16, cx, 120, '#39ff14');
      }
      // Pfeile
      seq.forEach((d, i) => {
        const x = W / 2 + (i - (seq.length - 1) / 2) * 52;
        g.fillStyle = i < pos ? '#1d4d2a' : i === pos ? color : '#1b2a3a';
        g.fillRect(x - 22, 400, 44, 44);
        text(ARROW[d], 22, x, 432, i < pos ? '#39ff14' : '#fff');
      });
    }
    bubbles.forEach((b) => {
      b.t -= dt; b.y -= 30 * dt;
      g.strokeStyle = `rgba(255,255,255,${Math.max(0, b.t)})`; g.lineWidth = 2;
      g.beginPath(); g.arc(b.x, b.y, b.r, 0, Math.PI * 2); g.stroke();
    });
    bubbles = bubbles.filter((b) => b.t > 0);

    if (foam > 0) {
      foam -= dt;
      g.fillStyle = `rgba(255,255,255,${Math.min(0.9, foam * 1.5)})`;
      for (let i = 0; i < 14; i++) { g.beginPath(); g.arc((i * 97) % W, 120 + ((i * 53) % 300), 50, 0, Math.PI * 2); g.fill(); }
      text('SPLASH!', 24, W / 2, 260, '#3d7f9a');
    }

    text(`PLATES ${plates ?? 0}`, 14, 16, 36, '#fff', 'left');
    if (state === 'play') text(`${Math.ceil(timeLeft)}s`, 14, W - 16, 36, timeLeft < 6 ? '#ff3b3b' : color, 'right');
    text(`PAY: 1🪙 PER PLATE`, 9, W / 2, 70, '#ffd23f');

    if (state === 'ready') {
      text('DISH DUTY', 30, W / 2, 230, color);
      text('PRESS THE ARROWS', 12, W / 2, 275);
      text('TO SCRUB EACH PLATE', 12, W / 2, 300);
      text('SPACE / TAP = START', 12, W / 2, 350, '#ffe600');
    }
    if (state === 'over') {
      g.fillStyle = 'rgba(0,0,0,0.7)';
      g.fillRect(0, 0, W, H);
      text('SHIFT OVER!', 28, W / 2, 200, '#39ff14');
      text(`${plates} PLATES CLEAN`, 14, W / 2, 245);
      text(`+${plates} 🪙`, 20, W / 2, 290, '#ffd23f');
      text('SPACE = WORK AGAIN', 12, W / 2, 350, '#ffe600');
    }
  }

  function loop(t) {
    const dt = Math.min(0.05, (t - (last ?? t)) / 1000);
    last = t;
    if (state === 'play') {
      timeLeft -= dt;
      if (timeLeft <= 0) end();
    }
    draw(dt);
    raf = requestAnimationFrame(loop);
  }

  window.addEventListener('keydown', onKey);
  raf = requestAnimationFrame(loop);
  return () => {
    cancelAnimationFrame(raf);
    window.removeEventListener('keydown', onKey);
  };
}
