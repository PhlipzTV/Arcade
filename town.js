// Die Stadt draußen bei Nacht: begehbare Läden gegenüber der Straße, Bowling-Halle nebenan,
// Parkplatz, zwei Wohnhäuser, Laternen, Bäume, Bänke und ein Zebrastreifen.
// Welche Läden es gibt und was man dort kaufen kann, steht in shops.js.
//
// Draußen gibt es keine Lampen, die echtes Licht werfen (wäre zu teuer fürs Handy).
// Darum nutzt die Stadt fast nur "basic"-Farben, die immer gleich hell aussehen –
// für die Nacht sind sie einfach dunkler gemischt, nur Fenster und Neon leuchten.

import * as THREE from 'three';
import { NEON, basic, box, cyl, ball, group, canvasTex, neonText, neonSignTex, plane, buildCar } from './build.js';
import { SHOPS } from './shops.js';
import { glowSprite } from './money.js';
import { buildAvatar, dressAvatar } from './avatar.js';

const shade = (hex, f) => new THREE.Color(hex).multiplyScalar(f);
const NIGHT = 'rgba(6,6,28,0.74)';     // dunkler Schleier über Hauswänden
const DOOR_W = 1.7;                    // Ladentür (Meter)
const DOOR_H = 2.7;
const SHOP_DEPTH = 9;
const CEIL = 3.4;                      // Deckenhöhe im Laden

// ----------------------------------------------------------------------
//  Vorderseite eines Ladens als Bild. Die Tür bleibt durchsichtig (da geht man rein).
// ----------------------------------------------------------------------
function shopFrontTex(shop) {
  const PX = 56;                                   // Pixel pro Meter
  const W = Math.round(shop.w * PX), H = Math.round(shop.h * PX);
  return canvasTex(W, H, (g) => {
    g.fillStyle = shop.wall;
    g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(0,0,0,0.05)';
    for (let y = 0; y < H; y += 14) g.fillRect(0, y, W, 2);
    g.fillStyle = shop.trim;
    g.fillRect(0, 0, W, 16);
    g.fillStyle = NIGHT;                            // Nacht
    g.fillRect(0, 0, W, H);
    // Fenster oben – nachts brennt in vielen Licht
    const groundH = 3.6 * PX;
    const floors = Math.floor((H - groundH - 20) / (2.6 * PX));
    const cols = Math.max(2, Math.floor(shop.w / 2.2));
    for (let f = 0; f < floors; f++) {
      for (let c = 0; c < cols; c++) {
        const ww = 0.95 * PX, wh = 1.35 * PX;
        const x = (c + 0.5) * (W / cols) - ww / 2;
        const y = H - groundH - (f + 1) * 2.6 * PX + 0.5 * PX;
        g.fillStyle = '#1a1424';
        g.fillRect(x - 5, y - 5, ww + 10, wh + 14);
        const lit = Math.random() < 0.65;
        const warm = Math.random() < 0.75;
        const grd = g.createLinearGradient(0, y, 0, y + wh);
        grd.addColorStop(0, lit ? (warm ? '#ffe9a8' : '#a8e1ff') : '#1d2438');
        grd.addColorStop(1, lit ? (warm ? '#ffb347' : '#5aa9e6') : '#0e1220');
        g.fillStyle = grd;
        g.fillRect(x, y, ww, wh);
        if (lit && Math.random() < 0.4) {           // Vorhang / Silhouette
          g.fillStyle = 'rgba(80,30,20,0.35)';
          g.fillRect(x, y, ww * 0.3, wh);
        }
        g.fillStyle = '#1a1424';
        g.fillRect(x, y + wh / 2 - 2, ww, 4);
        g.fillRect(x + ww / 2 - 2, y, 4, wh);
      }
    }
    // Erdgeschoss: hell erleuchtete Schaufenster links + rechts, Tür in der Mitte
    const gy = H - DOOR_H * PX;
    const doorW = DOOR_W * PX;
    const sideW = (W - doorW) / 2 - 24;
    for (const x of [12, W / 2 + doorW / 2 + 12]) {
      g.fillStyle = shop.trim;
      g.fillRect(x - 6, gy - 6, sideW + 12, H - gy);
      const grd = g.createLinearGradient(0, gy, 0, H);
      grd.addColorStop(0, '#fff2cf');
      grd.addColorStop(1, '#ffc766');
      g.fillStyle = grd;
      g.fillRect(x, gy, sideW, H - gy - 0.55 * PX);
      drawGoods(g, shop.goods, x, gy, sideW, H - gy - 0.55 * PX);
      g.fillStyle = 'rgba(255,255,255,0.25)';
      g.beginPath();
      g.moveTo(x + sideW * 0.15, gy); g.lineTo(x + sideW * 0.35, gy); g.lineTo(x + sideW * 0.1, H - 0.55 * PX); g.lineTo(x, H - 0.55 * PX);
      g.fill();
    }
    // Türrahmen + Loch
    const dx = W / 2 - doorW / 2;
    g.fillStyle = shop.trim;
    g.fillRect(dx - 8, gy - 8, doorW + 16, H - gy + 8);
    g.clearRect(dx, gy, doorW, H - gy);
    // "OPEN" über der Tür
    g.fillStyle = '#0d0820';
    g.fillRect(W / 2 - 34, gy - 30, 68, 20);
    g.font = 'bold 14px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#39ff14';
    g.fillText('OPEN', W / 2, gy - 20);
  });
}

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
        case 'clothes':g.fillStyle = '#888'; g.fillRect(cx - 1, by - 36, 2, 5); g.fillStyle = c; g.beginPath(); g.moveTo(cx - 8, by - 31); g.lineTo(cx + 8, by - 31); g.lineTo(cx + 16, by - 24); g.lineTo(cx + 11, by - 20); g.lineTo(cx + 10, by - 2); g.lineTo(cx - 10, by - 2); g.lineTo(cx - 11, by - 20); g.lineTo(cx - 16, by - 24); g.fill(); break;
        case 'suits':  g.fillStyle = '#888'; g.fillRect(cx - 1, by - 38, 2, 5); g.fillStyle = ['#16161c', '#1c2a5a', '#f2f2f2', '#ff2bd6'][i % 4]; g.beginPath(); g.moveTo(cx - 9, by - 33); g.lineTo(cx + 9, by - 33); g.lineTo(cx + 13, by - 2); g.lineTo(cx - 13, by - 2); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(cx - 4, by - 33); g.lineTo(cx + 4, by - 33); g.lineTo(cx, by - 20); g.fill(); g.fillStyle = '#d8282a'; g.fillRect(cx - 1, by - 31, 2, 10); break;
        case 'gadgets':g.fillStyle = '#1a1a24'; g.fillRect(cx - 10, by - 34, 20, 32); g.fillStyle = c; g.fillRect(cx - 7, by - 30, 14, 22); g.fillStyle = '#fff'; g.fillRect(cx - 2, by - 6, 4, 2); break;
        case 'donuts': g.fillStyle = '#e2a05a'; g.beginPath(); g.arc(cx, by - 14, 13, 0, Math.PI * 2); g.fill(); g.fillStyle = ['#ff9ec7', '#7a4a2a', '#fff'][i % 3]; g.beginPath(); g.arc(cx, by - 15, 11, 0, Math.PI * 2); g.fill(); g.fillStyle = '#fff2cf'; g.beginPath(); g.arc(cx, by - 14, 4, 0, Math.PI * 2); g.fill(); break;
      }
    }
  }
}

