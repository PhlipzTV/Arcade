// Die Stadt draußen bei Nacht: begehbare Läden gegenüber der Straße, Bowling-Halle nebenan,
// Parkplatz, zwei Wohnhäuser, Laternen, Bäume, Bänke und ein Zebrastreifen.
// Welche Läden es gibt und was man dort kaufen kann, steht in shops.js.
//
// Draußen gibt es keine Lampen, die echtes Licht werfen (wäre zu teuer fürs Handy).
// Darum nutzt die Stadt fast nur "basic"-Farben, die immer gleich hell aussehen –
// für die Nacht sind sie einfach dunkler gemischt, nur Fenster und Neon leuchten.

import * as THREE from 'three';
import { NEON, basic, box, cyl, ball, group, canvasTex, neonText, neonSignTex, plane } from './build.js';
import { SHOPS } from './shops.js';
import { glowSprite } from './money.js';
import { buildAvatar, dressAvatar } from './avatar.js';
import { itemModel } from './items3d.js';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';
import { surf, worldUV, shopFacade, GROUND_H, GROUND, MAT, tree as tree3d, lampPost, bench as bench3d, bollard, fountain, finishLeaves, LITE, planterBox, car as car3d, CAR_COLORS, tbox, roomMat, ROOM_UV, dressWall } from './townlook.js';

const DOOR_W = 1.7;                    // Ladentür (Meter)
const DOOR_H = 2.7;
const SHOP_DEPTH = 9;
const CEIL = 3.4;                      // Deckenhöhe im Laden

// ----------------------------------------------------------------------
//  So sehen die Läden von außen aus (Mauer, Farben, Markise) – gebaut in townlook.js
// ----------------------------------------------------------------------
const TX_S = { brick: 1, brick2: 1, plaster: 0.35, stone: 0.5, slate: 1.2 };
const STYLE = {
  PIZZA: { wall: 'brick', trim: 0xe2d6c0, paint: 0x2a1410, awning: ['#8a1e1a', '#e2d4c0'], planters: true, chimney: true, spill: 0x6a3018 },
  DINER: { wall: 'plaster', tint: 0xb8c4c8, upperWall: 'slate', trim: 0xcfd6d8, paint: 0x123a42, awning: ['#1d6f78', '#d9e6e4'], spill: 0x2c4a56 },
  'ICE CREAM': { wall: 'plaster', tint: 0x86c0ba, trim: 0xe8e4dc, paint: 0x1f5a56, awning: ['#2f8f88', '#e9efe6'], planters: true, spill: 0x3a5a5a },
  THREADS: { wall: 'plaster', tint: 0xc4a4b2, trim: 0xe0d6d8, paint: 0x3a1a32, awning: ['#6a2a4a', '#e8dce0'], spill: 0x5a3048 },
  SUITS: { wall: 'stone', tint: 0x9a948a, trim: 0xd8d0c2, paint: 0x121212, awning: ['#1a1a1a', '#c9a54a'], board: '#0b0b0b', spill: 0x5a4a28, chimney: true },
  TOYS: { wall: 'brick2', trim: 0xe8e0d0, paint: 0x1d2a50, awning: ['#b8322a', '#efe6d6'], planters: true, spill: 0x4a3a5a },
  COMICS: { wall: 'brick', tint: 0xd8c8c0, trim: 0xd8d0c2, paint: 0x1f2833, awning: ['#b8902a', '#1d2433'], spill: 0x5a4a28 },
  DONUTS: { wall: 'plaster', tint: 0xd0a884, trim: 0xece2d2, paint: 0x4a2416, awning: ['#c2662a', '#efe2cc'], planters: true, spill: 0x6a4020 },
  VINYL: { wall: 'brick2', upperWall: 'slate', trim: 0xd0c8d8, paint: 0x1a1424, awning: ['#3a2a6a', '#d8d0e8'], spill: 0x3a2a5a },
  GADGETS: { wall: 'plaster', tint: 0x9aa6b4, upperWall: 'slate', trim: 0xd8dee4, paint: 0x101a26, awning: ['#24486e', '#d8e0e8'], spill: 0x2a3a5a },
  default: { wall: 'brick', trim: 0xd8d0c2, paint: 0x1f2833, awning: ['#2a2a2a', '#d8d8d8'] },
};

const LAMP_POOL = (() => { let geo; return () => (geo ??= new THREE.PlaneGeometry(4.2, 4.2)); })();
let zebraMat = null;
const ZEBRA = () => (zebraMat ??= LITE ? new THREE.MeshLambertMaterial({ color: 0x8a8a84 }) : new THREE.MeshStandardMaterial({ color: 0x929288, roughness: 0.75 }));

// unsichtbares Hindernis (Kasten) – für Dinge, deren Form zu verwinkelt für einen Kasten ist
function blocker(parent, solid, x, z, w, d, h = 2) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d));
  m.position.set(x, h / 2, z);
  parent.add(m);
  solid(m);
  m.removeFromParent();
  m.geometry.dispose();
}

