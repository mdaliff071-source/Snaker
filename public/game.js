(() => {
  const menu = document.getElementById("menu");
  const game = document.getElementById("game");
  const canvas = document.getElementById("world");
  const ctx = canvas.getContext("2d");
  const isMobileBrowser = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  const status = document.getElementById("status");
  const gameStatus = document.getElementById("gameStatus");
  const scoreBox = document.getElementById("score");
  const multiplierTimer = document.getElementById("multiplierTimer");
  const playerList = document.getElementById("playerList");
  const steer = document.getElementById("steer");
  const boostButton = document.getElementById("boost");
  const minimapCanvas = document.getElementById("minimap");
  const minimapCtx = minimapCanvas.getContext("2d");
  let boosting = false;
  let boostPointerId = null;
  const knob = steer.querySelector("span");
  const colors = {
    lime:"#9be34d", cyan:"#52d9ef", violet:"#a78bfa",
    orange:"#ff9b4a", pink:"#ff78b7", gold:"#ffd45a"
  };
  const skinPalettes = {
    lime: ["#e2ffb0", "#9be34d", "#5b9b26", "#315d18"],
    cyan: ["#baffff", "#52d9ef", "#0db7ca", "#075d70"],
    violet: ["#e8dcff", "#a78bfa", "#7953d1", "#49318c"],
    orange: ["#ffe0b8", "#ff9b4a", "#d96b22", "#854016"],
    pink: ["#ffd8ed", "#ff78b7", "#d94c91", "#87305d"],
    gold: ["#fff3b0", "#ffd45a", "#d99b20", "#80590e"]
  };

  let socket = null;
  let myId = null;
  let world = { w:2400, h:1600 };
  let snapshot = { players:[], foods:[], deathEffects:[] };
  let previousSnapshot = { players:[], foods:[], deathEffects:[] };
  let deathEffects = [];
  let snapshotReceivedAt = 0;
  let angle = 0;
  let shownEffects = [];
  let pointerId = null;
  let sendTimer = null;
  let animationId = 0;
  let lastDrawAt = 0;
  const boostParticles = [];
  let particleFrameAt = 0;

  function resize() {
    const dpr = Math.min(graphicsQuality === "high" ? 2 : (graphicsQuality === "medium" ? 1.35 : 1), window.devicePixelRatio || 1);
    canvas.width = Math.floor(innerWidth * dpr);
    canvas.height = Math.floor(innerHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    minimapCanvas.width = 140;
    minimapCanvas.height = 140;
  }
  window.addEventListener("resize", resize, { passive: true });
  window.addEventListener("orientationchange", () => requestAnimationFrame(resize), { passive: true });

  document.getElementById("full").addEventListener("click", async () => {
    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
      else await document.exitFullscreen();
    } catch (_) {
      status.textContent = "Fullscreen is not available in this browser";
    }
  });

  document.getElementById("play").addEventListener("click", connect);

  const playerNameInput = document.getElementById("playerName");
  playerNameInput.value = localStorage.getItem("snakerPlayerName") || "";
  playerNameInput.addEventListener("input", () => {
    localStorage.setItem("snakerPlayerName", playerNameInput.value);
  });

  document.getElementById("exit").addEventListener("click", () => {
    stopSending();
    stopGameMusic();
    if (socket) socket.close(1000, "Returned to menu");
    else showMenu();
  });

  function showMenu() {
    game.hidden = true;
    menu.hidden = false;
    status.textContent = "Disconnected. Tap Play Online to reconnect.";
  }

  // Playlist: play the two new tracks in order; invisible.mp3 is intentionally excluded.
  const gameMusicTracks = ["/audio/colochi.mp3", "/audio/high-sky.mp3"];
  const gameMusic = new Audio();
  gameMusic.volume = 0.35;
  gameMusic.preload = "none";
  let currentMusicTrack = 0;
  gameMusic.addEventListener("ended", () => {
    if (!musicEnabled || game.hidden) return;
    currentMusicTrack = (currentMusicTrack + 1) % gameMusicTracks.length;
    gameMusic.src = gameMusicTracks[currentMusicTrack];
    gameMusic.play().catch(() => {});
  });
  let musicEnabled = localStorage.getItem("snakerMusicEnabled") !== "false";
  const qualitySelect = document.getElementById("qualitySelect");
  const qualityProfiles = {
    low: { frameMs: 33, maxParticles: 12, particleChance: 0.2, bodyStep: 4, boostSparks: 3, gasCount: 1 },
    medium: { frameMs: 22, maxParticles: 36, particleChance: 0.55, bodyStep: 3, boostSparks: 5, gasCount: 2 },
    high: { frameMs: 16, maxParticles: 90, particleChance: 1, bodyStep: 2, boostSparks: 7, gasCount: 4 }
  };
  // One-time upgrade from the old blurry mobile default to High.
  if (localStorage.getItem("snakerGraphicsUpgradeV2") !== "done") {
    localStorage.setItem("snakerGraphicsQuality", "high");
    localStorage.setItem("snakerGraphicsUpgradeV2", "done");
  }
  let graphicsQuality = localStorage.getItem("snakerGraphicsQuality") || "high";
  if (!qualityProfiles[graphicsQuality]) graphicsQuality = "high";
  qualitySelect.value = graphicsQuality;
  let quality = qualityProfiles[graphicsQuality];
  resize();
  qualitySelect.addEventListener("change", () => {
    graphicsQuality = qualitySelect.value;
    quality = qualityProfiles[graphicsQuality] || qualityProfiles.medium;
    localStorage.setItem("snakerGraphicsQuality", graphicsQuality);
    boostParticles.length = Math.min(boostParticles.length, quality.maxParticles);
    resize();
  });
  const controlModeSelect = document.getElementById("controlModeSelect");
  let controlMode = localStorage.getItem("snakerControlMode") || "joystick";
  if (controlMode !== "mouse" && controlMode !== "joystick") controlMode = "joystick";
  controlModeSelect.value = controlMode;
  let mousePointerId = null;
  function applyControlMode() {
    steer.style.display = controlMode === "joystick" ? "grid" : "none";
    if (controlMode !== "joystick") {
      pointerId = null;
      knob.style.transform = "translate(0,0)";
    }
  }
  applyControlMode();
  controlModeSelect.addEventListener("change", () => {
    controlMode = controlModeSelect.value === "mouse" ? "mouse" : "joystick";
    localStorage.setItem("snakerControlMode", controlMode);
    applyControlMode();
    gameStatus.textContent = controlMode === "mouse"
      ? "Mouse control: move pointer or drag to steer"
      : "Joystick control: use the steering pad";
  });

  const musicToggle = document.getElementById("musicToggle");
  musicToggle.checked = musicEnabled;

  function startGameMusic() {
    if (!musicEnabled) return;
    if (!gameMusic.src) gameMusic.src = gameMusicTracks[currentMusicTrack];
    gameMusic.play().catch(() => {
      // Browser autoplay restrictions can prevent playback.
    });
  }

  function stopGameMusic() {
    gameMusic.pause();
    gameMusic.currentTime = 0;
    currentMusicTrack = 0;
    gameMusic.src = gameMusicTracks[currentMusicTrack];
  }

  const terminalPanel = document.getElementById("terminalPanel");
  const terminalOutput = document.getElementById("terminalOutput");
  const terminalCommand = document.getElementById("terminalCommand");
  const pendingTerminalCommands = [];
  document.getElementById("terminalOpen").addEventListener("click", () => {
    terminalPanel.hidden = false;
    terminalCommand.focus();
  });
  document.getElementById("terminalClose").addEventListener("click", () => { terminalPanel.hidden = true; });
  terminalPanel.addEventListener("click", event => { if (event.target === terminalPanel) terminalPanel.hidden = true; });
  document.getElementById("terminalForm").addEventListener("submit", event => {
    event.preventDefault();
    const command = terminalCommand.value.trim();
    if (!command) return;
    terminalOutput.textContent += "\\n> " + command;
    if (socket && socket.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify({ command }));
    } else {
      pendingTerminalCommands.push(command);
      terminalOutput.textContent += "\\nQUEUED: command will run when you press PLAY ONLINE.";
    }
    terminalCommand.value = "";
    terminalOutput.scrollTop = terminalOutput.scrollHeight;
  });

  document.getElementById("settingsOpen").addEventListener("click", () => {
    document.getElementById("settingsPanel").hidden = false;
  });
  document.getElementById("settingsClose").addEventListener("click", () => {
    document.getElementById("settingsPanel").hidden = true;
  });
  document.getElementById("settingsPanel").addEventListener("click", event => {
    if (event.target.id === "settingsPanel") event.currentTarget.hidden = true;
  });
  musicToggle.addEventListener("change", () => {
    musicEnabled = musicToggle.checked;
    localStorage.setItem("snakerMusicEnabled", String(musicEnabled));
    if (musicEnabled && !game.hidden) startGameMusic();
    else if (!musicEnabled) stopGameMusic();
  });

  function connect() {
    if (socket && (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)) return;
    startGameMusic();
    const name = playerNameInput.value.trim();
    if (!name) {
      status.textContent = "Please enter your player name first.";
      playerNameInput.focus();
      return;
    }
    localStorage.setItem("snakerPlayerName", name);
    const skin = document.getElementById("skin").value;
    const protocol = location.protocol === "https:" ? "wss:" : "ws:";
    const url = protocol + "//" + location.host + "/ws?name=" +
      encodeURIComponent(name) + "&skin=" + encodeURIComponent(skin);

    status.textContent = "Connecting to the arena...";
    const nextSocket = new WebSocket(url);
    socket = nextSocket;

    nextSocket.addEventListener("open", () => {
      if (socket !== nextSocket) return;
      menu.hidden = true;
      game.hidden = false;
      gameStatus.textContent = "Connected";
      while (pendingTerminalCommands.length) {
        nextSocket.send(JSON.stringify({ command: pendingTerminalCommands.shift() }));
      }
      startSending();
    });

    nextSocket.addEventListener("message", event => {
      if (socket !== nextSocket) return;
      try {
        const data = JSON.parse(event.data);
        if (data.type === "welcome") {
          myId = data.id;
          world = data.world || world;
        } else if (data.type === "terminal") {
          terminalOutput.textContent += "\\n" + (data.output || "Command complete.");
          terminalOutput.scrollTop = terminalOutput.scrollHeight;
        } else if (data.type === "notice") {
          gameStatus.textContent = data.message || "Game updated";
        } else if (data.type === "state") {
          previousSnapshot = snapshot;
          snapshot = data;
          deathEffects = Array.isArray(data.deathEffects) ? data.deathEffects : [];
          snapshotReceivedAt = performance.now();
          shownEffects = (data.players || []).filter(p => p.eatEffect && p.eatEffect.until > Date.now());
          updateHud();
        }
      } catch (_) {
        gameStatus.textContent = "Invalid game update";
      }
    });

    nextSocket.addEventListener("error", () => {
      if (socket === nextSocket) {
        status.textContent = "Connection failed. Check Worker deployment.";
        gameStatus.textContent = "Connection error";
      }
    });

    nextSocket.addEventListener("close", () => {
      if (socket !== nextSocket) return;
      stopSending();
      socket = null;
      if (!game.hidden) {
        gameStatus.textContent = "Connection lost. Please return to menu and reconnect.";
      } else {
        showMenu();
      }
    });
  }

  function startSending() {
    stopSending();
    sendTimer = window.setInterval(() => {
      if (socket && socket.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify({ angle, boost: boosting }));
      }
    }, 33);
  }

  function stopSending() {
    if (sendTimer !== null) {
      window.clearInterval(sendTimer);
      sendTimer = null;
    }
  }

  function updateHud() {
    const me = snapshot.players.find(player => player.id === myId);
    if (me) {
      scoreBox.textContent = String(me.score);
      const remaining = Math.max(0, (me.multiplierUntil || 0) - Date.now());
      if (me.activeMultiplier > 1 && remaining > 0) {
        const totalSeconds = Math.ceil(remaining / 1000);
        const minutes = Math.floor(totalSeconds / 60);
        const seconds = totalSeconds % 60;
        multiplierTimer.textContent = "×" + me.activeMultiplier + " BOOST · " + String(minutes).padStart(2,"0") + ":" + String(seconds).padStart(2,"0");
        multiplierTimer.style.color = "#ffe08a";
      } else {
        multiplierTimer.textContent = "×1 · No boost";
        multiplierTimer.style.color = "#9fb2cc";
      }
    }
    playerList.replaceChildren();
    [...snapshot.players].sort((a, b) => b.score - a.score).slice(0, 6).forEach(player => {
      const li = document.createElement("li");
      li.textContent = (player.isBot ? "🤖 " : "") + player.name + " — " + player.score;
      playerList.appendChild(li);
    });
  }

  function aimFromScreen(x, y) {
    angle = Math.atan2(y - innerHeight / 2, x - innerWidth / 2);
  }

  canvas.addEventListener("pointerdown", event => {
    if (steer.contains(event.target) || boostButton.contains(event.target)) return;
    if (controlMode === "mouse") {
      if (event.pointerType !== "mouse") {
        mousePointerId = event.pointerId;
        try { canvas.setPointerCapture(mousePointerId); } catch (_) {}
      }
      aimFromScreen(event.clientX, event.clientY);
    }
  });
  canvas.addEventListener("pointermove", event => {
    if (controlMode !== "mouse") return;
    if (event.pointerType === "mouse" || event.pointerId === mousePointerId) {
      aimFromScreen(event.clientX, event.clientY);
    }
  });
  function releaseMouseSteer(event) {
    if (event.pointerId === mousePointerId) mousePointerId = null;
  }
  canvas.addEventListener("pointerup", releaseMouseSteer);
  canvas.addEventListener("pointercancel", releaseMouseSteer);

  steer.addEventListener("pointerdown", event => {
    if (controlMode !== "joystick") return;
    pointerId = event.pointerId;
    steer.setPointerCapture(pointerId);
    steerAt(event);
    event.preventDefault();
  });
  steer.addEventListener("pointermove", event => {
    if (controlMode === "joystick" && event.pointerId === pointerId) { steerAt(event); event.preventDefault(); }
  });

  function steerAt(event) {
    const rect = steer.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = event.clientX - cx;
    let dy = event.clientY - cy;
    const max = rect.width * .34;
    const distance = Math.hypot(dx, dy) || 1;
    if (distance > max) {
      dx = dx / distance * max;
      dy = dy / distance * max;
    }
    knob.style.transform = "translate(" + dx + "px," + dy + "px)";
    if (Math.hypot(dx, dy) > 5) angle = Math.atan2(dy, dx);
  }

  function setBoost(value) {
    boosting = value;
    boostButton.classList.toggle("active", boosting);
    if (socket && socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ angle, boost: boosting }));
  }
  boostButton.addEventListener("pointerdown", event => {
    event.preventDefault();
    event.stopPropagation();
    boostPointerId = event.pointerId;
    setBoost(true);
  });
  window.addEventListener("pointerup", event => {
    if (boostPointerId === event.pointerId) {
      boostPointerId = null;
      setBoost(false);
    }
  });
  window.addEventListener("pointercancel", event => {
    if (boostPointerId === event.pointerId) {
      boostPointerId = null;
      setBoost(false);
    }
  });
  boostButton.addEventListener("contextmenu", event => event.preventDefault());
  window.addEventListener("blur", () => {
    boostPointerId = null;
    setBoost(false);
  });

  function releaseSteer(event) {
    if (event.pointerId !== pointerId) return;
    pointerId = null;
    knob.style.transform = "translate(0,0)";
  }
  steer.addEventListener("pointerup", releaseSteer);
  steer.addEventListener("pointercancel", releaseSteer);

  window.addEventListener("keydown", event => {
    const directions = {
      ArrowRight:0, ArrowDown:Math.PI / 2,
      ArrowLeft:Math.PI, ArrowUp:-Math.PI / 2,
      d:0, s:Math.PI / 2, a:Math.PI, w:-Math.PI / 2
    };
    if (Object.prototype.hasOwnProperty.call(directions, event.key)) {
      angle = directions[event.key];
      event.preventDefault();
    }
  });

  function getInterpolatedPlayers(now) {
    const elapsed = now - snapshotReceivedAt;
    const t = Math.max(0, Math.min(1, elapsed / 50));
    const oldPlayers = new Map((previousSnapshot.players || []).map(player => [player.id, player]));
    return (snapshot.players || []).map(player => {
      const old = oldPlayers.get(player.id);
      if (!old) return player;
      const mix = (a, b) => a + (b - a) * t;
      let angleDelta = ((player.angle - old.angle + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      const trail = player.trail && old.trail
        ? player.trail.map((point, i) => {
            const before = old.trail[i] || point;
            return [mix(before[0], point[0]), mix(before[1], point[1])];
          })
        : player.trail;
      return {
        ...player,
        x: mix(old.x, player.x),
        y: mix(old.y, player.y),
        angle: old.angle + angleDelta * t,
        trail
      };
    });
  }

  function drawMinimap(players) {
    const w = minimapCanvas.width;
    const h = minimapCanvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const radius = Math.min(w, h) / 2 - 5;
    const mapScale = (radius * 2) / Math.min(world.w, world.h);
    minimapCtx.clearRect(0, 0, w, h);
    minimapCtx.fillStyle = "#0c1728";
    minimapCtx.beginPath();
    minimapCtx.arc(cx, cy, radius, 0, Math.PI * 2);
    minimapCtx.fill();
    minimapCtx.save();
    minimapCtx.beginPath();
    minimapCtx.arc(cx, cy, radius, 0, Math.PI * 2);
    minimapCtx.clip();
    minimapCtx.strokeStyle = "#344966";
    minimapCtx.lineWidth = 1;
    minimapCtx.beginPath();
    minimapCtx.moveTo(cx - radius, cy);
    minimapCtx.lineTo(cx + radius, cy);
    minimapCtx.moveTo(cx, cy - radius);
    minimapCtx.lineTo(cx, cy + radius);
    minimapCtx.stroke();
    for (const player of players) {
      const trail = player.trail || [];
      if (trail.length > 1) {
        minimapCtx.beginPath();
        for (let i = trail.length - 1; i >= 0; i--) {
          const x = cx + (trail[i][0] - world.w / 2) * mapScale;
          const y = cy + (trail[i][1] - world.h / 2) * mapScale;
          if (i === trail.length - 1) minimapCtx.moveTo(x, y);
          else minimapCtx.lineTo(x, y);
        }
        minimapCtx.strokeStyle = player.id === myId ? "#ff555d" : (colors[player.skin] || "#9be34d");
        const mapGrowth = Math.pow(Math.max(1, Number(player.scale) || 1), 0.35);
        minimapCtx.lineWidth = Math.min(8, (player.id === myId ? 2.8 : 1.8) * mapGrowth);
        minimapCtx.lineCap = "round";
        minimapCtx.lineJoin = "round";
        minimapCtx.stroke();
      }
      const hx = cx + (player.x - world.w / 2) * mapScale;
      const hy = cy + (player.y - world.h / 2) * mapScale;
      minimapCtx.beginPath();
      minimapCtx.arc(hx, hy, player.id === myId ? 4.2 : 2.7, 0, Math.PI * 2);
      minimapCtx.fillStyle = player.id === myId ? "#ff555d" : (colors[player.skin] || "#9be34d");
      minimapCtx.fill();
      if (player.id === myId) {
        minimapCtx.strokeStyle = "#ffffff";
        minimapCtx.lineWidth = 1.3;
        minimapCtx.stroke();
      }
    }
    minimapCtx.restore();
  }

  function updateBoostParticles(now, players) {
    const dt = Math.min(0.04, Math.max(0, (now - (particleFrameAt || now)) / 1000));
    particleFrameAt = now;
    for (const p of players) {
      if (!p.boosting && !(p.id === myId && boosting)) continue;
      const scale = Math.min(2.2, Math.pow(Math.max(1, Number(p.scale) || 1), 0.4));
      const backX = -Math.cos(p.angle);
      const backY = -Math.sin(p.angle);
      if (Math.random() > quality.particleChance) continue;
      const side = (Math.random() - 0.5) * 9 * scale;
      const life = 0.22 + Math.random() * 0.16;
      boostParticles.push({
        x: p.x + backX * 20 * scale - Math.sin(p.angle) * side,
        y: p.y + backY * 20 * scale + Math.cos(p.angle) * side,
        vx: backX * (75 + Math.random() * 55),
        vy: backY * (75 + Math.random() * 55),
        life, maxLife: life,
        size: (2 + Math.random() * 2) * scale,
        color: Math.random() < 0.5 ? "#83ffe5" : "#27cbbd"
      });
    }
    for (let i = boostParticles.length - 1; i >= 0; i--) {
      const p = boostParticles[i];
      p.life -= dt;
      if (p.life <= 0) { boostParticles.splice(i, 1); continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
    }
    if (boostParticles.length > quality.maxParticles) boostParticles.splice(0, boostParticles.length - quality.maxParticles);
  }

  function drawBoostParticles() {
    for (const p of boostParticles) {
      const fade = p.life / p.maxLife;
      ctx.globalAlpha = fade * 0.72;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.5 + fade * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawDeathEffects(now) {
    for (const effect of deathEffects) {
      const duration = Math.max(1, effect.until - effect.createdAt);
      const progress = Math.max(0, Math.min(1, (Date.now() - effect.createdAt) / duration));
      if (progress >= 1) continue;
      const fade = 1 - progress;
      const scale = Math.max(1, Number(effect.scale) || 1);
      const color = colors[effect.skin] || colors.lime;
      const points = effect.trail || [[effect.x, effect.y]];
      ctx.save();
      ctx.globalAlpha = fade * 0.52;
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(2, 21 * scale * (1 - progress * 0.8));
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      for (let i = points.length - 1; i >= 0; i--) {
        const point = points[i];
        if (i === points.length - 1) ctx.moveTo(point[0], point[1]);
        else ctx.lineTo(point[0], point[1]);
      }
      ctx.stroke();

      const seedText = String(effect.id || effect.createdAt || "burst");
      let seed = 0;
      for (let i = 0; i < seedText.length; i++) seed = (seed * 31 + seedText.charCodeAt(i)) >>> 0;
      const particleCount = Math.min(240, 64 + Math.floor(scale * 8));
      for (let i = 0; i < particleCount; i++) {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        const randomA = seed / 4294967296;
        seed = (seed * 1664525 + 1013904223) >>> 0;
        const randomB = seed / 4294967296;
        const angle = (i / particleCount) * Math.PI * 2 + (randomA - 0.5) * 0.32;
        const speed = (48 + randomB * 155) * Math.min(2.2, Math.sqrt(scale));
        const travel = speed * (progress * (0.65 + progress * 0.35));
        const px = effect.x + Math.cos(angle) * travel;
        const py = effect.y + Math.sin(angle) * travel + 48 * progress * progress;
        const radius = Math.max(0.7, (1.5 + randomA * 3.2) * Math.min(2, Math.sqrt(scale)) * (0.35 + fade * 0.65));
        ctx.globalAlpha = fade * (0.5 + randomB * 0.45);
        ctx.fillStyle = randomA > 0.78 ? "#fff5c2" : color;
        ctx.beginPath();
        ctx.arc(px, py, radius, 0, Math.PI * 2);
        ctx.fill();
      }
      // Layered shockwaves and a rotating halo make large-snake deaths feel heavier.
      for (let ring = 0; ring < 3; ring++) {
        const ringProgress = Math.max(0, Math.min(1, progress * 1.25 - ring * 0.16));
        const ringRadius = (12 + ringProgress * (105 + ring * 24)) * scale;
        ctx.globalAlpha = fade * (0.48 - ring * 0.1);
        ctx.strokeStyle = ring === 0 ? "#fff5c2" : (ring === 1 ? "#ffb347" : color);
        ctx.lineWidth = Math.max(1, (4 - ring) * scale * fade);
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, ringRadius, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = fade * 0.65;
      ctx.strokeStyle = "#fff2a8";
      ctx.lineWidth = Math.max(1, 2.5 * scale * fade);
      ctx.beginPath();
      ctx.arc(effect.x, effect.y, (10 + 135 * (1 - Math.pow(1 - progress, 2))) * scale,
        progress * 2.8, progress * 2.8 + Math.PI * 1.55);
      ctx.stroke();
      ctx.restore();
    }
  }

  function draw(now = 0) {
    animationId = requestAnimationFrame(draw);
    if (game.hidden) return;
    if (now - lastDrawAt < quality.frameMs) return;
    lastDrawAt = now;

    const renderPlayers = getInterpolatedPlayers(now);
    updateBoostParticles(now, renderPlayers);
    drawMinimap(renderPlayers);
    const me = renderPlayers.find(player => player.id === myId);
    const camX = me ? me.x : world.w / 2;
    const camY = me ? me.y : world.h / 2;
    const baseScale = Math.min(innerWidth / 620, innerHeight / 760, 1.15);
    const playerScale = me && Number.isFinite(me.scale) ? Math.max(1, me.scale) : 1;
    const scale = Math.max(0.008, baseScale / Math.pow(playerScale, 0.75));

    ctx.clearRect(0, 0, innerWidth, innerHeight);
    ctx.save();
    ctx.translate(innerWidth / 2 - camX * scale, innerHeight / 2 - camY * scale);
    ctx.scale(scale, scale);

    ctx.fillStyle = "#101827";
    ctx.fillRect(camX - innerWidth / (2 * scale), camY - innerHeight / (2 * scale),
      innerWidth / scale, innerHeight / scale);
    // Round playable arena: five times the previous map diameter.
    ctx.save();
    ctx.beginPath();
    ctx.arc(world.w / 2, world.h / 2, Math.min(world.w, world.h) / 2, 0, Math.PI * 2);
    ctx.clip();
    ctx.strokeStyle = "#26354c";
    ctx.lineWidth = 1;
    const halfViewW = innerWidth / (2 * scale);
    const halfViewH = innerHeight / (2 * scale);
    const gridLeft = Math.max(0, Math.floor((camX - halfViewW) / 80) * 80);
    const gridRight = Math.min(world.w, camX + halfViewW);
    const gridTop = Math.max(0, Math.floor((camY - halfViewH) / 80) * 80);
    const gridBottom = Math.min(world.h, camY + halfViewH);
    for (let x = gridLeft; x <= gridRight; x += 80) {
      ctx.beginPath(); ctx.moveTo(x, gridTop); ctx.lineTo(x, gridBottom); ctx.stroke();
    }
    for (let y = gridTop; y <= gridBottom; y += 80) {
      ctx.beginPath(); ctx.moveTo(gridLeft, y); ctx.lineTo(gridRight, y); ctx.stroke();
    }
    ctx.restore();
    // Clip food and every snake to the circular arena boundary.
    ctx.save();
    ctx.beginPath();
    ctx.arc(world.w / 2, world.h / 2, Math.min(world.w, world.h) / 2 - 8, 0, Math.PI * 2);
    ctx.clip();
    ctx.beginPath();
    ctx.arc(world.w / 2, world.h / 2, Math.min(world.w, world.h) / 2 - 4, 0, Math.PI * 2);
    ctx.strokeStyle = "#9bb7d8";
    ctx.lineWidth = 10;
    
    ctx.shadowBlur = 0;
    ctx.stroke();
    ctx.shadowBlur = 0;

    drawDeathEffects(now);
    drawBoostParticles();

    for (const food of snapshot.foods || []) {
      if (Math.abs(food.x - camX) > halfViewW + 40 || Math.abs(food.y - camY) > halfViewH + 40) continue;
      // Donuts grow with the local snake using the exact same scale multiplier.
      const donutRadius = food.r;
      ctx.save();
      ctx.shadowColor = food.color;
      ctx.shadowBlur = 0;
      ctx.strokeStyle = food.color;
      ctx.lineWidth = Math.max(3, donutRadius * 0.62);
      ctx.beginPath();
      ctx.arc(food.x, food.y, donutRadius * 0.72, 0, Math.PI * 2);
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#11162d";
      ctx.beginPath();
      ctx.arc(food.x, food.y, Math.max(1.5, donutRadius * 0.28), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.9)";
      ctx.beginPath();
      ctx.arc(food.x - donutRadius * 0.28, food.y - donutRadius * 0.42, Math.max(1, donutRadius * 0.12), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      if (food.dropped && food.value > 1) {
        ctx.fillStyle = "#fff3a6";
        ctx.font = "bold 11px system-ui";
        ctx.textAlign = "center";
        ctx.fillText("+" + food.value, food.x, food.y - donutRadius - 7);
      } else if (food.multiplier > 1) {
        ctx.fillStyle = "#fff3a6";
        ctx.font = "bold 10px system-ui";
        ctx.textAlign = "center";
        ctx.fillText("×" + food.multiplier, food.x, food.y - donutRadius - 7);
      }
    }

    for (const player of renderPlayers) {
      const bodyScale = Number.isFinite(player.scale) ? Math.max(1, player.scale) : 1;
      const viewMargin = 24 * bodyScale;
      const headInView = Math.abs(player.x - camX) <= halfViewW + viewMargin &&
        Math.abs(player.y - camY) <= halfViewH + viewMargin;
      let bodyInView = false;
      if (!headInView && player.trail) {
        for (let pointIndex = 0; pointIndex < player.trail.length; pointIndex++) {
          const point = player.trail[pointIndex];
          if (Math.abs(point[0] - camX) <= halfViewW + viewMargin &&
              Math.abs(point[1] - camY) <= halfViewH + viewMargin) {
            bodyInView = true;
            break;
          }
        }
      }
      if (!headInView && !bodyInView) continue;
      const color = colors[player.skin] || colors.lime;
      const isBoosting = player.boosting || (player.id === myId && boosting);
      const boostPulse = isBoosting ? (0.35 + 0.65 * Math.abs(Math.sin(Date.now() / 42))) : 1;
      if (player.trail && player.trail.length > 1) {
        const points = player.trail;
        // Continuous rounded underbody prevents visible gaps between textured PNG stamps.
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(points[points.length - 1][0], points[points.length - 1][1]);
        for (let i = points.length - 2; i >= 0; i--) {
          const p = points[i];
          const next = points[Math.max(0, i - 1)];
          const mx = (p[0] + next[0]) * 0.5;
          const my = (p[1] + next[1]) * 0.5;
          ctx.quadraticCurveTo(p[0], p[1], mx, my);
        }
        const bodyWidth = 23 * bodyScale;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.lineWidth = bodyWidth + 5 * bodyScale;
        ctx.strokeStyle = "#075d70";
        ctx.stroke();
        const palette = skinPalettes[player.skin] || skinPalettes.lime;
        const bodyGradient = ctx.createLinearGradient(0, -bodyWidth / 2, 0, bodyWidth / 2);
        bodyGradient.addColorStop(0, palette[0]);
        bodyGradient.addColorStop(0.28, palette[1]);
        bodyGradient.addColorStop(0.72, palette[2]);
        bodyGradient.addColorStop(1, palette[3]);
        ctx.lineWidth = bodyWidth;
        ctx.strokeStyle = bodyGradient;
        ctx.stroke();
        ctx.restore();
      }
      if (isBoosting) {
        ctx.save();
        ctx.globalAlpha = 0.22 + boostPulse * 0.18;
        ctx.fillStyle = color;
        
        ctx.shadowBlur = 0;
        ctx.beginPath(); ctx.arc(player.x, player.y, (29 + boostPulse * 8) * bodyScale, 0, Math.PI * 2); ctx.fill();
        // Flickering speed streaks behind the moving snake.
        const particleScale = Math.pow(bodyScale, 0.55);
        for (let spark = 0; spark < quality.boostSparks; spark++) {
          const phase = Date.now() / 75 + spark * 1.7;
          const back = (22 + spark * 8 + Math.abs(Math.sin(phase)) * 13) * particleScale;
          const side = Math.sin(phase * 1.3) * (8 + spark * 2) * particleScale;
          const sx = player.x - Math.cos(player.angle) * back - Math.sin(player.angle) * side;
          const sy = player.y - Math.sin(player.angle) * back + Math.cos(player.angle) * side;
          ctx.globalAlpha = 0.35 + 0.6 * Math.abs(Math.sin(phase));
          ctx.beginPath();
          ctx.arc(sx, sy, (2 + (spark % 3)) * particleScale, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      // Rounded, shiny cartoon head with two large expressive eyes.
      // Cool cyan gas jets appear only while boosting; no yellow fire.
      if (isBoosting) {
        const gasCount = quality.gasCount;
        const phase = now / 48;
        const gasScale = Math.min(2.2, Math.max(0.8, bodyScale * 0.62));
        ctx.save();
        ctx.translate(player.x, player.y);
        ctx.rotate(player.angle - Math.PI / 2);
        ctx.translate(0, -17 * bodyScale);
        ctx.globalCompositeOperation = "lighter";
        for (let i = 0; i < gasCount; i++) {
          const spread = (i - (gasCount - 1) / 2) * 11 * gasScale;
          const wave = Math.sin(phase + i * 1.7);
          const height = (24 + Math.abs(wave) * 12) * gasScale;
          ctx.save();
          ctx.translate(spread, 0);
          ctx.globalAlpha = 0.48 + 0.22 * Math.abs(wave);
          ctx.shadowColor = "#35e5c5";
          ctx.shadowBlur = 0;
          const gasGradient = ctx.createLinearGradient(0, -height, 0, 2 * gasScale);
          gasGradient.addColorStop(0, "rgba(115,255,230,0)");
          gasGradient.addColorStop(0.35, "#a5fff0");
          gasGradient.addColorStop(0.72, "#35e5c5");
          gasGradient.addColorStop(1, "#0c9bba");
          ctx.fillStyle = gasGradient;
          ctx.beginPath();
          ctx.moveTo(-5 * gasScale, 2 * gasScale);
          ctx.bezierCurveTo((-12 + wave * 3) * gasScale, -height * 0.35,
            (7 + wave * 4) * gasScale, -height * 0.65, wave * 3 * gasScale, -height);
          ctx.bezierCurveTo((12 - wave * 2) * gasScale, -height * 0.55,
            (9 + wave * 2) * gasScale, -height * 0.18, 5 * gasScale, 2 * gasScale);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
        ctx.restore();
      }
      // Draw the head over the boost gas effect.
      ctx.save();
      ctx.translate(player.x, player.y);
      ctx.rotate(player.angle);
      const palette = skinPalettes[player.skin] || skinPalettes.lime;
      const headGradient = ctx.createRadialGradient(-5 * bodyScale, -9 * bodyScale, 2 * bodyScale, 0, 0, 23 * bodyScale);
      headGradient.addColorStop(0, palette[0]);
      headGradient.addColorStop(0.28, palette[1]);
      headGradient.addColorStop(0.72, palette[2]);
      headGradient.addColorStop(1, palette[3]);
      ctx.shadowColor = colors[player.skin] || colors.lime;
      ctx.shadowBlur = 0;
      ctx.fillStyle = palette[3];
      ctx.beginPath();
      ctx.ellipse(0, 0, 18 * bodyScale, 21 * bodyScale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = headGradient;
      ctx.beginPath();
      ctx.ellipse(0, 0, 16 * bodyScale, 19 * bodyScale, 0, 0, Math.PI * 2);
      ctx.fill();
      for (const eyeY of [-6, 6]) {
        ctx.fillStyle = "#102b35";
        ctx.beginPath();
        ctx.ellipse(6 * bodyScale, eyeY * bodyScale, 6.2 * bodyScale, 7.4 * bodyScale, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.ellipse(6.4 * bodyScale, (eyeY - 0.3) * bodyScale, 5.1 * bodyScale, 6.2 * bodyScale, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#10202a";
        ctx.beginPath();
        ctx.arc(8 * bodyScale, (eyeY + 0.2) * bodyScale, 2.7 * bodyScale, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(8.8 * bodyScale, (eyeY - 1.1) * bodyScale, 1.1 * bodyScale, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = "rgba(0,70,85,0.65)";
      ctx.lineWidth = 1.4 * bodyScale;
      ctx.beginPath();
      ctx.arc(13 * bodyScale, 0, 3.2 * bodyScale, 0.35, 1.05);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = "#fff";
      ctx.font = "18px system-ui";
      ctx.textAlign = "center";
      ctx.fillText(player.name, player.x, player.y - 22);
      if (player.eatEffect && player.eatEffect.until > Date.now()) {
        const remaining = Math.max(0, (player.eatEffect.until - Date.now()) / 900);
        ctx.globalAlpha = Math.min(1, remaining);
        ctx.fillStyle = "#fff3a6";
        ctx.font = "bold 22px system-ui";
        ctx.fillText(player.eatEffect.text, player.x, player.y - 44 - (1 - remaining) * 18);
        ctx.globalAlpha = 1;
      }
    }
    ctx.restore(); // Release the arena clip before drawing its border.
    ctx.beginPath();
    ctx.arc(world.w / 2, world.h / 2, Math.min(world.w, world.h) / 2 - 4, 0, Math.PI * 2);
    ctx.strokeStyle = "#9bb7d8";
    ctx.lineWidth = 10;
    
    ctx.shadowBlur = 0;
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.restore();
  }

  draw();
  window.addEventListener("pagehide", () => {
    stopSending();
    stopGameMusic();
    if (socket) socket.close();
    if (animationId) cancelAnimationFrame(animationId);
  });
})();
