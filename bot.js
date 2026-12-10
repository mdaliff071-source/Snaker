// Snaker AI bot for Termux
// Install: pkg install nodejs
//          npm install ws
// Run:     node bot.js wss://YOUR-WORKERS-DOMAIN.workers.dev/ws "Bot One" cyan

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

let socket;
let myId = null;
let latestState = null;
let world = { w: 5600, h: 5600 };
let heading = Math.random() * Math.PI * 2;
let targetFoodId = null;
let nextThinkAt = 0;
let moodUntil = 0;
let mood = "roam";
let boostUntil = 0;
let lastSendAt = 0;
let stopped = false;

const TAU = Math.PI * 2;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const wrapAngle = a => ((a % TAU) + TAU) % TAU;
const angleDiff = (a, b) => ((b - a + Math.PI * 3) % TAU) - Math.PI;
const dist2 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;

function connect() {
  console.log("Connecting as " + BOT_NAME + "...");
  socket = new WebSocket(url.toString());

  socket.on("open", () => console.log("Connected. AI is playing."));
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

  const foods = latestState.foods || [];
  if (now >= nextThinkAt || !foods.some(f => f.id === targetFoodId)) {
    // A little variety in target selection makes movement less mechanical.
    mood = Math.random() < 0.18 ? "wander" : "forage";
    moodUntil = now + 1800 + Math.random() * 2600;
    nextThinkAt = moodUntil;
    targetFoodId = null;
  }

  let target = null;
  if (mood === "forage" && foods.length) {
    let best = Infinity;
    for (const food of foods) {
      const d = (food.x - me.x) ** 2 + (food.y - me.y) ** 2;
      const valueBonus = food.multiplier > 1 ? 0.72 : 1;
      const weighted = d * valueBonus;
      if (weighted < best) {
        best = weighted;
        target = food;
      }
    }
    if (target) targetFoodId = target.id || null;
  }

  let desired = target
    ? Math.atan2(target.y - me.y, target.x - me.x)
    : heading + (Math.random() - 0.5) * 0.55;

  // Keep a comfortable distance from the circular arena edge.
  const cx = world.w / 2;
  const cy = world.h / 2;
  const dx = me.x - cx;
  const dy = me.y - cy;
  const radius = Math.min(world.w, world.h) / 2;
  const edgeDistance = radius - Math.hypot(dx, dy);
  if (edgeDistance < 360) {
    const inward = Math.atan2(-dy, -dx);
    const urgency = clamp((360 - edgeDistance) / 360, 0, 1);
    desired = blendDirection(desired, inward, urgency);
  }

  // Avoid other snakes' heads and visible body trails.
  let avoidX = 0;
  let avoidY = 0;
  for (const other of players) {
    if (other.id === myId) continue;
    const hx = me.x - other.x;
    const hy = me.y - other.y;
    const headD2 = hx * hx + hy * hy;
    if (headD2 < 250 * 250) {
      const strength = (250 - Math.sqrt(headD2)) / 250;
      avoidX += (hx / (Math.sqrt(headD2) || 1)) * strength * 2.2;
      avoidY += (hy / (Math.sqrt(headD2) || 1)) * strength * 2.2;
    }
    const trail = other.trail || [];
    const stride = Math.max(1, Math.floor(trail.length / 35));
    for (let i = 8; i < trail.length; i += stride) {
      const p = trail[i];
      const tx = me.x - p[0];
      const ty = me.y - p[1];
      const d2 = tx * tx + ty * ty;
      if (d2 < 155 * 155) {
        const d = Math.sqrt(d2) || 1;
        const strength = (155 - d) / 155;
        avoidX += tx / d * strength * 3.5;
        avoidY += ty / d * strength * 3.5;
      }
    }
  }
  if (avoidX || avoidY) {
    const away = Math.atan2(avoidY, avoidX);
    desired = blendDirection(desired, away, 0.82);
  }

  // Gentle steering and tiny irregularity rather than instant robotic turns.
  const jitter = (Math.random() - 0.5) * 0.055;
  desired = wrapAngle(desired + jitter);
  const maxTurnPerStep = 8 * 0.10;
  const delta = clamp(angleDiff(heading, desired), -maxTurnPerStep, maxTurnPerStep);
  heading = wrapAngle(heading + delta);

  // Short, occasional boosts: not held continuously.
  let boosting = now < boostUntil;
  if (!boosting && now > moodUntil && Math.random() < 0.035) {
    boostUntil = now + 450 + Math.random() * 850;
    boosting = true;
  }
  if (target) {
    const d = Math.sqrt((target.x - me.x) ** 2 + (target.y - me.y) ** 2);
    if (d > 260 && Math.random() < 0.025) {
      boostUntil = now + 500 + Math.random() * 700;
      boosting = true;
    }
  }

  socket.send(JSON.stringify({ angle: heading, boost: boosting }));
}

function blendDirection(from, to, amount) {
  return wrapAngle(from + angleDiff(from, to) * clamp(amount, 0, 1));
}

process.on("SIGINT", () => {
  stopped = true;
  console.log("\nStopping bot...");
  if (socket) socket.close();
  process.exit(0);
});

connect();
