// Die Stadt draußen: Läden gegenüber der Straße, Bowling-Halle nebenan, Parkplatz,
// Laternen, Bäume, Bänke und ein Zebrastreifen.
// Alles nur Kulisse (noch keine begehbaren Läden) – aber man kann an den Türen klingeln.
//
// Draußen gibt es keine Lampen, die Licht werfen (wäre zu teuer fürs Handy).
// Darum nutzt die Stadt fast nur "basic"-Farben, die immer gleich hell aussehen.

import * as THREE from 'three';
import { NEON, basic, box, cyl, ball, group, canvasTex, neonText, neonSignTex, plane, buildCar } from './build.js';

// Läden gegenüber (von links nach rechts). w = Breite, h = Höhe in Metern.
const SHOPS = [
  { name: 'TOYS',      sign: '#ff2bd6', wall: '#f4c6d9', trim: '#c2577f', awning: ['#ff2bd6', '#ffffff'], w: 9,  h: 7,  goods: 'toys' },
  { name: 'COMICS',    sign: '#ffe600', wall: '#c9d6f2', trim: '#4a5c9a', awning: ['#2b3a78', '#ffe600'], w: 9,  h: 10, goods: 'books' },
  { name: 'PIZZA',     sign: '#ff3b3b', wall: '#f2dcc2', trim: '#9a4a2a', awning: ['#d8282a', '#ffffff'], w: 9,  h: 8,  goods: 'pizza' },
  { name: 'DINER',     sign: '#00e5ff', wall: '#e8eef2', trim: '#3a7f95', awning: ['#00b8d4', '#ffffff'], w: 11, h: 6,  goods: 'diner' },
  { name: 'VINYL',     sign: '#7c4dff', wall: '#d9cff2', trim: '#4b3592', awning: ['#3b2a72', '#b9a3ff'], w: 9,  h: 11, goods: 'records' },
  { name: 'ICE CREAM', sign: '#39ff14', wall: '#d6f2e0', trim: '#3f9a62', awning: ['#ff9ec7', '#ffffff'], w: 9,  h: 7,  goods: 'ice' },
  { name: 'DONUTS',    sign: '#ff8a00', wall: '#f2e6c4', trim: '#a37a2a', awning: ['#ff8a00', '#fff4d6'], w: 9,  h: 9,  goods: 'donuts' },
];

const shade = (hex, f) => new THREE.Color(hex).multiplyScalar(f);

