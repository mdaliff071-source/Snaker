(() => {
  const menu = document.getElementById("menu");
  const game = document.getElementById("game");
  const canvas = document.getElementById("world");
  const ctx = canvas.getContext("2d");
  const status = document.getElementById("status");
  const gameStatus = document.getElementById("gameStatus");
  const scoreBox = document.getElementById("score");
  const multiplierTimer = document.getElementById("multiplierTimer");
  const playerList = document.getElementById("playerList");
  const steer = document.getElementById("steer");
  const boostButton = document.getElementById("boost");
  let boosting = false;
  let boostPointerId = null;
  const knob = steer.querySelector("span");
  const colors = {
    lime:"#9be34d", cyan:"#52d9ef", violet:"#a78bfa",
    orange:"#ff9b4a", pink:"#ff78b7", gold:"#ffd45a"
  };

  let socket = null;
  let myId = null;
  let world = { w:2400, h:1600 };
  let snapshot = { players:[], foods:[] };
  let previousSnapshot = { players:[], foods:[] };
  let snapshotReceivedAt = 0;
  let angle = 0;
  let shownEffects = [];
  let pointerId = null;
  let sendTimer = null;
  let animationId = 0;
  let lastDrawAt = 0;

  function resize() {
    const dpr = 1; // Native CSS resolution is lighter for older phones.
    canvas.width = Math.floor(innerWidth * dpr);
    canvas.height = Math.floor(innerHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener("resize", resize);
  resize();

  document.getElementById("full").addEventListener("click", async () => {
    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
      else await document.exitFullscreen();
    } catch (_) {
      status.textContent = "Fullscreen is not available in this browser";
    }
  });

  document.getElementById("play").addEventListener("click", connect);
  document.getElementById("exit").addEventListener("click", () => {
    stopSending();
    if (socket) socket.close(1000, "Returned to menu");
    else showMenu();
  });

  function showMenu() {
    game.hidden = true;
    menu.hidden = false;
    status.textContent = "Disconnected. Tap Play Online to reconnect.";
  }

  function connect() {
    if (socket && (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)) return;
    const name = document.getElementById("playerName").value.trim() || "Player";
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
      startSending();
    });

    nextSocket.addEventListener("message", event => {
      if (socket !== nextSocket) return;
      try {
        const data = JSON.parse(event.data);
        if (data.type === "welcome") {
          myId = data.id;
          world = data.world || world;
        } else if (data.type === "notice") {
          gameStatus.textContent = data.message || "Game updated";
        } else if (data.type === "state") {
          previousSnapshot = snapshot;
          snapshot = data;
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
      li.textContent = player.name + " — " + player.score;
      playerList.appendChild(li);
    });
  }

  function aimFromScreen(x, y) {
    angle = Math.atan2(y - innerHeight / 2, x - innerWidth / 2);
  }

  canvas.addEventListener("pointerdown", event => {
    if (steer.contains(event.target)) return;
    aimFromScreen(event.clientX, event.clientY);
  });
  canvas.addEventListener("pointermove", event => {
    if (event.pointerType === "mouse" && event.buttons) aimFromScreen(event.clientX, event.clientY);
  });

  steer.addEventListener("pointerdown", event => {
    pointerId = event.pointerId;
    steer.setPointerCapture(pointerId);
    steerAt(event);
    event.preventDefault();
  });
  steer.addEventListener("pointermove", event => {
    if (event.pointerId === pointerId) { steerAt(event); event.preventDefault(); }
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

  function draw(now = 0) {
    animationId = requestAnimationFrame(draw);
    if (game.hidden) return;
    if (now - lastDrawAt < 16) return;
    lastDrawAt = now;

    const renderPlayers = getInterpolatedPlayers(now);
    const me = renderPlayers.find(player => player.id === myId);
    const camX = me ? me.x : world.w / 2;
    const camY = me ? me.y : world.h / 2;
    const baseScale = Math.min(innerWidth / 620, innerHeight / 760, 1.15);
    const playerScale = me && Number.isFinite(me.scale) ? Math.max(1, me.scale) : 1;
    const scale = Math.max(0.16, baseScale / Math.pow(playerScale, 0.45));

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

    for (const food of snapshot.foods || []) {
      if (Math.abs(food.x - camX) > halfViewW + 40 || Math.abs(food.y - camY) > halfViewH + 40) continue;
      ctx.fillStyle = food.color;
      ctx.beginPath(); ctx.arc(food.x, food.y, food.r, 0, Math.PI * 2); ctx.fill();
      if (food.dropped && food.value > 1) {
        ctx.fillStyle = "#fff3a6";
        ctx.font = "bold 11px system-ui";
        ctx.textAlign = "center";
        ctx.fillText("+" + food.value, food.x, food.y - food.r - 7);
      } else if (food.multiplier > 1) {
        ctx.fillStyle = "#fff3a6";
        ctx.font = "bold 10px system-ui";
        ctx.textAlign = "center";
        ctx.fillText("×" + food.multiplier, food.x, food.y - food.r - 7);
      }
    }

    for (const player of renderPlayers) {
      if (Math.abs(player.x - camX) > halfViewW + 200 || Math.abs(player.y - camY) > halfViewH + 200) continue;
      const color = colors[player.skin] || colors.lime;
      const isBoosting = player.boosting || (player.id === myId && boosting);
      const boostPulse = isBoosting ? (0.35 + 0.65 * Math.abs(Math.sin(Date.now() / 42))) : 1;
      const bodyScale = Number.isFinite(player.scale) ? Math.max(1, player.scale) : 1;
      if (player.trail && player.trail.length > 1) {
        // Smooth glossy worm body with bright red ring stripes.
        const points = player.trail;
        const bodyWidth = 27 * bodyScale;
        ctx.save();
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.beginPath();
        points.forEach((point, index) => {
          if (index === 0) ctx.moveTo(point[0], point[1]);
          else ctx.lineTo(point[0], point[1]);
        });
        ctx.strokeStyle = "#153b43";
        ctx.lineWidth = bodyWidth + 7 * bodyScale;
        ctx.shadowColor = "#39d8e8";
        ctx.shadowBlur = 12 * bodyScale;
        ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = "#12aebf";
        ctx.lineWidth = bodyWidth;
        ctx.stroke();
        const cyan = ctx.createLinearGradient(camX - 40, camY - 80, camX + 45, camY + 80);
        cyan.addColorStop(0, "#a2ffff");
        cyan.addColorStop(0.22, "#27d9e8");
        cyan.addColorStop(0.58, "#08aabd");
        cyan.addColorStop(1, "#087487");
        ctx.strokeStyle = cyan;
        ctx.lineWidth = bodyWidth - 2 * bodyScale;
        ctx.stroke();
        ctx.shadowColor = "#ff655f";
        ctx.shadowBlur = 4 * bodyScale;
        ctx.strokeStyle = "#f04449";
        ctx.lineWidth = 10 * bodyScale;
        for (let i = 3; i < points.length - 2; i += 5) {
          const before = points[i - 2], after = points[i + 2];
          const dx = after[0] - before[0], dy = after[1] - before[1];
          const length = Math.hypot(dx, dy) || 1;
          const nx = -dy / length, ny = dx / length;
          ctx.beginPath();
          ctx.moveTo(points[i][0] - nx * bodyWidth * 0.48, points[i][1] - ny * bodyWidth * 0.48);
          ctx.lineTo(points[i][0] + nx * bodyWidth * 0.48, points[i][1] + ny * bodyWidth * 0.48);
          ctx.stroke();
        }
        ctx.shadowBlur = 0;
        ctx.beginPath();
        points.forEach((point, index) => {
          if (index === 0) ctx.moveTo(point[0] - 3 * bodyScale, point[1] - 5 * bodyScale);
          else ctx.lineTo(point[0] - 3 * bodyScale, point[1] - 5 * bodyScale);
        });
        ctx.strokeStyle = "rgba(210,255,255,0.52)";
        ctx.lineWidth = 3 * bodyScale;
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
        for (let spark = 0; spark < 7; spark++) {
          const phase = Date.now() / 75 + spark * 1.7;
          const back = 22 + spark * 8 + Math.abs(Math.sin(phase)) * 13;
          const side = Math.sin(phase * 1.3) * (8 + spark * 2);
          const sx = player.x - Math.cos(player.angle) * back - Math.sin(player.angle) * side;
          const sy = player.y - Math.sin(player.angle) * back + Math.cos(player.angle) * side;
          ctx.globalAlpha = 0.35 + 0.6 * Math.abs(Math.sin(phase));
          ctx.beginPath();
          ctx.arc(sx, sy, (2 + (spark % 3)) * bodyScale, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      // Rounded, shiny cartoon head with two large expressive eyes.
      ctx.save();
      ctx.translate(player.x, player.y);
      ctx.rotate(player.angle);
      const headGradient = ctx.createRadialGradient(-5 * bodyScale, -9 * bodyScale, 2 * bodyScale, 0, 0, 23 * bodyScale);
      headGradient.addColorStop(0, "#baffff");
      headGradient.addColorStop(0.28, "#35e4ef");
      headGradient.addColorStop(0.72, "#0db7ca");
      headGradient.addColorStop(1, "#087d91");
      ctx.shadowColor = "#52eaff";
      ctx.shadowBlur = 13 * bodyScale;
      ctx.fillStyle = "#075d70";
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
    ctx.restore();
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
    if (socket) socket.close();
    if (animationId) cancelAnimationFrame(animationId);
  });
})();