// gestreifte Markise (nachts etwas dunkler)
function awningTex(a, b) {
  return canvasTex(256, 64, (g, w, h) => {
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 ? b : a;
      g.fillRect(i * 32, 0, 32, h);
    }
    g.fillStyle = 'rgba(6,6,28,0.4)';
    g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(0,0,0,0.2)';
    g.fillRect(0, h - 10, w, 10);
  });
}

// Karo-Boden
function floorTex([a, b]) {
  const t = canvasTex(128, 128, (g) => {
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      g.fillStyle = (x + y) % 2 ? a : b;
      g.fillRect(x * 32, y * 32, 32, 32);
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// Tapete innen
function wallpaperTex(shop) {
  return canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = shop.wall;
    g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,0.35)';
    for (let x = 0; x < w; x += 32) g.fillRect(x, 0, 12, h);
    g.fillStyle = shop.trim;
    g.fillRect(0, h - 18, w, 18);                  // Sockelleiste
  });
}

// Speisekarte an der Rückwand
function menuTex(shop) {
  return canvasTex(512, 320, (g, w, h) => {
    g.fillStyle = '#120a24';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = shop.sign; g.lineWidth = 8;
    g.shadowColor = shop.sign; g.shadowBlur = 20;
    g.strokeRect(10, 10, w - 20, h - 20);
    g.shadowBlur = 0;
    g.textAlign = 'center';
    neonText(g, shop.name, w / 2, 52, 30, shop.sign, 14);
    g.font = '18px "Press Start 2P", monospace';
    const list = shop.items.length > 5 ? [...shop.items.slice(0, 4), { name: `+${shop.items.length - 4} MORE...`, price: -1 }] : shop.items;
    list.forEach((it, i) => {
      const y = 110 + i * 46;
      if (it.price < 0) { g.textAlign = 'left'; g.fillStyle = '#9ad'; g.fillText(it.name, 30, y); return; }
      g.textAlign = 'left'; g.fillStyle = '#fff';
      g.fillText(it.name, 30, y);
      g.textAlign = 'right'; g.fillStyle = it.price ? '#ffd23f' : '#39ff14';
      g.fillText(it.price ? `${it.price}$` : 'FREE', w - 30, y);
    });
  });
}

