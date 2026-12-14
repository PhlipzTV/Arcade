import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';
import { MACHINES } from './machines.js';
import { buildWorld, MACHINE_SPOTS, SPAWN, WORLD_LIMIT, FONT, NEON } from './world.js';

// ======================================================================
//  Einstellungen
// ======================================================================
const SPEED = 4.5;                          // Laufgeschwindigkeit
const RADIUS = 0.35;                        // "Körperbreite" für Kollision
const INTERACT_DISTANCE = 2.6;              // wie nah man an einen Automaten muss

// ======================================================================
//  DOM
// ======================================================================
const $ = (id) => document.getElementById(id);
const startScreen = $('start');
const enterBtn = $('enter');
const promptEl = $('prompt');
const crosshair = $('crosshair');
const overlay = $('game-overlay');
const gameCanvas = $('game-canvas');
const gameTitle = $('game-title');
const gameBest = $('game-best');
const closeBtn = $('close-game');

// ======================================================================
//  Highscores (im Browser gespeichert)
// ======================================================================
function storageFor(id) {
  const key = 'arcade-best-' + id;
  return {
    get() {
      try {
        const v = localStorage.getItem(key);
        return v === null ? null : Number(v);
      } catch { return null; }
    },
    set(v) {
      try { localStorage.setItem(key, String(v)); } catch { /* egal */ }
      updateBest(id);
    },
  };
}

function updateBest(id) {
  const m = MACHINES.find((x) => x.id === id);
  const v = storageFor(id).get();
  gameBest.textContent = v === null ? '' : `BEST: ${v}${m?.unit || ''}`;
}

// ======================================================================
//  Sound (kleine Piepser, ganz ohne Dateien)
// ======================================================================
let audioCtx = null;
function beep(freq = 880, dur = 0.08, type = 'square', vol = 0.05) {
  try {
    audioCtx ??= new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.value = vol;
    o.connect(g).connect(audioCtx.destination);
    o.start();
    g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + dur);
    o.stop(audioCtx.currentTime + dur);
  } catch { /* kein Sound, auch okay */ }
}
function coinSound() {
  beep(988, 0.08);
  setTimeout(() => beep(1319, 0.25), 80);
}

// ======================================================================
//  Spiele öffnen / schließen
// ======================================================================
let controls = null;
let inGame = false;
let stopGame = null;
let currentMachine = null;

async function openGame(machine) {
  inGame = true;
  currentMachine = machine;
  if (controls?.isLocked) controls.unlock();
  coinSound();

  startScreen.classList.add('hidden');
  promptEl.classList.add('hidden');
  overlay.classList.remove('hidden');
  gameTitle.textContent = machine.title;
  gameTitle.style.color = machine.color;
  updateBest(machine.id);

  const ctx = gameCanvas.getContext('2d');
  if (!machine.load) {
    drawComingSoon(ctx, machine);
    return;
  }
  try {
    const mod = await machine.load();
    if (currentMachine !== machine) return; // schon wieder geschlossen
    stopGame = mod.start(gameCanvas, {
      color: machine.color,
      best: storageFor(machine.id),
      sound: beep,
    });
  } catch (err) {
    console.error(err);
    drawComingSoon(ctx, machine, 'LOAD ERROR');
  }
}

function closeGame(relock) {
  if (!inGame) return;
  stopGame?.();
  stopGame = null;
  currentMachine = null;
  inGame = false;
  overlay.classList.add('hidden');
  if (relock && controls) controls.lock();
  else showPause();
}

function drawComingSoon(g, machine, text = 'COMING SOON') {
  const { width: W, height: H } = gameCanvas;
  g.fillStyle = '#05020a';
  g.fillRect(0, 0, W, H);
  g.textAlign = 'center';
  g.shadowBlur = 20;
  g.shadowColor = machine.color;
  g.fillStyle = machine.color;
  g.font = `34px ${FONT}`;
  g.fillText(machine.title, W / 2, H / 2 - 30);
  g.shadowBlur = 0;
  g.fillStyle = '#fff';
  g.font = `14px ${FONT}`;
  g.fillText(text, W / 2, H / 2 + 30);
  g.fillStyle = '#888';
  g.font = `10px ${FONT}`;
  g.fillText('BUILD ME WITH CLAUDE CODE', W / 2, H / 2 + 70);
}

function showPause() {
  startScreen.classList.remove('hidden');
  enterBtn.textContent = '▶ Weiter';
}

closeBtn.addEventListener('click', () => closeGame(true));
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && inGame) closeGame(false);
});

// ======================================================================
//  Start: 3D wenn möglich, sonst einfache Liste
// ======================================================================
function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch { return false; }
}

