var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// lobby.js
import { DurableObject } from "cloudflare:workers";
var MAX_PLAYERS = 16;
var SLOTS = ["hat", "glasses", "top", "shoes"];
var EMOTES = ["wave", "dance", "jump", "heart", "laugh", "gg"];
var clean = /* @__PURE__ */ __name((s, max) => String(s ?? "").replace(/[\u0000-\u001f\u007f<>]/g, "").replace(/\s+/g, " ").trim().slice(0, max), "clean");
var num = /* @__PURE__ */ __name((v, lim) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(-lim, Math.min(lim, Math.round(n * 100) / 100)) : 0;
}, "num");
var cleanOutfit = /* @__PURE__ */ __name((o) => {
  const out = {};
  if (o && typeof o === "object") {
    for (const k of SLOTS) if (typeof o[k] === "string") out[k] = clean(o[k], 32);
  }
  return out;
}, "cleanOutfit");
var cleanRoom = /* @__PURE__ */ __name((r) => clean(r, 24).toLowerCase().replace(/[^a-z0-9-]/g, "") || "main", "cleanRoom");
var lobby_default = {
  async fetch(req, env) {
    const url = new URL(req.url);
    const cors = { "Access-Control-Allow-Origin": "*" };
    if (url.pathname === "/ws") {
      if (req.headers.get("Upgrade") !== "websocket") return new Response("WebSocket erwartet", { status: 426, headers: cors });
      const room = cleanRoom(url.searchParams.get("room"));
      return env.LOBBY.get(env.LOBBY.idFromName(room)).fetch(req);
    }
    if (url.pathname === "/count") {
      const room = cleanRoom(url.searchParams.get("room"));
      const n = await env.LOBBY.get(env.LOBBY.idFromName(room)).count();
      return Response.json({ room, online: n }, { headers: cors });
    }
    return new Response("NEON ALLEY Lobby l\xE4uft.", { headers: cors });
  }
};
var Lobby = class extends DurableObject {
  static {
    __name(this, "Lobby");
  }
  constructor(ctx, env) {
    super(ctx, env);
    this.rate = /* @__PURE__ */ new Map();
    this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('{"t":"ping"}', '{"t":"pong"}'));
  }
  count() {
    return this.ctx.getWebSockets().length;
  }
  players(except) {
    return this.ctx.getWebSockets().filter((w) => w !== except).map((w) => w.deserializeAttachment()).filter((a) => a?.name);
  }
  send(ws, msg) {
    try {
      ws.send(JSON.stringify(msg));
    } catch {
    }
  }
  broadcast(msg, except) {
    const s = JSON.stringify(msg);
    for (const w of this.ctx.getWebSockets()) if (w !== except) {
      try {
        w.send(s);
      } catch {
      }
    }
  }
  async fetch(req) {
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    if (this.ctx.getWebSockets().length >= MAX_PLAYERS) {
      server.accept();
      server.send(JSON.stringify({ t: "full", max: MAX_PLAYERS }));
      server.close(4e3, "full");
      return new Response(null, { status: 101, webSocket: client });
    }
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ id: crypto.randomUUID().slice(0, 8) });
    return new Response(null, { status: 101, webSocket: client });
  }
  allowed(ws, kind) {
    const now = Date.now();
    let r = this.rate.get(ws);
    if (!r) this.rate.set(ws, r = { t: now, n: 0, chat: 0 });
    if (now - r.t > 1e3) {
      r.t = now;
      r.n = 0;
    }
    if (++r.n > 30) return false;
    if (kind === "chat" || kind === "emote") {
      if (now - r.chat < 700) return false;
      r.chat = now;
    }
    return true;
  }
  async webSocketMessage(ws, raw) {
    if (typeof raw !== "string" || raw.length > 800) return;
    let m;
    try {
      m = JSON.parse(raw);
    } catch {
      return;
    }
    if (!m || typeof m.t !== "string" || !this.allowed(ws, m.t)) return;
    const me = ws.deserializeAttachment() || {};
    if (m.t === "hello") {
      const first = !me.name;
      Object.assign(me, {
        name: clean(m.name, 16) || "GAST",
        outfit: cleanOutfit(m.outfit),
        hover: !!m.hover,
        x: num(m.x, 500),
        z: num(m.z, 500),
        y: num(m.y, 10)
      });
      ws.serializeAttachment(me);
      if (first) {
        this.send(ws, { t: "welcome", id: me.id, players: this.players(ws) });
        this.broadcast({ t: "join", ...me }, ws);
      } else {
        this.broadcast({ t: "look", id: me.id, name: me.name, outfit: me.outfit, hover: me.hover }, ws);
      }
      return;
    }
    if (!me.name) return;
    if (m.t === "p") {
      me.x = num(m.x, 500);
      me.z = num(m.z, 500);
      me.y = num(m.y, 10);
      ws.serializeAttachment(me);
      this.broadcast({ t: "p", id: me.id, x: me.x, z: me.z, y: me.y, w: num(m.w, 2) }, ws);
    } else if (m.t === "chat") {
      const text = clean(m.text, 80);
      if (text) this.broadcast({ t: "chat", id: me.id, text }, ws);
    } else if (m.t === "emote") {
      if (EMOTES.includes(m.e)) this.broadcast({ t: "emote", id: me.id, e: m.e }, ws);
    }
  }
  async webSocketClose(ws, code) {
    this.gone(ws);
    try {
      ws.close(code === 1005 || code === 1006 ? 1e3 : code, "bye");
    } catch {
    }
  }
  async webSocketError(ws) {
    this.gone(ws);
  }
  gone(ws) {
    this.rate.delete(ws);
    const me = ws.deserializeAttachment();
    if (me?.name) this.broadcast({ t: "leave", id: me.id }, ws);
  }
};

