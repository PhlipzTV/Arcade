// Die Welt: helle Fläche draußen, Straße, das Arcade-Gebäude und die Einrichtung drinnen.
// Automaten selbst baut main.js – hier stehen nur ihre Stellplätze (MACHINE_SPOTS).

import * as THREE from 'three';
import {
  FONT, NEON, std, basic, glassMat, box, cyl, ball, group, canvasTex, neonText, neonSignTex, boardTex, row, plane, buildCar,
} from './build.js';
import { buildTown } from './town.js';
import { createCoins, createBeacon, glowSprite } from './money.js';

export { FONT, NEON };


// Halle (Innenmaße in Metern). Mitte der Halle = Punkt (0, 0).
export const HALL = { w: 20, d: 26, h: 6, wall: 0.4, doorW: 3.2, doorH: 3.4 };
const FRONT = HALL.d / 2;                      // Innenseite der Vorderwand
const FACADE = FRONT + HALL.wall;              // Außenseite der Vorderwand
export const SPAWN = { x: 0, z: FACADE + 7 };  // Startpunkt: draußen vor der Tür
export const WORLD_LIMIT = 90;                 // so weit kann man draußen laufen
const SKY = 0x07071a;                          // Nachthimmel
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
    obj.updateWorldMatrix(true, true);   // auch die Eltern-Gruppe, sonst stimmt die Position nicht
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
  const disco = buildDiscoBall(scene);
  const pinballs = buildPinballs(scene, solid);
  const hoops = buildHoops(scene, solid);
  const booth = buildPhotoBooth(scene, solid);
  const ceiling = buildCeilingDecor(scene);
  const vibe = buildArcadeVibe(scene);
  // Pflanzen und Mülleimer
  for (const [x, z, s] of [[-2.6, FRONT - 0.6, 1], [2.6, FRONT - 0.6, 1], [-HALL.w / 2 + 0.6, FRONT - 0.6, 1.2], [HALL.w / 2 - 0.6, FRONT - 0.6, 1.2], [-HALL.w / 2 + 0.6, -HALL.d / 2 + 4.6, 1.1]]) {
    pottedPlant(scene, solid, x, z, s);
  }
  trashBin(scene, solid, -2.9, DANCE.z + 2.6);
  trashBin(scene, solid, HALL.w / 2 - 0.5, 1.0);
  // Die Stadt draußen (town.js)
  const town = buildTown(scene, solid, { FACADE, STREET_Z, HALL_HALF: HALL.w / 2 + HALL.wall });
  // Münzen: draußen (town.js) + ein paar in der Halle
  const coins = createCoins(scene, [
    ...town.coinSpots,
    { x: -6.5, z: 0.4 }, { x: HALL.w / 2 - 0.8, z: -HALL.d / 2 + 0.8 },
  ]);
  const beacon = createBeacon(scene);
  const home = buildApartment(scene, solid, town.home);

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
    ...PINBALLS.map((p, i) => ({ id: 'pinball', index: i, x: PIN_X - 0.7, z: p.z, nx: -1, nz: 0, label: `${p.title} Flipper spielen`, color: p.color })),
    ...HOOPS.map((h, i) => ({ id: 'hoops', index: i, x: h.x, z: HOOP_Z + 1.3, nx: 0, nz: 1, label: 'Korb werfen', color: i ? '#00e5ff' : '#ff8a00' })),
    { id: 'photo', x: BOOTH.x + 0.7, z: BOOTH.z, nx: 1, nz: 0, label: 'Foto machen', color: '#ff2bd6' },
    { id: 'sofa', x: -HALL.w / 2 + 1.45, z: FRONT - 12, nx: 1, nz: 0, label: 'Unter den Kissen suchen', color: '#7c4dff', reach: 2 },
    ...town.spots,
    ...home.spots,
  ];

  // Effekte, die main.js auslöst
  const fx = {
    // Flipper: Lichter blinken ein paar Sekunden
    pinball(i) { pinballs[i].play = 2.5; },
    busy(i) { return hoops[i].t >= 0; },
    // Basketball: Wurf startet, done(treffer) kommt, wenn der Ball unten ist
    shoot(i, hit, done) {
      const h = hoops[i];
      if (h.t >= 0) return false;            // es fliegt schon ein Ball
      h.t = 0; h.hit = hit; h.done = done;
      return true;
    },
    // Fotoautomat: Blitz + neues Foto außen an der Seite
    photo(canvas) {
      booth.flash.color.set(0xffffff);
      setTimeout(() => booth.flash.color.set(0x666666), 180);
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      booth.photoMat.map?.dispose();
      booth.photoMat.map = tex;
      booth.photoMat.needsUpdate = true;
    },
    // Wohnung: Tür auf/zu, Preise im Regal zeigen, Münzen nachwachsen lassen (Ausschlafen)
    openHome(open) { home.setOpen(open); },
    shelf(prizes) { home.shelf(prizes); },
    respawnCoins() { coins.respawnAll(); },
    coinsVisible: () => coins.visible(),
    // Lieferziel anzeigen (x, z) oder ausblenden (null)
    beacon(p) { if (p) beacon.show(p.x, p.z); else beacon.hide(); },
    // Blickpunkt für das Foto: aus dem Automaten heraus in die Halle
    photoView: { x: BOOTH.x + 1.0, y: 1.55, z: BOOTH.z, lookX: BOOTH.x + 10, lookY: 1.3, lookZ: BOOTH.z - 1 },
  };

  // jedes Bild aufrufen: Lichter, Tanzfläche, Autos ...
  function update(t, dt, state) {
    dance.update(t, dt, state);
    jukebox.update(t, state);
    cars.update(dt);
    beacon.update(t);
    disco.update(t, dt, state);
    ceiling.update(t);
    vibe.update(t, state.party);
    // Flipper-Lichter
    for (const p of pinballs) {
      if (p.play > 0) {
        p.play -= dt;
        p.lights.color.setHSL((t * 3) % 1, 1, Math.floor(t * 12) % 2 ? 0.6 : 0.3);
        p.ball.position.x = Math.sin(t * 9) * 0.22;
        p.ball.position.z = Math.cos(t * 6.3) * 0.5;
        if (p.play <= 0) { p.lights.color.copy(p.base); p.ball.position.set(0.2, 0.18, 0.4); }
      }
    }
    // Basketball-Würfe
    for (const h of hoops) {
      if (h.t < 0) continue;
      h.t += dt / 0.9;
      if (h.t <= 1) {
        h.flying.position.set(...hoopPath(h, h.t));
      } else {
        // danach: Treffer fällt durchs Netz, daneben prallt ab
        const k = h.t - 1;
        const [x, y, z] = hoopPath(h, 1);
        h.flying.position.set(h.hit ? x : x + k * 0.8, y - k * k * 9 * 0.5 - k * 0.5, h.hit ? z : z + k * 1.4);
        if (h.flying.position.y < 0.9) {
          if (h.hit) { h.score++; drawHoopScore(h); }
          h.flying.position.y = -5;
          h.t = -1;
          h.done?.(h.hit);
        }
      }
    }
    // das OPEN-Schild flackert ab und zu wie eine alte Neonröhre
    const flick = Math.sin(t * 13) > 0.97 || (Math.floor(t * 7) % 37 === 0);
    openSign.color.setScalar(flick ? 0.25 : 1);
    // Party: alle Lampen wechseln die Farbe im Takt
    hallLights.forEach((l, i) => {
      if (state.party) l.color.setHSL((t * 0.4 + i * 0.17) % 1, 1, 0.5);
      else l.color.copy(l.userData.base);
      l.intensity = state.party ? 30 + 30 * state.beat : 40;
    });
    // Münzen: gibt zurück, wie viele man gerade eingesammelt hat
    return coins.update(t, dt, state.player, state.coinReach);
  }

  // Karte: Halle + Gebäude der Stadt
  const map = {
    buildings: [{ name: 'NEON ALLEY', x: 0, z: 0, w: HALL.w + 2 * HALL.wall, d: HALL.d + 2 * HALL.wall, color: '#ff2bd6' }, ...town.buildings],
    streetZ: STREET_Z,
  };
  return { colliders, pulse, spots, update, fame, insideHall, fx, map, targets: town.targets, mannequins: town.mannequins, homeDoor: home.door };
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
  scene.fog = new THREE.Fog(SKY, 30, 150);

  // Sterne (feste Punkte am Himmel, ohne Nebel)
  const starPos = [];
  for (let i = 0; i < 700; i++) {
    const a = Math.random() * Math.PI * 2;
    const up = 0.08 + Math.random() * 0.92;
    const r = 220;
    starPos.push(Math.cos(a) * r * Math.sqrt(1 - up * up), up * r, Math.sin(a) * r * Math.sqrt(1 - up * up));
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
  scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, fog: false })));
  // Mond mit Schein
  const moon = new THREE.Mesh(new THREE.SphereGeometry(7, 24, 16), new THREE.MeshBasicMaterial({ color: 0xfff4d6, fog: false }));
  moon.position.set(-70, 85, -150);
  scene.add(moon);
  const moonGlow = glowSprite(0xbfd4ff, 60, 0.35);
  moonGlow.material.fog = false;
  moonGlow.position.copy(moon.position);
  scene.add(moonGlow);

  // Boden mit ganz feinem Raster, damit man beim Laufen merkt, dass man sich bewegt
  const gridTex = canvasTex(256, 256, (g) => {
    g.fillStyle = '#0f0f1e';
    g.fillRect(0, 0, 256, 256);
    g.fillStyle = '#1b1b33';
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
    g.fillStyle = '#18181f';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#9a9aa6';
    g.fillRect(0, 12, w, 8);
    g.fillRect(0, h - 20, w, 8);
    g.fillStyle = '#c9a400';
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
    const walk = new THREE.Mesh(new THREE.PlaneGeometry(400, 2), basic(0x262632));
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
    (() => {
      // Schwarzlicht-Teppich: die bunten Muster leuchten von selbst
      const tex = carpetTexture(aniso);
      return new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.45, roughness: 0.95 });
    })(),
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
  const inSign = plane(scene, neonSignTex('NEON ALLEY', '#ff2bd6', 1024, 256, 92), 10, 2.5, [0, h - 1.6, -d / 2 + 0.05]);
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
    // kleine Sternchen
    for (let i = 0; i < 160; i++) {
      g.fillStyle = cols[i % cols.length];
      g.fillRect(Math.random() * 512, Math.random() * 512, 3, 3);
    }
    for (let i = 0; i < 200; i++) {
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
    // "NEON ALLEY" – NEON pink, ALLEY türkis, darüber klein "welcome to"
    const size = 96;
    const x = (1024 - 10 * size) / 2;
    neonText(g, 'welcome to', x + 8, 52, 34, '#ffe600', 22);
    neonText(g, 'NEON', x, 170, size, '#ff2bd6', 40);
    neonText(g, 'ALLEY', x + 5 * size, 170, size, '#00e5ff', 40);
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
  onWall(scene, 'right', neonSignTex('GAME ON', '#39ff14'), 4.6, 1.15, 0.5, 4.75);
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
  posters.forEach((tex, i) => onWall(scene, 'right', tex, 1.3, 1.9, -2.5 + i * 2.4, 3.0));   // höher – darunter stehen die Flipper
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
      g.textBaseline = 'middle';
      const cols = 2;
      const gap = Math.min(90, 330 / Math.ceil(rows.length / cols));
      g.font = `${gap < 70 ? 20 : 26}px ${FONT}`;   // viele Spiele = kleinere Schrift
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

// ======================================================================
//  Discokugel über der Tanzfläche (dreht sich, Lichtstrahlen im Takt)
// ======================================================================
function buildDiscoBall(scene) {
  const g = new THREE.Group();
  g.position.set(DANCE.x, HALL.h - 1.1, DANCE.z);
  scene.add(g);
  box(scene, [0.02, 0.9, 0.02], basic(0x888888), [DANCE.x, HALL.h - 0.45, DANCE.z]);   // Kette
  const tex = canvasTex(256, 128, (c, w, h) => {
    for (let y = 0; y < h; y += 8) for (let x = 0; x < w; x += 8) {
      const v = 120 + Math.floor(Math.random() * 135);
      c.fillStyle = `rgb(${v},${v},${v + 10})`;
      c.fillRect(x, y, 7, 7);
    }
  });
  const ballMesh = new THREE.Mesh(new THREE.SphereGeometry(0.42, 24, 16), new THREE.MeshBasicMaterial({ map: tex }));
  g.add(ballMesh);
  // Lichtstrahlen: offene Kegel, die nach unten leuchten
  const beams = [];
  const cols = [NEON.pink, NEON.cyan, NEON.yellow, NEON.green, NEON.purple, NEON.orange];
  cols.forEach((c, i) => {
    const mat = new THREE.MeshBasicMaterial({
      color: c, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    });
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.55, 4.4, 12, 1, true), mat);
    cone.geometry.translate(0, -2.2, 0);              // Spitze an der Kugel
    const pivot = new THREE.Group();
    pivot.rotation.y = (i / cols.length) * Math.PI * 2;
    cone.rotation.x = 0.55 + (i % 2) * 0.25;           // schräg nach unten
    pivot.add(cone);
    g.add(pivot);
    beams.push(mat);
  });
  return {
    update(t, dt, state) {
      g.rotation.y += dt * (state.party ? 1.6 : 0.5);
      ballMesh.rotation.y -= dt * 0.8;
      const on = state.party || state.songName;
      beams.forEach((m, i) => {
        m.opacity = on ? 0.06 + 0.14 * (state.beat || 0) * ((i + Math.floor(t * 2)) % 2 ? 1 : 0.4) : 0.04;
      });
    },
  };
}

