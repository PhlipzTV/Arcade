// Die Welt: helle Fläche draußen, Straße, das Arcade-Gebäude und die Einrichtung drinnen.
// Automaten selbst baut main.js – hier stehen nur ihre Stellplätze (MACHINE_SPOTS).

import * as THREE from 'three';

export const FONT = '"Press Start 2P", monospace';
export const NEON = {
  pink: 0xff2bd6, cyan: 0x00e5ff, purple: 0x7c4dff,
  yellow: 0xffe600, green: 0x39ff14, orange: 0xff8a00, red: 0xff3b3b,
};

// Halle (Innenmaße in Metern). Mitte der Halle = Punkt (0, 0).
export const HALL = { w: 20, d: 26, h: 6, wall: 0.4, doorW: 3.2, doorH: 3.4 };
const FRONT = HALL.d / 2;                      // Innenseite der Vorderwand
const FACADE = FRONT + HALL.wall;              // Außenseite der Vorderwand
export const SPAWN = { x: 0, z: FACADE + 7 };  // Startpunkt: draußen vor der Tür
export const WORLD_LIMIT = 90;                 // so weit kann man draußen laufen
const SKY = 0xf3f3f7;
const STREET_Z = FACADE + 14;                  // Mitte der Straße

// Gewinne an der Preis-Theke (Preis in Tickets) – auch für main.js
export const PRIZES = [
  { name: 'SUPER TEDDY', price: 500 },
  { name: 'ROBOT', price: 200 },
  { name: 'BOUNCY BALL', price: 80 },
  { name: 'ROCKET', price: 40 },
  { name: 'CANDY', price: 10 },
];

// Tanzfläche (Mitte vorne) und Jukebox daneben
const DANCE = { x: 0, z: 3.7, n: 5, tile: 0.8 };
const JUKEBOX = { x: DANCE.x + 2.75, z: DANCE.z };

// ----------------------------------------------------------------------
//  Stellplätze der Automaten (Reihenfolge = Reihenfolge in machines.js)
//  rot = Blickrichtung: 0 = zum Eingang, Math.PI = zur Rückwand
// ----------------------------------------------------------------------
const ISLAND = { x: -5.5, z: -6.5, r: 1.3 };
const islandSpot = (a) => ({
  x: ISLAND.x + Math.sin(a) * ISLAND.r,
  z: ISLAND.z + Math.cos(a) * ISLAND.r,
  rot: a,
});
const SECRET_SPOT = { x: HALL.w / 2 - 2.4, z: -HALL.d / 2 + 2.4, rot: -Math.PI / 4 };

export const MACHINE_SPOTS = [
  // Doppelreihe in der Mitte (Rücken an Rücken)
  { x: -0.75, z: -0.95, rot: 0 },
  { x: 0.75, z: -0.95, rot: 0 },
  { x: 0.75, z: -2.05, rot: Math.PI },
  { x: -0.75, z: -2.05, rot: Math.PI },
  // Insel um die Säule (der vierte Platz ist der Greifautomat)
  islandSpot(Math.PI / 2),
  islandSpot(Math.PI),
  islandSpot(-Math.PI / 2),
  // Geheimecke hinten rechts
  SECRET_SPOT,
  // Platz für später: Doppelreihe verlängern
  { x: -2.25, z: -0.95, rot: 0 },
  { x: 2.25, z: -0.95, rot: 0 },
  { x: 2.25, z: -2.05, rot: Math.PI },
  { x: -2.25, z: -2.05, rot: Math.PI },
];

// ======================================================================
//  Kleine Bau-Helfer
// ======================================================================
const std = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...opts });
const basic = (color) => new THREE.MeshBasicMaterial({ color });
const glassMat = () => new THREE.MeshStandardMaterial({
  color: 0xbfefff, roughness: 0.05, transparent: true, opacity: 0.16, depthWrite: false,
});

function box(parent, [w, h, d], mat, [x, y, z], rotY = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.rotation.y = rotY;
  parent.add(m);
  return m;
}
function cyl(parent, rTop, rBot, h, mat, [x, y, z], seg = 20) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, seg), mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
function ball(parent, r, mat, [x, y, z]) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
function group(parent, x, z, rotY = 0) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  parent.add(g);
  return g;
}

// Zeichenfläche -> Textur
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Leuchtschrift mit Glüh-Effekt
function neonText(g, text, x, y, size, color, glow = 30) {
  g.font = `${size}px ${FONT}`;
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
function neonSignTex(text, color, w = 1024, h = 256, size = 110) {
  return canvasTex(w, h, (g) => {
    g.textAlign = 'center';
    neonText(g, text, w / 2, h / 2 + 6, size, color);
  });
}

// Tafel mit Rahmen und mehreren Zeilen: lines = [[text, size, farbe, y], ...]
function boardTex(w, h, border, lines) {
  return canvasTex(w, h, (g) => {
    g.fillStyle = '#120a24';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = border;
    g.lineWidth = 8;
    g.shadowColor = border;
    g.shadowBlur = 24;
    g.strokeRect(14, 14, w - 28, h - 28);
    g.shadowBlur = 0;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const [text, size, color, y] of lines) {
      g.font = `${size}px ${FONT}`;
      g.fillStyle = color;
      g.fillText(text, w / 2, y);
    }
  });
}

// "TEDDY" + Pünktchen + "500" auf feste Länge (Pixelschrift ist gleich breit)
const row = (left, right, len = 20) => left + '.'.repeat(Math.max(1, len - left.length - right.length)) + right;

// flaches Bild an Wand/Boden
function plane(parent, tex, w, h, [x, y, z], rotY = 0) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true }),
  );
  m.position.set(x, y, z);
  m.rotation.y = rotY;
  parent.add(m);
  return m;
}

// Wände: Innen- und Außenseite (left/right/back/front) bekommen eigene Bilder
const WALL_IN = { left: [Math.PI / 2, -HALL.w / 2 + 0.03], right: [-Math.PI / 2, HALL.w / 2 - 0.03] };
function onWall(parent, side, tex, w, h, z, y) {
  const [rot, x] = WALL_IN[side];
  return plane(parent, tex, w, h, [x, y, z], rot);
}

