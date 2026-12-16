import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';
import { MACHINES, PROP_GAMES } from './machines.js';
import { buildWorld, MACHINE_SPOTS, SPAWN, WORLD_LIMIT, FONT, NEON, PRIZES, SECRET_PRIZES, OLD_PRIZE_NAMES, insideHall, HALL } from './world.js';
import { createJukebox } from './music.js';
import { SHOPS, YUM, ITEMS, isOnce } from './shops.js';
import { drawAvatar, dressAvatar, buildAvatar, animateAvatar } from './avatar.js';
import { setupAdmin } from './admin.js';
import { createMap } from './map.js';
import { bakeStatic } from './bake.js';
import { createPortal } from './portal.js';
import { createShowcase } from './showcase.js';
import { itemModel } from './items3d.js';
import { createOnline, lobbyUrl, EMOTES } from './net.js';

// ======================================================================
//  Einstellungen
// ======================================================================
const SPEED = 4.2;                        // Laufgeschwindigkeit (gemütlich – Hoverboard macht schneller)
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
const hoverBtn = $('hover-btn');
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
let myPrizes = load('arcade-prizes', {});   // { 'CHROME DICE': 2, ... }
// alte Spielstände: frühere Preisnamen umbenennen
for (const [old, now] of Object.entries(OLD_PRIZE_NAMES)) {
  if (myPrizes[old]) { myPrizes[now] = (myPrizes[now] || 0) + myPrizes[old]; delete myPrizes[old]; save('arcade-prizes', myPrizes); }
}
const prizeCount = () => Object.values(myPrizes).reduce((a, b) => a + b, 0);

// ---------- Geld (Münzen) ----------
// Jede Runde an einem Automaten kostet Münzen. Man startet mit 10.
// Neue Münzen: aufsammeln (liegen überall), Pizza ausliefern, Teller spülen im DINER, Sofa durchsuchen.
let coins = load('arcade-coins', 10);
const owned = new Set(load('arcade-items', []));     // gekaufte Sammel-Sachen + Schallplatten
const boost = { speedUntil: 0, lucky: 0 };           // Milchshake/Kaffee + Glücks-Donut
let luckyRound = false;                              // läuft gerade ein Spiel mit doppelten Tickets?
let job = null;                                      // Pizza-Job: { target, until }
let hovering = false;                                  // fährt man gerade Hoverboard? (Taste H)
let setHover = () => {};                               // wird gesetzt, sobald die 3D-Welt steht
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
  const speed = boost.speedUntil > performance.now() ? `<span class="p"><i>BOOST</i>${Math.ceil((boost.speedUntil - performance.now()) / 1000)}s</span>` : '';
  const lucky = boost.lucky > 0 ? `<span class="t"><i>2× TICKETS</i>${boost.lucky}</span>` : '';
  const jobTxt = job ? `<span class="job"><i>LIEFERN</i>${job.target.name} · ${Math.max(0, Math.ceil((job.until - performance.now()) / 1000))}s</span>` : '';
  const free = adminFlags.free ? '<span class="admin"><i>ADMIN</i>FREE</span>' : '';
  hud.innerHTML = `<span><i>COINS</i>${coins}</span><span class="t"><i>TICKETS</i>${tickets}</span><span class="p"><i>PRIZES</i>${prizeCount()}</span>${speed}${lucky}${jobTxt}${free}`;
  passBtn.classList.toggle('hidden', !owned.has('pass'));
  wardrobeBtn.classList.toggle('hidden', ![...owned].some((id) => ITEMS[id]?.effect === 'wear'));
  wardrobeBtn.classList.toggle('shift', !owned.has('pass'));
  hoverBtn.classList.toggle('hidden', !owned.has('hoverboard'));
  hoverBtn.classList.toggle('on', hovering);
  if (gameCoins) gameCoins.textContent = `COINS ${coins}`;
}
function addTickets(n) {
  n = Math.max(0, Math.round(n)) * (luckyRound ? 2 : 1);   // Glücks-Donut = doppelt
  if (!n) return;
  tickets += n;
  save('arcade-tickets', tickets);
  updateHud();
  toast(`+${n} 🎟`, '#ffc23d', 1200);
}
updateHud();

// kleine Nachricht oben auf dem Bildschirm
let toastTimer = null;
const EMOJI = /[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}]\uFE0F?/gu;
function toast(text, color = '#ff2d95', ms = 2200) {
  // Emojis raus (wirkt sonst kindisch) – die Farbe am Rand sagt, worum es geht
  toastEl.textContent = String(text).replace(EMOJI, '').replace(/\s{2,}/g, ' ').replace(/^[\s·–-]+|[\s·–-]+$/g, '');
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
  const colors = ['#ff2d95', '#00e1ff', '#8a3dff', '#ffffff'];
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
  toast(text, '#2dffc4', 3500);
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
  gameCoins.textContent = `COINS ${coins}`;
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
        if (luckyRound) { boost.lucky--; updateHud(); toast('🍩 LUCKY! Doppelte Tickets in dieser Runde', '#ff7a1a', 1800); }
        return true;
      } : undefined,
      // Jobs (Spülen) zahlen Münzen aus
      earn: (n) => { stats.plates += n; addCoins(n, 'Lohn'); },
      // ARCADE PASS: Figur malen + Status-Daten
      avatar: (g, x, y, sz) => drawAvatar(g, x, y, sz, outfit),
      status: getStatus,
    });
  } catch (err) {
    console.error(err);
    drawComingSoon(ctx, machine, 'LOAD ERROR');
  }
}

// quiet = gleich geht das nächste Fenster auf → weder weiterlaufen noch Pause zeigen
function closeGame(relock, quiet = false) {
  if (!inGame) return;
  stopGame?.();
  stopGame = null;
  currentMachine = null;
  inGame = false;
  overlay.classList.add('hidden');
  jukebox.duck(false);
  onGameClosed();
  if (quiet) return;
  if (relock && resumeWalking) resumeWalking();
  else showPause();
}

