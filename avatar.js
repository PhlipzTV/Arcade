// Menschen-Figuren: deine Spielfigur, die Verkäufer und die "YOUR LOOK"-Puppen.
//   buildAvatar(look)              – 3D-Figur mit Gelenken (Arme + Beine schwingen beim Laufen)
//   dressAvatar(figur, outfit)     – zieht der Figur Sachen aus shops.js an
//   animateAvatar(figur, phase, k) – Laufbewegung (phase läuft mit der Zeit, k = 0 stehen … 1 laufen)
//   drawAvatar(g, x, y, s, outfit) – malt die Figur flach (ARCADE PASS, Laden-Menü, Kleiderschrank)
//
// look   = wie die Person an sich aussieht: { skin, hair: 'short'|'long'|'bun'|'bald', hairColor, shirt, pants, shoe, pose }
//          pose: 'counter' = Hände auf der Theke (Verkäufer)
// outfit = { hat, glasses, top, shoes } – jeweils die id eines Artikels aus shops.js (oder direkt ein Artikel-Objekt)
//
// Maße wie ein echter Mensch: ca. 1,78 m groß, Kopf ungefähr 1/7 der Körpergröße.

import * as THREE from 'three';
import { ITEMS } from './shops.js';

export const PLAYER_LOOK = { skin: '#e0ac80', hair: 'short', hairColor: '#2e1d12', shirt: '#2e3142', pants: '#1f2a3d', shoe: '#22222a' };

const mats = new Map();
const mat = (c) => {
  const key = String(c);
  if (!mats.has(key)) mats.set(key, new THREE.MeshLambertMaterial({ color: c }));   // echtes Licht → wirkt plastisch
  return mats.get(key);
};
const piece = (outfit, slot) => {
  const v = outfit?.[slot];
  if (!v) return null;
  return typeof v === 'object' ? v : ITEMS[v] || null;
};
const shade = (hex, f) => '#' + new THREE.Color(hex).multiplyScalar(f).getHexString();

// ----------------------------------------------------------------------
//  3D
// ----------------------------------------------------------------------
export function buildAvatar(look = {}) {
  const root = new THREE.Group();
  root.userData.look = { ...PLAYER_LOOK, ...look };
  dressAvatar(root, {});
  return root;
}

