// 3D-Modelle für alles, was man kaufen oder gewinnen kann.
// Benutzt vom Regal zum Anschauen (showcase.js) und von den Regalen in den Läden (town.js).
//
// itemModel(artikel) → THREE.Group, steht auf y = 0, ungefähr 0,3–0,6 m groß.
// Materialien kommen aus einem Zwischenspeicher, damit bake.js gleiche Teile zusammenkleben kann.

import * as THREE from 'three';
import { canvasTex, UI, SIGN } from './build.js';

const cache = new Map();
function M(color, rough = 0.55, metal = 0, emissive = 0) {
  const key = [color, rough, metal, emissive].join('|');
  if (!cache.has(key)) {
    cache.set(key, new THREE.MeshStandardMaterial({
      color, roughness: rough, metalness: metal,
      emissive: emissive ? color : 0x000000, emissiveIntensity: emissive || 0,
    }));
  }
  return cache.get(key);
}
const texCache = new Map();
function T(key, w, h, draw) {
  if (!texCache.has(key)) texCache.set(key, canvasTex(w, h, draw));
  return texCache.get(key);
}
function TM(key, w, h, draw, rough = 0.6) {
  const k = 'tm:' + key;
  if (!cache.has(k)) cache.set(k, new THREE.MeshStandardMaterial({ map: T(key, w, h, draw), roughness: rough }));
  return cache.get(k);
}

function add(g, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  g.add(m);
  return m;
}
const Box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const Cyl = (rt, rb, h, s = 24) => new THREE.CylinderGeometry(rt, rb, h, s);
const Sph = (r, ws = 20, hs = 14) => new THREE.SphereGeometry(r, ws, hs);
const Tor = (r, t, rs = 12, ts = 32, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, rs, ts, arc);