// ======================================================================
//  Flipper an der rechten Wand (E = eine Kugel spielen)
// ======================================================================
const PINBALLS = [
  { z: -2.6, title: 'GALAXY', color: '#7c4dff' },
  { z: -1.4, title: 'DRAGON', color: '#ff3b3b' },
  { z: -0.2, title: 'SURF', color: '#00e5ff' },
];
const PIN_X = HALL.w / 2 - 1.05;

function pinballFieldTex(color) {
  return canvasTex(128, 256, (c, w, h) => {
    const grd = c.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, '#1a0f3a');
    grd.addColorStop(1, color);
    c.fillStyle = grd;
    c.fillRect(0, 0, w, h);
    // Bumper
    for (const [x, y] of [[40, 60], [88, 60], [64, 100]]) {
      c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, 13, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#ff2bd6'; c.beginPath(); c.arc(x, y, 8, 0, Math.PI * 2); c.fill();
    }
    // Bahnen + Pfeile
    c.strokeStyle = '#ffe600'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(10, 250); c.lineTo(10, 30); c.quadraticCurveTo(10, 6, 40, 6); c.lineTo(118, 6); c.stroke();
    c.fillStyle = '#39ff14';
    for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(30 + i * 22, 170); c.lineTo(40 + i * 22, 155); c.lineTo(50 + i * 22, 170); c.fill(); }
    // Flipper
    c.fillStyle = '#fff';
    c.save(); c.translate(42, 228); c.rotate(0.35); c.fillRect(0, -4, 26, 8); c.restore();
    c.save(); c.translate(86, 228); c.rotate(Math.PI - 0.35); c.fillRect(0, -4, 26, 8); c.restore();
  });
}