// Regal-Front mit Waren
function shelfTex(kind) {
  return canvasTex(256, 200, (g, w, h) => {
    g.fillStyle = '#3a2414'; g.fillRect(0, 0, w, h);
    for (let r = 0; r < 3; r++) {
      g.fillStyle = '#fff2cf';
      g.fillRect(6, 6 + r * 64, w - 12, 58);
      drawGoods(g, kind, 6, 6 + r * 64, w - 12, 58);
    }
  });
}

// Verkäufer hinter der Theke – ein richtiger Mensch (avatar.js), jeder sieht anders aus
const KEEPER_LOOKS = [
  { skin: '#f1c27d', hair: 'short', hairColor: '#2a1a10' },
  { skin: '#8d5a3b', hair: 'bun', hairColor: '#1a1210' },
  { skin: '#e0ac80', hair: 'long', hairColor: '#c9862f' },
  { skin: '#c68642', hair: 'short', hairColor: '#111111' },
  { skin: '#ffdbac', hair: 'long', hairColor: '#7a3b1a' },
  { skin: '#5c3a24', hair: 'bald', hairColor: '#111111' },
];
let keeperNo = 0;
function shopkeeper(parent, cfg, z) {
  const look = { ...KEEPER_LOOKS[keeperNo++ % KEEPER_LOOKS.length], shirt: cfg.shirt, pants: '#26262e', pose: 'counter' };
  const person = buildAvatar(look);
  const outfit = {};
  if (cfg.hat === 'glasses') outfit.glasses = { look: 'shades', color: '#222222' };
  else if (cfg.hat) outfit.hat = { look: cfg.hat, color: cfg.hat === 'cap' ? (cfg.shirt === '#ffffff' ? '#d8282a' : cfg.shirt) : cfg.hat === 'beanie' ? '#ff4fa3' : cfg.hat === 'headphones' ? '#7c4dff' : '#16161c' };
  dressAvatar(person, outfit);
  person.position.set(0, 0, z);
  parent.add(person);
  return person;
}

