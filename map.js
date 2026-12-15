// Karte (Taste M, Handy: 🗺-Knopf): alles von oben – Halle, Läden, Häuser, Münzen, du und dein Pizza-Ziel.
// Die Karte ist durchsichtig, man kann mit offener Karte weiterlaufen.

const FONT = '"Press Start 2P", monospace';
// sichtbarer Ausschnitt der Welt (Meter)
const VIEW = { x0: -60, x1: 60, z0: -16, z1: 66 };

export function createMap(world) {
  const el = document.createElement('div');
  el.id = 'map';
  el.className = 'hidden';
  el.innerHTML = '<canvas width="768" height="525"></canvas><p>M = Karte zu</p>';
  document.body.appendChild(el);
  const c = el.querySelector('canvas');
  const g = c.getContext('2d');
  const W = c.width, H = c.height;
  const sx = W / (VIEW.x1 - VIEW.x0), sz = H / (VIEW.z1 - VIEW.z0);
  const X = (x) => (x - VIEW.x0) * sx;
  const Z = (z) => (z - VIEW.z0) * sz;

  el.addEventListener('click', () => toggle(false));

  function toggle(on = el.classList.contains('hidden')) {
    el.classList.toggle('hidden', !on);
    const tip = el.querySelector('p');
    tip.textContent = document.body.classList.contains('touch') ? 'Tippen = Karte zu' : 'M = Karte zu';
  }

  // jedes Bild aufrufen, solange die Karte offen ist
  function draw({ player, yaw, job, home }) {
    if (el.classList.contains('hidden')) return;
    g.clearRect(0, 0, W, H);
    g.fillStyle = 'rgba(8,5,20,0.96)';
    g.fillRect(0, 0, W, H);
    // Straße + Gehwege
    const sz0 = world.map.streetZ;
    g.fillStyle = '#26263a';
    g.fillRect(0, Z(sz0 - 5.5), W, (Z(sz0 + 5.5) - Z(sz0 - 5.5)));
    g.fillStyle = '#18181f';
    g.fillRect(0, Z(sz0 - 3.5), W, Z(sz0 + 3.5) - Z(sz0 - 3.5));
    g.strokeStyle = '#ffd23f'; g.setLineDash([8, 8]); g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, Z(sz0)); g.lineTo(W, Z(sz0)); g.stroke();
    g.setLineDash([]);

    // Gebäude
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const b of world.map.buildings) {
      const x = X(b.x - b.w / 2), y = Z(b.z - b.d / 2), w = b.w * sx, h = b.d * sz;
      g.fillStyle = b.flat ? 'rgba(80,80,100,0.35)' : 'rgba(30,20,50,0.95)';
      g.fillRect(x, y, w, h);
      g.strokeStyle = b.color; g.lineWidth = 2;
      g.shadowColor = b.color; g.shadowBlur = 8;
      g.strokeRect(x, y, w, h);
      g.shadowBlur = 0;
      const label = b.name === 'HOME' ? (home ? '🏠 HOME' : 'HOUSE 7') : b.name;
      if (!b.name) continue;
      let size = b.name === 'NEON ALLEY' ? 12 : 7;
      g.font = `${size}px ${FONT}`;
      while (g.measureText(label).width > w + 6 && size > 5) { size--; g.font = `${size}px ${FONT}`; }
      g.fillStyle = b.color;
      g.fillText(label, x + w / 2, y + h / 2);
    }

    // Münzen
    for (const m of world.fx.coinsVisible()) {
      g.fillStyle = '#ffd23f';
      g.beginPath(); g.arc(X(m.x), Z(m.z), m.value > 1 ? 4 : 2.5, 0, Math.PI * 2); g.fill();
    }

    // Pizza-Ziel
    if (job) {
      const t = performance.now() / 300;
      g.strokeStyle = '#ff7a1a'; g.lineWidth = 3;
      g.beginPath(); g.arc(X(job.x), Z(job.z), 8 + Math.sin(t) * 3, 0, Math.PI * 2); g.stroke();
      g.font = `14px sans-serif`;
      g.fillText('🍕', X(job.x), Z(job.z) - 16);
    }

    // du (Pfeil in Blickrichtung der Figur)
    g.save();
    g.translate(X(player.x), Z(player.z));
    g.rotate(-yaw + Math.PI);
    g.fillStyle = '#00e5ff';
    g.shadowColor = '#00e5ff'; g.shadowBlur = 12;
    g.beginPath(); g.moveTo(0, -10); g.lineTo(7, 8); g.lineTo(0, 4); g.lineTo(-7, 8); g.closePath(); g.fill();
    g.restore();

    // Legende
    g.font = `8px ${FONT}`;
    g.textAlign = 'left';
    g.fillStyle = '#00e5ff'; g.fillText('▲ YOU', 10, H - 30);
    g.fillStyle = '#ffd23f'; g.fillText('● COINS', 10, H - 14);
    if (job) { g.fillStyle = '#ff7a1a'; g.fillText('◯ DELIVERY', 110, H - 14); }
  }

  return { toggle, draw, isOpen: () => !el.classList.contains('hidden') };
}