// ======================================================================
//  Alles bauen
// ======================================================================
export function buildWorld(scene, renderer) {
  const colliders = [];   // Hindernisse (Kästen), durch die man nicht laufen kann
  const pulse = [];       // Leuchtschilder, die pulsieren
  const aniso = renderer.capabilities.getMaxAnisotropy();

  const solid = (obj) => {
    obj.updateMatrixWorld(true);
    colliders.push(new THREE.Box3().setFromObject(obj));
    return obj;
  };

  buildOutside(scene, aniso);
  buildHall(scene, aniso, pulse, solid);
  buildReception(scene, solid);
  buildPrizeCorner(scene, solid);
  buildTicketKiosk(scene, solid);
  buildIsland(scene, solid);
  buildAirHockey(scene, solid);
  buildLounge(scene, solid);
  buildSecretCorner(scene);
  buildWallDecor(scene);
  const openSign = scene.userData.openSign;
  const hallLights = scene.userData.lights;
  const dance = buildDanceFloor(scene);
  const jukebox = buildJukebox(scene, solid);
  const fame = buildHallOfFame(scene);
  const cars = buildCars(scene);

  // Dinge, mit denen man etwas machen kann (Position, Vorderseite, Text, Farbe)
  const R = -HALL.w / 2;
  const spots = [
    { id: 'bell', x: R + 2.4, z: FRONT - 4, nx: 1, nz: 0, label: 'Klingeln', color: '#00e5ff' },
    { id: 'snack', x: R + 0.45, z: FRONT - 8.6, nx: 1, nz: 0, label: 'Snack ziehen', color: '#ff8a00' },
    { id: 'drink', x: R + 0.45, z: FRONT - 7.4, nx: 1, nz: 0, label: 'Getränk ziehen', color: '#00e5ff' },
    { id: 'kiosk', x: 4.5, z: FRONT - 3.5, nx: -1, nz: 0, label: 'Tickets zählen', color: '#ff8a00' },
    { id: 'prizes', x: -R - 2.4, z: FRONT - 5, nx: -1, nz: 0, label: 'Tickets eintauschen', color: '#ff2bd6', reach: 3 },
    { id: 'claw', ...xz(islandSpot(0)), nx: 0, nz: 1, label: 'CLAW spielen', color: '#ff2bd6' },
    { id: 'hockey', x: 5.5, z: -6.5, label: 'AIR HOCKEY spielen', color: '#00e5ff' },
    { id: 'jukebox', x: JUKEBOX.x, z: JUKEBOX.z, nx: -1, nz: 0, label: 'Musik wechseln', color: '#ffe600' },
  ];

  // jedes Bild aufrufen: Lichter, Tanzfläche, Autos ...
  function update(t, dt, state) {
    dance.update(t, dt, state);
    jukebox.update(t, state);
    cars.update(dt);
    // das OPEN-Schild flackert ab und zu wie eine alte Neonröhre
    const flick = Math.sin(t * 13) > 0.97 || (Math.floor(t * 7) % 37 === 0);
    openSign.color.setScalar(flick ? 0.25 : 1);
    // Party: alle Lampen wechseln die Farbe im Takt
    hallLights.forEach((l, i) => {
      if (state.party) l.color.setHSL((t * 0.4 + i * 0.17) % 1, 1, 0.5);
      else l.color.copy(l.userData.base);
      l.intensity = state.party ? 30 + 30 * state.beat : 40;
    });
  }

  return { colliders, pulse, spots, update, fame, insideHall };
}

const xz = (p) => ({ x: p.x, z: p.z });

// steht man gerade drinnen?
export function insideHall(pos) {
  return Math.abs(pos.x) < HALL.w / 2 && Math.abs(pos.z) < HALL.d / 2;
}

// ======================================================================
//  Draußen: helle Fläche + Straße
// ======================================================================
function buildOutside(scene, aniso) {
  scene.background = new THREE.Color(SKY);
  scene.fog = new THREE.Fog(SKY, 35, 160);

  // Boden mit ganz feinem Raster, damit man beim Laufen merkt, dass man sich bewegt
  const gridTex = canvasTex(256, 256, (g) => {
    g.fillStyle = '#fbfbfd';
    g.fillRect(0, 0, 256, 256);
    g.fillStyle = '#e8e8f0';
    g.fillRect(0, 0, 256, 3);
    g.fillRect(0, 0, 3, 256);
  });
  gridTex.wrapS = gridTex.wrapT = THREE.RepeatWrapping;
  gridTex.repeat.set(100, 100);
  gridTex.anisotropy = aniso;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshBasicMaterial({ map: gridTex }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.02;
  scene.add(ground);

  // Straße
  const roadTex = canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = '#34343e';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#f2f2f2';
    g.fillRect(0, 12, w, 8);
    g.fillRect(0, h - 20, w, 8);
    g.fillStyle = '#ffd200';
    g.fillRect(0, h / 2 - 5, w / 2, 10);
  });
  roadTex.wrapS = THREE.RepeatWrapping;
  roadTex.repeat.set(40, 1);
  roadTex.anisotropy = aniso;
  const road = new THREE.Mesh(new THREE.PlaneGeometry(400, 7), new THREE.MeshBasicMaterial({ map: roadTex }));
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, 0, STREET_Z);
  scene.add(road);

  // Gehwege links und rechts der Straße
  for (const dz of [-4.5, 4.5]) {
    const walk = new THREE.Mesh(new THREE.PlaneGeometry(400, 2), basic(0xdedee6));
    walk.rotation.x = -Math.PI / 2;
    walk.position.set(0, -0.01, STREET_Z + dz);
    scene.add(walk);
  }

  // Teppich vom Gehweg bis zur Tür
  const mat = new THREE.Mesh(new THREE.PlaneGeometry(2.6, STREET_Z - 5.5 - FACADE), basic(0x5b0f4a));
  mat.rotation.x = -Math.PI / 2;
  mat.position.set(0, 0.004, (FACADE + STREET_Z - 5.5) / 2);
  scene.add(mat);
  for (const x of [-1.35, 1.35]) {
    const edge = new THREE.Mesh(new THREE.PlaneGeometry(0.06, STREET_Z - 5.5 - FACADE), basic(NEON.pink));
    edge.rotation.x = -Math.PI / 2;
    edge.position.set(x, 0.006, (FACADE + STREET_Z - 5.5) / 2);
    scene.add(edge);
  }

  // Licht über der Tür, damit die Fassade nicht ganz schwarz ist
  const doorLight = new THREE.PointLight(0xffd1f5, 18, 12, 2);
  doorLight.position.set(0, 5, FACADE + 2.5);
  scene.add(doorLight);
}

