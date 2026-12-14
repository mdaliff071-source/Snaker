const WORLD_W = 33600;
const WORLD_H = 33600;
const WORLD_CX = WORLD_W / 2;
const WORLD_CY = WORLD_H / 2;
const WORLD_RADIUS = 16800;
const MAX_TRAIL_POINTS = 180;
const FOOD_TOTAL = 2700;
const SKINS = new Set(["lime", "cyan", "violet", "orange", "pink", "gold"]);
const FOOD_COLORS = ["#ffcf4a", "#ff7a59", "#73e0a0", "#72c8ff"];

function makeFood() {
  const angle = Math.random() * Math.PI * 2;
  const distance = Math.sqrt(Math.random()) * (WORLD_RADIUS - 180);
  return {
    x: WORLD_CX + Math.cos(angle) * distance,
    y: WORLD_CY + Math.sin(angle) * distance,
    r: 5 + Math.floor(Math.random() * 5),
    color: FOOD_COLORS[Math.floor(Math.random() * FOOD_COLORS.length)],
    value: 1,
    multiplier: (() => { const roll = Math.random(); return roll < 0.04 ? 10 : roll < 0.13 ? 5 : roll < 0.31 ? 2 : 1; })(),
  };
}

function getPlayerScale(score) {
  // Every tenfold score increase adds 20% scale: 1, 10, 100, 1000...
  const safeScore = Math.max(1, Number(score) || 0);
  return Math.pow(1.2, Math.log10(safeScore));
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

function randomSpawnPoint() {
  const angle = Math.random() * Math.PI * 2;
  const distance = Math.sqrt(0.04 + Math.random() * 0.84) * (WORLD_RADIUS - 500);
  return { x: WORLD_CX + Math.cos(angle) * distance, y: WORLD_CY + Math.sin(angle) * distance };
}

function makePlayer(name, skin) {
  const spawn = randomSpawnPoint();
  return {
    id: crypto.randomUUID().slice(0, 8),
    name: (name || "Player").slice(0, 16),
    skin: SKINS.has(skin) ? skin : "lime",
    x: spawn.x,
    y: spawn.y,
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
    eatEffect: null,
    isBot: false,
    nextAiThinkAt: 0
  };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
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
    const botNames = ["Nova", "Pixel", "Zippy", "Mochi", "Comet"];
    const botSkins = ["cyan", "violet", "orange", "pink", "gold"];
    this.bots = botNames.map((name, index) => {
      const bot = makePlayer("AI " + name, botSkins[index]);
      bot.isBot = true;
      bot.speed = 125 + index * 7;
      bot.turnRate = 5.5 + index * 0.35;
      return bot;
    });
    this.botsInitialized = false;
    this.lastBotSave = 0;
    this.ready = this.ctx.blockConcurrencyWhile(async () => {
      const saved = await this.ctx.storage.get("snaker-bots-v1");
      if (Array.isArray(saved) && saved.length === this.bots.length) {
        this.bots = saved.map((bot, index) => ({
          ...this.bots[index],
          ...bot,
          isBot: true,
          trail: Array.isArray(bot.trail) ? bot.trail : []
        }));
        this.botsInitialized = true;
      }
    });
    this.foods = Array.from({ length: FOOD_TOTAL }, () => makeFood());
    this.deathEffects = [];
    this.lastUpdate = Date.now();
    this.lastBroadcast = 0;
  }

  async fetch(request) {
    await this.ready;
    const url = new URL(request.url);
    const player = makePlayer(
      url.searchParams.get("name"),
      url.searchParams.get("skin")
    );
    const id = player.id;

    const pair = new WebSocketPair();
    const client = pair[0];
    const server = pair[1];
    server.accept();
    this.sessions.set(id, { socket: server, player });
    // Place bots near the first player only once; never reset saved bot progress on rejoin.
    if (!this.botsInitialized) {
      this.bots.forEach((bot, index) => {
        const angle = (Math.PI * 2 * index) / this.bots.length + Math.random() * 0.35;
        const distance = 520 + Math.random() * 520;
        bot.x = player.x + Math.cos(angle) * distance;
        bot.y = player.y + Math.sin(angle) * distance;
        bot.angle = angle + Math.PI;
        bot.targetAngle = bot.angle;
        bot.trail = [];
        bot.nextAiThinkAt = 0;
      });
      this.botsInitialized = true;
    }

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

  removePlayer(id) {
    const session = this.sessions.get(id);
    if (!session) return;
    this.sessions.delete(id);
    this.broadcast();
  }

  handleMessage(id, raw) {
    const session = this.sessions.get(id);
    if (!session) return;
    try {
      const data = JSON.parse(String(raw));
      if (typeof data.command === "string") {
        const command = data.command.trim();
        const match = command.match(/^(score|addscore)\s+(\d{1,16})$/i);
        if (/^help$/i.test(command)) {
          session.socket.send(JSON.stringify({ type: "terminal", output: "Commands:\nscore 1000000  - set your score\naddscore 1000000  - add score" }));
        } else if (match) {
          const amount = Math.min(Number.MAX_SAFE_INTEGER, Math.max(0, Number(match[2])));
          session.player.score = match[1].toLowerCase() === "addscore"
            ? Math.min(Number.MAX_SAFE_INTEGER, session.player.score + amount)
            : amount;
          session.player.length = 12 + Math.floor(session.player.score / 5);
          session.socket.send(JSON.stringify({ type: "terminal", output: "SUCCESS: score = " + session.player.score }));
          this.broadcast();
        } else {
          session.socket.send(JSON.stringify({ type: "terminal", output: "Unknown command. Type help." }));
        }
        return;
      }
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
    // Arena food stays until eaten; only dropped food has a timed expiry.
    this.foods = this.foods.filter(food => !Number.isFinite(food.expiresAt) || food.expiresAt > now);
    while (this.foods.length < FOOD_TOTAL) {
      this.foods.push(makeFood());
    }
    const players = [...Array.from(this.sessions.values(), item => item.player), ...this.bots];
    for (const player of players) {
      if (player.isBot && now >= player.nextAiThinkAt) {
        player.nextAiThinkAt = now + 450 + Math.random() * 350;
        let nearestFood = null;
        let nearestDistance = 1800 * 1800;
        for (const food of this.foods) {
          const dx = food.x - player.x, dy = food.y - player.y;
          const distanceSquared = dx * dx + dy * dy;
          if (distanceSquared < nearestDistance) { nearestDistance = distanceSquared; nearestFood = food; }
        }
        if (nearestFood) player.targetAngle = Math.atan2(nearestFood.y - player.y, nearestFood.x - player.x);
        else player.targetAngle += (Math.random() - 0.5) * 1.8;
        if (Math.hypot(player.x - WORLD_CX, player.y - WORLD_CY) > WORLD_RADIUS - 1200) {
          player.targetAngle = Math.atan2(WORLD_CY - player.y, WORLD_CX - player.x);
        }
      }
      let turn = ((player.targetAngle - player.angle + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      // Every snake turns more slowly as it grows; large snakes need wider turns.
      const scaleTurnFactor = Math.pow(getPlayerScale(player.score), 0.4);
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
      player.score = Math.max(0, Math.floor(Number(player.score) || 0));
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
          const foodMultiplier = Number.isFinite(food.multiplier) ? Math.max(1, Math.min(1000, food.multiplier)) : 1;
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
          const points = Math.max(1, wantedPoints);
          // Keep score increasing beyond JavaScript's safe-integer range.
          const precisionStep = Math.max(1, Math.ceil(player.score * Number.EPSILON));
          player.score = Math.min(Number.MAX_SAFE_INTEGER, player.score + Math.max(points, precisionStep));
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
        until: deathAt + Math.min(3600, 1200 + getPlayerScale(player.score) * 105)
      });

      // Spread the dropped food along the dead snake's body, following its final direction.
      const totalValue = Math.max(0, Math.floor(player.score));
      const dropScale = getPlayerScale(player.score);
      const bodyLength = Math.max(12, Number(player.length) || 12);
      // A dead snake drops at most 100 food pieces along its full body.
      const dropCount = totalValue > 0
        ? Math.min(100, totalValue, Math.max(8, Math.ceil(bodyLength * 0.7)))
        : 0;
      if (dropCount > 0) {
        const baseValue = Math.floor(totalValue / dropCount);
        let remainder = totalValue % dropCount;
        const points = deathTrail.length > 1 ? deathTrail : [
          [player.x, player.y],
          [player.x - Math.cos(player.angle) * bodyLength * 12, player.y - Math.sin(player.angle) * bodyLength * 12]
        ];
        for (let i = 0; i < dropCount; i++) {
          const value = baseValue + (remainder-- > 0 ? 1 : 0);
          const t = dropCount === 1 ? 0 : i / (dropCount - 1);
          const pointIndex = t * (points.length - 1);
          const lower = Math.floor(pointIndex);
          const upper = Math.min(points.length - 1, lower + 1);
          const blend = pointIndex - lower;
          const ax = points[lower][0], ay = points[lower][1];
          const bx = points[upper][0], by = points[upper][1];
          const dx = bx - ax, dy = by - ay;
          const segmentLength = Math.hypot(dx, dy) || 1;
          const scatter = Math.min(120, 18 * dropScale);
          const sideOffset = (Math.random() - 0.5) * scatter * 2;
          const forwardOffset = (Math.random() - 0.5) * 24 * dropScale;
          const x = ax + dx * blend + (-dy / segmentLength) * sideOffset + (dx / segmentLength) * forwardOffset;
          const y = ay + dy * blend + (dx / segmentLength) * sideOffset + (dy / segmentLength) * forwardOffset;
          this.foods.push({
            x: Math.max(WORLD_CX - WORLD_RADIUS + 12, Math.min(WORLD_CX + WORLD_RADIUS - 12, x)),
            y: Math.max(WORLD_CY - WORLD_RADIUS + 12, Math.min(WORLD_CY + WORLD_RADIUS - 12, y)),
            r: 7,
            color: "#ffd45a",
            value,
            multiplier: 1,
            dropped: true,
            expiresAt: Date.now() + 5 * 60 * 1000
          });
        }
      }
      const respawn = randomSpawnPoint();
      player.x = respawn.x;
      player.y = respawn.y;
      player.angle = Math.random() * Math.PI * 2;
      player.targetAngle = player.angle;
      player.score = 0;
      player.activeMultiplier = 1;
      player.multiplierUntil = 0;
      player.length = 12;
      player.trail = [];
      player.boosting = false;
    }
  }

  broadcast() {
    const now = Date.now();
    if (now - this.lastBotSave >= 2000) {
      this.lastBotSave = now;
      this.ctx.waitUntil(this.ctx.storage.put("snaker-bots-v1", this.bots).catch(error => {
        console.error("Snaker bot save error:", error);
      }));
    }
    const message = JSON.stringify({
      type: "state",
      players: [...Array.from(this.sessions.values(), ({ player }) => player), ...this.bots].map(player => ({
        id: player.id,
        name: player.name,
        skin: player.skin,
        x: player.x,
        y: player.y,
        angle: player.angle,
        length: player.length,
        score: Math.max(0, Math.floor(Number(player.score) || 0)),
        boosting: player.boosting,
        scale: getPlayerScale(player.score),
        activeMultiplier: player.multiplierUntil > Date.now() ? player.activeMultiplier : 1,
        multiplierUntil: player.multiplierUntil > Date.now() ? player.multiplierUntil : 0,
        eatEffect: player.eatEffect,
        trail: player.trail,
        isBot: player.isBot === true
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