// ----------------------------------------------------------------------
//  Ein Laden zum Reingehen. Vorderseite bei z = front, schaut nach -z (zur Arcade).
//  Innen: Karo-Boden, Tapete, Regale links + rechts, Theke mit Verkäufer, Speisekarte.
// ----------------------------------------------------------------------
function buildShop(scene, solid, shop, x, front) {
  const D = SHOP_DEPTH, w = shop.w, h = shop.h, t = 0.2;
  const g = group(scene, x, front + D / 2, Math.PI);        // gedreht: Vorderseite (lokal +z) zeigt nach -z
  // lokale Koordinaten -> Welt
  const toWorld = (lx, lz) => ({ x: x - lx, z: front + D / 2 - lz });

  const outside = basic(shade(shop.wall, 0.3));
  const inside = new THREE.MeshBasicMaterial({ map: wallpaperTex(shop) });
  const wall = (size, pos, innerFace) => {
    const mats = Array(6).fill(outside);
    mats[innerFace] = inside;
    const m = new THREE.Mesh(new THREE.BoxGeometry(...size), mats);
    m.position.set(...pos);
    g.add(m);
    solid(m);
    return m;
  };
  // Seiten eines Kastens: +x, -x, +y, -y, +z, -z
  wall([w, h, t], [0, h / 2, -D / 2 + t / 2], 4);                         // hinten
  wall([t, h, D], [-w / 2 + t / 2, h / 2, 0], 0);                         // links
  wall([t, h, D], [w / 2 - t / 2, h / 2, 0], 1);                          // rechts
  const sideW = (w - DOOR_W) / 2;
  for (const s of [-1, 1]) wall([sideW, h, t], [s * (DOOR_W / 2 + sideW / 2), h / 2, D / 2 - t / 2], 5);  // vorne neben der Tür
  const top = new THREE.Mesh(new THREE.BoxGeometry(DOOR_W, h - DOOR_H, t), outside);                    // über der Tür
  top.position.set(0, DOOR_H + (h - DOOR_H) / 2, D / 2 - t / 2);
  g.add(top);
  // Dach + Decke innen
  box(g, [w + 0.3, 0.35, D + 0.3], basic(shade(shop.trim, 0.5)), [0, h + 0.17, 0]);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(w - 2 * t, D - 2 * t), basic(shade(shop.wall, 0.75)));
  ceil.rotation.x = Math.PI / 2;
  ceil.position.y = CEIL;
  g.add(ceil);
  for (const z of [-1.5, 1.5]) box(g, [w * 0.5, 0.04, 0.35], basic(0xfffbe8), [0, CEIL - 0.03, z]);   // Deckenlampen
  // Boden
  const ft = floorTex(shop.floor);
  ft.repeat.set(w / 2, D / 2);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(w - 2 * t, D - 2 * t), new THREE.MeshBasicMaterial({ map: ft }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.012;
  g.add(floor);
  // Licht fällt aus der Tür auf den Gehweg
  const spill = new THREE.Mesh(new THREE.PlaneGeometry(DOOR_W + 1.2, 2.2), new THREE.MeshBasicMaterial({
    color: 0x5a4a28, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
  }));
  spill.rotation.x = -Math.PI / 2;
  spill.position.set(0, 0.014, D / 2 + 1.1);
  g.add(spill);

  // Fassade (Bild mit Tür-Loch)
  plane(g, shopFrontTex(shop), w, h, [0, h / 2, D / 2 + 0.02]);
  // Markise
  const aw = box(g, [w - 0.6, 0.06, 1.4], new THREE.MeshBasicMaterial({ map: awningTex(...shop.awning) }), [0, 3.15, D / 2 + 0.68]);
  aw.rotation.x = 0.32;
  box(g, [w - 0.6, 0.3, 0.04], basic(shade(shop.awning[0], 0.6)), [0, 2.83, D / 2 + 1.33]);
  // Leuchtschild über der Markise
  box(g, [Math.min(w - 1, shop.name.length * 0.75 + 1.2), 1.05, 0.12], basic(0x1a1030), [0, 4.15, D / 2 + 0.08]);
  const signW = Math.min(w - 1.4, shop.name.length * 0.75 + 0.6);
  plane(g, neonSignTex(shop.name, shop.sign, 1024, 256, shop.name.length > 6 ? 90 : 120), signW + 0.6, 1.1, [0, 4.15, D / 2 + 0.15]);
  const glow = glowSprite(shop.sign, 4.5, 0.35);
  glow.position.set(0, 4.15, D / 2 + 0.4);
  g.add(glow);

  // --- innen ---
  // Regale an den Seiten
  const shelfT = shelfTex(shop.goods);
  for (const s of [-1, 1]) {
    const sx = s * (w / 2 - t - 0.25);
    const shelf = box(g, [0.5, 2.0, 3.4], basic(0x3a2414), [sx, 1.0, 0.9]);
    solid(shelf);
    plane(g, shelfT, 3.2, 1.9, [sx - s * 0.26, 1.0, 0.9], -s * Math.PI / 2);
  }
  // Theke
  const cz = -D / 2 + 2.3;
  const cw = Math.min(w - 2.4, 5);
  const counter = box(g, [cw, 1.05, 0.7], basic(shade(shop.trim, 0.9)), [0, 0.525, cz]);
  solid(counter);
  box(g, [cw + 0.1, 0.06, 0.8], basic(0xf4efe6), [0, 1.08, cz]);
  box(g, [cw, 0.06, 0.02], basic(shop.sign), [0, 0.85, cz + 0.36]);
  // Kasse
  box(g, [0.4, 0.25, 0.3], basic(0x2a2a33), [cw / 2 - 0.5, 1.24, cz]);
  box(g, [0.3, 0.12, 0.02], basic(0x39ff14), [cw / 2 - 0.5, 1.3, cz + 0.16]);
  shopkeeper(g, shop.keeper, -D / 2 + 1.65);
  // Speisekarte
  plane(g, menuTex(shop), 3.0, 1.875, [0, 2.35, -D / 2 + t + 0.01]);
  // Ess-Ecke in Läden mit Essen
  if (['pizza', 'diner', 'ice', 'donuts'].includes(shop.goods)) {
    for (const s of [-1, 1]) {
      const tx = s * (w / 2 - 1.9);
      const table = group(g, tx, -0.9);
      cyl(table, 0.45, 0.45, 0.05, basic(0xf4efe6), [0, 0.75, 0], 16);
      cyl(table, 0.05, 0.05, 0.75, basic(0x888888), [0, 0.37, 0], 8);
      for (const dz of [-0.6, 0.6]) cyl(table, 0.18, 0.18, 0.06, basic(shop.sign), [0, 0.48, dz], 12);
      solid(table);
    }
  }

  // Klamottenladen: Puppe mit DEINEM Outfit auf einem Podest + Spiegel
  let mannequin = null;
  if (shop.goods === 'clothes' || shop.goods === 'suits') {
    const px = w / 2 - 1.6, pz = -1.2;
    const pod = cyl(g, 0.55, 0.6, 0.25, basic(shade(shop.trim, 0.9)), [px, 0.125, pz], 20);
    solid(pod);
    cyl(g, 0.56, 0.56, 0.03, basic(shop.sign), [px, 0.25, pz], 20);
    mannequin = buildAvatar();
    mannequin.position.set(px, 0.25, pz);
    mannequin.rotation.y = -0.6;
    g.add(mannequin);
    plane(g, neonSignTex('YOUR LOOK', shop.sign, 512, 128, 64), 1.6, 0.4, [px, 2.45, pz]);
    // Spiegel auf der anderen Seite
    const mx = -w / 2 + t + 0.03;
    box(g, [0.06, 2.1, 1.1], basic(shade(shop.trim, 0.8)), [mx, 1.25, -1.6]);
    const mirror = plane(g, canvasTex(64, 128, (c, cw, ch) => {
      const grd = c.createLinearGradient(0, 0, cw, ch);
      grd.addColorStop(0, '#cfe3f0'); grd.addColorStop(0.5, '#8fb0c8'); grd.addColorStop(1, '#d9ecf7');
      c.fillStyle = grd; c.fillRect(0, 0, cw, ch);
      c.fillStyle = 'rgba(255,255,255,0.5)'; c.fillRect(8, 0, 6, ch); c.fillRect(20, 0, 3, ch);
    }), 0.95, 1.95, [mx + 0.04, 1.25, -1.6], Math.PI / 2);
    mirror.renderOrder = 1;
  }

  // Dach-Krimskrams
  if (h >= 9) {
    cyl(g, 0.9, 0.9, 1.6, basic(0x3a2a1e), [w / 4, h + 1.3, 0], 12);
    cyl(g, 1.0, 0.05, 0.6, basic(0x2a1e18), [w / 4, h + 2.4, 0], 12);
  } else {
    box(g, [1.4, 0.8, 1.0], basic(0x3a3c48), [-w / 4, h + 0.75, -1]);
  }

  return {
    counter: { ...toWorld(0, cz + 0.55), nx: 0, nz: -1 },       // hier steht man zum Einkaufen
    door: toWorld(0, D / 2 + 1.0),                            // vor der Tür (Lieferziel)
    inside: [toWorld(-w / 2 + 1.6, 3.2), toWorld(w / 2 - 1.6, 3.2)],   // Münz-Plätze drinnen
    mannequin,
  };
}

