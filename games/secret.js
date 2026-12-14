// ??? – der Geheimautomat. Wer den Code kennt, schaltet den PARTY MODE frei.
// Der Code hängt als Kritzelei an der Wand neben dem Automaten.
// Beim Freischalten wird das Ereignis 'arcade:party' an window geschickt (main.js hört darauf).

const CODE = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight'];
const ARROWS = { ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→' };

export function start(canvas, { best, sound, tickets }) {
  const g = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;
  const FONT = '"Press Start 2P", monospace';
  const ARROW_FONT = 'bold 34px system-ui, sans-serif';   // die Pixelschrift hat keine Pfeile

  let input = [];
  let state = 'code';          // 'code' | 'party'
  let shake = 0;
  let raf;
  let t0 = performance.now();

  function onKey(e) {
    if (ARROWS[e.code]) {
      e.preventDefault();
      if (state !== 'code') return;
      if (input.length >= CODE.length) input = [];
      input.push(e.code);
      if (e.code !== CODE[input.length - 1]) {
        sound(110, 0.25, 'sawtooth');
        shake = 0.4;
        input = [];
      } else {
        sound(500 + input.length * 80, 0.06);
      }
    } else if (e.code === 'Space' || e.code === 'Enter') {
      e.preventDefault();
      if (state === 'code' && input.length === CODE.length) unlock();
      else if (state === 'code') { sound(110, 0.2, 'sawtooth'); shake = 0.3; input = []; }
    }
  }

  function unlock() {
    state = 'party';
    if (best.get() === null) tickets?.(100);   // Belohnung beim ersten Mal
    best.set((best.get() || 0) + 1);
    [523, 659, 784, 1047, 1319].forEach((f, i) => setTimeout(() => sound(f, 0.12), i * 90));
    window.dispatchEvent(new CustomEvent('arcade:party'));
  }

  function draw(now) {
    const t = (now - t0) / 1000;
    if (shake > 0) shake -= 1 / 60;
    g.save();
    if (shake > 0) g.translate((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14);
    g.fillStyle = '#000';
    g.fillRect(-20, -20, W + 40, H + 40);

    // Störstreifen wie bei einem kaputten Fernseher
    for (let i = 0; i < 14; i++) {
      g.fillStyle = `rgba(255,255,255,${Math.random() * 0.05})`;
      g.fillRect(0, Math.random() * H, W, 2 + Math.random() * 6);
    }

    g.textAlign = 'center';
    if (state === 'code') {
      const glitch = Math.random() < 0.08 ? (Math.random() - 0.5) * 16 : 0;
      g.font = `40px ${FONT}`;
      g.fillStyle = '#ff2bd6';
      g.fillText('???', W / 2 - 3 + glitch, 130);
      g.fillStyle = '#00e5ff';
      g.fillText('???', W / 2 + 3 - glitch, 130);
      g.fillStyle = '#fff';
      g.fillText('???', W / 2, 130);
      g.font = `14px ${FONT}`;
      g.fillText('ENTER THE CODE', W / 2, 190);

      // 8 Felder für den Code
      const size = 44;
      const startX = W / 2 - (CODE.length * size) / 2;
      for (let i = 0; i < CODE.length; i++) {
        const x = startX + i * size;
        g.strokeStyle = i < input.length ? '#39ff14' : '#444';
        g.lineWidth = 3;
        g.strokeRect(x + 4, 230, size - 8, size + 6);
        if (input[i]) {
          g.fillStyle = '#39ff14';
          g.font = ARROW_FONT;
          g.fillText(ARROWS[input[i]], x + size / 2, 268);
        }
      }
      g.font = `10px ${FONT}`;
      g.fillStyle = input.length === CODE.length && Math.floor(t * 3) % 2 ? '#ffe600' : '#777';
      g.fillText(input.length === CODE.length ? 'NOW PRESS START!' : 'ARROWS / SWIPE', W / 2, 330);
      g.fillStyle = '#555';
      g.fillText('THE WALLS HAVE EARS...', W / 2, 420);
    } else {
      // Party!
      for (let i = 0; i < 40; i++) {
        g.fillStyle = `hsl(${(i * 37 + t * 200) % 360},100%,60%)`;
        const x = (i * 97 + t * 60 * (1 + (i % 3))) % W;
        const y = (i * 53 + t * 140 * (1 + (i % 4))) % H;
        g.fillRect(x, y, 8, 8);
      }
      g.font = `30px ${FONT}`;
      g.fillStyle = `hsl(${(t * 120) % 360},100%,65%)`;
      g.fillText('PARTY MODE', W / 2, 200);
      g.fillText('UNLOCKED!', W / 2, 250);
      g.fillStyle = '#fff';
      g.font = `11px ${FONT}`;
      g.fillText('GO TO THE DANCE FLOOR', W / 2, 320);
      if (best.get() === 1) {
        g.fillStyle = '#ffe600';
        g.fillText('+100 TICKETS', W / 2, 360);
      }
    }
    g.restore();
    raf = requestAnimationFrame(draw);
  }

  window.addEventListener('keydown', onKey);
  raf = requestAnimationFrame(draw);

  return () => {
    cancelAnimationFrame(raf);
    window.removeEventListener('keydown', onKey);
  };
}
