// NEON ALLEY – Online-Lobby (Spiel-Seite)
// Verbindet sich mit dem kleinen Cloudflare-Server (server/lobby.js), zeigt die anderen Spieler als Figuren
// mit Namensschild, verschickt die eigene Position ~10× pro Sekunde, Chat + Emotes.
// Geteilt wird nur: Name, Outfit, Hoverboard an/aus, Position, Chat, Emotes. Münzen/Tickets bleiben lokal.
import * as THREE from 'three';
import { buildAvatar, dressAvatar, animateAvatar } from './avatar.js';

// Adresse des Lobby-Servers. Zum Testen geht auch ?lobby=ws://localhost:8787/ws in der Adresszeile.
const LOBBY_URL = '';
export const lobbyUrl = new URLSearchParams(location.search).get('lobby') || LOBBY_URL;

export const EMOTES = [
  { id: 'wave', label: 'HI', key: '1', bubble: 'HI!' },
  { id: 'dance', label: 'TANZ', key: '2', bubble: '♪ ♫' },
  { id: 'jump', label: 'JUMP', key: '3', bubble: '' },
  { id: 'heart', label: '♥', key: '4', bubble: '♥' },
  { id: 'laugh', label: 'HAHA', key: '5', bubble: 'HAHA' },
  { id: 'gg', label: 'GG', key: '6', bubble: 'GG' },
];
const EMOTE_LEN = { wave: 2.2, dance: 4, jump: 1.1, heart: 2, laugh: 2, gg: 2 };