// ../../../../tmp/claude-0/s/852085298264/scratchpad/wr/node_modules/wrangler/templates/middleware/middleware-ensure-req-body-drained.ts
var drainBody = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } finally {
    try {
      if (request.body !== null && !request.bodyUsed) {
        const reader = request.body.getReader();
        while (!(await reader.read()).done) {
        }
      }
    } catch (e) {
      console.error("Failed to drain the unused request body.", e);
    }
  }
}, "drainBody");
var middleware_ensure_req_body_drained_default = drainBody;

// ../../../../tmp/claude-0/s/852085298264/scratchpad/wr/node_modules/wrangler/templates/middleware/middleware-miniflare3-json-error.ts
function reduceError(e) {
  return {
    name: e?.name,
    message: e?.message ?? String(e),
    stack: e?.stack,
    cause: e?.cause === void 0 ? void 0 : reduceError(e.cause)
  };
}
__name(reduceError, "reduceError");
var jsonError = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } catch (e) {
    const error = reduceError(e);
    const body = JSON.stringify(error);
    const headers = {
      "Content-Type": "application/json",
      "MF-Experimental-Error-Stack": "true"
    };
    const encoded = encodeURIComponent(body);
    if (encoded.length <= 8192) {
      headers["MF-Experimental-Error-Stack-Payload"] = encoded;
    }
    return new Response(body, { status: 500, headers });
  }
}, "jsonError");
var middleware_miniflare3_json_error_default = jsonError;

// .wrangler/tmp/bundle-zHIHzk/middleware-insertion-facade.js
var __INTERNAL_WRANGLER_MIDDLEWARE__ = [
  middleware_ensure_req_body_drained_default,
  middleware_miniflare3_json_error_default
];
var middleware_insertion_facade_default = lobby_default;

