// Deine Spielfigur mit den Klamotten aus dem THREADS-Laden.
//   buildAvatar()                 – 3D-Figur (steht als "YOUR LOOK"-Puppe im Laden)
//   dressAvatar(figur, outfit)    – zieht der 3D-Figur die Sachen an
//   drawAvatar(g, x, y, s, outfit) – malt die Figur flach (ARCADE PASS, Laden-Menü)
// outfit = { hat, glasses, top, shoes } – jeweils die id eines Artikels aus shops.js oder null.

import * as THREE from 'three';
import { ITEMS } from './shops.js';

const SKIN = '#f1c27d';
const BASE_TOP = '#5a5a6e';    // ohne Oberteil: graues Shirt
const JEANS = '#2c4a7a';

const mat = (c) => new THREE.MeshBasicMaterial({ color: c });
const piece = (outfit, slot) => (outfit?.[slot] ? ITEMS[outfit[slot]] : null);

// ----------------------------------------------------------------------
//  3D
// ----------------------------------------------------------------------
export function buildAvatar() {
  const g = new THREE.Group();
  const add = (geo, color, x, y, z) => {
    const m = new THREE.Mesh(geo, mat(color));
    m.position.set(x, y, z);
    g.add(m);
    return m;
  };
  // fester Körper (Beine kommen mit der Hose in dressAvatar)
  add(new THREE.SphereGeometry(0.2, 16, 12), SKIN, 0, 1.62, 0);
  for (const x of [-0.07, 0.07]) add(new THREE.BoxGeometry(0.04, 0.05, 0.02), '#111', x, 1.66, 0.19);
  add(new THREE.BoxGeometry(0.1, 0.025, 0.02), '#b04040', 0, 1.55, 0.19);
  // wechselnde Teile
  g.userData.dress = new THREE.Group();
  g.add(g.userData.dress);
  dressAvatar(g, {});
  return g;
}

