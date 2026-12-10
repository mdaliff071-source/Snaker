const WORLD_W = 5600;
const WORLD_H = 5600;
const WORLD_CX = WORLD_W / 2;
const WORLD_CY = WORLD_H / 2;
const WORLD_RADIUS = 2800;
const MAX_SCORE = 1000000000000;
const MAX_TRAIL_POINTS = 180;
const FOOD_TOTAL = 70;
const SKINS = new Set(["lime", "cyan", "violet", "orange", "pink", "gold"]);
const FOOD_COLORS = ["#ffcf4a", "#ff7a59", "#73e0a0", "#72c8ff"];

function makeFood(anchorX = WORLD_CX, anchorY = WORLD_CY) {
  const angle = Math.random() * Math.PI * 2;
  const distance = Math.sqrt(Math.random()) * 360;
  return {
    x: Math.max(WORLD_CX - WORLD_RADIUS + 20, Math.min(WORLD_CX + WORLD_RADIUS - 20, anchorX + Math.cos(angle) * distance)),
    y: Math.max(WORLD_CY - WORLD_RADIUS + 20, Math.min(WORLD_CY + WORLD_RADIUS - 20, anchorY + Math.sin(angle) * distance)),
    r: 5 + Math.floor(Math.random() * 5),
    color: FOOD_COLORS[Math.floor(Math.random() * FOOD_COLORS.length)],
    value: 1,
    multiplier: (() => { const roll = Math.random(); return roll < 0.04 ? 10 : roll < 0.13 ? 5 : roll < 0.31 ? 2 : 1; })(),
    expiresAt: Date.now() + 5 * 60 * 1000
  };
}

function playersForFoodAnchor(sessions) {
  const first = sessions.values().next().value?.player;
  return first ? { x: first.x, y: first.y } : { x: WORLD_CX, y: WORLD_CY };
}

function getPlayerScale(score) {
  // Slow, smooth growth: scale reaches 16x at the score cap.
  const progress = Math.max(0, Math.min(1, score / MAX_SCORE));
  return 1 + 21 * Math.pow(progress, 0.45);
}

function distanceToSegmentSquared(px, py, ax, ay, bx, by) {
  const abx = bx - ax;
  const aby = by - ay;
  const lengthSquared = abx * abx + aby * aby;
  if (lengthSquared === 0) return (px - ax) ** 2 + (py - ay) ** 2;
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / lengthSquared));
  const closestX = ax + abx * t;
  const closestY = ay + aby * t;
  return (px - closestX) ** 2 + (py - closestY) ** 2;
}

function makePlayer(name, skin) {
  return {
    id: crypto.randomUUID().slice(0, 8),
    name: (name || "Player").slice(0, 16),
    skin: SKINS.has(skin) ? skin : "lime",
    x: WORLD_CX + (Math.random() - 0.5) * 900,
    y: WORLD_CY + (Math.random() - 0.5) * 900,
    angle: Math.random() * Math.PI * 2,
    targetAngle: Math.random() * Math.PI * 2,
    speed: 155,
    boosting: false,
    turnRate: 8.0,
    length: 12,
    score: 0,
    activeMultiplier: 1,
    multiplierUntil: 0,
    trail: [],
    eatEffect: null
  };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/firebase-config.js") {
      const config = {
        apiKey: env.FIREBASE_API_KEY || "",
        authDomain: env.FIREBASE_AUTH_DOMAIN || "",
        projectId: env.FIREBASE_PROJECT_ID || "",
        appId: env.FIREBASE_APP_ID || ""
      };
      return new Response("window.SNAKER_FIREBASE_CONFIG = " + JSON.stringify(config) + ";", {
        headers: { "Content-Type": "application/javascript; charset=utf-8", "Cache-Control": "no-store" }
      });
    }
    if (url.pathname === "/api/auth/firebase" && request.method === "POST") {
      const id = env.GAME_ROOM.idFromName("snaker-public-room");
      return env.GAME_ROOM.get(id).fetch(request);
    }
    if (url.pathname === "/ws") {
      if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") {
        return new Response("WebSocket upgrade required", { status: 426 });
      }
      const id = env.GAME_ROOM.idFromName("snaker-public-room");
      return env.GAME_ROOM.get(id).fetch(request);
    }
    return env.ASSETS.fetch(request);
  }
};