// ======================================================================
//  Die Halle: Boden, Wände mit Tür, Dach, Neon, Licht
// ======================================================================
function buildHall(scene, aniso, pulse, solid) {
  const { w, d, h, wall: t, doorW, doorH } = HALL;

  // Teppich
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(w, d),
    new THREE.MeshStandardMaterial({ map: carpetTexture(aniso), roughness: 0.95 }),
  );
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);

  // Wände: innen dunkel-lila, außen etwas heller
  const inMat = std(0x1a1030, { roughness: 0.85 });
  const outMat = std(0x2b1f4a, { roughness: 0.8, emissive: 0x150c28 });
  // Reihenfolge der Seiten eines Kastens: +x, -x, +y, -y, +z, -z
  const wallBox = (size, pos, innerSide) => {
    const mats = Array(6).fill(outMat);
    mats[innerSide] = inMat;
    const m = new THREE.Mesh(new THREE.BoxGeometry(...size), mats);
    m.position.set(...pos);
    scene.add(m);
    return m;
  };
  const sideW = w / 2 + t - doorW / 2;       // Breite der Wandstücke neben der Tür
  solid(wallBox([w + 2 * t, h, t], [0, h / 2, -d / 2 - t / 2], 4));           // hinten
  solid(wallBox([t, h, d], [-w / 2 - t / 2, h / 2, 0], 0));                   // links
  solid(wallBox([t, h, d], [w / 2 + t / 2, h / 2, 0], 1));                    // rechts
  solid(wallBox([sideW, h, t], [-(doorW / 2 + sideW / 2), h / 2, FRONT + t / 2], 5)); // vorne links
  solid(wallBox([sideW, h, t], [doorW / 2 + sideW / 2, h / 2, FRONT + t / 2], 5));    // vorne rechts
  wallBox([doorW, h - doorH, t], [0, (h + doorH) / 2, FRONT + t / 2], 5);             // über der Tür

  // Dach (Unterseite = Decke)
  const roofMats = Array(6).fill(outMat);
  roofMats[3] = std(0x0b0716, { roughness: 1 });
  const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 2 * t + 0.4, 0.3, d + 2 * t + 0.4), roofMats);
  roof.position.y = h + 0.15;
  scene.add(roof);

  // Neon-Leisten innen (oben und unten)
  const strip = (x, y, z, sx, sz, color) => box(scene, [sx, 0.06, sz], basic(color), [x, y, z]);
  const sideLen = w / 2 - doorW / 2;
  for (const y of [h - 0.3, 0.04]) {
    strip(0, y, -d / 2 + 0.03, w, 0.06, NEON.pink);
    strip(-w / 2 + 0.03, y, 0, 0.06, d, NEON.cyan);
    strip(w / 2 - 0.03, y, 0, 0.06, d, NEON.cyan);
    strip(-(doorW / 2 + sideLen / 2), y, d / 2 - 0.03, sideLen, 0.06, NEON.purple);
    strip(doorW / 2 + sideLen / 2, y, d / 2 - 0.03, sideLen, 0.06, NEON.purple);
  }

  // Neon außen: Kante oben, Ecken, Türrahmen
  const fz = FACADE + 0.04;
  box(scene, [w + 2 * t, 0.1, 0.08], basic(NEON.pink), [0, h - 0.1, fz]);
  for (const x of [-(w / 2 + t), w / 2 + t]) box(scene, [0.1, h, 0.1], basic(NEON.cyan), [x, h / 2, fz]);
  for (const x of [-(doorW / 2 + 0.05), doorW / 2 + 0.05]) {
    box(scene, [0.1, doorH, 0.1], basic(NEON.cyan), [x, doorH / 2, fz]);
  }
  box(scene, [doorW + 0.2, 0.1, 0.1], basic(NEON.cyan), [0, doorH, fz]);

  // Großes Schild über der Tür
  const outSign = plane(scene, facadeSignTex(), 10, 2.5, [0, h - 1.4, fz + 0.01]);
  pulse.push(outSign.material);
  // "OPEN"-Schild neben der Tür
  scene.userData.openSign = plane(scene, neonSignTex('OPEN', '#ff3b3b', 512, 256, 90), 1.6, 0.8, [3.4, 2.2, fz + 0.01]).material;

  // Schild innen an der Rückwand
  const inSign = plane(scene, neonSignTex('ARCADE', '#ff2bd6'), 10, 2.5, [0, h - 1.6, -d / 2 + 0.05]);
  pulse.push(inSign.material);

  // Neon-Rahmen an der Decke über der Doppelreihe
  const yC = h - 0.08;
  box(scene, [6, 0.06, 0.06], basic(NEON.pink), [0, yC, 0.1]);
  box(scene, [6, 0.06, 0.06], basic(NEON.pink), [0, yC, -3.1]);
  box(scene, [0.06, 0.06, 3.2], basic(NEON.pink), [-3, yC, -1.5]);
  box(scene, [0.06, 0.06, 3.2], basic(NEON.pink), [3, yC, -1.5]);

  // Licht
  scene.add(new THREE.AmbientLight(0x6a5acd, 0.55));
  const lights = [
    [-5.5, -7, NEON.pink], [5.5, -7, NEON.cyan],
    [-5, 3, NEON.cyan], [5, 3, NEON.pink],
    [0, -1.5, NEON.purple],
    [-7, FRONT - 4, 0xffc48a], [7, FRONT - 4, 0xffc48a],   // warmes Licht an Empfang und Preis-Theke
  ];
  scene.userData.lights = [];
  for (const [x, z, color] of lights) {
    const l = new THREE.PointLight(color, 40, 22, 2);
    l.position.set(x, h - 0.8, z);
    l.userData.base = new THREE.Color(color);
    scene.add(l);
    scene.userData.lights.push(l);
  }
}

