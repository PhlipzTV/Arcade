// Der "erwachsene" Stadt-Look (übernommen aus prototyp/platz-nacht.html):
// selbst gemalte Oberflächen (Backstein, Putz, Schiefer, Steinplatten, Asphalt), echte 3D-Fassaden
// mit tiefen Fenstern, Gesimsen und Ladenfronten aus Glas, verzweigte Bäume, Gusseisen-Laternen,
// ein Stein-Brunnen mit Wasser und ein Himmel mit Farbverlauf.
//
// Handy/Tablet (LITE): kleinere Bilder, einfacheres Licht-Material ohne Spiegelungen,
// weniger Blätter, keine abgerundeten Kanten – sieht fast gleich aus, kostet viel weniger.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { SIGN } from './build.js';

export const LITE = (navigator.maxTouchPoints > 0 && matchMedia('(pointer: coarse)').matches) || /[?&]lite/.test(location.search);

// fester Zufall: jedes Mal dieselbe Stadt
let seed = 1337;
const R = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const rr = (a, b) => a + (b - a) * R();

let aniso = 1;
let ENV = null;                  // Spiegel-Bild der Umgebung (nur am PC)
const Q = LITE ? 0.5 : 1;        // Bildgröße der Oberflächen

// ======================================================================
//  Gemalte Oberflächen
// ======================================================================
function canvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; }
function texOf(c, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = aniso;
  return t;
}
function speckle(g, w, h, n, a, light = false, s = 2) {
  n = Math.round(n * Q * Q);
  for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${light ? '255,255,255' : '0,0,0'},${a * R()})`; const k = (0.6 + R() * s) * Q; g.fillRect(R() * w, R() * h, k, k); }
}
function blotch(g, w, h, n, a, light = false) {
  for (let i = 0; i < n; i++) {
    const x = R() * w, y = R() * h, r = (20 + R() * 512 * 0.18) * w / 512;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(${light ? '255,255,255' : '0,0,0'},${a * R()})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
}
// Backstein: 1 Kachel = 1 m, 13 Schichten, Läufer versetzt
function brickTex(base) {
  const W = 512 * Q, rows = 13, rh = W / rows, bw = W / 4, m = Q;
  const bricks = [];
  for (let r = 0; r < rows; r++) for (let c = -1; c < 5; c++) bricks.push({ x: c * bw + (r % 2 ? bw / 2 : 0), y: r * rh, v: 0.72 + R() * 0.42, h: R() * 14 - 7, b: 170 + R() * 60 });
  const map = canvas(W, W, (g) => {
    g.fillStyle = '#6e675e'; g.fillRect(0, 0, W, W); speckle(g, W, W, 5000, 0.35);
    for (const k of bricks) {
      g.fillStyle = `rgb(${base[0] * k.v + k.h | 0},${base[1] * k.v | 0},${base[2] * k.v - k.h * 0.5 | 0})`;
      g.fillRect(k.x + 3 * m, k.y + 3 * m, bw - 6 * m, rh - 6 * m);
      g.strokeStyle = 'rgba(0,0,0,0.18)'; g.lineWidth = 2 * m; g.strokeRect(k.x + 4 * m, k.y + 4 * m, bw - 8 * m, rh - 8 * m);
      if (R() < 0.25) { g.fillStyle = 'rgba(20,10,10,0.18)'; g.fillRect(k.x + 3 * m, k.y + 3 * m, (bw - 6 * m) * R(), rh - 6 * m); }
    }
    speckle(g, W, W, 14000, 0.22); speckle(g, W, W, 5000, 0.12, true); blotch(g, W, W, 14, 0.12);
  });
  const bump = LITE ? null : canvas(W, W, (g) => {
    g.fillStyle = '#2a2a2a'; g.fillRect(0, 0, W, W);
    for (const k of bricks) { g.fillStyle = `rgb(${k.b | 0},${k.b | 0},${k.b | 0})`; g.fillRect(k.x + 3, k.y + 3, bw - 6, rh - 6); }
    speckle(g, W, W, 9000, 0.5, false, 2.5);
  });
  return { map: texOf(map), bump: bump && texOf(bump, false), s: 1, bs: 1.6 };
}
function plasterTex() {
  const W = 512 * Q;
  const map = canvas(W, W, (g) => { g.fillStyle = '#d9d6d0'; g.fillRect(0, 0, W, W); blotch(g, W, W, 40, 0.07); blotch(g, W, W, 20, 0.08, true); speckle(g, W, W, 16000, 0.12); speckle(g, W, W, 6000, 0.12, true); });
  const bump = LITE ? null : canvas(W, W, (g) => { g.fillStyle = '#808080'; g.fillRect(0, 0, W, W); speckle(g, W, W, 26000, 0.5, false, 1.5); speckle(g, W, W, 14000, 0.4, true, 1.5); blotch(g, W, W, 30, 0.15); });
  return { map: texOf(map), bump: bump && texOf(bump, false), s: 0.35, bs: 0.8 };
}
function stoneTex() {
  const W = 512 * Q;
  const map = canvas(W, W, (g) => {
    g.fillStyle = '#cfc9bd'; g.fillRect(0, 0, W, W); blotch(g, W, W, 30, 0.08); speckle(g, W, W, 20000, 0.16); speckle(g, W, W, 8000, 0.14, true);
    g.strokeStyle = 'rgba(0,0,0,0.12)'; for (let y = 0; y < W; y += W / 4) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  });
  const bump = LITE ? null : canvas(W, W, (g) => { g.fillStyle = '#909090'; g.fillRect(0, 0, W, W); speckle(g, W, W, 30000, 0.5, false, 1.4); });
  return { map: texOf(map), bump: bump && texOf(bump, false), s: 0.5, bs: 0.8 };
}
function slateTex() {
  const W = 512 * Q, cols = 6, rows = 10, tw = W / cols, th = W / rows;
  const tiles = []; for (let r = 0; r < rows; r++) for (let c = -1; c <= cols; c++) tiles.push({ x: c * tw + (r % 2 ? tw / 2 : 0), y: r * th, v: 0.75 + R() * 0.4 });
  const map = canvas(W, W, (g) => {
    g.fillStyle = '#111419'; g.fillRect(0, 0, W, W);
    for (const t of tiles) { g.fillStyle = `rgb(${52 * t.v | 0},${58 * t.v | 0},${68 * t.v | 0})`; g.fillRect(t.x + 2 * Q, t.y + 2 * Q, tw - 4 * Q, th - 3 * Q); }
    speckle(g, W, W, 9000, 0.25); speckle(g, W, W, 5000, 0.08, true);
  });
  const bump = LITE ? null : canvas(W, W, (g) => {
    g.fillStyle = '#202020'; g.fillRect(0, 0, W, W);
    for (const t of tiles) { const gr = g.createLinearGradient(0, t.y, 0, t.y + th); gr.addColorStop(0, '#999'); gr.addColorStop(1, '#ddd'); g.fillStyle = gr; g.fillRect(t.x + 2, t.y + 2, tw - 4, th - 3); }
  });
  return { map: texOf(map), bump: bump && texOf(bump, false), s: 1.2, bs: 0.8 };
}
// Steinplatten: 1 Kachel = 4 m, Reihen à 0,5 m mit unterschiedlich langen Platten
function flagTex() {
  const W = 1024 * Q, rows = 8, rh = W / rows, stones = [];
  for (let r = 0; r < rows; r++) { let x = -R() * 60 * Q; while (x < W) { const w = (110 + R() * 150) * Q; stones.push({ x, y: r * rh, w: Math.min(w, W - x + 60 * Q), v: 0.78 + R() * 0.38, t: R() * 10 - 5, rough: 150 + R() * 80 }); x += w; } }
  const draw = (g, mode) => {
    g.fillStyle = mode === 'map' ? '#1a1b1e' : mode === 'bump' ? '#000' : '#fff'; g.fillRect(0, 0, W, W);
    for (const s of stones) {
      const x = s.x + 3 * Q, y = s.y + 3 * Q, w = s.w - 6 * Q, h = rh - 6 * Q;
      if (mode === 'map') { const c = 96 * s.v; g.fillStyle = `rgb(${c + s.t | 0},${c | 0},${c - s.t + 4 | 0})`; }
      else if (mode === 'bump') { const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, '#9a9a9a'); gr.addColorStop(0.15, '#d0d0d0'); gr.addColorStop(0.85, '#c4c4c4'); gr.addColorStop(1, '#8a8a8a'); g.fillStyle = gr; }
      else { const v = s.rough | 0; g.fillStyle = `rgb(${v},${v},${v})`; }
      g.beginPath(); g.roundRect(x, y, w, h, 6 * Q); g.fill();
      if (s.x + s.w > W) { g.beginPath(); g.roundRect(x - W, y, w, h, 6 * Q); g.fill(); }
    }
    if (mode === 'map') { blotch(g, W, W, 60, 0.12); speckle(g, W, W, 50000, 0.22); speckle(g, W, W, 14000, 0.1, true); }
    if (mode === 'bump') speckle(g, W, W, 30000, 0.35, false, 2);
    if (mode === 'rough') { blotch(g, W, W, 40, 0.25); speckle(g, W, W, 20000, 0.2, true); }
  };
  return {
    map: texOf(canvas(W, W, (g) => draw(g, 'map'))),
    bump: LITE ? null : texOf(canvas(W, W, (g) => draw(g, 'bump')), false),
    rough: null,
    s: 0.25, bs: 1.2,
  };
}
function asphaltTex() {
  const W = 512 * Q;
  const map = canvas(W, W, (g) => {
    g.fillStyle = '#2c2d30'; g.fillRect(0, 0, W, W); speckle(g, W, W, 60000, 0.45, false, 1.5); speckle(g, W, W, 30000, 0.18, true, 1.4); blotch(g, W, W, 25, 0.18);
    g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 1.5 * Q;
    for (let i = 0; i < 5; i++) { g.beginPath(); let x = R() * W, y = R() * W; g.moveTo(x, y); for (let k = 0; k < 8; k++) { x += rr(-25, 25) * Q; y += rr(-25, 25) * Q; g.lineTo(x, y); } g.stroke(); }
  });
  const bump = LITE ? null : canvas(W, W, (g) => { g.fillStyle = '#808080'; g.fillRect(0, 0, W, W); speckle(g, W, W, 50000, 0.6, false, 1.6); speckle(g, W, W, 40000, 0.6, true, 1.6); });
  const rough = LITE ? null : canvas(W, W, (g) => { g.fillStyle = '#e8e8e8'; g.fillRect(0, 0, W, W); blotch(g, W, W, 30, 0.35); speckle(g, W, W, 20000, 0.2); });
  return { map: texOf(map), bump: bump && texOf(bump, false), rough: rough && texOf(rough, false), s: 0.25, bs: 1.2 };
}
function woodTex() {
  return texOf(canvas(256, 64, (g, w, h) => {
    g.fillStyle = '#6a4630'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(${R() < 0.5 ? '30,15,5' : '150,100,60'},${0.15 + R() * 0.2})`; g.lineWidth = 1 + R() * 2; g.beginPath(); const y = R() * h; g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + rr(-6, 6), w * 0.6, y + rr(-6, 6), w, y + rr(-4, 4)); g.stroke(); }
  }));
}
function leafTex() {
  return texOf(canvas(256, 256, (g) => {
    for (let i = 0; i < 110; i++) {
      const a = R() * Math.PI * 2, d = Math.sqrt(R()) * 96, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d, l = 10 + R() * 9;
      g.save(); g.translate(x, y); g.rotate(R() * Math.PI * 2);
      g.fillStyle = `hsl(${88 + R() * 34},${30 + R() * 22}%,${16 + R() * 20}%)`;
      g.beginPath(); g.moveTo(-l, 0); g.quadraticCurveTo(0, -l * 0.55, l, 0); g.quadraticCurveTo(0, l * 0.55, -l, 0); g.fill();
      g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(-l, 0); g.lineTo(l, 0); g.stroke(); g.restore();
    }
  }));
}
function barkTex() {
  const W = 128;
  return {
    map: texOf(canvas(W, W * 2, (g, w, h) => {
      g.fillStyle = '#4c3e33'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 60; i++) { g.strokeStyle = `rgba(${R() < 0.5 ? '15,10,8' : '120,105,90'},${0.3 + R() * 0.3})`; g.lineWidth = 1 + R() * 3; g.beginPath(); const x = R() * w; g.moveTo(x, 0); g.bezierCurveTo(x + rr(-8, 8), h * 0.3, x + rr(-8, 8), h * 0.6, x + rr(-6, 6), h); g.stroke(); }
      speckle(g, w, h, 3000, 0.3);
    })),
    bump: LITE ? null : texOf(canvas(W, W * 2, (g, w, h) => {
      g.fillStyle = '#888'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 70; i++) { g.strokeStyle = `rgba(0,0,0,${0.3 + R() * 0.5})`; g.lineWidth = 1 + R() * 3; g.beginPath(); const x = R() * w; g.moveTo(x, 0); g.bezierCurveTo(x + rr(-8, 8), h * 0.3, x + rr(-8, 8), h * 0.6, x, h); g.stroke(); }
    }), false),
  };
}
const softDisc = () => texOf(canvas(128, 128, (g) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, '#fff'); gr.addColorStop(0.35, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); }));
// Fenster-Bilder: 2 × 2 warm beleuchtete Zimmer mit Vorhängen
function roomAtlas() {
  return texOf(canvas(512, 512, (g) => {
    const tones = [['#ffcf8f', '#a8622c', '#7a2a24'], ['#ffd9a8', '#b07a48', '#3a4a5a'], ['#ffb870', '#8a4a20', '#5a4a2a'], ['#ffe0b8', '#9a7058', '#6a3a4a']];
    tones.forEach(([hi, lo, cur], i) => {
      const x = (i % 2) * 256, y = (1 - Math.floor(i / 2)) * 256;
      const gr = g.createRadialGradient(x + 128 + rr(-40, 40), y + 70, 10, x + 128, y + 128, 200); gr.addColorStop(0, hi); gr.addColorStop(1, lo);
      g.fillStyle = gr; g.fillRect(x, y, 256, 256);
      g.fillStyle = 'rgba(40,20,10,0.35)'; g.fillRect(x + rr(30, 140), y + 150 + rr(0, 40), rr(50, 90), 120);
      g.fillStyle = cur; g.globalAlpha = 0.85;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + 70, y); g.quadraticCurveTo(x + 40, y + 140, x + 60, y + 256); g.lineTo(x, y + 256); g.fill();
      g.beginPath(); g.moveTo(x + 256, y); g.lineTo(x + 186, y); g.quadraticCurveTo(x + 216, y + 140, x + 196, y + 256); g.lineTo(x + 256, y + 256); g.fill();
      g.globalAlpha = 1;
    });
  }));
}
function stripeTex(a, b) { return texOf(canvas(128, 64, (g) => { g.fillStyle = a; g.fillRect(0, 0, 128, 64); g.fillStyle = b; g.fillRect(64, 0, 64, 64); speckle(g, 128, 64, 1200, 0.15); g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(0, 0, 128, 3); })); }
function valanceTex(a, b) { return texOf(canvas(128, 64, (g) => { g.fillStyle = a; g.fillRect(0, 0, 64, 40); g.fillStyle = b; g.fillRect(64, 0, 64, 40); for (let i = 0; i < 2; i++) { g.fillStyle = i ? b : a; g.beginPath(); g.arc(32 + i * 64, 40, 32, 0, Math.PI); g.fill(); } })); }

