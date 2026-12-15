// REACTION – Leertaste drücken, sobald der Bildschirm grün wird.
// Weniger Millisekunden = besser.

export function start(canvas, { best, sound, tickets, pay }) {
  const g = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;
  const FONT = '"Press Start 2P", monospace';

  let state = 'idle'; // 'idle' | 'wait' | 'go' | 'result'
  let timeout = null;
  let t0 = 0;

  function screen(bg, lines) {
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);
    g.textAlign = 'center';
    g.fillStyle = '#fff';
    for (const [text, size, y, fill] of lines) {
      if (!text) continue;
      g.font = `${size}px ${FONT}`;
      g.fillStyle = fill || '#fff';
      g.fillText(text, W / 2, y);
    }
  }

  function idle() {
    state = 'idle';
    const b = best.get();
    screen('#111', [
      ['REACTION', 26, 180, '#ff2bd6'],
      ['PRESS SPACE TO START', 12, 260],
      [b !== null ? `BEST: ${b} MS` : '', 12, 320, '#ffe600'],
    ]);
  }

  function wait() {
    state = 'wait';
    screen('#7a0019', [
      ['WAIT...', 30, 220],
      ['PRESS ON GREEN', 12, 280],
    ]);
    timeout = setTimeout(go, 1500 + Math.random() * 2500);
  }

  function go() {
    state = 'go';
    t0 = performance.now();
    sound(1200, 0.05);
    screen('#0a8f2a', [['NOW!', 44, 260]]);
  }

  function onKey(e) {
    if (e.code !== 'Space' && e.code !== 'Enter') return;
    e.preventDefault();
    if (e.repeat) return; // Taste gedrückt halten zählt nicht als neuer Druck

    if (state === 'idle' || state === 'result') {
      if (pay && !pay()) return;   // Münze einwerfen
      wait();
    } else if (state === 'wait') {
      clearTimeout(timeout);
      state = 'result';
      sound(150, 0.3, 'sawtooth');
      screen('#222', [
        ['TOO EARLY!', 26, 220, '#ff3b3b'],
        ['SPACE = RETRY', 12, 290, '#ffe600'],
      ]);
    } else if (state === 'go') {
      const ms = Math.round(performance.now() - t0);
      state = 'result';
      const b = best.get();
      const record = b === null || ms < b;
      if (record) best.set(ms);
      tickets?.(ms < 200 ? 10 : ms < 250 ? 6 : ms < 300 ? 4 : ms < 400 ? 2 : 1);
      screen('#111', [
        [`${ms} MS`, 34, 200],
        [record ? 'NEW RECORD!' : `BEST: ${b} MS`, 14, 260, record ? '#39ff14' : '#ffe600'],
        ['SPACE = RETRY', 12, 330, '#aaa'],
      ]);
    }
  }

  window.addEventListener('keydown', onKey);
  idle();

  return () => {
    clearTimeout(timeout);
    window.removeEventListener('keydown', onKey);
  };
}