// Bowling-Halle links neben der Arcade (Vorderseite zeigt nach +z)
function buildBowling(scene, solid, x, front) {
  const w = 13, h = 7.5, depth = 16;
  const g = group(scene, x, front - depth / 2);
  const wall = '#3a6fb0';
  const side = basic(shade(wall, 0.3));
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, depth), [side, side, basic(shade(wall, 0.2)), side, basic(shade(wall, 0.4)), side]);
  body.position.y = h / 2;
  g.add(body);
  solid(body);
  const tex = canvasTex(13 * 48, 7.5 * 48, (c, W, H) => {
    c.fillStyle = wall; c.fillRect(0, 0, W, H);
    c.fillStyle = NIGHT; c.fillRect(0, 0, W, H);
    c.fillStyle = '#ffe600';
    c.beginPath();
    for (let i = 0; i <= 26; i++) c.lineTo(i * W / 26, (i % 2 ? 30 : 50));
    c.lineTo(W, 0); c.lineTo(0, 0); c.fill();
    // erleuchtete Glasfront mit Bahnen
    c.fillStyle = '#ffe2a8'; c.fillRect(30, H - 160, W - 60, 160);
    for (let i = 0; i < 8; i++) {
      c.fillStyle = i % 2 ? '#d9a35a' : '#c98f45';
      c.fillRect(36 + i * (W - 72) / 8, H - 154, (W - 72) / 8 - 6, 150);
    }
    c.fillStyle = '#fff';
    for (let i = 0; i < 16; i++) { c.beginPath(); c.arc(60 + i * 34, H - 40, 6, 0, Math.PI * 2); c.fill(); }
    c.fillStyle = '#2a2238'; c.fillRect(W / 2 - 40, H - 140, 80, 140);
  });
  plane(g, tex, w, h, [0, h / 2, depth / 2 + 0.02]);
  box(g, [w + 0.3, 0.35, depth + 0.3], basic(0xffe600), [0, h + 0.17, 0]);
  plane(g, neonSignTex('BOWLING', '#ff3b3b'), 8, 2, [0, h - 2.2, depth / 2 + 0.06]);
  const glow = glowSprite(0xff3b3b, 9, 0.3);
  glow.position.set(0, h - 2.2, depth / 2 + 0.5);
  g.add(glow);
  // Riesiger Kegel auf dem Dach (angestrahlt = hell)
  const pin = group(g, w / 2 - 2.2, 0);
  pin.position.y = h;
  const white = basic(0xf4f4f8);
  cyl(pin, 0.55, 0.45, 1.6, white, [0, 0.8, 0], 16);
  ball(pin, 0.75, white, [0, 2.0, 0]);
  cyl(pin, 0.38, 0.6, 0.9, white, [0, 3.0, 0], 16);
  ball(pin, 0.5, white, [0, 3.8, 0]);
  for (const y of [3.05, 3.3]) cyl(pin, 0.45, 0.45, 0.12, basic(0xd8282a), [0, y, 0], 16);
  ball(g, 1.0, basic(0x1a2a55), [w / 2 - 4.2, h + 1.0, 0]);
  return { door: { x, z: front + 1.2 } };
}