function buildPinballs(scene, solid) {
  return PINBALLS.map((p) => {
    const g = group(scene, PIN_X, p.z, -Math.PI / 2);     // Vorderseite zeigt in die Halle (-x)
    const body = std(0x1a1030, { roughness: 0.4 });
    const trim = basic(p.color);
    // Beine
    for (const x of [-0.32, 0.32]) for (const z of [-0.6, 0.6]) box(g, [0.06, 0.75, 0.06], std(0x999999, { metalness: 0.8, roughness: 0.3 }), [x, 0.38, z]);
    // Tisch (leicht schräg)
    const table = new THREE.Group();
    table.position.set(0, 0.92, 0);
    table.rotation.x = -0.08;
    g.add(table);
    box(table, [0.72, 0.28, 1.4], body, [0, 0, 0]);
    box(table, [0.74, 0.03, 1.42], trim, [0, -0.13, 0]);
    const field = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 1.3), new THREE.MeshBasicMaterial({ map: pinballFieldTex(p.color) }));
    field.rotation.x = -Math.PI / 2;
    field.position.y = 0.145;
    table.add(field);
    // Kugel
    const pb = ball(table, 0.035, std(0xdddddd, { metalness: 1, roughness: 0.15 }), [0.2, 0.18, 0.4]);
    // Kopfteil hinten mit Bild
    box(g, [0.72, 0.95, 0.16], body, [0, 1.55, -0.68]);
    const art = canvasTex(256, 320, (c, w, h) => {
      c.fillStyle = '#0d0820'; c.fillRect(0, 0, w, h);
      c.textAlign = 'center';
      neonText(c, p.title, w / 2, 70, 30, p.color, 16);
      c.fillStyle = p.color; c.globalAlpha = 0.6;
      c.beginPath(); c.arc(w / 2, 190, 70, 0, Math.PI * 2); c.fill();
      c.globalAlpha = 1;
      c.fillStyle = '#ffe600';
      c.font = `14px ${FONT}`;
      c.fillText('PINBALL', w / 2, 296);
    });
    const artMat = new THREE.MeshBasicMaterial({ map: art });
    plane(g, null, 0.64, 0.8, [0, 1.56, -0.595]).material = artMat;
    // blinkende Leiste oben
    const lights = new THREE.MeshBasicMaterial({ color: p.color });
    box(g, [0.72, 0.06, 0.18], lights, [0, 2.05, -0.68]);
    // Knöpfe an den Seiten
    for (const x of [-0.37, 0.37]) {
      const b = cyl(g, 0.025, 0.025, 0.03, basic(0xffe600), [x, 0.92, 0.6], 8);
      b.rotation.z = Math.PI / 2;
    }
    solid(g);
    return { lights, base: new THREE.Color(p.color), ball: pb, play: 0, artMat };
  });
}