export function dressAvatar(root, outfit) {
  const L = root.userData.look;
  root.userData.outfit = outfit;
  // alten Körper wegräumen
  if (root.userData.body) {
    root.remove(root.userData.body);
    root.userData.body.traverse((o) => o.geometry?.dispose());
  }
  const body = new THREE.Group();
  root.add(body);
  root.userData.body = body;

  const top = piece(outfit, 'top');
  const hat = piece(outfit, 'hat');
  const gl = piece(outfit, 'glasses');
  const shoes = piece(outfit, 'shoes');

  const SKIN = L.skin;
  const shirt = top ? top.color : L.shirt;
  const pants = top?.pants || L.pants;
  const longSleeves = top && top.look !== 'tee';

  const mesh = (parent, geo, color, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geo, mat(color));
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  const cyl = (rt, rb, h, seg = 10) => new THREE.CylinderGeometry(rt, rb, h, seg);
  const sph = (r, a = 14, b = 10) => new THREE.SphereGeometry(r, a, b);
  const bx = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const pivot = (parent, x, y, z = 0) => {
    const p = new THREE.Group();
    p.position.set(x, y, z);
    parent.add(p);
    return p;
  };

  const cap = (r, len, seg = 8) => new THREE.CapsuleGeometry(r, len, 2, seg);   // Glied mit runden Enden (keine Kugel-Gelenke)
  const lathe = (pts, seg = 14) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);

  // --- Beine (Hüfte -> Knie -> Fuß) ---
  const HIP = 0.92;
  const legs = [];
  const sc = shoes ? shoes.color : L.shoe;
  const sole = shoes?.look === 'loafers' ? '#15110c' : shoes ? '#e6e6ea' : '#d9d9de';
  for (const s of [-1, 1]) {
    const hip = pivot(body, s * 0.088, HIP);
    mesh(hip, cap(0.074, 0.31), pants, 0, -0.21);                    // Oberschenkel
    const knee = pivot(hip, 0, -0.44);
    mesh(knee, cap(0.056, 0.32), pants, 0, -0.2);                    // Unterschenkel
    mesh(knee, cyl(0.06, 0.064, 0.05, 12), shade(pants, 0.85), 0, -0.4);   // Hosensaum
    // Schuh: runde Kappe + Sohle
    const toe = mesh(knee, cap(0.05, 0.13), sc, 0, -0.445, 0.045);
    toe.rotation.x = Math.PI / 2;
    toe.scale.set(1.05, 1, 0.78);
    mesh(knee, bx(0.106, 0.028, 0.25), sole, 0, -0.475, 0.045);
    if (shoes?.look === 'sneakers') mesh(knee, bx(0.108, 0.012, 0.18), '#ff2d95', 0, -0.455, 0.03);
    if (shoes?.look === 'loafers') mesh(knee, bx(0.06, 0.015, 0.03), '#ffd23f', 0, -0.41, 0.14);
    if (shoes?.look === 'skates') {
      for (const z of [-0.04, 0.13]) {
        const w = mesh(knee, cyl(0.03, 0.03, 0.04, 8), '#ffc23d', 0, -0.51, z);
        w.rotation.z = Math.PI / 2;
      }
    }
    legs.push({ hip, knee });
  }
  // Becken (Hose)
  mesh(body, lathe([[0, 0.83], [0.135, 0.83], [0.158, 0.9], [0.156, 0.99], [0, 0.99]]), pants).scale.z = 0.66;

  // --- Oberkörper: Brust breiter, Taille schmaler, runde Schultern ---
  const torso = mesh(body, lathe([[0, 0.94], [0.158, 0.94], [0.16, 1.0], [0.148, 1.1], [0.156, 1.22], [0.178, 1.33],
    [0.19, 1.42], [0.178, 1.475], [0.12, 1.515], [0.055, 1.54], [0, 1.545]]), shirt);
  torso.scale.z = 0.62;
  mesh(body, new THREE.TorusGeometry(0.052, 0.012, 6, 16), shade(shirt, 0.75), 0, 1.535, 0.005).rotation.x = Math.PI / 2;  // Kragen
  if (top?.look === 'tee') mesh(body, bx(0.13, 0.13, 0.01), '#ffffff', 0, 1.3, 0.11);
  if (top?.look === 'hoodie') {
    const hood = mesh(body, new THREE.TorusGeometry(0.1, 0.045, 6, 14), shirt, 0, 1.5, -0.05);
    hood.rotation.x = Math.PI / 2.4;
    for (const x of [-0.035, 0.035]) mesh(body, cyl(0.006, 0.006, 0.14, 4), '#ffffff', x, 1.4, 0.105);
    mesh(body, bx(0.18, 0.08, 0.01), shade(shirt, 0.8), 0, 1.11, 0.1);
  }
  if (top?.look === 'suit') {
    const v = mesh(body, new THREE.ConeGeometry(0.06, 0.2, 3), top.shirt || '#ffffff', 0, 1.4, 0.1);
    v.rotation.x = Math.PI;
    v.scale.z = 0.2;
    if (top.bow) for (const x of [-0.028, 0.028]) mesh(body, bx(0.045, 0.035, 0.02), top.tie, x, 1.48, 0.11);
    else mesh(body, bx(0.03, 0.18, 0.015), top.tie, 0, 1.38, 0.112);
    for (const y of [1.2, 1.12]) mesh(body, sph(0.01, 6, 4), '#222', 0.03, y, 0.105);
  }
  if (top?.look === 'jacket') {
    mesh(body, bx(0.015, 0.48, 0.01), '#7a5a00', 0, 1.25, 0.11);
    for (const x of [-0.07, 0.07]) mesh(body, bx(0.06, 0.08, 0.02), '#fff1a8', x, 1.46, 0.09);
  }

  // --- Arme (Schulter -> Ellbogen -> Hand) ---
  const arms = [];
  for (const s of [-1, 1]) {
    const sh = pivot(body, s * 0.2, 1.425);
    sh.rotation.z = s * 0.1;
    if (longSleeves) mesh(sh, cap(0.052, 0.2), shirt, 0, -0.14);
    else {
      mesh(sh, cap(0.046, 0.2), SKIN, 0, -0.15);                      // Oberarm
      mesh(sh, cyl(0.058, 0.055, 0.15, 12), shirt, 0, -0.055);         // kurzer Ärmel
    }
    const el = pivot(sh, 0, -0.285);
    mesh(el, cap(0.041, 0.18), longSleeves ? shirt : SKIN, 0, -0.12);
    if (longSleeves) mesh(el, cyl(0.04, 0.04, 0.03, 10), SKIN, 0, -0.235);   // Handgelenk
    mesh(el, sph(0.046, 10, 8), SKIN, 0, -0.29, 0.005).scale.set(0.5, 1.15, 0.8);   // Hand (flach, zum Körper hin)
    arms.push({ sh, el });
  }

  // --- Hals + Kopf ---
  mesh(body, cyl(0.046, 0.052, 0.11), SKIN, 0, 1.565);
  const head = pivot(body, 0, 1.68);
  mesh(head, sph(0.105, 16, 12), SKIN).scale.set(0.87, 1.07, 0.97);           // Schädel
  for (const s of [-1, 1]) {
    mesh(head, sph(0.024, 8, 6), SKIN, s * 0.092, -0.005, -0.005).scale.set(0.5, 1, 0.8);   // Ohren
    mesh(head, sph(0.017, 8, 6), '#f4f1ec', s * 0.034, 0.012, 0.086).scale.set(1.15, 0.72, 0.5);   // Augapfel
    mesh(head, sph(0.0095, 6, 4), '#2a1c14', s * 0.034, 0.012, 0.094).scale.set(1, 1, 0.5);       // Iris
    const brow = mesh(head, bx(0.038, 0.009, 0.012), L.hairColor, s * 0.036, 0.04, 0.09);
    brow.rotation.z = s * -0.12;
  }
  const nose = mesh(head, new THREE.ConeGeometry(0.016, 0.045, 4), shade(SKIN, 0.93), 0, -0.012, 0.1);
  nose.rotation.x = 0.35;
  mesh(head, bx(0.036, 0.007, 0.01), shade(SKIN, 0.62), 0, -0.052, 0.092);    // Mund

  // Haare. Mütze + Cap liegen eng am Kopf → oben keine Haare, nur hinten + Koteletten.
  // Zylinder, Krone, Kochmütze, Kopfhörer sitzen AUF den Haaren → Frisur bleibt ganz.
  if (L.hair !== 'bald') {
    const HC = L.hairColor;
    const tight = hat?.look === 'cap' || hat?.look === 'beanie';
    if (!tight) {
      const top = mesh(head, new THREE.SphereGeometry(0.113, 14, 7, 0, Math.PI * 2, 0, Math.PI * 0.52), HC, 0, 0.014, -0.008);
      top.scale.set(0.94, 1.12, 1.03);
      top.rotation.x = -0.24;
      // Pony: weiche, zur Seite gekämmte Strähne (unter Zylinder/Krone sieht man sie vorne noch)
      const fringe = mesh(head, sph(0.06, 12, 8), HC, 0.018, 0.074, 0.062);
      fringe.scale.set(1.45, 0.42, 0.75);
      fringe.rotation.set(0.35, 0, -0.22);
    }
    mesh(head, sph(0.1, 12, 8), HC, 0, -0.012, -0.035).scale.set(0.92, tight ? 0.8 : 0.9, 0.85);   // Hinterkopf
    for (const s of [-1, 1]) mesh(head, bx(0.016, 0.06, 0.05), HC, s * 0.091, 0.02, 0.0);           // Koteletten
    if (L.hair === 'long') mesh(head, cap(0.085, 0.16), HC, 0, -0.12, -0.055).scale.set(1.18, 1, 0.62);
    // Dutt: unter Cap/Mütze tiefer im Nacken, sonst oben am Hinterkopf
    if (L.hair === 'bun') mesh(head, sph(0.045), HC, 0, tight ? -0.02 : 0.1, tight ? -0.115 : -0.08);
  }

  // Brille
  if (gl?.look === 'monocle') {
    mesh(head, new THREE.TorusGeometry(0.026, 0.006, 6, 14), gl.color, 0.035, 0.013, 0.104);
    mesh(head, cyl(0.002, 0.002, 0.12, 4), gl.color, 0.06, -0.05, 0.095);
  } else if (gl) {
    const [l, r] = gl.look === '3d' ? ['#ff3b3b', '#00b8ff'] : [gl.color || '#111', gl.color || '#111'];
    mesh(head, bx(0.056, 0.034, 0.008), l, -0.036, 0.013, 0.108);
    mesh(head, bx(0.056, 0.034, 0.008), r, 0.036, 0.013, 0.108);
    mesh(head, bx(0.19, 0.008, 0.008), gl.look === '3d' ? '#ffffff' : '#222', 0, 0.03, 0.106);
    for (const s of [-1, 1]) mesh(head, bx(0.006, 0.008, 0.1), '#222', s * 0.092, 0.025, 0.06);   // Bügel
  }

  // Hut
  const hc = hat?.color;
  switch (hat?.look) {
    case 'cap':
      mesh(head, new THREE.SphereGeometry(0.115, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), hc, 0, 0.03, 0).scale.set(0.95, 1, 1);
      mesh(head, bx(0.16, 0.012, 0.11), hc, 0, 0.035, 0.12);
      break;
    case 'beanie':
      mesh(head, new THREE.SphereGeometry(0.115, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), hc, 0, 0.045, -0.004).scale.set(0.95, 1.15, 1);
      mesh(head, cyl(0.114, 0.114, 0.04, 20), '#ffffff', 0, 0.054, -0.004).scale.set(0.96, 1, 1.01);
      mesh(head, sph(0.032), '#ffffff', 0, 0.18, 0);
      break;
    case 'tophat':
      mesh(head, cyl(0.17, 0.17, 0.015, 18), hc, 0, 0.1, 0);
      mesh(head, cyl(0.1, 0.105, 0.2, 18), hc, 0, 0.205, 0);
      mesh(head, cyl(0.107, 0.107, 0.035, 18), '#d8282a', 0, 0.125, 0);
      break;
    case 'crown':
      mesh(head, cyl(0.088, 0.088, 0.05, 14, 1, true), hc, 0, 0.112, 0);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        mesh(head, new THREE.ConeGeometry(0.02, 0.06, 4), hc, Math.sin(a) * 0.083, 0.162, Math.cos(a) * 0.083);
      }
      mesh(head, sph(0.014, 6, 4), '#ff3b3b', 0, 0.112, 0.088);
      break;
    case 'chef':
      mesh(head, cyl(0.1, 0.105, 0.14, 14), '#ffffff', 0, 0.16, 0);
      mesh(head, sph(0.12), '#ffffff', 0, 0.26, 0).scale.y = 0.7;
      break;
    case 'paper':
      mesh(head, bx(0.2, 0.06, 0.12), '#ffffff', 0, 0.1, 0);
      break;
    case 'headphones': {
      const band = mesh(head, new THREE.TorusGeometry(0.115, 0.012, 6, 16, Math.PI), hc);
      band.position.y = 0.01;
      for (const s of [-1, 1]) mesh(head, bx(0.03, 0.06, 0.06), hc, s * 0.11, 0, 0);
      break;
    }
  }

  root.userData.rig = { legs, arms, head, body };
  root.userData.pose = L.pose;
  animateAvatar(root, 0, 0);
}

