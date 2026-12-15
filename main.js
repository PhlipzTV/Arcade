import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';
import { MACHINES, PROP_GAMES } from './machines.js';
import { buildWorld, MACHINE_SPOTS, SPAWN, WORLD_LIMIT, FONT, NEON, PRIZES, insideHall } from './world.js';
import { createJukebox } from './music.js';
import { SHOPS, YUM, ITEMS, isOnce } from './shops.js';
import { drawAvatar, dressAvatar, buildAvatar, animateAvatar } from './avatar.js';
import { setupAdmin } from './admin.js';
import { createMap } from './map.js';

// ======================================================================
//  Einstellungen
// ======================================================================
const SPEED = 4.5;                          // Laufgeschwindigkeit
const RADIUS = 0.35;                        // "Körperbreite" für Kollision
const INTERACT_DISTANCE = 2.6;              // wie nah man an einen Automaten muss
const LOOK_SPEED = 0.005;                   // wie schnell man sich per Wischen umsieht

// Handy/Tablet? (Finger statt Maus – dort gibt es keine Maus-Übernahme)
const TOUCH = navigator.maxTouchPoints > 0 && matchMedia('(pointer: coarse)').matches;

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
const gameCoins = $('game-coins');
const closeBtn = $('close-game');
const touchUI = $('touch-ui');
const stickBase = $('stick-base');
const stickKnob = $('stick-knob');
const pauseBtn = $('pause-btn');
const touchHelp = document.querySelector('.touch-help');
const hud = $('hud');
const toastEl = $('toast');
const passBtn = $('pass-btn');
const wardrobeBtn = $('wardrobe-btn');
const mapBtn = $('map-btn');

// Steuerungs-Hinweis auf dem Startbildschirm passend zum Gerät
if (TOUCH) {
  $('controls-hint').textContent = 'Links ziehen = laufen · Rechts wischen = umsehen · Schild antippen = spielen';
  document.body.classList.add('touch');
}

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
  const m = MACHINES.find((x) => x.id === id) || PROP_GAMES[id];
  const v = storageFor(id).get();
  gameBest.textContent = v === null ? '' : `BEST: ${v}${m?.unit || ''}`;
}

// ======================================================================
//  Sound (kleine Piepser, ganz ohne Dateien)
// ======================================================================
let audioCtx = null;
function getAudio() {
  audioCtx ??= new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === 'suspended') audioCtx.resume();   // iPhone: nach Pause wieder einschalten
  return audioCtx;
}
function beep(freq = 880, dur = 0.08, type = 'square', vol = 0.05) {
  try {
    const ac = getAudio();
    const now = ac.currentTime;
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    o.connect(g).connect(ac.destination);
    o.start(now);
    o.stop(now + dur);
  } catch { /* kein Sound, auch okay */ }
}
function coinSound() {
  beep(988, 0.08);
  setTimeout(() => beep(1319, 0.25), 80);
}
function fanfare() {
  [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => beep(f, i === 3 ? 0.4 : 0.1), i * 110));
}
// Gesperrte Songs gibt's erst nach dem Kauf der Schallplatte im VINYL-Laden
const SONG_ITEM = {};
SHOPS.forEach((sh) => sh.items.forEach((it) => { if (it.song) SONG_ITEM[it.song] = it.id; }));
const jukebox = createJukebox(getAudio, (song) => owned.has(SONG_ITEM[song.name]));

// App im Hintergrund (Handy gesperrt, anderer Tab) -> Ton anhalten, sonst weiterspielen
document.addEventListener('visibilitychange', () => {
  if (!audioCtx) return;
  if (document.hidden) audioCtx.suspend();
  else audioCtx.resume();
});

// ======================================================================
//  Tickets & gewonnene Preise (im Browser gespeichert)
// ======================================================================
function load(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}
function save(key, v) {
  try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* egal */ }
}
let tickets = load('arcade-tickets', 0);
let myPrizes = load('arcade-prizes', {});   // { 'ROBOT': 2, ... }
const prizeCount = () => Object.values(myPrizes).reduce((a, b) => a + b, 0);

// ---------- Geld (Münzen) ----------
// Jede Runde an einem Automaten kostet Münzen. Man startet mit 10.
// Neue Münzen: aufsammeln (liegen überall), Pizza ausliefern, Teller spülen im DINER, Sofa durchsuchen.
let coins = load('arcade-coins', 10);
const owned = new Set(load('arcade-items', []));     // gekaufte Sammel-Sachen + Schallplatten
const boost = { speedUntil: 0, lucky: 0 };           // Milchshake/Kaffee + Glücks-Donut
let luckyRound = false;                              // läuft gerade ein Spiel mit doppelten Tickets?
let job = null;                                      // Pizza-Job: { target, until }
let outfit = load('arcade-outfit', {});              // was man gerade anhat: { hat, glasses, top, shoes } (ids aus shops.js)
let dressMannequin = () => {};                       // wird von init3D gesetzt: Puppe im Klamottenladen umziehen
// Statistik für den ARCADE PASS
const stats = Object.assign({ rounds: 0, earned: 0, spent: 0, pizzas: 0, plates: 0, secs: 0, since: Date.now() }, load('arcade-stats', {}));
const saveStats = () => save('arcade-stats', stats);
// Admin-Schalter (admin.js): free = alles gratis, turbo = doppelt so schnell laufen
const adminFlags = load('arcade-admin-flags', {});

// Eine Runde bezahlen (Automaten, Flipper, Basketball). false = kein Geld.
function payRound(cost) {
  if (!adminFlags.free && !spendCoins(cost)) return false;
  stats.rounds++;
  saveStats();
  return true;
}

function addCoins(n, why = '', count = true) {
  if (n <= 0) return;
  coins += n;
  if (count) { stats.earned += n; saveStats(); }
  save('arcade-coins', coins);
  updateHud();
  beep(1568, 0.05, 'square', 0.05);
  setTimeout(() => beep(2093, 0.08, 'square', 0.05), 60);
  toast(`+${n} 🪙 ${why}`, '#ffd23f', 1400);
}
function spendCoins(n) {
  if (coins < n) return false;
  coins -= n;
  stats.spent += n;
  saveStats();
  save('arcade-coins', coins);
  updateHud();
  return true;
}
function brokeToast() {
  beep(160, 0.25, 'sawtooth', 0.06);
  toast('🪙 Keine Münzen! Sammel welche draußen ein, liefer Pizza aus oder spül Teller im DINER.', '#ff3b3b', 3800);
}

function updateHud() {
  const speed = boost.speedUntil > performance.now() ? `<span>⚡ ${Math.ceil((boost.speedUntil - performance.now()) / 1000)}s</span>` : '';
  const lucky = boost.lucky > 0 ? `<span>🍩 x2 · ${boost.lucky}</span>` : '';
  const jobTxt = job ? `<span class="job">🍕 → ${job.target.name} · ${Math.max(0, Math.ceil((job.until - performance.now()) / 1000))}s</span>` : '';
  const pass = owned.has('pass') && !TOUCH ? '<span class="pass">🪪 P</span>' : '';
  const ward = !TOUCH && [...owned].some((id) => ITEMS[id]?.effect === 'wear') ? '<span class="pass">👕 I</span>' : '';
  const free = adminFlags.free ? '<span class="admin">🛠 FREE</span>' : '';
  hud.innerHTML = `<span>🪙 ${coins}</span><span>🎟 ${tickets}</span><span>🏆 ${prizeCount()}</span>${speed}${lucky}${jobTxt}${pass}${ward}${free}`;
  passBtn.classList.toggle('hidden', !owned.has('pass'));
  wardrobeBtn.classList.toggle('hidden', ![...owned].some((id) => ITEMS[id]?.effect === 'wear'));
  wardrobeBtn.classList.toggle('shift', !owned.has('pass'));
  if (gameCoins) gameCoins.textContent = `🪙 ${coins}`;
}
function addTickets(n) {
  n = Math.max(0, Math.round(n)) * (luckyRound ? 2 : 1);   // Glücks-Donut = doppelt
  if (!n) return;
  tickets += n;
  save('arcade-tickets', tickets);
  updateHud();
  toast(`+${n} 🎟`, '#ffe600', 1200);
}
updateHud();

