// ARCADE PASS – dein Status. Gibt's im GADGETS-Laden, öffnet sich mit P (Handy: 🪪-Knopf).
// 3 Seiten, mit Links/Rechts (oder Wischen / Leertaste) umblättern.
// Bekommt von main.js: status() -> { rank, next, xp, rows, scores, stuff, outfit } und avatar(g, x, y, größe).

export function start(canvas, { color, sound, status, avatar }) {
  const g = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;
  const FONT = '"Press Start 2P", monospace';
  const PAGES = ['ME', 'HIGHSCORES', 'STUFF'];
  let page = 0;
  let raf;
  const data = status();

  function text(t, size, x, y, fill = '#fff', align = 'left') {
    g.font = `${size}px ${FONT}`;
    g.textAlign = align;
    g.fillStyle = fill;
    g.fillText(t, x, y);
  }
  // Liste "NAME ........ WERT"
  function list(rows, x0, x1, y0, gap, size = 11) {
    rows.forEach(([k, v, c], i) => {
      const y = y0 + i * gap;
      text(k, size, x0, y, c || '#9ad');
      text(String(v), size, x1, y, '#fff', 'right');
    });
  }

  function draw(t) {
    g.fillStyle = '#0a0f1f';
    g.fillRect(0, 0, W, H);
    // Kartenrahmen
    g.strokeStyle = color; g.lineWidth = 4;
    g.shadowColor = color; g.shadowBlur = 16;
    g.strokeRect(12, 12, W - 24, H - 24);
    g.shadowBlur = 0;
    // Reiter oben
    PAGES.forEach((p, i) => {
      const x = 24 + i * 148;
      g.fillStyle = i === page ? color : 'rgba(255,255,255,0.08)';
      g.fillRect(x, 24, 138, 30);
      text(p, 9, x + 69, 44, i === page ? '#0a0f1f' : '#9ad', 'center');
    });

    if (page === 0) {
      // Figur + Rang
      g.fillStyle = 'rgba(255,255,255,0.05)';
      g.fillRect(26, 70, 150, 236);
      avatar(g, 101, 290, 1.0);
      text('RANK', 9, 196, 90, '#9ad');
      g.shadowColor = '#ffd23f'; g.shadowBlur = 12;
      text(data.rank, data.rank.length > 9 ? 14 : 18, 196, 118, '#ffd23f');
      g.shadowBlur = 0;
      text(`XP ${data.xp}`, 10, 196, 142, '#fff');
      // Balken bis zum nächsten Rang
      const bw = W - 196 - 28;
      g.fillStyle = 'rgba(255,255,255,0.12)';
      g.fillRect(196, 152, bw, 12);
      g.fillStyle = color;
      g.fillRect(196, 152, bw * data.progress, 12);
      text(data.next ? `NEXT: ${data.next}` : 'MAX RANK!', 8, 196, 182, '#9ad');
      list(data.rows.slice(0, 4), 196, W - 28, 214, 26, 10);
      list(data.rows.slice(4), 28, W - 28, 336, 24, 10);
    } else if (page === 1) {
      text('YOUR BEST SCORES', 12, W / 2, 86, '#ffd23f', 'center');
      const gap = Math.min(26, 340 / data.scores.length);
      list(data.scores, 30, W - 30, 120, gap, 10);
    } else {
      text('YOUR STUFF', 12, W / 2, 86, '#ffd23f', 'center');
      list(data.stuff, 30, W - 30, 124, 30, 11);
    }

    // Fuß
    const blink = Math.floor(t / 500) % 2;
    text('ARCADE PASS', 9, 26, H - 26, color);
    if (blink) text('< > = PAGE', 9, W - 26, H - 26, '#ffe600', 'right');
  }

  function turn(d) {
    page = (page + d + PAGES.length) % PAGES.length;
    sound(700 + page * 120, 0.05, 'square', 0.05);
  }
  function onKey(e) {
    if (e.code === 'ArrowRight' || e.code === 'KeyD' || e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); turn(1); }
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') { e.preventDefault(); turn(-1); }
  }
  function onDown(e) {
    const r = canvas.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * W;
    const y = ((e.clientY - r.top) / r.height) * H;
    if (y < 60 && e.pointerType === 'mouse') { page = Math.max(0, Math.min(2, Math.floor((x - 24) / 148))); sound(800, 0.05, 'square', 0.05); }
  }
  function loop(t) {
    draw(t);
    raf = requestAnimationFrame(loop);
  }
  window.addEventListener('keydown', onKey);
  canvas.addEventListener('pointerdown', onDown);
  raf = requestAnimationFrame(loop);
  return () => {
    cancelAnimationFrame(raf);
    window.removeEventListener('keydown', onKey);
    canvas.removeEventListener('pointerdown', onDown);
  };
}