// ======================================================================
//  Materialien
// ======================================================================
let TX, FLAG, ASPH, BARK, LEAF, DISC;
// ein Material: am PC "echt" (Standard), am Handy das günstige Lambert-Material
// matte = true: auch am PC das günstige Lambert-Material (für große, stumpfe Flächen wie Wände, Boden, Rinde, Blätter –
// dort sieht man den Unterschied kaum, aber es spart viel Rechenzeit)
function M(o, matte = false) {
  const p = { ...o };
  for (const k of Object.keys(p)) if (p[k] === undefined || p[k] === null) delete p[k];
  if (LITE || matte) {
    for (const k of ['roughness', 'metalness', 'bumpMap', 'bumpScale', 'roughnessMap', 'envMapIntensity']) delete p[k];
    return new THREE.MeshLambertMaterial(p);
  }
  return new THREE.MeshStandardMaterial({ roughness: 0.85, envMap: ENV, envMapIntensity: 0.35, ...p });
}
const cache = new Map();
const once = (key, fn) => { if (!cache.has(key)) cache.set(key, fn()); return cache.get(key); };
export const surf = (kind, color) => once(`surf|${kind}|${color}`, () => M({ map: TX[kind].map, bumpMap: TX[kind].bump, bumpScale: TX[kind].bs, color }, true));
const paintMat = (color) => once(`paint|${color}`, () => M({ color, roughness: 0.5, envMapIntensity: 0.6 }));
export let MAT = {};
const groundMat = (T, color) => M({ map: T.map, bumpMap: T.bump, bumpScale: T.bs, color }, true);
export const GROUND = {};