// kleine Nachricht oben auf dem Bildschirm
let toastTimer = null;
function toast(text, color = '#ff2bd6', ms = 2200) {
  toastEl.textContent = text;
  toastEl.style.borderColor = color;
  toastEl.classList.remove('hidden');
  toastEl.classList.remove('show');
  void toastEl.offsetWidth;          // Animation neu starten
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.add('hidden'), ms);
}

// Konfetti-Regen (bunte Schnipsel, die herunterfallen)
function confetti(n = 90) {
  const colors = ['#ff2bd6', '#00e5ff', '#ffe600', '#39ff14', '#7c4dff', '#ff8a00'];
  for (let i = 0; i < n; i++) {
    const c = document.createElement('div');
    c.className = 'confetti';
    c.style.left = Math.random() * 100 + 'vw';
    c.style.background = colors[i % colors.length];
    c.style.animationDuration = 1.8 + Math.random() * 1.8 + 's';
    c.style.animationDelay = Math.random() * 0.5 + 's';
    c.style.setProperty('--drift', (Math.random() - 0.5) * 200 + 'px');
    document.body.appendChild(c);
    setTimeout(() => c.remove(), 4500);
  }
}

// ======================================================================
//  Party-Modus (Geheimcode!)
// ======================================================================
let partyUntil = 0;
function startParty(secs = 45, text = '🎉 PARTY MODE! 🎉') {
  if (text === '🎉 PARTY MODE! 🎉') save('arcade-party-found', true);   // für den ARCADE PASS
  partyUntil = performance.now() + secs * 1000;
  if (!jukebox.playing) jukebox.play(1);
  if (inGame) jukebox.duck(true);
  confetti(140);
  toast(text, '#39ff14', 3500);
}
window.addEventListener('arcade:party', () => startParty());
const partyOn = () => performance.now() < partyUntil;

// ======================================================================
//  Spiele öffnen / schließen
// ======================================================================
let controls = null;
let inGame = false;
let stopGame = null;
let currentMachine = null;
let touchActive = false;     // Handy: gerade in der Halle unterwegs?
let closeMap = () => {};     // wird von init3D gesetzt: Karte zumachen
let resumeWalking = null;    // wird von init3D gesetzt: zurück in die Halle
let resetTouch = () => {};   // wird von init3D gesetzt: Joystick loslassen
let openToken = 0;           // zählt Spiel-Starts, damit ein altes Laden kein Spiel doppelt startet
let onGameClosed = () => {}; // wird von init3D gesetzt: z. B. Ruhmeshalle neu zeichnen