// ======================================================================
//  Schau-Regal (showcase.js): Läden, Preis-Theke, Kleiderschrank, Wohnungs-Regal
// ======================================================================
let showcase = null;          // wird von init3D gebaut (braucht den Renderer)
function openShowcase(cfg) {
  if (inGame || !showcase) return;
  inGame = true;
  closeMap();
  currentMachine = { id: 'showcase' };
  if (controls?.isLocked) controls.unlock();
  touchActive = false;
  resetTouch();
  touchUI.classList.add('hidden');
  hud.classList.add('hidden');
  promptEl.classList.add('hidden');
  startScreen.classList.add('hidden');
  showcase.open({ sound: beep, ...cfg }, () => closeGame(true));
  stopGame = () => showcase.close();
}
const coinWallet = () => `COINS ${coins}`;
// Puppe mit Outfit (zum Anprobieren)
function outfitModel(o) {
  const a = buildAvatar();
  dressAvatar(a, o);
  return a;
}
// Zustand eines Laden-Artikels: Text auf dem Knopf + kleiner Hinweis
function itemState(it) {
  if (it.effect === 'wear' && owned.has(it.id)) return outfit[it.slot] === it.id ? { label: 'Ausziehen', badge: 'TRÄGST DU' } : { label: 'Anziehen', badge: 'GEHÖRT DIR' };
  if (it.effect === 'hover' && owned.has(it.id)) return { label: hovering ? 'Absteigen' : 'Aufsteigen', badge: 'GEHÖRT DIR' };
  if (isOnce(it) && owned.has(it.id)) return { label: null, badge: 'GEHÖRT DIR' };
  if (it.effect === 'job') return { label: 'Job starten' };
  return { label: it.price ? 'Kaufen' : 'Nehmen' };
}
function shopEntry(it) {
  const wear = it.effect === 'wear';
  return {
    name: it.name,
    desc: it.desc,
    price: it.price ? `${it.price} COINS` : 'GRATIS',
    avatar: wear,
    model: wear ? () => outfitModel({ ...outfit, [it.slot]: it.id }) : () => itemModel(it),
    state: () => itemState(it),
    action: () => {
      const r = buyItem(it);
      // Puppe zeigt danach dein neues Outfit
      return wear ? { ...r, rebuild: true } : r;
    },
  };
}
function openShop(shop) {
  openShowcase({ title: shop.name, color: shop.sign, wallet: coinWallet, items: shop.items.map(shopEntry) });
}

