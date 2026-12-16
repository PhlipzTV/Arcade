// Die Welt: helle Fläche draußen, Straße, das Arcade-Gebäude und die Einrichtung drinnen.
// Automaten selbst baut main.js – hier stehen nur ihre Stellplätze (MACHINE_SPOTS).

import * as THREE from 'three';
import {
  FONT, NEON, std, basic, glassMat, box, cyl, ball, group, canvasTex, neonText, neonSignTex, boardTex, row, plane,
} from './build.js';
import { buildTown } from './town.js';
import { initLook, GROUND, worldUV, skyDome, surf, LITE, car as car3d, CAR_COLORS, MAT, tbox, roomMat, ROOM_UV, dressWall, merge } from './townlook.js';
import { itemModel } from './items3d.js';
import { createCoins, createBeacon, glowSprite } from './money.js';

export { FONT, NEON };


// Halle (Innenmaße in Metern). Mitte der Halle = Punkt (0, 0).
export const HALL = { w: 20, d: 26, h: 6, wall: 0.4, doorW: 3.2, doorH: 3.4 };
const FRONT = HALL.d / 2;                      // Innenseite der Vorderwand
const FACADE = FRONT + HALL.wall;              // Außenseite der Vorderwand
export const SPAWN = { x: 0, z: FACADE + 7 };  // Startpunkt: draußen vor der Tür
export const WORLD_LIMIT = 90;                 // so weit kann man draußen laufen
const SKY = 0x07071a;                          // Nachthimmel
const FOG = 0x0d1532;                          // Dunst am Horizont (passt zum Himmel-Verlauf)
const STREET_Z = FACADE + 14;                  // Mitte der Straße

