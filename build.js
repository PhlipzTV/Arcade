// Kleine Bau-Helfer für die 3D-Welt (Kästen, Zylinder, Leuchtschrift, Bilder ...).
// Benutzt von world.js (Halle) und town.js (Stadt draußen).

import * as THREE from 'three';

// Ältere Browser (z. B. Safari vor Version 16) kennen "roundRect" beim Zeichnen nicht –
// ohne diesen Ersatz bricht der Aufbau der Welt ab und es sieht aus, als könnte der Browser kein 3D.
if (typeof CanvasRenderingContext2D !== 'undefined' && !CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r = 0) {
    const k = Math.max(0, Math.min(Array.isArray(r) ? r[0] : r, Math.abs(w) / 2, Math.abs(h) / 2));
    this.moveTo(x + k, y);
    this.arcTo(x + w, y, x + w, y + h, k);
    this.arcTo(x + w, y + h, x, y + h, k);
    this.arcTo(x, y + h, x, y, k);
    this.arcTo(x, y, x + w, y, k);
    this.closePath();
  };
}

export const FONT = '"Press Start 2P", monospace';     // Pixelschrift – nur noch für Automaten-Bildschirme
export const SIGN = 'Orbitron, Rajdhani, sans-serif';   // Leuchtschilder
export const UI = 'Rajdhani, Inter, sans-serif';         // Tafeln, Preisschilder
export const NEON = {
  pink: 0xff2d95, cyan: 0x00e5ff, purple: 0x8a3dff,
  yellow: 0xffc23d, green: 0x2dffc4, orange: 0xff7a1a, red: 0xff3b3b,
};

// ======================================================================
//  Kleine Bau-Helfer
// ======================================================================
export const std = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...opts });
export const basic = (color) => new THREE.MeshBasicMaterial({ color });
export const glassMat = () => new THREE.MeshStandardMaterial({
  color: 0xbfefff, roughness: 0.05, transparent: true, opacity: 0.16, depthWrite: false,
});

export function box(parent, [w, h, d], mat, [x, y, z], rotY = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.rotation.y = rotY;
  parent.add(m);
  return m;
}
export function cyl(parent, rTop, rBot, h, mat, [x, y, z], seg = 20) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, seg), mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
export function ball(parent, r, mat, [x, y, z]) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
export function group(parent, x, z, rotY = 0) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  parent.add(g);
  return g;
}

// Zeichenfläche -> Textur
export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Leuchtschrift mit Glüh-Effekt
export function neonText(g, text, x, y, size, color, glow = 30, font = SIGN) {
  g.font = font === FONT ? `${size}px ${FONT}` : `800 ${Math.round(size * 1.12)}px ${font}`;
  g.textBaseline = 'middle';
  g.shadowColor = color;
  for (const blur of [glow, glow / 2, 0]) {
    g.shadowBlur = blur;
    g.fillStyle = blur ? color : '#fff';
    g.fillText(text, x, y);
  }
  g.shadowBlur = 0;
}

// Leuchtschild ohne Hintergrund
export function neonSignTex(text, color, w = 1024, h = 256, size = 110) {
  return canvasTex(w, h, (g) => {
    g.textAlign = 'center';
    neonText(g, text, w / 2, h / 2 + 6, size, color);
  });
}

// Tafel mit Rahmen und mehreren Zeilen: lines = [[text, size, farbe, y], ...]
export function boardTex(w, h, border, lines) {
  return canvasTex(w, h, (g) => {
    g.fillStyle = '#0b0a12';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = border;
    g.lineWidth = 4;
    g.shadowColor = border;
    g.shadowBlur = 18;
    g.strokeRect(14, 14, w - 28, h - 28);
    g.shadowBlur = 0;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const [text, size, color, y] of lines) {
      g.font = `700 ${Math.round(size * 1.5)}px ${UI}`;
      g.fillStyle = color;
      if (text.includes('\t')) {
        // Zeile mit Preis: links Name, rechts Wert, dazwischen eine feine Linie
        const [left, right] = text.split('\t');
        g.textAlign = 'left'; g.fillText(left, 70, y);
        g.textAlign = 'right'; g.fillStyle = border; g.fillText(right, w - 70, y);
        const l = 70 + g.measureText(left).width + 16;
        g.fillStyle = 'rgba(255,255,255,0.15)';
        g.fillRect(l, y + 8, Math.max(0, w - 70 - g.measureText(right).width - 16 - l), 2);
        g.textAlign = 'center';
      } else g.fillText(text, w / 2, y);
    }
  });
}

// "TEDDY" + Pünktchen + "500" auf feste Länge (Pixelschrift ist gleich breit)
export const row = (left, right) => left + '\t' + right;

// flaches Bild an Wand/Boden
export function plane(parent, tex, w, h, [x, y, z], rotY = 0) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true }),
  );
  m.position.set(x, y, z);
  m.rotation.y = rotY;
  parent.add(m);
  return m;
}


// Ein Auto (Länge entlang x, Front zeigt nach +x)
export function buildCar(scene, color) {
  const g = new THREE.Group();
  const paint = std(color, { roughness: 0.3, metalness: 0.4, emissive: color, emissiveIntensity: 0.45 });   // leuchtet etwas – draußen gibt es kaum Licht
  box(g, [3.6, 0.6, 1.6], paint, [0, 0.55, 0]);
  box(g, [2.0, 0.5, 1.4], std(0x1a1a2a, { roughness: 0.1, emissive: 0x23324a }), [-0.2, 1.1, 0]);
  for (const x of [-1.2, 1.2]) for (const z of [-0.8, 0.8]) {
    const w = cyl(g, 0.32, 0.32, 0.25, std(0x111111), [x, 0.32, z], 16);
    w.rotation.x = Math.PI / 2;
  }
  box(g, [3.4, 0.04, 1.5], basic(color), [0, 0.12, 0]);          // Unterboden-Neon
  box(g, [0.05, 0.15, 1.2], basic(0xffffee), [1.81, 0.6, 0]);    // Scheinwerfer
  box(g, [0.05, 0.12, 1.2], basic(0xff2020), [-1.81, 0.6, 0]);   // Rücklicht
  scene.add(g);
  return g;
}