// ---------- Preis-Theke: Tickets gegen Preise, dazu geheime Preise ----------
function secretState() {
  return {
    party: load('arcade-party-found', false),
    streak: load('arcade-daily', { streak: 0 }).streak || 0,
    pizzas: stats.pizzas,
    bowling: Number(storageFor('bowling').get()) || 0,
    earned: stats.earned,
  };
}
function prizeEntry(p, secret) {
  const unlocked = !secret || p.check(secretState()) || myPrizes[p.name];
  return {
    name: p.name,
    desc: unlocked ? p.desc : 'Geheimer Preis · ' + p.hint,
    price: unlocked ? `${p.price} TICKETS` : '',
    locked: !unlocked,
    model: () => itemModel(p),
    state: () => {
      const n = myPrizes[p.name] || 0;
      if (!unlocked) return { label: null, badge: 'GEHEIM' };
      if (secret && n) return { label: null, badge: 'GEHÖRT DIR' };
      return { label: 'Eintauschen', badge: n ? `${n}× IM REGAL` : (secret ? 'FREIGESCHALTET' : '') };
    },
    action: () => {
      if (tickets < p.price) { beep(200, 0.2, 'sawtooth', 0.05); return { ok: false, msg: `Du brauchst ${p.price} Tickets – du hast ${tickets}.` }; }
      tickets -= p.price;
      myPrizes[p.name] = (myPrizes[p.name] || 0) + 1;
      save('arcade-tickets', tickets);
      save('arcade-prizes', myPrizes);
      updateHud();
      fanfare();
      return { ok: true, msg: `${p.name} gehört jetzt dir – steht im Regal deiner Wohnung.` };
    },
  };
}
function openPrizes() {
  openShowcase({
    title: 'PRIZE COUNTER', color: '#ff2d95', wallet: () => `TICKETS ${tickets}`,
    items: [...PRIZES.map((p) => prizeEntry(p, false)), ...SECRET_PRIZES.map((p) => prizeEntry(p, true))],
  });
}
// Regal in der Wohnung: alle gewonnenen Preise anschauen
function openMyShelf() {
  const mine = [...PRIZES, ...SECRET_PRIZES].filter((p) => myPrizes[p.name]);
  if (!mine.length) { toast('Dein Regal ist noch leer – tausch Tickets an der Preis-Theke in der Halle ein.', '#2dffc4', 3200); return; }
  openShowcase({
    title: 'MY PRIZES', color: '#2dffc4', wallet: () => `${prizeCount()} PREISE`,
    items: mine.map((p) => ({ name: p.name, desc: p.desc, price: '', model: () => itemModel(p), state: () => ({ label: null, badge: `${myPrizes[p.name]}× ` }) })),
  });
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
    return { ok: true, msg: on ? 'Steht dir!' : 'Ausgezogen.' };
  }
  if (it.effect === 'undress') {
    outfit = {};
    save('arcade-outfit', outfit);
    dressMannequin();
    return { ok: true, msg: 'Wieder ganz schlicht.' };
  }
  if (it.effect === 'hover' && owned.has(it.id)) {
    setHover(!hovering);
    return { ok: true, msg: hovering ? 'Aufgestiegen – ab geht’s!' : 'Abgestiegen.' };
  }
  if (once && owned.has(it.id)) return { ok: false, msg: 'Hast du schon.' };
  if (it.effect === 'job') {
    if (it.job === 'pizza') {
      if (job) return { ok: false, msg: 'Erst die aktuelle Pizza ausliefern!' };
      startJob();
      return { ok: true, msg: 'Los! Folge dem Lichtstrahl.', close: true };
    }
    if (it.job === 'dishes') {
      // Laden schließen und gleich das Spül-Spiel öffnen
      setTimeout(() => { closeGame(false, true); openGame(DISHES); }, 500);
      return { ok: true, msg: 'Schnapp dir den Schwamm!' };
    }
  }
  if (!spendCoins(it.price)) return { ok: false, msg: `Du brauchst ${it.price} Münzen – du hast ${coins}.` };
  switch (it.effect) {
    case 'food':
      setTimeout(() => toast(`${it.name}: ${YUM[Math.floor(Math.random() * YUM.length)]}`, '#ff7a1a', 2000), 300);
      return { ok: true, msg: 'Lass es dir schmecken.' };
    case 'speed':
      boost.speedUntil = Math.max(boost.speedUntil, performance.now()) + it.secs * 1000;
      updateHud();
      return { ok: true, msg: `${it.secs} Sekunden schneller unterwegs.` };
    case 'lucky':
      boost.lucky += it.games;
      updateHud();
      return { ok: true, msg: `Doppelte Tickets für die nächsten ${boost.lucky} Spiele.` };
    case 'party':
      setTimeout(() => startParty(it.secs, '🌈 RAINBOW SCOOP!'), 800);
      return { ok: true, msg: 'Regenbogen-Licht!', close: true };
    case 'tickets':
      addTickets(it.value);
      return { ok: true, msg: `+${it.value} Tickets.` };
    case 'collect':
    case 'song':
    case 'wear':
    case 'pass':
    case 'magnet':
    case 'hover':
      owned.add(it.id);
      save('arcade-items', [...owned]);
      onGameClosed();
      updateHud();
      if (it.effect === 'wear') { wear(it, true); return { ok: true, msg: 'Gehört dir für immer – und du hast es gleich an.' }; }
      if (it.effect === 'pass') {
        setTimeout(() => toast(TOUCH ? '🪪 ARCADE PASS! Tipp oben auf 🪪, um deinen Status zu sehen.' : '🪪 ARCADE PASS! Drück P, um deinen Status zu sehen.', '#2b8cff', 4000), 800);
        return { ok: true, msg: TOUCH ? 'Oben auf den Pass-Knopf tippen, um deinen Status zu sehen.' : 'Drück P, um deinen Status zu sehen.' };
      }
      if (it.effect === 'magnet') return { ok: true, msg: 'Münzen kommen jetzt zu dir.' };
      if (it.effect === 'hover') {
        setHover(true);
        return { ok: true, msg: TOUCH ? 'Gehört dir! Board-Knopf unten rechts = auf-/absteigen.' : 'Gehört dir! Taste H = auf-/absteigen.' };
      }
      if (it.effect === 'song') {
        setTimeout(() => { jukebox.playName(it.song); toast(`♪ ${it.song} – jetzt auch in der Jukebox!`, '#8a3dff', 3000); }, 300);
        return { ok: true, msg: 'Neuer Song in der Jukebox!' };
      }
      return { ok: true, msg: 'Neu in deiner Sammlung.' };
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
      ['COINS', coins, '#ffd23f'], ['TICKETS', tickets, '#ffc23d'], ['PRIZES', prizeCount(), '#2dffc4'],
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
      ['TOYS + COMICS', have(count((i) => i.effect === 'collect')), '#ff7a1a'],
      ['RECORDS', have(count((i) => i.effect === 'song')), '#8a3dff'],
      ['GADGETS', have(count((i) => ['pass', 'magnet', 'hover'].includes(i.effect))), '#2b8cff'],
      ['PRIZES WON', prizeCount(), '#2dffc4'],
      ['PARTY MODE', load('arcade-party-found', false) ? 'FOUND!' : '???', '#2dffc4'],
      ['MEMBER SINCE', new Date(stats.since).toLocaleDateString('de-DE')],
    ],
  };
}
// Kleiderschrank (Taste I / 👕-Knopf): alle gekauften Klamotten, direkt an- und ausziehen
const SLOT_NAME = { hat: 'Kopf', glasses: 'Brille', top: 'Oberteil', shoes: 'Schuhe' };
function openWardrobe() {
  if (inGame) return;
  const mine = () => Object.values(ITEMS)
    .filter((it) => it.effect === 'wear' && owned.has(it.id))
    .sort((a, b) => Object.keys(SLOT_NAME).indexOf(a.slot) - Object.keys(SLOT_NAME).indexOf(b.slot));
  if (!mine().length) {
    beep(200, 0.2, 'sawtooth', 0.05);
    toast('Dein Kleiderschrank ist noch leer – kauf Klamotten bei THREADS oder SUITS.', '#ff2d95', 3200);
    return;
  }
  const build = () => [
    ...mine().map((it) => ({
      ...shopEntry(it),
      desc: SLOT_NAME[it.slot] + (it.look === 'suit' ? ' · Anzug' : ''),
      price: '',
      // Puppe zeigt: so siehst du aus, wenn du das (nicht mehr) anhast
      model: () => outfitModel(outfit[it.slot] === it.id ? outfit : { ...outfit, [it.slot]: it.id }),
      action: () => ({ ...buyItem(it), rebuild: build }),
    })),
    {
      name: 'ALLES AUSZIEHEN', desc: 'Zurück zum schlichten Look.', price: '', avatar: true,
      model: () => outfitModel({}),
      state: () => ({ label: Object.keys(outfit).length ? 'Ausziehen' : null }),
      action: () => ({ ...buyItem({ effect: 'undress' }), rebuild: build }),
    },
  ];
  openShowcase({ title: 'WARDROBE', color: '#ff2d95', wallet: () => { const n = Object.keys(outfit).length; return n ? `TRÄGST ${n} TEIL${n > 1 ? 'E' : ''}` : 'NICHTS AN'; }, items: build() });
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

// Nach Esc: NICHT zurück zum Startbildschirm. Der Browser erlaubt das Maus-Fangen nach Esc
// erst wieder nach einem Klick – darum nur ein kleiner Hinweis "Klicken zum Weiterlaufen".
const resumeHint = document.createElement('button');
resumeHint.id = 'resume-hint';
resumeHint.className = 'hidden';
resumeHint.textContent = 'Klicken zum Weiterlaufen';
document.body.appendChild(resumeHint);
resumeHint.addEventListener('click', () => { hideResumeHint(); resumeWalking?.(); });
function showResumeHint() {
  if (TOUCH) { resumeWalking?.(); return; }      // Handy braucht kein Maus-Fangen
  startScreen.classList.add('hidden');
  hud.classList.remove('hidden');
  resumeHint.classList.remove('hidden');
}
function hideResumeHint() { resumeHint.classList.add('hidden'); }

function showPause() {
  hideResumeHint();
  closeMap();
  startScreen.classList.remove('hidden');
  enterBtn.textContent = '▶ Weiter';
}

closeBtn.addEventListener('click', () => closeGame(true));
if (TOUCH) closeBtn.textContent = '✕ Schließen';
// Der Browser verweigert das Maus-Fangen kurz nach Esc (ca. 1 s) → Hinweis statt stillem Nichts
document.addEventListener('pointerlockerror', () => {
  if (inGame) return;
  showResumeHint();
});
setupGameTouch();
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && inGame) { closeGame(false, true); showResumeHint(); }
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