// kleines Wohnhaus (Lieferziel), Vorderseite nach +z
// Wohnhaus. open = true: innen hohl mit Tür (deine Wohnung – die Einrichtung baut world.js)
const HOME_DOOR = { w: 1.4, h: 2.4 };
function buildHouse(scene, solid, x, z, color, number, open = false) {
  const g = group(scene, x, z);
  const w = 7, h = 5, d = 7, t = 0.2;
  const side = basic(shade(color, 0.3));
  const front = canvasTex(7 * 40, 5 * 40, (c, W, H) => {
    c.fillStyle = color; c.fillRect(0, 0, W, H);
    c.fillStyle = NIGHT; c.fillRect(0, 0, W, H);
    for (const wx of [30, W - 90]) {
      c.fillStyle = '#ffd27a'; c.fillRect(wx, 50, 60, 60);
      c.fillStyle = '#5a3a20'; c.fillRect(wx + 28, 50, 4, 60); c.fillRect(wx, 78, 60, 4);
    }
    const dw = HOME_DOOR.w * 40, dh = HOME_DOOR.h * 40;
    c.fillStyle = '#5a3a20'; c.fillRect(W / 2 - dw / 2 - 6, H - dh - 6, dw + 12, dh + 6);
    if (open) c.clearRect(W / 2 - dw / 2, H - dh, dw, dh);          // Loch für die Tür
    else { c.fillStyle = '#ffd23f'; c.beginPath(); c.arc(W / 2 + 15, H - 45, 4, 0, Math.PI * 2); c.fill(); }
  });
  let door = null;
  if (!open) {
    solid(box(g, [w, h, d], side, [0, h / 2, 0]));
  } else {
    // hohle Wände, innen helle Tapete
    const wallIn = basic(0xd9c9b0);
    const wall = (size, pos, innerFace) => {
      const mats = Array(6).fill(side);
      mats[innerFace] = wallIn;
      const m = new THREE.Mesh(new THREE.BoxGeometry(...size), mats);
      m.position.set(...pos);
      g.add(m);
      solid(m);
    };
    wall([w, h, t], [0, h / 2, -d / 2 + t / 2], 4);
    wall([t, h, d], [-w / 2 + t / 2, h / 2, 0], 0);
    wall([t, h, d], [w / 2 - t / 2, h / 2, 0], 1);
    const sw = (w - HOME_DOOR.w) / 2;
    for (const s of [-1, 1]) wall([sw, h, t], [s * (HOME_DOOR.w / 2 + sw / 2), h / 2, d / 2 - t / 2], 5);
    box(g, [HOME_DOOR.w, h - HOME_DOOR.h, t], side, [0, HOME_DOOR.h + (h - HOME_DOOR.h) / 2, d / 2 - t / 2]);
    box(g, [w, 0.2, d], side, [0, h - 0.1, 0]);                                 // Dach-Boden
    // Haustür (geht auf, wenn man die Wohnung gekauft hat)
    const doorMesh = box(g, [HOME_DOOR.w, HOME_DOOR.h, 0.08], basic(0x6b4422), [0, HOME_DOOR.h / 2, d / 2 - 0.1]);
    box(doorMesh, [0.08, 0.08, 0.06], basic(0xffd23f), [0.5, 0, 0.06]);
    doorMesh.updateWorldMatrix(true, true);
    door = { mesh: doorMesh, box: new THREE.Box3().setFromObject(doorMesh) };
  }
  plane(g, front, w, h, [0, h / 2, d / 2 + 0.02]);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(5.4, 2.6, 4), basic(0x3a1e1e));
  roof.rotation.y = Math.PI / 4;
  roof.position.y = h + 1.3;
  g.add(roof);
  plane(g, neonSignTex(String(number), '#ffe600', 256, 128, 80), 0.8, 0.4, [1.2, 2.75, d / 2 + 0.05]);
  const lampS = glowSprite(0xffd27a, 1.6, 0.8);
  lampS.position.set(-1.2, 2.6, d / 2 + 0.2);
  g.add(lampS);
  return { door: { x, z: z + d / 2 + 1.0 }, x, z, w, d, h, homeDoor: door };
}

function lamp(scene, solid, x, z, armDir) {
  const g = group(scene, x, z);
  const metal = basic(0x24242e);
  const pole = cyl(g, 0.07, 0.1, 5, metal, [0, 2.5, 0], 8);
  box(g, [0.08, 0.08, 1.2], metal, [0, 4.95, armDir * 0.55]);
  box(g, [0.35, 0.14, 0.5], metal, [0, 4.92, armDir * 1.1]);
  box(g, [0.3, 0.04, 0.44], basic(0xfff3c4), [0, 4.84, armDir * 1.1]);
  const glow = glowSprite(0xffe6a0, 2.2, 0.9);
  glow.position.set(0, 4.75, armDir * 1.1);
  g.add(glow);
  // Lichtkegel nach unten + heller Fleck auf dem Boden
  const cone = new THREE.Mesh(new THREE.ConeGeometry(2.0, 4.7, 16, 1, true), new THREE.MeshBasicMaterial({
    color: 0x1a160a, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  }));
  cone.position.set(0, 2.45, armDir * 1.1);
  g.add(cone);
  const spot = new THREE.Mesh(new THREE.CircleGeometry(2.1, 24), new THREE.MeshBasicMaterial({
    color: 0x4a3e1c, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
  }));
  spot.rotation.x = -Math.PI / 2;
  spot.position.set(0, 0.015, armDir * 1.1);
  g.add(spot);
  solid(pole);
}