// ----------------------------------------------------------------------
//  Einzelne Modelle
// ----------------------------------------------------------------------
const MODELS = {
  // --- Essen & Trinken ---
  coffee(g) {
    add(g, Cyl(0.075, 0.06, 0.15), M(0xf2efe8, 0.35), 0, 0.075);
    add(g, Cyl(0.068, 0.068, 0.005), M(0x3b2314, 0.2), 0, 0.147);
    add(g, Tor(0.04, 0.012, 8, 16, Math.PI), M(0xf2efe8, 0.35), 0.075, 0.08, 0, 0, 0, -Math.PI / 2);
    add(g, Cyl(0.11, 0.11, 0.012), M(0xf2efe8, 0.35), 0, 0.006);
  },
  shake(g) {
    add(g, Cyl(0.07, 0.045, 0.22), new THREE.MeshStandardMaterial({ color: 0xffd9e6, roughness: 0.1, transparent: true, opacity: 0.85 }), 0, 0.11);
    add(g, Sph(0.07, 16, 10), M(0xfff6ef, 0.8), 0, 0.235);
    add(g, Sph(0.022), M(0xc4102b, 0.3), 0.01, 0.3);
    add(g, Cyl(0.008, 0.008, 0.22, 8), M(0xff2d95, 0.4), 0.03, 0.3, 0, 0, 0, -0.25);
  },
  burger(g) {
    add(g, Cyl(0.11, 0.1, 0.04), M(0xc98a3c, 0.7), 0, 0.02);
    add(g, Cyl(0.115, 0.115, 0.035), M(0x5a2e18, 0.8), 0, 0.055);
    add(g, Cyl(0.12, 0.12, 0.01), M(0xffc23d, 0.5), 0, 0.077);
    add(g, Cyl(0.118, 0.118, 0.012), M(0x3fae4a, 0.7), 0, 0.088);
    const top = add(g, Sph(0.11, 20, 10), M(0xd9963f, 0.6), 0, 0.094);
    top.scale.y = 0.6;
    top.geometry = new THREE.SphereGeometry(0.11, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2);
  },
  slice(g) {
    const s = new THREE.Shape();
    s.moveTo(0, 0); s.lineTo(-0.12, 0.26); s.quadraticCurveTo(0, 0.3, 0.12, 0.26); s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.025, bevelEnabled: false });
    add(g, geo, M(0xf2b24a, 0.6), 0, 0.03, 0.12, -Math.PI / 2);
    for (const [x, z] of [[-0.03, -0.05], [0.04, -0.11], [-0.02, -0.17], [0.05, -0.2]]) add(g, Cyl(0.022, 0.022, 0.01, 14), M(0xb32418, 0.5), x, 0.058, z + 0.12);
    add(g, Box(0.26, 0.03, 0.05), M(0xc98a3c, 0.7), 0, 0.045, -0.15 + 0.12 - 0.02);
  },
  family(g) {
    add(g, Box(0.42, 0.05, 0.42), M(0xe9e2d4, 0.8), 0, 0.025);
    add(g, Cyl(0.19, 0.19, 0.02, 32), M(0xf2b24a, 0.6), 0, 0.06);
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4, r = 0.04 + (i % 3) * 0.045;
      add(g, Cyl(0.022, 0.022, 0.01, 14), M(0xb32418, 0.5), Math.cos(a) * r, 0.073, Math.sin(a) * r);
    }
    add(g, Box(0.42, 0.3, 0.01), M(0xe9e2d4, 0.8), 0, 0.17, -0.21, -0.35);
  },
  'job-pizza'(g) {
    add(g, Box(0.38, 0.06, 0.38), M(0xe9e2d4, 0.8), 0, 0.03);
    add(g, Box(0.38, 0.06, 0.38), M(0xe9e2d4, 0.8), 0, 0.09, 0, 0, 0.3);
    add(g, Box(0.2, 0.005, 0.12), TM('pizzalogo', 128, 64, (c, w, h) => {
      c.fillStyle = '#e9e2d4'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#c4102b'; c.font = `800 34px ${SIGN}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('PIZZA', w / 2, h / 2);
    }), 0, 0.123, 0, 0, 0.3);
  },
  'job-dishes'(g) {
    for (let i = 0; i < 5; i++) add(g, Cyl(0.14, 0.1, 0.018, 28), M(0xf4f4f8, 0.25), 0, 0.01 + i * 0.022);
    add(g, Box(0.1, 0.05, 0.07), M(0xffc23d, 0.9), 0.17, 0.025, 0.05);
    add(g, Box(0.1, 0.015, 0.07), M(0x2dbb5a, 0.9), 0.17, 0.057, 0.05);
  },
  cone(g, top = [0xfff3dc]) {
    add(g, Cyl(0.06, 0.005, 0.2, 16), M(0xd9a35f, 0.8), 0, 0.1, 0, Math.PI);
    top.forEach((c, i) => add(g, Sph(0.062, 16, 12), M(c, 0.7), (i - (top.length - 1) / 2) * 0.03, 0.22 + i * 0.07, 0));
  },
  rainbow(g) { MODELS.cone(g, [0xff6fa8, 0x7fe3ff, 0xc89bff]); },
  split(g) {
    const boat = add(g, Sph(0.16, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), M(0xeef4ff, 0.15));
    boat.geometry = new THREE.SphereGeometry(0.16, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
    boat.scale.set(1.5, 0.5, 0.7); boat.position.y = 0.08;
    const banana = add(g, Tor(0.17, 0.025, 8, 20, Math.PI * 0.7), M(0xffe07a, 0.6), 0, 0.03, 0, Math.PI / 2, 0, Math.PI * 0.15);
    banana.scale.set(1, 1, 0.6);
    [0xfff3dc, 0x5a2e18, 0xff8fb4].forEach((c, i) => add(g, Sph(0.055, 14, 10), M(c, 0.7), (i - 1) * 0.1, 0.11, 0));
    add(g, Sph(0.018), M(0xc4102b, 0.3), 0, 0.17, 0);
  },
  glazed(g, icing = 0xff8fb4, sprinkles = true) {
    add(g, Tor(0.075, 0.042, 14, 28), M(0xd99a52, 0.75), 0, 0.042, 0, Math.PI / 2);
    const top = add(g, new THREE.TorusGeometry(0.075, 0.044, 14, 28, Math.PI * 2), M(icing, 0.35), 0, 0.05, 0, Math.PI / 2);
    top.scale.set(1, 1, 0.55);
    if (sprinkles) for (let i = 0; i < 14; i++) {
      const a = i * 0.45, r = 0.06 + (i % 3) * 0.015;
      add(g, Box(0.016, 0.005, 0.005), M([0xffffff, 0x00e1ff, 0xffc23d][i % 3], 0.5), Math.cos(a) * r, 0.07, Math.sin(a) * r, 0, a, 0);
    }
  },
  lucky(g) { MODELS.glazed(g, 0xffc23d, false); add(g, Sph(0.012), M(0xffffff, 0.2, 0, 1.5), 0.05, 0.09, 0.02); },
  // --- Sammel-Sachen ---
  'toy-yoyo'(g) {
    for (const z of [-0.035, 0.035]) add(g, Cyl(0.08, 0.08, 0.04, 28), M(0xff2d95, 0.3, 0.1, 0.25), 0, 0.09, z, Math.PI / 2);
    add(g, Cyl(0.02, 0.02, 0.03, 12), M(0xdddddd, 0.3, 0.6), 0, 0.09, 0, Math.PI / 2);
    add(g, Cyl(0.002, 0.002, 0.25, 4), M(0xffffff, 0.8), 0, 0.22, 0);
  },
  'toy-cube'(g) {
    const cols = [0xff2d95, 0x00e1ff, 0xffc23d, 0x2dffc4, 0x8a3dff, 0xf4f4f8];
    for (let x = -1; x <= 1; x++) for (let y = 0; y < 3; y++) for (let z = -1; z <= 1; z++) {
      add(g, Box(0.052, 0.052, 0.052), M(cols[(x + 2 * y + 3 * z + 9) % 6], 0.35), x * 0.056, 0.03 + y * 0.056, z * 0.056);
    }
  },
  'toy-robot'(g) {
    const body = M(0xb8c0cc, 0.3, 0.7);
    add(g, Box(0.16, 0.18, 0.11), body, 0, 0.2);
    add(g, Box(0.12, 0.1, 0.1), body, 0, 0.35);
    for (const x of [-0.03, 0.03]) add(g, Sph(0.016), M(0x00e1ff, 0.2, 0, 1.2), x, 0.36, 0.051);
    add(g, Cyl(0.005, 0.005, 0.06, 6), body, 0, 0.43);
    add(g, Sph(0.014), M(0xff2d95, 0.3, 0, 1), 0, 0.46);
    for (const x of [-0.045, 0.045]) add(g, Box(0.05, 0.11, 0.07), body, x, 0.055);
    for (const x of [-0.105, 0.105]) add(g, Box(0.04, 0.14, 0.05), body, x, 0.21);
    add(g, Cyl(0.02, 0.02, 0.02, 12), M(0xffc23d, 0.3, 0.8), 0, 0.2, -0.065, Math.PI / 2);
  },
  'toy-rc'(g) {
    add(g, Box(0.34, 0.07, 0.17), M(0xff2d95, 0.25, 0.3), 0, 0.08);
    add(g, Box(0.16, 0.06, 0.14), M(0x111118, 0.1, 0.2), -0.02, 0.145);
    add(g, Box(0.04, 0.01, 0.2), M(0x111118, 0.4), -0.16, 0.18);
    for (const x of [-0.11, 0.11]) for (const z of [-0.085, 0.085]) add(g, Cyl(0.045, 0.045, 0.035, 16), M(0x1a1a1a, 0.8), x, 0.045, z, Math.PI / 2);
    add(g, Box(0.005, 0.02, 0.14), M(0xffffff, 0.3, 0, 1.2), 0.172, 0.085, 0);
  },
  comic(g, n = 1) {
    const covers = ['#c4102b', '#1f4fb8', '#2b8a3e', '#6b1fb8'];
    const mat = TM('comic' + n, 192, 288, (c, w, h) => {
      c.fillStyle = covers[(n - 1) % 4]; c.fillRect(0, 0, w, h);
      c.fillStyle = '#fff'; c.fillRect(0, 0, w, 54);
      c.fillStyle = '#111'; c.font = `800 22px ${SIGN}`; c.textAlign = 'center'; c.fillText('CAPTAIN', w / 2, 26); c.fillText('PIXEL', w / 2, 48);
      c.fillStyle = '#ffc23d'; c.beginPath(); c.arc(w / 2, 160, 56, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#111'; c.font = `700 60px ${UI}`; c.textBaseline = 'middle'; c.fillText('#' + n, w / 2, 165);
      c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(0, h - 30, w, 30);
    });
    const edge = M(0xf2efe8, 0.9);
    const b = add(g, Box(0.2, 0.3, 0.012), [edge, edge, edge, edge, mat, edge], 0, 0.15, 0, -0.12);
    b.material = [edge, edge, edge, edge, mat, edge];
    add(g, Box(0.06, 0.05, 0.08), M(0x111118, 0.5), 0, 0.025, -0.04);
  },
  record(g, name = 'SYNTH', color = 0x8a3dff) {
    const sleeve = TM('sleeve' + name, 256, 256, (c, w, h) => {
      const grd = c.createLinearGradient(0, 0, w, h);
      grd.addColorStop(0, '#120c22'); grd.addColorStop(1, '#' + new THREE.Color(color).getHexString());
      c.fillStyle = grd; c.fillRect(0, 0, w, h);
      c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = 3;
      for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(0, 150 + i * 16); c.lineTo(w, 150 + i * 16 - 40); c.stroke(); }
      c.fillStyle = '#fff'; c.font = `800 26px ${SIGN}`; c.textAlign = 'center'; c.fillText(name, w / 2, 60);
    }, 0.5);
    const dark = M(0x0d0b14, 0.5);
    const s = add(g, Box(0.3, 0.3, 0.008), dark, -0.03, 0.15, -0.01, -0.1);
    s.material = [dark, dark, dark, dark, sleeve, dark];
    add(g, Cyl(0.14, 0.14, 0.004, 40), M(0x0a0a0a, 0.25), 0.06, 0.15, 0.01, Math.PI / 2 - 0.1);
    add(g, Cyl(0.045, 0.045, 0.006, 24), M(color, 0.5), 0.06, 0.15, 0.012, Math.PI / 2 - 0.1);
  },
  pass(g) {
    const card = TM('passcard', 320, 200, (c, w, h) => {
      const grd = c.createLinearGradient(0, 0, w, h);
      grd.addColorStop(0, '#1b1036'); grd.addColorStop(1, '#0a2a4a');
      c.fillStyle = grd; c.fillRect(0, 0, w, h);
      c.fillStyle = '#ffc23d'; c.fillRect(24, 70, 50, 38);
      c.fillStyle = '#fff'; c.font = `800 30px ${SIGN}`; c.fillText('ARCADE', 24, 48);
      c.fillStyle = '#00e1ff'; c.font = `700 28px ${UI}`; c.fillText('PASS · MEMBER', 24, 160);
      c.strokeStyle = 'rgba(255,255,255,0.25)'; c.lineWidth = 2; c.strokeRect(6, 6, w - 12, h - 12);
    }, 0.3);
    const edge = M(0x222233, 0.3, 0.5);
    const m = add(g, Box(0.24, 0.15, 0.006), edge, 0, 0.1, 0, -0.25);
    m.material = [edge, edge, edge, edge, card, edge];
    add(g, Box(0.12, 0.04, 0.06), M(0x111118, 0.5), 0, 0.02, -0.02);
  },
  // Hoverboard: flaches Brett mit runden Enden, Neon-Kante und zwei leuchtenden Schwebe-Düsen (ca. 0,5 m lang, längs x)
  hoverboard(g) {
    const shape = new THREE.Shape();
    const L = 0.25, W = 0.07;
    shape.moveTo(-L + W, -W);
    shape.lineTo(L - W, -W);
    shape.absarc(L - W, 0, W, -Math.PI / 2, Math.PI / 2, false);
    shape.lineTo(-L + W, W);
    shape.absarc(-L + W, 0, W, Math.PI / 2, Math.PI * 1.5, false);
    const deck = new THREE.ExtrudeGeometry(shape, { depth: 0.022, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2, curveSegments: 12 });
    deck.rotateX(-Math.PI / 2);
    add(g, deck, M(0x15131c, 0.35, 0.4), 0, 0.03, 0);
    // Griff-Belag oben + Neon-Streifen
    add(g, Box(0.3, 0.004, 0.09), M(0x0a0a0e, 0.9), 0, 0.06, 0);
    for (const z of [-0.055, 0.055]) add(g, Box(0.4, 0.006, 0.008), M(0xff2d95, 0.4, 0, 1.2), 0, 0.058, z);
    add(g, Box(0.05, 0.006, 0.09), M(0x2dffc4, 0.4, 0, 1.2), 0.17, 0.059, 0);
    // Schwebe-Düsen unten
    for (const x of [-0.15, 0.15]) {
      add(g, Cyl(0.045, 0.05, 0.025, 20), M(0x2a2833, 0.3, 0.7), x, 0.017, 0);
      add(g, Cyl(0.035, 0.035, 0.006, 20), M(0x00e1ff, 0.4, 0, 1.5), x, 0.003, 0);
    }
  },
  magnet(g) {
    add(g, Tor(0.09, 0.035, 12, 24, Math.PI), M(0xc4102b, 0.35, 0.3), 0, 0.2, 0, 0, 0, 0);
    for (const x of [-0.09, 0.09]) {
      add(g, Cyl(0.035, 0.035, 0.1, 16), M(0xc4102b, 0.35, 0.3), x, 0.15, 0);
      add(g, Cyl(0.036, 0.036, 0.04, 16), M(0xdfe4ea, 0.2, 0.9), x, 0.08, 0);
    }
  },
  // --- Klamotten (für Regale; zum Anprobieren zeigt showcase.js eine Puppe) ---
  hat(g, it) {
    const c = new THREE.Color(it.color).getHex();
    if (it.look === 'tophat') { add(g, Cyl(0.13, 0.13, 0.01, 28), M(c, 0.5), 0, 0.005); add(g, Cyl(0.08, 0.085, 0.16, 24), M(c, 0.5), 0, 0.09); return; }
    if (it.look === 'crown') {
      add(g, Cyl(0.09, 0.09, 0.07, 24, 1, true), M(c, 0.25, 0.9), 0, 0.035);
      for (let i = 0; i < 6; i++) add(g, new THREE.ConeGeometry(0.02, 0.05, 6), M(c, 0.25, 0.9), Math.cos(i) * 0.088, 0.095, Math.sin(i) * 0.088);
      return;
    }
    const dome = add(g, new THREE.SphereGeometry(0.1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), M(c, 0.8), 0, 0.01);
    dome.scale.y = it.look === 'beanie' ? 1.25 : 0.85;
    if (it.look === 'cap') add(g, Cyl(0.08, 0.08, 0.008, 20, 1, false), M(c, 0.8), 0, 0.012, 0.09);
    if (it.look === 'beanie') add(g, Cyl(0.102, 0.102, 0.04, 20), M(new THREE.Color(c).multiplyScalar(0.8).getHex(), 0.9), 0, 0.03);
  },
  glasses(g, it) {
    const c = new THREE.Color(it.color).getHex();
    if (it.look === 'monocle') {
      add(g, Tor(0.035, 0.005, 8, 24), M(0xffd23f, 0.2, 0.9), 0, 0.08);
      add(g, Cyl(0.002, 0.002, 0.12, 4), M(0xffd23f, 0.2, 0.9), 0.03, 0.02, 0, 0, 0, 0.5);
      return;
    }
    const lens = it.look === '3d' ? [M(0xc4102b, 0.1), M(0x1f6fd1, 0.1)] : [M(0x0a0a0f, 0.05, 0.3), M(0x0a0a0f, 0.05, 0.3)];
    add(g, Box(0.2, 0.012, 0.01), M(c === 0x111111 ? 0x222222 : c, 0.4), 0, 0.1);
    [-0.05, 0.05].forEach((x, i) => add(g, Box(0.085, 0.05, 0.008), lens[i], x, 0.075));
    for (const x of [-0.1, 0.1]) add(g, Box(0.006, 0.006, 0.16), M(0x222222, 0.4), x, 0.095, -0.08);
  },
  top(g, it) {
    const c = new THREE.Color(it.color).getHex();
    add(g, Tor(0.09, 0.006, 6, 20, Math.PI), M(0x888888, 0.3, 0.8), 0, 0.5, 0, 0, 0, 0);
    add(g, Box(0.26, 0.32, 0.07), M(c, 0.8), 0, 0.3);
    const long = it.look !== 'tee';
    for (const s of [-1, 1]) add(g, Box(0.07, long ? 0.28 : 0.1, 0.06), M(c, 0.8), s * 0.165, long ? 0.31 : 0.4, 0, 0, 0, s * 0.12);
    if (it.look === 'suit') {
      add(g, Box(0.08, 0.2, 0.072), M(0xf4f4f8, 0.6), 0, 0.36);
      add(g, Box(0.025, 0.16, 0.075), M(new THREE.Color(it.tie || '#111').getHex(), 0.5), 0, 0.36);
    }
    if (it.look === 'hoodie') add(g, Box(0.14, 0.06, 0.075), M(new THREE.Color(c).multiplyScalar(0.8).getHex(), 0.8), 0, 0.22);
  },
  shoes(g, it) {
    const c = new THREE.Color(it.color).getHex();
    for (const x of [-0.06, 0.06]) {
      add(g, Box(0.085, 0.06, 0.22), M(c, it.look === 'loafers' ? 0.15 : 0.7, it.look === 'loafers' ? 0.3 : 0), x, it.look === 'skates' ? 0.07 : 0.03, 0);
      add(g, Box(0.088, 0.018, 0.225), M(0xf4f4f8, 0.6), x, it.look === 'skates' ? 0.04 : 0.009, 0);
      if (it.look === 'skates') for (const z of [-0.07, 0.07]) add(g, Cyl(0.028, 0.028, 0.03, 12), M(0x2dffc4, 0.4, 0, 0.4), x, 0.028, z, 0, 0, Math.PI / 2);
    }
  },
  // --- Preise (Ticket-Theke) ---
  keychain(g) {
    add(g, Tor(0.03, 0.004, 8, 20), M(0xdfe4ea, 0.2, 0.9), 0, 0.27);
    add(g, Box(0.012, 0.04, 0.004), M(0xdfe4ea, 0.2, 0.9), 0, 0.23);
    add(g, Box(0.09, 0.12, 0.02), M(0xff2d95, 0.2, 0, 0.6), 0, 0.15);
    add(g, Box(0.05, 0.07, 0.022), M(0x00e1ff, 0.2, 0, 0.8), 0, 0.15);
  },
  dice(g) {
    const pip = M(0x111118, 0.3);
    [[-0.05, 0.3], [0.06, -0.5]].forEach(([x, ry], k) => {
      add(g, Box(0.09, 0.09, 0.09), M(0xdfe4ea, 0.15, 1), x, 0.045 + (k ? 0 : 0), k * 0.04, 0, ry);
      add(g, Cyl(0.01, 0.01, 0.004, 10), pip, x, 0.092, k * 0.04);
    });
  },
  figure(g) {
    const suit = M(0x14121c, 0.35, 0.4);
    const neon = M(0x00e1ff, 0.3, 0, 1.2);
    add(g, Cyl(0.09, 0.1, 0.03, 24), M(0x1a1a22, 0.4, 0.5), 0, 0.015);
    for (const x of [-0.025, 0.025]) add(g, Box(0.035, 0.14, 0.04), suit, x, 0.1);
    add(g, Box(0.1, 0.13, 0.06), suit, 0, 0.235);
    add(g, Box(0.1, 0.008, 0.062), neon, 0, 0.27);
    for (const s of [-1, 1]) add(g, Box(0.03, 0.12, 0.035), suit, s * 0.068, 0.23, 0, 0, 0, s * 0.15);
    add(g, Sph(0.04, 14, 10), M(0x2a2a33, 0.3, 0.3), 0, 0.33);
    add(g, Box(0.07, 0.014, 0.02), neon, 0, 0.335, 0.032);
  },
  handheld(g) {
    const screen = TM('handheld', 128, 112, (c, w, h) => {
      c.fillStyle = '#0d2a1a'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#5dff9a'; for (let i = 0; i < 5; i++) c.fillRect(14 + i * 20, 60 - (i % 2) * 14, 14, 14);
      c.font = `700 18px ${UI}`; c.fillText('READY', 34, 100);
    }, 0.2);
    const body = M(0xd8d4cc, 0.5);
    const b = add(g, Box(0.16, 0.26, 0.035), body, 0, 0.15, 0, -0.18);
    add(g, Box(0.11, 0.09, 0.004), screen, 0, 0.2, 0.017 - 0.005, -0.18);
    add(g, Box(0.05, 0.016, 0.01), M(0x222222, 0.5), -0.035, 0.1, 0.03, -0.18);
    add(g, Box(0.016, 0.05, 0.01), M(0x222222, 0.5), -0.035, 0.1, 0.03, -0.18);
    for (const [x, y] of [[0.04, 0.105], [0.06, 0.09]]) add(g, Cyl(0.011, 0.011, 0.01, 12), M(0xc4102b, 0.4), x, y, 0.032, Math.PI / 2 - 0.18);
    void b;
  },
  katana(g) {
    add(g, Box(0.5, 0.02, 0.06), M(0x1a1a22, 0.5), 0, 0.03);
    add(g, Box(0.5, 0.02, 0.06), M(0x1a1a22, 0.5), 0, 0.12);
    const blade = add(g, Box(0.62, 0.012, 0.028), M(0xff2d95, 0.2, 0, 1.4), 0.07, 0.17, 0);
    blade.rotation.z = 0.04;
    add(g, Box(0.06, 0.05, 0.05), M(0xffc23d, 0.3, 0.9), -0.26, 0.16, 0);
    add(g, Box(0.2, 0.025, 0.025), M(0x111111, 0.8), -0.38, 0.155, 0);
  },
  // geheime Preise
  token(g) {
    add(g, Cyl(0.1, 0.1, 0.02, 40), M(0xffc23d, 0.2, 1), 0, 0.12, 0, Math.PI / 2);
    add(g, Tor(0.085, 0.006, 8, 40), M(0xfff0b0, 0.2, 1), 0, 0.12, 0.011);
    add(g, Box(0.08, 0.03, 0.06), M(0x111118, 0.5), 0, 0.015);
  },
  holo(g) {
    const holo = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.1, metalness: 1, emissive: 0x8a3dff, emissiveIntensity: 0.4 });
    holo.userData.live = true;
    add(g, Box(0.18, 0.26, 0.006), holo, 0, 0.16, 0, -0.2);
    add(g, Box(0.1, 0.03, 0.06), M(0x111118, 0.5), 0, 0.015, -0.02);
  },
  trophy(g) {
    const gold = M(0xffc23d, 0.2, 1);
    add(g, Box(0.14, 0.05, 0.14), M(0x111118, 0.4), 0, 0.025);
    add(g, Cyl(0.015, 0.03, 0.1, 12), gold, 0, 0.1);
    const cup = add(g, new THREE.SphereGeometry(0.08, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), gold, 0, 0.23);
    cup.scale.y = 1.2;
    for (const s of [-1, 1]) add(g, Tor(0.03, 0.007, 8, 16), gold, s * 0.085, 0.21, 0, 0, Math.PI / 2);
  },
  diamond(g) {
    const d = add(g, new THREE.OctahedronGeometry(0.1, 0), new THREE.MeshStandardMaterial({ color: 0xbfefff, roughness: 0, metalness: 0.2, emissive: 0x00e1ff, emissiveIntensity: 0.5 }), 0, 0.2);
    d.scale.y = 1.3;
    add(g, Cyl(0.06, 0.08, 0.04, 6), M(0x111118, 0.4), 0, 0.02);
  },
  jacket(g) { MODELS.top(g, { color: '#111118', look: 'jacket' }); add(g, Box(0.26, 0.01, 0.072), M(0xff2d95, 0.3, 0, 1), 0, 0.33); },
};

// Welches Modell gehört zu welchem Artikel?
export function itemModel(it) {
  const g = new THREE.Group();
  const id = it.id || '';
  if (it.effect === 'wear') {
    MODELS[it.slot === 'top' ? 'top' : it.slot](g, it);
  } else if (id.startsWith('comic-')) MODELS.comic(g, Number(id.split('-')[1]));
  else if (it.effect === 'song') MODELS.record(g, it.song.split(' ')[0], [0x8a3dff, 0xff2d95, 0x00e1ff][id.length % 3]);
  else if (MODELS[it.model || id]) MODELS[it.model || id](g);
  else add(g, Box(0.2, 0.2, 0.2), M(0x8a3dff, 0.4), 0, 0.1);
  return g;
}