// Umgebung für Spiegelungen in Glas und Metall (Himmel + ein paar warme Fenster + Neon)
function buildEnv(renderer) {
  const es = new THREE.Scene();
  es.add(new THREE.Mesh(new THREE.SphereGeometry(50, 24, 12), skyMaterial(0x02040b, 0x081230, 0x1a2850)));
  const floorE = new THREE.Mesh(new THREE.CircleGeometry(50, 24), new THREE.MeshBasicMaterial({ color: 0x05081a }));
  floorE.rotation.x = -Math.PI / 2; floorE.position.y = -2; es.add(floorE);
  for (let i = 0; i < 46; i++) {
    const a = R() * 6.283, h = rr(1, 9);
    const b = new THREE.Mesh(new THREE.PlaneGeometry(rr(1, 3), rr(1, 2.5)), new THREE.MeshBasicMaterial({ color: new THREE.Color(R() < 0.7 ? 0xffb066 : 0xfff0d8).multiplyScalar(rr(1.5, 4)), side: THREE.DoubleSide }));
    b.position.set(Math.cos(a) * 30, h, Math.sin(a) * 30); b.lookAt(0, h, 0); es.add(b);
  }
  for (const [c, a] of [[0xff4fa0, 1.2], [0x4fd8ff, 2.7], [0xff7040, 4.4]]) {
    const b = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.2), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(1.6), side: THREE.DoubleSide }));
    b.position.set(Math.cos(a) * 28, 4, Math.sin(a) * 28); b.lookAt(0, 4, 0); es.add(b);
  }
  const pmrem = new THREE.PMREMGenerator(renderer);
  const rt = pmrem.fromScene(es, 0.03);
  es.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.(); });
  pmrem.dispose();
  return rt.texture;
}

// einmal am Anfang aufrufen (world.js), bevor irgendwas gebaut wird
export function initLook(renderer) {
  if (TX) return;
  aniso = Math.min(LITE ? 2 : 4, renderer.capabilities.getMaxAnisotropy());   // schärfere Böden in der Ferne – mehr kostet viel Tempo
  if (!LITE) { try { ENV = buildEnv(renderer); } catch { ENV = null; } }
  TX = { brick: brickTex([150, 68, 50]), brick2: brickTex([118, 76, 58]), plaster: plasterTex(), stone: stoneTex(), slate: slateTex() };
  FLAG = flagTex(); ASPH = asphaltTex(); BARK = barkTex(); LEAF = leafTex(); DISC = softDisc();
  MAT = {
    dark: M({ color: 0x15171c }, true),
    metal: M({ color: 0x23262c, roughness: 0.42, metalness: 0.75, envMapIntensity: 0.8 }),
    frame: M({ color: 0xe9e2d2, roughness: 0.55 }),
    glass: M({ color: LITE ? 0x0e1420 : 0x0b1018, roughness: 0.06, metalness: 0.85, envMapIntensity: 1.2 }),
    lit: M({ color: 0x1a120c, roughness: 0.12, metalness: 0.3, emissive: 0xffffff, emissiveMap: roomAtlas(), emissiveIntensity: 1.0, envMapIntensity: 0.9 }),
    shopGlass: LITE
      ? new THREE.MeshBasicMaterial({ color: 0x8899aa, transparent: true, opacity: 0.1, depthWrite: false })
      : new THREE.MeshStandardMaterial({ color: 0x334455, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.16, envMap: ENV, envMapIntensity: 2.2, depthWrite: false }),
    wood: M({ map: woodTex(), roughness: 0.7 }),
    bark: M({ map: BARK.map, bumpMap: BARK.bump, bumpScale: 2, color: 0x9a8a7a }, true),
    soil: M({ color: 0x1e1712 }, true),
    leaf: M({ map: LEAF, alphaTest: 0.45, side: THREE.DoubleSide, color: 0xc4d2a8 }, true),
    lantern: new THREE.MeshBasicMaterial({ color: 0xffe0b0 }),
  };
  Object.assign(GROUND, {
    flag: groundMat(FLAG, 0xc4c0b8), sidewalk: groundMat(FLAG, 0xa4a09a), asphalt: groundMat(ASPH, 0xb2b2b2), curb: groundMat(TX.stone, 0x8c8a86),
    flagS: FLAG.s, asphS: ASPH.s, stoneS: TX.stone.s,
  });
}

// ======================================================================
//  Geometrie-Helfer
// ======================================================================
// Bild-Koordinaten aus der Lage im Raum (Kachelt nahtlos über alle Teile). skip = Seite eines Kastens auslassen
export function worldUV(geo, s, skip = -1) {
  const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    if (skip >= 0 && Math.floor(i / 4) === skip) continue;
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    let u, v;
    if (ay >= ax && ay >= az) { u = p.getX(i); v = p.getZ(i); } else if (ax >= az) { u = p.getZ(i); v = p.getY(i); } else { u = p.getX(i); v = p.getY(i); }
    uv.setXY(i, u * s, v * s);
  }
  uv.needsUpdate = true;
  return geo;
}
export const merge = (list) => mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g)), false);
const meshOf = (list, mat) => (list.length ? new THREE.Mesh(merge(list), mat) : null);