export class GameRoom {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
    this.sessions = new Map();
    this.lastAccountSave = 0;
    this.foods = Array.from({ length: FOOD_TOTAL }, makeFood);
    this.deathEffects = [];
    this.lastUpdate = Date.now();
    this.lastBroadcast = 0;
  }

  async fetch(request) {
    const requestUrl = new URL(request.url);
    if (requestUrl.pathname === "/api/auth/firebase" && request.method === "POST") {
      if (!this.env.FIREBASE_API_KEY) {
        return Response.json({ error: "Firebase sign-in is not configured on the Worker yet." }, { status: 503 });
      }
      try {
        const body = await request.json();
        const idToken = typeof body.idToken === "string" ? body.idToken : "";
        if (!idToken || idToken.length > 12000) {
          return Response.json({ error: "Missing Firebase sign-in token." }, { status: 400 });
        }
        const verifyResponse = await fetch(
          "https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=" + encodeURIComponent(this.env.FIREBASE_API_KEY),
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ idToken })
          }
        );
        if (!verifyResponse.ok) {
          return Response.json({ error: "Firebase could not verify this sign-in." }, { status: 401 });
        }
        const result = await verifyResponse.json();
        const identity = result.users?.[0];
        const isGoogleUser = identity?.providerUserInfo?.some(provider => provider.providerId === "google.com");
        if (!identity?.localId || identity.emailVerified !== true || !isGoogleUser) {
          return Response.json({ error: "Please sign in with a verified Google account." }, { status: 401 });
        }
        const uid = identity.localId;
        const key = "account:" + uid;
        const saved = await this.ctx.storage.get(key);
        const account = {
          name: (saved?.name || identity.displayName || "Player").slice(0, 16),
          skin: SKINS.has(saved?.skin) ? saved.skin : "lime",
          bestScore: Math.max(0, Number(saved?.bestScore) || 0)
        };
        await this.ctx.storage.put(key, account);
        const ticket = crypto.randomUUID();
        await this.ctx.storage.put("ticket:" + ticket, { sub: uid, expiresAt: Date.now() + 60000 });
        return Response.json({ ticket, account });
      } catch (error) {
        console.error("Firebase sign-in error:", error);
        return Response.json({ error: "Sign-in could not be completed. Please try again." }, { status: 500 });
      }
    }

    const pair = new WebSocketPair();
    const client = pair[0];
    const server = pair[1];
    server.accept();

    const url = new URL(request.url);
    let accountSub = null;
    let account = null;
    const ticket = url.searchParams.get("ticket");
    if (ticket && ticket.length <= 64) {
      const ticketKey = "ticket:" + ticket;
      const ticketData = await this.ctx.storage.get(ticketKey);
      if (ticketData) {
        await this.ctx.storage.delete(ticketKey);
        if (ticketData.expiresAt > Date.now()) {
          accountSub = ticketData.sub;
          account = await this.ctx.storage.get("account:" + accountSub);
        }
      }
    }
    const player = makePlayer(url.searchParams.get("name") || account?.name, url.searchParams.get("skin") || account?.skin);
    if (accountSub && account) {
      player.accountSub = accountSub;
      player.bestScore = Math.max(account.bestScore || 0, player.score);
    }
    const id = player.id;
    this.sessions.set(id, { socket: server, player });

    server.addEventListener("message", event => {
      this.handleMessage(id, event.data);
    });
    server.addEventListener("close", () => this.removePlayer(id));
    server.addEventListener("error", () => this.removePlayer(id));

    server.send(JSON.stringify({
      type: "welcome",
      id,
      world: { w: WORLD_W, h: WORLD_H }
    }));
    this.broadcast();
    return new Response(null, { status: 101, webSocket: client });
  }

  handleMessage(id, raw) {
    const session = this.sessions.get(id);
    if (!session) return;
    try {
      const data = JSON.parse(String(raw));
      const nextAngle = Number(data.angle);
      if (Number.isFinite(nextAngle)) {
        session.player.targetAngle = ((nextAngle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      }
      session.player.boosting = data.boost === true;
    } catch (_) {
      return;
    }

    const now = Date.now();
    const dt = Math.min(Math.max((now - this.lastUpdate) / 1000, 0), 0.12);
    this.lastUpdate = now;
    try {
      this.advanceWorld(dt);
      if (now - this.lastBroadcast >= 50) {
        this.lastBroadcast = now;
        this.broadcast();
      }
    } catch (error) {
      console.error("Snaker update error:", error);
      try { session.socket.send(JSON.stringify({ type: "notice", message: "Game update recovered" })); } catch (_) {}
    }
  }

  advanceWorld(dt) {
    const now = Date.now();
    this.foods = this.foods.filter(food => food.expiresAt > now);
    while (this.foods.length < FOOD_TOTAL) {
      const anchor = playersForFoodAnchor(this.sessions);
      this.foods.push(makeFood(anchor.x, anchor.y));
    }
    const players = Array.from(this.sessions.values(), item => item.player);
    for (const player of players) {
      let turn = ((player.targetAngle - player.angle + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      // Larger snakes turn a little more slowly, while keeping controls responsive.
      const scaleTurnFactor = Math.pow(getPlayerScale(player.score), 0.18);
      const maxTurn = (player.turnRate / scaleTurnFactor) * dt;
      turn = Math.max(-maxTurn, Math.min(maxTurn, turn));
      player.angle = (player.angle + turn + Math.PI * 2) % (Math.PI * 2);
      let nextX = player.x + Math.cos(player.angle) * player.speed * (player.boosting ? 2.5 : 1) * dt;
      let nextY = player.y + Math.sin(player.angle) * player.speed * (player.boosting ? 2.5 : 1) * dt;
      const offsetX = nextX - WORLD_CX;
      const offsetY = nextY - WORLD_CY;
      const distanceFromCenter = Math.hypot(offsetX, offsetY);
      const safeRadius = Math.max(0, WORLD_RADIUS - 12 * getPlayerScale(player.score));
      if (distanceFromCenter > safeRadius) {
        const ratio = safeRadius / distanceFromCenter;
        nextX = WORLD_CX + offsetX * ratio;
        nextY = WORLD_CY + offsetY * ratio;
        player.targetAngle = Math.atan2(-offsetY, -offsetX);
      }
      player.x = nextX;
      player.y = nextY;
      player.score = Math.max(0, Math.min(MAX_SCORE, Math.floor(Number(player.score) || 0)));
      if (player.accountSub) player.bestScore = Math.max(player.bestScore || 0, player.score);
      const lastPoint = player.trail[0];
      const trailPointSpacing = 10 * getPlayerScale(player.score);
      if (!lastPoint || (player.x - lastPoint[0]) ** 2 + (player.y - lastPoint[1]) ** 2 >= trailPointSpacing * trailPointSpacing) {
        player.trail.unshift([Math.round(player.x * 10) / 10, Math.round(player.y * 10) / 10]);
      }
      const wantedTrailPoints = Math.min(MAX_TRAIL_POINTS, 12 + Math.floor(player.score / 5));
      player.trail.length = Math.min(player.trail.length, wantedTrailPoints);

      for (let i = 0; i < this.foods.length; i++) {
        const food = this.foods[i];
        const dx = player.x - food.x;
        const dy = player.y - food.y;
        const eatRadius = 24 * getPlayerScale(player.score);
        if (dx * dx + dy * dy < eatRadius * eatRadius) {
          const eatenAt = Date.now();
          const foodMultiplier = Number.isFinite(food.multiplier) ? Math.max(1, Math.min(10, food.multiplier)) : 1;
          if (foodMultiplier > 1 && foodMultiplier > (player.multiplierUntil > eatenAt ? player.activeMultiplier : 1)) {
            player.activeMultiplier = foodMultiplier;
            player.multiplierUntil = eatenAt + 30 * 60 * 1000;
          }
          if (player.multiplierUntil <= eatenAt) {
            player.activeMultiplier = 1;
            player.multiplierUntil = 0;
          }
          const baseValue = Number.isFinite(food.value) ? Math.max(1, Math.floor(food.value)) : 1;
          const wantedPoints = baseValue * (player.multiplierUntil > eatenAt ? player.activeMultiplier : 1);
          const points = Math.min(wantedPoints, Math.max(0, MAX_SCORE - player.score));
          player.score = Math.min(MAX_SCORE, player.score + points);
          // Each food adds one body segment, not its full score value.
          player.length += 20;
          player.eatEffect = { text: points > 1 ? "+" + points : "+1", until: eatenAt + 900 };
          this.foods[i] = makeFood(player.x, player.y);
        }
      }
    }

    // Keep short-lived death bursts so every client can render the same snake-pop animation.
    this.deathEffects = this.deathEffects.filter(effect => effect.until > now);
    const deadPlayers = new Set();
    for (const player of players) {
      const ownScale = getPlayerScale(player.score);
      for (const other of players) {
        if (other.id === player.id) continue;
        const otherScale = getPlayerScale(other.score);
        // Head-to-head collision.
        const headRadius = 17 * (ownScale + otherScale);
        if ((player.x - other.x) ** 2 + (player.y - other.y) ** 2 < headRadius * headRadius) {
          deadPlayers.add(player.id);
          break;
        }
        // Test every trail segment, from immediately behind the head all the way to the tail.
        // Segment distance prevents gaps even when large snakes have widely spaced trail points.
        const trail = other.trail || [];
        const bodyRadius = 15 * ownScale + 11.5 * otherScale;
        const bodyRadiusSquared = bodyRadius * bodyRadius;
        for (let i = 0; i < trail.length - 1; i++) {
          const a = trail[i];
          const b = trail[i + 1];
          if (distanceToSegmentSquared(player.x, player.y, a[0], a[1], b[0], b[1]) < bodyRadiusSquared) {
            deadPlayers.add(player.id);
            break;
          }
        }
        if (deadPlayers.has(player.id)) break;
      }
    }

    for (const player of players) {
      if (!deadPlayers.has(player.id)) continue;
      const deathAt = Date.now();
      if (player.accountSub) player.bestScore = Math.max(player.bestScore || 0, player.score);
      const deathTrail = (player.trail || []).map(point => [point[0], point[1]]);
      deathTrail.unshift([player.x, player.y]);
      this.deathEffects.push({
        id: crypto.randomUUID().slice(0, 8),
        x: player.x,
        y: player.y,
        skin: player.skin,
        scale: getPlayerScale(player.score),
        trail: deathTrail,
        createdAt: deathAt,
        until: deathAt + 950
      });

      // Turn the dead snake's score into collectible food; total dropped value equals its score.
      const totalValue = Math.max(0, Math.floor(player.score));
      const dropCount = Math.min(60, totalValue);
      if (dropCount > 0) {
        const baseValue = Math.floor(totalValue / dropCount);
        let remainder = totalValue % dropCount;
        for (let i = 0; i < dropCount; i++) {
          const value = baseValue + (remainder-- > 0 ? 1 : 0);
          const angle = Math.random() * Math.PI * 2;
          const distance = 18 + Math.random() * 85;
          this.foods.push({
            x: Math.max(WORLD_CX - WORLD_RADIUS + 12, Math.min(WORLD_CX + WORLD_RADIUS - 12, player.x + Math.cos(angle) * distance)),
            y: Math.max(WORLD_CY - WORLD_RADIUS + 12, Math.min(WORLD_CY + WORLD_RADIUS - 12, player.y + Math.sin(angle) * distance)),
            r: Math.min(15, 5 + Math.sqrt(value) * 1.5),
            color: "#ffd45a",
            value,
            multiplier: 1,
            dropped: true,
            expiresAt: Date.now() + 5 * 60 * 1000
          });
        }
      }
      player.x = WORLD_CX + (Math.random() - 0.5) * 900;
      player.y = WORLD_CY + (Math.random() - 0.5) * 900;
      player.angle = Math.random() * Math.PI * 2;
      player.targetAngle = player.angle;
      player.score = 0;
      player.activeMultiplier = 1;
      player.multiplierUntil = 0;
      player.length = 12;
      player.trail = [];
      player.boosting = false;
    }
    if (now - this.lastAccountSave >= 10000) {
      this.lastAccountSave = now;
      for (const player of players) {
        if (player.accountSub) this.saveAccount(player).catch(error => console.error("Account save error:", error));
      }
    }
  }

  async saveAccount(player) {
    if (!player.accountSub) return;
    const key = "account:" + player.accountSub;
    const previous = await this.ctx.storage.get(key) || {};
    await this.ctx.storage.put(key, {
      name: (player.name || previous.name || "Player").slice(0, 16),
      skin: SKINS.has(player.skin) ? player.skin : (previous.skin || "lime"),
      bestScore: Math.max(Number(previous.bestScore) || 0, Number(player.bestScore) || 0, Number(player.score) || 0)
    });
  }

  async removePlayer(id) {
    const session = this.sessions.get(id);
    if (session?.player?.accountSub) {
      try { await this.saveAccount(session.player); } catch (error) { console.error("Account save error:", error); }
    }
    this.sessions.delete(id);
    this.broadcast();
  }

  broadcast() {
    const message = JSON.stringify({
      type: "state",
      players: Array.from(this.sessions.values(), ({ player }) => ({
        id: player.id,
        name: player.name,
        skin: player.skin,
        x: player.x,
        y: player.y,
        angle: player.angle,
        length: player.length,
        score: Math.max(0, Math.min(MAX_SCORE, Math.floor(Number(player.score) || 0))),
        boosting: player.boosting,
        scale: getPlayerScale(player.score),
        activeMultiplier: player.multiplierUntil > Date.now() ? player.activeMultiplier : 1,
        multiplierUntil: player.multiplierUntil > Date.now() ? player.multiplierUntil : 0,
        eatEffect: player.eatEffect,
        trail: player.trail
      })),
      foods: this.foods,
      deathEffects: this.deathEffects
    });
    for (const [id, item] of this.sessions) {
      try {
        item.socket.send(message);
      } catch (_) {
        this.sessions.delete(id);
      }
    }
  }
}