// ======================================================================
//  Basketball-Automaten hinten links (E = Wurf)
// ======================================================================
const HOOPS = [{ x: -HALL.w / 2 + 1.0 }, { x: -HALL.w / 2 + 2.35 }];
const HOOP_Z = -HALL.d / 2 + 1.35;

function buildHoops(scene, solid) {
  return HOOPS.map((hp, i) => {
    const g = group(scene, hp.x, HOOP_Z);
    const color = i ? NEON.cyan : NEON.orange;
    const frame = std(0x1a1030, { roughness: 0.5 });
    // Rampe
    const ramp = box(g, [1.1, 0.12, 2.2], std(0x3a2a18, { roughness: 0.7 }), [0, 0.75, 0.15]);
    ramp.rotation.x = 0.12;
    box(g, [1.1, 0.7, 0.2], frame, [0, 0.35, 1.2]);                    // Vorderkante
    box(g, [1.1, 0.04, 0.04], basic(color), [0, 0.72, 1.31]);
    for (const x of [-0.55, 0.55]) {
      box(g, [0.05, 1.1, 2.4], frame, [x, 0.55, 0.05]);                 // Seiten unten
      const net = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.7), new THREE.MeshBasicMaterial({
        color: 0xffffff, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false,
      }));
      net.rotation.y = Math.PI / 2;
      net.position.set(x, 1.95, -0.05);
      g.add(net);
      box(g, [0.05, 0.05, 2.2], basic(color), [x, 2.8, -0.05]);          // Neon oben am Netz
    }
    // Brett + Korb
    box(g, [1.1, 3.0, 0.1], frame, [0, 1.5, -1.15]);
    const board = canvasTex(256, 192, (c, w, h) => {
      c.fillStyle = '#f4f4f8'; c.fillRect(0, 0, w, h);
      c.strokeStyle = '#ff3b3b'; c.lineWidth = 8;
      c.strokeRect(6, 6, w - 12, h - 12);
      c.strokeRect(w / 2 - 40, h - 90, 80, 60);
    });
    plane(g, board, 0.9, 0.68, [0, 2.4, -1.09]);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.018, 8, 24), basic(0xff5a1f));
    rim.rotation.x = Math.PI / 2;
    rim.position.set(0, 2.1, -0.85);
    g.add(rim);
    const netCone = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.13, 0.3, 12, 1, true), new THREE.MeshBasicMaterial({
      color: 0xffffff, wireframe: true, transparent: true, opacity: 0.6,
    }));
    netCone.position.set(0, 1.95, -0.85);
    g.add(netCone);
    // Schild + Punkteanzeige
    plane(g, neonSignTex('HOOPS', '#' + new THREE.Color(color).getHexString(), 512, 128, 64), 1.1, 0.28, [0, 3.2, -1.09]);
    const scoreC = document.createElement('canvas');
    scoreC.width = 128; scoreC.height = 48;
    const scoreTex = new THREE.CanvasTexture(scoreC);
    scoreTex.colorSpace = THREE.SRGBColorSpace;
    plane(g, scoreTex, 0.5, 0.19, [0, 2.88, -1.09]);
    // Bälle vorne auf der Rampe
    const ballMat = std(0xff7a1a, { roughness: 0.6 });
    for (const x of [-0.3, 0, 0.3]) ball(g, 0.12, ballMat, [x, 0.95, 0.95]);
    const flying = ball(g, 0.12, ballMat, [0, -5, 0]);
    solid(g);
    const hoop = { g, flying, t: -1, hit: false, score: 0, scoreC, scoreTex };
    drawHoopScore(hoop);
    return hoop;
  });
}

function drawHoopScore(h) {
  const c = h.scoreC.getContext('2d');
  c.fillStyle = '#000'; c.fillRect(0, 0, 128, 48);
  c.fillStyle = '#ff3b3b';
  c.font = `28px ${FONT}`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(String(h.score).padStart(2, '0'), 64, 26);
  h.scoreTex.needsUpdate = true;
}

