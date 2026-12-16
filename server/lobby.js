// NEON ALLEY – Online-Lobby (läuft bei Cloudflare als Worker + Durable Object)
// Jeder Raum ist ein eigenes "Durable Object": ein kleiner Server, der alle Spieler im Raum kennt
// und Bewegungen, Chat und Emotes an die anderen weiterreicht. Münzen & Co. bleiben auf dem eigenen Gerät.
import { DurableObject } from 'cloudflare:workers';

const MAX_PLAYERS = 16;
const SLOTS = ['hat', 'glasses', 'top', 'shoes'];
const EMOTES = ['wave', 'dance', 'jump', 'heart', 'laugh', 'gg'];

const clean = (s, max) => String(s ?? '').replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, max);
const num = (v, lim) => { const n = Number(v); return Number.isFinite(n) ? Math.max(-lim, Math.min(lim, Math.round(n * 100) / 100)) : 0; };
const cleanOutfit = (o) => {
  const out = {};
  if (o && typeof o === 'object') for (const k of SLOTS) if (typeof o[k] === 'string') out[k] = clean(o[k], 32);
  return out;
};
const cleanRoom = (r) => clean(r, 24).toLowerCase().replace(/[^a-z0-9-]/g, '') || 'main';

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const cors = { 'Access-Control-Allow-Origin': '*' };
    if (url.pathname === '/ws') {
      if (req.headers.get('Upgrade') !== 'websocket') return new Response('WebSocket erwartet', { status: 426, headers: cors });
      const room = cleanRoom(url.searchParams.get('room'));
      return env.LOBBY.get(env.LOBBY.idFromName(room)).fetch(req);
    }
    if (url.pathname === '/count') {
      const room = cleanRoom(url.searchParams.get('room'));
      const n = await env.LOBBY.get(env.LOBBY.idFromName(room)).count();
      return Response.json({ room, online: n }, { headers: cors });
    }
    return new Response('NEON ALLEY Lobby läuft.', { headers: cors });
  },
};

export class Lobby extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.rate = new Map();   // ws -> { t, n, chat } (nur im Speicher, gegen Spam)
    // Verbindungen bleiben offen, auch wenn der Server schläft; "ping" beantwortet Cloudflare selbst
    this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('{"t":"ping"}', '{"t":"pong"}'));
  }

  count() { return this.ctx.getWebSockets().length; }

  players(except) {
    return this.ctx.getWebSockets().filter((w) => w !== except).map((w) => w.deserializeAttachment()).filter((a) => a?.name);
  }

  send(ws, msg) { try { ws.send(JSON.stringify(msg)); } catch {} }
  broadcast(msg, except) {
    const s = JSON.stringify(msg);
    for (const w of this.ctx.getWebSockets()) if (w !== except) { try { w.send(s); } catch {} }
  }

  async fetch(req) {
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    if (this.ctx.getWebSockets().length >= MAX_PLAYERS) {
      server.accept();
      server.send(JSON.stringify({ t: 'full', max: MAX_PLAYERS }));
      server.close(4000, 'full');
      return new Response(null, { status: 101, webSocket: client });
    }
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ id: crypto.randomUUID().slice(0, 8) });
    return new Response(null, { status: 101, webSocket: client });
  }

  allowed(ws, kind) {
    const now = Date.now();
    let r = this.rate.get(ws);
    if (!r) this.rate.set(ws, (r = { t: now, n: 0, chat: 0 }));
    if (now - r.t > 1000) { r.t = now; r.n = 0; }
    if (++r.n > 30) return false;                       // höchstens 30 Nachrichten pro Sekunde
    if (kind === 'chat' || kind === 'emote') {
      if (now - r.chat < 700) return false;             // Chat/Emote höchstens alle 0,7 s
      r.chat = now;
    }
    return true;
  }

  async webSocketMessage(ws, raw) {
    if (typeof raw !== 'string' || raw.length > 800) return;
    let m;
    try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m.t !== 'string' || !this.allowed(ws, m.t)) return;
    const me = ws.deserializeAttachment() || {};

    if (m.t === 'hello') {
      const first = !me.name;
      Object.assign(me, {
        name: clean(m.name, 16) || 'GAST',
        outfit: cleanOutfit(m.outfit),
        hover: !!m.hover,
        x: num(m.x, 500), z: num(m.z, 500), y: num(m.y, 10),
      });
      ws.serializeAttachment(me);
      if (first) {
        this.send(ws, { t: 'welcome', id: me.id, players: this.players(ws) });
        this.broadcast({ t: 'join', ...me }, ws);
      } else {
        this.broadcast({ t: 'look', id: me.id, name: me.name, outfit: me.outfit, hover: me.hover }, ws);
      }
      return;
    }
    if (!me.name) return;                                // erst "hello", dann alles andere

    if (m.t === 'p') {
      me.x = num(m.x, 500); me.z = num(m.z, 500); me.y = num(m.y, 10);
      ws.serializeAttachment(me);
      this.broadcast({ t: 'p', id: me.id, x: me.x, z: me.z, y: me.y, w: num(m.w, 2) }, ws);
    } else if (m.t === 'chat') {
      const text = clean(m.text, 80);
      if (text) this.broadcast({ t: 'chat', id: me.id, text }, ws);
    } else if (m.t === 'emote') {
      if (EMOTES.includes(m.e)) this.broadcast({ t: 'emote', id: me.id, e: m.e }, ws);
    }
  }

  async webSocketClose(ws, code) {
    this.gone(ws);
    try { ws.close(code === 1005 || code === 1006 ? 1000 : code, 'bye'); } catch {}
  }
  async webSocketError(ws) { this.gone(ws); }
  gone(ws) {
    this.rate.delete(ws);
    const me = ws.deserializeAttachment();
    if (me?.name) this.broadcast({ t: 'leave', id: me.id }, ws);
  }
}