// Tapete innen
// Raumfarben heller + wärmer mischen (so wirkt der Laden beleuchtet)
const WARM = [0xe6, 0xd6, 0xbc];
const roomColor = (hex, k) => {
  const n = parseInt(String(hex).replace('#', ''), 16);
  const c = [n >> 16 & 255, n >> 8 & 255, n & 255].map((v, i) => Math.round(v + (WARM[i] - v) * k));
  return `rgb(${c.join(',')})`;
};
// Speisekarte an der Rückwand
function menuTex(shop) {
  return canvasTex(512, 320, (g, w, h) => {
    g.fillStyle = '#0b0a12';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = shop.sign; g.lineWidth = 4;
    g.shadowColor = shop.sign; g.shadowBlur = 20;
    g.strokeRect(10, 10, w - 20, h - 20);
    g.shadowBlur = 0;
    g.textAlign = 'center';
    neonText(g, shop.name, w / 2, 52, 30, shop.sign, 14);
    g.font = '700 28px Rajdhani, sans-serif';
    const list = shop.items.length > 5 ? [...shop.items.slice(0, 4), { name: `+${shop.items.length - 4} MORE...`, price: -1 }] : shop.items;
    list.forEach((it, i) => {
      const y = 110 + i * 46;
      if (it.price < 0) { g.textAlign = 'left'; g.fillStyle = '#9ad'; g.fillText(it.name, 30, y); return; }
      g.textAlign = 'left'; g.fillStyle = '#fff';
      g.fillText(it.name, 30, y);
      g.textAlign = 'right'; g.fillStyle = it.price ? '#ffd23f' : '#2dffc4';
      g.fillText(it.price ? `${it.price} C` : 'FREE', w - 30, y);
    });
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
  else if (cfg.hat) outfit.hat = { look: cfg.hat, color: cfg.hat === 'cap' ? (cfg.shirt === '#ffffff' ? '#d8282a' : cfg.shirt) : cfg.hat === 'beanie' ? '#ff4fa3' : cfg.hat === 'headphones' ? '#8a3dff' : '#16161c' };
  dressAvatar(person, outfit);
  person.position.set(0, 0, z);
  person.userData.bakeable = true;          // Verkäufer bewegt sich nie → darf verklebt werden
  parent.add(person);
  return person;
}

// ----------------------------------------------------------------------
//  Ein Laden zum Reingehen. Vorderseite bei z = front, schaut nach -z (zur Arcade).
//  Innen: Karo-Boden, Tapete, Regale links + rechts, Theke mit Verkäufer, Speisekarte.
// ----------------------------------------------------------------------
function buildShop(scene, solid, shop, fx, fz, nx, nz) {
  const D = SHOP_DEPTH, w = shop.w, h = shop.h, t = 0.2;
  // (fx, fz) = Mitte der Vorderseite, (nx, nz) = wohin die Tür zeigt (immer genau eine Himmelsrichtung)
  const rot = Math.atan2(nx, nz);
  const cx = fx - nx * D / 2, cz0 = fz - nz * D / 2;
  const g = group(scene, cx, cz0, rot);
  const cos = Math.cos(rot), sin = Math.sin(rot);
  // lokale Koordinaten -> Welt
  const toWorld = (lx, lz) => ({ x: cx + lx * cos + lz * sin, z: cz0 - lx * sin + lz * cos });

  // Look von außen (Backstein, Putz, Farben) – siehe STYLE oben
  const st = STYLE[shop.name] || STYLE.default;
  const floors = Math.max(1, Math.round((h - GROUND_H) / 3.3));
  const fh = 3.15 + (shop.name.length % 3) * 0.15;
  const H = GROUND_H + floors * fh;                     // so hoch wird das Haus wirklich
  const outside = surf(st.wall, st.tint);
  // innen: verputzte Wände in einer warmen Ladenfarbe (gleiche gemalten Oberflächen wie draußen)
  const roomTint = roomColor(shop.wall, 0.74);
  const inside = roomMat('plaster', roomTint);
  const plain = inside;
  const wall = (size, pos, innerFace, inMat = inside, collide = true) => {
    const mats = Array(6).fill(outside);
    mats[innerFace] = inMat;
    const geo = new THREE.BoxGeometry(...size);
    geo.translate(...pos);
    worldUV(geo, TX_S[st.wall] ?? 1);
    geo.translate(-pos[0], -pos[1], -pos[2]);
    const m = new THREE.Mesh(geo, mats);
    m.position.set(...pos);
    g.add(m);
    if (collide) solid(m);
    return m;
  };
  // Seiten eines Kastens: +x, -x, +y, -y, +z, -z
  wall([w, H, t], [0, H / 2, -D / 2 + t / 2], 4);                         // hinten
  wall([t, H, D], [-w / 2 + t / 2, H / 2, 0], 0);                         // links
  wall([t, H, D], [w / 2 - t / 2, H / 2, 0], 1);                          // rechts
  // vorne: oben Mauer (hinter den Fenstern), unten Schaufenster + offene Tür (kommt mit der Fassade)
  wall([w, H - GROUND_H, t], [0, GROUND_H + (H - GROUND_H) / 2, D / 2 - t / 2], 5, plain, false);   // oben: kein Hindernis (man läuft ja unten durch)
  // Seitenwände außen: Fenster in den oberen Stockwerken + Gesims-Bänder (sonst wären sie kahl)
  const rows = Array.from({ length: floors }, (_, f) => GROUND_H + f * fh + 0.9);
  for (const side of ['+x', '-x']) dressWall(g, side, w / 2, D / 2 - 0.3, { rows, course: GROUND_H + 0.02, cornice: H - 0.25, trim: st.trim, lit: 0.4 });
  // Decke innen
  const ceil = new THREE.Mesh(worldUV(new THREE.PlaneGeometry(w - 2 * t, D - t), ROOM_UV.plaster), roomMat('plaster', roomColor(shop.wall, 0.93)));
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set(0, CEIL, t / 2);
  g.add(ceil);
  // runde Deckenlampen (2 × 3) mit weichem Schein darunter auf dem Boden
  const lampMat = basic(0xfff4e0);
  const poolMat = LAMP.poolMat();
  for (const lx of [-w / 4, w / 4]) for (const lz of [-D / 2 + 2.3, 0, D / 2 - 2]) {
    cyl(g, 0.26, 0.26, 0.04, lampMat, [lx, CEIL - 0.02, lz], 16);
    cyl(g, 0.31, 0.31, 0.03, basic(0x2a2622), [lx, CEIL - 0.005, lz], 16);
    const pool = new THREE.Mesh(LAMP_POOL(), poolMat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(lx, 0.02, lz);
    g.add(pool);
  }
  // Boden
  // Boden: Essens-Läden haben Fliesen, alle anderen Holzdielen
  const food = ['pizza', 'diner', 'ice', 'donuts'].includes(shop.goods);
  const fKind = food ? 'tiles' : 'planks';
  const floorMat = food ? roomMat('tiles', 0xffffff, roomColor(shop.floor[0], 0.35), roomColor(shop.floor[1], 0.75)) : roomMat('planks', 0xf0e4d8);
  const floor = new THREE.Mesh(worldUV(new THREE.PlaneGeometry(w - 2 * t, D - t), ROOM_UV[fKind]), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0.012, t / 2);
  g.add(floor);

  // Fassade: echte 3D-Teile (townlook.js), steht 0,3 m vor der Mauer
  const FZ = D / 2 + 0.3;
  const fac = shopFacade({
    ...st, w, d: D + 0.3, floors, fh, doorW: DOOR_W, doorH: DOOR_H,
    name: shop.name, sign: st.signColor || shop.sign,
  });
  fac.position.z = FZ;
  g.add(fac);
  // Hindernisse vorne (Pilaster, Schaufenster, Pflanzkübel) – unsichtbare Kästen
  for (const b of fac.userData.boxes) blocker(g, solid, b.x, FZ + (b.z0 + b.z1) / 2, b.w, b.z1 - b.z0);
  const glow = glowSprite(shop.sign, 4.2, 0.22);
  glow.position.set(0, 3.72, FZ + 0.45);
  g.add(glow);

  // --- innen ---
  // Holzvertäfelung unten an den Wänden, Leiste darüber, Sockel und Stuck unter der Decke
  const panelC = new THREE.Color(0xf2dcc4).lerp(new THREE.Color(shop.trim), 0.15);
  const innerW = w - 2 * t, innerD = D - t;
  const wainscot = (len, x, z, rotY) => {
    tbox(g, [len, 1.0, 0.04], 'wood', panelC, [x, 0.5, z], rotY);
    tbox(g, [len, 0.05, 0.07], 'wood', 0xd8bc9c, [x, 1.02, z], rotY);
    tbox(g, [len, 0.12, 0.06], 'wood', 0x9a7a60, [x, 0.06, z], rotY);
    tbox(g, [len, 0.1, 0.1], 'plaster', 0xf4ece0, [x, CEIL - 0.05, z], rotY);
  };
  wainscot(innerW, 0, -D / 2 + t + 0.02, 0);
  wainscot(innerD, -w / 2 + t + 0.02, t / 2, Math.PI / 2);
  wainscot(innerD, w / 2 - t - 0.02, t / 2, Math.PI / 2);
  // Regale an den Seiten
  // offene Regale mit echten 3D-Waren (gleiche Modelle wie im Schau-Regal)
  const frameMat = roomMat('wood', 0xffe2c4);           // Holzregale
  const ledMat = basic(0xffe6bc);                       // warmes Licht unter den Böden
  const goods = shop.items.filter((it) => it.effect !== 'job');
  for (const s of [-1, 1]) {
    const sx = s * (w / 2 - t - 0.25);
    const rack = group(g, sx, 0.9, -s * Math.PI / 2);      // Vorderseite zeigt in den Raum
    box(rack, [3.4, 2.1, 0.04], frameMat, [0, 1.05, -0.23]);                 // Rückwand
    for (const x of [-1.7, 1.7]) box(rack, [0.05, 2.1, 0.5], frameMat, [x, 1.05, 0]);
    [0.35, 1.0, 1.65].forEach((y, row) => {
      box(rack, [3.4, 0.04, 0.48], frameMat, [0, y, 0]);
      box(rack, [3.3, 0.015, 0.015], ledMat, [0, y + 0.03, 0.23]);          // Lichtleiste
      for (let i = 0; i < 4; i++) {
        const it = goods[(i + row * 2 + (s > 0 ? 1 : 0)) % goods.length];
        if (!it) continue;
        const m = itemModel(it);
        m.scale.setScalar(it.effect === 'wear' && it.slot === 'top' ? 0.9 : 1.35);
        m.position.set(-1.25 + i * 0.83, y + 0.02, 0);
        rack.add(m);
      }
    });
    solid(rack);
  }
  // Theke
  const cz = -D / 2 + 2.3;
  const cw = Math.min(w - 2.4, 5);
  // Theke: Holz mit Steinplatte und Messingleiste
  const counter = tbox(g, [cw, 1.02, 0.7], 'wood', 0xe8c8a8, [0, 0.51, cz]);
  solid(counter);
  for (let i = 0; i < Math.floor(cw / 0.9); i++) tbox(g, [0.7, 0.62, 0.02], 'wood', 0xc8a07c, [-cw / 2 + 0.45 + i * 0.9 + (cw % 0.9) / 2, 0.55, cz + 0.36]);
  tbox(g, [cw + 0.12, 0.06, 0.82], 'stone', 0xd8d2c8, [0, 1.05, cz]);
  box(g, [cw, 0.03, 0.02], basic(0xc9a54a), [0, 0.15, cz + 0.36]);
  // Kasse
  box(g, [0.4, 0.25, 0.3], basic(0x2a2a33), [cw / 2 - 0.5, 1.24, cz]);
  box(g, [0.3, 0.12, 0.02], basic(0x2dffc4), [cw / 2 - 0.5, 1.3, cz + 0.16]);
  shopkeeper(g, shop.keeper, -D / 2 + 1.65);
  // Speisekarte
  plane(g, menuTex(shop), 3.0, 1.875, [0, 2.35, -D / 2 + t + 0.01]);
  // Ess-Ecke in Läden mit Essen
  if (['pizza', 'diner', 'ice', 'donuts'].includes(shop.goods)) {
    for (const s of [-1, 1]) {
      const tx = s * (w / 2 - 1.9);
      const table = group(g, tx, -0.9);
      cyl(table, 0.45, 0.45, 0.05, roomMat('wood', 0xf4d8b8), [0, 0.75, 0], 24);
      cyl(table, 0.05, 0.05, 0.75, MAT.metal, [0, 0.37, 0], 8);
      cyl(table, 0.25, 0.28, 0.03, MAT.metal, [0, 0.015, 0], 16);
      for (const dz of [-0.6, 0.6]) {
        cyl(table, 0.18, 0.18, 0.07, basic(0x6a2420), [0, 0.5, dz], 14);
        cyl(table, 0.03, 0.03, 0.47, MAT.metal, [0, 0.235, dz], 6);
      }
      solid(table);
    }
  }

  // Klamottenladen: Puppe mit DEINEM Outfit auf einem Podest + Spiegel
  let mannequin = null;
  if (shop.goods === 'clothes' || shop.goods === 'suits') {
    const px = w / 2 - 1.6, pz = -1.2;
    const pod = cyl(g, 0.55, 0.6, 0.25, roomMat('wood', 0xe8c8a8), [px, 0.125, pz], 20);
    solid(pod);
    cyl(g, 0.56, 0.56, 0.03, basic(0xc9a54a), [px, 0.25, pz], 20);
    mannequin = buildAvatar();
    mannequin.position.set(px, 0.25, pz);
    mannequin.rotation.y = -0.6;
    g.add(mannequin);
    plane(g, neonSignTex('YOUR LOOK', shop.sign, 512, 128, 64), 1.6, 0.4, [px, 2.45, pz]);
    // Spiegel auf der anderen Seite
    const mx = -w / 2 + t + 0.03;
    box(g, [0.06, 2.1, 1.1], roomMat('wood', 0xd0a880), [mx, 1.25, -1.6]);
    const mirror = plane(g, canvasTex(64, 128, (c, cw, ch) => {
      const grd = c.createLinearGradient(0, 0, cw, ch);
      grd.addColorStop(0, '#cfe3f0'); grd.addColorStop(0.5, '#8fb0c8'); grd.addColorStop(1, '#d9ecf7');
      c.fillStyle = grd; c.fillRect(0, 0, cw, ch);
      c.fillStyle = 'rgba(255,255,255,0.5)'; c.fillRect(8, 0, 6, ch); c.fillRect(20, 0, 3, ch);
    }), 0.95, 1.95, [mx + 0.04, 1.25, -1.6], Math.PI / 2);
    mirror.renderOrder = 1;
  }

  return {
    room: { ...toWorld(0, 0), hw: (nx ? D : w) / 2, hd: (nx ? w : D) / 2 },   // Innenraum (für das Ladenlicht)
    counter: { ...toWorld(0, cz + 0.55), nx, nz },       // hier steht man zum Einkaufen
    door: toWorld(0, D / 2 + 1.0),                            // vor der Tür (Lieferziel)
    inside: [toWorld(-w / 2 + 1.6, 3.2), toWorld(w / 2 - 1.6, 3.2)],   // Münz-Plätze drinnen
    mannequin,
  };
}

// Bowling-Halle links neben der Arcade (Vorderseite zeigt nach +z)
function buildBowling(scene, solid, x, front) {
  const w = 13, h = 7.5, depth = 16;
  const g = group(scene, x, front - depth / 2);
  // Mauer aus dunklem Backstein (townlook.js), vorne eine große erleuchtete Glasfront mit Bahnen
  const geo = new THREE.BoxGeometry(w, h, depth);
  geo.translate(0, h / 2, 0);
  worldUV(geo, 1);
  const body = new THREE.Mesh(geo, surf('brick2', 0x8a8aa0));
  g.add(body);
  solid(body);
  const tex = canvasTex(12 * 48, 3.4 * 48, (c, W, H) => {
    c.fillStyle = '#ffe2a8'; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 8; i++) {
      c.fillStyle = i % 2 ? '#d9a35a' : '#c98f45';
      c.fillRect(6 + i * (W - 12) / 8, 10, (W - 12) / 8 - 6, H - 10);
    }
    c.fillStyle = '#fff';
    for (let i = 0; i < 16; i++) { c.beginPath(); c.arc(30 + i * 34, H - 40, 6, 0, Math.PI * 2); c.fill(); }
    c.fillStyle = '#2a2238'; c.fillRect(W / 2 - 40, H - 140, 80, 140);
    const v = c.createLinearGradient(0, 0, 0, H); v.addColorStop(0, 'rgba(0,0,0,0.35)'); v.addColorStop(0.4, 'rgba(0,0,0,0)');
    c.fillStyle = v; c.fillRect(0, 0, W, H);
  });
  plane(g, tex, w - 1.2, 3.4, [0, 1.7, depth / 2 + 0.02]);
  const paint = new THREE.MeshLambertMaterial({ color: 0x1a1a22 });
  for (const sx of [-1, 1]) box(g, [0.25, 3.6, 0.2], paint, [sx * (w / 2 - 0.6), 1.8, depth / 2 + 0.08]);
  box(g, [w - 0.9, 0.25, 0.25], paint, [0, 3.5, depth / 2 + 0.1]);
  for (let i = 1; i < 6; i++) box(g, [0.08, 3.3, 0.1], paint, [-(w - 1.2) / 2 + i * (w - 1.2) / 6, 1.7, depth / 2 + 0.06]);
  const trim = surf('stone', 0xd8d0c2);
  for (const side of ['+x', '-x', '-z']) dressWall(g, side, w / 2, depth / 2, { rows: [4.3], wh: 1.8, ww: 1.4, gap: 3.2, course: 0.5, lit: 0.15 });
  box(g, [w + 0.3, 0.35, depth + 0.3], trim, [0, h + 0.17, 0]);
  box(g, [w + 0.15, 0.25, 0.4], trim, [0, 3.75, depth / 2 + 0.1]);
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
  const trim = surf('stone', 0xd8d0c2);
  const w = 7, h = 5, d = 7, t = 0.2;
  const side = surf('plaster', new THREE.Color(color).getHex());     // Putz in der Hausfarbe (townlook.js)
  let door = null;
  if (!open) {
    const geo = new THREE.BoxGeometry(w, h, d);
    geo.translate(0, h / 2, 0);
    worldUV(geo, 0.35);
    const body = new THREE.Mesh(geo, side);
    g.add(body);
    solid(body);
    // Haustür aus Holz (zu)
    const leaf = box(g, [HOME_DOOR.w, HOME_DOOR.h, 0.08], MAT.wood, [0, HOME_DOOR.h / 2, d / 2 + 0.02]);
    box(leaf, [0.08, 0.08, 0.06], basic(0xffd23f), [0.5, 0, 0.06]);
  } else {
    // hohle Wände, innen helle Tapete
    const wallIn = roomMat('plaster', 0xf2e6d2);
    const wall = (size, pos, innerFace) => {
      const mats = Array(6).fill(side);
      mats[innerFace] = wallIn;
      const geo = new THREE.BoxGeometry(...size);
      geo.translate(...pos); worldUV(geo, 0.35); geo.translate(-pos[0], -pos[1], -pos[2]);
      const m = new THREE.Mesh(geo, mats);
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
    doorMesh.userData.dynamic = true;
    door = { mesh: doorMesh, box: new THREE.Box3().setFromObject(doorMesh) };
  }
  // Fenster mit Rahmen, Sims und Sturz; Türrahmen; Dach aus Schiefer
  for (const sx of [-2, 2]) {
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.4), MAT.lit);
    pane.position.set(sx, 3.0, d / 2 + 0.02);
    g.add(pane);
    for (const [bw, bh, px, py] of [[1.5, 0.1, 0, 0.75], [1.5, 0.1, 0, -0.75], [0.1, 1.5, -0.7, 0], [0.1, 1.5, 0.7, 0], [1.3, 0.06, 0, 0.1], [0.05, 1.4, 0, 0]]) {
      box(g, [bw, bh, 0.1], MAT.frame, [sx + px, 3.0 + py, d / 2 + 0.05]);
    }
    box(g, [1.8, 0.1, 0.28], trim, [sx, 2.2, d / 2 + 0.12]);
    box(g, [1.7, 0.18, 0.14], trim, [sx, 3.88, d / 2 + 0.07]);
  }
  // Fenster auch an den Seiten und hinten
  for (const side of ['+x', '-x', '-z']) dressWall(g, side, w / 2, d / 2, { rows: [2.3], wh: 1.4, ww: 1.3, gap: 2.8, course: 1.0, lit: 0.5 });
  for (const sx of [-1, 1]) box(g, [0.12, HOME_DOOR.h + 0.1, 0.16], MAT.frame, [sx * (HOME_DOOR.w / 2 + 0.06), (HOME_DOOR.h + 0.1) / 2, d / 2 + 0.06]);
  box(g, [HOME_DOOR.w + 0.36, 0.14, 0.2], MAT.frame, [0, HOME_DOOR.h + 0.12, d / 2 + 0.07]);
  box(g, [HOME_DOOR.w + 0.8, 0.12, 0.8], trim, [0, 0.06, d / 2 + 0.4]);          // Stufe
  box(g, [w + 0.3, 0.22, d + 0.3], trim, [0, h + 0.05, 0]);                      // Gesims
  const rg = new THREE.ConeGeometry(5.4, 2.6, 4);
  rg.rotateY(Math.PI / 4);
  rg.translate(0, h + 1.45, 0);
  worldUV(rg, 1.2);
  g.add(new THREE.Mesh(rg, surf('slate', 0xb8bcc4)));
  plane(g, neonSignTex(String(number), '#ffc23d', 256, 128, 80), 0.8, 0.4, [1.2, 2.75, d / 2 + 0.05]);
  const lampS = glowSprite(0xffd27a, 1.6, 0.8);
  lampS.position.set(-1.2, 2.6, d / 2 + 0.2);
  g.add(lampS);
  return { door: { x, z: z + d / 2 + 1.0 }, x, z, w, d, h, homeDoor: door };
}

// Weiche Licht-Bilder (einmal gebaut, von allen Laternen + Türen benutzt).
// "Additiv" = wird auf das Bild draufgerechnet, Schwarz = kein Licht → weiche Ränder ohne Kante.
const once = (fn) => { let v; return () => (v ??= fn()); };
const softDisc = once(() => canvasTex(128, 128, (g, w, h) => {
  const grd = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  grd.addColorStop(0, '#ffffff'); grd.addColorStop(0.35, '#a0a0a0'); grd.addColorStop(0.7, '#2a2a2a'); grd.addColorStop(1, '#000000');
  g.fillStyle = grd; g.fillRect(0, 0, w, h);
}));
const softBeam = once(() => canvasTex(8, 128, (g, w, h) => {
  const grd = g.createLinearGradient(0, 0, 0, h);
  grd.addColorStop(0, '#ffffff'); grd.addColorStop(0.3, '#6a6a6a'); grd.addColorStop(0.75, '#141414'); grd.addColorStop(1, '#000000');
  g.fillStyle = grd; g.fillRect(0, 0, w, h);
}));
const glowMat = (color, map) => new THREE.MeshBasicMaterial({
  color, map, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true,
});
const LAMP = {
  coneGeo: once(() => new THREE.ConeGeometry(1.7, 4.7, 20, 1, true)),
  coneMat: once(() => glowMat(0x2c2414, softBeam())),
  spotGeo: once(() => new THREE.PlaneGeometry(5.6, 5.6)),
  spotMat: once(() => glowMat(0x7a5c30, softDisc())),
  doorMat: once(() => glowMat(0x4a3a22, softDisc())),
  poolMat: once(() => glowMat(0x4a3a24, softDisc())),
};

// Laterne (townlook.js). armDir gibt es nicht mehr – die Laterne hängt jetzt oben am Mast.
function lamp(scene, solid, x, z) {
  lampPost(scene, x, z);
  blocker(scene, solid, x, z, 0.45, 0.45, 4.6);   // dünner Mast: hält dich auf, aber nicht die Kamera
  const glow = glowSprite(0xffd9a0, 2.4, 0.75);
  glow.position.set(x, 4.4, z);
  scene.add(glow);
}

// Baum mit Ästen und Blättern, Eisenzaun ums Beet (der Zaun ist das Hindernis)
function tree(scene, solid, x, z, s = 1, fence = 0.95) {
  tree3d(scene, x, z, s, fence);
  // nur so hoch wie der Zaun – sonst stößt die Kamera an eine unsichtbare 2-m-Kiste
  blocker(scene, solid, x, z, fence ? fence * 2 : 0.5, fence ? fence * 2 : 0.5, fence ? 0.5 : 3);
}

function bench(scene, solid, x, z, rot) {
  solid(bench3d(scene, x, z, rot));
}

function planter(scene, solid, x, z) {
  planterBox(scene, x, z);
  blocker(scene, solid, x, z, 0.95, 0.95, 0.7);
}

// ======================================================================
//  Alles draußen bauen
// ======================================================================
export function buildTown(scene, solid, { FACADE, STREET_Z, HALL_HALF }) {
  const spots = [];
  const targets = [];        // Lieferziele für den Pizza-Job: { name, x, z }
  const coinSpots = [];      // hier liegen Münzen
  const mannequins = [];     // Puppen in THREADS + SUITS (tragen dein Outfit)
  const rooms = [];          // Innenräume der Läden
  const buildings = [];      // für die Karte
  const farWalk = STREET_Z + 4.5;
  const shopFront = STREET_Z + 5.6;

  // --- Läden rund um einen kleinen Platz gegenüber der Arcade ---
  // hinten am Platz: DINER (genau gegenüber der Arcade-Tür) mit zwei Nachbarn,
  // links + rechts je zwei Läden, die zum Platz schauen, und drei Läden an der Straße daneben.
  const PW = 32, PD = 22;                              // Platz: Breite (x) und Tiefe (z)
  const plazaBack = shopFront + PD;
  const byName = Object.fromEntries(SHOPS.map((sh) => [sh.name, sh]));
  const layout = [
    // [Laden, Vorderseite x, Vorderseite z, Blickrichtung x, z]
    ['PIZZA', -10.1, plazaBack, 0, -1], ['DINER', 0, plazaBack, 0, -1], ['ICE CREAM', 10.1, plazaBack, 0, -1],
    ['THREADS', -PW / 2, shopFront + 6, 1, 0], ['SUITS', -PW / 2, shopFront + 16.4, 1, 0],
    ['TOYS', PW / 2, shopFront + 6, -1, 0], ['COMICS', PW / 2, shopFront + 16.4, -1, 0],
    ['DONUTS', -31, shopFront, 0, -1], ['VINYL', -42, shopFront + 2.5, 0, -1],
    ['GADGETS', 31.5, shopFront + 1.2, 0, -1],
  ];
  for (const [name, fx, fz, nx, nz] of layout) {
    const shop = byName[name];
    if (!shop) continue;
    const info = buildShop(scene, solid, shop, fx, fz, nx, nz);
    spots.push({ id: 'shop', shop: shop.name, ...info.counter, label: `${shop.name} – einkaufen`, color: shop.sign, reach: 2.4 });
    targets.push({ name: shop.name, ...info.door });
    if (['THREADS', 'PIZZA', 'GADGETS', 'VINYL'].includes(name)) coinSpots.push(info.inside[0]);
    if (info.mannequin) mannequins.push(info.mannequin);
    rooms.push(info.room);
    const side = nx !== 0;
    buildings.push({ name: shop.name, x: fx - nx * SHOP_DEPTH / 2, z: fz - nz * SHOP_DEPTH / 2, w: side ? SHOP_DEPTH : shop.w, d: side ? shop.w : SHOP_DEPTH, color: shop.sign });
  }
  const fount = buildPlaza(scene, solid, shopFront, PW, PD);
  buildings.push({ name: '', x: 0, z: shopFront + PD / 2, w: PW, d: PD, color: '#3a3550', flat: true });
  coinSpots.push({ x: -6, z: shopFront + PD / 2 + 4 }, { x: 9, z: shopFront + 5 });

  // --- Nachbarn ---
  const bowl = buildBowling(scene, solid, -(HALL_HALF + 9.5), FACADE - 1);
  targets.push({ name: 'BOWLING', ...bowl.door });
  buildParking(scene, solid, HALL_HALF + 2.5, FACADE);
  targets.push({ name: 'PARKING LOT', x: HALL_HALF + 15, z: FACADE + 3 });
  const h7 = buildHouse(scene, solid, -35, FACADE - 2, '#c98b6b', 7, true);     // deine Wohnung
  const h12 = buildHouse(scene, solid, 41, FACADE - 2, '#7b9ec9', 12);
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
    const s = new THREE.Mesh(new THREE.PlaneGeometry(3, 0.55), ZEBRA());
    s.rotation.x = -Math.PI / 2;
    s.position.set(0, 0.006, STREET_Z - 2.9 + i * 1.15);
    scene.add(s);
  }

  // --- Laternen auf beiden Gehwegen (auch bis zu den Wohnhäusern) ---
  for (const lx of [-52, -38, -24, -10, 10, 24, 38, 52]) lamp(scene, solid, lx, STREET_Z - 4.2, 1);
  for (const lx of [-48, -36.5, -26, -12, 12, 26, 37, 52]) lamp(scene, solid, lx, STREET_Z + 4.2, -1);   // nicht vor Ladentüren

  // --- Bäume, Bänke, Kübel ---
  for (const tx of [-6.5, 6.5, -16, 16, -26, 30]) tree(scene, solid, tx, STREET_Z - 6.2, tx % 2 ? 1.05 : 0.95, 0.85);
  for (const tx of [-44, -29, 44, 36, -62, 62]) tree(scene, solid, tx, STREET_Z - 6.2, 1.1, 0.85);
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
    [-19.9, FACADE + 2.5], [HALL_HALF + 14, FACADE - 9, 5], [-35, FACADE + 4], [47, farWalk, 5],
  ]) coinSpots.push({ x: cx, z: cz, value: v || 1 });

  finishLeaves(scene);                     // alle Blätter, je Gegend ein Teil
  // EINE echte Lampe für alle Läden: sie springt in den Laden, in dem du gerade bist
  // (immer gleich viele Lichter = kein Ruckeln, und es kostet fast nichts)
  const shopLight = new THREE.PointLight(0xffe2b8, 0, 11, 1.6);
  shopLight.position.set(0, -50, 0);
  scene.add(shopLight);
  let room = null;
  const update = (t, player) => {
    fount.update(t);
    if (!player) return;
    const r = rooms.find((q) => Math.abs(player.x - q.x) < q.hw + 0.8 && Math.abs(player.z - q.z) < q.hd + 0.8);
    if (r && r !== room) { shopLight.position.set(r.x, CEIL - 0.5, r.z); shopLight.intensity = 0; }
    room = r || room;
    const want = r ? 9 : 0;
    shopLight.intensity += (want - shopLight.intensity) * 0.12;
  };
  const inRoom = (p) => rooms.some((q) => Math.abs(p.x - q.x) < q.hw && Math.abs(p.z - q.z) < q.hd);
  return { spots, targets, coinSpots, mannequins, buildings, home: h7, update, shopLight, inRoom };
}