export function dressAvatar(avatar, outfit) {
  const d = avatar.userData.dress;
  while (d.children.length) {
    const c = d.children.pop();
    c.geometry?.dispose();
  }
  const add = (geo, color, x, y, z) => {
    const m = new THREE.Mesh(geo, mat(color));
    m.position.set(x, y, z);
    d.add(m);
    return m;
  };
  const top = piece(outfit, 'top');
  const hat = piece(outfit, 'hat');
  const gl = piece(outfit, 'glasses');
  const shoes = piece(outfit, 'shoes');

  // Hose (Anzug = passende Anzughose)
  for (const x of [-0.11, 0.11]) add(new THREE.CylinderGeometry(0.09, 0.09, 0.8, 10), top?.pants || JEANS, x, 0.5, 0);

  // Oberteil + Arme
  const tc = top ? top.color : BASE_TOP;
  add(new THREE.CylinderGeometry(0.24, 0.27, 0.62, 14), tc, 0, 1.18, 0);
  for (const x of [-0.31, 0.31]) {
    const a = add(new THREE.CylinderGeometry(0.07, 0.07, 0.55, 8), top?.look === 'tee' ? SKIN : tc, x, 1.15, 0);
    a.rotation.z = x > 0 ? 0.15 : -0.15;
    if (top?.look === 'tee') add(new THREE.CylinderGeometry(0.08, 0.08, 0.18, 8), tc, x * 0.95, 1.36, 0);
  }
  if (top?.look === 'tee') add(new THREE.BoxGeometry(0.2, 0.2, 0.02), '#ffffff', 0, 1.22, 0.26);       // Aufdruck
  if (top?.look === 'hoodie') {
    const hood = add(new THREE.TorusGeometry(0.2, 0.07, 6, 14), tc, 0, 1.5, -0.04);
    hood.rotation.x = Math.PI / 2;
    for (const x of [-0.05, 0.05]) add(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 4), '#ffffff', x, 1.32, 0.25);
  }
  if (top?.look === 'suit') {
    // Hemd-Dreieck + Krawatte oder Fliege
    add(new THREE.BoxGeometry(0.12, 0.3, 0.02), top.shirt || '#ffffff', 0, 1.33, 0.255);
    if (top.bow) {
      for (const x of [-0.045, 0.045]) add(new THREE.BoxGeometry(0.07, 0.06, 0.03), top.tie, x, 1.45, 0.27);
    } else add(new THREE.BoxGeometry(0.05, 0.28, 0.03), top.tie, 0, 1.33, 0.27);
    for (const y of [1.08, 0.98]) add(new THREE.SphereGeometry(0.018, 6, 4), '#222', 0.06, y, 0.27);
  }
  if (top?.look === 'jacket') {
    add(new THREE.BoxGeometry(0.03, 0.58, 0.02), '#7a5a00', 0, 1.18, 0.27);
    for (const x of [-0.14, 0.14]) add(new THREE.BoxGeometry(0.1, 0.16, 0.02), '#fff1a8', x, 1.42, 0.24);
  }

  // Hut
  if (hat?.look === 'cap') {
    add(new THREE.SphereGeometry(0.21, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), hat.color, 0, 1.68, 0);
    add(new THREE.BoxGeometry(0.28, 0.025, 0.2), hat.color, 0, 1.69, 0.24);
  } else if (hat?.look === 'beanie') {
    add(new THREE.SphereGeometry(0.215, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), hat.color, 0, 1.66, 0);
    add(new THREE.CylinderGeometry(0.22, 0.22, 0.07, 14), '#ffffff', 0, 1.69, 0);
    add(new THREE.SphereGeometry(0.06, 8, 6), '#ffffff', 0, 1.9, 0);
  } else if (hat?.look === 'tophat') {
    add(new THREE.CylinderGeometry(0.3, 0.3, 0.03, 16), hat.color, 0, 1.78, 0);
    add(new THREE.CylinderGeometry(0.17, 0.18, 0.34, 16), hat.color, 0, 1.96, 0);
    add(new THREE.CylinderGeometry(0.182, 0.182, 0.06, 16), '#d8282a', 0, 1.83, 0);
  } else if (hat?.look === 'crown') {
    add(new THREE.CylinderGeometry(0.17, 0.17, 0.1, 14, 1, true), hat.color, 0, 1.84, 0);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      add(new THREE.ConeGeometry(0.04, 0.1, 4), hat.color, Math.sin(a) * 0.16, 1.93, Math.cos(a) * 0.16);
    }
    add(new THREE.SphereGeometry(0.03, 6, 4), '#ff3b3b', 0, 1.84, 0.17);
  }

  // Brille
  if (gl?.look === 'monocle') {
    add(new THREE.TorusGeometry(0.05, 0.012, 6, 14), gl.color, 0.075, 1.66, 0.2);
    add(new THREE.CylinderGeometry(0.004, 0.004, 0.2, 4), gl.color, 0.12, 1.55, 0.19);
  } else if (gl) {
    const [l, r] = gl.look === '3d' ? ['#ff3b3b', '#00b8ff'] : ['#111111', '#111111'];
    add(new THREE.BoxGeometry(0.11, 0.07, 0.02), l, -0.075, 1.66, 0.2);
    add(new THREE.BoxGeometry(0.11, 0.07, 0.02), r, 0.075, 1.66, 0.2);
    add(new THREE.BoxGeometry(0.34, 0.02, 0.02), gl.look === '3d' ? '#ffffff' : '#222222', 0, 1.68, 0.2);
  }

  // Schuhe
  for (const x of [-0.11, 0.11]) {
    const c = shoes ? shoes.color : '#3a2a20';
    add(new THREE.BoxGeometry(0.15, 0.09, 0.26), c, x, 0.1, 0.04);
    if (shoes?.look === 'loafers') add(new THREE.BoxGeometry(0.1, 0.02, 0.05), '#ffd23f', x, 0.15, 0.13);
    if (shoes?.look === 'sneakers') add(new THREE.BoxGeometry(0.155, 0.025, 0.265), '#ff2bd6', x, 0.065, 0.04);
    if (shoes?.look === 'skates') {
      for (const z of [-0.06, 0.13]) {
        const w = add(new THREE.CylinderGeometry(0.035, 0.035, 0.05, 8), '#ffe600', x, 0.03, z);
        w.rotation.z = Math.PI / 2;
      }
    }
  }
}