function showFallback(err) {
  enterBtn.classList.add('hidden');
  const msg = $('webgl-error');
  msg.classList.remove('hidden');
  if (err) {
    // 3D gibt es, aber beim Aufbauen ist etwas schiefgegangen → ehrlich sagen + nochmal versuchen
    msg.innerHTML = '';
    msg.append('Beim Aufbauen der 3D-Welt ist ein Fehler passiert (' + String(err.message || err).slice(0, 120) + '). ');
    const again = document.createElement('a');
    again.href = location.pathname + '?lite';
    again.textContent = 'Mit einfacher Grafik versuchen';
    again.style.color = '#2dffc4';
    msg.append(again, ' · ');
    const reload = document.createElement('a');
    reload.href = location.pathname;
    reload.textContent = 'Neu laden';
    reload.style.color = '#2dffc4';
    msg.append(reload, document.createElement('br'), 'Solange kannst du die Automaten hier als Liste spielen:');
  }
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
    showFallback(err);
  });
} else {
  showFallback();
}

// ======================================================================
//  Die 3D-Halle
// ======================================================================
async function init3D() {
  // Schrift laden, damit die Automaten-Bildschirme richtig aussehen
  try { await Promise.all([`20px ${FONT}`, '800 20px Orbitron', '600 20px Rajdhani', '700 20px Rajdhani'].map((f) => document.fonts.load(f))); } catch { /* egal */ }

  // Handy/Tablet: ohne Kantenglättung und mit etwas geringerer Auflösung – spart Akku,
  // läuft flüssiger. Die Auflösung passt sich unten automatisch an (wenn es ruckelt).
  const renderer = new THREE.WebGLRenderer({ antialias: !TOUCH, powerPreference: 'high-performance' });
  const MAX_RATIO = Math.min(window.devicePixelRatio, TOUCH ? 1.5 : 2);
  let pixelRatio = MAX_RATIO;
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.id = 'scene';
  // Grafikkarte überlastet / Treiber neu gestartet → Hinweis statt schwarzem Bild
  renderer.domElement.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    toast('Die Grafik ist kurz ausgestiegen – bitte Seite neu laden (oder ?lite an die Adresse hängen).', '#ff3b3b', 15000);
  });
  document.body.prepend(renderer.domElement);

  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.1, 250);

  // ---------- Third Person ----------
  // P = wo deine Figur steht (y = Augenhöhe, nur für die Rechnung). Start: draußen vor der Tür.
  // aim = unsichtbarer "Blick": Maus / Wischen dreht ihn. Die Kamera schwebt dahinter und schaut auf die Figur.
  const P = new THREE.Vector3(SPAWN.x, 1.7, SPAWN.z);
  const aim = new THREE.Object3D();
  controls = new PointerLockControls(aim, document.body);
  // requestPointerLock gibt in Chrome ein Promise zurück – abgelehnt = sonst rote Meldung in der Konsole
  controls.lock = () => { try { document.body.requestPointerLock()?.catch?.(() => {}); } catch {} };
  controls.minPolarAngle = Math.PI / 2 - 0.5;    // nicht ganz nach oben schauen (Kamera würde im Boden landen)
  controls.maxPolarAngle = Math.PI / 2 + 0.8;    // nach unten = Kamera geht höher
  const hero = buildAvatar();                   // deine Figur
  scene.add(hero);
  // Hoverboard unter den Füßen (nur sichtbar, wenn man fährt)
  const board = new THREE.Group();
  const boardModel = itemModel(ITEMS.hoverboard);
  boardModel.scale.setScalar(2.1);
  boardModel.rotation.y = Math.PI / 2;            // längs in Laufrichtung
  boardModel.position.y = -0.15;
  board.add(boardModel);
  const boardGlow = new THREE.Mesh(new THREE.CircleGeometry(0.55, 24), new THREE.MeshBasicMaterial({
    color: 0x00e1ff, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  boardGlow.rotation.x = -Math.PI / 2;
  boardGlow.scale.set(0.55, 1, 1);
  boardGlow.position.y = -0.32;
  board.add(boardGlow);
  board.visible = false;
  hero.add(board);
  setHover = (on) => {
    hovering = on && owned.has('hoverboard');
    board.visible = hovering;
    if (!hovering) hero.position.y = 0;
    save('arcade-hover', hovering);
    beep(hovering ? 660 : 440, 0.15, 'sine', 0.05);
    if (hovering) setTimeout(() => beep(990, 0.2, 'sine', 0.04), 110);
    updateHud();
  };
  if (load('arcade-hover', false) && owned.has('hoverboard')) { hovering = true; board.visible = true; }
  hoverBtn.addEventListener('click', () => setHover(!hovering));

  // ---------- Online-Lobby (net.js): andere Spieler, Chat, Emotes ----------
  const online = createOnline({ scene, hero, boardModel, toast, chatEl: $('chat') });
  const nameInput = $('player-name'), roomInput = $('player-room'), chatBtn = $('chat-btn');
  if (lobbyUrl) {
    $('online-form').classList.remove('hidden');
    $('chat').classList.remove('hidden');
    chatBtn.classList.remove('hidden');
    nameInput.value = load('arcade-name', 'GAST-' + Math.floor(100 + Math.random() * 900));
    roomInput.value = load('arcade-room', '');
    // Tippen in den Feldern soll nicht das Spiel steuern
    [nameInput, roomInput].forEach((el) => {
      el.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') enterBtn.click(); });
      el.addEventListener('keyup', (e) => e.stopPropagation());
    });
  }
  chatBtn.addEventListener('click', () => (online.chatOpen ? online.closeChat() : online.openChat()));
  function goOnline() {
    if (!lobbyUrl) return;
    const name = nameInput.value.replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16) || 'GAST';
    const room = roomInput.value.trim().toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 24);
    nameInput.value = name;
    roomInput.value = room;
    save('arcade-name', name);
    save('arcade-room', room);
    online.connect(name, room || 'main', outfit, hovering);
  }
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
    goOnline();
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
    hideResumeHint();
    startScreen.classList.add('hidden');
    // (kein Fadenkreuz in Third Person – es läge sonst auf dem Kopf der Figur)
    hud.classList.remove('hidden');
  });
  controls.addEventListener('unlock', () => {
    promptEl.classList.add('hidden');
    online.closeChat();
    for (const k in keys) keys[k] = false;
    if (!inGame) showPause();
  });

  const world = buildWorld(scene, renderer);
  const cabinets = placeMachines(scene);
  const solids = [...world.colliders, ...cabinets.map((c) => c.box)];

  // Alles, was sich nie bewegt, zu wenigen großen Teilen zusammenkleben (bake.js) → läuft flüssiger.
  // Vorher kurz "probe-abspielen", damit bewegte Dinge (Autos, Discokugel, Münzen …) einzeln bleiben.
  world.fx.openHome(true);
  world.spots.filter((s) => s.id === 'pinball').forEach((s) => world.fx.pinball(s.index));
  const far = { x: 9999, z: 9999 };
  const baked = bakeStatic(scene, (i) => {
    const party = i > 90;
    world.update(i * 0.05, 0.05, { player: far, beat: i % 2, songName: '', party, coinReach: 0 });
    for (const m of world.pulse) m.color.setScalar(0.8 + 0.2 * Math.sin(i * 0.15));
  }, 200, (b) => {
    // drinnen / draußen / Wand getrennt halten (für portal.js)
    const hw = HALL.w / 2, hd = HALL.d / 2;
    if (b.min.x > -hw - 0.05 && b.max.x < hw + 0.05 && b.min.z > -hd - 0.05 && b.max.z < hd + 0.05 && b.max.y < HALL.h + 0.4) return 'in';
    if (b.max.x < -hw || b.min.x > hw || b.max.z < -hd || b.min.z > hd || b.min.y > HALL.h + 0.3) return 'out';
    return 'wall';
  });
  world.update(20, 0.05, { player: far, beat: 0, songName: '', party: false, coinReach: 0 });
  console.info('bake:', baked);
  world.prewarm(renderer, camera);
  const portal = createPortal(scene, HALL);

  showcase = createShowcase(renderer);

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
      toast(`🛠 ${k === 'free' ? 'Gratis spielen' : 'Turbo'}: ${v ? 'AN' : 'AUS'}`, '#ff7a1a', 1600);
    },
    giveCoins: (n) => addCoins(n, '(Admin)', false),
    setCoins: (n) => { coins = n; save('arcade-coins', coins); updateHud(); toast(`🛠 Münzen: ${n}`, '#ff7a1a', 1400); },
    giveTickets: (n) => { tickets += n; save('arcade-tickets', tickets); updateHud(); drawFame(); toast(`+${n} 🎟 (Admin)`, '#ffc23d', 1400); },
    unlockAll: () => {
      for (const it of Object.values(ITEMS)) if (isOnce(it)) owned.add(it.id);
      owned.add('home');
      save('arcade-items', [...owned]);
      world.fx.openHome(true);
      updateHud();
      drawFame();
      toast('🔓 Alles freigeschaltet: Klamotten, Sammlung, Schallplatten, Gadgets, Wohnung', '#2dffc4', 2600);
    },
    party: () => startParty(45, '🛠 ADMIN PARTY! 🎉'),
    status: () => openStatus(true),
    targets: () => world.targets,
    teleport: (tg) => {
      P.set(tg.x, 1.7, tg.z);
      resumeWalking();
      toast(`📍 ${tg.name}`, '#00e5ff', 1400);
    },
    toast: (t) => toast(t, '#ff7a1a'),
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
    snack: () => { clunk(); toast(pick(SNACKS) + '!', '#ff7a1a'); },
    drink: () => { clunk(); setTimeout(() => beep(900, 0.3, 'sine', 0.03), 450); toast(pick(DRINKS) + '!', '#00e5ff'); },
    kiosk: () => {
      for (let i = 0; i < 4; i++) setTimeout(() => beep(1200, 0.03, 'square', 0.03), i * 70);
      toast(`🎟 Du hast ${tickets} Tickets · 🏆 ${prizeCount()} Preise`, '#ff7a1a', 3000);
    },
    prizes: () => openPrizes(),
    claw: () => openGame(PROP_GAMES.claw),
    hockey: () => openGame(PROP_GAMES.hockey),
    jukebox: () => {
      const name = jukebox.next();
      toast(name ? `♪ ${name}` : '♪ Musik aus', '#ffc23d');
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
        toast(`🎱 ${pts.toLocaleString('de-DE')} Punkte!` + (pts > 100000 ? ' REPLAY!' : ''), '#8a3dff', 2600);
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
        else { beep(180, 0.2, 'triangle', 0.08); toast(pick(['KNAPP DANEBEN!', 'AM RING ABGEPRALLT!', 'FAST!']), '#ff7a1a', 1400); }
      });
      if (started) beep(300, 0.05, 'sine', 0.05);
    },
    photo: () => takePhoto(),
    shop: (spot) => {
      beep(1318, 0.12, 'sine', 0.06);
      setTimeout(() => beep(988, 0.25, 'sine', 0.06), 140);
      openShop(SHOPS.find((s) => s.name === spot.shop));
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
    shelf: () => openMyShelf(),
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
      if (now < sofaNext) { toast('Da ist nur noch Krümel… 🍪 Schau später nochmal.', '#8a3dff', 2000); return; }
      sofaNext = now + 90000;
      const n = pick([0, 1, 1, 2, 2, 3]);
      if (n) addCoins(n, 'unter dem Kissen!');
      else toast(pick(['Ein alter Kaugummi. Igitt! 🤢', 'Eine Socke?! 🧦', 'Ein Popcorn-Krümel. 🍿']), '#8a3dff', 2200);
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
      shotCam.updateMatrixWorld();
      portal(shotCam);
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
      toast('📸 KLICK! Foto gespeichert (arcade-photo.png)', '#ff2d95', 3000);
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
    g.strokeStyle = '#ff2d95';
    g.lineWidth = 10;
    g.strokeRect(40, 40, 640, 640);
    g.textAlign = 'center';
    g.fillStyle = '#120a24';
    g.font = `40px ${FONT}`;
    g.fillText('NEON ALLEY', 360, 770);
    g.font = `18px ${FONT}`;
    g.fillStyle = '#ff2d95';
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
      { title: 'TICKETS', value: String(tickets), color: '#ffc23d' },
      { title: 'PRIZES', value: String(prizeCount()), color: '#2dffc4' },
      { title: 'COLLECTION', value: `${[...owned].filter((id) => ['collect', 'song'].includes(ITEMS[id]?.effect)).length}/${SHOPS.reduce((n, sh) => n + sh.items.filter((i) => i.effect === 'collect' || i.effect === 'song').length, 0)}`, color: '#ff7a1a' },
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
    setTimeout(() => toast(`🍕 Bring die Pizza zu: ${target.name} (${secs}s) – folge dem Lichtstrahl!`, '#ff7a1a', 3500), 900);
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
    if (e.code === 'KeyH' && controls.isLocked && owned.has('hoverboard')) setHover(!hovering);
    if (e.code === 'KeyM' && (controls.isLocked || touchActive)) map.toggle();
    // Online: Enter/T = Chat, 1–6 = Emotes
    if ((e.code === 'Enter' || e.code === 'KeyT') && controls.isLocked && online.openChat()) { e.preventDefault(); keys[e.code] = false; }
    const em = controls.isLocked && online.online && EMOTES.find((x) => 'Digit' + x.key === e.code);
    if (em) online.emote(em.id);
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
  let shoulder = 0.45;
  // Nur große Dinge halten die Kamera auf (Wände, Theken, Automaten …).
  // Dünne Sachen wie Laternenmasten oder Poller nicht – sonst springt die Kamera beim Vorbeilaufen.
  const camSolids = solids.filter((b) => (b.max.x - b.min.x) > 0.6 || (b.max.z - b.min.z) > 0.6);
  function camBlocked(p) {
    const m = 0.15;
    return camSolids.some((b) =>
      p.x > b.min.x - m && p.x < b.max.x + m && p.y > b.min.y - m && p.y < b.max.y + m &&
      p.z > b.min.z - m && p.z < b.max.z + m);
  }
  function placeCamera() {
    camDir.set(0, 0, -1).applyQuaternion(aim.quaternion);
    // über die rechte Schulter schauen (wenn da keine Wand ist) – sanft hin und her, nicht springen
    const sx = -camDir.z, sz = camDir.x, sl = Math.hypot(sx, sz) || 1;
    camTarget.set(P.x + (sx / sl) * 0.45, 1.6, P.z + (sz / sl) * 0.45);
    shoulder += ((camBlocked(camTarget) ? 0 : 0.45) - shoulder) * 0.15;
    camTarget.set(P.x + (sx / sl) * shoulder, 1.6, P.z + (sz / sl) * shoulder);
    if (camBlocked(camTarget)) camTarget.set(P.x, 1.6, P.z);
    const maxY = world.camCeiling(P);              // Halle hoch, Laden/Wohnung niedrig, draußen offen
    let want = 0.35;
    for (let d = 0.35; d <= CAM_DIST; d += 0.1) {
      camTry.copy(camTarget).addScaledVector(camDir, -d);
      if (camTry.y > maxY || camTry.y < 0.35 || camBlocked(camTry)) break;
      want = d;
    }
    // sanft zurück, zügig (aber nicht schlagartig) nach vorne – so springt das Bild nicht
    camDist = want < camDist ? Math.max(want, camDist + (want - camDist) * 0.45) : camDist + (want - camDist) * 0.08;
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
        ? `<b>▶</b>${nearest.label}`
        : `<b>E</b>${nearest.label}`;
      promptEl.style.borderLeft = `3px solid ${nearest.color}`;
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

    // Schau-Regal offen: nur das kleine Regal zeichnen
    if (showcase.active) { showcase.render(dt); return; }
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
      const run = 1;                                  // (kein Sprinten mehr – gleichmäßiges Tempo)
      if (touchActive && (stick.x || stick.y)) {
        f = -stick.y;
        r = stick.x;
      }
      const len = Math.max(1, Math.hypot(f, r));
      const pos = P;
      const fast = (boost.speedUntil > performance.now() ? 1.5 : 1)   // Kaffee/Milchshake
        * (hovering ? 1.8 : outfit.shoes === 'wear-skates' ? 1.15 : 1) // Hoverboard / Rollschuhe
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
        walkPhase += dt * 8.5 * Math.min(1.6, run * (hovering ? 1 : fast));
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
    if (hovering) {
      // auf dem Board: leicht in den Knien, schwebt und wippt, Brett kippt beim Fahren etwas nach hinten
      animateAvatar(hero, 0, 0);
      const r = hero.userData.rig;
      r.legs.forEach(({ hip, knee }, i) => { hip.rotation.x = i ? 0.12 : -0.28; knee.rotation.x = 0.32; });
      r.arms.forEach(({ sh, el }, i) => { sh.rotation.x = i ? -0.35 : 0.25; el.rotation.x = -0.4; });
      hero.position.y = 0.34 + Math.sin(t * 3.2) * 0.035;
      board.rotation.x = -walkAmt * 0.07;
      boardGlow.material.opacity = 0.45 + Math.sin(t * 6) * 0.1;
      boardGlow.position.y = 0.03 - hero.position.y;          // Leuchten bleibt knapp über dem Boden
    } else animateAvatar(hero, walkPhase, walkAmt);
    hero.position.y += online.poseSelf(performance.now());
    online.update(dt, { x: P.x, z: P.z, yaw: heroYaw, walk: walkAmt, outfit, hover: hovering });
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

    portal(camera);
    renderer.render(scene, camera);
  }
  animate();
}