function carpetTexture(aniso) {
  const tex = canvasTex(512, 512, (g) => {
    g.fillStyle = '#120a24';
    g.fillRect(0, 0, 512, 512);
    const cols = ['#ff2bd6', '#00e5ff', '#ffe600', '#39ff14', '#7c4dff'];
    g.lineWidth = 3;
    for (let i = 0; i < 140; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const s = 8 + Math.random() * 18;
      g.strokeStyle = cols[i % cols.length];
      g.beginPath();
      const kind = i % 3;
      if (kind === 0) {
        g.arc(x, y, s / 2, 0, Math.PI * 2);
      } else if (kind === 1) {
        g.moveTo(x, y - s / 2); g.lineTo(x + s / 2, y + s / 2); g.lineTo(x - s / 2, y + s / 2); g.closePath();
      } else {
        g.moveTo(x - s / 2, y); g.lineTo(x - s / 4, y - s / 3); g.lineTo(x, y);
        g.lineTo(x + s / 4, y - s / 3); g.lineTo(x + s / 2, y);
      }
      g.stroke();
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(HALL.w / 4, HALL.d / 4);
  tex.anisotropy = aniso;
  return tex;
}

function facadeSignTex() {
  return canvasTex(1024, 256, (g) => {
    g.textAlign = 'left';
    const x = (1024 - 7 * 120) / 2;            // "ARCADE." mittig (7 Zeichen à 120 px)
    neonText(g, 'the', x + 6, 48, 40, '#00e5ff', 24);
    neonText(g, 'ARCADE', x, 165, 120, '#ff2bd6', 40);
    neonText(g, '.', x + 6 * 120, 165, 120, '#00e5ff', 40);
  });
}

// ======================================================================
//  Empfang (vorne links) mit Preistafel
// ======================================================================
function buildReception(scene, solid) {
  const z = FRONT - 4;
  const g = group(scene, -HALL.w / 2 + 2.4, z);

  box(g, [0.8, 1.05, 5], std(0x241a38), [0, 0.525, 0]);
  box(g, [1.0, 0.06, 5.2], std(0xe9e4f5, { roughness: 0.25 }), [0.05, 1.08, 0]);
  box(g, [0.02, 0.05, 5], basic(NEON.pink), [0.41, 0.9, 0]);
  box(g, [0.02, 0.05, 5], basic(NEON.cyan), [0.41, 0.12, 0]);

  // Kasse mit grünem Display
  box(g, [0.45, 0.22, 0.4], std(0x111111), [-0.1, 1.22, -1.4]);
  box(g, [0.04, 0.18, 0.32], basic(0x1fae5a), [0.0, 1.43, -1.4]);
  // Münzschale mit Münzen
  const gold = std(0xd4a72c, { metalness: 0.7, roughness: 0.3 });
  cyl(g, 0.18, 0.13, 0.07, std(0x333344), [0.1, 1.15, 0.9]);
  for (let i = 0; i < 6; i++) {
    const c = cyl(g, 0.045, 0.045, 0.012, gold, [0.05 + (i % 3) * 0.05, 1.2 + i * 0.004, 0.84 + Math.floor(i / 3) * 0.1], 14);
    c.rotation.z = 0.2 * i;
  }
  // Klingel
  ball(g, 0.06, std(0xcccccc, { metalness: 0.8, roughness: 0.2 }), [0.25, 1.13, 1.8]).scale.y = 0.6;
  solid(g);

  // An der Wand dahinter: WELCOME + Preistafel
  onWall(scene, 'left', neonSignTex('WELCOME', '#00e5ff'), 5, 1.25, z, 4.6);
  onWall(scene, 'left', boardTex(768, 512, '#ffe600', [
    ['PRICE LIST', 40, '#ffe600', 80],
    [row('ALL GAMES', 'FREE!'), 26, '#fff', 180],
    [row('WIN', 'TICKETS'), 26, '#fff', 240],
    [row('TRADE THEM', 'PRIZES'), 26, '#fff', 300],
    [row('PARTY', '???'), 26, '#fff', 360],
    ['HAVE FUN!', 22, '#ff2bd6', 440],
  ]), 3.6, 2.4, z, 2.6);
}

// ======================================================================
//  Preis-Theke (vorne rechts) mit Regal voller Gewinne
// ======================================================================
const PRIZE_COLORS = [NEON.pink, NEON.cyan, NEON.yellow, NEON.green, NEON.purple, NEON.orange];

function teddy(color) {
  const g = new THREE.Group();
  const m = std(color, { roughness: 0.95 });
  ball(g, 0.15, m, [0, 0.15, 0]);
  ball(g, 0.11, m, [0, 0.36, 0]);
  ball(g, 0.045, m, [-0.08, 0.45, 0]);
  ball(g, 0.045, m, [0.08, 0.45, 0]);
  ball(g, 0.04, std(0xffffff), [0, 0.34, 0.1]);
  return g;
}
function robot(color) {
  const g = new THREE.Group();
  const m = std(color, { metalness: 0.4, roughness: 0.4 });
  box(g, [0.2, 0.22, 0.16], m, [0, 0.11, 0]);
  box(g, [0.15, 0.12, 0.13], m, [0, 0.29, 0]);
  for (const x of [-0.035, 0.035]) box(g, [0.03, 0.03, 0.01], basic(0xffffff), [x, 0.3, 0.07]);
  cyl(g, 0.008, 0.008, 0.08, std(0x999999), [0, 0.39, 0]);
  ball(g, 0.02, basic(NEON.red), [0, 0.44, 0]);
  return g;
}
function bouncy(color) {
  const g = new THREE.Group();
  ball(g, 0.13, std(color, { roughness: 0.3 }), [0, 0.13, 0]);
  return g;
}
function rocket(color) {
  const g = new THREE.Group();
  cyl(g, 0.07, 0.07, 0.22, std(0xeeeeee), [0, 0.11, 0]);
  cyl(g, 0.001, 0.07, 0.14, std(color), [0, 0.29, 0]);
  for (const a of [0, 2.1, 4.2]) {
    const fin = box(g, [0.02, 0.09, 0.1], std(color), [Math.sin(a) * 0.07, 0.04, Math.cos(a) * 0.07]);
    fin.rotation.y = a;
  }
  return g;
}
const PRIZE_KINDS = [teddy, robot, bouncy, rocket];

function buildPrizeCorner(scene, solid) {
  const z = FRONT - 5;
  const g = group(scene, HALL.w / 2 - 2.4, z);
  box(g, [0.8, 0.85, 6], std(0x241a38), [0, 0.425, 0]);
  box(g, [0.8, 0.4, 6], glassMat(), [0, 1.05, 0]);
  box(g, [0.9, 0.04, 6.1], std(0xe9e4f5, { roughness: 0.25 }), [0, 1.27, 0]);
  box(g, [0.02, 0.05, 6], basic(NEON.yellow), [-0.41, 0.78, 0]);
  box(g, [0.02, 0.05, 6], basic(NEON.pink), [-0.41, 0.12, 0]);
  // Süßigkeiten in der Glasvitrine
  for (let i = 0; i < 18; i++) {
    const c = PRIZE_COLORS[i % PRIZE_COLORS.length];
    ball(g, 0.06, std(c, { roughness: 0.3 }), [i % 2 ? -0.15 : 0.15, 0.92, -2.7 + i * 0.32]);
  }
  solid(g);

  // Regal an der Wand
  const shelf = group(scene, HALL.w / 2 - 0.3, z);
  const wood = std(0xe9e4f5, { roughness: 0.4 });
  for (const y of [0.7, 1.45, 2.2]) box(shelf, [0.55, 0.05, 6], wood, [0, y, 0]);
  for (const sz of [-3, 3]) box(shelf, [0.55, 2.25, 0.05], wood, [0, 1.12, sz]);
  let n = 0;
  for (const y of [0.725, 1.475]) {
    for (let i = 0; i < 7; i++, n++) {
      const p = PRIZE_KINDS[n % PRIZE_KINDS.length](PRIZE_COLORS[(n * 5) % PRIZE_COLORS.length]);
      p.position.set(0, y, -2.55 + i * 0.85);
      p.rotation.y = -Math.PI / 2;
      shelf.add(p);
    }
  }
  // oberstes Brett: der große Super-Teddy und zwei Roboter
  const big = teddy(NEON.pink);
  big.scale.setScalar(2.3);
  big.position.set(0, 2.225, 0);
  big.rotation.y = -Math.PI / 2;
  shelf.add(big);
  for (const sz of [-1.8, 1.8]) {
    const r = robot(NEON.cyan);
    r.scale.setScalar(1.6);
    r.position.set(0, 2.225, sz);
    r.rotation.y = -Math.PI / 2;
    shelf.add(r);
  }
  solid(shelf);

  // Preisliste darüber
  onWall(scene, 'right', boardTex(1024, 420, '#ff2bd6', [
    ['PRIZES', 56, '#ff2bd6', 72],
    ...PRIZES.map((p, i) => [row(p.name, String(p.price), 22), 26, '#fff', 150 + i * 46]),
    ['TRADE YOUR TICKETS!', 20, '#ffe600', 384],
  ]), 4.9, 2.0, z, 4.35);
}

// ======================================================================
//  Ticket-Automat (rechts neben dem Eingang)
// ======================================================================
function buildTicketKiosk(scene, solid) {
  const g = group(scene, 4.5, FRONT - 3.5, -Math.PI / 2);
  const body = std(0x241a38);
  box(g, [0.9, 1.5, 0.6], body, [0, 0.75, 0]);
  for (const x of [-0.465, 0.465]) box(g, [0.03, 1.9, 0.6], basic(NEON.orange), [x, 0.95, 0]);

  // Leuchtkasten oben mit Schrift
  const topTex = canvasTex(512, 220, (c, w, h) => {
    c.fillStyle = '#1a0d00';
    c.fillRect(0, 0, w, h);
    c.textAlign = 'center';
    neonText(c, 'TICKETS', w / 2, h / 2 + 4, 64, '#ff8a00', 24);
  });
  const topMats = Array(6).fill(body);
  topMats[4] = new THREE.MeshBasicMaterial({ map: topTex });
  const top = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.4, 0.6), topMats);
  top.position.y = 1.7;
  g.add(top);

  // Bildschirm
  const screenTex = canvasTex(256, 170, (c, w, h) => {
    c.fillStyle = '#04121a';
    c.fillRect(0, 0, w, h);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = `16px ${FONT}`;
    c.fillStyle = '#00e5ff';
    c.fillText('COINS', w / 2, 50);
    c.fillText('&', w / 2, 85);
    c.fillText('TICKETS', w / 2, 120);
  });
  plane(g, screenTex, 0.55, 0.36, [0, 1.2, 0.305]);
  // Schlitz + Ticketstreifen
  box(g, [0.3, 0.04, 0.03], basic(0x000000), [0, 0.75, 0.31]);
  const ticket = box(g, [0.12, 0.45, 0.005], std(NEON.orange, { emissive: 0x552200 }), [0, 0.52, 0.33]);
  ticket.rotation.x = 0.12;
  solid(g);
}

// ======================================================================
//  Insel: Säule in der Mitte + Greifautomat
// ======================================================================
function buildIsland(scene, solid) {
  const { x, z } = ISLAND;
  const pillar = cyl(scene, 0.35, 0.35, HALL.h, std(0x241a38), [x, HALL.h / 2, z]);
  solid(pillar);
  for (const y of [1.2, 2.6, 4.0]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.37, 0.03, 8, 32), basic(NEON.cyan));
    ring.rotation.x = Math.PI / 2;
    ring.position.set(x, y, z);
    scene.add(ring);
  }
  const ceilingRing = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.04, 8, 64), basic(NEON.cyan));
  ceilingRing.rotation.x = Math.PI / 2;
  ceilingRing.position.set(x, HALL.h - 0.1, z);
  scene.add(ceilingRing);

  const spot = islandSpot(0);
  buildClaw(scene, solid, spot.x, spot.z, spot.rot);
}