// Leuchtschild mit Neonschrift (Orbitron)
export function signMesh(text, { color = '#5ff3ff', h = 0.72, maxW = 6, board = null, core = '#ffffff', glow = 34 } = {}) {
  const fs = 130, pad = 70;
  const probe = document.createElement('canvas').getContext('2d'); probe.font = `800 ${fs}px ${SIGN}`;
  const tw = probe.measureText(text).width;
  const c = canvas(Math.min(2048, Math.ceil(tw + pad * 2)), 240, (g, w, hh) => {
    if (board) { g.fillStyle = board; g.beginPath(); g.roundRect(8, 20, w - 16, hh - 40, 14); g.fill(); g.strokeStyle = color; g.globalAlpha = 0.55; g.lineWidth = 4; g.stroke(); g.globalAlpha = 1; }
    g.font = `800 ${fs}px ${SIGN}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = color; g.fillStyle = color;
    for (const b of [glow, glow * 0.5]) { g.shadowBlur = b; g.fillText(text, w / 2, hh / 2 + 6); }
    g.shadowBlur = 6; g.fillStyle = core; g.globalAlpha = 0.9; g.fillText(text, w / 2, hh / 2 + 6);
  });
  const t = texOf(c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  let ww = h * c.width / c.height, hh = h; if (ww > maxW) { hh *= maxW / ww; ww = maxW; }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(ww, hh), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
  m.renderOrder = 2;
  return m;
}
export function glowMat(color) {
  return new THREE.MeshBasicMaterial({ color, map: DISC, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: true });
}

// ======================================================================
//  Fassade mit Laden unten (begehbar: die Tür in der Mitte bleibt offen)
//  Lokal: Vorderseite bei z = 0, das Haus reicht nach hinten bis z = -d.
//  Gibt die Gruppe + Kästen zurück, durch die man nicht laufen kann.
// ======================================================================
export const GROUND_H = 4.4;           // Höhe des Erdgeschosses
const UVS = { trim: 0.5, paint: 1, dark: 1, metal: 1, frame: 1 };
export function shopFacade(o) {
  const { w, d, floors, fh, gh = GROUND_H, wall = 'brick', tint = 0xffffff, trim = 0xd8d0c2, paint = 0x1f2833, upperWall, upTint = 0xffffff,
    doorW = 1.7, doorH = 2.7, name, sign = '#5ff3ff', board = null, core, awning, planters = false, chimney = false, lit = 0.55, spill = 0x6a4a28 } = o;
  const cols = o.cols ?? Math.max(2, Math.round(w / 2.7)), ww = 1.15, wh = Math.min(1.85, fh - 1.35);
  const H = gh + floors * fh;
  const G = new THREE.Group();
  const geo = { wall: [], up: [], trim: [], paint: [], dark: [], metal: [], frame: [], lit: [], glass: [], shopGlass: [] };
  const wallT = TX[wall], upT = TX[upperWall || wall];
  const B = (k, bw, bh, bd, x, y, z, r = 0) => {
    const g = r && !LITE ? new RoundedBoxGeometry(bw, bh, bd, 2, r) : new THREE.BoxGeometry(bw, bh, bd);
    g.translate(x, y, z);
    worldUV(g, k === 'wall' ? wallT.s : k === 'up' ? upT.s : UVS[k]);
    geo[k].push(g);
    return g;
  };
  const upK = upperWall ? 'up' : 'wall';

  // Obergeschosse: Pfeiler + Brüstungen bilden echte, tiefe Fensteröffnungen
  const p = (w - cols * ww) / (cols + 1);
  for (let i = 0; i <= cols; i++) B(upK, p, H - gh, 0.3, -w / 2 + p / 2 + i * (p + ww), gh + (H - gh) / 2, -0.15);
  for (let f = 0; f < floors; f++) {
    const y0 = gh + f * fh, sill = y0 + 0.95, topH = fh - 0.95 - wh;
    for (let i = 0; i < cols; i++) {
      const x = -w / 2 + p + ww / 2 + i * (p + ww);
      B(upK, ww, 0.95, 0.3, x, y0 + 0.475, -0.15);
      B(upK, ww, topH, 0.3, x, sill + wh + topH / 2, -0.15);
      B('trim', ww + 0.32, 0.09, 0.3, x, sill - 0.045, 0.06, 0.02);
      if (wall.startsWith('brick')) { B('trim', ww + 0.26, 0.24, 0.08, x, sill + wh + 0.12, 0.02); B('trim', 0.2, 0.32, 0.12, x, sill + wh + 0.14, 0.05, 0.02); }
      else { B('trim', ww + 0.42, 0.1, 0.24, x, sill + wh + 0.22, 0.07, 0.02); B('trim', ww + 0.3, 0.12, 0.08, x, sill + wh + 0.12, 0.02); }
      const fz = -0.19, ft = 0.075;
      B('frame', ww, ft, 0.08, x, sill + ft / 2, fz); B('frame', ww, ft, 0.08, x, sill + wh - ft / 2, fz);
      B('frame', ft, wh, 0.08, x - ww / 2 + ft / 2, sill + wh / 2, fz); B('frame', ft, wh, 0.08, x + ww / 2 - ft / 2, sill + wh / 2, fz);
      B('frame', ww, 0.055, 0.07, x, sill + wh * 0.56, fz + 0.01); B('frame', 0.045, wh, 0.06, x, sill + wh / 2, fz + 0.005);
      const on = R() < lit;
      const pg = new THREE.PlaneGeometry(ww - 0.12, wh - 0.12); pg.translate(x, sill + wh / 2, -0.21);
      if (on) { const q = (R() * 4) | 0, uv = pg.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, (uv.getX(k) * 0.9 + 0.05 + (q % 2)) / 2, (uv.getY(k) * 0.9 + 0.05 + (q >> 1)) / 2); }
      geo[on ? 'lit' : 'glass'].push(pg);
    }
    if (f > 0 && wall.startsWith('brick')) B('trim', w + 0.04, 0.12, 0.38, 0, y0, -0.12);
  }
  // Gurtgesims über dem Laden
  B('trim', w + 0.1, 0.32, 0.5, 0, gh + 0.02, -0.08, 0.03);
  // Ecksteine
  if (wall.startsWith('brick')) for (let k = 0, y = gh + 0.34; y < H - 0.5; y += 0.3, k++) {
    const a = k % 2 ? 0.62 : 0.4, b = k % 2 ? 0.4 : 0.62;
    for (const s of [-1, 1]) B('trim', a, 0.27, b, s * (w / 2 - a / 2 + 0.03), y, -b / 2 + 0.04);
  }
  // Kranzgesims mit Zahnschnitt, Konsolen, Attika
  B('trim', w + 0.08, 0.38, 0.5, 0, H - 0.56, -0.1);
  for (let x = -w / 2 + 0.2; x < w / 2 - 0.1; x += 0.3) B('trim', 0.13, 0.14, 0.16, x, H - 0.32, 0.2);
  B('trim', w + 0.16, 0.1, 0.72, 0, H - 0.2, -0.05);
  B('trim', w + 0.24, 0.2, 0.86, 0, H - 0.05, -0.04, 0.03);
  for (let i = 0; i <= cols; i++) B('trim', 0.2, 0.5, 0.4, -w / 2 + p / 2 + i * (p + ww), H - 0.62, 0.12, 0.03);
  B(upK, w, 0.7, 0.3, 0, H + 0.4, -0.15); B('metal', w + 0.1, 0.07, 0.42, 0, H + 0.78, -0.15);
  B(upK, 0.3, 0.7, d, -w / 2 + 0.15, H + 0.4, -d / 2); B(upK, 0.3, 0.7, d, w / 2 - 0.15, H + 0.4, -d / 2); B(upK, w, 0.7, 0.3, 0, H + 0.4, -d + 0.15);
  B('dark', w - 0.3, 0.06, d - 0.3, 0, H + 0.06, -d / 2);
  if (chimney) { B(upK, 0.9, 1.8, 0.7, w * 0.28, H + 0.9, -d * 0.6); B('trim', 1.05, 0.12, 0.85, w * 0.28, H + 1.85, -d * 0.6); B('metal', 0.18, 0.4, 0.18, w * 0.28 - 0.2, H + 2.1, -d * 0.6); }
  B('metal', 1.4, 0.9, 1.1, -w * 0.22, H + 0.5, -d * 0.55);

  // ---- Ladenfront: Pilaster, Schildband, Sockel, Schaufenster, offene Tür
  const ip = 0.55, fw = w - 2 * ip;
  for (const s of [-1, 1]) {
    B('paint', ip, gh - 0.1, 0.44, s * (w / 2 - ip / 2), (gh - 0.1) / 2, -0.1, 0.02);
    B('paint', ip + 0.14, 0.2, 0.52, s * (w / 2 - ip / 2), gh - 0.3, -0.08, 0.02);
    B('dark', ip + 0.08, 0.32, 0.5, s * (w / 2 - ip / 2), 0.16, -0.08, 0.02);
  }
  B('paint', fw + 0.04, 0.96, 0.36, 0, 3.72, -0.14, 0.02);
  B('paint', fw + 0.24, 0.12, 0.46, 0, 4.24, -0.11);
  B('paint', fw + 0.12, 0.08, 0.42, 0, 3.22, -0.12);
  B('paint', fw, gh - 4.3 + 0.1, 0.3, 0, 4.3 + (gh - 4.3) / 2, -0.17);
  const segs = [[-fw / 2, -doorW / 2 - 0.1], [doorW / 2 + 0.1, fw / 2]];
  for (const [a, b] of segs) {
    const cx = (a + b) / 2, sw = b - a;
    B('paint', sw, 0.55, 0.3, cx, 0.275, -0.17); B('paint', sw - 0.3, 0.3, 0.04, cx, 0.28, -0.01);
    B('paint', sw, 0.08, 0.16, cx, 0.58, -0.2); B('paint', sw, 0.1, 0.16, cx, 3.13, -0.22);
    const n = Math.max(1, Math.round(sw / 1.6));
    for (let k = 1; k < n; k++) B('paint', 0.07, 2.5, 0.12, a + sw * k / n, 1.87, -0.24);
    const gg = new THREE.PlaneGeometry(sw, 2.55); gg.translate(cx, 1.87, -0.27); geo.shopGlass.push(gg);
  }
  // Türrahmen (die Tür selbst steht offen) + Oberlicht
  for (const s of [-1, 1]) B('paint', 0.1, 3.18, 0.3, s * (doorW / 2 + 0.05), 1.59, -0.2);
  B('paint', doorW + 0.2, 0.14, 0.3, 0, doorH + 0.07, -0.2);
  B('trim', doorW + 0.5, 0.04, 0.6, 0, 0.02, -0.1);
  { const g2 = new THREE.PlaneGeometry(doorW, 3.13 - doorH - 0.14); g2.translate(0, (doorH + 0.14 + 3.13) / 2, -0.27); geo.shopGlass.push(g2); }

  // Markise
  if (awning) {
    const aw = fw + 0.2, rise = 0.45, run = 1.3, L = Math.hypot(rise, run), top = 3.2;
    const st = stripeTex(...awning); st.repeat.set(aw / 1.0, 1);
    const am = M({ map: st, side: THREE.DoubleSide, roughness: 0.9 });
    const a = new THREE.Mesh(new THREE.PlaneGeometry(aw, L), am);
    a.rotation.x = -(Math.PI / 2 - Math.atan2(rise, run)); a.position.set(0, top - rise / 2, run / 2); G.add(a);
    const vt = valanceTex(...awning); vt.repeat.set(aw / 1.0, 1);
    const v = new THREE.Mesh(new THREE.PlaneGeometry(aw, 0.3), M({ map: vt, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.9 }));
    v.position.set(0, top - rise - 0.15, run); G.add(v);
    for (const s of [-1, 1]) { const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, L, 6), MAT.metal); arm.position.set(s * aw / 2, top - rise / 2, run / 2); arm.rotation.x = Math.atan2(run, rise); G.add(arm); }
  }
  // Schild
  const sg = signMesh(name, { color: sign, board, maxW: fw - 0.4, h: 0.92, core, glow: board ? 18 : 40 });
  sg.position.set(0, 3.72, 0.05); G.add(sg);
  // Pflanzkübel neben der Tür
  const boxes = [];
  if (planters) for (const s of [-1, 1]) {
    const px = s * (doorW / 2 + 0.85);
    B('dark', 0.9, 0.5, 0.45, px, 0.25, 0.4, 0.04);
    shrub(G, px, 0.55, 0.4, 0.45);
  }
  // Lichtschein der Schaufenster auf dem Pflaster
  const sp = new THREE.Mesh(new THREE.PlaneGeometry(fw + 2.5, 5), glowMat(spill));
  sp.rotation.x = -Math.PI / 2; sp.position.set(0, 0.02, 1.6); G.add(sp);

  // zusammenkleben (pro Material ein Teil)
  const wallM = surf(wall, tint), upM = upperWall ? surf(upperWall, upTint) : wallM;
  for (const [l, m] of [[geo.wall, wallM], [geo.up, upM], [geo.trim, surf('stone', trim)], [geo.paint, paintMat(paint)], [geo.dark, MAT.dark], [geo.metal, MAT.metal], [geo.frame, MAT.frame], [geo.lit, MAT.lit], [geo.glass, MAT.glass], [geo.shopGlass, MAT.shopGlass]]) {
    const me = meshOf(l, m);
    if (!me) continue;
    if (m === MAT.shopGlass) me.renderOrder = 3;
    G.add(me);
  }
  // Hindernisse vorne neben der Tür (Pilaster, Schaufenster, Kübel)
  for (const s of [-1, 1]) boxes.push({ x: s * (doorW / 2 + 0.1 + (w / 2 - doorW / 2 - 0.1) / 2), w: w / 2 - doorW / 2 - 0.1, z0: -0.45, z1: planters ? 0.65 : 0.15 });
  Object.assign(G.userData, { w, d, H, boxes });
  return G;
}

// ======================================================================
//  Bäume (alle Blätter der Stadt in EINEM Teil = ein Zeichen-Auftrag)
// ======================================================================
const leafMats = [];
let leafGeo = null;
function addLeaves(parent, list) {
  for (const m of list) leafMats.push(m.premultiply(parent.matrixWorld));
}
function shrub(G, x, y, z, s) {
  const list = [], q = new THREE.Quaternion();
  for (let i = 0; i < (LITE ? 6 : 9); i++) {
    q.setFromEuler(new THREE.Euler(rr(0, 6), rr(0, 6), rr(0, 6)));
    list.push(new THREE.Matrix4().compose(new THREE.Vector3(x + rr(-0.25, 0.25) * s * 2, y + rr(0, 0.35) * s * 2, z + rr(-0.15, 0.15)), q.clone(), new THREE.Vector3().setScalar(s * rr(0.8, 1.1))));
  }
  G.userData.pendingLeaves = (G.userData.pendingLeaves || []).concat(list);
}
// Baum mit Ästen (Rinde) und Blätter-Büscheln, niedriger Eisenzaun ums Beet
export function tree(scene, x, z, s = 1, fenceS = 1.1) {
  const g = new THREE.Group(), barks = [], mats = [], up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion();
  const branch = (p, dir, len, r, depth) => {
    const e = p.clone().addScaledVector(dir, len);
    const cg = new THREE.CylinderGeometry(r * 0.7, r, len, LITE ? 5 : 7, 1, true); cg.translate(0, len / 2, 0); q.setFromUnitVectors(up, dir); cg.applyQuaternion(q); cg.translate(p.x, p.y, p.z);
    const uv = cg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2, uv.getY(i) * len * 0.8);
    barks.push(cg);
    if (depth <= 1) for (let k = 0; k < (depth ? 2 : (LITE ? 4 : 5)); k++) {
      const pos = e.clone().add(new THREE.Vector3(rr(-0.7, 0.7), rr(-0.4, 0.7), rr(-0.7, 0.7)));
      mats.push(new THREE.Matrix4().compose(pos, new THREE.Quaternion().setFromEuler(new THREE.Euler(rr(0, 6.3), rr(0, 6.3), rr(0, 6.3))), new THREE.Vector3().setScalar(rr(0.95, 1.5) * (LITE ? 1.35 : 1.25))));
    }
    if (!depth) return;
    const n = depth >= 4 ? 3 : 2 + (R() < 0.55 ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const dd = dir.clone().applyAxisAngle(new THREE.Vector3(rr(-1, 1), 0, rr(-1, 1)).normalize(), rr(0.38, 0.8));
      dd.y = Math.max(dd.y, 0.22); dd.normalize();
      branch(e, dd, len * rr(0.62, 0.8), r * 0.64, depth - 1);
    }
  };
  branch(new THREE.Vector3(), new THREE.Vector3(rr(-0.06, 0.06), 1, rr(-0.06, 0.06)).normalize(), 2.4 * s, 0.17 * s, 4);
  g.add(new THREE.Mesh(merge(barks), MAT.bark));
  if (fenceS) {
    const fence = [], S = fenceS;
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2, rail = new THREE.BoxGeometry(2 * S, 0.035, 0.035);
      for (const y of [0.18, 0.42]) { const r2 = rail.clone(); r2.translate(0, y, S); r2.rotateY(a); fence.push(r2); }
      for (let k = -S + 0.11; k < S; k += LITE ? 0.22 : 0.11) { const b = new THREE.BoxGeometry(0.02, 0.48, 0.02); b.translate(k, 0.24, S); b.rotateY(a); fence.push(b); }
    }
    g.add(new THREE.Mesh(merge(fence), MAT.metal));
    const soil = new THREE.Mesh(new THREE.PlaneGeometry(2 * S, 2 * S), MAT.soil); soil.rotation.x = -Math.PI / 2; soil.position.y = 0.012; g.add(soil);
  }
  g.position.set(x, 0, z);
  scene.add(g);
  g.updateWorldMatrix(true, false);
  addLeaves(g, mats);
  return g;
}
// am Ende: alle gesammelten Blätter als ein Teil in die Szene
export function finishLeaves(scene) {
  scene.traverse((o) => { if (o.userData.pendingLeaves) { o.updateWorldMatrix(true, false); addLeaves(o, o.userData.pendingLeaves); delete o.userData.pendingLeaves; } });
  if (!leafMats.length) return null;
  leafGeo ??= new THREE.PlaneGeometry(1.15, 1.15);
  // nach Gegend (24-m-Felder) aufteilen: was nicht im Bild ist, wird gar nicht erst gemalt
  const cells = new Map(), v = new THREE.Vector3();
  for (const m of leafMats) {
    v.setFromMatrixPosition(m);
    const key = `${Math.floor(v.x / 24)}|${Math.floor(v.z / 24)}`;
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(m);
  }
  const all = [];
  for (const list of cells.values()) {
    const im = new THREE.InstancedMesh(leafGeo, MAT.leaf, list.length);
    list.forEach((m, i) => im.setMatrixAt(i, m));
    im.computeBoundingSphere();
    scene.add(im);
    all.push(im);
  }
  leafMats.length = 0;
  return all;
}

// ======================================================================
//  Laterne (Gusseisen, Laterne oben), weicher Lichtkegel + Lichtfleck
// ======================================================================
let beamMat = null;
export function lampPost(scene, x, z) {
  beamMat ??= new THREE.ShaderMaterial({
    uniforms: { color: { value: new THREE.Color(0x3a2c18).multiplyScalar(1.2) } },
    vertexShader: 'varying vec3 vN; varying vec3 vV; varying float vY; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); vY = uv.y; gl_Position = projectionMatrix*mv; }',
    fragmentShader: 'uniform vec3 color; varying vec3 vN; varying vec3 vV; varying float vY; void main(){ float f = pow(abs(dot(normalize(vN), normalize(vV))), 2.2); gl_FragColor = vec4(color * f * pow(vY, 1.6), 1.0);\n#include <colorspace_fragment>\n}',
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  });
  const g = new THREE.Group();
  const seg = LITE ? 8 : 12;
  const add = (geo, m, y = 0) => { const o = new THREE.Mesh(geo, m); o.position.y = y; g.add(o); return o; };
  const lathe = (pts) => new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), seg);
  add(lathe([[0, 0], [0.24, 0], [0.24, 0.12], [0.17, 0.2], [0.15, 0.58], [0.1, 0.66], [0.075, 0.74], [0, 0.74]]), MAT.metal);
  add(new THREE.CylinderGeometry(0.05, 0.068, 3.2, seg), MAT.metal, 2.34);
  add(new THREE.CylinderGeometry(0.085, 0.085, 0.12, seg), MAT.metal, 2.8);
  add(lathe([[0.05, 0], [0.13, 0.1], [0.14, 0.16], [0.06, 0.2]]), MAT.metal, 3.9);
  add(new THREE.BoxGeometry(0.4, 0.05, 0.4), MAT.metal, 4.12);
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const p = add(new THREE.BoxGeometry(0.03, 0.52, 0.03), MAT.metal, 4.4); p.position.x = a * 0.17; p.position.z = b * 0.17; }
  add(new THREE.CylinderGeometry(0.19, 0.14, 0.48, 4, 1), MAT.lantern, 4.4).rotation.y = Math.PI / 4;
  add(new THREE.ConeGeometry(0.33, 0.28, 4), MAT.metal, 4.8).rotation.y = Math.PI / 4;
  add(new THREE.SphereGeometry(0.05, 8, 6), MAT.metal, 4.98);
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 1.9, 4.1, 24, 1, true), beamMat); cone.position.y = 2.15; g.add(cone);
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), glowMat(0x3a2a16)); pool.rotation.x = -Math.PI / 2; pool.position.y = 0.03; g.add(pool);
  g.position.set(x, 0, z);
  scene.add(g);
  return g;
}

// Parkbank: Gusseisen + Holzlatten
export function bench(scene, x, z, rot) {
  const g = new THREE.Group(), iron = [], wood = [];
  const B = (arr, w, h, d, px, py, pz, rx = 0) => { const b = new THREE.BoxGeometry(w, h, d); if (rx) b.rotateX(rx); b.translate(px, py, pz); arr.push(b); };
  for (const s of [-0.85, 0.85]) { B(iron, 0.06, 0.45, 0.06, s, 0.225, 0.2); B(iron, 0.06, 0.95, 0.06, s, 0.47, -0.24, 0.16); B(iron, 0.06, 0.05, 0.5, s, 0.68, 0); B(iron, 0.06, 0.05, 0.5, s, 0.43, -0.02); }
  for (let i = 0; i < 4; i++) B(wood, 1.95, 0.04, 0.09, 0, 0.47, -0.17 + i * 0.115);
  for (let i = 0; i < 3; i++) B(wood, 1.95, 0.1, 0.035, 0, 0.62 + i * 0.13, -0.28 - i * 0.02, -0.16);
  g.add(new THREE.Mesh(merge(iron), MAT.metal), new THREE.Mesh(merge(wood), MAT.wood));
  g.position.set(x, 0, z); g.rotation.y = rot;
  scene.add(g);
  return g;
}
export function bollard(scene, x, z) {
  const m = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.12, 0], [0.12, 0.7], [0.14, 0.74], [0.1, 0.86], [0, 0.9]].map(([a, b]) => new THREE.Vector2(a, b)), 12), MAT.metal);
  m.position.set(x, 0, z);
  scene.add(m);
  return m;
}

// Seiten- und Rückwände: Fenster mit Rahmen, Sims und Sturz, dazu Gesims-Bänder – damit keine Wand kahl ist.
// Die Gruppe liegt auf einer Wand, die nach +z schaut (Mitte bei x = 0); der Aufrufer dreht und schiebt sie hin.
//   rows: Höhen der Fensterbänke, cornice/course: Höhe der Gesims-Bänder (oder null)
export function wallDress({ len, rows = [], wh = 1.6, ww = 1.1, gap = 2.7, trim = 0xd8d0c2, lit = 0.45, pane = null, cornice = null, course = null }) {
  const geo = { trim: [], frame: [], lit: [], glass: [], pane: [] };
  const B = (k, w, h, d, x, y, z) => { const b = new THREE.BoxGeometry(w, h, d); b.translate(x, y, z); worldUV(b, 0.5); geo[k].push(b); };
  const cols = Math.max(1, Math.floor((len - 0.8) / gap));
  for (const sill of rows) for (let i = 0; i < cols; i++) {
    const x = -((cols - 1) * gap) / 2 + i * gap, ft = 0.075;
    B('trim', ww + 0.3, 0.09, 0.16, x, sill - 0.045, 0.08);
    B('trim', ww + 0.24, 0.2, 0.08, x, sill + wh + 0.1, 0.04);
    B('frame', ww, ft, 0.08, x, sill + ft / 2, 0.04); B('frame', ww, ft, 0.08, x, sill + wh - ft / 2, 0.04);
    B('frame', ft, wh, 0.08, x - ww / 2 + ft / 2, sill + wh / 2, 0.04); B('frame', ft, wh, 0.08, x + ww / 2 - ft / 2, sill + wh / 2, 0.04);
    B('frame', ww, 0.05, 0.06, x, sill + wh * 0.56, 0.045); B('frame', 0.045, wh, 0.06, x, sill + wh / 2, 0.045);
    const pg = new THREE.PlaneGeometry(ww - 0.1, wh - 0.1); pg.translate(x, sill + wh / 2, 0.012);
    const on = !pane && R() < lit;
    if (on) { const q = (R() * 4) | 0, uv = pg.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, (uv.getX(k) * 0.9 + 0.05 + (q % 2)) / 2, (uv.getY(k) * 0.9 + 0.05 + (q >> 1)) / 2); }
    geo[pane ? 'pane' : on ? 'lit' : 'glass'].push(pg);
  }
  if (course !== null) B('trim', len, 0.22, 0.14, 0, course, 0.07);
  if (cornice !== null) { B('trim', len + 0.1, 0.34, 0.3, 0, cornice - 0.17, 0.15); B('trim', len + 0.2, 0.1, 0.42, 0, cornice + 0.05, 0.21); }
  const G = new THREE.Group();
  for (const [l, m] of [[geo.trim, surf('stone', trim)], [geo.frame, MAT.frame], [geo.lit, MAT.lit], [geo.glass, MAT.glass], [geo.pane, pane]]) {
    if (l.length) G.add(new THREE.Mesh(merge(l), m));
  }
  return G;
}
// Wand-Schmuck an eine Seite eines Kastens hängen: side = '+x' | '-x' | '+z' | '-z', (hx, hz) = halbe Größe
export function dressWall(parent, side, hx, hz, opts) {
  const len = side.endsWith('x') ? 2 * hz : 2 * hx;
  const G = wallDress({ ...opts, len });
  const k = side[0] === '+' ? 1 : -1;
  if (side.endsWith('x')) { G.position.x = k * hx; G.rotation.y = k * Math.PI / 2; } else { G.position.z = k * hz; G.rotation.y = k > 0 ? 0 : Math.PI; }
  parent.add(G);
  return G;
}

// Pflanzkübel aus Stein mit Buchs-Busch (Blätter landen bei den Baum-Blättern = kein Extra-Aufwand)
export function planterBox(scene, x, z, w = 0.9, d = 0.9) {
  const G = new THREE.Group();
  const body = new THREE.BoxGeometry(w, 0.62, d); body.translate(0, 0.31, 0); worldUV(body, 0.5);
  const lip = new THREE.BoxGeometry(w + 0.08, 0.06, d + 0.08); lip.translate(0, 0.64, 0); worldUV(lip, 0.5);
  G.add(new THREE.Mesh(merge([body, lip]), surf('stone', 0xb8b0a4)));
  const soil = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.1, d - 0.1), MAT.soil); soil.rotation.x = -Math.PI / 2; soil.position.y = 0.665; G.add(soil);
  G.position.set(x, 0, z);
  scene.add(G);
  G.updateWorldMatrix(true, false);
  shrub(G, 0, 0.75, 0, Math.min(w, d) * 0.5);
  return G;
}

// ======================================================================
//  Auto: Karosserie aus einem Seiten-Profil, Scheiben, Räder mit Felgen, Lichter.
//  Länge entlang x, vorne = +x. Lackfarben eher echt als neon.
// ======================================================================
export const CAR_COLORS = [0x7a1c1c, 0x1c2a4a, 0x9aa0a6, 0x151515, 0xd8d0b8, 0x1f3a2c, 0x5a2a5a, 0x2a5a7a];
const carGeo = {};
function carParts() {
  if (carGeo.body) return carGeo;
  const W = 1.78;
  const ext = (shape, depth, bevel) => {
    const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel && !LITE, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2, curveSegments: LITE ? 4 : 8 });
    g.translate(0, 0, -depth / 2);
    return g;
  };
  const body = new THREE.Shape();
  body.moveTo(-2.12, 0.3); body.lineTo(2.08, 0.3); body.quadraticCurveTo(2.2, 0.32, 2.2, 0.52); body.lineTo(2.14, 0.76);
  body.quadraticCurveTo(1.85, 0.86, 1.2, 0.9); body.lineTo(-1.7, 0.94); body.quadraticCurveTo(-2.12, 0.95, -2.17, 0.7); body.lineTo(-2.12, 0.3);
  carGeo.body = ext(body, W - 0.1, true);
  const cab = new THREE.Shape();
  cab.moveTo(1.18, 0.88); cab.quadraticCurveTo(0.7, 1.2, 0.32, 1.36); cab.lineTo(-0.95, 1.39); cab.quadraticCurveTo(-1.4, 1.2, -1.66, 0.92); cab.lineTo(1.18, 0.88);
  carGeo.cab = ext(cab, W - 0.34, false);
  carGeo.roof = new THREE.BoxGeometry(1.2, 0.04, W - 0.36); carGeo.roof.translate(-0.32, 1.39, 0);
  carGeo.pillar = new THREE.BoxGeometry(0.09, 0.47, 0.02);
  const tire = new THREE.CylinderGeometry(0.34, 0.34, 0.24, LITE ? 12 : 20); tire.rotateX(Math.PI / 2);
  const rim = new THREE.CylinderGeometry(0.2, 0.2, 0.02, LITE ? 10 : 16); rim.rotateX(Math.PI / 2);
  const tires = [], rims = [];
  for (const x of [-1.38, 1.36]) for (const z of [-1, 1]) {
    tires.push(tire.clone().translate(x, 0.34, z * (W / 2 - 0.12)));
    rims.push(rim.clone().translate(x, 0.34, z * (W / 2 - 0.0)));
  }
  carGeo.tires = merge(tires); carGeo.rims = merge(rims);
  const bump = [new THREE.BoxGeometry(0.12, 0.16, W - 0.1).translate(2.18, 0.38, 0), new THREE.BoxGeometry(0.12, 0.16, W - 0.1).translate(-2.16, 0.38, 0), new THREE.BoxGeometry(0.04, 0.16, 0.9).translate(2.21, 0.6, 0)];
  carGeo.trim = merge(bump);
  carGeo.head = merge([-1, 1].map((z) => new THREE.BoxGeometry(0.05, 0.11, 0.34).translate(2.17, 0.66, z * 0.6)));
  carGeo.tail = merge([-1, 1].map((z) => new THREE.BoxGeometry(0.05, 0.1, 0.36).translate(-2.17, 0.74, z * 0.6)));
  return carGeo;
}
const paintCache = new Map();
export function car(color = CAR_COLORS[0]) {
  const P = carParts(), g = new THREE.Group();
  if (!paintCache.has(color)) paintCache.set(color, M({ color, roughness: 0.32, metalness: 0.55, envMapIntensity: 1.1 }));
  const paint = paintCache.get(color);
  MAT.headlight ??= new THREE.MeshBasicMaterial({ color: 0xfff2d8 });
  MAT.taillight ??= new THREE.MeshBasicMaterial({ color: 0xc41a1a });
  g.add(new THREE.Mesh(P.body, paint), new THREE.Mesh(P.cab, MAT.glass), new THREE.Mesh(P.roof, paint),
    new THREE.Mesh(P.tires, MAT.dark), new THREE.Mesh(P.rims, MAT.metal), new THREE.Mesh(P.trim, MAT.dark),
    new THREE.Mesh(P.head, MAT.headlight), new THREE.Mesh(P.tail, MAT.taillight));
  return g;
}

// ======================================================================
//  Innenräume (Läden, Wohnung): gleicher Look wie draußen, aber ohne echtes Licht
//  (MeshBasic = schnell; bake.js gibt ihnen eine feste Schattierung)
// ======================================================================
let PLANKS = null;
function plankTex() {
  const W = 512 * Q;
  return texOf(canvas(W, W, (g) => {
    const rows = 8, rh = W / rows;
    for (let r = 0; r < rows; r++) {
      let x = -R() * W * 0.5;
      while (x < W) {
        const len = W * rr(0.35, 0.7), l = rr(0.8, 1.12);
        g.fillStyle = `rgb(${Math.round(128 * l)},${Math.round(84 * l)},${Math.round(52 * l)})`;
        g.fillRect(x, r * rh, len, rh);
        for (let k = 0; k < 7; k++) {
          g.strokeStyle = `rgba(40,20,8,${0.08 + R() * 0.14})`; g.lineWidth = (1 + R() * 1.6) * Q; g.beginPath();
          const y = r * rh + R() * rh;
          g.moveTo(x, y); g.bezierCurveTo(x + len * 0.3, y + rr(-3, 3) * Q, x + len * 0.7, y + rr(-3, 3) * Q, x + len, y + rr(-2, 2) * Q); g.stroke();
        }
        g.fillStyle = 'rgba(20,10,4,0.55)'; g.fillRect(x, r * rh, 2 * Q, rh);
        x += len;
      }
      g.fillStyle = 'rgba(20,10,4,0.6)'; g.fillRect(0, r * rh, W, 2 * Q);
    }
    speckle(g, W, W, 8000, 0.08);
  }));
}
function tileTex(a, b) {
  const W = 256 * Q, n = 4, t = W / n;
  return texOf(canvas(W, W, (g) => {
    g.fillStyle = '#a8a294'; g.fillRect(0, 0, W, W);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const c = new THREE.Color((x + y) % 2 ? a : b).multiplyScalar(rr(0.92, 1.05));
      g.fillStyle = '#' + c.getHexString();
      g.fillRect(x * t + 1.5 * Q, y * t + 1.5 * Q, t - 3 * Q, t - 3 * Q);
    }
    blotch(g, W, W, 10, 0.08, true); speckle(g, W, W, 3000, 0.06);
  }));
}
// Wie groß ein Bild-Durchgang in Metern ist (für worldUV)
export const ROOM_UV = { planks: 0.45, tiles: 0.5, wood: 0.8, plaster: 0.35, stone: 0.5, brick: 1, brick2: 1, slate: 1.2 };
export function roomMat(kind, color = 0xffffff, a, b) {
  const c = new THREE.Color(color);
  return once(`room|${kind}|${c.getHex()}|${a}|${b}`, () => {
    const map = kind === 'planks' ? (PLANKS ??= plankTex()) : kind === 'tiles' ? tileTex(a, b) : kind === 'wood' ? MAT.wood.map : TX[kind].map;
    return new THREE.MeshBasicMaterial({ map, color: c });
  });
}
// Kasten mit Oberfläche in echter Größe (Textur wiederholt sich je Meter, statt gestreckt zu werden)
export function tbox(parent, size, kind, color, pos, rotY = 0) {
  const geo = new THREE.BoxGeometry(...size);
  worldUV(geo, ROOM_UV[kind] ?? 1);
  const m = new THREE.Mesh(geo, roomMat(kind, color));
  m.position.set(...pos);
  m.rotation.y = rotY;
  parent.add(m);
  return m;
}

// ======================================================================
//  Brunnen aus Stein mit Wasser, Wasserfällen und Sprühnebel
// ======================================================================
export function fountain(scene, x, z, k = 1) {
  const f = new THREE.Group();
  f.position.set(x, 0, z);
  f.scale.setScalar(k);
  scene.add(f);
  const stoneM = surf('stone', 0xb9b3a7);
  const seg = LITE ? 40 : 64;
  const lathe = (pts, s = seg) => new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), s);
  const basin = new THREE.Mesh(lathe([[3.72, 0.2], [3.72, 0.66], [3.78, 0.74], [4.2, 0.74], [4.26, 0.66], [4.2, 0.56], [4.02, 0.52], [4.02, 0.12], [4.1, 0.06], [4.1, 0]]), stoneM);
  const center = new THREE.Mesh(lathe([[0, 0.2], [0.82, 0.2], [0.82, 0.42], [0.6, 0.52], [0.43, 0.82], [0.36, 1.3], [0.46, 1.42], [0.36, 1.55], [0.9, 1.6], [1.45, 1.78], [1.64, 1.95], [1.57, 2.01], [1.4, 1.93], [0.42, 1.9], [0.27, 2.0], [0.22, 2.5], [0.31, 2.6], [0.25, 2.7], [0.62, 2.75], [0.86, 2.92], [0.81, 2.98], [0.26, 2.95], [0.16, 3.05], [0.12, 3.35], [0.19, 3.45], [0.08, 3.6], [0, 3.66]], LITE ? 32 : 48), stoneM);
  f.add(basin, center);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(3.75, 48), M({ color: 0x1a2a30, roughness: 0.6 })); floor.rotation.x = -Math.PI / 2; floor.position.y = 0.21; f.add(floor);
  const caust = texOf(canvas(256, 256, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256); g.strokeStyle = 'rgba(255,255,255,0.55)'; for (let i = 0; i < 70; i++) { g.lineWidth = 1 + R() * 2; g.beginPath(); g.ellipse(R() * 256, R() * 256, rr(8, 30), rr(4, 18), R() * 3, 0, Math.PI * 2); g.stroke(); } }), false);
  caust.repeat.set(3, 3);
  const waterM = M({ color: 0x06222b, roughness: 0.08, metalness: 0.1, emissive: 0x23c8e8, emissiveMap: caust, emissiveIntensity: 0.32, envMapIntensity: 0.7, transparent: true, opacity: 0.92 });
  for (const [r, y] of [[3.72, 0.58], [1.45, 1.94], [0.8, 2.94]]) { const w = new THREE.Mesh(new THREE.CircleGeometry(r, 48), waterM); w.rotation.x = -Math.PI / 2; w.position.y = y; f.add(w); }
  const fallTex = texOf(canvas(64, 256, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, 64, 256); for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(255,255,255,${0.2 + R() * 0.6})`; g.fillRect(R() * 64, R() * 256, 1 + R() * 2, 20 + R() * 80); } }), false);
  fallTex.repeat.set(10, 1);
  const fallM = new THREE.MeshBasicMaterial({ color: 0x9ff2ff, map: fallTex, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const f1 = new THREE.Mesh(new THREE.CylinderGeometry(1.62, 1.92, 1.38, 48, 1, true), fallM); f1.position.y = 1.26; f.add(f1);
  const f2 = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 1.0, 0.98, 32, 1, true), fallM); f2.position.y = 2.44; f.add(f2);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(3.74, 0.025, 6, 96), new THREE.MeshBasicMaterial({ color: 0x5fe8ff })); ring.rotation.x = Math.PI / 2; ring.position.y = 0.62; f.add(ring);
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(11, 11), glowMat(0x0a3440)); halo.rotation.x = -Math.PI / 2; halo.position.y = 0.03; f.add(halo);
  // Sprühnebel: Tropfen fliegen im Bogen (läuft komplett auf der Grafikkarte)
  const sprayMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uScale: { value: 400 * k } },
    vertexShader: `attribute vec3 aSeed; uniform float uTime; uniform float uScale; varying float vA;
      void main(){ float t = fract(uTime*0.55 + aSeed.z); float T = t*1.05; float a = aSeed.x; float sp = aSeed.y;
        vec3 p = vec3(cos(a)*sp*T*0.75, 3.62 + 1.9*T - 4.9*T*T, sin(a)*sp*T*0.75);
        vA = smoothstep(0.0,0.08,t) * (1.0 - smoothstep(0.75,1.0,t)) * step(2.9, p.y);
        vec4 mv = modelViewMatrix*vec4(p,1.0); gl_PointSize = 0.05*uScale/-mv.z; gl_Position = projectionMatrix*mv; }`,
    fragmentShader: 'varying float vA; void main(){ float d = length(gl_PointCoord-0.5); gl_FragColor = vec4(0.75,0.97,1.0, vA*0.7*smoothstep(0.5,0.1,d)); }',
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const n = LITE ? 300 : 700, seeds = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { seeds[i * 3] = R() * 6.283; seeds[i * 3 + 1] = rr(0.6, 1.2); seeds[i * 3 + 2] = R(); }
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  pg.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 3));
  const pts = new THREE.Points(pg, sprayMat); pts.frustumCulled = false; f.add(pts);
  return {
    group: f, basin,
    update(t) {
      sprayMat.uniforms.uTime.value = t;
      fallTex.offset.y = -t * 0.9;
      caust.offset.set(Math.sin(t * 0.3) * 0.2, t * 0.03);
    },
  };
}

