// Snaker hunter AI bot for Termux
// Install: pkg install nodejs
//          npm install ws
// Run: node bot.js wss://YOUR-WORKERS-DOMAIN.workers.dev/ws "Bot One" cyan

const WebSocket = require("ws");
const GAME_URL = process.argv[2];
const BOT_NAME = process.argv[3] || "Bot";
const SKIN = process.argv[4] || "cyan";

if (!GAME_URL || !/^wss?:\/\//i.test(GAME_URL)) {
  console.log('Usage: node bot.js wss://your-worker.workers.dev/ws "Bot Name" cyan');
  process.exit(1);
}

const url = new URL(GAME_URL);
url.searchParams.set("name", BOT_NAME);
url.searchParams.set("skin", SKIN);

let socket, myId = null, latestState = null;
let world = { w: 5600, h: 5600 };
let heading = Math.random() * Math.PI * 2;
let lastSendAt = 0, boostUntil = 0, stopped = false;
let orbitDirection = Math.random() < 0.5 ? 1 : -1;
let orbitStartedAt = Date.now();

const TAU = Math.PI * 2;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const wrap = a => ((a % TAU) + TAU) % TAU;
const angleDiff = (a, b) => ((b - a + Math.PI * 3) % TAU) - Math.PI;
const blend = (a, b, amount) => wrap(a + angleDiff(a, b) * clamp(amount, 0, 1));

function connect() {
  console.log("Connecting as " + BOT_NAME + "...");
  socket = new WebSocket(url.toString());

  socket.on("open", () => console.log("Connected. Hunter AI is playing."));
  socket.on("message", raw => {
    try {
      const data = JSON.parse(raw.toString());
      if (data.type === "welcome") {
        myId = data.id;
        world = data.world || world;
      } else if (data.type === "state") {
        latestState = data;
        thinkAndMove();
      } else if (data.type === "notice") {
        console.log("Game notice:", data.message);
      }
    } catch (err) {
      console.error("Bad game update:", err.message);
    }
  });
  socket.on("close", () => {
    console.log("Disconnected from game.");
    if (!stopped) setTimeout(connect, 3000);
  });
  socket.on("error", err => console.log("Connection error:", err.message));
}