function buildClaw(scene, solid, x, z, rot) {
  const g = group(scene, x, z, rot);
  const body = std(0x241a38);
  box(g, [1.1, 0.9, 1.0], body, [0, 0.45, 0]);
  box(g, [1.1, 0.05, 0.02], basic(NEON.pink), [0, 0.82, 0.51]);
  box(g, [0.35, 0.3, 0.03], basic(0x000000), [0.3, 0.35, 0.51]);   // Ausgabeklappe
  box(g, [1.1, 1.1, 1.0], glassMat(), [0, 1.45, 0]);
  for (const [px, pz] of [[-0.53, -0.48], [0.53, -0.48], [-0.53, 0.48], [0.53, 0.48]]) {
    box(g, [0.05, 1.1, 0.05], basic(NEON.pink), [px, 1.45, pz]);
  }
  // Leuchtkasten "CLAW"
  const topTex = canvasTex(512, 160, (c, w, h) => {
    c.fillStyle = '#16001a';
    c.fillRect(0, 0, w, h);
    c.textAlign = 'center';
    neonText(c, 'CLAW', w / 2, h / 2 + 4, 64, '#ff2bd6', 24);
  });
  const topMats = Array(6).fill(body);
  topMats[4] = new THREE.MeshBasicMaterial({ map: topTex });
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.35, 1.0), topMats);
  top.position.y = 2.175;
  g.add(top);

  // Plüschbälle im Kasten
  for (let i = 0; i < 16; i++) {
    const c = PRIZE_COLORS[i % PRIZE_COLORS.length];
    ball(g, 0.1, std(c, { roughness: 0.9 }), [
      -0.4 + (i % 4) * 0.27 + (Math.random() - 0.5) * 0.06,
      0.99 + Math.floor(i / 8) * 0.12,
      -0.33 + ((i >> 2) % 2) * 0.33 + (i >= 8 ? 0.16 : 0),
    ]);
  }
  // Greifarm
  const metal = std(0xcccccc, { metalness: 0.8, roughness: 0.25 });
  cyl(g, 0.012, 0.012, 0.35, metal, [-0.15, 1.82, 0.1], 8);
  cyl(g, 0.05, 0.05, 0.06, metal, [-0.15, 1.63, 0.1], 12);
  for (const a of [0, 2.1, 4.2]) {
    const prong = box(g, [0.015, 0.16, 0.015], metal, [-0.15 + Math.sin(a) * 0.04, 1.54, 0.1 + Math.cos(a) * 0.04]);
    prong.rotation.set(Math.cos(a) * 0.35, 0, -Math.sin(a) * 0.35);
  }
  // Bedienfeld mit Joystick
  box(g, [1.1, 0.08, 0.22], std(0x2e2246), [0, 0.86, 0.6]);
  cyl(g, 0.015, 0.015, 0.12, std(0x222222), [-0.25, 0.95, 0.6], 8);
  ball(g, 0.045, std(NEON.red, { roughness: 0.3 }), [-0.25, 1.03, 0.6]);
  ball(g, 0.04, std(NEON.yellow, { emissive: NEON.yellow, emissiveIntensity: 0.5 }), [0.2, 0.91, 0.6]).scale.y = 0.4;
  solid(g);
}