// Laufbewegung: Beine und Arme schwingen gegengleich, Knie und Ellbogen beugen sich
export function animateAvatar(root, phase, k) {
  const rig = root.userData.rig;
  if (!rig) return;
  const s = Math.sin(phase);
  rig.legs.forEach(({ hip, knee }, i) => {
    const d = i ? -s : s;
    hip.rotation.x = d * 0.55 * k;
    knee.rotation.x = Math.max(0, -d) * 0.9 * k + 0.02;
  });
  if (root.userData.pose === 'counter') {
    // Verkäufer: Unterarme liegen auf der Theke
    rig.arms.forEach(({ sh, el }) => { sh.rotation.x = -0.35; el.rotation.x = -1.2; });
  } else {
    rig.arms.forEach(({ sh, el }, i) => {
      const d = i ? s : -s;
      sh.rotation.x = d * 0.45 * k;
      el.rotation.x = -0.15 - 0.35 * k;
    });
  }
  rig.body.position.y = Math.abs(Math.cos(phase)) * 0.035 * k;
}

// ----------------------------------------------------------------------
//  2D (Canvas). x/y = Mitte der Füße, s = Größe (1 = ca. 210 Pixel hoch)
// ----------------------------------------------------------------------
export function drawAvatar(g, x, y, s, outfit, look = PLAYER_LOOK) {
  const top = piece(outfit, 'top');
  const hat = piece(outfit, 'hat');
  const gl = piece(outfit, 'glasses');
  const shoes = piece(outfit, 'shoes');
  const SKIN = look.skin;
  const shirt = top ? top.color : look.shirt;
  const pants = top?.pants || look.pants;
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  const rect = (c, rx, ry, w, h) => { g.fillStyle = c; g.fillRect(rx, ry, w, h); };
  const circle = (c, cx, cy, r) => { g.fillStyle = c; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill(); };
  const poly = (c, pts) => { g.fillStyle = c; g.beginPath(); pts.forEach(([px, py], i) => (i ? g.lineTo(px, py) : g.moveTo(px, py))); g.closePath(); g.fill(); };

  // Beine (leicht schmaler nach unten) + Schuhe
  for (const sx of [-1, 1]) {
    poly(pants, [[sx * 2, -108], [sx * 19, -108], [sx * 16, -10], [sx * 5, -10]]);
    const sc = shoes ? shoes.color : look.shoe;
    poly(sc, [[sx * 3, -11], [sx * 17, -11], [sx * 19 + (sx > 0 ? 6 : -6), -1], [sx * 3, -1]]);
    if (shoes?.look === 'sneakers') rect('#ff2d95', sx > 0 ? 3 : -25, -3, 22, 3);
    if (shoes?.look === 'loafers') rect('#ffd23f', sx > 0 ? 8 : -14, -10, 6, 3);
    if (shoes?.look === 'skates') for (const wx of [6, 20]) circle('#ffc23d', sx * wx, 2, 3.5);
  }
  // Becken
  rect(pants, -19, -118, 38, 14);

  // Arme (hinter dem Körper anfangen)
  const sleeve = top && top.look !== 'tee' ? shirt : SKIN;
  for (const sx of [-1, 1]) {
    poly(shirt, [[sx * 20, -172], [sx * 29, -168], [sx * 30, -138], [sx * 22, -138]]);
    poly(sleeve, [[sx * 22, -138], [sx * 30, -138], [sx * 29, -106], [sx * 23, -106]]);
    circle(SKIN, sx * 26, -101, 5.5);
  }
  // Oberkörper (Schultern breiter als Taille)
  poly(shirt, [[-23, -174], [23, -174], [18, -116], [-18, -116]]);
  if (top?.look === 'tee') { rect('#ffffff', -8, -160, 16, 16); rect(shirt, -5, -157, 10, 10); }
  if (top?.look === 'hoodie') {
    rect('rgba(0,0,0,0.25)', -14, -178, 28, 7);
    rect('#ffffff', -5, -170, 2, 16); rect('#ffffff', 3, -170, 2, 16);
    rect('rgba(0,0,0,0.2)', -12, -136, 24, 11);
  }
  if (top?.look === 'suit') {
    poly(top.shirt || '#ffffff', [[-8, -174], [8, -174], [0, -148]]);
    if (top.bow) poly(top.tie, [[-8, -176], [-8, -168], [0, -172], [8, -168], [8, -176], [0, -172]]);
    else rect(top.tie, -2, -172, 4, 22);
    rect('#222', 3, -138, 3, 3); rect('#222', 3, -129, 3, 3);
  }
  if (top?.look === 'jacket') { rect('#7a5a00', -1, -174, 2, 58); rect('#fff1a8', -18, -174, 8, 11); rect('#fff1a8', 10, -174, 8, 11); }

  // Hals + Kopf (oval, nicht riesig)
  rect(SKIN, -5, -184, 10, 12);
  circle(SKIN, -12, -195, 3.5);
  circle(SKIN, 12, -195, 3.5);
  g.fillStyle = SKIN;
  g.beginPath(); g.ellipse(0, -196, 11.5, 14, 0, 0, Math.PI * 2); g.fill();
  // Haare
  if (look.hair !== 'bald') {
    g.fillStyle = look.hairColor;
    g.beginPath(); g.ellipse(0, -202, 12.5, 10, 0, Math.PI, 0); g.fill();
    rect(look.hairColor, -12.5, -203, 3, 8);
    rect(look.hairColor, 9.5, -203, 3, 8);
    if (look.hair === 'long') { rect(look.hairColor, -13, -200, 4, 26); rect(look.hairColor, 9, -200, 4, 26); }
  }
  // Gesicht
  rect('#1c1410', -6, -197, 3, 3);
  rect('#1c1410', 3, -197, 3, 3);
  rect(look.hairColor, -7, -201, 5, 1.5);
  rect(look.hairColor, 2, -201, 5, 1.5);
  rect(shade(SKIN, 0.6), -3, -188, 6, 1.5);
  // Brille
  if (gl?.look === 'monocle') {
    g.strokeStyle = gl.color; g.lineWidth = 1.5;
    g.beginPath(); g.arc(4.5, -195.5, 4, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.moveTo(8, -193); g.lineTo(10, -178); g.stroke();
  } else if (gl) {
    const [l, r] = gl.look === '3d' ? ['#ff3b3b', '#00b8ff'] : [gl.color || '#111', gl.color || '#111'];
    rect(gl.look === '3d' ? '#ffffff' : '#222', -11, -199, 22, 1.5);
    rect(l, -10, -199, 8, 5);
    rect(r, 2, -199, 8, 5);
  }
  // Hut
  const hc = hat?.color;
  if (hat?.look === 'cap') {
    g.fillStyle = hc; g.beginPath(); g.ellipse(0, -204, 12.5, 9, 0, Math.PI, 0); g.fill();
    rect(hc, 0, -206, 20, 3.5);
  } else if (hat?.look === 'beanie') {
    g.fillStyle = hc; g.beginPath(); g.ellipse(0, -203, 13, 13, 0, Math.PI, 0); g.fill();
    rect('#ffffff', -13, -207, 26, 5);
    circle('#ffffff', 0, -218, 4);
  } else if (hat?.look === 'tophat') {
    rect(hc, -19, -212, 38, 3);
    rect(hc, -11, -236, 22, 25);
    rect('#d8282a', -11, -216, 22, 4);
  } else if (hat?.look === 'crown') {
    poly(hc, [[-11, -208], [-11, -222], [-5, -214], [0, -225], [5, -214], [11, -222], [11, -208]]);
    circle('#ff3b3b', 0, -213, 2);
  }
  g.restore();
}
