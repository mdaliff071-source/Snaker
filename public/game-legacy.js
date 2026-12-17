(() => {
  var __defProp = Object.defineProperty;
  var __defProps = Object.defineProperties;
  var __getOwnPropDescs = Object.getOwnPropertyDescriptors;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __getOwnPropSymbols = Object.getOwnPropertySymbols;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __propIsEnum = Object.prototype.propertyIsEnumerable;
  var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
  var __spreadValues = (a, b) => {
    for (var prop in b || (b = {}))
      if (__hasOwnProp.call(b, prop))
        __defNormalProp(a, prop, b[prop]);
    if (__getOwnPropSymbols)
      for (var prop of __getOwnPropSymbols(b)) {
        if (__propIsEnum.call(b, prop))
          __defNormalProp(a, prop, b[prop]);
      }
    return a;
  };
  var __spreadProps = (a, b) => __defProps(a, __getOwnPropDescs(b));
  var __commonJS = (cb, mod) => function __require() {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  };
  var __async = (__this, __arguments, generator) => {
    return new Promise((resolve, reject) => {
      var fulfilled = (value) => {
        try {
          step(generator.next(value));
        } catch (e) {
          reject(e);
        }
      };
      var rejected = (value) => {
        try {
          step(generator.throw(value));
        } catch (e) {
          reject(e);
        }
      };
      var step = (x) => x.done ? resolve(x.value) : Promise.resolve(x.value).then(fulfilled, rejected);
      step((generator = generator.apply(__this, __arguments)).next());
    });
  };
  var require_game = __commonJS({
    "public/game.js"(exports) {
      (() => {
        const $ = (id) => document.getElementById(id), menu = $("menu"), game = $("game"), canvas = $("arena"), ctx = canvas.getContext("2d"), mini = $("minimap"), mctx = mini.getContext("2d");
        const headSprite = new Image(), bodySprite = new Image(), backgroundTile = document.createElement("canvas");
        headSprite.decoding = "async";
        bodySprite.decoding = "async";
        headSprite.onload = () => {
          if (playing) render();
          setStatus("Head PNG loaded");
        };
        bodySprite.onload = () => {
          if (playing) render();
          setStatus("Head and body PNGs loaded");
        };
        headSprite.onerror = () => setStatus("Head PNG decode failed");
        bodySprite.onerror = () => setStatus("Body PNG decode failed");
        headSprite.src = "data:image/png;base64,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";
        bodySprite.src = "data:image/png;base64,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";
        backgroundTile.width = 1280;
        backgroundTile.height = 720;
        {
          const b = backgroundTile.getContext("2d"), g = b.createLinearGradient(0, 0, 1280, 720);
          g.addColorStop(0, "#03082c");
          g.addColorStop(0.5, "#10105a");
          g.addColorStop(1, "#050b35");
          b.fillStyle = g;
          b.fillRect(0, 0, 1280, 720);
          for (const [x, y, r, c] of [[240, 160, 260, "rgba(0,95,255,.48)"], [950, 210, 280, "rgba(0,185,255,.34)"], [650, 560, 260, "rgba(125,0,255,.38)"], [1120, 610, 230, "rgba(0,110,255,.38)"]]) {
            const n = b.createRadialGradient(x, y, 0, x, y, r);
            n.addColorStop(0, c);
            n.addColorStop(1, "rgba(0,0,0,0)");
            b.fillStyle = n;
            b.fillRect(x - r, y - r, r * 2, r * 2);
          }
          let seed = 731;
          const rnd = () => {
            seed = seed * 1664525 + 1013904223 >>> 0;
            return seed / 4294967296;
          };
          for (let i = 0; i < 520; i++) {
            const x = rnd() * 1280, y = rnd() * 720, r = 0.5 + rnd() * 1.8, a = 0.3 + rnd() * 0.7;
            b.fillStyle = `rgba(${rnd() > 0.82 ? 190 : 120},${rnd() > 0.8 ? 180 : 210},255,${a})`;
            b.beginPath();
            b.arc(x, y, r, 0, Math.PI * 2);
            b.fill();
          }
          for (let i = 0; i < 24; i++) {
            const x = rnd() * 1280, y = rnd() * 720, r = 2 + rnd() * 3;
            b.save();
            b.globalAlpha = 0.35 + rnd() * 0.45;
            b.shadowColor = "#69cfff";
            b.shadowBlur = 12;
            b.fillStyle = "#a8eaff";
            b.beginPath();
            b.arc(x, y, r, 0, Math.PI * 2);
            b.fill();
            b.restore();
          }
          b.strokeStyle = "rgba(30,145,255,.56)";
          b.lineWidth = 2;
          b.shadowColor = "#087dff";
          b.shadowBlur = 8;
          b.beginPath();
          for (let x = 0; x <= 1280; x += 80) {
            b.moveTo(x, 0);
            b.lineTo(x, 720);
          }
          for (let y = 0; y <= 720; y += 80) {
            b.moveTo(0, y);
            b.lineTo(1280, y);
          }
          b.stroke();
          b.shadowBlur = 0;
          for (let x = 0; x <= 1280; x += 80) for (let y = 0; y <= 720; y += 80) {
            b.fillStyle = "rgba(65,190,255,.9)";
            b.shadowColor = "#159bff";
            b.shadowBlur = 13;
            b.fillRect(x - 1, y - 1, 3, 3);
          }
          b.shadowBlur = 0;
        }
        let crateModel = null;
        fetch("/crate.obj").then((r) => r.ok ? r.text() : Promise.reject()).then(parseCrateOBJ).catch(() => {
        });
        function parseCrateOBJ(src) {
          const vertices = [], body = [], lid = [];
          let group = "body";
          for (const line of src.split("\n")) {
            const p = line.trim().split(/\s+/);
            if (p[0] === "o") {
              group = p[1] || "body";
            } else if (p[0] === "v") {
              vertices.push(p.slice(1, 4).map(Number));
            } else if (p[0] === "f") {
              (group === "lid" ? lid : body).push(p.slice(1).map((v) => parseInt(v, 10) - 1));
            }
          }
          crateModel = { vertices, body, lid };
        }
        let socket = null, myId = null, zoomLevel = 1, showHitboxes = false, state = { players: [], foods: [], crates: [], world: { w: 33600, h: 33600 } }, angle = 0, playing = false, raf = 0, lastSend = 0, boosting = false, particles = [];
        const nameInput = $("name"), skinInput = $("skin"), joystick = $("joystick"), knob = joystick.querySelector("i"), boostBtn = $("boost");
        const customPanel = $("custom-panel"), stage = $("custom-stage"), target = $("custom-target"), widthInput = $("custom-width"), heightInput = $("custom-height"), rotationInput = $("custom-rotation"), colorInput = $("custom-color");
        const portraitMode = $("custom-portrait"), landscapeMode = $("custom-landscape");
        function setEditorLayout(mode) {
          if (mode !== editorLayout) {
            uiConfigs[editorLayout] = uiConfig;
            editorLayout = mode;
            uiConfig = uiConfigs[mode];
          }
          localStorage.setItem("snaker-editor-layout", mode);
          stage.classList.toggle("preview-landscape", mode === "landscape");
          stage.classList.toggle("preview-portrait", mode === "portrait");
          portraitMode == null ? void 0 : portraitMode.classList.toggle("layout-active", mode === "portrait");
          landscapeMode == null ? void 0 : landscapeMode.classList.toggle("layout-active", mode === "landscape");
          if (customPanel && !customPanel.hidden) {
            buildEditorItems();
            renderEditor();
          }
        }
        const uiNames = { score: "Score", timer: "Multiplier timer", board: "Leaderboard", map: "Minimap", joystick: "Joystick", boost: "Air Boost", keyboard: "Keyboard button", connection: "Connection status", back: "Menu button", save: "Save button", done: "Done button" };
        const defaults = {
          score: { x: 0.5, y: 0.07, width: 132, height: 58, rotation: 0, color: "#ffffff", enabled: true },
          timer: { x: 0.34, y: 0.07, width: 118, height: 58, rotation: 0, color: "#fff2a6", enabled: true },
          board: { x: 0.15, y: 0.13, width: 190, height: 126, rotation: 0, color: "#eaf2ff", enabled: true },
          map: { x: 0.84, y: 0.24, width: 108, height: 108, rotation: 0, color: "#dce8f6", enabled: true },
          joystick: { x: 0.13, y: 0.8, width: 150, height: 150, rotation: 0, color: "#55cfff", enabled: true },
          boost: { x: 0.89, y: 0.82, width: 76, height: 76, rotation: 0, color: "#168bd7", enabled: true },
          keyboard: { x: 0.08, y: 0.38, width: 74, height: 74, rotation: 0, color: "#69cfff", enabled: true },
          connection: { x: 0.5, y: 0.94, width: 100, height: 28, rotation: 0, color: "#d4deed", enabled: true },
          back: { x: 0.91, y: 0.06, width: 100, height: 64, rotation: 0, color: "#ffffff", enabled: true },
          save: { x: 0.27, y: 0.86, width: 110, height: 58, rotation: 0, color: "#9be34d", enabled: true },
          done: { x: 0.73, y: 0.86, width: 110, height: 58, rotation: 0, color: "#9be34d", enabled: true }
        };
        function normalizeUI(raw) {
          var _a, _b, _c, _d;
          const out = __spreadValues(__spreadValues({}, JSON.parse(JSON.stringify(defaults))), raw || {});
          for (const k of Object.keys(out)) {
            const d = defaults[k] || { x: 0.5, y: 0.5, width: 120, height: 54, rotation: 0, color: "#55cfff", enabled: true };
            const old = out[k] || {};
            out[k] = __spreadProps(__spreadValues(__spreadValues({}, d), old), { width: (_b = (_a = old.width) != null ? _a : old.size) != null ? _b : d.width, height: (_d = (_c = old.height) != null ? _c : old.size) != null ? _d : d.height, enabled: old.enabled !== false });
          }
          return out;
        }
        let uiConfigs = { portrait: null, landscape: null }, uiConfig, editorLayout = localStorage.getItem("snaker-editor-layout") === "landscape" ? "landscape" : "portrait";
        try {
          const stored = JSON.parse(localStorage.getItem("snaker-ui-layouts") || "null");
          if (stored) {
            uiConfigs.portrait = normalizeUI(stored.portrait);
            uiConfigs.landscape = normalizeUI(stored.landscape);
          } else {
            const legacy = JSON.parse(localStorage.getItem("snaker-full-ui") || "{}");
            uiConfigs.portrait = normalizeUI(legacy);
            uiConfigs.landscape = normalizeUI(legacy);
          }
        } catch (e) {
        }
        uiConfigs.portrait || (uiConfigs.portrait = normalizeUI(null));
        uiConfigs.landscape || (uiConfigs.landscape = normalizeUI(null));
        uiConfig = uiConfigs[editorLayout];
        let editItems = [];
        let activeEdit = "joystick", dragEdit = null;
        for (const [key, label] of Object.entries(uiNames)) {
          const o = document.createElement("option");
          o.value = key;
          o.textContent = label;
          target.append(o);
        }
        const liveUI = { score: "score-panel", timer: "multiplier-timer", board: "board", map: "minimap-wrap", joystick: "joystick", boost: "boost", keyboard: "snaker-phone-key", connection: "connection", back: "back" };
        function copyVisual(source, clone) {
          const a = getComputedStyle(source);
          for (let i = 0; i < a.length; i++) {
            const p = a[i];
            clone.style.setProperty(p, a.getPropertyValue(p), a.getPropertyPriority(p));
          }
          clone.style.position = "absolute";
          clone.style.right = "auto";
          clone.style.bottom = "auto";
          for (let i = 0; i < source.children.length && i < clone.children.length; i++) copyVisual(source.children[i], clone.children[i]);
        }
        function buildEditorItems() {
          stage.replaceChildren();
          editItems = [];
          for (const key of Object.keys(uiNames)) {
            const cfg = uiConfig[key];
            if (!cfg.enabled) continue;
            let clone;
            if (key === "save" || key === "done") {
              clone = document.createElement("button");
              clone.textContent = key.toUpperCase();
              clone.className = "secondary";
            } else if (key.startsWith("custom-")) {
              clone = document.createElement("button");
              clone.textContent = cfg.label || "BUTTON";
              clone.className = "secondary";
            } else {
              const source = $(liveUI[key]);
              if (!source) continue;
              clone = source.cloneNode(true);
              copyVisual(source, clone);
              clone.removeAttribute("id");
              clone.querySelectorAll("[id]").forEach((n) => n.removeAttribute("id"));
              clone.hidden = false;
              clone.removeAttribute("hidden");
              if (key === "timer") {
                clone.hidden = false;
                clone.style.display = "block";
                clone.innerHTML = "\xD710 BOOST <b>60s</b>";
              }
              if (key === "score") clone.innerHTML = "Score <b>12345</b>";
              if (key === "connection") clone.textContent = "ONLINE";
              if (key === "map") {
                const src = source.querySelector("canvas"), dst = clone.querySelector("canvas");
                if (src && dst) {
                  dst.width = src.width;
                  dst.height = src.height;
                  dst.getContext("2d").drawImage(src, 0, 0);
                }
              }
            }
            clone.classList.add("editor-clone");
            clone.dataset.ui = key;
            clone.style.zIndex = "6";
            clone.style.display = key === "timer" ? "block" : "";
            clone.style.visibility = "visible";
            clone.style.pointerEvents = "auto";
            stage.append(clone);
            editItems.push(clone);
          }
          for (const el of editItems) {
            el.addEventListener("pointerdown", (e) => {
              dragEdit = el.dataset.ui;
              activeEdit = dragEdit;
              target.value = activeEdit;
              el.setPointerCapture(e.pointerId);
              moveEdit(e);
              e.preventDefault();
              renderEditor();
            });
            el.addEventListener("pointermove", (e) => {
              if (dragEdit === el.dataset.ui) moveEdit(e);
            });
            el.addEventListener("pointerup", () => {
              dragEdit = null;
            });
            el.addEventListener("pointercancel", () => {
              dragEdit = null;
            });
            el.addEventListener("click", () => {
              if (el.dataset.ui === "save") saveUI();
              if (el.dataset.ui === "done") closeCustom();
            });
          }
        }
        function applyGameUI() {
          const hud = $("game").querySelector(".hud");
          if (hud) {
            hud.style.position = "static";
            hud.style.display = "contents";
          }
          const map = { score: $("score-panel"), timer: $("multiplier-timer"), board: $("board"), map: $("minimap-wrap"), joystick: $("joystick"), boost: $("boost"), keyboard: $("snaker-phone-key"), connection: $("connection"), back: $("back") };
          for (const [key, el] of Object.entries(map)) {
            if (!el) continue;
            const v = uiConfig[key];
            el.hidden = v.enabled === false;
            if (v.enabled === false) continue;
            el.style.position = "absolute";
            el.style.left = v.x * 100 + "%";
            el.style.top = v.y * 100 + "%";
            el.style.right = "auto";
            el.style.bottom = "auto";
            el.style.width = v.width + "px";
            el.style.height = v.height + "px";
            el.style.boxSizing = "border-box";
            el.style.transform = "translate(-50%,-50%) rotate(" + v.rotation + "deg)";
            el.style.color = v.color;
            if (key === "joystick") {
              el.style.borderColor = v.color;
              el.style.background = v.color + "33";
              knob.style.background = v.color;
            } else if (key === "boost") {
              el.style.borderColor = v.color;
              el.style.background = "radial-gradient(circle at 35% 25%, #ffffff, " + v.color + " 60%, #102b48)";
            }
          }
          const game2 = $("game");
          game2.querySelectorAll(".custom-game-ui").forEach((n) => n.remove());
          for (const [key, v] of Object.entries(uiConfig)) {
            if (!key.startsWith("custom-") || !v.enabled) continue;
            const b = document.createElement("button");
            b.className = "custom-game-ui secondary";
            b.textContent = v.label || "BUTTON";
            b.style.cssText = `position:absolute;left:${v.x * 100}%;top:${v.y * 100}%;right:auto;bottom:auto;width:${v.width}px;height:${v.height}px;transform:translate(-50%,-50%) rotate(${v.rotation}deg);color:${v.color};border:2px solid ${v.color};z-index:20;`;
            game2.append(b);
          }
        }
        function saveUI() {
          uiConfigs[editorLayout] = uiConfig;
          localStorage.setItem("snaker-ui-layouts", JSON.stringify(uiConfigs));
          localStorage.setItem("snaker-full-ui", JSON.stringify(uiConfig));
          applyGameUI();
        }
        function renderEditor() {
          for (const el of editItems) {
            const key = el.dataset.ui, v2 = uiConfig[key];
            el.style.position = "absolute";
            el.style.left = v2.x * 100 + "%";
            el.style.right = "auto";
            el.style.top = v2.y * 100 + "%";
            el.style.bottom = "auto";
            el.style.width = v2.width + "px";
            el.style.height = v2.height + "px";
            el.style.boxSizing = "border-box";
            el.style.transform = "translate(-50%,-50%) rotate(" + v2.rotation + "deg)";
            el.style.color = v2.color;
            if (key === "joystick" || key === "boost") el.style.borderColor = v2.color;
          }
          const v = uiConfig[activeEdit] || uiConfig.joystick;
          widthInput.value = v.width;
          heightInput.value = v.height;
          rotationInput.value = v.rotation;
          colorInput.value = v.color;
        }
        function openCustom() {
          menu.hidden = true;
          game.hidden = true;
          customPanel.hidden = false;
          setEditorLayout(editorLayout);
          buildEditorItems();
          renderEditor();
        }
        function closeCustom() {
          saveUI();
          customPanel.hidden = true;
          menu.hidden = false;
        }
        function refreshEditor() {
          buildEditorItems();
          renderEditor();
        }
        $("custom-open").addEventListener("click", openCustom);
        $("custom-close").addEventListener("click", closeCustom);
        $("custom-save").addEventListener("click", saveUI);
        portraitMode == null ? void 0 : portraitMode.addEventListener("click", () => setEditorLayout("portrait"));
        landscapeMode == null ? void 0 : landscapeMode.addEventListener("click", () => setEditorLayout("landscape"));
        $("custom-add").addEventListener("click", () => {
          var _a;
          const label = (((_a = $("custom-new-name")) == null ? void 0 : _a.value) || "").trim();
          if (label) {
            const key = "custom-" + Date.now().toString(36);
            uiConfig[key] = { x: 0.5, y: 0.5, width: 140, height: 56, rotation: 0, color: "#55cfff", enabled: true, label };
            const o = document.createElement("option");
            o.value = key;
            o.textContent = label;
            target.append(o);
            target.value = key;
            activeEdit = key;
            $("custom-new-name").value = "";
          } else if (uiConfig[activeEdit]) {
            uiConfig[activeEdit].enabled = true;
            uiConfig[activeEdit].x = 0.5;
            uiConfig[activeEdit].y = 0.5;
          }
          refreshEditor();
        });
        $("custom-delete").addEventListener("click", () => {
          uiConfig[activeEdit].enabled = false;
          const next = Object.keys(uiNames).find((k) => uiConfig[k].enabled);
          if (next) {
            activeEdit = next;
            target.value = next;
          }
          refreshEditor();
        });
        $("custom-reset").addEventListener("click", () => {
          uiConfig = normalizeUI(null);
          uiConfigs[editorLayout] = uiConfig;
          activeEdit = "joystick";
          target.value = activeEdit;
          refreshEditor();
          saveUI();
        });
        target.addEventListener("change", () => {
          activeEdit = target.value;
          renderEditor();
        });
        widthInput.addEventListener("input", () => {
          uiConfig[activeEdit].width = Number(widthInput.value);
          renderEditor();
        });
        heightInput.addEventListener("input", () => {
          uiConfig[activeEdit].height = Number(heightInput.value);
          renderEditor();
        });
        rotationInput.addEventListener("input", () => {
          uiConfig[activeEdit].rotation = Number(rotationInput.value);
          renderEditor();
        });
        colorInput.addEventListener("input", () => {
          uiConfig[activeEdit].color = colorInput.value;
          renderEditor();
        });
        function moveEdit(e) {
          const v = uiConfig[dragEdit], r = stage.getBoundingClientRect();
          v.x = Math.max(0.01, Math.min(0.99, (e.clientX - r.left) / r.width));
          v.y = Math.max(0.01, Math.min(0.99, (e.clientY - r.top) / r.height));
          renderEditor();
        }
        applyGameUI();
        nameInput.value = localStorage.getItem("snaker-name") || "";
        function resize() {
          const d = Math.min(devicePixelRatio || 1, 1);
          canvas.width = Math.floor(innerWidth * d);
          canvas.height = Math.floor(innerHeight * d);
          ctx.setTransform(d, 0, 0, d, 0, 0);
        }
        addEventListener("resize", resize);
        resize();
        function setStatus(t) {
          $("status").textContent = t;
        }
        const hiddenSnakes = /* @__PURE__ */ new Set();
        const toolsStyle = document.createElement("style");
        toolsStyle.textContent = `
#snaker-info{display:none;position:absolute;top:62px;left:50%;transform:translateX(-50%);z-index:18;padding:8px 12px;border:1px solid #69cfff;border-radius:10px;background:#071a30eF;color:#eafaff;font:700 12px system-ui;white-space:nowrap}
#snaker-hidebox{display:none;position:absolute;left:50%;top:112px;transform:translateX(-50%);z-index:19;width:min(260px,80vw);max-height:42vh;overflow:auto;padding:12px;border:1px solid #69cfff;border-radius:13px;background:#071a30f2;color:white;font:12px system-ui}
#snaker-hidebox label{display:flex;align-items:center;gap:8px;padding:6px 2px;border-bottom:1px solid #ffffff20}
#snaker-hidebox input{width:17px;height:17px;accent-color:#59d7ff}
#snaker-hidebox button{margin-top:8px;padding:7px 12px;background:#164d76;color:white}
`;
        document.head.append(toolsStyle);
        const phoneKeyInput = document.createElement("input");
        phoneKeyInput.id = "snaker-phone-key";
        phoneKeyInput.type = "text";
        phoneKeyInput.inputMode = "text";
        phoneKeyInput.autocomplete = "off";
        phoneKeyInput.autocapitalize = "characters";
        phoneKeyInput.spellcheck = false;
        phoneKeyInput.maxLength = 1;
        phoneKeyInput.placeholder = "\u2328";
        phoneKeyInput.setAttribute("aria-label", "Open keyboard and type a game command");
        phoneKeyInput.style.cssText = "position:fixed;left:14px;top:50%;transform:translateY(-50%);z-index:30;width:38px;height:38px;box-sizing:border-box;padding:0;text-align:center;border:1px solid #69cfff;border-radius:11px;background:#12385b;color:#eafaff;font:20px system-ui;box-shadow:0 0 12px #159bff66;outline:none";
        game.append(phoneKeyInput);
        applyGameUI();
        phoneKeyInput.addEventListener("input", () => {
          const key = phoneKeyInput.value.trim().toUpperCase();
          phoneKeyInput.value = "";
          if (["C", "S", "K", "A", "E", "M", "N"].includes(key)) runToolKey(key);
        });
        const snakeInfo = document.createElement("div");
        snakeInfo.id = "snaker-info";
        game.append(snakeInfo);
        const snakeHideBox = document.createElement("div");
        snakeHideBox.id = "snaker-hidebox";
        game.append(snakeHideBox);
        function runToolKey(key) {
          if (key === "C") {
            snakeInfo.style.display = "block";
            updateSnakeInfo();
          }
          if (key === "S") {
            snakeInfo.style.display = "none";
          }
          if (key === "K") {
            snakeHideBox.style.display = "block";
            updateHideBox();
          }
          if (key === "A") {
            snakeHideBox.style.display = "none";
          }
          if (key === "E") {
            showHitboxes = !showHitboxes;
          }
          if (key === "M") {
            zoomLevel = Math.min(3, zoomLevel * 1.15);
          }
          if (key === "N") {
            zoomLevel = Math.max(0.45, zoomLevel / 1.15);
          }
        }
        function updateSnakeInfo() {
          const me = state.players.find((p) => p.id === myId);
          const count = state.players.length;
          snakeInfo.textContent = me ? "My snake: " + me.name + " | Position: " + Math.round(me.x) + ", " + Math.round(me.y) + " | Total snakes: " + count : "Total snakes: " + count + " | Waiting for my snake\u2026";
        }
        function updateHideBox() {
          snakeHideBox.replaceChildren();
          const heading = document.createElement("b");
          heading.textContent = "HIDE SNAKES";
          snakeHideBox.append(heading);
          const others = state.players.filter((p) => p.id !== myId);
          if (!others.length) {
            const empty = document.createElement("p");
            empty.textContent = "No other snakes right now.";
            snakeHideBox.append(empty);
          }
          for (const p of others) {
            const label = document.createElement("label"), check = document.createElement("input");
            check.type = "checkbox";
            check.checked = hiddenSnakes.has(p.id);
            check.addEventListener("change", () => {
              if (check.checked) hiddenSnakes.add(p.id);
              else hiddenSnakes.delete(p.id);
            });
            const name = document.createElement("span");
            name.textContent = p.name + " (hide)";
            label.append(check, name);
            snakeHideBox.append(label);
          }
        }
        $("fullscreen").onclick = () => __async(exports, null, function* () {
          try {
            if (!document.fullscreenElement) yield document.documentElement.requestFullscreen();
            else yield document.exitFullscreen();
          } catch (e) {
            setStatus("Fullscreen is not supported by this browser.");
          }
        });
        document.addEventListener("fullscreenchange", () => {
          $("fullscreen").textContent = document.fullscreenElement ? "\u2715 EXIT FULLSCREEN" : "\u26F6 FULLSCREEN";
        });
        $("play").onclick = () => {
          if (playing) return;
          const name = (nameInput.value.trim() || "Player").slice(0, 16);
          localStorage.setItem("snaker-name", name);
          const scheme = location.protocol === "https:" ? "wss" : "ws";
          socket = new WebSocket(scheme + "://" + location.host + "/ws?name=" + encodeURIComponent(name) + "&skin=" + encodeURIComponent(skinInput.value));
          setStatus("Connecting\u2026");
          socket.onopen = () => {
            playing = true;
            menu.hidden = true;
            game.hidden = false;
            $("connection").textContent = "Online";
            loop();
          };
          socket.onmessage = (e) => {
            let m;
            try {
              m = JSON.parse(e.data);
            } catch (e2) {
              return;
            }
            if (m.type === "gameover") {
              playing = false;
              if (raf) cancelAnimationFrame(raf);
              setStatus("Game over: snake collision.");
              socket.close();
              return;
            }
            if (m.type === "welcome") myId = m.id;
            if (m.type === "state") {
              state = m;
              const me = (state.visiblePlayers || state.players).find((p) => p.id === myId);
              $("score").textContent = (me == null ? void 0 : me.score) || 0;
              updateMultiplierTimer();
              drawBoard();
            }
          };
          socket.onerror = () => setStatus("Connection failed. Try again.");
          socket.onclose = () => {
            playing = false;
            game.hidden = true;
            menu.hidden = false;
            if (!$("status").textContent.startsWith("Game over")) setStatus("Disconnected. Tap Play Online.");
          };
        };
        $("back").onclick = () => {
          if (socket) socket.close(1e3, "Menu");
        };
        function drawBoard() {
          const list = $("players");
          list.replaceChildren();
          if (snakeHideBox.style.display === "block") updateHideBox();
          if (snakeInfo.style.display === "block") updateSnakeInfo();
          [...state.players].sort((a, b) => b.score - a.score).slice(0, 8).forEach((p) => {
            const li = document.createElement("li");
            li.textContent = p.name + " \u2014 " + p.score;
            list.append(li);
          });
        }
        function pointerAngle(x, y) {
          if (!state.players.find((p) => p.id === myId)) return;
          angle = Math.atan2(y - innerHeight / 2, x - innerWidth / 2);
        }
        canvas.addEventListener("pointermove", (e) => {
          if (e.pointerType === "mouse" || e.buttons) pointerAngle(e.clientX, e.clientY);
        });
        let joyId = null;
        joystick.addEventListener("pointerdown", (e) => {
          joyId = e.pointerId;
          joystick.setPointerCapture(joyId);
          moveJoy(e);
        });
        joystick.addEventListener("pointermove", (e) => {
          if (e.pointerId === joyId) moveJoy(e);
        });
        function moveJoy(e) {
          const r = joystick.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2), len = Math.hypot(dx, dy), max = r.width * 0.34, k = len > max ? max / len : 1;
          knob.style.transform = "translate(" + dx * k + "px," + dy * k + "px)";
          angle = Math.atan2(dy, dx);
        }
        function endJoy() {
          joyId = null;
          knob.style.transform = "translate(0,0)";
        }
        joystick.addEventListener("pointerup", endJoy);
        joystick.addEventListener("pointercancel", endJoy);
        function setBoost(on) {
          boosting = on;
          boostBtn.classList.toggle("active", on);
        }
        boostBtn.addEventListener("pointerdown", (e) => {
          e.preventDefault();
          boostBtn.setPointerCapture(e.pointerId);
          setBoost(true);
        });
        ["pointerup", "pointercancel", "lostpointercapture"].forEach((ev) => boostBtn.addEventListener(ev, () => setBoost(false)));
        addEventListener("keydown", (e) => {
          if (playing && e.target !== phoneKeyInput && ["c", "s", "k", "a"].includes(e.key.toLowerCase())) {
            runToolKey(e.key.toUpperCase());
            return;
          }
          if (playing && e.target !== phoneKeyInput && e.key.toLowerCase() === "e") {
            showHitboxes = !showHitboxes;
            return;
          }
          if (playing && e.target !== phoneKeyInput && e.key.toLowerCase() === "m") {
            zoomLevel = Math.min(3, zoomLevel * 1.15);
            return;
          }
          if (playing && e.target !== phoneKeyInput && e.key.toLowerCase() === "n") {
            zoomLevel = Math.max(0.45, zoomLevel / 1.15);
            return;
          }
          const map = { ArrowUp: -Math.PI / 2, w: -Math.PI / 2, ArrowDown: Math.PI / 2, s: Math.PI / 2, ArrowLeft: Math.PI, a: Math.PI, ArrowRight: 0, d: 0 };
          if (map[e.key] !== void 0) angle = map[e.key];
          if (e.code === "Space") setBoost(true);
        });
        addEventListener("keyup", (e) => {
          if (e.code === "Space") setBoost(false);
        });
        let lastFrame = 0;
        function loop(t = 0) {
          if (!playing) return;
          raf = requestAnimationFrame(loop);
          if ((socket == null ? void 0 : socket.readyState) === 1 && t - lastSend > 50) {
            socket.send(JSON.stringify({ angle, boost: boosting }));
            lastSend = t;
          }
          if (t - lastFrame >= 1e3 / 30) {
            lastFrame = t;
            render();
          }
        }
        function burst(p) {
          for (let i = 0; i < 3; i++) {
            const a = p.angle + Math.PI + (Math.random() - 0.5) * 0.55, life = 0.22 + Math.random() * 0.16;
            particles.push({ x: p.x - Math.cos(p.angle) * 20, y: p.y - Math.sin(p.angle) * 20, vx: Math.cos(a) * (75 + Math.random() * 55), vy: Math.sin(a) * (75 + Math.random() * 55), life, max: 0.38, color: Math.random() < 0.5 ? "#83ffe5" : "#27cbbd", r: 1.5 + Math.random() * 1.5 });
          }
        }
        let lastParticle = 0;
        function drawBoostGas(p, now) {
          if (!p.boosting && !(p.id === myId && boosting)) return;
          const phase = now / 48;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.angle - Math.PI / 2);
          ctx.translate(0, -17);
          ctx.globalCompositeOperation = "lighter";
          for (let i = 0; i < 3; i++) {
            const spread = (i - 1) * 11, wave = Math.sin(phase + i * 1.7), height = 24 + Math.abs(wave) * 12;
            ctx.save();
            ctx.translate(spread, 0);
            ctx.globalAlpha = 0.48 + 0.22 * Math.abs(wave);
            const grad = ctx.createLinearGradient(0, -height, 0, 2);
            grad.addColorStop(0, "rgba(115,255,230,0)");
            grad.addColorStop(0.35, "#a5fff0");
            grad.addColorStop(0.72, "#35e5c5");
            grad.addColorStop(1, "#0c9bba");
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.moveTo(-5, 2);
            ctx.bezierCurveTo(-12 + wave * 3, -height * 0.35, 7 + wave * 4, -height * 0.65, wave * 3, -height);
            ctx.bezierCurveTo(12 - wave * 2, -height * 0.55, 9 + wave * 2, -height * 0.18, 5, 2);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
          }
          ctx.restore();
        }
        function drawCrate3D(box) {
          if (!crateModel) return;
          const now = performance.now(), age = box.openedAt ? Math.max(0, (Date.now() - box.openedAt) / 1e3) : 0, opening = Math.max(0, Math.min(1, age / 0.55)), yaw = now * 75e-5 + String(box.id || "").length * 0.31, lidAngle = opening * 1.18, ca = Math.cos(yaw), sa = Math.sin(yaw), scale = 12;
          function project(index, isLid) {
            let [x, y, z] = crateModel.vertices[index];
            if (isLid) {
              const hy = -1.625, hz = 1, dy = y - hy, dz = z - hz;
              y = hy + dy * Math.cos(lidAngle) - dz * Math.sin(lidAngle);
              z = hz + dy * Math.sin(lidAngle) + dz * Math.cos(lidAngle);
            }
            const rx = x * ca - y * sa, ry = x * sa + y * ca;
            return { x: (rx - ry) * 0.7071 * scale, y: ((rx + ry) * 0.34 - z * 0.88) * scale, depth: (rx + ry) * 0.5 + z * 0.08 };
          }
          const faces = [];
          for (const [group, isLid] of [[crateModel.body, false], [crateModel.lid, true]]) for (const f of group) {
            const pts = f.map((i) => project(i, isLid));
            faces.push({ pts, depth: pts.reduce((s, p) => s + p.depth, 0) / pts.length, isLid });
          }
          faces.sort((a, b) => a.depth - b.depth);
          ctx.save();
          ctx.translate(box.x, box.y);
          for (const face of faces) {
            ctx.beginPath();
            ctx.moveTo(face.pts[0].x, face.pts[0].y);
            for (let i = 1; i < face.pts.length; i++) ctx.lineTo(face.pts[i].x, face.pts[i].y);
            ctx.closePath();
            ctx.fillStyle = face.isLid ? "#c58a4b" : face.depth > 0 ? "#75401f" : "#a96a32";
            ctx.strokeStyle = face.isLid ? "#f7c77d" : "#e0a45d";
            ctx.lineWidth = 1.8;
            ctx.fill();
            ctx.stroke();
          }
          if (box.openedAt) {
            ctx.globalCompositeOperation = "lighter";
            for (let k = 0; k < 9; k++) {
              const a = now / 170 + k * Math.PI * 2 / 9;
              ctx.fillStyle = k % 2 ? "#fff0a1" : "#ffca55";
              ctx.globalAlpha = 0.8;
              ctx.beginPath();
              ctx.arc(Math.cos(a) * 34, Math.sin(a) * 25 - 22, 3.2, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.globalAlpha = 1;
          }
          ctx.restore();
        }
        const tintedCache = /* @__PURE__ */ new Map();
        function tintedSprite(img, color) {
          if (!img.complete || !img.naturalWidth) return null;
          const key = img.src + "|" + color;
          if (tintedCache.has(key)) return tintedCache.get(key);
          const c = document.createElement("canvas");
          c.width = img.naturalWidth;
          c.height = img.naturalHeight;
          const x = c.getContext("2d");
          x.drawImage(img, 0, 0);
          x.globalCompositeOperation = "source-in";
          x.fillStyle = color;
          x.fillRect(0, 0, c.width, c.height);
          x.globalCompositeOperation = "multiply";
          x.globalAlpha = 0.55;
          x.drawImage(img, 0, 0);
          x.globalAlpha = 1;
          x.globalCompositeOperation = "source-atop";
          const shine = x.createLinearGradient(0, 0, c.width, c.height);
          shine.addColorStop(0, "rgba(255,255,255,.25)");
          shine.addColorStop(0.48, "rgba(255,255,255,0)");
          shine.addColorStop(1, "rgba(0,0,0,.16)");
          x.fillStyle = shine;
          x.fillRect(0, 0, c.width, c.height);
          tintedCache.set(key, c);
          return c;
        }
        function snakeGrowth(score) {
          return Math.min(2.5, 1 + Math.log1p(Math.max(0, score || 0)) / Math.log(1e3) * 0.6);
        }
        function updateMultiplierTimer() {
          const me = state.players.find((p) => p.id === myId);
          const el = $("multiplier-timer");
          if (!el) return;
          const left = ((me == null ? void 0 : me.multiplierUntil) || 0) - Date.now();
          if (left > 0) {
            el.hidden = false;
            el.innerHTML = "\xD7" + ((me == null ? void 0 : me.multiplierValue) || 10) + " BOOST <b>" + Math.ceil(left / 1e3) + "s</b>";
          } else {
            el.hidden = true;
          }
        }
        function render() {
          updateMultiplierTimer();
          const w = innerWidth, h = innerHeight, me = state.players.find((p) => p.id === myId);
          if (snakeInfo.style.display === "block") updateSnakeInfo();
          ctx.clearRect(0, 0, w, h);
          ctx.fillStyle = "#06132c";
          ctx.fillRect(0, 0, w, h);
          const baseScale = Math.min(w / 950, h / 650), playerGrowth = snakeGrowth((me == null ? void 0 : me.score) || 0), scale = baseScale * zoomLevel / Math.sqrt(playerGrowth), camX = (me == null ? void 0 : me.x) || state.world.w / 2, camY = (me == null ? void 0 : me.y) || state.world.h / 2;
          ctx.save();
          ctx.translate(w / 2 - camX * scale, h / 2 - camY * scale);
          ctx.scale(scale, scale);
          const viewLeft = camX - w / (2 * scale) - 80, viewRight = camX + w / (2 * scale) + 80, viewTop = camY - h / (2 * scale) - 80, viewBottom = camY + h / (2 * scale) + 80;
          const tile = 1280 * scale;
          for (let bx = Math.floor(viewLeft / 1280) * 1280; bx < viewRight; bx += 1280) for (let by = Math.floor(viewTop / 720) * 720; by < viewBottom; by += 720) ctx.drawImage(backgroundTile, bx, by, 1280, 720);
          for (const box of state.crates || []) {
            if (box.x < viewLeft - 100 || box.x > viewRight + 100 || box.y < viewTop - 100 || box.y > viewBottom + 100) continue;
            drawCrate3D(box);
          }
          for (const drop of state.magnetDrops || []) {
            if (drop.x < viewLeft || drop.x > viewRight || drop.y < viewTop || drop.y > viewBottom) continue;
            ctx.save();
            ctx.fillStyle = "#082e55";
            ctx.strokeStyle = "#54d7ff";
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.arc(drop.x, drop.y, 17, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.strokeStyle = "#b8f5ff";
            ctx.lineWidth = 5;
            ctx.lineCap = "round";
            ctx.beginPath();
            ctx.arc(drop.x, drop.y, 8, Math.PI * 0.12, Math.PI * 0.88);
            ctx.stroke();
            ctx.fillStyle = "#b8f5ff";
            ctx.fillRect(drop.x - 10, drop.y + 5, 5, 7);
            ctx.fillRect(drop.x + 5, drop.y + 5, 5, 7);
            ctx.restore();
          }
          for (const f of state.foods || []) {
            if (f.x < viewLeft || f.x > viewRight || f.y < viewTop || f.y > viewBottom) continue;
            const r = f.r || 6;
            ctx.save();
            if (f.special) {
              ctx.strokeStyle = "#fff4a3";
              ctx.lineWidth = 4;
              ctx.beginPath();
              ctx.arc(f.x, f.y, r + 8, 0, Math.PI * 2);
              ctx.stroke();
              ctx.fillStyle = "#ffe45c";
              ctx.beginPath();
              ctx.arc(f.x, f.y, r, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = "#5b3500";
              ctx.font = "bold 9px system-ui";
              ctx.textAlign = "center";
              ctx.fillText("\u2605", f.x, f.y + 3);
              ctx.restore();
              ctx.fillStyle = "#fff3a6";
              ctx.font = "bold 14px system-ui";
              ctx.textAlign = "center";
              ctx.fillText("20,000,000", f.x, f.y - r - 15);
              continue;
            }
            ctx.strokeStyle = f.color;
            ctx.lineWidth = Math.max(3, r * 0.62);
            ctx.beginPath();
            ctx.arc(f.x, f.y, r * 0.72, 0, Math.PI * 2);
            ctx.stroke();
            ctx.fillStyle = "#11162d";
            ctx.beginPath();
            ctx.arc(f.x, f.y, Math.max(1.5, r * 0.28), 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = "rgba(255,255,255,.9)";
            ctx.beginPath();
            ctx.arc(f.x - r * 0.28, f.y - r * 0.42, Math.max(1, r * 0.12), 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
            if (f.value > 0) {
              ctx.fillStyle = "#fff3a6";
              ctx.font = "bold 10px system-ui";
              ctx.textAlign = "center";
              ctx.fillText(String(f.value), f.x, f.y - r - 7);
            } else if (f.multiplier > 1) {
              ctx.fillStyle = "#fff3a6";
              ctx.font = "bold 10px system-ui";
              ctx.textAlign = "center";
              ctx.fillText("\xD7" + f.multiplier, f.x, f.y - r - 7);
            }
          }
          for (const p of state.visiblePlayers || state.players || []) {
            if (hiddenSnakes.has(p.id)) continue;
            const trail = p.trail || [], growth = snakeGrowth(p.score);
            const tintedBody = tintedSprite(bodySprite, p.skin);
            for (let i = trail.length - 1; i >= 0; i -= 3) {
              const pt = trail[i], r = 15 * growth;
              if (tintedBody) {
                ctx.drawImage(tintedBody, pt[0] - r * 1.5, pt[1] - r * 1.5, r * 3, r * 3);
              } else {
                ctx.fillStyle = p.skin;
                ctx.beginPath();
                ctx.arc(pt[0], pt[1], 9 * growth, 0, Math.PI * 2);
                ctx.fill();
              }
            }
            drawBoostGas(p, performance.now());
            ctx.save();
            const halo = ctx.createRadialGradient(p.x, p.y, 5, p.x, p.y, 58 * growth);
            halo.addColorStop(0, p.skin + "88");
            halo.addColorStop(0.48, p.skin + "30");
            halo.addColorStop(1, p.skin + "00");
            ctx.fillStyle = halo;
            ctx.beginPath();
            ctx.arc(p.x, p.y, 58 * growth, 0, Math.PI * 2);
            ctx.fill();
            ctx.translate(p.x, p.y);
            ctx.rotate((p.angle || 0) + Math.PI / 2);
            ctx.scale(growth, growth);
            const tintedHead = tintedSprite(headSprite, p.skin);
            if (tintedHead) {
              ctx.shadowColor = p.skin;
              ctx.shadowBlur = 9;
              ctx.drawImage(tintedHead, -36, -36, 72, 72);
              ctx.shadowBlur = 0;
            } else {
              ctx.fillStyle = p.skin;
              ctx.beginPath();
              ctx.arc(0, 0, 13, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.restore();
            ctx.fillStyle = "white";
            ctx.font = `bold ${16 * growth}px system-ui`;
            ctx.textAlign = "center";
            ctx.fillText(p.name, p.x, p.y - 25 * growth);
            if (p.id === myId && boosting && performance.now() - lastParticle > 60) {
              burst(p);
              lastParticle = performance.now();
            }
          }
          if (showHitboxes) {
            ctx.save();
            ctx.lineCap = "round";
            ctx.lineJoin = "round";
            for (const p of state.visiblePlayers || state.players || []) {
              const trail = p.trail || [];
              ctx.strokeStyle = p.id === myId ? "#6aff8b" : "#ff6262";
              ctx.fillStyle = p.id === myId ? "rgba(80,255,130,.12)" : "rgba(255,70,70,.10)";
              ctx.lineWidth = 110;
              if (trail.length > 1) {
                ctx.beginPath();
                ctx.moveTo(trail[0][0], trail[0][1]);
                for (let i = 1; i < trail.length; i++) ctx.lineTo(trail[i][0], trail[i][1]);
                ctx.stroke();
              }
              ctx.beginPath();
              ctx.arc(p.x, p.y, 32, 0, Math.PI * 2);
              ctx.fill();
              ctx.lineWidth = 3;
              ctx.stroke();
              ctx.beginPath();
              ctx.arc(p.x, p.y, 32, 0, Math.PI * 2);
              ctx.stroke();
            }
            ctx.restore();
          }
          const dt = 1 / 30;
          for (let i = particles.length - 1; i >= 0; i--) {
            const q = particles[i];
            q.life -= dt;
            q.x += q.vx * dt;
            q.y += q.vy * dt;
            q.vx *= 0.96;
            q.vy *= 0.96;
            if (q.life <= 0) {
              particles.splice(i, 1);
              continue;
            }
            ctx.globalAlpha = Math.max(0, q.life / q.max);
            ctx.fillStyle = q.color;
            ctx.beginPath();
            ctx.arc(q.x, q.y, q.r, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.globalAlpha = 1;
          ctx.restore();
          drawMiniMap(me);
        }
        function drawMiniMap(me) {
          var _a;
          const c = mini.width, mid = c / 2, r = c / 2 - 5, W = state.world.w, H = state.world.h, px = (x) => mid + (x - W / 2) / (W / 2) * r, py = (y) => mid + (y - H / 2) / (H / 2) * r;
          mctx.clearRect(0, 0, c, c);
          mctx.fillStyle = "#0b1728";
          mctx.beginPath();
          mctx.arc(mid, mid, r, 0, Math.PI * 2);
          mctx.fill();
          mctx.save();
          mctx.beginPath();
          mctx.arc(mid, mid, r, 0, Math.PI * 2);
          mctx.clip();
          const local = (state.visiblePlayers || []).find((p) => p.id === myId);
          if ((_a = local == null ? void 0 : local.trail) == null ? void 0 : _a.length) {
            mctx.strokeStyle = local.skin;
            mctx.lineWidth = 3;
            mctx.lineCap = "round";
            mctx.lineJoin = "round";
            mctx.beginPath();
            local.trail.forEach((pt, i) => i ? mctx.lineTo(px(pt[0]), py(pt[1])) : mctx.moveTo(px(pt[0]), py(pt[1])));
            mctx.stroke();
            for (let i = local.trail.length - 1; i >= 0; i -= 5) {
              const pt = local.trail[i], x = px(pt[0]), y = py(pt[1]);
              const miniBody = tintedSprite(bodySprite, local.skin);
              if (miniBody) mctx.drawImage(miniBody, x - 2.5, y - 2.5, 5, 5);
              else {
                mctx.fillStyle = local.skin;
                mctx.beginPath();
                mctx.arc(x, y, 2, 0, Math.PI * 2);
                mctx.fill();
              }
            }
          }
          for (const drop of state.magnetDrops || []) {
            const x = px(drop.x), y = py(drop.y);
            mctx.fillStyle = "#37c9ff";
            mctx.beginPath();
            mctx.arc(x, y, 2.5, 0, Math.PI * 2);
            mctx.fill();
          }
          for (const box of state.crates || []) {
            const x = px(box.x), y = py(box.y);
            mctx.save();
            mctx.fillStyle = box.openedAt ? "#ffdc72" : "#ff9d32";
            mctx.strokeStyle = "#fff1b5";
            mctx.lineWidth = 1.5;
            mctx.shadowColor = "#ffb13b";
            mctx.shadowBlur = 7;
            mctx.fillRect(x - 4, y - 4, 8, 8);
            mctx.strokeRect(x - 4, y - 4, 8, 8);
            mctx.restore();
          }
          for (const p of state.players || []) {
            if (p.id === myId || hiddenSnakes.has(p.id)) continue;
            const x = px(p.x), y = py(p.y);
            mctx.fillStyle = p.skin;
            mctx.beginPath();
            mctx.arc(x, y, 2.5, 0, Math.PI * 2);
            mctx.fill();
          }
          const head = me || local;
          if (head) {
            const x = px(head.x), y = py(head.y);
            {
              mctx.fillStyle = "#fff";
              mctx.beginPath();
              mctx.arc(x, y, 4, 0, Math.PI * 2);
              mctx.fill();
            }
            mctx.strokeStyle = "#9be34d";
            mctx.lineWidth = 1.5;
            mctx.beginPath();
            mctx.arc(x, y, 7, 0, Math.PI * 2);
            mctx.stroke();
          }
          mctx.restore();
          mctx.strokeStyle = "#7187a8";
          mctx.lineWidth = 2;
          mctx.beginPath();
          mctx.arc(mid, mid, r, 0, Math.PI * 2);
          mctx.stroke();
        }
        function stop() {
          playing = false;
          if (raf) cancelAnimationFrame(raf);
          if (socket) socket.close();
        }
        addEventListener("pagehide", stop);
      })();
    }
  });
  require_game();
})();