// ======================================================================
//  Air-Hockey-Tisch (hinten rechts)
// ======================================================================
function buildAirHockey(scene, solid) {
  const g = group(scene, 5.5, -6.5);
  box(g, [1.2, 0.72, 2.2], std(0x241a38), [0, 0.36, 0]);
  box(g, [1.3, 0.08, 2.3], std(0xeaf6ff, { roughness: 0.15 }), [0, 0.76, 0]);
  const rail = basic(NEON.cyan);
  for (const x of [-0.65, 0.65]) box(g, [0.06, 0.1, 2.3], rail, [x, 0.83, 0]);
  for (const zz of [-1.15, 1.15]) {
    for (const x of [-0.43, 0.43]) box(g, [0.44, 0.1, 0.06], rail, [x, 0.83, zz]);
  }
  box(g, [1.2, 0.004, 0.03], basic(NEON.pink), [0, 0.803, 0]);
  const circle = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.23, 32), basic(NEON.pink));
  circle.rotation.x = -Math.PI / 2;
  circle.position.y = 0.806;
  g.add(circle);
  for (const [zz, c] of [[0.8, NEON.red], [-0.8, 0x2f6bff]]) {
    cyl(g, 0.08, 0.08, 0.04, std(c, { roughness: 0.3 }), [0, 0.82, zz]);
    cyl(g, 0.03, 0.03, 0.08, std(c, { roughness: 0.3 }), [0, 0.88, zz]);
  }
  cyl(g, 0.05, 0.05, 0.015, basic(NEON.yellow), [0.25, 0.808, 0.15]);
  solid(g);
}

// ======================================================================
//  Chill-Ecke (Sofa) + Snack- und Getränkeautomat (linke Wand)
// ======================================================================
function buildLounge(scene, solid) {
  const z = FRONT - 11;
  const sofa = group(scene, -HALL.w / 2 + 1, z);
  const red = std(0x8a1f6e, { roughness: 0.9 });
  box(sofa, [0.9, 0.42, 2.6], red, [0, 0.21, 0]);
  for (const dz of [-0.64, 0.64]) box(sofa, [0.82, 0.12, 1.22], std(0xa22c86, { roughness: 0.95 }), [0.03, 0.48, dz]);
  box(sofa, [0.3, 0.95, 2.6], red, [-0.45, 0.475, 0]);
  for (const dz of [-1.42, 1.42]) box(sofa, [0.9, 0.62, 0.25], red, [0, 0.31, dz]);
  solid(sofa);

  // runder Tisch mit zwei Becher
  const table = group(scene, -HALL.w / 2 + 2.5, z);
  cyl(table, 0.45, 0.45, 0.05, std(0xe9e4f5, { roughness: 0.25 }), [0, 0.45, 0], 32);
  cyl(table, 0.06, 0.06, 0.45, std(0x444455), [0, 0.225, 0]);
  cyl(table, 0.25, 0.25, 0.02, std(0x444455), [0, 0.01, 0]);
  cyl(table, 0.04, 0.035, 0.12, basic(NEON.cyan), [0.15, 0.53, 0.1], 12);
  cyl(table, 0.04, 0.035, 0.12, basic(NEON.yellow), [-0.12, 0.53, -0.15], 12);
  solid(table);

  // Teppich unter der Sitzecke
  const rug = new THREE.Mesh(new THREE.CircleGeometry(1.5, 40), std(0x2a1450, { roughness: 1 }));
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(-HALL.w / 2 + 1.8, 0.01, z);
  scene.add(rug);

  onWall(scene, 'left', neonSignTex('CHILL ZONE', '#7c4dff', 1024, 256, 80), 4, 1, z, 3.3);

  vending(scene, solid, FRONT - 8.6, 'SNACKS', '#ff8a00', 'snack');
  vending(scene, solid, FRONT - 7.4, 'DRINKS', '#00e5ff', 'drink');
}