// ---------- Schilder (Name, Sprechblase) als kleine Bilder im 3D-Raum ----------
function textSprite(text, { color = '#ffffff', border = '#00e1ff', size = 34, bubble = false } = {}) {
  const c = document.createElement('canvas');
  const g = c.getContext('2d');
  const font = `700 ${size}px Rajdhani, Inter, sans-serif`;
  g.font = font;
  // Zeilen umbrechen (Sprechblasen), max. 3 Zeilen
  const words = String(text).split(' ');
  const lines = [];
  let line = '';
  const maxW = bubble ? 420 : 9999;
  for (const w of words) {
    const t = line ? line + ' ' + w : w;
    if (g.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t;
  }
  lines.push(line);
  if (lines.length > 3) { lines.length = 3; lines[2] += '…'; }
  const w = Math.ceil(Math.max(...lines.map((l) => g.measureText(l).width))) + 36;
  const lh = size * 1.15;
  const h = Math.ceil(lines.length * lh + 22 + (bubble ? 14 : 0));
  c.width = w; c.height = h;
  g.font = font;
  const bh = h - (bubble ? 14 : 0);
  g.fillStyle = bubble ? 'rgba(255,255,255,0.94)' : 'rgba(7,4,15,0.78)';
  g.strokeStyle = border;
  g.lineWidth = 3;
  g.beginPath();
  g.roundRect(2, 2, w - 4, bh - 4, bubble ? 16 : 10);
  if (bubble) { g.moveTo(w / 2 - 10, bh - 3); g.lineTo(w / 2, h - 2); g.lineTo(w / 2 + 10, bh - 3); }
  g.fill();
  if (!bubble) g.stroke();
  g.fillStyle = bubble ? '#14101f' : color;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  lines.forEach((l, i) => g.fillText(l, w / 2, 11 + lh * (i + 0.5)));
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  const s = 0.0062;
  sp.scale.set(w * s, h * s, 1);
  sp.center.set(0.5, 0);
  sp.renderOrder = 10;
  sp.userData.dynamic = true;
  return sp;
}
function disposeSprite(sp) {
  if (!sp) return;
  sp.parent?.remove(sp);
  sp.material.map.dispose();
  sp.material.dispose();
}

// Farbe fürs Namensschild aus dem Namen (immer gleich für denselben Namen)
const TAG_COLORS = ['#00e1ff', '#ff2d95', '#2dffc4', '#ffc23d', '#b98bff'];
const tagColor = (name) => TAG_COLORS[[...name].reduce((a, ch) => a + ch.charCodeAt(0), 0) % TAG_COLORS.length];

// ---------- Emote-Bewegungen (für alle Figuren, auch dich) ----------
// Wird nach animateAvatar aufgerufen. Gibt zurück, wie hoch die Figur zusätzlich springt.
export function poseEmote(root, em, now) {
  if (!em) return 0;
  const k = (now - em.t0) / 1000;
  if (k > EMOTE_LEN[em.e]) return 0;
  const rig = root.userData.rig;
  if (!rig) return 0;
  const [left, right] = rig.arms;
  switch (em.e) {
    case 'wave':
      right.sh.rotation.x = -2.7;
      right.sh.rotation.z = -0.25 + Math.sin(k * 12) * 0.35;
      right.el.rotation.x = -0.3;
      return 0;
    case 'dance': {
      const b = Math.sin(k * 9);
      rig.arms.forEach(({ sh, el }, i) => { sh.rotation.x = -1.4 + (i ? b : -b) * 0.6; el.rotation.x = -1.1; });
      rig.legs.forEach(({ hip, knee }, i) => { hip.rotation.x = (i ? b : -b) * 0.3; knee.rotation.x = 0.25 + Math.abs(b) * 0.2; });
      rig.body.rotation.y = Math.sin(k * 4.5) * 0.5;
      return Math.abs(b) * 0.06;
    }
    case 'jump': {
      const up = Math.max(0, Math.sin(Math.min(1, k / 0.75) * Math.PI));
      rig.arms.forEach(({ sh, el }) => { sh.rotation.x = -2.6 * up; el.rotation.x = -0.2; });
      return up * 0.55;
    }
    case 'heart':
      rig.arms.forEach(({ sh, el }) => { sh.rotation.x = -1.2; el.rotation.x = -1.6; });
      return 0;
    case 'laugh':
      rig.arms.forEach(({ sh, el }) => { sh.rotation.x = -0.5; el.rotation.x = -1.3; });
      rig.body.rotation.x = Math.sin(k * 18) * 0.05 - 0.08;
      return 0;
    case 'gg':
      left.sh.rotation.x = -2.8; right.sh.rotation.x = -2.8;
      left.el.rotation.x = right.el.rotation.x = -0.2;
      return Math.max(0, Math.sin(k * 7)) * 0.08;
  }
  return 0;
}
// Körper-Drehung vom Tanzen/Lachen wieder zurücksetzen
const resetBody = (root) => { const b = root.userData.rig?.body; if (b) { b.rotation.y = 0; b.rotation.x = 0; } };

// ----------------------------------------------------------------------
export function createOnline({ scene, hero, boardModel, toast, chatEl }) {
  const players = new Map();       // id -> Spieler
  let ws = null, myId = null, retry = 0, retryTimer = null, wanted = false;
  let me = { name: '', room: 'main', outfit: {}, hover: false };
  let lastSent = { x: 1e9, z: 1e9, y: 0, at: 0 }, lastPing = 0, lastLook = '';
  const self = { em: null, bubble: null, bubbleUntil: 0 };

  // ---- Chat-Fenster unten links ----
  const logEl = chatEl.querySelector('.chat-log');
  const badge = chatEl.querySelector('.chat-badge');
  const bar = chatEl.querySelector('.chat-bar');
  const input = chatEl.querySelector('input');
  const emoteRow = chatEl.querySelector('.chat-emotes');
  EMOTES.forEach((em) => {
    const b = document.createElement('button');
    b.textContent = em.label;
    b.title = `Taste ${em.key}`;
    b.addEventListener('click', () => { emote(em.id); closeChat(); });
    emoteRow.appendChild(b);
  });
  function addLine(name, text, color = '#fff') {
    const d = document.createElement('div');
    const n = document.createElement('b');
    n.textContent = name;
    n.style.color = color;
    d.append(n, document.createTextNode(text));
    logEl.appendChild(d);
    while (logEl.children.length > 7) logEl.firstChild.remove();
    setTimeout(() => d.classList.add('old'), 12000);
  }
  function setBadge() {
    const n = players.size + 1;
    badge.textContent = ws?.readyState === 1
      ? `● ${n} ONLINE${me.room !== 'main' ? ' · RAUM ' + me.room.toUpperCase() : ''}`
      : wanted ? '○ VERBINDE …' : '';
    badge.classList.toggle('off', ws?.readyState !== 1);
  }
  let chatOpen = false;
  function openChat() {
    if (!ws || ws.readyState !== 1) return false;
    chatOpen = true;
    bar.classList.remove('hidden');
    chatEl.classList.add('open');
    input.value = '';
    setTimeout(() => input.focus(), 0);
    return true;
  }
  function closeChat() {
    chatOpen = false;
    bar.classList.add('hidden');
    chatEl.classList.remove('open');
    input.blur();
  }
  // Tippen im Chat soll die Figur nicht laufen lassen → Tasten nicht ans Spiel weiterreichen
  input.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Enter') {
      const text = input.value.trim().slice(0, 80);
      if (text) say(text);
      closeChat();
    } else if (e.key === 'Escape') closeChat();
  });
  input.addEventListener('keyup', (e) => e.stopPropagation());
  input.addEventListener('blur', () => setTimeout(() => { if (chatOpen && document.activeElement !== input) closeChat(); }, 150));

  // ---- Verbindung ----
  function connect(name, room, outfit, hover) {
    if (!lobbyUrl) return;
    const roomChanged = room !== me.room;
    me = { name, room, outfit, hover };
    wanted = true;
    if (ws && ws.readyState <= 1 && !roomChanged) { sendHello(); return; }
    if (ws) { ws.onclose = null; ws.close(); clearPlayers(); }
    open();
  }
  function open() {
    clearTimeout(retryTimer);
    const url = `${lobbyUrl}${lobbyUrl.includes('?') ? '&' : '?'}room=${encodeURIComponent(me.room)}`;
    try { ws = new WebSocket(url); } catch { return later(); }
    setBadge();
    ws.onopen = () => { retry = 0; sendHello(); setBadge(); };
    ws.onmessage = (ev) => { let m; try { m = JSON.parse(ev.data); } catch { return; } handle(m); };
    ws.onclose = (ev) => {
      clearPlayers();
      ws = null;
      setBadge();
      if (ev.code === 4000) { toast('Der Raum ist voll – versuch einen anderen Raum-Code', '#ff3b3b', 4000); wanted = false; return; }
      if (wanted) later();
    };
  }
  function later() {
    retry = Math.min(retry + 1, 6);
    retryTimer = setTimeout(() => { if (wanted && !ws) open(); }, 1500 * retry);
  }
  function send(m) { if (ws?.readyState === 1) ws.send(JSON.stringify(m)); }
  function sendHello() {
    lastLook = JSON.stringify([me.name, me.outfit, me.hover]);
    send({ t: 'hello', name: me.name, outfit: me.outfit, hover: me.hover, x: lastSent.x < 1e8 ? lastSent.x : 0, z: lastSent.z < 1e8 ? lastSent.z : 0, y: lastSent.y });
  }

  // Tab lange im Hintergrund → Verbindung schließen (spart Server-Zeit), beim Zurückkommen neu verbinden
  let hiddenTimer = null;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      hiddenTimer = setTimeout(() => { if (ws) { ws.onclose = null; ws.close(); ws = null; clearPlayers(); setBadge(); } }, 120000);
    } else {
      clearTimeout(hiddenTimer);
      if (wanted && !ws) open();
    }
  });

  // ---- andere Spieler ----
  function addPlayer(p) {
    if (players.has(p.id)) removePlayer(p.id);
    const root = buildAvatar();
    root.userData.dynamic = true;
    dressAvatar(root, p.outfit || {});
    const board = boardModel.clone();
    board.visible = !!p.hover;
    root.add(board);
    const pl = {
      id: p.id, name: p.name, root, board, hover: !!p.hover,
      x: p.x || 0, z: p.z || 0, yaw: p.y || 0,
      tx: p.x || 0, tz: p.z || 0, tyaw: p.y || 0, tw: 0,
      phase: 0, amt: 0, em: null, bubble: null, bubbleUntil: 0, tag: null,
    };
    setTag(pl);
    root.position.set(pl.x, 0, pl.z);
    scene.add(root);
    players.set(p.id, pl);
    return pl;
  }
  function setTag(pl) {
    disposeSprite(pl.tag);
    const col = tagColor(pl.name);
    pl.tag = textSprite(pl.name, { color: col, border: col });
    pl.tag.position.y = 2.02;
    pl.root.add(pl.tag);
  }
  function removePlayer(id) {
    const pl = players.get(id);
    if (!pl) return;
    disposeSprite(pl.tag);
    disposeSprite(pl.bubble);
    scene.remove(pl.root);
    pl.root.userData.body?.traverse((o) => o.geometry?.dispose());   // Board teilt sich die Teile mit deinem → nicht wegräumen
    players.delete(id);
  }
  function clearPlayers() { [...players.keys()].forEach(removePlayer); }

  function bubbleOn(who, root, text, ms = 5000) {
    disposeSprite(who.bubble);
    who.bubble = null;
    if (!text) return;
    who.bubble = textSprite(text, { bubble: true, size: 32 });
    who.bubble.position.y = 2.42;
    root.add(who.bubble);
    who.bubbleUntil = performance.now() + ms;
  }

  function handle(m) {
    switch (m.t) {
      case 'welcome':
        myId = m.id;
        clearPlayers();
        m.players.forEach(addPlayer);
        setBadge();
        if (players.size) toast(`ONLINE · ${players.size} ${players.size === 1 ? 'Spieler ist' : 'Spieler sind'} schon da`, '#00e1ff', 2600);
        break;
      case 'join':
        addPlayer(m);
        addLine(m.name, ' ist da', tagColor(m.name));
        setBadge();
        break;
      case 'leave': {
        const pl = players.get(m.id);
        if (pl) addLine(pl.name, ' ist gegangen', '#888');
        removePlayer(m.id);
        setBadge();
        break;
      }
      case 'look': {
        const pl = players.get(m.id);
        if (!pl) break;
        if (pl.name !== m.name) { pl.name = m.name; setTag(pl); }
        dressAvatar(pl.root, m.outfit || {});
        pl.hover = !!m.hover;
        pl.board.visible = pl.hover;
        break;
      }
      case 'p': {
        const pl = players.get(m.id);
        if (!pl) break;
        pl.tx = m.x; pl.tz = m.z; pl.tyaw = m.y; pl.tw = m.w || 0;
        break;
      }
      case 'chat': {
        const pl = players.get(m.id);
        if (!pl) break;
        addLine(pl.name, ': ' + m.text, tagColor(pl.name));
        bubbleOn(pl, pl.root, m.text);
        break;
      }
      case 'emote': {
        const pl = players.get(m.id);
        if (!pl) break;
        pl.em = { e: m.e, t0: performance.now() };
        const b = EMOTES.find((x) => x.id === m.e)?.bubble;
        if (b) bubbleOn(pl, pl.root, b, 2000);
        break;
      }
    }
  }

  // ---- eigene Aktionen ----
  function say(text) {
    send({ t: 'chat', text });
    addLine(me.name, ': ' + text, tagColor(me.name));
    bubbleOn(self, hero, text);
  }
  let lastEmote = 0;
  function emote(e) {
    if (performance.now() - lastEmote < 700) return;
    lastEmote = performance.now();
    self.em = { e, t0: performance.now() };
    const b = EMOTES.find((x) => x.id === e)?.bubble;
    if (b) bubbleOn(self, hero, b, 2000);
    send({ t: 'emote', e });
  }

  // ---- jedes Bild: andere Figuren weich hinterherziehen, eigene Position verschicken ----
  const angle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  function update(dt, state) {
    const now = performance.now();
    for (const pl of players.values()) {
      const dx = pl.tx - pl.x, dz = pl.tz - pl.z;
      const d = Math.hypot(dx, dz);
      if (d > 12) { pl.x = pl.tx; pl.z = pl.tz; }      // weit weg (z. B. teleportiert) → direkt hinspringen
      else { const f = Math.min(1, dt * 9); pl.x += dx * f; pl.z += dz * f; }
      pl.yaw += angle(pl.tyaw - pl.yaw) * Math.min(1, dt * 10);
      pl.amt += (Math.min(1.2, pl.tw) - pl.amt) * Math.min(1, dt * 8);
      pl.phase += dt * 8.5 * (pl.hover ? 0 : Math.min(1.6, 0.4 + pl.tw));
      // weit weg → gar nicht zeichnen (spart Leistung)
      const far = Math.hypot(pl.x - state.x, pl.z - state.z) > 60;
      pl.root.visible = !far;
      if (far) continue;
      pl.root.position.set(pl.x, 0, pl.z);
      pl.root.rotation.y = pl.yaw;
      resetBody(pl.root);
      if (pl.hover) {
        animateAvatar(pl.root, 0, 0);
        const r = pl.root.userData.rig;
        r.legs.forEach(({ hip, knee }, i) => { hip.rotation.x = i ? 0.12 : -0.28; knee.rotation.x = 0.32; });
        r.arms.forEach(({ sh, el }, i) => { sh.rotation.x = i ? -0.35 : 0.25; el.rotation.x = -0.4; });
        pl.root.position.y = 0.34 + Math.sin(now / 1000 * 3.2 + pl.x) * 0.035;
      } else animateAvatar(pl.root, pl.phase, pl.amt);
      pl.root.position.y += poseEmote(pl.root, pl.em, now);
      if (pl.bubble && now > pl.bubbleUntil) { disposeSprite(pl.bubble); pl.bubble = null; }
    }
    if (self.bubble && now > self.bubbleUntil) { disposeSprite(self.bubble); self.bubble = null; }

    if (ws?.readyState !== 1) return;
    // Aussehen geändert (umgezogen, Hoverboard an/aus)?
    const look = JSON.stringify([me.name, state.outfit, state.hover]);
    if (look !== lastLook) { me.outfit = state.outfit; me.hover = state.hover; sendHello(); }
    // Position höchstens 10× pro Sekunde und nur, wenn sich was getan hat
    const moved = Math.hypot(state.x - lastSent.x, state.z - lastSent.z) > 0.03 || Math.abs(angle(state.yaw - lastSent.y)) > 0.05;
    const stopped = lastSent.w > 0.05 && state.walk < 0.05;
    if ((moved || stopped) && now - lastSent.at > 100) {
      lastSent = { x: state.x, z: state.z, y: state.yaw, w: state.walk, at: now };
      send({ t: 'p', x: +state.x.toFixed(2), z: +state.z.toFixed(2), y: +state.yaw.toFixed(2), w: +state.walk.toFixed(2) });
    } else if (now - lastPing > 25000 && now - lastSent.at > 25000) {
      lastPing = now;
      ws.send('{"t":"ping"}');
    }
  }

  // Emote für die eigene Figur (nach animateAvatar aufrufen) → Höhe zum Draufrechnen
  function poseSelf(now) {
    resetBody(hero);
    return poseEmote(hero, self.em, now);
  }

  return {
    connect, update, say, emote, openChat, closeChat, poseSelf,
    get chatOpen() { return chatOpen; },
    get online() { return ws?.readyState === 1; },
    get count() { return players.size + 1; },
    players,
  };
}