// ----------------------------------------------------------------------
//  Vorderseite eines Ladens als Bild: Fenster oben, Schaufenster + Tür unten
// ----------------------------------------------------------------------
function shopFrontTex(shop) {
  const PX = 56;                                   // Pixel pro Meter
  const W = Math.round(shop.w * PX), H = Math.round(shop.h * PX);
  return canvasTex(W, H, (g) => {
    g.fillStyle = shop.wall;
    g.fillRect(0, 0, W, H);
    // feine Ziegel-/Putzlinien
    g.fillStyle = 'rgba(0,0,0,0.05)';
    for (let y = 0; y < H; y += 14) g.fillRect(0, y, W, 2);
    // Gesims oben
    g.fillStyle = shop.trim;
    g.fillRect(0, 0, W, 16);
    // Fenster in den oberen Stockwerken
    const groundH = 3.6 * PX;
    const floors = Math.floor((H - groundH - 20) / (2.6 * PX));
    const cols = Math.max(2, Math.floor(shop.w / 2.2));
    for (let f = 0; f < floors; f++) {
      for (let c = 0; c < cols; c++) {
        const ww = 0.95 * PX, wh = 1.35 * PX;
        const x = (c + 0.5) * (W / cols) - ww / 2;
        const y = H - groundH - (f + 1) * 2.6 * PX + 0.5 * PX;
        g.fillStyle = shop.trim;
        g.fillRect(x - 5, y - 5, ww + 10, wh + 14);
        const lit = Math.random() < 0.4;
        const grd = g.createLinearGradient(0, y, 0, y + wh);
        grd.addColorStop(0, lit ? '#ffe9a8' : '#8fb4d6');
        grd.addColorStop(1, lit ? '#ffc766' : '#3d5a80');
        g.fillStyle = grd;
        g.fillRect(x, y, ww, wh);
        g.fillStyle = 'rgba(255,255,255,0.35)';       // Spiegelung
        g.fillRect(x + 4, y + 4, ww * 0.25, wh - 8);
        g.fillStyle = shop.trim;
        g.fillRect(x, y + wh / 2 - 2, ww, 4);          // Fensterkreuz
        g.fillRect(x + ww / 2 - 2, y, 4, wh);
        if (Math.random() < 0.3) {                    // Blumenkasten
          g.fillStyle = '#7a4a2a'; g.fillRect(x - 4, y + wh + 4, ww + 8, 8);
          g.fillStyle = '#ff5fa2'; for (let i = 0; i < 5; i++) g.fillRect(x + 4 + i * ww / 5, y + wh - 2, 6, 6);
        }
      }
    }
    // Erdgeschoss: Schaufenster links + rechts, Tür in der Mitte
    const gy = H - groundH + 0.9 * PX;                // Oberkante Schaufenster (Platz für Markise/Schild)
    const doorW = 1.3 * PX;
    const sideW = (W - doorW) / 2 - 24;
    for (const x of [12, W / 2 + doorW / 2 + 12]) {
      g.fillStyle = shop.trim;
      g.fillRect(x - 6, gy - 6, sideW + 12, H - gy);
      const grd = g.createLinearGradient(0, gy, 0, H);
      grd.addColorStop(0, '#fff2cf');
      grd.addColorStop(1, '#ffd58a');
      g.fillStyle = grd;
      g.fillRect(x, gy, sideW, H - gy - 0.55 * PX);
      drawGoods(g, shop.goods, x, gy, sideW, H - gy - 0.55 * PX);
      g.fillStyle = 'rgba(255,255,255,0.25)';
      g.beginPath();
      g.moveTo(x + sideW * 0.15, gy); g.lineTo(x + sideW * 0.35, gy); g.lineTo(x + sideW * 0.1, H - 0.55 * PX); g.lineTo(x - 0, H - 0.55 * PX);
      g.fill();
    }
    // Tür
    const dx = W / 2 - doorW / 2;
    g.fillStyle = shop.trim;
    g.fillRect(dx - 6, gy - 6, doorW + 12, H - gy + 6);
    g.fillStyle = '#2a2238';
    g.fillRect(dx, gy, doorW, H - gy);
    g.fillStyle = '#ffd58a';
    g.fillRect(dx + 8, gy + 8, doorW - 16, (H - gy) * 0.55);
    g.fillStyle = '#ddd';
    g.fillRect(dx + doorW - 16, gy + (H - gy) * 0.62, 6, 18);
    // "Bald geöffnet"-Zettel an der Tür
    g.save();
    g.translate(W / 2, gy + (H - gy) * 0.3);
    g.rotate(-0.06);
    g.fillStyle = '#fff';
    g.fillRect(-26, -14, 52, 28);
    g.fillStyle = '#d8282a';
    g.font = 'bold 9px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('COMING', 0, -5);
    g.fillText('SOON', 0, 6);
    g.restore();
  });
}