function showFallback() {
  enterBtn.classList.add('hidden');
  $('webgl-error').classList.remove('hidden');
  const list = $('fallback-list');
  list.classList.remove('hidden');
  for (const m of MACHINES) {
    const b = document.createElement('button');
    b.textContent = m.title;
    b.style.boxShadow = `0 0 0 3px ${m.color}`;
    b.addEventListener('click', () => openGame(m));
    list.appendChild(b);
  }
}

if (webglAvailable()) {
  init3D().catch((err) => {
    console.error(err);
    showFallback();
  });
} else {
  showFallback();
}

// ======================================================================
//  Die 3D-Halle
// ======================================================================
async function init3D() {
  // Schrift laden, damit die Automaten-Bildschirme richtig aussehen
  try { await document.fonts.load(`20px ${FONT}`); } catch { /* egal */ }

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.id = 'scene';
  document.body.prepend(renderer.domElement);

  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.1, 250);
  camera.position.set(SPAWN.x, 1.7, SPAWN.z);   // draußen vor der Tür, Blick aufs Gebäude

  controls = new PointerLockControls(camera, document.body);
  scene.add(controls.getObject());

  enterBtn.addEventListener('click', () => {
    coinSound();
    controls.lock();
  });
  controls.addEventListener('lock', () => {
    startScreen.classList.add('hidden');
    crosshair.classList.remove('hidden');
  });
  controls.addEventListener('unlock', () => {
    crosshair.classList.add('hidden');
    promptEl.classList.add('hidden');
    for (const k in keys) keys[k] = false;
    if (!inGame) showPause();
  });

  const world = buildWorld(scene, renderer);
  const cabinets = placeMachines(scene);
  const solids = [...world.colliders, ...cabinets.map((c) => c.box)];

  // ---------- Tastatur ----------
  const keys = {};
  let nearest = null;
  window.addEventListener('keydown', (e) => {
    keys[e.code] = true;
    if (e.code === 'KeyE' && controls.isLocked && nearest) openGame(nearest.machine);
  });
  window.addEventListener('keyup', (e) => { keys[e.code] = false; });

  // ---------- Kollision ----------
  // Wände, Theken, Automaten usw. sind Kästen – in die darf man nicht hineinlaufen
  function collides(pos) {
    if (Math.abs(pos.x) > WORLD_LIMIT || Math.abs(pos.z) > WORLD_LIMIT) return true;
    return solids.some((b) =>
      pos.x > b.min.x - RADIUS && pos.x < b.max.x + RADIUS &&
      pos.z > b.min.z - RADIUS && pos.z < b.max.z + RADIUS);
  }

  // ---------- Welcher Automat ist vor mir? ----------
  const lookDir = new THREE.Vector3();
  function updateNearest() {
    camera.getWorldDirection(lookDir);
    const len = Math.hypot(lookDir.x, lookDir.z) || 1;
    nearest = null;
    let bestDist = INTERACT_DISTANCE;
    for (const c of cabinets) {
      const dx = c.group.position.x - camera.position.x;
      const dz = c.group.position.z - camera.position.z;
      const d = Math.hypot(dx, dz);
      const facing = (dx * lookDir.x + dz * lookDir.z) / (d * len);
      if (d < bestDist && facing > 0.5) {
        bestDist = d;
        nearest = c;
      }
    }
    if (nearest) {
      promptEl.innerHTML = `<b>E</b> – ${nearest.machine.title} spielen`;
      promptEl.style.borderColor = nearest.machine.color;
      promptEl.classList.remove('hidden');
    } else {
      promptEl.classList.add('hidden');
    }
  }

  // ---------- Fenstergröße ----------
  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  // ---------- Hauptschleife ----------
  const clock = new THREE.Clock();
  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;

    if (controls.isLocked) {
      const f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
      const r = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
      const run = keys.ShiftLeft || keys.ShiftRight ? 1.7 : 1;
      const len = Math.hypot(f, r) || 1;
      const pos = camera.position;

      // erst vorwärts, dann seitwärts – so kann man an Wänden "entlang rutschen"
      const before = pos.clone();
      controls.moveForward((f / len) * SPEED * run * dt);
      if (collides(pos)) pos.copy(before);
      const mid = pos.clone();
      controls.moveRight((r / len) * SPEED * run * dt);
      if (collides(pos)) pos.copy(mid);

      // leichtes Wippen beim Laufen
      const moving = f !== 0 || r !== 0;
      pos.y = 1.7 + (moving ? Math.sin(t * 10 * run) * 0.04 : 0);

      updateNearest();
    }

    // Bildschirme blinken "PRESS E"
    cabinets.forEach((c, i) => {
      c.screenMat.map = Math.floor(t * 1.6 + i * 0.37) % 2 ? c.texOn : c.texOff;
    });

    // Neon-Schilder pulsieren
    for (const m of world.pulse) m.color.setScalar(0.8 + 0.2 * Math.sin(t * 3));

    renderer.render(scene, camera);
  }
  animate();
}