function thinkAndMove() {
  if (!latestState || !myId || !socket || socket.readyState !== WebSocket.OPEN) return;
  const now = Date.now();
  if (now - lastSendAt < 90) return;
  lastSendAt = now;

  const players = latestState.players || [];
  const me = players.find(p => p.id === myId);
  if (!me) return;

  // Pick the nearest opponent. With one human player, the bot hunts that player.
  let victim = null;
  let victimDistance = Infinity;
  for (const p of players) {
    if (p.id === myId) continue;
    const d = Math.hypot(p.x - me.x, p.y - me.y);
    if (d < victimDistance) {
      victimDistance = d;
      victim = p;
    }
  }

  let desired;
  let foodTarget = null;

  if (victim) {
    // Circle around the opponent, leaving room to grow and to avoid their trail.
    const myScale = Math.max(1, Number(me.scale) || 1);
    const theirScale = Math.max(1, Number(victim.scale) || 1);
    const orbitRadius = clamp(155 + (myScale + theirScale) * 7, 210, 520);
    const elapsed = (now - orbitStartedAt) / 1000;
    const orbitAngle = wrap(elapsed * 0.48 * orbitDirection);
    const orbitX = victim.x + Math.cos(orbitAngle) * orbitRadius;
    const orbitY = victim.y + Math.sin(orbitAngle) * orbitRadius;

    // Periodically cut across their forward path, trying to make them meet the bot's trail.
    const cycle = now % 10500;
    if (cycle < 1900) {
      const lead = 190 + theirScale * 12;
      const interceptX = victim.x + Math.cos(victim.angle || 0) * lead;
      const interceptY = victim.y + Math.sin(victim.angle || 0) * lead;
      desired = Math.atan2(interceptY - me.y, interceptX - me.x);
    } else {
      desired = Math.atan2(orbitY - me.y, orbitX - me.x);
    }

    // Eat nearby food while keeping the hunt active; high-value food is preferred.
    const foods = latestState.foods || [];
    let bestFoodScore = Infinity;
    for (const food of foods) {
      const d = Math.hypot(food.x - me.x, food.y - me.y);
      if (d > 230) continue;
      const valueFactor = food.multiplier > 1 ? 0.55 : 1;
      const score = d * valueFactor;
      if (score < bestFoodScore) {
        bestFoodScore = score;
        foodTarget = food;
      }
    }
    if (foodTarget) {
      const foodAngle = Math.atan2(foodTarget.y - me.y, foodTarget.x - me.x);
      desired = blend(desired, foodAngle, 0.58);
    }
  } else {
    // No opponent online: roam and grow by collecting food.
    const foods = latestState.foods || [];
    let best = Infinity;
    for (const food of foods) {
      const d = Math.hypot(food.x - me.x, food.y - me.y);
      const score = d * (food.multiplier > 1 ? 0.62 : 1);
      if (score < best) {
        best = score;
        foodTarget = food;
      }
    }
    desired = foodTarget
      ? Math.atan2(foodTarget.y - me.y, foodTarget.x - me.x)
      : heading + (Math.random() - 0.5) * 0.4;
  }

  // Stay inside the circular arena.
  const cx = world.w / 2, cy = world.h / 2;
  const dx = me.x - cx, dy = me.y - cy;
  const edgeDistance = Math.min(world.w, world.h) / 2 - Math.hypot(dx, dy);
  if (edgeDistance < 390) {
    const inward = Math.atan2(-dy, -dx);
    desired = blend(desired, inward, clamp((390 - edgeDistance) / 300, 0, 1));
  }

  // Dodge opponent heads and trails so the hunter survives while laying its own trail around them.
  let avoidX = 0, avoidY = 0;
  for (const other of players) {
    if (other.id === myId) continue;
    const hx = me.x - other.x, hy = me.y - other.y;
    const hd = Math.hypot(hx, hy) || 1;
    if (hd < 205) {
      const strength = (205 - hd) / 205;
      avoidX += hx / hd * strength * 2.5;
      avoidY += hy / hd * strength * 2.5;
    }
    const trail = other.trail || [];
    const stride = Math.max(1, Math.floor(trail.length / 45));
    for (let i = 7; i < trail.length; i += stride) {
      const tx = me.x - trail[i][0], ty = me.y - trail[i][1];
      const d = Math.hypot(tx, ty) || 1;
      if (d < 125) {
        const strength = (125 - d) / 125;
        avoidX += tx / d * strength * 3.8;
        avoidY += ty / d * strength * 3.8;
      }
    }
  }
  if (avoidX || avoidY) {
    desired = blend(desired, Math.atan2(avoidY, avoidX), 0.78);
  }

  desired = wrap(desired + (Math.random() - 0.5) * 0.025);
  const maxTurnPerStep = 8 * 0.10;
  heading = wrap(heading + clamp(angleDiff(heading, desired), -maxTurnPerStep, maxTurnPerStep));

  // Brief boosts help close gaps and complete interception passes.
  let boosting = now < boostUntil;
  if (!boosting && victim && victimDistance > 300 && Math.random() < 0.045) {
    boostUntil = now + 650 + Math.random() * 650;
    boosting = true;
  } else if (!boosting && foodTarget && Math.random() < 0.025) {
    boostUntil = now + 400 + Math.random() * 500;
    boosting = true;
  }

  socket.send(JSON.stringify({ angle: heading, boost: boosting }));
}

process.on("SIGINT", () => {
  stopped = true;
  console.log("\nStopping bot...");
  if (socket) socket.close();
  process.exit(0);
});

connect();