// Waren im Schaufenster – ganz einfache Formen
function drawGoods(g, kind, x, y, w, h) {
  const n = Math.max(3, Math.floor(w / 46));
  const base = y + h;
  // Regalbrett
  g.fillStyle = 'rgba(90,50,20,0.55)';
  g.fillRect(x, base - h * 0.45, w, 5);
  g.fillRect(x, base - 6, w, 6);
  const cols = ['#ff2bd6', '#00e5ff', '#ffe600', '#39ff14', '#7c4dff', '#ff8a00', '#ff3b3b'];
  for (let i = 0; i < n; i++) {
    const cx = x + (i + 0.5) * (w / n);
    const c = cols[(i * 3 + kind.length) % cols.length];
    for (const by of [base - h * 0.45, base - 6]) {
      g.fillStyle = c;
      switch (kind) {
        case 'toys':   g.beginPath(); g.arc(cx, by - 14, 12, 0, Math.PI * 2); g.fill(); g.fillRect(cx - 4, by - 30, 8, 8); break;
        case 'books':  g.fillRect(cx - 14, by - 34, 9, 34); g.fillStyle = cols[(i + 2) % 7]; g.fillRect(cx - 3, by - 28, 9, 28); g.fillRect(cx + 8, by - 31, 7, 31); break;
        case 'pizza':  g.fillStyle = '#f2b24a'; g.beginPath(); g.arc(cx, by - 16, 15, 0, Math.PI * 2); g.fill(); g.fillStyle = '#d8282a'; for (const [a, b] of [[-5, -20], [6, -14], [-3, -10]]) { g.beginPath(); g.arc(cx + a, by + b, 3, 0, Math.PI * 2); g.fill(); } break;
        case 'diner':  g.fillStyle = '#d8282a'; g.fillRect(cx - 12, by - 8, 24, 8); g.fillStyle = '#c47a2c'; g.beginPath(); g.arc(cx, by - 10, 12, Math.PI, 0); g.fill(); break;
        case 'records':g.fillStyle = '#111'; g.beginPath(); g.arc(cx, by - 18, 17, 0, Math.PI * 2); g.fill(); g.fillStyle = c; g.beginPath(); g.arc(cx, by - 18, 6, 0, Math.PI * 2); g.fill(); break;
        case 'ice':    g.fillStyle = '#e2b071'; g.beginPath(); g.moveTo(cx - 9, by - 20); g.lineTo(cx + 9, by - 20); g.lineTo(cx, by); g.fill(); g.fillStyle = ['#ff9ec7', '#fff4d6', '#9be3ff'][i % 3]; g.beginPath(); g.arc(cx, by - 24, 10, 0, Math.PI * 2); g.fill(); break;
        case 'donuts': g.fillStyle = '#e2a05a'; g.beginPath(); g.arc(cx, by - 14, 13, 0, Math.PI * 2); g.fill(); g.fillStyle = ['#ff9ec7', '#7a4a2a', '#fff'][i % 3]; g.beginPath(); g.arc(cx, by - 15, 11, 0, Math.PI * 2); g.fill(); g.fillStyle = '#fff2cf'; g.beginPath(); g.arc(cx, by - 14, 4, 0, Math.PI * 2); g.fill(); break;
      }
    }
  }
}

// gestreifte Markise
function awningTex(a, b) {
  return canvasTex(256, 64, (g, w, h) => {
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 ? b : a;
      g.fillRect(i * 32, 0, 32, h);
    }
    // gezackter Rand unten
    g.fillStyle = 'rgba(0,0,0,0.15)';
    g.fillRect(0, h - 10, w, 10);
  });
}

// ----------------------------------------------------------------------
//  Ein Laden. Steht mit der Vorderseite bei z = front und schaut nach -z (zur Arcade).
// ----------------------------------------------------------------------
function buildShop(scene, solid, shop, x, front) {
  const depth = 9;
  const g = group(scene, x, front + depth / 2, Math.PI);     // gedreht: Vorderseite zeigt nach -z
  // Körper (Seiten etwas dunkler, damit es plastisch wirkt)
  const sideMat = basic(shade(shop.wall, 0.78));
  const mats = [sideMat, sideMat, basic(shade(shop.wall, 0.6)), sideMat, basic(shop.wall), sideMat];
  const body = new THREE.Mesh(new THREE.BoxGeometry(shop.w, shop.h, depth), mats);
  body.position.set(0, shop.h / 2, 0);
  g.add(body);
  solid(body);
  // Fassade (Bild)
  plane(g, shopFrontTex(shop), shop.w, shop.h, [0, shop.h / 2, depth / 2 + 0.02]);
  // Dachkante
  box(g, [shop.w + 0.3, 0.35, depth + 0.3], basic(shop.trim), [0, shop.h + 0.17, 0]);
  // Markise über dem Schaufenster
  const aw = box(g, [shop.w - 0.6, 0.06, 1.4], new THREE.MeshBasicMaterial({ map: awningTex(...shop.awning) }), [0, 2.75, depth / 2 + 0.68]);
  aw.rotation.x = 0.32;
  box(g, [shop.w - 0.6, 0.3, 0.04], basic(shop.awning[0]), [0, 2.43, depth / 2 + 1.33]);
  // Leuchtschild über der Markise (auf dunklem Brett)
  box(g, [Math.min(shop.w - 1, shop.name.length * 0.75 + 1.2), 1.05, 0.12], basic(0x1a1030), [0, 3.75, depth / 2 + 0.08]);
  const signW = Math.min(shop.w - 1.4, shop.name.length * 0.75 + 0.6);
  plane(g, neonSignTex(shop.name, shop.sign, 1024, 256, shop.name.length > 6 ? 90 : 120), signW + 0.6, 1.1, [0, 3.75, depth / 2 + 0.15]);
  // Dach-Krimskrams
  if (shop.h >= 9) {          // Wassertank
    cyl(g, 0.9, 0.9, 1.6, basic(0x8a6a4a), [shop.w / 4, shop.h + 1.3, 0], 12);
    cyl(g, 1.0, 0.05, 0.6, basic(0x6a4a3a), [shop.w / 4, shop.h + 2.4, 0], 12);
    for (const dx of [-0.6, 0.6]) box(g, [0.1, 0.6, 0.1], basic(0x444444), [shop.w / 4 + dx, shop.h + 0.4, 0]);
  } else {                    // Klimakasten
    box(g, [1.4, 0.8, 1.0], basic(0xb8bcc8), [-shop.w / 4, shop.h + 0.75, -1]);
    cyl(g, 0.35, 0.35, 0.05, basic(0x555a66), [-shop.w / 4, shop.h + 1.18, -1], 16);
  }
  return g;
}