// Flugbahn eines Wurfs (in Koordinaten des Automaten)
function hoopPath(h, k) {
  const from = [0, 1.15, 1.0];
  const to = h.hit ? [0, 2.1, -0.85] : [0.17, 2.12, -0.8];
  const x = from[0] + (to[0] - from[0]) * k;
  const z = from[2] + (to[2] - from[2]) * k;
  const y = from[1] + (to[1] - from[1]) * k + Math.sin(k * Math.PI) * 1.3;
  return [x, y, z];
}

// ======================================================================
//  Fotoautomat an der linken Wand (macht ein echtes Foto der Halle)
// ======================================================================
const BOOTH = { x: -HALL.w / 2 + 0.75, z: -1.6 };

function buildPhotoBooth(scene, solid) {
  const g = group(scene, BOOTH.x, BOOTH.z, Math.PI / 2);      // Vorhang zeigt in die Halle (+x)
  const shell = std(0xe8e4f0, { roughness: 0.5 });
  box(g, [1.5, 2.3, 0.06], shell, [0, 1.15, -0.62]);           // Rückwand
  for (const x of [-0.72, 0.72]) box(g, [0.06, 2.3, 1.3], shell, [x, 1.15, 0]);
  box(g, [1.5, 0.12, 1.3], shell, [0, 2.36, 0]);
  box(g, [1.5, 0.04, 0.04], basic(NEON.pink), [0, 2.3, 0.66]);
  // Vorhang (halb offen)
  const curtain = std(0xc81e5a, { roughness: 0.95 });
  for (let i = 0; i < 4; i++) box(g, [0.18, 1.85, 0.04], curtain, [-0.58 + i * 0.15, 1.3, 0.62 + (i % 2) * 0.03]);
  // Hocker + Kamera-Fenster
  cyl(g, 0.2, 0.2, 0.05, std(0x7c4dff), [0.15, 0.55, -0.1], 16);
  cyl(g, 0.04, 0.04, 0.55, std(0x888888), [0.15, 0.27, -0.1], 8);
  box(g, [0.5, 0.35, 0.04], basic(0x111111), [0.15, 1.45, -0.58]);
  const flash = new THREE.MeshBasicMaterial({ color: 0x666666 });
  box(g, [0.3, 0.08, 0.04], flash, [0.15, 1.75, -0.57]);
  // Schild oben
  plane(g, neonSignTex('PHOTO', '#ff2bd6', 512, 128, 64), 1.3, 0.33, [0, 2.65, 0.6]);
  // Beispiel-Fotostreifen außen an der Seite (zeigt später das letzte Foto)
  const photoMat = new THREE.MeshBasicMaterial({ map: canvasTex(128, 320, (c, w, h) => {
    c.fillStyle = '#fff'; c.fillRect(0, 0, w, h);
    const cols = ['#ff2bd6', '#00e5ff', '#ffe600'];
    for (let i = 0; i < 3; i++) {
      c.fillStyle = cols[i]; c.fillRect(10, 10 + i * 100, w - 20, 90);
      c.fillStyle = '#fff'; c.font = '40px sans-serif'; c.textAlign = 'center'; c.fillText(['☺', '✌', '★'][i], w / 2, 70 + i * 100);
    }
  }) });
  const side = plane(g, null, 0.32, 0.8, [0.755, 1.5, 0.15], Math.PI / 2);
  side.material = photoMat;
  solid(g);
  return { flash, photoMat };
}

// ======================================================================
//  Kleinkram: Pflanzen, Mülleimer, Neon-Figuren an der Decke
// ======================================================================
function pottedPlant(scene, solid, x, z, s = 1) {
  const g = group(scene, x, z);
  cyl(g, 0.3 * s, 0.22 * s, 0.55 * s, std(0x2b1f4a), [0, 0.27 * s, 0], 12);
  cyl(g, 0.31 * s, 0.31 * s, 0.04, basic(NEON.cyan), [0, 0.55 * s, 0], 12);
  const leaf = std(0x2f9e57, { roughness: 0.8, emissive: 0x0b2a14 });
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const l = new THREE.Mesh(new THREE.ConeGeometry(0.09 * s, 1.0 * s, 5), leaf);
    l.position.set(Math.cos(a) * 0.12 * s, 1.0 * s, Math.sin(a) * 0.12 * s);
    l.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5);
    g.add(l);
  }
  solid(g);
}

function trashBin(scene, solid, x, z) {
  const g = group(scene, x, z);
  cyl(g, 0.24, 0.2, 0.75, std(0x3a2a5a, { roughness: 0.4 }), [0, 0.375, 0], 14);
  cyl(g, 0.26, 0.26, 0.06, basic(NEON.green), [0, 0.76, 0], 14);
  solid(g);
}