function vending(scene, solid, z, title, color, kind) {
  const g = group(scene, -HALL.w / 2 + 0.45, z, Math.PI / 2);   // Front zeigt in die Halle
  const tex = canvasTex(256, 500, (c, w, h) => {
    c.fillStyle = '#1b1430';
    c.fillRect(0, 0, w, h);
    c.fillStyle = color;
    c.fillRect(0, 0, w, 64);
    c.fillStyle = '#000';
    c.font = `22px ${FONT}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(title, w / 2, 34);
    // Glasfach mit Waren
    c.fillStyle = '#0d0a1a';
    c.fillRect(14, 78, 228, 330);
    const cols = ['#ff2bd6', '#00e5ff', '#ffe600', '#39ff14', '#ff8a00', '#7c4dff', '#ff3b3b'];
    for (let r = 0; r < 5; r++) {
      for (let k = 0; k < 4; k++) {
        c.fillStyle = cols[(r * 3 + k) % cols.length];
        const x = 24 + k * 55;
        const y = 88 + r * 64;
        if (kind === 'drink') {
          c.fillRect(x + 10, y + 6, 26, 46);
          c.fillStyle = '#ddd';
          c.fillRect(x + 10, y + 2, 26, 5);
        } else {
          c.fillRect(x, y + 10, 46, 40);
        }
      }
      c.fillStyle = '#444';
      c.fillRect(14, 140 + r * 64, 228, 4);
    }
    // Spiegelung auf dem Glas
    c.fillStyle = 'rgba(255,255,255,0.08)';
    c.beginPath();
    c.moveTo(14, 78); c.lineTo(120, 78); c.lineTo(14, 260); c.closePath(); c.fill();
    // Ausgabefach
    c.fillStyle = '#000';
    c.fillRect(30, 430, 196, 46);
  });
  const m = std(0x241a38);
  const mats = [m, m, m, m, new THREE.MeshBasicMaterial({ map: tex }), m];
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.95, 0.8), mats);
  body.position.y = 0.975;
  g.add(body);
  for (const x of [-0.515, 0.515]) box(g, [0.03, 1.95, 0.8], basic(new THREE.Color(color)), [x, 0.975, 0]);
  solid(g);
}

// ======================================================================
//  Geheimecke: ein einzelner weißer Lichtkegel
// ======================================================================
function buildSecretCorner(scene) {
  const { x, z } = SECRET_SPOT;
  const l = new THREE.PointLight(0xffffff, 8, 7, 2);
  l.position.set(x, 4.5, z);
  scene.add(l);
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.16, 48), basic(0xffffff));
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(x, 0.012, z);
  scene.add(ring);

  // kleiner Hinweis an der Rückwand, wie mit Kreide gekritzelt
  const hint = canvasTex(512, 160, (g, w) => {
    g.textAlign = 'center';
    g.fillStyle = 'rgba(255,255,255,0.75)';
    g.font = 'bold 52px system-ui, sans-serif';
    g.fillText('↑ ↑ ↓ ↓ ← → ← →', w / 2, 70);
    g.font = '28px system-ui, sans-serif';
    g.fillText('…then press start', w / 2, 130);
  });
  plane(scene, hint, 2.2, 0.7, [x - 1.7, 1.1, -HALL.d / 2 + 0.05]);
}

// ======================================================================
//  Wand-Deko: Leuchtschilder und Poster
// ======================================================================
function posterTex(title, color, drawArt) {
  return canvasTex(300, 440, (g, w, h) => {
    g.fillStyle = '#0d0820';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = color;
    g.lineWidth = 6;
    g.strokeRect(10, 10, w - 20, h - 20);
    drawArt(g, w, h);
    g.textAlign = 'center';
    neonText(g, title, w / 2, h - 60, 22, color, 14);
  });
}

function buildWallDecor(scene) {
  onWall(scene, 'right', neonSignTex('GAME ON', '#39ff14'), 4.6, 1.15, 0.5, 4.3);
  onWall(scene, 'right', neonSignTex('AIR HOCKEY', '#00e5ff', 1024, 256, 80), 3.6, 0.9, -6.5, 3.4);
  onWall(scene, 'left', neonSignTex('PLAY', '#ffe600'), 3.2, 0.8, -6.5, 4.3);

  const posters = [
    posterTex('INSERT', '#ffe600', (g, w) => {       // Münze
      g.fillStyle = '#ffe600';
      g.beginPath(); g.arc(w / 2, 160, 80, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#0d0820';
      g.fillRect(w / 2 - 8, 110, 16, 100);
    }),
    posterTex('PLAYER 1', '#ff2bd6', (g, w) => {     // Joystick
      g.fillStyle = '#7c4dff';
      g.fillRect(w / 2 - 90, 220, 180, 50);
      g.fillStyle = '#ccc';
      g.fillRect(w / 2 - 8, 120, 16, 110);
      g.fillStyle = '#ff2bd6';
      g.beginPath(); g.arc(w / 2, 115, 38, 0, Math.PI * 2); g.fill();
    }),
    posterTex('HI SCORE', '#00e5ff', (g, w) => {     // Pokal
      g.fillStyle = '#00e5ff';
      g.beginPath();
      g.moveTo(w / 2 - 70, 80); g.lineTo(w / 2 + 70, 80); g.lineTo(w / 2 + 40, 190); g.lineTo(w / 2 - 40, 190);
      g.closePath(); g.fill();
      g.fillRect(w / 2 - 10, 190, 20, 50);
      g.fillRect(w / 2 - 50, 240, 100, 20);
    }),
  ];
  posters.forEach((tex, i) => onWall(scene, 'right', tex, 1.3, 1.9, -2.5 + i * 2.4, 2.1));
  onWall(scene, 'left', posterTex('LEVEL UP', '#39ff14', (g, w) => {
    g.fillStyle = '#39ff14';
    g.beginPath();
    g.moveTo(w / 2, 70); g.lineTo(w / 2 + 80, 170); g.lineTo(w / 2 + 30, 170);
    g.lineTo(w / 2 + 30, 260); g.lineTo(w / 2 - 30, 260); g.lineTo(w / 2 - 30, 170); g.lineTo(w / 2 - 80, 170);
    g.closePath(); g.fill();
  }), 1.3, 1.9, -3.5, 2.1);
}

// ======================================================================
//  Tanzfläche: Felder leuchten unter den Füßen und im Takt der Musik
// ======================================================================
const DANCE_COLORS = [NEON.pink, NEON.cyan, NEON.yellow, NEON.green, NEON.purple, NEON.orange].map((c) => new THREE.Color(c));

function buildDanceFloor(scene) {
  const { n, tile } = DANCE;
  const half = (n * tile) / 2;
  const tiles = [];
  const geo = new THREE.PlaneGeometry(tile - 0.05, tile - 0.05);
  // dunkler Rahmen + Unterlage
  const base = new THREE.Mesh(new THREE.PlaneGeometry(n * tile + 0.3, n * tile + 0.3), basic(0x05020a));
  base.rotation.x = -Math.PI / 2;
  base.position.set(DANCE.x, 0.008, DANCE.z);
  scene.add(base);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x000000 }));
      m.rotation.x = -Math.PI / 2;
      m.position.set(DANCE.x - half + tile / 2 + i * tile, 0.012, DANCE.z - half + tile / 2 + j * tile);
      scene.add(m);
      tiles.push({ m, i, j, heat: 0, color: DANCE_COLORS[(i * 2 + j * 3) % DANCE_COLORS.length] });
    }
  }
  // Leuchtrand
  const edge = new THREE.Mesh(new THREE.RingGeometry(half * 1.414 - 0.02, half * 1.414 + 0.03, 4), basic(NEON.pink));
  edge.rotation.set(-Math.PI / 2, 0, Math.PI / 4);
  edge.position.set(DANCE.x, 0.01, DANCE.z);
  scene.add(edge);

  const tmp = new THREE.Color();
  function update(t, dt, { player, beat, party }) {
    // auf welchem Feld steht man?
    const pi = Math.floor((player.x - DANCE.x + half) / tile);
    const pj = Math.floor((player.z - DANCE.z + half) / tile);
    for (const tl of tiles) {
      if (tl.i === pi && tl.j === pj) tl.heat = 1;
      tl.heat = Math.max(0, tl.heat - dt * 0.8);
      let glow = tl.heat;
      if (beat > 0) glow = Math.max(glow, ((tl.i + tl.j + Math.floor(t * 2)) % 2 ? beat : 0) * 0.55 + 0.08);
      if (party) {
        tmp.setHSL(((tl.i + tl.j) * 0.08 + t * 0.6) % 1, 1, 0.5);
        tl.m.material.color.copy(tmp).multiplyScalar(0.4 + 0.6 * Math.max(beat, 0.5));
        continue;
      }
      tl.m.material.color.copy(tl.color).multiplyScalar(0.06 + glow * 0.94);
    }
  }
  return { update };
}

// ======================================================================
//  Jukebox
// ======================================================================
function buildJukebox(scene, solid) {
  const g = group(scene, JUKEBOX.x, JUKEBOX.z, -Math.PI / 2);   // Front zeigt zur Tanzfläche
  const body = std(0x2a1450, { roughness: 0.4 });
  box(g, [1.0, 1.1, 0.6], body, [0, 0.55, 0]);
  // runder Kopf
  const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.6, 32, 1, false, -Math.PI / 2, Math.PI), body);
  dome.rotation.x = Math.PI / 2;
  dome.position.set(0, 1.1, 0);
  g.add(dome);
  // Leuchtbögen
  const arcMats = [NEON.pink, NEON.yellow, NEON.cyan].map((c) => new THREE.MeshBasicMaterial({ color: c }));
  [0.48, 0.4, 0.32].forEach((r, i) => {
    const arc = new THREE.Mesh(new THREE.TorusGeometry(r, 0.025, 8, 40, Math.PI), arcMats[i]);
    arc.position.set(0, 1.1, 0.31);
    g.add(arc);
  });
  for (const x of [-0.5, 0.5]) box(g, [0.04, 1.1, 0.62], arcMats[0], [x, 0.55, 0]);
  // Display mit Songname
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  plane(g, tex, 0.8, 0.2, [0, 0.82, 0.305]);
  let shown;
  function draw(name) {
    const x = c.getContext('2d');
    x.fillStyle = '#05020a';
    x.fillRect(0, 0, 512, 128);
    x.textAlign = 'center';
    neonText(x, name ? '♪ ' + name : 'PRESS FOR MUSIC', 256, 66, name ? 34 : 26, name ? '#ffe600' : '#00e5ff', 14);
    tex.needsUpdate = true;
  }
  // Lautsprecher-Gitter
  for (let i = 0; i < 5; i++) box(g, [0.7, 0.02, 0.01], basic(0x111111), [0, 0.25 + i * 0.08, 0.305]);
  solid(g);
  draw(null);

  return {
    update(t, { songName, beat, party }) {
      if (songName !== shown) { shown = songName; draw(songName); }
      const k = songName ? 0.55 + 0.45 * beat : 1;
      arcMats.forEach((m, i) => {
        if (party) m.color.setHSL((t * 0.5 + i * 0.33) % 1, 1, 0.55);
        else m.color.set([NEON.pink, NEON.yellow, NEON.cyan][i]).multiplyScalar(k);
      });
    },
  };
}

// ======================================================================
//  Ruhmeshalle an der Rückwand (wird von main.js neu gezeichnet)
// ======================================================================
function buildHallOfFame(scene) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  plane(scene, tex, 4.4, 2.2, [0, 1.9, -HALL.d / 2 + 0.05]);
  return {
    // rows = [{ title, value, color }]
    draw(rows) {
      const g = c.getContext('2d');
      g.fillStyle = '#120a24';
      g.fillRect(0, 0, 1024, 512);
      g.strokeStyle = '#ffe600';
      g.lineWidth = 8;
      g.shadowColor = '#ffe600';
      g.shadowBlur = 24;
      g.strokeRect(14, 14, 996, 484);
      g.shadowBlur = 0;
      g.textAlign = 'center';
      neonText(g, 'HALL OF FAME', 512, 70, 44, '#ffe600', 18);
      g.font = `26px ${FONT}`;
      g.textBaseline = 'middle';
      const cols = 2;
      const gap = Math.min(90, 330 / Math.ceil(rows.length / cols));
      rows.forEach((r, i) => {
        const x = i % cols ? 560 : 70;
        const y = 165 + Math.floor(i / cols) * gap;
        g.textAlign = 'left';
        g.fillStyle = r.color;
        g.fillText(r.title, x, y);
        g.textAlign = 'right';
        g.fillStyle = '#fff';
        g.fillText(r.value, x + 400, y);
      });
      tex.needsUpdate = true;
    },
  };
}

// ======================================================================
//  Autos, die auf der Straße vorbeifahren
// ======================================================================
function buildCar(scene, color) {
  const g = new THREE.Group();
  const paint = std(color, { roughness: 0.3, metalness: 0.4 });
  box(g, [3.6, 0.6, 1.6], paint, [0, 0.55, 0]);
  box(g, [2.0, 0.5, 1.4], std(0x1a1a2a, { roughness: 0.1 }), [-0.2, 1.1, 0]);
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

function buildCars(scene) {
  const cars = [
    { g: buildCar(scene, NEON.pink), lane: STREET_Z + 1.7, dir: 1 },
    { g: buildCar(scene, NEON.cyan), lane: STREET_Z - 1.7, dir: -1 },
  ];
  for (const car of cars) {
    car.g.position.set(-car.dir * 140, 0, car.lane);
    car.g.rotation.y = car.dir > 0 ? 0 : Math.PI;
    car.wait = 2 + Math.random() * 6;
    car.speed = 12;
  }
  return {
    update(dt) {
      for (const car of cars) {
        if (car.wait > 0) { car.wait -= dt; continue; }
        car.g.position.x += car.dir * car.speed * dt;
        if (Math.abs(car.g.position.x) > 140) {
          car.g.position.x = -car.dir * 140;
          car.wait = 4 + Math.random() * 10;
          car.speed = 9 + Math.random() * 8;
        }
      }
    },
  };
}