// Gewinne an der Preis-Theke (Preis in Tickets) – auch für main.js
export const PRIZES = [
  { id: 'keychain', name: 'NEON KEYCHAIN', price: 10, desc: 'Kleiner Leuchtanhänger für den Schlüsselbund.' },
  { id: 'dice', name: 'CHROME DICE', price: 40, desc: 'Zwei schwere Würfel aus Chrom.' },
  { id: 'figure', name: 'CYBER FIGURE', price: 80, desc: 'Sammelfigur mit leuchtendem Visier.' },
  { id: 'handheld', name: 'RETRO HANDHELD', price: 200, desc: 'Die Konsole für die Hosentasche.' },
  { id: 'katana', name: 'NEON KATANA', price: 500, desc: 'Der Hauptpreis. Leuchtet. Schneidet nichts.' },
];
// Geheime Preise: erst sichtbar, wenn man etwas Besonderes geschafft hat (check bekommt den Spielstand)
export const SECRET_PRIZES = [
  { id: 'token', name: 'GOLDEN TOKEN', price: 100, desc: 'Für alle, die den Code kennen.', hint: 'Finde den geheimen Party-Code.', check: (s) => s.party },
  { id: 'holo', name: 'HOLO CARD', price: 150, desc: 'Schimmert in allen Farben.', hint: 'Komm 5 Tage am Stück vorbei.', check: (s) => s.streak >= 5 },
  { id: 'jacket', name: 'COURIER JACKET', price: 150, desc: 'Nur für die schnellsten Pizza-Kuriere.', hint: 'Liefere 10 Pizzas aus.', check: (s) => s.pizzas >= 10 },
  { id: 'trophy', name: 'BOWLING TROPHY', price: 200, desc: 'Für 80+ Punkte auf der Bahn.', hint: 'Schaffe 80 Punkte beim Bowling.', check: (s) => s.bowling >= 80 },
  { id: 'diamond', name: 'NEON DIAMOND', price: 400, desc: 'Der seltenste Preis der Stadt.', hint: 'Verdiene insgesamt 500 Münzen.', check: (s) => s.earned >= 500 },
];
// alte Spielstände: frühere Preisnamen → neue
export const OLD_PRIZE_NAMES = { 'SUPER TEDDY': 'NEON KATANA', ROBOT: 'RETRO HANDHELD', 'BOUNCY BALL': 'CYBER FIGURE', ROCKET: 'CHROME DICE', CANDY: 'NEON KEYCHAIN' };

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
  const aniso = Math.min(LITE ? 4 : 8, renderer.capabilities.getMaxAnisotropy());   // höher kostet viel Tempo, sieht man kaum

  const solid = (obj) => {
    obj.updateWorldMatrix(true, true);   // auch die Eltern-Gruppe, sonst stimmt die Position nicht
    colliders.push(new THREE.Box3().setFromObject(obj));
    return obj;
  };

  initLook(renderer);              // Oberflächen + Materialien für draußen (townlook.js)
  buildOutside(scene, aniso);
  buildHall(scene, aniso, pulse, solid);
  buildReception(scene, solid);
  buildPrizeCorner(scene, solid);
  buildTicketKiosk(scene, solid);
  buildIsland(scene, solid);
  buildAirHockey(scene, solid);
  buildLounge(scene, solid);
  buildSecretCorner(scene);
  const secretLight = scene.userData.secretLight;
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
    { id: 'snack', x: R + 0.45, z: FRONT - 8.6, nx: 1, nz: 0, label: 'Snack ziehen', color: '#ff7a1a' },
    { id: 'drink', x: R + 0.45, z: FRONT - 7.4, nx: 1, nz: 0, label: 'Getränk ziehen', color: '#00e5ff' },
    { id: 'kiosk', x: 4.5, z: FRONT - 3.5, nx: -1, nz: 0, label: 'Tickets zählen', color: '#ff7a1a' },
    { id: 'prizes', x: -R - 2.4, z: FRONT - 5, nx: -1, nz: 0, label: 'Tickets eintauschen', color: '#ff2d95', reach: 3 },
    { id: 'claw', ...xz(islandSpot(0)), nx: 0, nz: 1, label: 'CLAW spielen', color: '#ff2d95' },
    { id: 'hockey', x: 5.5, z: -6.5, label: 'AIR HOCKEY spielen', color: '#00e5ff' },
    { id: 'jukebox', x: JUKEBOX.x, z: JUKEBOX.z, nx: -1, nz: 0, label: 'Musik wechseln', color: '#ffc23d' },
    ...PINBALLS.map((p, i) => ({ id: 'pinball', index: i, x: PIN_X - 0.7, z: p.z, nx: -1, nz: 0, label: `${p.title} Flipper spielen`, color: p.color })),
    ...HOOPS.map((h, i) => ({ id: 'hoops', index: i, x: h.x, z: HOOP_Z + 1.3, nx: 0, nz: 1, label: 'Korb werfen', color: i ? '#00e5ff' : '#ff7a1a' })),
    { id: 'photo', x: BOOTH.x + 0.7, z: BOOTH.z, nx: 1, nz: 0, label: 'Foto machen', color: '#ff2d95' },
    { id: 'sofa', x: -HALL.w / 2 + 1.45, z: FRONT - 12, nx: 1, nz: 0, label: 'Unter den Kissen suchen', color: '#8a3dff', reach: 2 },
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
  // Licht-Zonen: Jede echte Lampe kostet bei JEDEM Bildpunkt Rechenzeit, auch wenn sie weit weg ist.
  // Darum brennen die Hallen-Lampen nur, wenn du in der Halle bist (bzw. an der Tür),
  // draußen dafür die Laden-Lampe (town.js) – oder in der Wohnung deren Lampe.
  // Drinnen und draußen sind es dann jeweils immer gleich viele Lampen (kein Ruckeln beim Wechseln).
  let zone = '';
  function setLightZone(z) {
    if (z === zone) return;
    zone = z;
    const hall = z === 'hall';
    hallLights.forEach((l) => { l.visible = hall; });
    secretLight.visible = hall;
    town.shopLight.visible = z === 'town';
    home.light.visible = z === 'home';
  }
  const lightZone = (p) => {
    if (Math.abs(p.x) < HALL.w / 2 + 2 && p.z < FACADE + 3 && p.z > -HALL.d / 2 - 2) return 'hall';
    return home.inside(p) ? 'home' : 'town';
  };
  // alle Zonen einmal vorab "vorbereiten", damit der erste Wechsel nicht hakt
  function prewarm(renderer, camera) {
    for (const z of ['town', 'home', 'hall']) { setLightZone(z); renderer.compile(scene, camera); }
  }
  setLightZone('hall');

  function update(t, dt, state) {
    if (state.player) setLightZone(lightZone(state.player));
    dance.update(t, dt, state);
    jukebox.update(t, state);
    cars.update(dt);
    town.update(t, state.player);
    beacon.update(t);
    disco.update(t, dt, state);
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
    buildings: [{ name: 'NEON ALLEY', x: 0, z: 0, w: HALL.w + 2 * HALL.wall, d: HALL.d + 2 * HALL.wall, color: '#ff2d95' }, ...town.buildings],
    streetZ: STREET_Z,
  };
  // wie hoch darf die Kamera hier höchstens? (Halle 6 m, Läden/Wohnung 3,2 m, draußen offen)
  const camCeiling = (p) => insideHall(p) ? 5.6 : (town.inRoom(p) || home.inside(p)) ? 2.85 : 4.2;
  return { colliders, pulse, spots, update, prewarm, camCeiling, fame, insideHall, fx, map, targets: town.targets, mannequins: town.mannequins, homeDoor: home.door };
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
  scene.fog = new THREE.Fog(FOG, 35, 170);
  const sky = skyDome(scene);           // Himmel mit Farbverlauf (oben fast schwarz, am Horizont blau)
  // Himmelslicht (oben bläulich, unten dunkel) + Mondlicht: gibt Figuren, Automaten und Hauswänden Form.
  // Himmel kühl-bläulich, vom Boden kommt etwas warmes Laternenlicht zurück (wirkt natürlicher auf Haut)
  scene.add(new THREE.HemisphereLight(0x95a3cc, 0x3a2a24, 1.15));
  const moonLight = new THREE.DirectionalLight(0xd6deff, 0.95);
  moonLight.position.set(-0.4, 1, 0.6);
  scene.add(moonLight);

  // Sterne (feste Punkte am Himmel, ohne Nebel)
  const starPos = [];
  for (let i = 0; i < 900; i++) {
    const a = Math.random() * Math.PI * 2;
    const up = 0.1 + Math.pow(Math.random(), 0.7) * 0.9;
    const r = 185;
    starPos.push(Math.cos(a) * r * Math.sqrt(1 - up * up), up * r, Math.sin(a) * r * Math.sqrt(1 - up * up));
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, fog: false }));
  stars.frustumCulled = false;
  sky.add(stars);
  // Mond mit Schein
  const moon = new THREE.Mesh(new THREE.SphereGeometry(6, 24, 16), new THREE.MeshBasicMaterial({ color: 0xeef2ff, fog: false }));
  moon.position.set(-60, 95, -130);
  sky.add(moon);
  const moonGlow = glowSprite(0xbfd4ff, 60, 0.3);
  moonGlow.material.fog = false;
  moonGlow.position.copy(moon.position);
  sky.add(moonGlow);

  // Boden überall: Steinplatten (townlook.js), wie ein Gehweg
  const flat = (mat, w, d, x, z, y, s) => {
    const g = new THREE.PlaneGeometry(w, d);
    g.rotateX(-Math.PI / 2);
    g.translate(x, y, z);
    worldUV(g, s);
    const m = new THREE.Mesh(g, mat);
    scene.add(m);
    return m;
  };
  // Reihenfolge beim Malen: großer Boden ZULETZT (nach allem anderen Festen), dann malt die Grafikkarte
  // nur die Stellen, die man wirklich sieht – nicht erst den ganzen Boden und dann alles darüber.
  // Unter der Halle selbst liegt kein Boden (4 Stücke rundherum) – den sähe man eh nie.
  const HX = HALL.w / 2 + HALL.wall, HZ = FACADE;
  for (const [w, d, x, z] of [
    [400, 200 - HZ, 0, (HZ + 200) / 2], [400, 200 - HZ, 0, -(HZ + 200) / 2],
    [200 - HX, 2 * HZ, (HX + 200) / 2, 0], [200 - HX, 2 * HZ, -(HX + 200) / 2, 0],
  ]) flat(GROUND.sidewalk, w, d, x, z, -0.02, GROUND.flagS).renderOrder = 2;
  // Straße: Asphalt, Bordsteine, gelbe Mittellinie
  flat(GROUND.asphalt, 400, 7, 0, STREET_Z, 0, GROUND.asphS).renderOrder = 1;
  const curbs = [];
  for (const dz of [-3.5, 3.5]) {
    const c = new THREE.BoxGeometry(400, 0.1, 0.3);
    c.translate(0, 0.03, STREET_Z + dz);
    worldUV(c, GROUND.stoneS);
    curbs.push(c);
  }
  curbs.forEach((c) => scene.add(new THREE.Mesh(c, GROUND.curb)));
  const lineMat = new THREE.MeshLambertMaterial({ color: 0xa8862e });
  for (let x = -198; x < 198; x += 4) {
    if (Math.abs(x) < 3) continue;                  // Zebrastreifen
    const s = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.12), lineMat);
    s.rotation.x = -Math.PI / 2;
    s.position.set(x, 0.004, STREET_Z);
    scene.add(s);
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
      // dunkler Teppich, das Muster schimmert leicht
      const tex = carpetTexture(aniso);
      return new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.6, roughness: 0.95 });
    })(),
  );
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);

  // Wände: innen dunkel-lila, außen etwas heller
  const inMat = std(0x1a1030, { roughness: 0.85 });
  const outMat = surf('brick', 0x9a8aa8);         // außen: Backstein (townlook.js), etwas ins Lila – die Halle sticht heraus
  // Reihenfolge der Seiten eines Kastens: +x, -x, +y, -y, +z, -z
  const wallBox = (size, pos, innerSide) => {
    const mats = Array(6).fill(outMat);
    mats[innerSide] = inMat;
    const geo = new THREE.BoxGeometry(...size);
    geo.translate(...pos);
    worldUV(geo, 0.35, innerSide);
    geo.translate(-pos[0], -pos[1], -pos[2]);
    const m = new THREE.Mesh(geo, mats);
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

  // Echtes Gebäude drumherum: Sockel, Pfeiler, Gesims, Attika, Tür aus Stein, Fenster an den Seiten
  buildHallShell(scene, outMat);

  // Neon außen: Kante unter dem Gesims, Ecken, Türrahmen (vor den Stein-Teilen)
  const fz = FACADE + 0.04;
  box(scene, [w + 2 * t - 1.4, 0.08, 0.08], basic(NEON.pink), [0, h - 0.34, fz]);
  for (const x of [-(w / 2 + t), w / 2 + t]) box(scene, [0.1, h - 0.3, 0.1], basic(NEON.cyan), [x, (h - 0.3) / 2, FACADE + 0.22]);
  for (const x of [-(doorW / 2 + 0.05), doorW / 2 + 0.05]) {
    box(scene, [0.1, doorH, 0.1], basic(NEON.cyan), [x, doorH / 2, FACADE + 0.2]);
  }
  box(scene, [doorW + 0.2, 0.1, 0.1], basic(NEON.cyan), [0, doorH, FACADE + 0.2]);

  // Großes Schild über der Tür (auf einer dunklen Schildtafel)
  box(scene, [8.4, 2.2, 0.08], MAT.dark, [0, 4.75, FACADE + 0.04]);
  const outSign = plane(scene, facadeSignTex(), 8, 2, [0, 4.75, FACADE + 0.09]);
  pulse.push(outSign.material);
  // "OPEN"-Schild neben der Tür
  scene.userData.openSign = plane(scene, neonSignTex('OPEN', '#ff3b3b', 512, 256, 90), 1.6, 0.8, [3.4, 2.2, fz + 0.01]).material;

  // Schild innen an der Rückwand
  const inSign = plane(scene, neonSignTex('NEON ALLEY', '#ff2d95', 1024, 256, 92), 10, 2.5, [0, h - 1.6, -d / 2 + 0.05]);
  pulse.push(inSign.material);

  // Neon-Rahmen an der Decke über der Doppelreihe
  const yC = h - 0.08;
  box(scene, [6, 0.06, 0.06], basic(NEON.pink), [0, yC, 0.1]);
  box(scene, [6, 0.06, 0.06], basic(NEON.pink), [0, yC, -3.1]);
  box(scene, [0.06, 0.06, 3.2], basic(NEON.pink), [-3, yC, -1.5]);
  box(scene, [0.06, 0.06, 3.2], basic(NEON.pink), [3, yC, -1.5]);

  // Licht
  scene.add(new THREE.AmbientLight(0x6a5acd, 0.25));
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

// Die Halle von außen: ein Backsteinbau wie die Häuser in der Stadt, aber mit Neon (sticht heraus)
function buildHallShell(scene, brick) {
  const { w, d, h, wall: t, doorW, doorH } = HALL;
  const X = w / 2 + t, Z = d / 2 + t;                  // Außenmaße (halb)
  const stone = [], bricks = [];
  const S = (list, size, pos) => { const g = new THREE.BoxGeometry(...size); g.translate(...pos); worldUV(g, list === stone ? 0.5 : 1); list.push(g); };
  // Sockel ringsum (vorne mit Lücke für die Tür)
  S(stone, [2 * X + 0.16, 0.6, 0.08], [0, 0.3, -Z - 0.04]);
  for (const k of [-1, 1]) S(stone, [0.08, 0.6, 2 * Z + 0.16], [k * (X + 0.04), 0.3, 0]);
  const sideL = X - (doorW / 2 + 0.4);
  for (const k of [-1, 1]) S(stone, [sideL, 0.6, 0.08], [k * (doorW / 2 + 0.4 + sideL / 2), 0.3, Z + 0.04]);
  // Kranzgesims (ringsum) + Attika aus Backstein mit Steinabdeckung
  for (const k of [-1, 1]) {
    S(stone, [2 * X + 0.5, 0.34, 0.25], [0, h - 0.03, k * (Z + 0.125)]);
    S(stone, [0.25, 0.34, 2 * Z], [k * (X + 0.125), h - 0.03, 0]);
    S(bricks, [2 * X, 0.75, 0.3], [0, h + 0.5, k * (Z - 0.15)]);
    S(bricks, [0.3, 0.75, 2 * Z - 0.6], [k * (X - 0.15), h + 0.5, 0]);
    S(stone, [2 * X + 0.1, 0.08, 0.4], [0, h + 0.91, k * (Z - 0.15)]);
    S(stone, [0.4, 0.08, 2 * Z], [k * (X - 0.15), h + 0.91, 0]);
  }
  // Pfeiler vorne an den Ecken + Stein-Umrahmung der Tür
  for (const k of [-1, 1]) {
    S(stone, [0.7, h - 0.2, 0.18], [k * (X - 0.35), (h - 0.2) / 2, Z + 0.09]);
    S(stone, [0.4, doorH + 0.3, 0.14], [k * (doorW / 2 + 0.2), (doorH + 0.3) / 2, Z + 0.07]);
  }
  S(stone, [doorW + 1.0, 0.3, 0.16], [0, doorH + 0.15, Z + 0.08]);
  // Pfeiler an den Seiten (zwischen den Fenstern) und hinten
  for (let i = 0; i < 8; i++) for (const k of [-1, 1]) S(stone, [0.16, h - 0.2, 0.55], [k * (X + 0.08), (h - 0.2) / 2, -11.9 + i * 3.4]);
  for (const x of [-8.5, -5.1, -1.7, 1.7, 5.1, 8.5]) S(stone, [0.55, h - 0.2, 0.16], [x, (h - 0.2) / 2, -Z - 0.08]);
  scene.add(new THREE.Mesh(merge(stone), surf('stone', 0xc8c0b4)));
  scene.add(new THREE.Mesh(merge(bricks), brick));
  // hohe Fenster an den Seiten und hinten – dahinter schimmert lila Neon
  const glow = new THREE.MeshBasicMaterial({ color: 0x3a1a5c });
  const shell = new THREE.Group();
  scene.add(shell);
  for (const side of ['+x', '-x', '-z']) dressWall(shell, side, X, Z, { rows: [2.6], wh: 2.2, ww: 1.4, gap: 3.4, pane: glow, course: 0.6 });
}

function carpetTexture(aniso) {
  // dunkler Teppich mit feinem Sechseck-Muster – nur ein Hauch Farbe
  const tex = canvasTex(512, 512, (g) => {
    g.fillStyle = '#0b0912';
    g.fillRect(0, 0, 512, 512);
    // feines Rauschen (Teppich-Fasern)
    for (let i = 0; i < 4000; i++) {
      g.fillStyle = `rgba(255,255,255,${Math.random() * 0.03})`;
      g.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
    }
    const r = 32, hx = r * Math.sqrt(3);
    g.lineWidth = 2;
    for (let row = -1; row < 12; row++) {
      for (let col = -1; col < 10; col++) {
        const cx = col * hx + (row % 2 ? hx / 2 : 0);
        const cy = row * r * 1.5;
        g.strokeStyle = (row * 7 + col * 3) % 11 === 0 ? 'rgba(255,45,149,0.55)' : (row + col) % 9 === 0 ? 'rgba(0,225,255,0.45)' : 'rgba(138,61,255,0.16)';
        g.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = Math.PI / 6 + k * Math.PI / 3;
          const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
          if (k) g.lineTo(x, y); else g.moveTo(x, y);
        }
        g.closePath();
        g.stroke();
      }
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(HALL.w / 5, HALL.d / 5);
  tex.anisotropy = aniso;
  return tex;
}

function facadeSignTex() {
  return canvasTex(1024, 256, (g) => {
    g.textAlign = 'left';
    // "NEON ALLEY" – NEON pink, ALLEY türkis, darüber klein "welcome to"
    const size = 96;
    const x = (1024 - 10 * size) / 2;
    neonText(g, 'welcome to', x + 8, 52, 34, '#ffc23d', 22);
    neonText(g, 'NEON', x, 170, size, '#ff2d95', 40);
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
  onWall(scene, 'left', boardTex(768, 512, '#ffc23d', [
    ['PRICE LIST', 40, '#ffc23d', 80],
    [row('GAMES', '1-2 COINS'), 24, '#fff', 180],
    [row('WIN', 'TICKETS'), 24, '#fff', 240],
    [row('TRADE THEM', 'PRIZES'), 24, '#fff', 300],
    [row('SECRETS', '???'), 24, '#fff', 360],
    ['GOOD LUCK', 20, '#ff2d95', 440],
  ]), 3.6, 2.4, z, 2.6);
}

// ======================================================================
//  Preis-Theke (vorne rechts) mit Regal voller Gewinne
// ======================================================================
function buildPrizeCorner(scene, solid) {
  const z = FRONT - 5;
  const g = group(scene, HALL.w / 2 - 2.4, z);
  box(g, [0.8, 0.85, 6], std(0x15121e), [0, 0.425, 0]);
  box(g, [0.8, 0.4, 6], glassMat(), [0, 1.05, 0]);
  box(g, [0.9, 0.04, 6.1], std(0x2a2733, { roughness: 0.25, metalness: 0.4 }), [0, 1.27, 0]);
  box(g, [0.02, 0.03, 6], basic(NEON.pink), [-0.41, 0.78, 0]);
  box(g, [0.02, 0.03, 6], basic(NEON.cyan), [-0.41, 0.12, 0]);
  // kleine Preise in der Glasvitrine
  PRIZES.slice(0, 3).forEach((p, i) => {
    for (let k = 0; k < 2; k++) {
      const m = itemModel(p);
      m.position.set(k ? 0.15 : -0.15, 0.87, -2.2 + i * 2.1 + k * 0.5);
      m.rotation.y = -Math.PI / 2;
      g.add(m);
    }
  });
  solid(g);

  // Regal an der Wand: dunkles Metall, jedes Fach mit Lichtleiste
  const shelf = group(scene, HALL.w / 2 - 0.3, z);
  const metal = std(0x1c1a24, { roughness: 0.35, metalness: 0.6 });
  for (const y of [0.7, 1.45, 2.2]) {
    box(shelf, [0.55, 0.05, 6], metal, [0, y, 0]);
    box(shelf, [0.02, 0.02, 6], basic(NEON.cyan), [-0.27, y + 0.03, 0]);
  }
  for (const sz of [-3, 3]) box(shelf, [0.55, 2.25, 0.05], metal, [0, 1.12, sz]);
  const put = (p, y, sz, scale = 1.4) => {
    const m = itemModel(p);
    m.scale.setScalar(scale);
    m.position.set(0, y, sz);
    m.rotation.y = -Math.PI / 2;
    shelf.add(m);
  };
  [0, 1, 2, 3, 2, 1, 0].forEach((k, i) => put(PRIZES[k], 0.725, -2.55 + i * 0.85));
  [1, 3, 2, 3, 1].forEach((k, i) => put(PRIZES[k], 1.475, -2.4 + i * 1.2));
  put(PRIZES[4], 2.225, 0, 2);                                       // Hauptpreis oben in der Mitte
  for (const sz of [-1.9, 1.9]) {                                    // geheime Preise: nur Umrisse
    const m = itemModel(SECRET_PRIZES[sz < 0 ? 0 : 4]);
    m.traverse((o) => { if (o.isMesh) o.material = basic(0x050408); });
    m.scale.setScalar(1.6);
    m.position.set(0, 2.225, sz);
    m.rotation.y = -Math.PI / 2;
    shelf.add(m);
  }
  plane(scene, neonSignTex('???', '#8a3dff', 512, 256, 110), 0.8, 0.4, [HALL.w / 2 - 0.58, 2.95, z - 1.9], -Math.PI / 2);
  plane(scene, neonSignTex('???', '#8a3dff', 512, 256, 110), 0.8, 0.4, [HALL.w / 2 - 0.58, 2.95, z + 1.9], -Math.PI / 2);
  solid(shelf);

  // Preisliste darüber
  onWall(scene, 'right', boardTex(1024, 420, '#ff2d95', [
    ['PRIZES', 40, '#ff2d95', 70],
    ...[...PRIZES].reverse().map((p, i) => [row(p.name, p.price + ' TICKETS'), 22, '#fff', 140 + i * 46]),
    ['+ SECRET PRIZES ???', 18, '#8a3dff', 384],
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
    neonText(c, 'TICKETS', w / 2, h / 2 + 4, 64, '#ff7a1a', 24);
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
    neonText(c, 'CLAW', w / 2, h / 2 + 4, 64, '#ff2d95', 24);
  });
  const topMats = Array(6).fill(body);
  topMats[4] = new THREE.MeshBasicMaterial({ map: topTex });
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.35, 1.0), topMats);
  top.position.y = 2.175;
  g.add(top);

  // kleine Preise im Kasten (Figuren, Würfel, Anhänger)
  for (let i = 0; i < 12; i++) {
    const m = itemModel(PRIZES[i % 3]);
    m.scale.setScalar(0.8);
    m.position.set(-0.38 + (i % 4) * 0.25, 0.95, -0.3 + Math.floor(i / 4) * 0.28);
    m.rotation.set((i % 3) * 0.3, i * 1.3, (i % 2) * 0.4);
    g.add(m);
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

  onWall(scene, 'left', neonSignTex('CHILL ZONE', '#8a3dff', 1024, 256, 80), 4, 1, z, 3.3);

  vending(scene, solid, FRONT - 8.6, 'SNACKS', '#ff7a1a', 'snack');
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
    const cols = ['#ff2d95', '#00e5ff', '#ffc23d', '#2dffc4', '#ff7a1a', '#8a3dff', '#ff3b3b'];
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
  scene.userData.secretLight = l;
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
function buildWallDecor(scene) {
  onWall(scene, 'right', neonSignTex('GAME ON', '#00e1ff'), 4.6, 1.15, 0.5, 4.75);
  onWall(scene, 'right', neonSignTex('AIR HOCKEY', '#00e1ff', 1024, 256, 80), 3.6, 0.9, -6.5, 3.4);
  onWall(scene, 'left', neonSignTex('PLAY', '#ff2d95'), 3.2, 0.8, -6.5, 4.3);
}

// ======================================================================
//  Tanzfläche: Felder leuchten unter den Füßen und im Takt der Musik
// ======================================================================
const DANCE_COLORS = [NEON.pink, NEON.cyan, NEON.purple].map((c) => new THREE.Color(c));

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
    neonText(x, name ? '♪ ' + name : 'PRESS FOR MUSIC', 256, 66, name ? 34 : 26, name ? '#ffc23d' : '#00e5ff', 14);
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
      g.strokeStyle = '#ffc23d';
      g.lineWidth = 8;
      g.shadowColor = '#ffc23d';
      g.shadowBlur = 24;
      g.strokeRect(14, 14, 996, 484);
      g.shadowBlur = 0;
      g.textAlign = 'center';
      neonText(g, 'HALL OF FAME', 512, 70, 44, '#ffc23d', 18);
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
    { g: car3d(CAR_COLORS[1]), lane: STREET_Z + 1.7, dir: 1 },
    { g: car3d(CAR_COLORS[0]), lane: STREET_Z - 1.7, dir: -1 },
  ];
  for (const car of cars) {
    scene.add(car.g);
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
  { z: -2.6, title: 'GALAXY', color: '#8a3dff' },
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
      c.fillStyle = '#ff2d95'; c.beginPath(); c.arc(x, y, 8, 0, Math.PI * 2); c.fill();
    }
    // Bahnen + Pfeile
    c.strokeStyle = '#ffc23d'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(10, 250); c.lineTo(10, 30); c.quadraticCurveTo(10, 6, 40, 6); c.lineTo(118, 6); c.stroke();
    c.fillStyle = '#2dffc4';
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
      c.fillStyle = '#ffc23d';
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
      const b = cyl(g, 0.025, 0.025, 0.03, basic(0xffc23d), [x, 0.92, 0.6], 8);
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
  flying.userData.dynamic = true;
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
  cyl(g, 0.2, 0.2, 0.05, std(0x8a3dff), [0.15, 0.55, -0.1], 16);
  cyl(g, 0.04, 0.04, 0.55, std(0x888888), [0.15, 0.27, -0.1], 8);
  box(g, [0.5, 0.35, 0.04], basic(0x111111), [0.15, 1.45, -0.58]);
  const flash = new THREE.MeshBasicMaterial({ color: 0x666666 });
  flash.userData.live = true;
  box(g, [0.3, 0.08, 0.04], flash, [0.15, 1.75, -0.57]);
  // Schild oben
  plane(g, neonSignTex('PHOTO', '#ff2d95', 512, 128, 64), 1.3, 0.33, [0, 2.65, 0.6]);
  // Beispiel-Fotostreifen außen an der Seite (zeigt später das letzte Foto)
  const photoMat = new THREE.MeshBasicMaterial({ map: canvasTex(128, 320, (c, w, h) => {
    c.fillStyle = '#fff'; c.fillRect(0, 0, w, h);
    const cols = ['#ff2d95', '#00e5ff', '#ffc23d'];
    for (let i = 0; i < 3; i++) {
      c.fillStyle = cols[i]; c.fillRect(10, 10 + i * 100, w - 20, 90);
      c.fillStyle = '#fff'; c.font = '40px sans-serif'; c.textAlign = 'center'; c.fillText(['☺', '✌', '★'][i], w / 2, 70 + i * 100);
    }
  }) });
  const side = plane(g, null, 0.32, 0.8, [0.755, 1.5, 0.15], Math.PI / 2);
  side.material = photoMat;
  photoMat.userData.live = true;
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

// ======================================================================
//  Spielhallen-Gefühl: Lauflichter, Neonröhren an der Decke, Pixel-Bilder,
//  blinkendes INSERT COIN. Alles leuchtet von selbst (keine echten Lampen = schnell).
// ======================================================================
function buildArcadeVibe(scene) {
  const { w, d, h } = HALL;

  // --- Neon-Rahmen um das Schild an der Rückwand und um die Tür (statt Glühbirnen) ---
  const frame = (cx, cy, z, fw, fh, color, rotY = 0) => {
    const g = new THREE.Group();
    g.position.set(cx, cy, z);
    g.rotation.y = rotY;
    scene.add(g);
    const m = basic(color);
    for (const y of [-fh / 2, fh / 2]) box(g, [fw, 0.035, 0.035], m, [0, y, 0.06]);
    for (const x of [-fw / 2, fw / 2]) box(g, [0.035, fh, 0.035], m, [x, 0, 0.06]);
  };
  frame(0, h - 1.6, -d / 2, 10.4, 2.7, NEON.cyan);
  frame(0, h - 1.6, -d / 2 + 0.02, 10.0, 2.4, NEON.pink);

  // --- Neonröhren quer unter der Decke (nur die drei Hausfarben) ---
  const tubeCols = [NEON.pink, NEON.cyan, NEON.purple, NEON.cyan, NEON.pink];
  const tubes = [];
  [9.5, 6.8, -4.6, -8.2, -11.2].forEach((z, i) => {
    const m = new THREE.MeshBasicMaterial({ color: tubeCols[i] });
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, w - 1.2, 8), m);
    tube.rotation.z = Math.PI / 2;
    tube.position.set(0, h - 0.12, z);
    scene.add(tube);
    const glow = glowSprite(tubeCols[i], 2.2, 0.18);
    glow.scale.set(w - 1, 0.6, 1);
    glow.position.set(0, h - 0.2, z);
    scene.add(glow);
    tubes.push({ m, base: new THREE.Color(tubeCols[i]), i });
  });

  // --- INSERT COIN über der Tür (innen) und PRESS START / HI-SCORE über der Doppelreihe ---
  const insert = plane(scene, neonSignTex('INSERT COIN', '#ffc23d', 1024, 256, 84), 4.2, 1.05, [0, 4.55, d / 2 - 0.06], Math.PI);
  plane(scene, neonSignTex('PRESS START', '#ff2d95', 1024, 256, 84), 3.2, 0.8, [0, h - 0.75, -1.5]);
  box(scene, [0.015, 0.5, 0.015], basic(0x333333), [-1.2, h - 0.25, -1.5]);
  box(scene, [0.015, 0.5, 0.015], basic(0x333333), [1.2, h - 0.25, -1.5]);
  plane(scene, neonSignTex('HI-SCORE', '#00e1ff', 1024, 256, 100), 3.2, 0.8, [0, h - 0.75, -1.52], Math.PI);

  return {
    update(t, party) {
      for (const tb of tubes) {
        if (party) tb.m.color.setHSL((t * 0.5 + tb.i * 0.2) % 1, 1, 0.55);
        else tb.m.color.copy(tb.base).multiplyScalar(0.8 + 0.2 * Math.sin(t * 1.5 + tb.i));
      }
      // INSERT COIN glimmt langsam statt hektisch zu blinken
      insert.material.opacity = 0.65 + 0.35 * Math.sin(t * 2);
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
  // Boden (Dielen) + Decke (Putz) – gleicher Look wie die Läden (townlook.js)
  const floor = new THREE.Mesh(worldUV(new THREE.PlaneGeometry(w - 0.4, d - 0.4), ROOM_UV.planks), roomMat('planks', 0xf0e4d8));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(cx, 0.012, cz);
  scene.add(floor);
  const ceil = new THREE.Mesh(worldUV(new THREE.PlaneGeometry(w - 0.4, d - 0.4), ROOM_UV.plaster), roomMat('plaster', 0xfff6ea));
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set(cx, CEIL, cz);
  scene.add(ceil);
  // runde Deckenlampe
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.08, 24), basic(0xfff3d6));
  lamp.position.set(cx, CEIL - 0.05, cz);
  scene.add(lamp);
  const light = new THREE.PointLight(0xffd9a0, 10, 9, 2);
  light.position.set(cx, CEIL - 0.4, cz);
  light.visible = false;               // an nur, wenn du drin bist (siehe setLightZone)
  scene.add(light);
  // Holzvertäfelung unten, Sockelleiste und Stuck an den Wänden (vorne nur Sockel + Stuck, da ist die Tür)
  const room = group(scene, cx, cz);
  const IW = R - L, ID = F - B;
  const panel = (len, x, z, rotY, front) => {
    if (!front) {
      tbox(room, [len, 1.0, 0.04], 'wood', 0xeed4b8, [x, 0.5, z], rotY);
      tbox(room, [len, 0.05, 0.07], 'wood', 0xd8bc9c, [x, 1.02, z], rotY);
    }
    tbox(room, [len, 0.12, 0.06], 'wood', 0x9a7a60, [x, 0.06, z], rotY);
    tbox(room, [len, 0.1, 0.1], 'plaster', 0xf4ece0, [x, CEIL - 0.05, z], rotY);
  };
  panel(IW, 0, B - cz + 0.02, 0);
  panel(ID, L - cx + 0.02, 0, Math.PI / 2);
  panel(ID, R - cx - 0.02, 0, Math.PI / 2);
  for (const s of [-1, 1]) panel((IW - 1.4) / 2, s * (0.7 + (IW - 1.4) / 4), F - cz - 0.02, 0, true);
  // Teppich: gedecktes Rot mit Rand
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.8), basic(0x5a2630));
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(cx, 0.018, cz + 0.6);
  scene.add(rug);
  const rugIn = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 1.5), basic(0x8a4048));
  rugIn.rotation.x = -Math.PI / 2;
  rugIn.position.set(cx, 0.02, cz + 0.6);
  scene.add(rugIn);

  // Kleiderschrank aus Holz (linke Wand)
  const ward = group(scene, L + 0.35, cz - 0.4);
  tbox(ward, [0.7, 2.3, 1.6], 'wood', 0xd8b090, [0, 1.15, 0]);
  tbox(ward, [0.76, 0.08, 1.66], 'wood', 0xb08868, [0, 2.32, 0]);
  box(ward, [0.02, 2.1, 0.02], basic(0x3a2416), [0.36, 1.15, 0]);
  for (const s of [-1, 1]) {
    tbox(ward, [0.02, 0.9, 0.6], 'wood', 0xe8c8a8, [0.36, 1.7, s * 0.4]);
    tbox(ward, [0.02, 0.9, 0.6], 'wood', 0xe8c8a8, [0.36, 0.6, s * 0.4]);
    box(ward, [0.04, 0.25, 0.04], basic(0xc9a54a), [0.38, 1.2, s * 0.12]);
  }
  plane(scene, neonSignTex('WARDROBE', '#ff4fa3', 1024, 256, 100), 1.4, 0.35, [L + 0.03, 2.65, cz - 0.4], Math.PI / 2);
  solid(ward);

  // Regal mit deinen Preisen (Rückwand)
  const shelfG = group(scene, cx, B + 0.25);
  tbox(shelfG, [4.2, 1.9, 0.03], 'wood', 0xb08868, [0, 0.95, -0.2]);
  for (const y of [0.1, 0.9, 1.7]) tbox(shelfG, [4.2, 0.06, 0.4], 'wood', 0xe8c8a8, [0, y, 0]);
  for (const x of [-2.1, 2.1]) tbox(shelfG, [0.06, 1.9, 0.4], 'wood', 0xd8b090, [x, 0.95, 0]);
  plane(scene, neonSignTex('MY PRIZES', '#2dffc4', 1024, 256, 100), 2.2, 0.55, [cx, 2.4, B + 0.06]);
  solid(shelfG);
  const shelfItems = new THREE.Group();
  shelfItems.userData.dynamic = true;
  scene.add(shelfItems);
  const ALL = [...PRIZES, ...SECRET_PRIZES];

  // Bett (rechte Wand hinten)
  const bed = group(scene, R - 0.8, B + 1.4);
  tbox(bed, [1.5, 0.45, 2.3], 'wood', 0xd0a880, [0, 0.225, 0]);
  box(bed, [1.4, 0.18, 2.2], basic(0xf4efe6), [0, 0.54, 0]);
  box(bed, [1.42, 0.2, 1.4], basic(0x34507a), [0, 0.6, 0.35]);
  box(bed, [0.9, 0.14, 0.45], basic(0xffffff), [0, 0.7, -0.8]);
  tbox(bed, [1.5, 1.1, 0.08], 'wood', 0xb08868, [0, 0.7, -1.15]);
  solid(bed);

  // Sofa + Fernseher
  const sofa = group(scene, cx - 0.9, cz + 1.4, Math.PI / 2);   // schaut zum Fernseher
  box(sofa, [2.0, 0.45, 0.8], basic(0x4a5a6a), [0, 0.3, 0]);
  box(sofa, [2.0, 0.55, 0.2], basic(0x3c4a58), [0, 0.7, -0.35]);
  for (const s of [-1, 1]) box(sofa, [0.2, 0.6, 0.8], basic(0x3c4a58), [s * 1.0, 0.4, 0]);
  for (const s of [-1, 1]) box(sofa, [0.4, 0.35, 0.12], basic(0xc9a54a), [s * 0.5, 0.65, -0.22]);
  solid(sofa);
  const tvTex = canvasTex(512, 288, (g, W, H) => {
    g.fillStyle = '#05020a'; g.fillRect(0, 0, W, H);
    g.textAlign = 'center';
    neonText(g, 'NEON', W / 2, 120, 60, '#ff2d95', 20);
    neonText(g, 'ALLEY TV', W / 2, 200, 44, '#00e5ff', 16);
  });
  const tvStand = group(scene, R - 0.3, cz + 1.4);
  tbox(tvStand, [0.5, 0.5, 1.4], 'wood', 0xb08868, [0, 0.25, 0]);
  box(tvStand, [0.08, 0.75, 1.3], basic(0x111111), [0, 0.95, 0]);
  solid(tvStand);
  plane(scene, tvTex, 1.2, 0.68, [R - 0.35, 0.95, cz + 1.4], -Math.PI / 2);
  // Pflanze + Schild über der Tür
  pottedPlant(scene, solid, L + 0.4, F - 0.4, 1);
  plane(scene, neonSignTex('HOME SWEET HOME', '#ffd27a', 1024, 256, 70), 2.4, 0.6, [cx, 2.85, F - 0.02], Math.PI);

  const door = house.homeDoor;
  return {
    door,
    light,
    inside: (p) => p.x > L - 0.3 && p.x < R + 0.3 && p.z > B - 0.3 && p.z < F + 0.6,
    spots: [
      { id: 'wardrobe', x: L + 0.75, z: cz - 0.4, nx: 1, nz: 0, label: 'Kleiderschrank öffnen', color: '#ff4fa3', reach: 2.2 },
      { id: 'shelf', x: cx, z: B + 0.5, nx: 0, nz: 1, label: 'Preise ansehen', color: '#2dffc4', reach: 2.4 },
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
      // 10 Plätze: unten die normalen Preise, oben die geheimen
      ALL.forEach((p, i) => {
        const n = prizes[p.name] || 0;
        const row = i < 5 ? 1 : 0;
        const x = cx + ((i % 5) - 2) * 0.8;
        const y = row ? 0.93 : 1.73;
        if (n > 0) {
          const m = itemModel(p);
          m.scale.setScalar(1.1);
          m.position.set(x, y, B + 0.3);
          shelfItems.add(m);
        }
        const label = plane(shelfItems, canvasTex(256, 64, (g, W, H) => {
          g.fillStyle = '#0b0a12'; g.fillRect(0, 0, W, H);
          g.font = `700 26px Rajdhani, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.fillStyle = n ? '#2dffc4' : '#555';
          g.fillText(n ? `${p.name}${n > 1 ? ' ×' + n : ''}` : '???', W / 2, H / 2);
        }), 0.7, 0.17, [x, y - 0.1, B + 0.48]);
        label.renderOrder = 1;
      });
    },
  };
}