// ======================================================================
//  Automaten
// ======================================================================
function screenTexture(machine, on) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 200;
  const g = c.getContext('2d');
  g.fillStyle = '#000';
  g.fillRect(0, 0, 256, 200);

  g.textAlign = 'center';
  g.fillStyle = machine.color;
  g.shadowColor = machine.color;
  g.shadowBlur = 14;
  let size = 28;
  do {
    g.font = `${size}px ${FONT}`;
    size -= 2;
  } while (g.measureText(machine.title).width > 220 && size > 10);
  g.fillText(machine.title, 128, 90);

  if (on) {
    g.shadowBlur = 0;
    g.fillStyle = '#fff';
    g.font = `11px ${FONT}`;
    g.fillText(machine.load ? 'PRESS E' : 'COMING SOON', 128, 145);
  }

  // Scanlines für Röhren-Look
  g.shadowBlur = 0;
  g.fillStyle = 'rgba(255,255,255,0.05)';
  for (let y = 0; y < 200; y += 4) g.fillRect(0, y, 256, 1);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildCabinet(machine) {
  const group = new THREE.Group();
  const color = new THREE.Color(machine.color);

  // Gehäuse
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(1.3, 1.9, 1.0),
    new THREE.MeshStandardMaterial({ color: 0x15101f, roughness: 0.6 })
  );
  body.position.y = 0.95;
  group.add(body);

  // leuchtende Seitenteile
  const sideMat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.4 });
  for (const x of [-0.67, 0.67]) {
    const side = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.9, 1.0), sideMat);
    side.position.set(x, 0.95, 0);
    group.add(side);
  }

  // Bildschirm
  const texOn = screenTexture(machine, true);
  const texOff = screenTexture(machine, false);
  const screenMat = new THREE.MeshBasicMaterial({ map: texOn });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.78), screenMat);
  screen.position.set(0, 1.5, 0.51);
  screen.rotation.x = -0.15;
  group.add(screen);

  // Bedienfeld
  const panel = new THREE.Mesh(
    new THREE.BoxGeometry(1.3, 0.12, 0.45),
    new THREE.MeshStandardMaterial({ color: 0x241a38, roughness: 0.5 })
  );
  panel.position.set(0, 1.05, 0.65);
  panel.rotation.x = 0.25;
  group.add(panel);

  // Joystick
  const stick = new THREE.Mesh(
    new THREE.CylinderGeometry(0.02, 0.02, 0.16),
    new THREE.MeshStandardMaterial({ color: 0x222222 })
  );
  stick.position.set(-0.3, 1.18, 0.65);
  group.add(stick);
  const ball = new THREE.Mesh(
    new THREE.SphereGeometry(0.05, 16, 12),
    new THREE.MeshStandardMaterial({ color: 0xff3b3b, roughness: 0.3 })
  );
  ball.position.set(-0.3, 1.27, 0.65);
  group.add(ball);

  // Knöpfe
  const btnColors = [NEON.yellow, NEON.cyan, NEON.pink];
  btnColors.forEach((c, i) => {
    const btn = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.045, 0.04, 16),
      new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.5 })
    );
    btn.position.set(0.1 + i * 0.14, 1.13, 0.62 + (i % 2) * 0.06);
    btn.rotation.x = 0.25;
    group.add(btn);
  });

  // Leuchtkasten oben
  const marquee = new THREE.Mesh(
    new THREE.BoxGeometry(1.3, 0.35, 0.3),
    new THREE.MeshBasicMaterial({ color })
  );
  marquee.position.set(0, 2.08, 0.35);
  group.add(marquee);

  return { group, screenMat, texOn, texOff };
}

function placeMachines(scene) {
  // Stellplätze stehen in world.js (Doppelreihe, Insel, Geheimecke ...)
  return MACHINES.slice(0, MACHINE_SPOTS.length).map((machine, i) => {
    const spot = MACHINE_SPOTS[i];
    const cab = buildCabinet(machine);
    cab.group.position.set(spot.x, 0, spot.z);
    cab.group.rotation.y = spot.rot;
    scene.add(cab.group);
    cab.box = new THREE.Box3().setFromObject(cab.group);
    cab.machine = machine;
    return cab;
  });
}
