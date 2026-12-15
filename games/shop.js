// Laden-Theke: Speisekarte mit Hoch/Runter auswählen, Leertaste/A = kaufen.
// Mit Maus/Finger direkt auf einen Artikel tippen.
// Bekommt von main.js: shop (Name, Farbe, Artikel), coins(), owns(item) -> false | 'OWNED' | 'WEARING',
// buy(item) -> { ok, msg, close } und (im Klamottenladen) avatar(g, x, y, größe) = deine Figur malen.
// Mehr als 5 Artikel: die Liste scrollt mit. shop.hint = anderer Hilfetext unten, item.tag = Text statt Preis.
// Wird auch als Kleiderschrank benutzt (main.js: openWardrobe).

export function start(canvas, { color, sound, shop, coins, owns, buy, close, avatar }) {
  const g = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;
  const FONT = '"Press Start 2P", monospace';
  const items = shop.items;
  const TOP = 120, ROW = 56, VISIBLE = 5;
  let sel = 0;
  let first = 0;            // oberste sichtbare Zeile
  let msg = 'WELCOME!', msgColor = '#fff', msgT = 2;
  let raf, last;
  let bump = 0;

  function choose() {
    const item = items[sel];
    const r = buy(item);
    msg = r.msg;
    msgColor = r.ok ? '#39ff14' : '#ff3b3b';
    msgT = 2.5;
    if (r.ok) { sound(988, 0.08, 'square'); setTimeout(() => sound(1319, 0.12, 'square'), 90); bump = 1; }
    else sound(160, 0.2, 'sawtooth');
    if (r.close) setTimeout(close, 700);
  }

  function onKey(e) {
    if (e.type !== 'keydown') return;
    if (e.code === 'ArrowUp' || e.code === 'KeyW') { e.preventDefault(); sel = (sel + items.length - 1) % items.length; sound(500, 0.03, 'square', 0.04); }
    if (e.code === 'ArrowDown' || e.code === 'KeyS') { e.preventDefault(); sel = (sel + 1) % items.length; sound(500, 0.03, 'square', 0.04); }
    if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); if (!e.repeat) choose(); }
  }
  function onDown(e) {
    const r = canvas.getBoundingClientRect();
    const y = ((e.clientY - r.top) / r.height) * H;
    const row = Math.floor((y - TOP + ROW / 2 - 6) / ROW);
    if (row < 0 || row >= VISIBLE) return;
    const i = first + row;
    if (i >= items.length) return;
    sel = i;
    if (e.pointerType === 'mouse') choose();   // Finger: main.js macht aus dem Tippen die Leertaste
  }

  function text(t, size, x, y, fill = '#fff', align = 'left') {
    g.font = `${size}px ${FONT}`;
    g.textAlign = align;
    g.fillStyle = fill;
    g.fillText(t, x, y);
  }

  function draw(dt) {
    g.fillStyle = '#0d0820';
    g.fillRect(0, 0, W, H);
    // Kopf
    g.shadowColor = color; g.shadowBlur = 18;
    text(shop.name, 26, W / 2, 56, color, 'center');
    g.shadowBlur = 0;
    bump = Math.max(0, bump - dt * 3);
    text(`🪙 ${coins()}`, 14 + bump * 6, W - 18, 92, '#ffd23f', 'right');
    if (avatar) avatar(g, 44, 100, 0.42);
    else text('MENU', 12, 18, 92, '#aaa');

    // Ausschnitt so verschieben, dass die Auswahl sichtbar ist
    if (sel < first) first = sel;
    if (sel >= first + VISIBLE) first = sel - VISIBLE + 1;
    if (first > 0) text('▲', 10, W / 2, TOP - 34, '#9ad', 'center');
    if (first + VISIBLE < items.length) text('▼ MORE', 10, W / 2, TOP + VISIBLE * ROW - 18, '#9ad', 'center');

    items.slice(first, first + VISIBLE).forEach((it, row) => {
      const i = first + row;
      const y = TOP + row * ROW;
      const isSel = i === sel;
      if (isSel) {
        g.fillStyle = 'rgba(255,255,255,0.08)';
        g.fillRect(10, y - 26, W - 20, ROW - 8);
        g.strokeStyle = color; g.lineWidth = 3;
        g.strokeRect(10, y - 26, W - 20, ROW - 8);
      }
      const owned = owns(it);
      const wear = it.effect === 'wear';
      text((isSel ? '▶ ' : '  ') + it.name, 13, 18, y, owned && !wear ? '#777' : '#fff');
      const price = it.tag || owned || (it.price === 0 ? 'FREE' : `${it.price}🪙`);
      const pc = owned === 'WEARING' ? '#39ff14' : owned ? (wear ? '#9ad' : '#777') : it.price === 0 ? '#39ff14' : '#ffd23f';
      text(price, owned ? 11 : 13, W - 20, y, pc, 'right');
      if (isSel) text(owned && wear ? (owned === 'WEARING' ? 'SPACE = TAKE OFF' : 'SPACE = PUT ON') : it.desc, 9, 42, y + 18, '#9ad');
    });

    // Nachricht unten
    if (msgT > 0) {
      msgT -= dt;
      g.globalAlpha = Math.min(1, msgT * 2);
      text(msg, 12, W / 2, H - 62, msgColor, 'center');
      g.globalAlpha = 1;
    }
    text(shop.hint || 'UP/DOWN + SPACE = BUY', 10, W / 2, H - 24, '#ffe600', 'center');
  }

  function loop(t) {
    const dt = Math.min(0.05, (t - (last ?? t)) / 1000);
    last = t;
    draw(dt);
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
