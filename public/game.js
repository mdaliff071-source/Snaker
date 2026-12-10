(() => {
  const menu = document.getElementById("menu");
  const game = document.getElementById("game");
  const canvas = document.getElementById("world");
  const ctx = canvas.getContext("2d");
  const status = document.getElementById("status");
  const accountStatus = document.getElementById("accountStatus");
  let authTicket = null;
  let signedInAccount = null;
  let firebaseAuth = null;
  let lastFirebaseUid = null;
  let firebaseSignInBusy = false;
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
  const wormSegment = new Image();
  wormSegment.src = "data:image/png;base64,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";
  const colors = {
    lime:"#9be34d", cyan:"#52d9ef", violet:"#a78bfa",
    orange:"#ff9b4a", pink:"#ff78b7", gold:"#ffd45a"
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

  async function completeFirebaseSignIn(user) {
    if (!user || (lastFirebaseUid === user.uid && authTicket)) return;
    lastFirebaseUid = user.uid;
    accountStatus.textContent = "Checking your Firebase account...";
    try {
      const idToken = await user.getIdToken();
      const result = await fetch("/api/auth/firebase", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken })
      });
      const data = await result.json();
      if (!result.ok || !data.ticket) throw new Error(data.error || "Firebase sign-in failed");
      authTicket = data.ticket;
      signedInAccount = data.account;
      document.getElementById("playerName").value = data.account.name || "Player";
      document.getElementById("skin").value = data.account.skin || "lime";
      accountStatus.textContent = "Signed in · Best score: " + (data.account.bestScore || 0) +
        " · Name, skin and best score save to Firebase-linked profile.";
    } catch (error) {
      lastFirebaseUid = null;
      accountStatus.textContent = error.message || "Sign-in failed. Please try again.";
    }
  }

  const firebaseButton = document.getElementById("firebaseSignIn");
  if (window.firebase && window.SNAKER_FIREBASE_CONFIG &&
      window.SNAKER_FIREBASE_CONFIG.apiKey && window.SNAKER_FIREBASE_CONFIG.projectId) {
    try {
      if (!firebase.apps.length) firebase.initializeApp(window.SNAKER_FIREBASE_CONFIG);
      firebaseAuth = firebase.auth();
      const googleProvider = new firebase.auth.GoogleAuthProvider();
      googleProvider.setCustomParameters({ prompt: "select_account" });

      firebaseButton.addEventListener("click", async () => {
        if (firebaseSignInBusy) return;
        firebaseSignInBusy = true;
        accountStatus.textContent = "Opening Google sign-in...";
        try {
          await firebaseAuth.signInWithRedirect(googleProvider);
        } catch (error) {
          firebaseSignInBusy = false;
          accountStatus.textContent = error.message || "Could not open Google sign-in.";
        }
      });

      firebaseAuth.getRedirectResult().catch(error => {
        accountStatus.textContent = error.message || "Google sign-in did not finish.";
      });
      firebaseAuth.onAuthStateChanged(user => {
        if (user) {
          firebaseSignInBusy = false;
          completeFirebaseSignIn(user);
        } else {
          authTicket = null;
          signedInAccount = null;
          lastFirebaseUid = null;
        }
      });
    } catch (error) {
      accountStatus.textContent = "Firebase setup error. Check your Firebase web app settings.";
    }
  } else {
    firebaseButton.disabled = true;
    firebaseButton.textContent = "Firebase setup needed";
    accountStatus.textContent = "Add your Firebase web app settings in Cloudflare Worker variables first.";
  }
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
      encodeURIComponent(name) + "&skin=" + encodeURIComponent(skin) +
      (authTicket ? "&ticket=" + encodeURIComponent(authTicket) : "");

    status.textContent = "Connecting to the arena...";
    const nextSocket = new WebSocket(url);
    socket = nextSocket;

    nextSocket.addEventListener("open", () => {
      if (socket !== nextSocket) return;
      menu.hidden = true;
      game.hidden = false;
      if (authTicket) {
        authTicket = null;
        gameStatus.textContent = "Signed in · progress saving";
      } else if (!signedInAccount) {
        gameStatus.textContent = "Guest game · progress not saved";
      }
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

  function drawDeathEffects(now) {
    for (const effect of deathEffects) {
      const duration = Math.max(1, effect.until - effect.createdAt);
      const progress = Math.max(0, Math.min(1, (Date.now() - effect.createdAt) / duration));
      if (progress >= 1) continue;
      const alpha = 1 - progress;
      const size = Math.max(1, Number(effect.scale) || 1);
      const color = colors[effect.skin] || colors.lime;
      const points = effect.trail || [[effect.x, effect.y]];
      const stride = Math.max(1, Math.floor(points.length / 36));

      // The body flashes, contracts, then bursts into glowing food-like particles.
      ctx.save();
      ctx.globalAlpha = alpha * 0.72;
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(2, 23 * size * (1 - progress * 0.72));
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      for (let i = points.length - 1; i >= 0; i--) {
        const p = points[i];
        if (i === points.length - 1) ctx.moveTo(p[0], p[1]);
        else ctx.lineTo(p[0], p[1]);
      }
      ctx.stroke();

      for (let i = 0; i < points.length; i += stride) {
        const p = points[i];
        for (let particle = 0; particle < 3; particle++) {
          const seed = i * 2.399 + particle * 2.094;
          const travel = (18 + particle * 9 + (i % 5) * 3) * size * progress;
          const px = p[0] + Math.cos(seed) * travel;
          const py = p[1] + Math.sin(seed) * travel;
          const particleRadius = Math.max(1.5, (3 + particle) * size * (1 - progress * 0.45));
          ctx.globalAlpha = alpha * (0.8 - particle * 0.12);
          ctx.fillStyle = particle === 0 ? "#fff2a8" : color;
          ctx.beginPath();
          ctx.arc(px, py, particleRadius, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.globalAlpha = alpha * 0.7;
      ctx.strokeStyle = "#fff2a8";
      ctx.lineWidth = Math.max(2, 5 * size * (1 - progress));
      ctx.beginPath();
      ctx.arc(effect.x, effect.y, (12 + 105 * progress) * size, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  function draw(now = 0) {
    animationId = requestAnimationFrame(draw);
    if (game.hidden) return;
    if (now - lastDrawAt < 16) return;
    lastDrawAt = now;

    const renderPlayers = getInterpolatedPlayers(now);
    drawMinimap(renderPlayers);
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

    drawDeathEffects(now);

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
        const bodyGradient = ctx.createLinearGradient(0, -bodyWidth / 2, 0, bodyWidth / 2);
        bodyGradient.addColorStop(0, "#baffff");
        bodyGradient.addColorStop(0.28, "#35e4ef");
        bodyGradient.addColorStop(0.72, "#0db7ca");
        bodyGradient.addColorStop(1, "#087d91");
        ctx.lineWidth = bodyWidth;
        ctx.strokeStyle = bodyGradient;
        ctx.stroke();
        // Overlapping PNG texture stamps add color detail without a segmented/pakora silhouette.
        if (wormSegment.complete && wormSegment.naturalWidth) {
          const step = 2;
          const stampLength = 42 * bodyScale;
          const stampWidth = 23 * bodyScale;
          for (let i = points.length - 2; i >= 1; i -= step) {
            const p = points[i];
            const before = points[Math.min(points.length - 1, i + 2)];
            const after = points[Math.max(0, i - 2)];
            const tangent = Math.atan2(after[1] - before[1], after[0] - before[0]);
            ctx.save();
            ctx.translate(p[0], p[1]);
            ctx.rotate(tangent);
            ctx.drawImage(wormSegment, -stampLength / 2, -stampWidth / 2, stampLength, stampWidth);
            ctx.restore();
          }
        }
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
        for (let spark = 0; spark < 7; spark++) {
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