// Der Platz: helle Steinplatten mit Randstein, Stein-Brunnen in der Mitte, Bäume, Bänke, Laternen, Poller
function buildPlaza(scene, solid, z0, W, D) {
  const pg = new THREE.PlaneGeometry(W, D);
  pg.rotateX(-Math.PI / 2);
  pg.translate(0, 0.006, z0 + D / 2);
  worldUV(pg, GROUND.flagS);
  const plaza = new THREE.Mesh(pg, GROUND.flag);
  plaza.renderOrder = 1;                  // nach allem anderen malen (spart Arbeit, siehe world.js)
  scene.add(plaza);
  // Randstein ringsum (flach, man läuft drüber)
  const edges = [];
  for (const [w, d, x, z] of [[W + 0.3, 0.3, 0, z0], [W + 0.3, 0.3, 0, z0 + D], [0.3, D, -W / 2, z0 + D / 2], [0.3, D, W / 2, z0 + D / 2]]) {
    const e = new THREE.BoxGeometry(w, 0.05, d);
    e.translate(x, 0.02, z);
    worldUV(e, GROUND.stoneS);
    edges.push(e);
  }
  scene.add(new THREE.Mesh(mergeAll(edges), GROUND.curb));

  const cz = z0 + D / 2 + 1;
  const K = 0.74;                                      // Brunnen etwas kleiner als im Entwurf
  const f = fountain(scene, 0, cz, K);
  const r = 4.26 * K;                                  // Außenrand
  // rund: drei flache Kästen fürs Becken (so hoch wie der Rand) + einer für die Säule in der Mitte
  blocker(scene, solid, 0, cz, 2 * r, 2 * r * 0.55, 0.6);
  blocker(scene, solid, 0, cz, 2 * r * 0.55, 2 * r, 0.6);
  blocker(scene, solid, 0, cz, 2 * r * 0.85, 2 * r * 0.85, 0.6);
  blocker(scene, solid, 0, cz, 2 * 1.9 * K, 2 * 1.9 * K, 2.4);
  // Bänke um den Brunnen
  bench(scene, solid, -6.2, cz, Math.PI / 2);
  bench(scene, solid, 6.2, cz, -Math.PI / 2);
  // Bäume an den Ecken + Laternen
  for (const [x, z] of [[-11, z0 + 2.6], [11, z0 + 2.6], [-12.5, z0 + 11.2], [12.5, z0 + 11.2]]) {
    tree(scene, solid, x, z, 0.9, 1.0);
  }
  for (const [x, z] of [[-7.5, z0 + D - 3], [7.5, z0 + D - 3], [-7.5, z0 + 6], [7.5, z0 + 6]]) lamp(scene, solid, x, z);
  // Poller zur Straße hin (in der Mitte frei für den Zebrastreifen)
  for (const x of [-14, -11, -8, -5, 5, 8, 11, 14]) {
    bollard(scene, x, z0 + 0.45);
    blocker(scene, solid, x, z0 + 0.45, 0.3, 0.3, 0.9);
  }
  return f;
}
const mergeAll = (list) => { const m = list.map((g) => g.toNonIndexed()); return BufferGeometryUtils.mergeGeometries(m, false); };