function buildCeilingDecor(scene) {
  const y = HALL.h - 1.2;
  const shapes = [];
  const hang = (x, z, mesh) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.add(mesh);
    scene.add(g);
    box(scene, [0.015, 1.0, 0.015], basic(0x555555), [x, HALL.h - 0.5, z]);
    shapes.push(g);
  };
  hang(ISLAND.x, ISLAND.z, new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.04, 8, 40), basic(NEON.pink)));
  // Dreieck
  const tri = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.04, 6, 3), basic(NEON.cyan));
  hang(5.5, -6.5, tri);
  // Blitz/Zickzack
  const zz = new THREE.Group();
  [[-0.45, 0.3], [-0.15, -0.1], [0.15, 0.3], [0.45, -0.1]].forEach(([x, yy], i, a) => {
    if (i === a.length - 1) return;
    const [x2, y2] = a[i + 1];
    const len = Math.hypot(x2 - x, y2 - yy);
    const seg = new THREE.Mesh(new THREE.BoxGeometry(len, 0.07, 0.07), basic(NEON.yellow));
    seg.position.set((x + x2) / 2, (yy + y2) / 2, 0);
    seg.rotation.z = Math.atan2(y2 - yy, x2 - x);
    zz.add(seg);
  });
  hang(-6.5, 2.5, zz);
  // Stern
  const starShape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.25 : 0.55;
    if (i === 0) starShape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else starShape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  hang(6.8, 8, new THREE.Mesh(new THREE.ShapeGeometry(starShape), new THREE.MeshBasicMaterial({ color: NEON.yellow, side: THREE.DoubleSide })));
  // Pac-artiger Kreis mit Kerbe? Nein – ein eigener Neon-Würfel
  hang(-0.5, -7.5, new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(0.7, 0.7, 0.7)), new THREE.LineBasicMaterial({ color: NEON.green })));
  return {
    update(t) {
      shapes.forEach((s, i) => {
        s.rotation.y = t * (0.3 + i * 0.07) * (i % 2 ? -1 : 1);
        s.position.y = y + Math.sin(t * 0.8 + i) * 0.06;
      });
    },
  };
}

// ======================================================================
//  Spielhallen-Gefühl: Lauflichter, Neonröhren an der Decke, Pixel-Bilder,
//  blinkendes INSERT COIN. Alles leuchtet von selbst (keine echten Lampen = schnell).
// ======================================================================
// Pixel-Bild aus Zeichen: '#' = Farbe, '.' = leer
function pixelTex(rows, color, cell = 16) {
  const w = rows[0].length, h = rows.length;
  return canvasTex(w * cell + 32, h * cell + 32, (g) => {
    g.shadowColor = color;
    g.shadowBlur = 14;
    g.fillStyle = color;
    rows.forEach((r, y) => [...r].forEach((c, x) => {
      if (c === '#') g.fillRect(16 + x * cell + 1, 16 + y * cell + 1, cell - 2, cell - 2);
    }));
  });
}
const SPRITES = {
  alienA: ['...####...', '.########.', '##.####.##', '##########', '.#.#..#.#.', '#........#'],
  alienB: ['...####...', '.########.', '##.####.##', '##########', '..#.##.#..', '.#......#.'],
  heart: ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'],
  star: ['...#...', '...#...', '#######', '.#####.', '..###..', '.##.##.', '##...##'],
  stick: ['..###...', '..###...', '...#....', '...#....', '.######.', '########'],
  coin: ['..####..', '.#....#.', '#..##..#', '#..##..#', '#..##..#', '.#....#.', '..####..'],
};

function buildArcadeVibe(scene) {
  const { w, d, h } = HALL;
  const blinkers = [];      // [Material, Phase] für Lauflichter

  // --- Lauflichter (Glühbirnen, die im Kreis "laufen") ---
  const bulbMats = [0, 1, 2].map(() => new THREE.MeshBasicMaterial({ color: 0xffe9a8 }));
  const bulbGeo = new THREE.SphereGeometry(0.06, 8, 6);
  function bulbFrame(cx, cy, z, fw, fh, rotY = 0) {
    const g = new THREE.Group();
    g.position.set(cx, cy, z);
    g.rotation.y = rotY;
    scene.add(g);
    const step = 0.32;
    const pts = [];
    for (let x = -fw / 2; x <= fw / 2 + 0.01; x += step) { pts.push([x, fh / 2]); }
    for (let y = fh / 2 - step; y >= -fh / 2 - 0.01; y -= step) pts.push([fw / 2, y]);
    for (let x = fw / 2 - step; x >= -fw / 2 - 0.01; x -= step) pts.push([x, -fh / 2]);
    for (let y = -fh / 2 + step; y < fh / 2 - 0.01; y += step) pts.push([-fw / 2, y]);
    pts.forEach(([x, y], i) => {
      if (cy + y < 0.1) return;                    // keine Birnen im Boden
      const b = new THREE.Mesh(bulbGeo, bulbMats[i % 3]);
      b.position.set(x, y, 0.08);
      g.add(b);
    });
  }
  bulbFrame(0, h - 1.6, -d / 2, 10.4, 2.7);                      // um das Schild an der Rückwand
  bulbFrame(0, HALL.doorH / 2 + 0.05, d / 2, HALL.doorW + 0.5, HALL.doorH + 0.3, Math.PI);   // um die Tür (innen)

  // --- Neonröhren quer unter der Decke ---
  const tubeCols = [NEON.pink, NEON.cyan, NEON.yellow, NEON.green, NEON.purple];
  const tubes = [];
  [9.5, 6.8, -4.6, -8.2, -11.2].forEach((z, i) => {
    const m = new THREE.MeshBasicMaterial({ color: tubeCols[i] });
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, w - 1.2, 8), m);
    tube.rotation.z = Math.PI / 2;
    tube.position.set(0, h - 0.12, z);
    scene.add(tube);
    const glow = glowSprite(tubeCols[i], 2.2, 0.25);
    glow.scale.set(w - 1, 0.7, 1);
    glow.position.set(0, h - 0.2, z);
    scene.add(glow);
    tubes.push({ m, base: new THREE.Color(tubeCols[i]), i });
  });

  // --- Pixel-Bilder an den Wänden (das Alien winkt) ---
  const alien = [pixelTex(SPRITES.alienA, '#39ff14'), pixelTex(SPRITES.alienB, '#39ff14')];
  const aliens = [];
  const put = (tex, side, z, y, size) => {
    const ratio = tex.image.width / tex.image.height;
    return onWall(scene, side, tex, size * ratio, size, z, y);
  };
  aliens.push(put(alien[0], 'left', 9.5, 4.7, 1.0));
  put(pixelTex(SPRITES.heart, '#ff2bd6'), 'left', 5.5, 4.7, 1.0);
  put(pixelTex(SPRITES.coin, '#ffd23f'), 'left', 0.8, 4.7, 1.0);
  put(pixelTex(SPRITES.star, '#ffe600'), 'right', 9.0, 4.7, 1.0);
  aliens.push(put(alien[0], 'right', -10.5, 4.7, 1.0));
  put(pixelTex(SPRITES.stick, '#00e5ff'), 'left', -10.5, 4.7, 1.0);
  // an der Rückwand links und rechts vom Schild
  const back = (tex, x) => {
    const ratio = tex.image.width / tex.image.height;
    return plane(scene, tex, 1.1 * ratio, 1.1, [x, h - 1.6, -d / 2 + 0.06]);
  };
  aliens.push(back(alien[0], -7.6));
  back(pixelTex(SPRITES.heart, '#ff2bd6'), 7.6);

  // --- INSERT COIN über der Tür (innen) und PRESS START über der Insel ---
  const insert = plane(scene, neonSignTex('INSERT COIN', '#ffe600', 1024, 256, 84), 4.2, 1.05, [0, 4.55, d / 2 - 0.06], Math.PI);
  const press = plane(scene, neonSignTex('PRESS START', '#ff2bd6', 1024, 256, 84), 3.2, 0.8, [0, h - 0.75, -1.5]);
  box(scene, [0.015, 0.5, 0.015], basic(0x555555), [-1.2, h - 0.25, -1.5]);
  box(scene, [0.015, 0.5, 0.015], basic(0x555555), [1.2, h - 0.25, -1.5]);
  const press2 = plane(scene, neonSignTex('HI-SCORE', '#00e5ff', 1024, 256, 100), 3.2, 0.8, [0, h - 0.75, -1.52], Math.PI);

  return {
    update(t, party) {
      // Lauflicht: immer eine von drei Birnen-Gruppen ist dunkel – sieht aus wie Laufen
      const speed = party ? 14 : 5;
      const step = Math.floor(t * speed) % 3;
      bulbMats.forEach((m, i) => m.color.setHex(i === step ? 0x40301a : 0xffe9a8));
      // Röhren: sanftes Pulsieren, bei Party Regenbogen
      for (const tb of tubes) {
        if (party) tb.m.color.setHSL((t * 0.5 + tb.i * 0.2) % 1, 1, 0.55);
        else tb.m.color.copy(tb.base).multiplyScalar(0.75 + 0.25 * Math.sin(t * 2 + tb.i));
      }
      // Alien winkt
      const frame = alien[Math.floor(t * 2) % 2];
      for (const a of aliens) if (a.material.map !== frame) { a.material.map = frame; a.material.needsUpdate = true; }
      // INSERT COIN blinkt
      insert.material.opacity = Math.floor(t * 1.5) % 2 ? 1 : 0.25;
      press.material.opacity = Math.floor(t * 1.2 + 0.5) % 2 ? 1 : 0.35;
      press2.material.opacity = 1;
    },
  };
}