// ======================================================================
//  Automaten
// ======================================================================
// Bildschirm-Bild: Titel, Highscore-Zeile, blinkendes INSERT COIN (texOn/texOff wechseln sich ab)
function screenTexture(machine, on) {
  const W = 320, H = 248;                        // gleiches Seitenverhältnis wie der Bildschirm (0,8 × 0,62 m)
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(W / 2, H / 2, 20, W / 2, H / 2, W * 0.7);
  grd.addColorStop(0, '#10101c');
  grd.addColorStop(1, '#020205');
  g.fillStyle = grd;
  g.fillRect(0, 0, W, H);
  g.textAlign = 'center';
  // kleine Pixel-Deko in der Spielfarbe
  g.fillStyle = machine.color;
  g.globalAlpha = 0.35;
  for (let i = 0; i < 14; i++) g.fillRect(20 + i * 21, 30 + ((i * 7) % 3) * 6, 10, 10);
  g.globalAlpha = 1;
  g.shadowColor = machine.color;
  g.shadowBlur = 16;
  let size = 34;
  do {
    g.font = `${size}px ${FONT}`;
    size -= 2;
  } while (g.measureText(machine.title).width > 270 && size > 10);
  g.fillText(machine.title, W / 2, 118);
  g.shadowBlur = 0;
  g.fillStyle = 'rgba(255,255,255,0.55)';
  g.font = `10px ${FONT}`;
  g.fillText('HI-SCORE  ' + String(Math.floor(Math.random() * 90000) + 10000), W / 2, 158);
  if (on) {
    g.fillStyle = '#ffc23d';
    g.font = `12px ${FONT}`;
    g.fillText(machine.load ? (TOUCH ? 'TAP TO PLAY' : 'INSERT COIN') : 'COMING SOON', W / 2, 205);
  }
  // Scanlines + dunkle Ecken (Röhren-Look)
  g.fillStyle = 'rgba(0,0,0,0.25)';
  for (let y = 0; y < H; y += 3) g.fillRect(0, y, W, 1);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Titelschild oben (leuchtet von hinten)
function marqueeTexture(machine) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 120;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, 120);
  grd.addColorStop(0, '#16131f');
  grd.addColorStop(1, '#07060b');
  g.fillStyle = grd;
  g.fillRect(0, 0, 512, 120);
  g.fillStyle = machine.color;
  g.fillRect(0, 0, 512, 4);
  g.fillRect(0, 116, 512, 4);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `800 64px Orbitron, sans-serif`;
  g.shadowColor = machine.color;
  for (const b of [28, 10, 0]) { g.shadowBlur = b; g.fillStyle = b ? machine.color : '#fff'; g.fillText(machine.title, 256, 62); }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Seitenprofil eines Automaten (z = nach vorne, y = hoch). Alle Automaten teilen sich diese Form.