// Bowling-Halle links neben der Arcade (Vorderseite zeigt nach +z)
function buildBowling(scene, solid, x, front) {
  const w = 13, h = 7.5, depth = 16;
  const g = group(scene, x, front - depth / 2);
  const wall = '#3a6fb0';
  const mats = [basic(shade(wall, 0.75)), basic(shade(wall, 0.75)), basic(shade(wall, 0.5)), basic(0x22385a), basic(wall), basic(shade(wall, 0.75))];
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, depth), mats);
  body.position.y = h / 2;
  g.add(body);
  solid(body);
  const front_ = canvasTex(13 * 48, 7.5 * 48, (c, W, H) => {
    c.fillStyle = wall; c.fillRect(0, 0, W, H);
    // Zickzack-Muster wie in den 50ern
    c.fillStyle = '#ffe600';
    c.beginPath();
    for (let i = 0; i <= 26; i++) c.lineTo(i * W / 26, (i % 2 ? 30 : 50));
    c.lineTo(W, 0); c.lineTo(0, 0); c.fill();
    // Glasfront unten
    c.fillStyle = '#1b2a44'; c.fillRect(30, H - 160, W - 60, 160);
    for (let i = 0; i < 8; i++) {
      c.fillStyle = i % 2 ? '#2e4a78' : '#263e66';
      c.fillRect(36 + i * (W - 72) / 8, H - 154, (W - 72) / 8 - 6, 150);
    }
    // Bahnen drinnen (Pins)
    c.fillStyle = '#fff';
    for (let i = 0; i < 16; i++) { c.beginPath(); c.arc(60 + i * 34, H - 40, 6, 0, Math.PI * 2); c.fill(); }
    // Tür
    c.fillStyle = '#ffd58a'; c.fillRect(W / 2 - 40, H - 140, 80, 140);
  });
  plane(g, front_, w, h, [0, h / 2, depth / 2 + 0.02]);
  box(g, [w + 0.3, 0.35, depth + 0.3], basic(0xffe600), [0, h + 0.17, 0]);
  // Schild
  plane(g, neonSignTex('BOWLING', '#ff3b3b'), 8, 2, [0, h - 2.2, depth / 2 + 0.06]);
  // Riesiger Kegel auf dem Dach
  const pin = group(g, w / 2 - 2.2, 0);
  pin.position.y = h;
  const white = basic(0xffffff);
  cyl(pin, 0.55, 0.45, 1.6, white, [0, 0.8, 0], 16);
  ball(pin, 0.75, white, [0, 2.0, 0]);
  cyl(pin, 0.38, 0.6, 0.9, white, [0, 3.0, 0], 16);
  ball(pin, 0.5, white, [0, 3.8, 0]);
  for (const y of [3.05, 3.3]) cyl(pin, 0.45, 0.45, 0.12, basic(0xd8282a), [0, y, 0], 16);
  // Bowlingkugel daneben
  ball(g, 1.0, basic(0x111a33), [w / 2 - 4.2, h + 1.0, 0]);
  return g;
}