// ----------------------------------------------------------------------
//  2D (Canvas). x/y = Mitte der Füße, s = Größe (1 = ca. 180 Pixel hoch)
// ----------------------------------------------------------------------
export function drawAvatar(g, x, y, s, outfit) {
  const top = piece(outfit, 'top');
  const hat = piece(outfit, 'hat');
  const gl = piece(outfit, 'glasses');
  const shoes = piece(outfit, 'shoes');
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  const rect = (c, rx, ry, w, h) => { g.fillStyle = c; g.fillRect(rx, ry, w, h); };
  const circle = (c, cx, cy, r) => { g.fillStyle = c; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill(); };

  // Beine + Schuhe
  const legs = piece(outfit, 'top')?.pants || JEANS;
  rect(legs, -22, -80, 18, 66);
  rect(legs, 4, -80, 18, 66);
  const sc = shoes ? shoes.color : '#3a2a20';
  rect(sc, -26, -16, 24, 12);
  rect(sc, 2, -16, 24, 12);
  if (shoes?.look === 'sneakers') { rect('#ff2bd6', -26, -8, 24, 3); rect('#ff2bd6', 2, -8, 24, 3); }
  if (shoes?.look === 'loafers') { rect('#ffd23f', -16, -14, 6, 3); rect('#ffd23f', 12, -14, 6, 3); }
  if (shoes?.look === 'skates') for (const wx of [-22, -8, 6, 20]) circle('#ffe600', wx, -1, 4);

  // Oberkörper + Arme
  const tc = top ? top.color : BASE_TOP;
  const arm = top?.look === 'tee' ? SKIN : tc;
  rect(arm, -40, -138, 12, 54);
  rect(arm, 28, -138, 12, 54);
  if (top?.look === 'tee') { rect(tc, -40, -140, 12, 16); rect(tc, 28, -140, 12, 16); }
  circle(SKIN, -34, -82, 7);
  circle(SKIN, 34, -82, 7);
  g.fillStyle = tc;
  g.beginPath(); g.moveTo(-28, -142); g.lineTo(28, -142); g.lineTo(30, -78); g.lineTo(-30, -78); g.fill();
  if (top?.look === 'tee') { rect('#ffffff', -10, -128, 20, 20); rect(tc, -6, -124, 12, 12); }
  if (top?.look === 'hoodie') { rect('rgba(0,0,0,0.25)', -18, -146, 36, 10); rect('#ffffff', -6, -136, 2, 20); rect('#ffffff', 4, -136, 2, 20); rect('rgba(0,0,0,0.2)', -16, -104, 32, 14); }
  if (top?.look === 'suit') {
    g.fillStyle = top.shirt || '#ffffff';
    g.beginPath(); g.moveTo(-10, -142); g.lineTo(10, -142); g.lineTo(0, -112); g.fill();
    if (top.bow) { g.fillStyle = top.tie; g.beginPath(); g.moveTo(-10, -144); g.lineTo(-10, -134); g.lineTo(0, -139); g.lineTo(10, -134); g.lineTo(10, -144); g.lineTo(0, -139); g.fill(); }
    else rect(top.tie, -3, -140, 6, 30);
    rect('#222', 4, -100, 4, 4); rect('#222', 4, -90, 4, 4);
  }
  if (top?.look === 'jacket') { rect('#7a5a00', -2, -142, 4, 64); rect('#fff1a8', -24, -140, 10, 14); rect('#fff1a8', 14, -140, 10, 14); }

  // Kopf
  circle(SKIN, 0, -164, 22);
  rect('#111', -10, -168, 5, 6);
  rect('#111', 5, -168, 5, 6);
  rect('#b04040', -6, -153, 12, 3);
  if (gl?.look === 'monocle') {
    g.strokeStyle = gl.color; g.lineWidth = 2.5;
    g.beginPath(); g.arc(9, -166, 7, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.moveTo(15, -162); g.lineTo(18, -140); g.stroke();
  } else if (gl) {
    const [l, r] = gl.look === '3d' ? ['#ff3b3b', '#00b8ff'] : ['#111111', '#111111'];
    rect(gl.look === '3d' ? '#ffffff' : '#222', -18, -171, 36, 3);
    rect(l, -16, -171, 13, 9);
    rect(r, 3, -171, 13, 9);
  }
  if (hat?.look === 'cap') {
    g.fillStyle = hat.color; g.beginPath(); g.arc(0, -172, 23, Math.PI, 0); g.fill();
    rect(hat.color, 0, -175, 34, 5);
  } else if (hat?.look === 'beanie') {
    g.fillStyle = hat.color; g.beginPath(); g.arc(0, -170, 24, Math.PI, 0); g.fill();
    rect('#ffffff', -24, -176, 48, 8);
    circle('#ffffff', 0, -197, 6);
  } else if (hat?.look === 'tophat') {
    rect(hat.color, -30, -184, 60, 6);
    rect(hat.color, -18, -226, 36, 44);
    rect('#d8282a', -18, -192, 36, 7);
  } else if (hat?.look === 'crown') {
    g.fillStyle = hat.color;
    g.beginPath();
    g.moveTo(-20, -182); g.lineTo(-20, -204); g.lineTo(-10, -192); g.lineTo(0, -208); g.lineTo(10, -192); g.lineTo(20, -204); g.lineTo(20, -182);
    g.fill();
    circle('#ff3b3b', 0, -190, 3);
  }
  g.restore();
}