// ../../../../tmp/claude-0/s/852085298264/scratchpad/wr/node_modules/wrangler/templates/middleware/common.ts
var __facade_middleware__ = [];
function __facade_register__(...args) {
  __facade_middleware__.push(...args.flat());
}
__name(__facade_register__, "__facade_register__");
function __facade_invokeChain__(request, env, ctx, dispatch, middlewareChain) {
  const [head, ...tail] = middlewareChain;
  const middlewareCtx = {
    dispatch,
    next(newRequest, newEnv) {
      return __facade_invokeChain__(newRequest, newEnv, ctx, dispatch, tail);
    }
  };
  return head(request, env, ctx, middlewareCtx);
}
__name(__facade_invokeChain__, "__facade_invokeChain__");
function __facade_invoke__(request, env, ctx, dispatch, finalMiddleware) {
  return __facade_invokeChain__(request, env, ctx, dispatch, [
    ...__facade_middleware__,
    finalMiddleware
  ]);
}
__name(__facade_invoke__, "__facade_invoke__");

// .wrangler/tmp/bundle-zHIHzk/middleware-loader.entry.ts
var __Facade_ScheduledController__ = class ___Facade_ScheduledController__ {
  constructor(scheduledTime, cron, noRetry) {
    this.scheduledTime = scheduledTime;
    this.cron = cron;
    this.#noRetry = noRetry;
  }
  scheduledTime;
  cron;
  static {
    __name(this, "__Facade_ScheduledController__");
  }
  #noRetry;
  noRetry() {
    if (!(this instanceof ___Facade_ScheduledController__)) {
      throw new TypeError("Illegal invocation");
    }
    this.#noRetry();
  }
};
function wrapExportedHandler(worker) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return worker;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  const fetchDispatcher = /* @__PURE__ */ __name(function(request, env, ctx) {
    if (worker.fetch === void 0) {
      throw new Error("Handler does not export a fetch() function.");
    }
    return worker.fetch(request, env, ctx);
  }, "fetchDispatcher");
  return {
    ...worker,
    fetch(request, env, ctx) {
      const dispatcher = /* @__PURE__ */ __name(function(type, init) {
        if (type === "scheduled" && worker.scheduled !== void 0) {
          const controller = new __Facade_ScheduledController__(
            Date.now(),
            init.cron ?? "",
            () => {
            }
          );
          return worker.scheduled(controller, env, ctx);
        }
      }, "dispatcher");
      return __facade_invoke__(request, env, ctx, dispatcher, fetchDispatcher);
    }
  };
}
__name(wrapExportedHandler, "wrapExportedHandler");
function wrapWorkerEntrypoint(klass) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return klass;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  return class extends klass {
    #fetchDispatcher = /* @__PURE__ */ __name((request, env, ctx) => {
      this.env = env;
      this.ctx = ctx;
      if (super.fetch === void 0) {
        throw new Error("Entrypoint class does not define a fetch() function.");
      }
      return super.fetch(request);
    }, "#fetchDispatcher");
    #dispatcher = /* @__PURE__ */ __name((type, init) => {
      if (type === "scheduled" && super.scheduled !== void 0) {
        const controller = new __Facade_ScheduledController__(
          Date.now(),
          init.cron ?? "",
          () => {
          }
        );
        return super.scheduled(controller);
      }
    }, "#dispatcher");
    fetch(request) {
      return __facade_invoke__(
        request,
        this.env,
        this.ctx,
        this.#dispatcher,
        this.#fetchDispatcher
      );
    }
  };
}
__name(wrapWorkerEntrypoint, "wrapWorkerEntrypoint");
var WRAPPED_ENTRY;
if (typeof middleware_insertion_facade_default === "object") {
  WRAPPED_ENTRY = wrapExportedHandler(middleware_insertion_facade_default);
} else if (typeof middleware_insertion_facade_default === "function") {
  WRAPPED_ENTRY = wrapWorkerEntrypoint(middleware_insertion_facade_default);
}
var middleware_loader_entry_default = WRAPPED_ENTRY;
export {
  Lobby,
  __INTERNAL_WRANGLER_MIDDLEWARE__,
  middleware_loader_entry_default as default
};
//# sourceMappingURL=lobby.js.map