function lamp(scene, solid, x, z, armDir) {
  const g = group(scene, x, z);
  const metal = basic(0x3a3a48);
  const pole = cyl(g, 0.07, 0.1, 5, metal, [0, 2.5, 0], 8);
  box(g, [0.08, 0.08, 1.2], metal, [0, 4.95, armDir * 0.55]);
  box(g, [0.35, 0.14, 0.5], metal, [0, 4.92, armDir * 1.1]);
  box(g, [0.3, 0.04, 0.44], basic(0xfff3c4), [0, 4.84, armDir * 1.1]);
  // leuchtender Fleck auf dem Boden
  const spot = new THREE.Mesh(new THREE.CircleGeometry(1.6, 24), new THREE.MeshBasicMaterial({ color: 0x4a3f1c, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
  spot.rotation.x = -Math.PI / 2;
  spot.position.set(0, 0.012, armDir * 1.1);
  g.add(spot);
  solid(pole);
}

function tree(scene, solid, x, z, s = 1) {
  const g = group(scene, x, z);
  const trunk = cyl(g, 0.12 * s, 0.18 * s, 2.2 * s, basic(0x7a5233), [0, 1.1 * s, 0], 8);
  const greens = [0x6cc070, 0x57a85e, 0x82d07f];
  for (const [dx, dy, dz, r, i] of [[0, 2.9, 0, 1.15, 0], [0.55, 2.5, 0.3, 0.8, 1], [-0.5, 2.6, -0.3, 0.85, 2], [0.1, 3.5, -0.1, 0.75, 2]]) {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r * s, 1), basic(greens[i]));
    m.position.set(dx * s, dy * s, dz * s);
    g.add(m);
  }
  // Baumscheibe
  const disc = new THREE.Mesh(new THREE.CircleGeometry(0.7 * s, 16), basic(0xcfc6b8));
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = 0.008;
  g.add(disc);
  solid(trunk);
}

function bench(scene, solid, x, z, rot) {
  const g = group(scene, x, z, rot);
  const wood = basic(0xc47a3c), dark = basic(0x8a5226), metal = basic(0x333340);
  box(g, [2.0, 0.08, 0.5], wood, [0, 0.48, 0]);
  box(g, [2.0, 0.4, 0.07], dark, [0, 0.82, -0.24]);
  for (const dx of [-0.85, 0.85]) {
    box(g, [0.08, 0.48, 0.45], metal, [dx, 0.24, 0]);
    box(g, [0.08, 0.5, 0.08], metal, [dx, 0.75, -0.24]);
  }
  solid(g);
}

function planter(scene, solid, x, z) {
  const g = group(scene, x, z);
  cyl(g, 0.45, 0.35, 0.7, basic(0x2b1f4a), [0, 0.35, 0], 12);
  cyl(g, 0.46, 0.46, 0.05, basic(NEON.pink), [0, 0.7, 0], 12);
  const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55, 1), basic(0x4caf62));
  bush.position.y = 1.15;
  g.add(bush);
  solid(g);
}