// ======================================================================
//  Deine Wohnung in HOUSE 7: Kleiderschrank, Regal mit gewonnenen Preisen, Bett, Sofa, Fernseher
//  (das Haus selbst baut town.js – hier kommt nur die Einrichtung)
// ======================================================================
function buildApartment(scene, solid, house) {
  const { x: cx, z: cz, w, d } = house;
  const L = cx - w / 2 + 0.2, R = cx + w / 2 - 0.2, B = cz - d / 2 + 0.2, F = cz + d / 2 - 0.2;
  const CEIL = 3.2;
  // Boden (Holz) + Decke
  const wood = canvasTex(128, 128, (g, W, H) => {
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 ? '#8a5a34' : '#7a4e2c';
      g.fillRect(0, i * 16, W, 16);
      g.fillStyle = 'rgba(0,0,0,0.2)';
      g.fillRect((i * 37) % W, i * 16, 2, 16);
    }
  });
  wood.wrapS = wood.wrapT = THREE.RepeatWrapping;
  wood.repeat.set(3, 3);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.4, d - 0.4), new THREE.MeshBasicMaterial({ map: wood }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(cx, 0.012, cz);
  scene.add(floor);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.4, d - 0.4), basic(0xcfc2ad));
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set(cx, CEIL, cz);
  scene.add(ceil);
  box(scene, [0.8, 0.05, 0.8], basic(0xfff3d6), [cx, CEIL - 0.03, cz]);
  const light = new THREE.PointLight(0xffd9a0, 10, 9, 2);
  light.position.set(cx, CEIL - 0.4, cz);
  scene.add(light);
  // Teppich
  const rug = new THREE.Mesh(new THREE.CircleGeometry(1.4, 28), basic(0x7c4dff));
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(cx, 0.02, cz + 0.6);
  scene.add(rug);

  // Kleiderschrank (linke Wand)
  const ward = group(scene, L + 0.35, cz - 0.4);
  box(ward, [0.7, 2.3, 1.6], basic(0x5a3a22), [0, 1.15, 0]);
  box(ward, [0.02, 2.1, 0.02], basic(0x2a1a10), [0.36, 1.15, 0]);
  for (const s of [-1, 1]) box(ward, [0.04, 0.25, 0.04], basic(0xffd23f), [0.37, 1.2, s * 0.12]);
  plane(scene, neonSignTex('WARDROBE', '#ff4fa3', 1024, 256, 100), 1.4, 0.35, [L + 0.03, 2.65, cz - 0.4], Math.PI / 2);
  solid(ward);

  // Regal mit deinen Preisen (Rückwand)
  const shelfG = group(scene, cx, B + 0.25);
  for (const y of [0.9, 1.7]) box(shelfG, [4.2, 0.06, 0.4], basic(0x6b4422), [0, y, 0]);
  for (const x of [-2.1, 2.1]) box(shelfG, [0.06, 1.9, 0.4], basic(0x6b4422), [x, 0.95, 0]);
  plane(scene, neonSignTex('MY PRIZES', '#39ff14', 1024, 256, 100), 2.2, 0.55, [cx, 2.4, B + 0.03]);
  solid(shelfG);
  const shelfItems = new THREE.Group();
  scene.add(shelfItems);
  const KIND = { 'SUPER TEDDY': [teddy, 0xff9ec7], 'ROBOT': [robot, 0x00e5ff], 'BOUNCY BALL': [bouncy, 0xff2bd6], 'ROCKET': [rocket, 0xff3b3b], 'CANDY': [bouncy, 0xffe600] };

  // Bett (rechte Wand hinten)
  const bed = group(scene, R - 0.8, B + 1.4);
  box(bed, [1.5, 0.45, 2.3], basic(0x5a3a22), [0, 0.225, 0]);
  box(bed, [1.4, 0.18, 2.2], basic(0xf4efe6), [0, 0.54, 0]);
  box(bed, [1.42, 0.2, 1.4], basic(0x2b8cff), [0, 0.6, 0.35]);
  box(bed, [0.9, 0.14, 0.45], basic(0xffffff), [0, 0.7, -0.8]);
  box(bed, [1.5, 0.9, 0.08], basic(0x5a3a22), [0, 0.6, -1.15]);
  solid(bed);

  // Sofa + Fernseher
  const sofa = group(scene, cx - 0.9, cz + 1.4, Math.PI / 2);   // schaut zum Fernseher
  box(sofa, [2.0, 0.45, 0.8], basic(0xc41f6a), [0, 0.3, 0]);
  box(sofa, [2.0, 0.55, 0.2], basic(0xa0185a), [0, 0.7, -0.35]);
  for (const s of [-1, 1]) box(sofa, [0.2, 0.6, 0.8], basic(0xa0185a), [s * 1.0, 0.4, 0]);
  solid(sofa);
  const tvTex = canvasTex(512, 288, (g, W, H) => {
    g.fillStyle = '#05020a'; g.fillRect(0, 0, W, H);
    g.textAlign = 'center';
    neonText(g, 'NEON', W / 2, 120, 60, '#ff2bd6', 20);
    neonText(g, 'ALLEY TV', W / 2, 200, 44, '#00e5ff', 16);
  });
  const tvStand = group(scene, R - 0.3, cz + 1.4);
  box(tvStand, [0.5, 0.5, 1.4], basic(0x3a2a20), [0, 0.25, 0]);
  box(tvStand, [0.08, 0.75, 1.3], basic(0x111111), [0, 0.95, 0]);
  solid(tvStand);
  plane(scene, tvTex, 1.2, 0.68, [R - 0.35, 0.95, cz + 1.4], -Math.PI / 2);
  // Pflanze + Schild über der Tür
  pottedPlant(scene, solid, L + 0.4, F - 0.4, 1);
  plane(scene, neonSignTex('HOME SWEET HOME', '#ffd27a', 1024, 256, 70), 2.4, 0.6, [cx, 2.85, F - 0.02], Math.PI);

  const door = house.homeDoor;
  return {
    door,
    spots: [
      { id: 'wardrobe', x: L + 0.75, z: cz - 0.4, nx: 1, nz: 0, label: 'Kleiderschrank öffnen', color: '#ff4fa3', reach: 2.2 },
      { id: 'shelf', x: cx, z: B + 0.5, nx: 0, nz: 1, label: 'Preise ansehen', color: '#39ff14', reach: 2.4 },
      { id: 'bed', x: R - 1.6, z: B + 1.4, nx: -1, nz: 0, label: 'Ausschlafen', color: '#2b8cff', reach: 2.2 },
      { id: 'tv', x: R - 0.4, z: cz + 1.4, nx: -1, nz: 0, label: 'Fernsehen', color: '#00e5ff', reach: 2.6 },
    ],
    setOpen(open) {
      door.mesh.visible = !open;
      door.locked = !open;
    },
    // Preise ins Regal stellen: jeder Preis bekommt einen Platz, die Anzahl steht darunter
    shelf(prizes) {
      while (shelfItems.children.length) shelfItems.remove(shelfItems.children[0]);
      const names = Object.keys(KIND);
      names.forEach((name, i) => {
        const n = prizes[name] || 0;
        const row = i < 3 ? 0 : 1;
        const col = row ? i - 3 : i;
        const x = cx + (row ? (col - 0.5) * 1.6 : (col - 1) * 1.35);
        const y = row ? 0.93 : 1.73;
        if (n > 0) {
          const [make, color] = KIND[name];
          const m = make(color);
          m.scale.setScalar(name === 'SUPER TEDDY' ? 1.3 : 1.1);
          m.position.set(x, y, B + 0.3);
          shelfItems.add(m);
        }
        const label = plane(shelfItems, canvasTex(256, 64, (g, W, H) => {
          g.fillStyle = n ? '#120a24' : '#2a2a33'; g.fillRect(0, 0, W, H);
          g.font = `20px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.fillStyle = n ? '#39ff14' : '#666';
          g.fillText(n ? `${name.split(' ').pop()} x${n}` : '???', W / 2, H / 2);
        }), 0.7, 0.17, [x, y - 0.1, B + 0.48]);
        label.renderOrder = 1;
      });
    },
  };
}