async function openGame(machine) {
  if (inGame) return;
  inGame = true;
  closeMap();
  currentMachine = machine;
  const token = ++openToken;
  if (controls?.isLocked) controls.unlock();
  touchActive = false;
  resetTouch();
  touchUI.classList.add('hidden');
  hud.classList.add('hidden');
  jukebox.duck(true);

  startScreen.classList.add('hidden');
  promptEl.classList.add('hidden');
  overlay.classList.remove('hidden');
  gameTitle.textContent = machine.title;
  gameTitle.style.color = machine.color;
  updateBest(machine.id);
  gameCoins.textContent = `🪙 ${coins}`;
  gameCoins.title = machine.cost === 0 ? '' : `${machine.cost ?? 1} Münze(n) pro Runde`;

  const ctx = gameCanvas.getContext('2d');
  if (!machine.load) {
    drawComingSoon(ctx, machine);
    return;
  }
  try {
    const mod = await machine.load();
    if (token !== openToken || !inGame) return; // schon wieder geschlossen
    const cost = machine.cost ?? 1;
    luckyRound = false;
    stopGame = mod.start(gameCanvas, {
      color: machine.color,
      best: storageFor(machine.id),
      sound: beep,
      tickets: addTickets,
      // Münze einwerfen: das Spiel fragt vor jeder Runde. false = kein Geld, Runde startet nicht.
      pay: cost > 0 ? () => {
        if (!payRound(cost)) { brokeToast(); return false; }
        coinSound();
        luckyRound = boost.lucky > 0;
        if (luckyRound) { boost.lucky--; updateHud(); toast('🍩 LUCKY! Doppelte Tickets in dieser Runde', '#ff8a00', 1800); }
        return true;
      } : undefined,
      // Jobs (Spülen) zahlen Münzen aus
      earn: (n) => { stats.plates += n; addCoins(n, 'Lohn'); },
      // Laden
      shop: machine.shop,
      coins: () => coins,
      owns: (it) => {
        if (!isOnce(it) || !owned.has(it.id)) return false;
        return it.effect === 'wear' && outfit[it.slot] === it.id ? 'WEARING' : 'OWNED';
      },
      // Figur malen (Klamottenladen, ARCADE PASS) + Status-Daten
      avatar: ['clothes', 'suits'].includes(machine.shop?.goods) || machine.id === 'status' ? (g, x, y, sz) => drawAvatar(g, x, y, sz, outfit) : undefined,
      status: getStatus,
      buy: (it) => buyItem(it),
      close: () => closeGame(true),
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
  jukebox.duck(false);
  onGameClosed();
  if (relock && resumeWalking) resumeWalking();
  else showPause();
}

// ======================================================================
//  Einkaufen in den Läden (Artikel stehen in shops.js)
//  Gibt { ok, msg, close } zurück – das zeigt der Laden-Bildschirm an.
// ======================================================================
let startJob = () => {};     // wird von init3D gesetzt (braucht die Lieferziele)
const DISHES = { id: 'dishes', title: 'DISH DUTY', color: '#00e5ff', unit: ' PLATES', cost: 0, load: () => import('./games/dishes.js') };

function wear(it, on) {
  if (on) outfit[it.slot] = it.id;
  else delete outfit[it.slot];
  save('arcade-outfit', outfit);
  dressMannequin();
}

function buyItem(it) {
  const once = isOnce(it);
  // Klamotten, die man schon hat: an- oder ausziehen (kostet nichts)
  if (it.effect === 'wear' && owned.has(it.id)) {
    const on = outfit[it.slot] !== it.id;
    wear(it, on);
    return { ok: true, msg: on ? 'LOOKING GOOD!' : 'TAKEN OFF' };
  }
  if (it.effect === 'undress') {
    outfit = {};
    save('arcade-outfit', outfit);
    dressMannequin();
    return { ok: true, msg: 'BACK TO BASICS!' };
  }
  if (once && owned.has(it.id)) return { ok: false, msg: 'YOU ALREADY HAVE IT' };
  if (it.effect === 'job') {
    if (it.job === 'pizza') {
      if (job) return { ok: false, msg: 'FINISH YOUR DELIVERY FIRST!' };
      startJob();
      return { ok: true, msg: 'GO GO GO! FOLLOW THE LIGHT', close: true };
    }
    if (it.job === 'dishes') {
      // Laden schließen und gleich das Spül-Spiel öffnen
      setTimeout(() => { closeGame(true); setTimeout(() => openGame(DISHES), 60); }, 500);
      return { ok: true, msg: 'GRAB A SPONGE!' };
    }
  }
  if (!spendCoins(it.price)) return { ok: false, msg: `NEED ${it.price} COINS (YOU HAVE ${coins})` };
  switch (it.effect) {
    case 'food':
      setTimeout(() => toast(`${it.name}: ${YUM[Math.floor(Math.random() * YUM.length)]}`, '#ff8a00', 2000), 300);
      return { ok: true, msg: 'ENJOY!' };
    case 'speed':
      boost.speedUntil = Math.max(boost.speedUntil, performance.now()) + it.secs * 1000;
      updateHud();
      return { ok: true, msg: `ZOOM! FASTER FOR ${it.secs}S` };
    case 'lucky':
      boost.lucky += it.games;
      updateHud();
      return { ok: true, msg: `2X TICKETS: NEXT ${boost.lucky} GAMES` };
    case 'party':
      setTimeout(() => startParty(it.secs, '🌈 RAINBOW SCOOP!'), 800);
      return { ok: true, msg: 'TASTE THE RAINBOW!', close: true };
    case 'tickets':
      addTickets(it.value);
      return { ok: true, msg: `+${it.value} TICKETS!` };
    case 'collect':
    case 'song':
    case 'wear':
    case 'pass':
    case 'magnet':
      owned.add(it.id);
      save('arcade-items', [...owned]);
      onGameClosed();
      updateHud();
      if (it.effect === 'wear') { wear(it, true); return { ok: true, msg: 'YOURS FOREVER - LOOKING GOOD!' }; }
      if (it.effect === 'pass') {
        setTimeout(() => toast(TOUCH ? '🪪 ARCADE PASS! Tipp oben auf 🪪, um deinen Status zu sehen.' : '🪪 ARCADE PASS! Drück P, um deinen Status zu sehen.', '#2b8cff', 4000), 800);
        return { ok: true, msg: 'PRESS P ANYTIME!' };
      }
      if (it.effect === 'magnet') return { ok: true, msg: 'COINS COME TO YOU NOW!' };
      if (it.effect === 'song') {
        setTimeout(() => { jukebox.playName(it.song); toast(`♪ ${it.song} – jetzt auch in der Jukebox!`, '#7c4dff', 3000); }, 300);
        return { ok: true, msg: 'NEW SONG UNLOCKED!' };
      }
      return { ok: true, msg: 'ADDED TO YOUR COLLECTION!' };
  }
  return { ok: false, msg: '???' };
}

// ======================================================================
//  Tägliche Belohnung: jeden Tag Münzen – je mehr Tage am Stück, desto mehr
//  Tag 1: 5 · Tag 2: 8 · Tag 3: 11 … höchstens 25. Einen Tag verpasst = wieder bei Tag 1.
// ======================================================================
function dayKey(offset) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}
function dailyReward() {
  const daily = load('arcade-daily', { last: '', streak: 0 });
  if (daily.last === dayKey(0)) return;                  // heute schon abgeholt
  const streak = daily.last === dayKey(-1) ? daily.streak + 1 : 1;
  const coinsToday = Math.min(25, 5 + (streak - 1) * 3);
  save('arcade-daily', { last: dayKey(0), streak });
  addCoins(coinsToday, '');
  fanfare();
  setTimeout(() => toast(`📅 Tägliche Belohnung: +${coinsToday} 🪙 · ${streak} ${streak === 1 ? 'Tag' : 'Tage am Stück'} 🔥${streak > 1 ? ' – morgen gibt\'s mehr!' : ''}`, '#ffd23f', 4500), 100);
}

// ======================================================================
//  ARCADE PASS: Status-Daten + Fenster öffnen
// ======================================================================
const HOME_PRICE = 60;   // Wohnung in HOUSE 7
const STATUS = { id: 'status', title: 'ARCADE PASS', color: '#2b8cff', cost: 0, load: () => import('./games/status.js') };
const RANKS = [[0, 'ROOKIE'], [40, 'PLAYER'], [120, 'PRO'], [300, 'CHAMPION'], [600, 'LEGEND'], [1200, 'ARCADE GOD']];
function getStatus() {
  const xp = stats.rounds * 2 + stats.pizzas * 5 + stats.plates + prizeCount() * 10 + owned.size * 5 + Math.floor(stats.earned / 5);
  let r = 0;
  while (r + 1 < RANKS.length && xp >= RANKS[r + 1][0]) r++;
  const next = RANKS[r + 1];
  const progress = next ? (xp - RANKS[r][0]) / (next[0] - RANKS[r][0]) : 1;
  const mins = Math.floor(stats.secs / 60);
  const count = (fn) => Object.values(ITEMS).filter(fn);
  const have = (list) => `${list.filter((i) => owned.has(i.id)).length}/${list.length}`;
  const games = [...MACHINES.filter((m) => m.load && m.id !== 'secret'), ...Object.values(PROP_GAMES)];
  return {
    rank: RANKS[r][1], next: next?.[1], xp, progress,
    rows: [
      ['COINS', coins, '#ffd23f'], ['TICKETS', tickets, '#ffe600'], ['PRIZES', prizeCount(), '#39ff14'],
      ['PLAYTIME', mins >= 60 ? `${Math.floor(mins / 60)}H ${mins % 60}M` : `${mins}M`],
      ['ROUNDS PLAYED', stats.rounds], ['COINS EARNED', stats.earned], ['COINS SPENT', stats.spent],
      ['PIZZAS DELIVERED', stats.pizzas], ['PLATES WASHED', stats.plates],
    ],
    scores: games.map((m) => {
      const v = storageFor(m.id).get();
      return [m.title, v === null ? '---' : `${v}${m.unit || ''}`, m.color];
    }),
    stuff: [
      ['CLOTHES', have(count((i) => i.effect === 'wear')), '#ff4fa3'],
      ['WEARING', Object.keys(outfit).length ? Object.values(outfit).length + ' ITEMS' : 'BASICS', '#ff4fa3'],
      ['TOYS + COMICS', have(count((i) => i.effect === 'collect')), '#ff8a00'],
      ['RECORDS', have(count((i) => i.effect === 'song')), '#7c4dff'],
      ['GADGETS', have(count((i) => i.effect === 'pass' || i.effect === 'magnet')), '#2b8cff'],
      ['PRIZES WON', prizeCount(), '#39ff14'],
      ['PARTY MODE', load('arcade-party-found', false) ? 'FOUND!' : '???', '#39ff14'],
      ['MEMBER SINCE', new Date(stats.since).toLocaleDateString('de-DE')],
    ],
  };
}
// Kleiderschrank (Taste I / 👕-Knopf): alle gekauften Klamotten, direkt an- und ausziehen
const SLOT_NAME = { hat: 'HAT', glasses: 'GLASSES', top: 'TOP', shoes: 'SHOES' };
function openWardrobe() {
  if (inGame) return;
  const mine = Object.values(ITEMS)
    .filter((it) => it.effect === 'wear' && owned.has(it.id))
    .sort((a, b) => Object.keys(SLOT_NAME).indexOf(a.slot) - Object.keys(SLOT_NAME).indexOf(b.slot));
  if (!mine.length) {
    beep(200, 0.2, 'sawtooth', 0.05);
    toast('👕 Dein Kleiderschrank ist noch leer – kauf Klamotten bei THREADS oder SUITS!', '#ff4fa3', 3200);
    return;
  }
  const items = [
    ...mine.map((it) => ({ ...it, desc: SLOT_NAME[it.slot] + (it.look === 'suit' ? ' (SUIT)' : '') })),
    { id: 'undress', name: 'TAKE OFF ALL', price: 0, tag: 'RESET', desc: 'BACK TO BASICS', effect: 'undress' },
  ];
  openGame({
    id: 'wardrobe', title: 'WARDROBE', color: '#ff4fa3', cost: 0,
    shop: { name: 'WARDROBE', sign: '#ff4fa3', goods: 'clothes', items, hint: 'UP/DOWN + SPACE = WEAR' },
    load: () => import('./games/shop.js'),
  });
}
wardrobeBtn.addEventListener('click', () => openWardrobe());

function openStatus(force = false) {
  if (inGame) return;
  if (!owned.has('pass') && !force) {
    beep(200, 0.2, 'sawtooth', 0.05);
    toast('🪪 Dafür brauchst du einen ARCADE PASS – gibt\'s im GADGETS-Laden.', '#2b8cff', 3200);
    return;
  }
  openGame(STATUS);
}
passBtn.addEventListener('click', () => openStatus());

// Spielzeit zählen (nur wenn man wirklich spielt)
setInterval(() => {
  if (document.hidden || !(inGame || touchActive || controls?.isLocked)) return;
  stats.secs += 5;
  saveStats();
}, 5000);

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
  closeMap();
  startScreen.classList.remove('hidden');
  enterBtn.textContent = '▶ Weiter';
}

closeBtn.addEventListener('click', () => closeGame(true));
if (TOUCH) closeBtn.textContent = '✕ Schließen';
document.addEventListener('pointerlockerror', () => { if (!inGame) showPause(); });
setupGameTouch();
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
  for (const m of [...MACHINES, ...Object.values(PROP_GAMES)]) {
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

  // Handy/Tablet: ohne Kantenglättung und mit etwas geringerer Auflösung – spart Akku,
  // läuft flüssiger. Die Auflösung passt sich unten automatisch an (wenn es ruckelt).
  const renderer = new THREE.WebGLRenderer({ antialias: !TOUCH, powerPreference: 'high-performance' });
  const MAX_RATIO = Math.min(window.devicePixelRatio, TOUCH ? 1.5 : 2);
  let pixelRatio = MAX_RATIO;
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.id = 'scene';
  document.body.prepend(renderer.domElement);

  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.1, 250);

  // ---------- Third Person ----------
  // P = wo deine Figur steht (y = Augenhöhe, nur für die Rechnung). Start: draußen vor der Tür.
  // aim = unsichtbarer "Blick": Maus / Wischen dreht ihn. Die Kamera schwebt dahinter und schaut auf die Figur.
  const P = new THREE.Vector3(SPAWN.x, 1.7, SPAWN.z);
  const aim = new THREE.Object3D();
  controls = new PointerLockControls(aim, document.body);
  controls.minPolarAngle = Math.PI / 2 - 0.5;    // nicht ganz nach oben schauen (Kamera würde im Boden landen)
  controls.maxPolarAngle = Math.PI / 2 + 0.8;    // nach unten = Kamera geht höher
  const hero = buildAvatar();                   // deine Figur
  scene.add(hero);
  let heroYaw = Math.PI;                        // Blickrichtung der Figur (π = zur Halle)
  let walkPhase = 0, walkAmt = 0;

  // Handy: kein Maus-Fangen, stattdessen Joystick + Wischen
  resumeWalking = () => {
    if (TOUCH) {
      touchActive = true;
      startScreen.classList.add('hidden');
      touchUI.classList.remove('hidden');
      hud.classList.remove('hidden');
      setTimeout(() => touchHelp.classList.add('fade'), 5000);   // Hinweis nach 5 s ausblenden
    } else {
      controls.lock();
    }
  };
  enterBtn.addEventListener('click', () => {
    coinSound();
    // Handy/Tablet: Vollbild, damit keine Browser-Leisten im Weg sind (geht nicht überall)
    if (TOUCH && !document.fullscreenElement) {
      document.documentElement.requestFullscreen?.({ navigationUI: 'hide' })?.catch(() => {});
    }
    resumeWalking();
    // beim allerersten Mal kurz erklären, wie das mit dem Geld läuft
    if (!load('arcade-money-intro', false)) {
      save('arcade-money-intro', true);
      save('arcade-daily', { last: dayKey(0), streak: 1 });     // heute gibt's schon die Start-Münzen
      setTimeout(() => toast('🪙 Du hast 10 Münzen. Jede Runde kostet 1 Münze. Mehr Geld: Münzen einsammeln, Pizza ausliefern, Teller spülen!', '#ffd23f', 6000), 1500);
    } else {
      setTimeout(dailyReward, 1200);
    }
  });
  resetTouch = () => {
    Object.assign(stick, { id: null, x: 0, y: 0 });
    look.id = null;
    stickBase.classList.add('hidden');
  };
  pauseBtn.addEventListener('click', () => {
    touchActive = false;
    touchUI.classList.add('hidden');
    promptEl.classList.add('hidden');
    resetTouch();
    showPause();
  });
  controls.addEventListener('lock', () => {
    startScreen.classList.add('hidden');
    // (kein Fadenkreuz in Third Person – es läge sonst auf dem Kopf der Figur)
    hud.classList.remove('hidden');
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

  // Karte (Taste M / 🗺-Knopf)
  const map = createMap(world);
  mapBtn.addEventListener('click', () => map.toggle());
  closeMap = () => map.toggle(false);

  // Puppe im Klamottenladen trägt immer dein aktuelles Outfit
  dressMannequin = () => [...world.mannequins, hero].forEach((m) => dressAvatar(m, outfit));
  dressMannequin();

  // ---------- Admin-Menü (admin.js) ----------
  const pauseWalking = () => {
    if (TOUCH) {
      touchActive = false;
      touchUI.classList.add('hidden');
      promptEl.classList.add('hidden');
      resetTouch();
      showPause();
    } else if (controls.isLocked) controls.unlock();
  };
  setupAdmin({
    busy: () => inGame,
    pause: pauseWalking,
    resume: () => resumeWalking(),
    flags: () => adminFlags,
    setFlag: (k, v) => {
      adminFlags[k] = v;
      save('arcade-admin-flags', adminFlags);
      updateHud();
      toast(`🛠 ${k === 'free' ? 'Gratis spielen' : 'Turbo'}: ${v ? 'AN' : 'AUS'}`, '#ff8a00', 1600);
    },
    giveCoins: (n) => addCoins(n, '(Admin)', false),
    setCoins: (n) => { coins = n; save('arcade-coins', coins); updateHud(); toast(`🛠 Münzen: ${n}`, '#ff8a00', 1400); },
    giveTickets: (n) => { tickets += n; save('arcade-tickets', tickets); updateHud(); drawFame(); toast(`+${n} 🎟 (Admin)`, '#ffe600', 1400); },
    unlockAll: () => {
      for (const it of Object.values(ITEMS)) if (isOnce(it)) owned.add(it.id);
      owned.add('home');
      save('arcade-items', [...owned]);
      world.fx.openHome(true);
      updateHud();
      drawFame();
      toast('🔓 Alles freigeschaltet: Klamotten, Sammlung, Schallplatten, Gadgets, Wohnung', '#39ff14', 2600);
    },
    party: () => startParty(45, '🛠 ADMIN PARTY! 🎉'),
    status: () => openStatus(true),
    targets: () => world.targets,
    teleport: (tg) => {
      P.set(tg.x, 1.7, tg.z);
      resumeWalking();
      toast(`📍 ${tg.name}`, '#00e5ff', 1400);
    },
    toast: (t) => toast(t, '#ff8a00'),
    reset: () => {
      for (const k of Object.keys(localStorage)) if (k.startsWith('arcade-') && k !== 'arcade-admin-pin') localStorage.removeItem(k);
      location.reload();
    },
  });

  // ---------- Alles, womit man etwas machen kann ----------
  const SNACKS = ['🍫 CHOCO BAR', '🍿 POPCORN', '🍬 GUMMY BEARS', '🥨 PRETZEL', '🍪 COOKIE'];
  const DRINKS = ['🥤 NEON COLA', '🧃 PIXEL JUICE', '🥛 MILKSHAKE', '🫧 BUBBLE SODA', '⚡ ENERGY 8-BIT'];
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const clunk = () => { beep(140, 0.08, 'square', 0.08); setTimeout(() => beep(90, 0.15, 'square', 0.08), 260); };
  let sofaNext = 0;
  const ACTIONS = {
    bell: () => {
      beep(1568, 0.7, 'sine', 0.09);
      beep(3136, 0.4, 'sine', 0.03);
      toast(pick(['🔔 DING! Niemand da – alle sind am Spielen.', '🔔 DING! „Bin gleich da!“', '🔔 DING DING DING!']), '#00e5ff');
    },
    snack: () => { clunk(); toast(pick(SNACKS) + '!', '#ff8a00'); },
    drink: () => { clunk(); setTimeout(() => beep(900, 0.3, 'sine', 0.03), 450); toast(pick(DRINKS) + '!', '#00e5ff'); },
    kiosk: () => {
      for (let i = 0; i < 4; i++) setTimeout(() => beep(1200, 0.03, 'square', 0.03), i * 70);
      toast(`🎟 Du hast ${tickets} Tickets · 🏆 ${prizeCount()} Preise`, '#ff8a00', 3000);
    },
    prizes: () => {
      const prize = PRIZES.find((p) => p.price <= tickets);
      if (!prize) {
        const cheapest = PRIZES[PRIZES.length - 1];
        beep(200, 0.2, 'sawtooth');
        toast(`Noch zu wenig Tickets – ${cheapest.name} kostet ${cheapest.price} 🎟`, '#ff3b3b', 3000);
        return;
      }
      tickets -= prize.price;
      myPrizes[prize.name] = (myPrizes[prize.name] || 0) + 1;
      save('arcade-tickets', tickets);
      save('arcade-prizes', myPrizes);
      updateHud();
      drawFame();
      fanfare();
      confetti();
      toast(`🏆 ${prize.name} gewonnen! (−${prize.price} 🎟)`, '#39ff14', 3200);
    },
    claw: () => openGame(PROP_GAMES.claw),
    hockey: () => openGame(PROP_GAMES.hockey),
    jukebox: () => {
      const name = jukebox.next();
      toast(name ? `♪ ${name}` : '♪ Musik aus', '#ffe600');
    },
    // Flipper: eine Kugel spielen – Zufallspunkte, ab und zu ein Ticket
    pinball: (spot) => {
      if (!payRound(1)) { brokeToast(); return; }
      coinSound();
      world.fx.pinball(spot.index);
      const pts = Math.round((5 + Math.random() ** 2 * 120)) * 1000;
      for (let i = 0; i < 10; i++) setTimeout(() => beep(400 + Math.random() * 900, 0.05, 'square', 0.04), i * 180);
      setTimeout(() => {
        const t = Math.floor(pts / 40000);
        toast(`🎱 ${pts.toLocaleString('de-DE')} Punkte!` + (pts > 100000 ? ' REPLAY!' : ''), '#7c4dff', 2600);
        if (t > 0) addTickets(t);
      }, 2000);
    },
    // Basketball: Wurf mit ~55 % Trefferchance
    hoops: (spot) => {
      if (world.fx.busy?.(spot.index)) return;
      if (!payRound(1)) { brokeToast(); return; }
      const hit = Math.random() < 0.55;
      const started = world.fx.shoot(spot.index, hit, (ok) => {
        if (ok) { beep(1046, 0.08, 'square', 0.06); setTimeout(() => beep(1568, 0.12, 'square', 0.06), 90); addTickets(1); }
        else { beep(180, 0.2, 'triangle', 0.08); toast(pick(['KNAPP DANEBEN!', 'AM RING ABGEPRALLT!', 'FAST!']), '#ff8a00', 1400); }
      });
      if (started) beep(300, 0.05, 'sine', 0.05);
    },
    photo: () => takePhoto(),
    shop: (spot) => {
      beep(1318, 0.12, 'sine', 0.06);
      setTimeout(() => beep(988, 0.25, 'sine', 0.06), 140);
      const shop = SHOPS.find((s) => s.name === spot.shop);
      openGame({ id: 'shop-' + shop.name, title: shop.name, color: shop.sign, cost: 0, shop, load: () => import('./games/shop.js') });
    },
    bowling: () => openGame(PROP_GAMES.bowling),
    // Wohnung in HOUSE 7: einmal kaufen, dann geht die Tür auf
    home: () => {
      if (owned.has('home')) { toast('🏠 Willkommen zu Hause!', '#ffd27a', 1600); return; }
      if (!spendCoins(HOME_PRICE)) { beep(200, 0.2, 'sawtooth'); toast(`🏠 Die Wohnung kostet ${HOME_PRICE} 🪙 – du hast ${coins}.`, '#ffd27a', 3200); return; }
      owned.add('home');
      save('arcade-items', [...owned]);
      world.fx.openHome(true);
      fanfare();
      confetti(80);
      toast('🏠 Die Wohnung gehört jetzt dir! Komm rein.', '#ffd27a', 3200);
    },
    wardrobe: () => openWardrobe(),
    shelf: () => {
      const n = prizeCount();
      toast(n ? `🏆 Dein Regal: ${Object.entries(myPrizes).map(([k, v]) => `${v}× ${k}`).join(', ')}` : '🏆 Noch leer – tausch Tickets an der Preis-Theke in der Halle ein!', '#39ff14', 3500);
    },
    bed: () => {
      const now = Date.now();
      const next = load('arcade-sleep', 0);
      if (now < next) { toast(`😴 Du bist noch gar nicht müde. (wieder in ${Math.ceil((next - now) / 60000)} Min.)`, '#2b8cff', 2200); return; }
      save('arcade-sleep', now + 5 * 60000);
      flashEl.style.background = '#000';
      flashEl.classList.remove('on'); void flashEl.offsetWidth; flashEl.classList.add('on');
      setTimeout(() => { flashEl.style.background = ''; }, 900);
      world.fx.respawnCoins();
      beep(392, 0.3, 'sine', 0.05); setTimeout(() => beep(330, 0.5, 'sine', 0.05), 300);
      toast('😴 Zzz… Gut geschlafen! Über Nacht sind überall neue Münzen aufgetaucht.', '#2b8cff', 3500);
    },
    tv: () => {
      const shows = ['📺 Läuft gerade: „Pixel-Kochen mit Chef Pizza“', '📺 Nachrichten: Rekord an der SNAKE-Maschine!', '📺 Werbung: Jetzt NEU bei GADGETS – der Münz-Magnet!', '📺 Wetter: Nacht, Neon, 100 % Spaß.', '📺 Ein alter Zeichentrick über eine sprechende Münze.'];
      toast(pick(shows), '#00e5ff', 2800);
    },
    // Sofa: unter den Kissen liegt manchmal Kleingeld
    sofa: () => {
      const now = performance.now();
      if (now < sofaNext) { toast('Da ist nur noch Krümel… 🍪 Schau später nochmal.', '#7c4dff', 2000); return; }
      sofaNext = now + 90000;
      const n = pick([0, 1, 1, 2, 2, 3]);
      if (n) addCoins(n, 'unter dem Kissen!');
      else toast(pick(['Ein alter Kaugummi. Igitt! 🤢', 'Eine Socke?! 🧦', 'Ein Popcorn-Krümel. 🍿']), '#7c4dff', 2200);
    },
  };

  // ---------- Fotoautomat: echtes Foto aus dem Automaten heraus ----------
  const flashEl = document.createElement('div');
  flashEl.id = 'flash';
  document.body.appendChild(flashEl);
  function takePhoto() {
    // 3-2-1 piepen, dann Blitz
    [0, 400, 800].forEach((d) => setTimeout(() => beep(880, 0.08, 'square', 0.05), d));
    setTimeout(() => {
      beep(2000, 0.05, 'square', 0.06);
      flashEl.classList.remove('on');
      void flashEl.offsetWidth;            // Animation neu starten
      flashEl.classList.add('on');
      // Kamera kurz in den Automaten setzen, ein Bild rendern, Kamera zurück
      const v = world.fx.photoView;
      const shotCam = new THREE.PerspectiveCamera(62, 1, 0.1, 120);
      shotCam.position.set(v.x, v.y, v.z);
      shotCam.lookAt(v.lookX, v.lookY, v.lookZ);
      const size = renderer.getSize(new THREE.Vector2());
      const ratio = renderer.getPixelRatio();
      renderer.setPixelRatio(1);
      renderer.setSize(640, 640, false);
      renderer.render(scene, shotCam);
      const strip = makePhotoStrip(renderer.domElement);
      renderer.setPixelRatio(ratio);
      renderer.setSize(size.x, size.y, false);
      renderer.render(scene, camera);
      world.fx.photo(strip);
      // herunterladen
      const a = document.createElement('a');
      a.href = strip.toDataURL('image/png');
      a.download = 'arcade-photo.png';
      a.click();
      toast('📸 KLICK! Foto gespeichert (arcade-photo.png)', '#ff2bd6', 3000);
    }, 1200);
  }
  function makePhotoStrip(src) {
    const c = document.createElement('canvas');
    c.width = 720;
    c.height = 900;
    const g = c.getContext('2d');
    g.fillStyle = '#fff';
    g.fillRect(0, 0, c.width, c.height);
    g.drawImage(src, 40, 40, 640, 640);
    g.strokeStyle = '#ff2bd6';
    g.lineWidth = 10;
    g.strokeRect(40, 40, 640, 640);
    g.textAlign = 'center';
    g.fillStyle = '#120a24';
    g.font = `40px ${FONT}`;
    g.fillText('NEON ALLEY', 360, 770);
    g.font = `18px ${FONT}`;
    g.fillStyle = '#ff2bd6';
    g.fillText(new Date().toLocaleDateString('de-DE') + '  ·  GAME ON!', 360, 830);
    return c;
  }
  const interactables = [
    ...cabinets.map((c) => ({
      x: c.group.position.x, z: c.group.position.z,
      nx: Math.sin(c.group.rotation.y), nz: Math.cos(c.group.rotation.y),
      label: `${c.machine.title} spielen`, color: c.machine.color,
      action: () => openGame(c.machine),
    })),
    ...world.spots.map((s) => ({ ...s, action: () => ACTIONS[s.id]?.(s) })),
  ];

  // ---------- Ruhmeshalle ----------
  const ALL_GAMES = [...MACHINES.filter((m) => m.load && m.id !== 'secret'), ...Object.values(PROP_GAMES)];
  function drawFame() {
    world.fx.shelf(myPrizes);
    world.fame.draw([
      ...ALL_GAMES.map((m) => {
        const v = storageFor(m.id).get();
        return { title: m.title, value: v === null ? '---' : `${v}${m.unit || ''}`, color: m.color };
      }),
      { title: 'TICKETS', value: String(tickets), color: '#ffe600' },
      { title: 'PRIZES', value: String(prizeCount()), color: '#39ff14' },
      { title: 'COLLECTION', value: `${[...owned].filter((id) => ['collect', 'song'].includes(ITEMS[id]?.effect)).length}/${SHOPS.reduce((n, sh) => n + sh.items.filter((i) => i.effect === 'collect' || i.effect === 'song').length, 0)}`, color: '#ff8a00' },
    ]);
  }
  world.fx.openHome(owned.has('home'));
  drawFame();
  onGameClosed = drawFame;

  // ---------- Pizza-Job: Pizza zu einem zufälligen Ziel bringen, bevor sie kalt ist ----------
  startJob = () => {
    const here = P;
    const options = world.targets.filter((tg) => tg.name !== 'PIZZA' && Math.hypot(tg.x - here.x, tg.z - here.z) > 12);
    const target = pick(options);
    const dist = Math.hypot(target.x - here.x, target.z - here.z);
    const secs = Math.round(12 + dist / 3.2);                  // weiter weg = mehr Zeit
    job = { target, until: performance.now() + secs * 1000, secs, dist };
    world.fx.beacon(target);
    setTimeout(() => toast(`🍕 Bring die Pizza zu: ${target.name} (${secs}s) – folge dem Lichtstrahl!`, '#ff8a00', 3500), 900);
    updateHud();
  };
  function updateJob() {
    if (!job) return;
    const p = P;
    const left = job.until - performance.now();
    if (Math.hypot(job.target.x - p.x, job.target.z - p.z) < 1.8) {
      // Lohn: Grundlohn nach Strecke + Trinkgeld für übrige Zeit
      const pay = Math.round(3 + job.dist / 12 + Math.max(0, left / 1000) / 6);
      world.fx.beacon(null);
      job = null;
      stats.pizzas++;
      saveStats();
      fanfare();
      addCoins(pay, '– Pizza geliefert! 🍕');
      return;
    }
    if (left <= 0) {
      world.fx.beacon(null);
      job = null;
      beep(140, 0.4, 'sawtooth', 0.06);
      toast('🥶 Zu spät – die Pizza ist kalt. Hol dir bei PIZZA einen neuen Auftrag!', '#ff3b3b', 3200);
      updateHud();
    }
  }
  let hudTick = 0;

  // ---------- Tastatur ----------
  const keys = {};
  let nearest = null;
  const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'KeyB', 'KeyA'];
  let konami = 0;
  window.addEventListener('keydown', (e) => {
    keys[e.code] = true;
    if (e.repeat) return;
    if (e.code === 'KeyE' && controls.isLocked && nearest) nearest.action();
    if (e.code === 'KeyP' && controls.isLocked && !e.ctrlKey) openStatus();
    if (e.code === 'KeyI' && controls.isLocked && !e.ctrlKey) openWardrobe();
    if (e.code === 'KeyM' && (controls.isLocked || touchActive)) map.toggle();
    // Geheimcode auch direkt in der Halle: ↑↑↓↓←→←→ B A
    if (controls.isLocked) {
      konami = e.code === KONAMI[konami] ? konami + 1 : (e.code === KONAMI[0] ? 1 : 0);
      if (konami === KONAMI.length) { konami = 0; startParty(); }
    }
  });
  window.addEventListener('keyup', (e) => { keys[e.code] = false; });
  // Fenster verliert den Fokus (Alt+Tab): sonst läuft man endlos weiter, weil das Loslassen nie ankommt
  window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

  // ---------- Touch: linker Daumen = Joystick, rechter Daumen = umsehen ----------
  const stick = { id: null, cx: 0, cy: 0, x: 0, y: 0 };
  const look = { id: null, x: 0, y: 0 };
  const euler = new THREE.Euler(0, 0, 0, 'YXZ');
  const STICK_R = 50;
  const canvasEl = renderer.domElement;
  canvasEl.addEventListener('touchstart', (e) => {
    if (!touchActive) return;
    e.preventDefault();
    for (const tp of e.changedTouches) {
      if (tp.clientX < window.innerWidth / 2 && stick.id === null) {
        Object.assign(stick, { id: tp.identifier, cx: tp.clientX, cy: tp.clientY, x: 0, y: 0 });
        stickBase.style.left = tp.clientX + 'px';
        stickBase.style.top = tp.clientY + 'px';
        stickKnob.style.transform = 'translate(-50%, -50%)';
        stickBase.classList.remove('hidden');
      } else if (look.id === null) {
        Object.assign(look, { id: tp.identifier, x: tp.clientX, y: tp.clientY });
      }
    }
  }, { passive: false });
  canvasEl.addEventListener('touchmove', (e) => {
    if (!touchActive) return;
    e.preventDefault();
    for (const tp of e.changedTouches) {
      if (tp.identifier === stick.id) {
        let dx = tp.clientX - stick.cx;
        let dy = tp.clientY - stick.cy;
        const d = Math.hypot(dx, dy);
        if (d > STICK_R) { dx *= STICK_R / d; dy *= STICK_R / d; }
        stick.x = dx / STICK_R;
        stick.y = dy / STICK_R;
        stickKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
      } else if (tp.identifier === look.id) {
        euler.setFromQuaternion(aim.quaternion);
        euler.y -= (tp.clientX - look.x) * LOOK_SPEED;
        euler.x -= (tp.clientY - look.y) * LOOK_SPEED;
        euler.x = Math.max(-0.8, Math.min(0.5, euler.x));
        aim.quaternion.setFromEuler(euler);
        look.x = tp.clientX;
        look.y = tp.clientY;
      }
    }
  }, { passive: false });
  const endTouch = (e) => {
    for (const tp of e.changedTouches) {
      if (tp.identifier === stick.id) {
        Object.assign(stick, { id: null, x: 0, y: 0 });
        stickBase.classList.add('hidden');
      } else if (tp.identifier === look.id) {
        look.id = null;
      }
    }
  };
  canvasEl.addEventListener('touchend', endTouch);
  canvasEl.addEventListener('touchcancel', endTouch);

  // Hinweis-Schild antippen = Spiel starten
  promptEl.addEventListener('click', () => {
    if (touchActive && nearest) nearest.action();
  });

  // ---------- Kollision ----------
  // Wände, Theken, Automaten usw. sind Kästen – in die darf man nicht hineinlaufen
  function collides(pos) {
    if (Math.abs(pos.x) > WORLD_LIMIT || Math.abs(pos.z) > WORLD_LIMIT) return true;
    const hd = world.homeDoor;
    if (hd?.locked && pos.x > hd.box.min.x - RADIUS && pos.x < hd.box.max.x + RADIUS && pos.z > hd.box.min.z - RADIUS && pos.z < hd.box.max.z + RADIUS) return true;
    return solids.some((b) =>
      pos.x > b.min.x - RADIUS && pos.x < b.max.x + RADIUS &&
      pos.z > b.min.z - RADIUS && pos.z < b.max.z + RADIUS);
  }

  // ---------- Kamera hinter der Figur ----------
  // Rückt näher ran, wenn eine Wand, ein Automat oder die Decke im Weg ist.
  const CAM_DIST = 3.2;
  const camTarget = new THREE.Vector3();
  const camDir = new THREE.Vector3();
  const camTry = new THREE.Vector3();
  let camDist = CAM_DIST;
  function camBlocked(p) {
    const m = 0.18;
    return solids.some((b) =>
      p.x > b.min.x - m && p.x < b.max.x + m && p.y > b.min.y - m && p.y < b.max.y + m &&
      p.z > b.min.z - m && p.z < b.max.z + m);
  }
  function placeCamera() {
    camDir.set(0, 0, -1).applyQuaternion(aim.quaternion);
    // über die rechte Schulter schauen (wenn da keine Wand ist)
    const sx = -camDir.z, sz = camDir.x, sl = Math.hypot(sx, sz) || 1;
    camTarget.set(P.x + (sx / sl) * 0.45, 1.6, P.z + (sz / sl) * 0.45);
    if (camBlocked(camTarget)) camTarget.set(P.x, 1.6, P.z);
    const maxY = insideHall(P) ? 5.6 : 2.85;       // Laden-/Wohnungsdecke ist niedriger (3,2 m)
    let want = 0.35;
    for (let d = 0.35; d <= CAM_DIST; d += 0.1) {
      camTry.copy(camTarget).addScaledVector(camDir, -d);
      if (camTry.y > maxY || camTry.y < 0.35 || camBlocked(camTry)) break;
      want = d;
    }
    // sanft zurück, schnell nach vorne (damit man nie durch Wände guckt)
    camDist = want < camDist ? want : camDist + (want - camDist) * 0.08;
    camera.position.copy(camTarget).addScaledVector(camDir, -camDist);
    camera.lookAt(camTarget.x + camDir.x, camTarget.y + camDir.y, camTarget.z + camDir.z);
    hero.visible = camDist > 0.8;                  // ganz nah: Figur ausblenden
  }

  // ---------- Welcher Automat ist vor mir? ----------
  const lookDir = new THREE.Vector3();
  function updateNearest() {
    lookDir.set(0, 0, -1).applyQuaternion(aim.quaternion);
    const len = Math.hypot(lookDir.x, lookDir.z) || 1;
    nearest = null;
    let bestDist = INTERACT_DISTANCE;
    for (const it of interactables) {
      const dx = it.x - P.x;
      const dz = it.z - P.z;
      const d = Math.hypot(dx, dz) || 0.001;
      const facing = (dx * lookDir.x + dz * lookDir.z) / (d * len);
      // nur wenn man VOR dem Ding steht (nicht dahinter oder daneben)
      const inFront = it.nx === undefined || -(dx * it.nx + dz * it.nz) / d > 0.4;
      if (d < Math.min(bestDist, it.reach || INTERACT_DISTANCE) && facing > 0.5 && inFront) {
        bestDist = d;
        nearest = it;
      }
    }
    if (nearest) {
      promptEl.innerHTML = TOUCH
        ? `<b>▶</b> ${nearest.label}`
        : `<b>E</b> – ${nearest.label}`;
      promptEl.style.borderColor = nearest.color;
      promptEl.classList.remove('hidden');
    } else {
      promptEl.classList.add('hidden');
    }
  }

  // ---------- Fenstergröße ----------
  // Hochkant (Handy) wäre der Blick sonst wie durch ein Schlüsselloch:
  // der Blickwinkel wird so gewählt, dass man zur Seite immer genug sieht.
  function fitCamera() {
    const aspect = window.innerWidth / window.innerHeight;
    camera.aspect = aspect;
    const minSide = THREE.MathUtils.degToRad(72);   // mindestens so viel Breite im Blick
    const v = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(minSide / 2) / aspect));
    camera.fov = Math.min(100, Math.max(70, v));
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  }
  fitCamera();
  window.addEventListener('resize', fitCamera);
  window.addEventListener('orientationchange', () => setTimeout(fitCamera, 300));

  // Ruckel-Wächter: misst die Bilder pro Sekunde und senkt/erhöht die Auflösung
  let fpsFrames = 0;
  let fpsTime = 0;
  function adaptQuality(dt) {
    fpsFrames++;
    fpsTime += dt;
    if (fpsTime < 2) return;
    const fps = fpsFrames / fpsTime;
    fpsFrames = 0;
    fpsTime = 0;
    let next = pixelRatio;
    if (fps < 40) next = Math.max(0.6, pixelRatio - 0.2);
    else if (fps > 57) next = Math.min(MAX_RATIO, pixelRatio + 0.1);
    if (Math.abs(next - pixelRatio) > 0.01) {
      pixelRatio = next;
      renderer.setPixelRatio(pixelRatio);
      renderer.setSize(window.innerWidth, window.innerHeight);
    }
  }

  // ---------- Hauptschleife ----------
  const clock = new THREE.Clock();
  let wasInside = false;
  let welcomed = false;
  let frozen = false;
  function animate() {
    requestAnimationFrame(animate);
    const rawDt = clock.getDelta();
    const dt = Math.min(rawDt, 0.05);
    const t = clock.elapsedTime;

    // Während ein Minispiel offen ist, steht die Halle still – spart Akku auf dem Handy
    if (inGame) {
      if (frozen) return;
      frozen = true;
    } else {
      frozen = false;
      if (!document.hidden) adaptQuality(Math.min(rawDt, 0.25));
    }

    if (controls.isLocked || touchActive) {
      let f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
      let r = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
      let run = keys.ShiftLeft || keys.ShiftRight ? 1.7 : 1;
      if (touchActive && (stick.x || stick.y)) {
        f = -stick.y;
        r = stick.x;
        run = Math.hypot(f, r) > 0.9 ? 1.4 : 1;   // Joystick ganz raus = schneller
      }
      const len = Math.max(1, Math.hypot(f, r));
      const pos = P;
      const fast = (boost.speedUntil > performance.now() ? 1.5 : 1)   // Kaffee/Milchshake
        * (outfit.shoes === 'wear-skates' ? 1.15 : 1)                 // Rollschuhe
        * (adminFlags.turbo ? 2 : 1);                                 // Admin-Turbo
      // Laufrichtung kommt vom Blick (Kamera), nicht von der Figur
      lookDir.set(0, 0, -1).applyQuaternion(aim.quaternion);
      lookDir.y = 0;
      lookDir.normalize();
      const step = SPEED * run * fast * dt / len;
      const mx = (lookDir.x * f - lookDir.z * r) * step;
      const mz = (lookDir.z * f + lookDir.x * r) * step;
      // erst x, dann z – so kann man an Wänden "entlang rutschen"
      pos.x += mx;
      if (collides(pos)) pos.x -= mx;
      pos.z += mz;
      if (collides(pos)) pos.z -= mz;

      // Figur dreht sich in Laufrichtung und bewegt Arme + Beine
      const moving = f !== 0 || r !== 0;
      if (moving) {
        const want = Math.atan2(mx, mz);
        let d = want - heroYaw;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        heroYaw += d * Math.min(1, dt * 12);
        walkPhase += dt * 8.5 * Math.min(1.6, run * fast);
      }
      walkAmt += ((moving ? Math.min(1.2, run) : 0) - walkAmt) * Math.min(1, dt * 10);

      updateNearest();

      // Türglocke beim Betreten der Halle
      const inside = insideHall(P);
      if (inside && !wasInside) {
        beep(1319, 0.35, 'sine', 0.07);
        setTimeout(() => beep(1047, 0.5, 'sine', 0.07), 280);
        if (!welcomed) { welcomed = true; toast('WELCOME TO NEON ALLEY!', '#00e5ff', 2500); }
      }
      wasInside = inside;
    }

    // Figur + Kamera hinter ihr
    hero.position.set(P.x, 0, P.z);
    hero.rotation.y = heroYaw;
    animateAvatar(hero, walkPhase, walkAmt);
    placeCamera();
    map.draw({ player: P, yaw: heroYaw, job: job?.target, home: owned.has('home') });

    const party = partyOn();
    const found = world.update(t, dt, { player: P, beat: jukebox.beat(), songName: jukebox.songName, party, coinReach: owned.has('magnet') ? 2 : 0.75 });
    if (found) addCoins(found);
    updateJob();
    // Anzeige oben (Job-Zeit, Boost) einmal pro Sekunde auffrischen
    hudTick += dt;
    if (hudTick > 0.5) { hudTick = 0; if (job || boost.speedUntil > performance.now() - 1000) updateHud(); }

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
    g.fillText(machine.load ? (TOUCH ? 'TAP TO PLAY' : 'PRESS E') : 'COMING SOON', 128, 145);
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

// Freie Stellplätze bekommen einen zweiten Automaten der beliebtesten Spiele
// (wie in einer echten Halle – gleicher Highscore wie das Original).
const EXTRA_COPIES = ['snake', 'pong', 'space', 'breakout'];

function placeMachines(scene) {
  // Stellplätze stehen in world.js (Doppelreihe, Insel, Geheimecke ...)
  const list = [...MACHINES, ...EXTRA_COPIES.map((id) => MACHINES.find((m) => m.id === id)).filter(Boolean)];
  return list.slice(0, MACHINE_SPOTS.length).map((machine, i) => {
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

// ======================================================================
//  Touch in den Minispielen: Tippen = Leertaste, Wischen = Pfeiltaste
//  (so funktionieren alle Spiele auf dem Handy, ohne sie umzubauen)
// ======================================================================
function setupGameTouch() {
  // Steuerkreuz + A-Knopf unter/neben dem Spiel (nur Handy/Tablet)
  if (TOUCH) {
    $('gamepad').classList.remove('hidden');
    for (const btn of document.querySelectorAll('#gamepad [data-key]')) {
      const code = btn.dataset.key;
      const key = code === 'Space' ? ' ' : code;
      const down = (e) => {
        e.preventDefault();
        btn.classList.add('active');
        navigator.vibrate?.(8);   // kurzes Brummen (nur Android)
        window.dispatchEvent(new KeyboardEvent('keydown', { code, key, cancelable: true }));
      };
      const up = (e) => {
        e.preventDefault();
        if (!btn.classList.contains('active')) return;
        btn.classList.remove('active');
        window.dispatchEvent(new KeyboardEvent('keyup', { code, key }));
      };
      btn.addEventListener('pointerdown', down);
      btn.addEventListener('pointerup', up);
      btn.addEventListener('pointercancel', up);
      btn.addEventListener('pointerleave', up);
      btn.addEventListener('contextmenu', (e) => e.preventDefault());
    }
  }

  const press = (code) => {
    window.dispatchEvent(new KeyboardEvent('keydown', { code, key: code === 'Space' ? ' ' : code, cancelable: true }));
    window.dispatchEvent(new KeyboardEvent('keyup', { code, key: code === 'Space' ? ' ' : code }));
  };
  let sx = 0;
  let sy = 0;
  gameCanvas.addEventListener('touchstart', (e) => {
    e.preventDefault();
    sx = e.changedTouches[0].clientX;
    sy = e.changedTouches[0].clientY;
  }, { passive: false });
  gameCanvas.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
  gameCanvas.addEventListener('touchend', (e) => {
    e.preventDefault();
    const dx = e.changedTouches[0].clientX - sx;
    const dy = e.changedTouches[0].clientY - sy;
    if (Math.hypot(dx, dy) < 25) press('Space');
    else if (Math.abs(dx) > Math.abs(dy)) press(dx > 0 ? 'ArrowRight' : 'ArrowLeft');
    else press(dy > 0 ? 'ArrowDown' : 'ArrowUp');
  }, { passive: false });
}