// ======================================================================
//  Alles draußen bauen
// ======================================================================
export function buildTown(scene, solid, { FACADE, STREET_Z, HALL_HALF }) {
  const spots = [];
  const farWalk = STREET_Z + 4.5;          // Gehweg gegenüber
  const shopFront = STREET_Z + 5.6;

  // --- Ladenzeile gegenüber (DINER genau gegenüber der Arcade-Tür) ---
  const gap = 1.2;
  const totalW = SHOPS.reduce((s, sh) => s + sh.w, 0) + gap * (SHOPS.length - 1);
  let x = -totalW / 2;
  for (const shop of SHOPS) {
    const cx = x + shop.w / 2;
    buildShop(scene, solid, shop, cx, shopFront);
    spots.push({ id: 'shop', shop: shop.name, x: cx, z: shopFront - 0.4, nx: 0, nz: -1, label: `${shop.name} – Tür`, color: shop.sign, reach: 3.2 });
    x += shop.w + gap;
  }

  // --- Nachbarn: Bowling links, Parkplatz rechts ---
  buildBowling(scene, solid, -(HALL_HALF + 9.5), FACADE - 1);
  buildParking(scene, solid, HALL_HALF + 2.5, FACADE);

  // --- Zebrastreifen von der Arcade-Tür zum Diner ---
  for (let i = 0; i < 6; i++) {
    const s = new THREE.Mesh(new THREE.PlaneGeometry(3, 0.55), basic(0xf4f4f4));
    s.rotation.x = -Math.PI / 2;
    s.position.set(0, 0.006, STREET_Z - 2.9 + i * 1.15);
    scene.add(s);
  }

  // --- Laternen auf beiden Gehwegen ---
  for (const lx of [-38, -24, -10, 10, 24, 38]) {
    lamp(scene, solid, lx, STREET_Z - 4.2, 1);
    lamp(scene, solid, lx + 7, STREET_Z + 4.2, -1);
  }

  // --- Bäume und Bänke vor der Arcade ---
  for (const tx of [-6.5, 6.5, -16, 16, -26, 30]) tree(scene, solid, tx, STREET_Z - 6.2, tx % 2 ? 1.1 : 1);
  for (const tx of [-44, -31, 44]) tree(scene, solid, tx, STREET_Z - 6.2, 1.2);
  bench(scene, solid, -4.2, FACADE + 4.5, Math.PI / 2);
  bench(scene, solid, 4.2, FACADE + 4.5, -Math.PI / 2);
  planter(scene, solid, -2.4, FACADE + 0.7);
  planter(scene, solid, 2.4, FACADE + 0.7);

  // Hydrant + Briefkasten (Kleinkram)
  const hyd = group(scene, -3.2, STREET_Z - 3.8);
  cyl(hyd, 0.16, 0.2, 0.7, basic(0xd8282a), [0, 0.35, 0], 10);
  ball(hyd, 0.17, basic(0xd8282a), [0, 0.72, 0]);
  box(hyd, [0.5, 0.1, 0.1], basic(0xb01e20), [0, 0.5, 0]);
  solid(hyd);
  const mail = group(scene, 12.5, farWalk);
  box(mail, [0.6, 0.9, 0.5], basic(0x2a5fc4), [0, 0.85, 0]);
  box(mail, [0.1, 0.4, 0.1], basic(0x333340), [0, 0.2, 0]);
  box(mail, [0.4, 0.05, 0.02], basic(0x111111), [0, 1.05, -0.26]);
  solid(mail);

  return { spots };
}

// Parkplatz rechts neben der Arcade mit ein paar Autos
function buildParking(scene, solid, x0, front) {
  const W = 19, D = 20;
  const lot = new THREE.Mesh(new THREE.PlaneGeometry(W, D), basic(0x4a4a56));
  lot.rotation.x = -Math.PI / 2;
  lot.position.set(x0 + W / 2, 0.003, front - D / 2 + 5);
  scene.add(lot);
  const lineMat = basic(0xf2f2f2);
  const slots = 6;
  const zBack = front - D + 5 + 0.5;
  for (let i = 0; i <= slots; i++) {
    const l = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 5), lineMat);
    l.rotation.x = -Math.PI / 2;
    l.position.set(x0 + 1.5 + i * 2.8, 0.006, zBack + 2.5);
    scene.add(l);
  }
  // Autos (vorwärts eingeparkt)
  const colors = [NEON.yellow, null, NEON.purple, NEON.green, null, 0xffffff];
  colors.forEach((c, i) => {
    if (c === null) return;
    const car = buildCar(scene, c);
    car.position.set(x0 + 2.9 + i * 2.8, 0, zBack + 2.4);
    car.rotation.y = Math.PI / 2;           // Nase zur Wand
    car.updateMatrixWorld(true);
    solid(car);
  });
  // "P"-Schild
  const sign = group(scene, x0 + W - 1, front + 3.5);
  cyl(sign, 0.06, 0.06, 2.6, basic(0x3a3a48), [0, 1.3, 0], 8);
  box(sign, [0.9, 0.9, 0.06], basic(0x2a5fc4), [0, 2.7, 0]);
  plane(sign, neonSignTex('P', '#ffffff', 256, 256, 160), 0.8, 0.8, [0, 2.7, 0.04]);
  solid(sign);
}