// Parkplatz rechts neben der Arcade mit ein paar Autos
function buildParking(scene, solid, x0, front) {
  const W = 19, D = 20;
  const lg = new THREE.PlaneGeometry(W, D);
  lg.rotateX(-Math.PI / 2);
  lg.translate(x0 + W / 2, 0.003, front - D / 2 + 5);
  worldUV(lg, GROUND.asphS);
  const lot = new THREE.Mesh(lg, GROUND.asphalt);
  lot.renderOrder = 1;
  scene.add(lot);
  const lineMat = basic(0x8a8a98);
  const zBack = front - D + 5 + 0.5;
  for (let i = 0; i <= 6; i++) {
    const l = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 5), lineMat);
    l.rotation.x = -Math.PI / 2;
    l.position.set(x0 + 1.5 + i * 2.8, 0.006, zBack + 2.5);
    scene.add(l);
  }
  const colors = [CAR_COLORS[4], null, CAR_COLORS[2], CAR_COLORS[5], null, CAR_COLORS[3]];
  colors.forEach((c, i) => {
    if (c === null) return;
    const car = car3d(c);
    scene.add(car);
    car.position.set(x0 + 2.9 + i * 2.8, 0, zBack + 2.4);
    car.rotation.y = Math.PI / 2;
    solid(car);
  });
  const sign = group(scene, x0 + W - 1, front + 3.5);
  cyl(sign, 0.05, 0.05, 2.6, MAT.metal, [0, 1.3, 0], 8);
  box(sign, [0.8, 0.8, 0.04], MAT.metal, [0, 2.7, -0.01]);
  plane(sign, canvasTex(128, 128, (c, W, H) => {
    c.fillStyle = '#e8e8e8'; c.fillRect(0, 0, W, H);
    c.fillStyle = '#1f4fa8'; c.beginPath(); c.roundRect(6, 6, W - 12, H - 12, 10); c.fill();
    c.fillStyle = '#ffffff'; c.font = 'bold 92px Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('P', W / 2, H / 2 + 6);
  }), 0.76, 0.76, [0, 2.7, 0.02]);
  solid(sign);
}