const CAB_PROFILE = [
  [-0.45, 0], [0.42, 0], [0.42, 0.92], [0.52, 1.0], [0.5, 1.06], [0.27, 1.13],    // Fuß, Front, Bedienfeld
  [0.12, 1.78], [0.3, 1.86], [0.3, 2.16], [-0.45, 2.16],                          // Bildschirm, Titelschild, Dach
];
const CAB_W = 1.2;
let cabGeo = null;
const cabMats = new Map();
const cabMat = (key, make) => { if (!cabMats.has(key)) cabMats.set(key, make()); return cabMats.get(key); };

function buildCabinet(machine) {
  const group = new THREE.Group();
  const color = new THREE.Color(machine.color);
  // Gehäuse: das Profil wird einmal über die ganze Breite "ausgestanzt" (eine Form für alle)
  if (!cabGeo) {
    const shape = new THREE.Shape(CAB_PROFILE.map(([z, y]) => new THREE.Vector2(z, y)));
    cabGeo = {
      body: new THREE.ExtrudeGeometry(shape, { depth: CAB_W, bevelEnabled: false }),
      side: new THREE.ExtrudeGeometry(shape, { depth: 0.04, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.01, bevelSegments: 1 }),
    };
    // Profil liegt in x/y – drehen, damit es in z/y liegt
    for (const geo of Object.values(cabGeo)) geo.rotateY(-Math.PI / 2);
  }
  const bodyMat = cabMat('body', () => new THREE.MeshStandardMaterial({ color: 0x121019, roughness: 0.5, metalness: 0.2 }));
  const body = new THREE.Mesh(cabGeo.body, bodyMat);
  body.position.x = CAB_W / 2;
  group.add(body);
  // Seitenwände: schwarz glänzend, Kante leuchtet in der Spielfarbe
  const sideMat = cabMat('side', () => new THREE.MeshStandardMaterial({ color: 0x07060a, roughness: 0.25, metalness: 0.4 }));
  const edgeMat = cabMat('edge' + machine.color, () => new THREE.MeshBasicMaterial({ color }));
  for (const sx of [-1, 1]) {
    const side = new THREE.Mesh(cabGeo.side, sideMat);
    side.position.x = sx > 0 ? CAB_W / 2 + 0.04 : -CAB_W / 2;
    group.add(side);
    // Leuchtkante entlang der Vorderseite (Fuß → Bedienfeld → Bildschirm → Schild)
    for (let i = 1; i < 8; i++) {
      const [z1, y1] = CAB_PROFILE[i], [z2, y2] = CAB_PROFILE[i + 1];
      const len = Math.hypot(z2 - z1, y2 - y1);
      const seg = new THREE.Mesh(new THREE.BoxGeometry(0.018, len, 0.018), edgeMat);
      seg.position.set(sx * (CAB_W / 2 + 0.03), (y1 + y2) / 2, (z1 + z2) / 2 + 0.012);
      seg.rotation.x = Math.atan2(z2 - z1, y2 - y1);
      group.add(seg);
    }
  }

  // Bildschirm: liegt genau in der schrägen Front (zwischen Bedienfeld und Schild)
  const [zb, yb] = CAB_PROFILE[5], [zt, yt] = CAB_PROFILE[6];
  const tilt = Math.atan2(zb - zt, yt - yb);           // wie weit der Bildschirm nach hinten kippt
  const mid = [(zb + zt) / 2, (yb + yt) / 2];
  const nz = Math.cos(tilt), ny = Math.sin(tilt);      // Richtung "aus dem Bildschirm heraus"
  const bezel = new THREE.Mesh(new THREE.PlaneGeometry(1.02, 0.62), cabMat('bezel', () => new THREE.MeshBasicMaterial({ color: 0x020203 })));
  bezel.position.set(0, mid[1] + ny * 0.004, mid[0] + nz * 0.004);
  bezel.rotation.x = -tilt;
  group.add(bezel);
  const texOn = screenTexture(machine, true);
  const texOff = screenTexture(machine, false);
  const screenMat = new THREE.MeshBasicMaterial({ map: texOn });
  screenMat.userData.live = true;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.59), screenMat);
  screen.position.set(0, mid[1] + ny * 0.008, mid[0] + nz * 0.008);
  screen.rotation.x = -tilt;
  group.add(screen);

  // Titelschild oben
  const marquee = new THREE.Mesh(new THREE.PlaneGeometry(CAB_W, 0.29), new THREE.MeshBasicMaterial({ map: marqueeTexture(machine) }));
  marquee.position.set(0, 2.01, 0.302);
  group.add(marquee);

  // Bedienfeld: Joystick + Knöpfe auf der schrägen Fläche
  const [zp1, yp1] = CAB_PROFILE[4], [zp2, yp2] = CAB_PROFILE[5];
  const pTilt = Math.atan2(yp2 - yp1, zp1 - zp2);
  const panel = new THREE.Group();
  panel.position.set(0, (yp1 + yp2) / 2, (zp1 + zp2) / 2);
  panel.rotation.x = pTilt;
  group.add(panel);
  const dark = cabMat('stick', () => new THREE.MeshStandardMaterial({ color: 0x18161f, roughness: 0.3, metalness: 0.6 }));
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.11, 8), dark);
  stick.position.set(-0.28, 0.055, 0);
  panel.add(stick);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.038, 16, 12), cabMat('knob' + machine.color, () => new THREE.MeshStandardMaterial({ color, roughness: 0.25 })));
  knob.position.set(-0.28, 0.12, 0);
  panel.add(knob);
  const btnMat = cabMat('btn' + machine.color, () => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.6, roughness: 0.3 }));
  const btnW = cabMat('btnw', () => new THREE.MeshStandardMaterial({ color: 0xf2f2f6, emissive: 0xffffff, emissiveIntensity: 0.25, roughness: 0.3 }));
  [[0.02, 0.02], [0.12, 0.04], [0.22, 0.02], [0.07, -0.05], [0.17, -0.03]].forEach(([x, z], i) => {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.025, 16), i < 3 ? btnMat : btnW);
    b.position.set(x, 0.012, z);
    panel.add(b);
  });

  // Münzeinwurf vorne unten
  const coinDoor = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.3), dark);
  coinDoor.position.set(0, 0.62, 0.422);
  group.add(coinDoor);
  for (const x of [-0.07, 0.07]) {
    const slot = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.08), cabMat('slot', () => new THREE.MeshBasicMaterial({ color: 0xff3355 })));
    slot.position.set(x, 0.66, 0.424);
    group.add(slot);
  }
  // leichtes Leuchten der Spielfarbe auf den Boden vor dem Automaten
  const floorGlow = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.9), cabMat('glow' + machine.color, () => new THREE.MeshBasicMaterial({
    color, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false,
  })));
  floorGlow.rotation.x = -Math.PI / 2;
  floorGlow.position.set(0, 0.006, 0.85);
  group.add(floorGlow);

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