// ======================================================================
//  Himmel mit Farbverlauf
// ======================================================================
function skyMaterial(top, mid, bot) {
  return new THREE.ShaderMaterial({
    uniforms: { top: { value: new THREE.Color(top) }, mid: { value: new THREE.Color(mid) }, bot: { value: new THREE.Color(bot) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 mid; uniform vec3 bot; varying vec3 vP; void main(){ float h = vP.y; vec3 c = h > 0.12 ? mix(mid, top, smoothstep(0.12, 0.7, h)) : mix(bot, mid, smoothstep(-0.05, 0.12, h)); gl_FragColor = vec4(c,1.0);\n#include <colorspace_fragment>\n}',
    side: THREE.BackSide, depthWrite: false, fog: false,
  });
}
// wandert mit der Kamera mit (sonst wäre er weiter weg als die Sichtweite von 250 m)
export function skyDome(scene, r = 200) {
  const sky = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 16), skyMaterial(0x02040b, 0x081230, 0x1a2850));
  sky.renderOrder = 5;          // als Letztes (nach allem Festen): nur die freien Stellen werden Himmel
  sky.frustumCulled = false;
  sky.userData.dynamic = true;
  sky.onBeforeRender = (renderer, sc, camera) => {
    sky.position.copy(camera.position);
    sky.updateMatrixWorld(true);
  };
  scene.add(sky);
  return sky;
}