function tree(scene, solid, x, z, s = 1) {
  const g = group(scene, x, z);
  const trunk = cyl(g, 0.12 * s, 0.18 * s, 2.2 * s, basic(0x3a2818), [0, 1.1 * s, 0], 8);
  const greens = [0x2f5a35, 0x264d2c, 0x3a6b3c];
  for (const [dx, dy, dz, r, i] of [[0, 2.9, 0, 1.15, 0], [0.55, 2.5, 0.3, 0.8, 1], [-0.5, 2.6, -0.3, 0.85, 2], [0.1, 3.5, -0.1, 0.75, 2]]) {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r * s, 1), basic(greens[i]));
    m.position.set(dx * s, dy * s, dz * s);
    g.add(m);
  }
  const disc = new THREE.Mesh(new THREE.CircleGeometry(0.7 * s, 16), basic(0x24242c));
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = 0.008;
  g.add(disc);
  solid(trunk);
}

function bench(scene, solid, x, z, rot) {
  const g = group(scene, x, z, rot);
  const wood = basic(0x6b4422), dark = basic(0x4a2e16), metal = basic(0x22222a);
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
  const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55, 1), basic(0x2c6a3a));
  bush.position.y = 1.15;
  g.add(bush);
  solid(g);
}

// ======================================================================
//  Alles draußen bauen
// ======================================================================
export function buildTown(scene, solid, { FACADE, STREET_Z, HALL_HALF }) {
  const spots = [];
  const targets = [];        // Lieferziele für den Pizza-Job: { name, x, z }
  const coinSpots = [];      // hier liegen Münzen
  const mannequins = [];     // Puppen in THREADS + SUITS (tragen dein Outfit)
  const buildings = [];      // für die Karte
  const farWalk = STREET_Z + 4.5;
  const shopFront = STREET_Z + 5.6;

  // --- Ladenzeile gegenüber (DINER genau gegenüber der Arcade-Tür, die anderen links + rechts daneben) ---
  const gap = 1.2;
  const mid = SHOPS.findIndex((sh) => sh.name === 'DINER');
  const centers = [];
  centers[mid] = 0;
  for (let i = mid - 1; i >= 0; i--) centers[i] = centers[i + 1] - SHOPS[i + 1].w / 2 - gap - SHOPS[i].w / 2;
  for (let i = mid + 1; i < SHOPS.length; i++) centers[i] = centers[i - 1] + SHOPS[i - 1].w / 2 + gap + SHOPS[i].w / 2;
  for (const shop of SHOPS) {
    const cx = centers[SHOPS.indexOf(shop)];
    const info = buildShop(scene, solid, shop, cx, shopFront);
    spots.push({ id: 'shop', shop: shop.name, ...info.counter, label: `${shop.name} – einkaufen`, color: shop.sign, reach: 2.4 });
    targets.push({ name: shop.name, ...info.door });
    if (SHOPS.indexOf(shop) % 3 === 0) coinSpots.push(info.inside[0]);   // in jedem 3. Laden liegt eine Münze
    if (info.mannequin) mannequins.push(info.mannequin);
    buildings.push({ name: shop.name, x: cx, z: shopFront + SHOP_DEPTH / 2, w: shop.w, d: SHOP_DEPTH, color: shop.sign });
  }

  // --- Nachbarn ---
  const bowl = buildBowling(scene, solid, -(HALL_HALF + 9.5), FACADE - 1);
  targets.push({ name: 'BOWLING', ...bowl.door });
  buildParking(scene, solid, HALL_HALF + 2.5, FACADE);
  targets.push({ name: 'PARKING LOT', x: HALL_HALF + 15, z: FACADE + 3 });
  const h7 = buildHouse(scene, solid, -54, FACADE - 2, '#c98b6b', 7, true);     // deine Wohnung
  const h12 = buildHouse(scene, solid, 54, FACADE - 2, '#7b9ec9', 12);
  targets.push({ name: 'HOUSE 7', ...h7.door }, { name: 'HOUSE 12', ...h12.door });
  spots.push({ id: 'home', x: h7.x, z: h7.z + h7.d / 2 + 0.2, nx: 0, nz: 1, label: 'Wohnung in HOUSE 7', color: '#ffd27a', reach: 2.4 });
  spots.push({ id: 'bowling', x: bowl.door.x, z: bowl.door.z - 1.0, nx: 0, nz: 1, label: 'BOWLING spielen', color: '#ff3b3b', reach: 3 });
  // für die Karte (Taste M): Gebäude als Rechtecke
  buildings.push(
    { name: 'BOWLING', x: bowl.door.x, z: bowl.door.z - 1.2 - 8, w: 13, d: 16, color: '#ff3b3b' },
    { name: 'PARKING', x: HALL_HALF + 2.5 + 9.5, z: FACADE - 5, w: 19, d: 20, color: '#555566', flat: true },
    { name: 'HOME', x: h7.x, z: h7.z, w: 7, d: 7, color: '#ffd27a' },
    { name: '12', x: h12.x, z: h12.z, w: 7, d: 7, color: '#7b9ec9' },
  );
  targets.push({ name: 'ARCADE', x: 0, z: FACADE + 1.6 });

  // --- Zebrastreifen von der Arcade-Tür zum Diner ---
  for (let i = 0; i < 6; i++) {
    const s = new THREE.Mesh(new THREE.PlaneGeometry(3, 0.55), basic(0xb8b8c0));
    s.rotation.x = -Math.PI / 2;
    s.position.set(0, 0.006, STREET_Z - 2.9 + i * 1.15);
    scene.add(s);
  }

  // --- Laternen auf beiden Gehwegen (auch bis zu den Wohnhäusern) ---
  for (const lx of [-52, -38, -24, -10, 10, 24, 38, 52]) {
    lamp(scene, solid, lx, STREET_Z - 4.2, 1);
    lamp(scene, solid, lx + 7, STREET_Z + 4.2, -1);
  }

  // --- Bäume, Bänke, Kübel ---
  for (const tx of [-6.5, 6.5, -16, 16, -26, 30]) tree(scene, solid, tx, STREET_Z - 6.2, tx % 2 ? 1.1 : 1);
  for (const tx of [-44, -31, 44, -62, 62]) tree(scene, solid, tx, STREET_Z - 6.2, 1.2);
  bench(scene, solid, -4.2, FACADE + 4.5, Math.PI / 2);
  bench(scene, solid, 4.2, FACADE + 4.5, -Math.PI / 2);
  planter(scene, solid, -2.4, FACADE + 0.7);
  planter(scene, solid, 2.4, FACADE + 0.7);

  // Hydrant + Briefkasten
  const hyd = group(scene, -3.2, STREET_Z - 3.8);
  cyl(hyd, 0.16, 0.2, 0.7, basic(0x8a1818), [0, 0.35, 0], 10);
  ball(hyd, 0.17, basic(0x8a1818), [0, 0.72, 0]);
  solid(hyd);
  const mail = group(scene, 12.5, farWalk);
  box(mail, [0.6, 0.9, 0.5], basic(0x1a3a7a), [0, 0.85, 0]);
  box(mail, [0.1, 0.4, 0.1], basic(0x22222a), [0, 0.2, 0]);
  solid(mail);

  // --- Münzen draußen ---
  // (bewusst nicht zu viele – Geld soll man sich verdienen)
  for (const [cx, cz, v] of [
    [9, STREET_Z - 4.6], [-20, STREET_Z - 4.6], [36, STREET_Z - 4.6],
    [-14, farWalk], [31, farWalk], [0, STREET_Z + 0.2],
    [-19.9, FACADE + 2.5], [HALL_HALF + 14, FACADE - 9, 5], [-54, FACADE + 4], [47, farWalk, 5],
  ]) coinSpots.push({ x: cx, z: cz, value: v || 1 });

  return { spots, targets, coinSpots, mannequins, buildings, home: h7 };
}

// Parkplatz rechts neben der Arcade mit ein paar Autos
function buildParking(scene, solid, x0, front) {
  const W = 19, D = 20;
  const lot = new THREE.Mesh(new THREE.PlaneGeometry(W, D), basic(0x1d1d26));
  lot.rotation.x = -Math.PI / 2;
  lot.position.set(x0 + W / 2, 0.003, front - D / 2 + 5);
  scene.add(lot);
  const lineMat = basic(0x8a8a98);
  const zBack = front - D + 5 + 0.5;
  for (let i = 0; i <= 6; i++) {
    const l = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 5), lineMat);
    l.rotation.x = -Math.PI / 2;
    l.position.set(x0 + 1.5 + i * 2.8, 0.006, zBack + 2.5);
    scene.add(l);
  }
  const colors = [NEON.yellow, null, NEON.purple, NEON.green, null, 0xffffff];
  colors.forEach((c, i) => {
    if (c === null) return;
    const car = buildCar(scene, c);
    car.position.set(x0 + 2.9 + i * 2.8, 0, zBack + 2.4);
    car.rotation.y = Math.PI / 2;
    solid(car);
  });
  const sign = group(scene, x0 + W - 1, front + 3.5);
  cyl(sign, 0.06, 0.06, 2.6, basic(0x24242e), [0, 1.3, 0], 8);
  box(sign, [0.9, 0.9, 0.06], basic(0x2a5fc4), [0, 2.7, 0]);
  plane(sign, neonSignTex('P', '#ffffff', 256, 256, 160), 0.8, 0.8, [0, 2.7, 0.04]);
  solid(sign);
}
