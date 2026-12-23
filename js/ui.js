/* Iron Tower Tycoon - Complete HUD, Joystick, Minimap, Shop, Daily, Spin, Settings, Owner AdMob Panel, Tutorial, Photo Mode */
window.UI = (function () {
  const $ = (id) => document.getElementById(id);
  let joyInput = { x: 0, y: 0 };
  let joyTouchId = null;
  let activeModal = null;
  let contextCallback = null;
  let adTimerHandle = null;

  function shortNum(n) {
    n = Math.floor(n || 0);
    if (n >= 1000000) return (n / 1000000).toFixed(2) + "M";
    if (n >= 1000) return (n / 1000).toFixed(1) + "K";
    return n.toLocaleString();
  }

  function applyLanguage() {
    const t = window.t;
    $("titleHeading").textContent = t("gameTitle");
    $("titleSub").textContent = t("gameSub");
    $("btnPlayGame").textContent = (window.GAME_STATE && window.GAME_STATE.piecesBuilt > 0) ? t("continueGame") : t("play");
    $("offTitle").textContent = t("offlineTitle");
    $("offSub").textContent = t("offlineSub");
    $("btnRetryNet").textContent = t("retry");
    $("bannerTxt").textContent = t("bannerLabel");
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      el.textContent = t(el.getAttribute("data-i18n"));
    });
    const lang = window.GAME_STATE.settings.lang || "en";
    $("langEnBtn").classList.toggle("active", lang === "en");
    $("langHiBtn").classList.toggle("active", lang === "hi");
  }

  function toast(msg, color) {
    const box = $("toastBox");
    if (!box) return;
    const el = document.createElement("div");
    el.className = "toast-msg";
    el.style.color = color || "#fde047";
    el.textContent = msg;
    box.appendChild(el);
    while (box.children.length > 4) box.removeChild(box.firstChild);
    setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 2200);
  }

  function floatDmg(msg, color) {
    toast(msg, color);
  }

  let modalLocked = false;

  function openModal(title, html, onMount, opts) {
    activeModal = title;
    modalLocked = !!(opts && opts.locked);
    window.GAME_PAUSED = true;
    const pb = $("pausedBadge");
    if (pb) pb.classList.remove("hidden");
    $("modalClose").classList.toggle("hidden", modalLocked);
    $("modalTitle").textContent = title;
    $("modalBody").innerHTML = html;
    $("modalRoot").classList.remove("hidden");
    window.AudioFX.click();
    if (onMount) onMount($("modalBody"));
  }

  function closeModal(force) {
    if (adTimerHandle && !force) return;
    if (modalLocked && !force) return; // Prevent cancelling Revive screen!
    activeModal = null;
    modalLocked = false;
    window.GAME_PAUSED = false;
    const pb = $("pausedBadge");
    if (pb) pb.classList.add("hidden");
    $("modalClose").classList.remove("hidden");
    $("modalRoot").classList.add("hidden");
  }

  function initJoystick() {
    const zone = $("joystickZone");
    const knob = $("joystickKnob");
    const maxR = 38;

    function updateFromClient(cx, cy) {
      const rect = zone.getBoundingClientRect();
      const ox = rect.left + rect.width / 2;
      const oy = rect.top + rect.height / 2;
      let dx = cx - ox;
      let dy = cy - oy;
      const d = Math.hypot(dx, dy);
      if (d > maxR) {
        dx = (dx / d) * maxR;
        dy = (dy / d) * maxR;
      }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      joyInput.x = dx / maxR;
      joyInput.y = dy / maxR;
    }

    function reset() {
      joyTouchId = null;
      joyInput.x = 0;
      joyInput.y = 0;
      knob.style.transform = "translate(0px, 0px)";
    }

    zone.addEventListener("touchstart", (e) => {
      e.preventDefault();
      window.AudioFX.unlock();
      if (joyTouchId === null && e.changedTouches.length > 0) {
        const t = e.changedTouches[0];
        joyTouchId = t.identifier;
        updateFromClient(t.clientX, t.clientY);
      }
    }, { passive: false });

    zone.addEventListener("touchmove", (e) => {
      e.preventDefault();
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === joyTouchId) {
          updateFromClient(e.changedTouches[i].clientX, e.changedTouches[i].clientY);
        }
      }
    }, { passive: false });

    zone.addEventListener("touchend", (e) => {
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === joyTouchId) reset();
      }
    });
    zone.addEventListener("touchcancel", reset);

    // Mouse fallback for desktop preview/testing
    let mouseDown = false;
    zone.addEventListener("mousedown", (e) => { mouseDown = true; updateFromClient(e.clientX, e.clientY); });
    window.addEventListener("mousemove", (e) => { if (mouseDown) updateFromClient(e.clientX, e.clientY); });
    window.addEventListener("mouseup", () => { if (mouseDown) { mouseDown = false; reset(); } });
  }

  function refreshPowerStrip(state, onCastPower) {
    const strip = $("powerStrip");
    if (!strip) return;
    const unlockedFloors = (state.floorsDone || 0) + 1;
    const powers = window.GAME_DATA.POWERS.filter((p) =>
      p.bossUnlock ? !!state.bossPowerUnlocked : p.floor <= unlockedFloors
    );
    if (strip.dataset.count === String(powers.length) && strip.dataset.lang === state.settings.lang) {
      // Update cooldown dimming only
      powers.forEach((p) => {
        const el = strip.querySelector(`[data-pid="${p.id}"]`);
        if (el) {
          const cd = window.Combat.getCooldown(p.id);
          el.classList.toggle("cd", cd > 0);
        }
      });
      return;
    }
    strip.dataset.count = String(powers.length);
    strip.dataset.lang = state.settings.lang;
    strip.innerHTML = "";
    powers.forEach((p) => {
      const btn = document.createElement("button");
      btn.className = "pwr-btn";
      btn.dataset.pid = p.id;
      btn.style.borderColor = p.color;
      const nm = state.settings.lang === "hi" ? p.nameHi : p.name;
      btn.innerHTML = `<span class="p-ic">${p.icon}</span><span>${nm.slice(0, 7)}</span>`;
      btn.onclick = () => onCastPower(p.id);
      strip.appendChild(btn);
    });
  }

  function drawMinimap(player, state) {
    const cv = $("miniMap");
    if (!cv) return;
    const ctx = cv.getContext("2d");
    const W = cv.width, H = cv.height;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = "rgba(8, 15, 32, 0.9)";
    ctx.fillRect(0, 0, W, H);

    const scale = W / 224; // pura sheher + player plots (z +-94) map me aaye
    const toX = (wx) => W / 2 + wx * scale;
    const toY = (wz) => H / 2 + wz * scale;

    // Roads
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 5;
    [-22, 22].forEach((r) => {
      ctx.beginPath(); ctx.moveTo(0, toY(r)); ctx.lineTo(W, toY(r)); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(toX(r), 0); ctx.lineTo(toX(r), H); ctx.stroke();
    });

    // Tower Plot
    ctx.fillStyle = "#1d4ed8";
    ctx.fillRect(toX(-8), toY(-8), 16 * scale, 16 * scale);

    // Money point (gold square)
    ctx.fillStyle = "#facc15";
    ctx.beginPath();
    ctx.arc(toX(window.Tower.MONEY_POINT.x), toY(window.Tower.MONEY_POINT.z), 3.4, 0, Math.PI * 2);
    ctx.fill();

    // Door Lock status dot
    ctx.fillStyle = (state.lockTimer || 0) > 0 ? "#22c55e" : "#ef4444";
    ctx.beginPath();
    ctx.arc(toX(0), toY(8.6), 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Chests
    window.World.getChests().forEach((c) => {
      if (c.opened) return;
      ctx.fillStyle = "#fde047";
      ctx.fillRect(toX(c.x) - 2, toY(c.z) - 2, 4, 4);
    });

    // Villains
    window.Combat.getVillains().forEach((v) => {
      ctx.fillStyle = "#ef4444";
      ctx.beginPath();
      ctx.arc(toX(v.mesh.position.x), toY(v.mesh.position.z), 2.5, 0, Math.PI * 2);
      ctx.fill();
    });

    // Boss
    const boss = window.Combat.getBoss();
    if (boss) {
      ctx.fillStyle = "#ff2244";
      ctx.beginPath();
      ctx.arc(toX(boss.mesh.position.x), toY(boss.mesh.position.z), 5.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Thief (flashing yellow!)
    const thief = window.Combat.getThief();
    if (thief && Math.floor(performance.now() / 200) % 2 === 0) {
      ctx.fillStyle = "#facc15";
      ctx.beginPath();
      ctx.arc(toX(thief.mesh.position.x), toY(thief.mesh.position.z), 4.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Online players (magenta dot + white ring + naam ka pehla akshar)
    try {
      const online = (window.Multiplayer && window.Multiplayer.getOnlinePlayers)
        ? window.Multiplayer.getOnlinePlayers() : [];
      online.forEach((d) => {
        const mx = Math.max(7, Math.min(W - 7, toX(d.x || 0)));
        const my = Math.max(7, Math.min(H - 7, toY(d.z || 0)));
        ctx.fillStyle = "#e879f9";
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(mx, my, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 8px Arial";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(String(d.name || "?").trim().charAt(0).toUpperCase() || "?", mx, my + 0.5);
      });
      if (online.length) {
        ctx.fillStyle = "rgba(8,15,32,0.85)";
        ctx.fillRect(2, H - 15, 74, 13);
        ctx.fillStyle = "#e879f9";
        ctx.font = "bold 9px Arial";
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText("● " + online.length + " player online", 5, H - 8);
      }
    } catch (_) {}

    // Player arrow
    const px = toX(player.pos.x);
    const py = toY(player.pos.z);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-player.yaw + Math.PI);
    ctx.fillStyle = "#38f2ff";
    ctx.beginPath();
    ctx.moveTo(0, -5);
    ctx.lineTo(4, 4);
    ctx.lineTo(-4, 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function updateHUD(player, state, onCastPower) {
    const ips = window.Tower.getIncomePerSec(state);
    $("hudMoney").textContent = "$" + shortNum(state.money);
    $("hudIps").textContent = ips > 0 ? `(+${shortNum(ips)}/s)` : "";
    $("hudCrystals").textContent = state.crystals || 0;
    $("hudLevel").textContent = state.level || 1;

    const elec = window.Tower.getElectricityStats(state);
    $("hudElec").textContent = `${elec.demand}/${elec.supply}W`;
    $("hudElecPill").classList.toggle("elec-low", elec.brownout);

    const lt = Math.ceil(state.lockTimer || 0);
    $("hudLock").textContent = lt > 0 ? `${lt}s` : window.t("unlocked");
    $("hudLockPill").className = "pill interactive " + (lt > 0 ? "lock-ok" : "lock-off");

    const boss = window.Combat.getBoss();
    $("hudBoss").textContent = boss ? window.t("bossHere")
      : window.IS_NIGHT ? `${Math.ceil(window.Combat.getBossTimer())}s` : "🌙 Raat";

    // Day/night indicator (null-safe for old cached pages)
    const timeEl = $("hudTime");
    if (timeEl) timeEl.textContent = window.IS_NIGHT ? "🌙 Raat" : "☀️ Din";

    // Vitals
    $("hpFill").style.width = `${Math.max(0, Math.min(100, (player.hp / player.maxHp) * 100))}%`;
    $("hpTxt").textContent = `HP ${Math.ceil(player.hp)}/${Math.ceil(player.maxHp)}`;
    $("enFill").style.width = `${Math.max(0, Math.min(100, (player.energy / player.maxEnergy) * 100))}%`;
    $("enTxt").textContent = `EN ${Math.ceil(player.energy)}/${Math.ceil(player.maxEnergy)}`;
    const xpNeed = 100 + ((state.level || 1) - 1) * 75;
    $("xpFill").style.width = `${Math.min(100, ((state.xp || 0) / xpNeed) * 100)}%`;

    // Fly UI
    $("btnFlyTxt").textContent = player.flying ? window.t("land") : window.t("fly");
    $("btnFlyUp").classList.toggle("hidden", !player.flying);
    $("btnFlyDown").classList.toggle("hidden", !player.flying);

    // Tutorial banner
    const tutEl = $("tutorialBanner");
    const step = state.tutorialStep || 0;
    if (step < 4) {
      tutEl.classList.remove("hidden");
      const keys = ["tut1", "tut2", "tut3", "tut4"];
      tutEl.textContent = `🎯 ${step + 1}/4: ${window.t(keys[step])}`;
    } else {
      tutEl.classList.add("hidden");
    }

    // Event banner
    const evEl = $("eventBanner");
    if (window.ACTIVE_EVENT) {
      evEl.classList.remove("hidden");
      const ev = window.ACTIVE_EVENT;
      evEl.textContent = `🔥 ${state.settings.lang === "hi" ? ev.hi : ev.en} (${Math.ceil(ev.remain)}s)`;
    } else {
      evEl.classList.add("hidden");
    }

    refreshPowerStrip(state, onCastPower);
    drawMinimap(player, state);
  }

  function setContextPrompt(label, cb) {
    const btn = $("contextPrompt");
    if (!label) {
      btn.classList.add("hidden");
      contextCallback = null;
    } else {
      btn.classList.remove("hidden");
      btn.textContent = label;
      contextCallback = cb;
    }
  }

  // ---- SHOP MODAL (6 Tabs!) ----
  function openShop(tab, state, callbacks) {
    const tabs = [
      ["suits", window.t("tabSuits")],
      ["security", window.t("tabSecurity")],
      ["power", window.t("tabPower")],
      ["decor", window.t("tabDecor")],
      ["weapons", window.t("tabWeapons")],
    ];
    let body = `<div class="tab-row">${tabs.map(([k, lbl]) =>
      `<button class="tab-btn ${tab === k ? "active" : ""}" data-tab="${k}">${lbl}</button>`
    ).join("")}</div><div class="item-grid">`;

    if (tab === "suits") {
      const lvMult = 1 + ((state.level || 1) - 1) * 0.12;
      window.GAME_DATA.SUITS.forEach((s) => {
        const owned = (state.ownedSuits || ["red"]).includes(s.id);
        const equipped = state.equippedSuit === s.id;
        const nm = state.settings.lang === "hi" ? s.nameHi : s.name;
        const effHp = s.hp + ((state.level || 1) - 1) * 24;
        const effPwr = (s.power * lvMult).toFixed(2);
        body += `<div class="item-card">
          <h4>🦾 ${nm}</h4>
          <div class="meta">HP: ${effHp} • PWR: ${effPwr}x • SPD: ${s.speed}x</div>
          <div class="meta">${owned ? "Unlocked" : `$${s.cost.toLocaleString()} + ${s.crystals}💎`}</div>
          <button class="${equipped ? "ok" : owned ? "sec" : ""}" data-suit="${s.id}" ${equipped ? "disabled" : ""}>
            ${equipped ? window.t("equipped") : owned ? window.t("equip") : window.t("buy")}
          </button>
        </div>`;
      });
    } else if (tab === "security") {
      const lockLv = state.lockLevel || 1;
      const nextLock = window.GAME_DATA.LOCK_LEVELS[lockLv];
      body += `<div class="item-card">
        <h4>🔒 Door Lock Lv ${lockLv}</h4>
        <div class="meta">${window.GAME_DATA.LOCK_LEVELS[lockLv - 1].name}</div>
        ${nextLock ? `<button data-act="upLock">${window.t("upgrade")} $${nextLock.cost.toLocaleString()}</button>` : `<button class="ok" disabled>${window.t("maxed")}</button>`}
      </div>`;
      const robLv = state.robotLevel || 0;
      const nextRob = window.GAME_DATA.ROBOT_LEVELS[robLv + 1];
      body += `<div class="item-card">
        <h4>🤖 Helper Robot Lv ${robLv}</h4>
        <div class="meta">Auto-collects cash & boosts income!</div>
        ${nextRob ? `<button data-act="upRobot">${window.t("buy")} $${nextRob.cost.toLocaleString()}</button>` : `<button class="ok" disabled>${window.t("maxed")}</button>`}
      </div>`;
      body += `<div class="item-card">
        <h4>📹 CCTV Alarm System</h4>
        <div class="meta">${(state.built && state.built[0] && state.built[0].cctv) ? "ACTIVE - Watching Door!" : "Build on Floor 1 pad after Door"}</div>
        <button class="${(state.built && state.built[0] && state.built[0].cctv) ? "ok" : "sec"}" disabled>
          ${(state.built && state.built[0] && state.built[0].cctv) ? "ACTIVE" : "BUILD ON FLOOR 1"}
        </button>
      </div>`;
      body += `<div class="item-card">
        <h4>🛡️ +60s Lock Time</h4>
        <div class="meta">Watch Ad to extend lock timer now</div>
        <button class="sec" data-act="adLock">${window.t("watchAd")}</button>
      </div>`;
      if (window.THIEF_ACTIVE) {
        body += `<div class="item-card">
          <h4>🚨 Scare Thief Away</h4>
          <div class="meta">Thief runs away & drops all stolen loot!</div>
          <button class="ok" data-act="adThief">${window.t("watchAd")}</button>
        </div>`;
      }
    } else if (tab === "power") {
      const sLv = state.solarLevel || 0;
      const cur = window.GAME_DATA.SOLAR_LEVELS[sLv];
      const next = window.GAME_DATA.SOLAR_LEVELS[sLv + 1];
      body += `<div class="item-card">
        <h4>☀️ ${state.settings.lang === "hi" ? cur.nameHi : cur.name}</h4>
        <div class="meta">Supplies ${cur.watts}W for machines!</div>
        ${next ? `<button data-act="upSolar">${window.t("upgrade")} $${next.cost.toLocaleString()} (${next.watts}W)</button>` : `<button class="ok" disabled>${window.t("maxed")}</button>`}
      </div>`;
      body += `<div class="item-card">
        <h4>🏧 Money Machines</h4>
        <div class="meta">Place more on every floor! Income: $${shortNum(window.Tower.getIncomePerSec(state))}/s</div>
        <button class="ok" disabled>FLOOR 1–6 PADS</button>
      </div>`;
      body += `<div class="item-card">
        <h4>⚡ Free Turbo Machine</h4>
        <div class="meta">Watch Ad for a free turbo machine (180s)!</div>
        <button class="sec" data-act="adTurbo">${window.t("watchAd")}</button>
      </div>`;
    } else if (tab === "decor") {
      body += `<div class="item-card">
        <h4>🐶 Pet Robot Dog (Bolt K9)</h4>
        <div class="meta">Follows you & bites villains/thieves!</div>
        <button class="${state.ownsPetDog ? "ok" : ""}" data-act="buyDog" ${state.ownsPetDog ? "disabled" : ""}>
          ${state.ownsPetDog ? window.t("equipped") : `${window.t("buy")} $6,000`}
        </button>
      </div>`;
      body += `<div class="item-card">
        <h4>🏎️ Super Car</h4>
        <div class="meta">Fast red coupe parked outside Tower!</div>
        <button class="${state.ownsCar ? "ok" : ""}" data-act="buyCar" ${state.ownsCar ? "disabled" : ""}>
          ${state.ownsCar ? window.t("equipped") : `${window.t("buy")} $12,500`}
        </button>
      </div>`;
      body += `<div class="item-card">
        <h4>🛋️ Tower Furniture & Art</h4>
        <div class="meta">Sofa, TV, Bed, Plants, Trophy & Suit Display rooms build on each floor!</div>
        <button class="ok" disabled>BUILT PER FLOOR</button>
      </div>`;
    } else if (tab === "weapons") {
      const unlockedFloors = (state.floorsDone || 0) + 1;
      window.GAME_DATA.POWERS.filter((p) => (p.bossUnlock ? state.bossPowerUnlocked : p.floor <= unlockedFloors)).forEach((p) => {
        const lv = (state.powerLevels && state.powerLevels[p.id]) || 1;
        const cost = Math.round(p.upgradeCost * lv);
        const cCost = p.crystalCost + Math.floor(lv / 2);
        const nm = state.settings.lang === "hi" ? p.nameHi : p.name;
        body += `<div class="item-card">
          <h4>${p.icon} ${nm} (Lv ${lv}/5)</h4>
          <div class="meta">DMG: ${p.dmg > 0 ? Math.round(p.dmg * (1 + (lv - 1) * 0.38)) : "Buff"} • EN: ${p.energy}</div>
          ${lv < 5 ? `<button data-pwr="${p.id}">${window.t("upgrade")} $${shortNum(cost)} + ${cCost}💎</button>` : `<button class="ok" disabled>${window.t("maxed")}</button>`}
        </div>`;
      });
    }
    body += `</div>`;

    openModal(`🛒 ${window.t("shop")}`, body, (el) => {
      el.querySelectorAll("[data-tab]").forEach((b) => {
        b.onclick = () => openShop(b.dataset.tab, state, callbacks);
      });
      el.querySelectorAll("[data-suit]").forEach((b) => {
        b.onclick = () => {
          const sid = b.dataset.suit;
          const s = window.GAME_DATA.SUITS.find((x) => x.id === sid);
          if (!state.ownedSuits) state.ownedSuits = ["red"];
          if (!state.ownedSuits.includes(sid)) {
            if (state.money < s.cost) return toast(window.t("noMoney"), "#ef4444");
            if ((state.crystals || 0) < s.crystals) return toast(window.t("noCrystals"), "#c084fc");
            state.money -= s.cost;
            state.crystals -= s.crystals;
            state.ownedSuits.push(sid);
          }
          state.equippedSuit = sid;
          if (callbacks.onSuitChange) callbacks.onSuitChange(s);
          window.Bridge.saveGame(state);
          toast(`🦾 ${s.name} Equipped!`, "#4ade80");
          openShop("suits", state, callbacks);
        };
      });
      el.querySelectorAll("[data-pwr]").forEach((b) => {
        b.onclick = () => {
          const pid = b.dataset.pwr;
          const p = window.GAME_DATA.POWERS.find((x) => x.id === pid);
          if (!state.powerLevels) state.powerLevels = {};
          const lv = state.powerLevels[pid] || 1;
          const cost = Math.round(p.upgradeCost * lv);
          const cCost = p.crystalCost + Math.floor(lv / 2);
          if (state.money < cost) return toast(window.t("noMoney"), "#ef4444");
          if ((state.crystals || 0) < cCost) return toast(window.t("noCrystals"), "#c084fc");
          state.money -= cost;
          state.crystals -= cCost;
          state.powerLevels[pid] = lv + 1;
          window.AudioFX.buildDone();
          window.Bridge.saveGame(state);
          toast(`${p.icon} ${p.name} Lv ${lv + 1}!`, "#fde047");
          openShop("weapons", state, callbacks);
        };
      });
      const bindAct = (name, fn) => {
        const b = el.querySelector(`[data-act="${name}"]`);
        if (b) b.onclick = fn;
      };
      bindAct("upLock", () => {
        const next = window.GAME_DATA.LOCK_LEVELS[state.lockLevel || 1];
        if (!next || state.money < next.cost) return toast(window.t("noMoney"), "#ef4444");
        state.money -= next.cost;
        state.lockLevel = next.level;
        state.lockTimer = next.duration;
        window.AudioFX.lock();
        window.Bridge.saveGame(state);
        toast(`🔒 ${next.name}!`, "#4ade80");
        openShop("security", state, callbacks);
      });
      bindAct("upRobot", () => {
        const next = window.GAME_DATA.ROBOT_LEVELS[(state.robotLevel || 0) + 1];
        if (!next || state.money < next.cost) return toast(window.t("noMoney"), "#ef4444");
        state.money -= next.cost;
        state.robotLevel = next.level;
        window.AudioFX.buildDone();
        window.Bridge.saveGame(state);
        toast(`🤖 ${next.name}!`, "#38f2ff");
        openShop("security", state, callbacks);
      });
      bindAct("adLock", () => window.Bridge.showRewardedAd("+60s Lock", () => {
        state.lockTimer = (state.lockTimer || 0) + 60;
        window.AudioFX.lock();
        toast("🔒 +60s Lock Time!", "#4ade80");
      }));
      bindAct("adThief", () => window.Bridge.showRewardedAd("Scare Thief", () => {
        window.Combat.scareThiefAway(state);
        closeModal();
      }));
      bindAct("upSolar", () => {
        const next = window.GAME_DATA.SOLAR_LEVELS[(state.solarLevel || 0) + 1];
        if (!next || state.money < next.cost) return toast(window.t("noMoney"), "#ef4444");
        state.money -= next.cost;
        state.solarLevel = next.level;
        window.World.updateSolarVisual(next.level);
        window.AudioFX.buildDone();
        window.Bridge.saveGame(state);
        toast(`☀️ ${next.watts}W Power Ready!`, "#fde047");
        openShop("power", state, callbacks);
      });
      bindAct("adTurbo", () => window.Bridge.showRewardedAd("Free Turbo Machine", () => {
        state.turboMachineTimer = 180;
        window.Tower.updateTurboMachine(state);
        toast("⚡ Turbo Machine ON for 180s!", "#fde047");
      }));
      bindAct("buyDog", () => {
        if (state.money < 6000) return toast(window.t("noMoney"), "#ef4444");
        state.money -= 6000;
        state.ownsPetDog = true;
        window.AudioFX.bark();
        window.Bridge.saveGame(state);
        toast("🐶 Bolt K9 Unlocked!", "#38f2ff");
        openShop("decor", state, callbacks);
      });
      bindAct("buyCar", () => {
        if (state.money < 12500) return toast(window.t("noMoney"), "#ef4444");
        state.money -= 12500;
        state.ownsCar = true;
        window.AudioFX.chest();
        window.Bridge.saveGame(state);
        toast("🏎️ Super Car Parked Outside!", "#fde047");
        openShop("decor", state, callbacks);
      });
    });
  }

  function openMissions(state) {
    if (!state.claimedMissions) state.claimedMissions = [];
    const getVal = (m) => {
      if (m.type === "kills") return state.kills || 0;
      if (m.type === "floor") return state.floorsDone || 0;
      if (m.type === "earned") return Math.floor(state.totalEarned || 0);
      if (m.type === "thieves") return state.thievesCaught || 0;
      if (m.type === "chests") return state.chestsOpened || 0;
      if (m.type === "bosses") return state.bossesKilled || 0;
      return 0;
    };
    const html = `<div class="item-grid">${window.GAME_DATA.MISSIONS.map((m) => {
      const cur = getVal(m);
      const done = cur >= m.target;
      const claimed = state.claimedMissions.includes(m.id);
      const lbl = state.settings.lang === "hi" ? m.hi : m.en;
      return `<div class="item-card">
        <h4>${claimed ? "✅" : done ? "🎁" : "📌"} ${lbl}</h4>
        <div class="meta">${Math.min(cur, m.target).toLocaleString()} / ${m.target.toLocaleString()}</div>
        <div class="meta">Reward: $${m.reward.toLocaleString()} + ${m.crystals}💎</div>
        <button class="${claimed ? "ok" : done ? "sec" : ""}" data-m="${m.id}" ${(!done || claimed) ? "disabled" : ""}>
          ${claimed ? window.t("claimed") : done ? window.t("claim") : "IN PROGRESS"}
        </button>
      </div>`;
    }).join("")}</div>`;
    openModal(`📜 ${window.t("missions")}`, html, (el) => {
      el.querySelectorAll("[data-m]").forEach((b) => {
        b.onclick = () => {
          const m = window.GAME_DATA.MISSIONS.find((x) => x.id === b.dataset.m);
          if (!m || state.claimedMissions.includes(m.id)) return;
          state.claimedMissions.push(m.id);
          state.money += m.reward;
          state.totalEarned = (state.totalEarned || 0) + m.reward;
          state.crystals = (state.crystals || 0) + m.crystals;
          window.AudioFX.chest();
          window.Bridge.saveGame(state);
          toast(`+$${m.reward.toLocaleString()} +${m.crystals}💎`, "#fde047");
          openMissions(state);
        };
      });
    });
  }

  function openDaily(state) {
    const today = new Date().toISOString().slice(0, 10);
    const streak = state.dailyStreak || 0;
    const canClaim = state.lastDailyClaim !== today;
    const html = `<div class="item-grid">${window.GAME_DATA.DAILY_REWARDS.map((d) => {
      const idx = d.day - 1;
      const got = idx < (streak % 7) || (!canClaim && idx === (streak - 1) % 7);
      const isNext = canClaim && idx === (streak % 7);
      return `<div class="item-card" style="${d.big ? "border-color:#fde047" : ""}">
        <h4>${d.big ? "👑" : "🎁"} ${window.t("day")} ${d.day}</h4>
        <div class="meta">$${d.cash.toLocaleString()} + ${d.crystals}💎</div>
        <button class="${got ? "ok" : isNext ? "sec" : ""}" ${isNext ? 'id="btnClaimDaily"' : "disabled"}>
          ${got ? window.t("claimed") : isNext ? window.t("claim") : "LOCKED"}
        </button>
      </div>`;
    }).join("")}</div>`;
    openModal(`🎁 ${window.t("dailyTitle")}`, html, (el) => {
      const b = el.querySelector("#btnClaimDaily");
      if (b) {
        b.onclick = () => {
          const reward = window.GAME_DATA.DAILY_REWARDS[streak % 7];
          state.money += reward.cash;
          state.totalEarned = (state.totalEarned || 0) + reward.cash;
          state.crystals = (state.crystals || 0) + reward.crystals;
          state.dailyStreak = streak + 1;
          state.lastDailyClaim = today;
          window.AudioFX.chest();
          window.Bridge.saveGame(state);
          toast(`Day ${reward.day}: +$${reward.cash.toLocaleString()} +${reward.crystals}💎`, "#fde047");
          openDaily(state);
        };
      }
    });
  }

  function openSpin(state) {
    const today = new Date().toISOString().slice(0, 10);
    const freeReady = state.lastFreeSpin !== today;
    const html = `<div style="text-align:center">
      <div style="font-size:22px;margin-bottom:-10px;position:relative;z-index:2">🔻</div>
      <canvas id="spinCanvas" width="240" height="240" style="max-width:220px"></canvas>
      <div style="margin-top:10px;display:flex;gap:10px;justify-content:center">
        ${freeReady ? `<button class="btn-primary" id="btnFreeSpin" style="padding:10px 22px;font-size:14px">${window.t("spinFree")}</button>` : ""}
        <button class="btn-ad" id="btnAdSpin" style="padding:10px 22px;font-size:14px">▶ ${window.t("spinAd")}</button>
      </div>
    </div>`;
    openModal(`🎡 ${window.t("spinTitle")}`, html, (el) => {
      const cv = el.querySelector("#spinCanvas");
      const ctx = cv.getContext("2d");
      const prizes = window.GAME_DATA.SPIN_PRIZES;
      const n = prizes.length;
      let angle = 0;

      function draw(rot) {
        ctx.clearRect(0, 0, 240, 240);
        for (let i = 0; i < n; i++) {
          const a0 = rot + (i / n) * Math.PI * 2;
          const a1 = rot + ((i + 1) / n) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(120, 120);
          ctx.arc(120, 120, 110, a0, a1);
          ctx.closePath();
          ctx.fillStyle = prizes[i].color;
          ctx.fill();
          ctx.strokeStyle = "#fff";
          ctx.lineWidth = 2;
          ctx.stroke();

          ctx.save();
          ctx.translate(120, 120);
          ctx.rotate((a0 + a1) / 2);
          ctx.fillStyle = "#fff";
          ctx.font = "bold 12px sans-serif";
          ctx.textAlign = "right";
          ctx.fillText(prizes[i].label.replace("\n", " "), 98, 4);
          ctx.restore();
        }
      }
      draw(angle);

      let spinning = false;
      function doSpin(isFree) {
        if (spinning) return;
        spinning = true;
        if (isFree) state.lastFreeSpin = today;
        const winIdx = Math.floor(Math.random() * n);
        const slice = (Math.PI * 2) / n;
        const target = Math.PI * 8 + (Math.PI * 1.5 - (winIdx + 0.5) * slice);
        const start = performance.now();
        function frame(now) {
          const p = Math.min(1, (now - start) / 2400);
          const ease = 1 - Math.pow(1 - p, 3);
          angle = target * ease;
          draw(angle);
          if (p < 1) requestAnimationFrame(frame);
          else {
            spinning = false;
            const pr = prizes[winIdx];
            if (pr.cash) { state.money += pr.cash; state.totalEarned = (state.totalEarned || 0) + pr.cash; }
            if (pr.crystals) state.crystals = (state.crystals || 0) + pr.crystals;
            if (pr.boost === "doubleCash") state.doubleMoneyTimer = (state.doubleMoneyTimer || 0) + 60;
            window.AudioFX.chest();
            window.Bridge.saveGame(state);
            toast(`🎉 Won: ${pr.label.replace("\n", " ")}!`, "#fde047");
            openSpin(state);
          }
        }
        requestAnimationFrame(frame);
      }

      const fBtn = el.querySelector("#btnFreeSpin");
      if (fBtn) fBtn.onclick = () => doSpin(true);
      el.querySelector("#btnAdSpin").onclick = () => window.Bridge.showRewardedAd("Lucky Spin", () => doSpin(false));
    });
  }

  function openAchievements(state) {
    if (!state.claimedAch) state.claimedAch = [];
    const getStat = (k) => {
      if (k === "suitsOwned") return (state.ownedSuits || ["red"]).length;
      return state[k] || 0;
    };
    const html = `<div class="item-grid">${window.GAME_DATA.ACHIEVEMENTS.map((a) => {
      const val = getStat(a.stat);
      const done = val >= a.target;
      const got = state.claimedAch.includes(a.id);
      const lbl = state.settings.lang === "hi" ? a.hi : a.en;
      return `<div class="item-card">
        <h4>${a.icon} ${lbl}</h4>
        <div class="meta">${Math.min(val, a.target)} / ${a.target} • $${a.reward.toLocaleString()} + ${a.crystals}💎</div>
        <button class="${got ? "ok" : done ? "sec" : ""}" data-a="${a.id}" ${(!done || got) ? "disabled" : ""}>
          ${got ? window.t("claimed") : done ? window.t("claim") : "LOCKED"}
        </button>
      </div>`;
    }).join("")}</div>`;
    openModal(`🏆 ${window.t("achievements")}`, html, (el) => {
      el.querySelectorAll("[data-a]").forEach((b) => {
        b.onclick = () => {
          const a = window.GAME_DATA.ACHIEVEMENTS.find((x) => x.id === b.dataset.a);
          if (!a || state.claimedAch.includes(a.id)) return;
          state.claimedAch.push(a.id);
          state.money += a.reward;
          state.crystals = (state.crystals || 0) + a.crystals;
          window.AudioFX.chest();
          window.Bridge.saveGame(state);
          toast(`${a.icon} +$${a.reward.toLocaleString()} +${a.crystals}💎`, "#fde047");
          openAchievements(state);
        };
      });
    });
  }

  function openPrestige(state, onPrestige) {
    const can = (state.floorsDone || 0) >= 3;
    const pLv = state.prestige || 0;
    const html = `<div style="text-align:center;padding:10px">
      <div style="font-size:44px">⭐</div>
      <h3>Prestige Level: ${pLv} → ${pLv + 1}</h3>
      <p style="color:#cbd5e1;font-size:13px">${window.t("prestigeSub")}</p>
      <p style="color:#4ade80;font-weight:800">Current Bonus: +${pLv * 50}% Cash • +${pLv * 20}% Power</p>
      <p style="color:#fde047;font-weight:800">Next Bonus: +${(pLv + 1) * 50}% Cash • +${(pLv + 1) * 20}% Power</p>
      ${can
        ? `<button class="btn-primary" id="btnDoPrestige">${window.t("prestigeBtn")}</button>`
        : `<p style="color:#f87171">${window.t("prestigeNeed")}</p>`}
    </div>`;
    openModal(`⭐ ${window.t("prestigeTitle")}`, html, (el) => {
      const b = el.querySelector("#btnDoPrestige");
      if (b) b.onclick = () => { closeModal(); if (onPrestige) onPrestige(); };
    });
  }

  let verTapCount = 0;
  let verTapTimer = null;
  const OWNER_PASS = "Sanjipro@123";

  function applyControlPrefs(state) {
    const s = state.settings || {};
    const scale = typeof s.ctrlScale === "number" ? s.ctrlScale : 1.0;
    const opac = typeof s.ctrlOpacity === "number" ? s.ctrlOpacity : 0.92;
    document.documentElement.style.setProperty("--ctrl-scale", String(scale));
    document.documentElement.style.setProperty("--ctrl-opacity", String(opac));
    // Apply banner visibility from Firebase Remote Config
    const banner = $("bannerAd");
    if (banner && window.FirebaseServer) {
      banner.classList.toggle("hidden", !window.FirebaseServer.isAdSlotEnabled("banner"));
    }
  }

  function showBroadcastPopup(msg) {
    const scr = $("broadcastScreen");
    const txt = $("broadcastMsgText");
    const btn = $("btnCloseBroadcast");
    if (!scr || !txt || !btn) return;
    txt.textContent = msg;
    scr.classList.remove("hidden");
    let left = 5;
    btn.textContent = `Close (${left}s)`;
    const timer = setInterval(() => {
      left -= 1;
      if (left <= 0) {
        clearInterval(timer);
        scr.classList.add("hidden");
      } else {
        btn.textContent = `Close (${left}s)`;
      }
    }, 1000);
    btn.onclick = () => {
      clearInterval(timer);
      scr.classList.add("hidden");
    };
  }

  function showForceUpdate(msg, url) {
    const scr = $("forceUpdateScreen");
    if (!scr) return;
    $("updateMsgText").textContent = msg || "Please update to continue playing.";
    $("btnDoUpdate").onclick = () => {
      if (url) window.location.href = url;
    };
    scr.classList.remove("hidden");
  }

  function openOwnerPanel(state, onApply) {
    const ads = window.Bridge.getAdsConfig();
    const rc = window.FirebaseServer ? window.FirebaseServer.getConfig() : {};
    const html = `
      <div style="font-size:11px;color:#38bdf8;margin-bottom:6px">Project: iron-tower-tycoon • Server Remote Config</div>
      <div class="setting-row"><span>Ads Enabled</span><input type="checkbox" id="rcAdsOn" ${rc.ads_enabled !== false ? "checked" : ""} /></div>
      <div class="setting-row"><span>Ad Network</span>
        <select id="rcNetwork" class="form-input" style="width:130px;margin:0">
          ${["admob", "unity", "applovin", "none"].map((n) => `<option value="${n}" ${rc.ad_network === n ? "selected" : ""}>${n}</option>`).join("")}
        </select>
      </div>
      <div class="setting-row"><span>Banner / Interstitial / Rewarded</span>
        <div style="display:flex;gap:8px;font-size:11px">
          <label><input type="checkbox" id="rcBanner" ${rc.banner_enabled !== false ? "checked" : ""} /> Ban</label>
          <label><input type="checkbox" id="rcInt" ${rc.interstitial_enabled !== false ? "checked" : ""} /> Int</label>
          <label><input type="checkbox" id="rcRew" ${rc.rewarded_enabled !== false ? "checked" : ""} /> Rew</label>
        </div>
      </div>
      <div class="setting-row"><span>App Open / Native</span>
        <div style="display:flex;gap:8px;font-size:11px">
          <label><input type="checkbox" id="rcAppOpen" ${rc.app_open_enabled ? "checked" : ""} /> Open</label>
          <label><input type="checkbox" id="rcNative" ${rc.native_enabled ? "checked" : ""} /> Nat</label>
        </div>
      </div>
      <div class="setting-row"><span>${window.t("testMode")}</span><input type="checkbox" id="rcTestMode" ${rc.test_mode !== false ? "checked" : ""} /></div>
      <hr style="border-color:rgba(148,163,184,0.2);margin:8px 0" />
      <div class="setting-row"><span>Force Update Enabled</span><input type="checkbox" id="rcForceUp" ${rc.force_update_enabled ? "checked" : ""} /></div>
      <label style="font-size:11px;color:#94a3b8">Min Version Code<input class="form-input" type="number" id="rcMinVer" value="${rc.min_version_code || 1}" /></label>
      <label style="font-size:11px;color:#94a3b8">Update Message<input class="form-input" id="rcUpMsg" value="${(rc.update_message || "").replace(/"/g, "&quot;")}" /></label>
      <label style="font-size:11px;color:#94a3b8">Update URL<input class="form-input" id="rcUpUrl" value="${(rc.update_url || "").replace(/"/g, "&quot;")}" /></label>
      <hr style="border-color:rgba(148,163,184,0.2);margin:8px 0" />
      <div class="setting-row"><span>Broadcast Enabled</span><input type="checkbox" id="rcBcastOn" ${rc.broadcast_enabled ? "checked" : ""} /></div>
      <label style="font-size:11px;color:#94a3b8">Broadcast Message<input class="form-input" id="rcBcastMsg" value="${(rc.broadcast_message || "").replace(/"/g, "&quot;")}" /></label>
      <hr style="border-color:rgba(148,163,184,0.2);margin:8px 0" />
      <label style="font-size:11px;color:#94a3b8">AdMob App ID<input class="form-input" id="adAppId" value="${ads.appId}" /></label>
      <label style="font-size:11px;color:#94a3b8">Banner ID<input class="form-input" id="adBannerId" value="${ads.bannerId}" /></label>
      <label style="font-size:11px;color:#94a3b8">Interstitial ID<input class="form-input" id="adIntId" value="${ads.interstitialId}" /></label>
      <label style="font-size:11px;color:#94a3b8">Rewarded ID<input class="form-input" id="adRewId" value="${ads.rewardedId}" /></label>
      <div id="rcStatus" style="font-size:11px;color:#fde047;margin-top:6px;min-height:14px"></div>
      <button class="btn-ad" id="btnSaveAds" style="margin-top:8px;width:100%">Save & Push to Server</button>
      <button class="btn-secondary" id="btnOwnerLogout" style="margin-top:8px;width:100%;border-color:#ef4444;color:#fca5a5">Logout</button>
    `;
    openModal(`🔧 ${window.t("ownerPanel")}`, html, (el) => {
      el.querySelector("#btnSaveAds").onclick = async () => {
        const statusEl = el.querySelector("#rcStatus");
        statusEl.textContent = "Saving & syncing with Firebase...";
        const cur = window.Bridge.getAdsConfig();
        const testMode = el.querySelector("#rcTestMode").checked;
        window.Bridge.saveAdsConfig({
          testMode: testMode,
          ownerLoggedIn: cur.ownerLoggedIn,
          appId: el.querySelector("#adAppId").value.trim(),
          bannerId: el.querySelector("#adBannerId").value.trim(),
          interstitialId: el.querySelector("#adIntId").value.trim(),
          rewardedId: el.querySelector("#adRewId").value.trim(),
        });
        const nextRc = {
          ads_enabled: el.querySelector("#rcAdsOn").checked,
          ad_network: el.querySelector("#rcNetwork").value,
          banner_enabled: el.querySelector("#rcBanner").checked,
          interstitial_enabled: el.querySelector("#rcInt").checked,
          rewarded_enabled: el.querySelector("#rcRew").checked,
          app_open_enabled: el.querySelector("#rcAppOpen").checked,
          native_enabled: el.querySelector("#rcNative").checked,
          test_mode: testMode,
          force_update_enabled: el.querySelector("#rcForceUp").checked,
          min_version_code: parseInt(el.querySelector("#rcMinVer").value || "1", 10) || 1,
          update_message: el.querySelector("#rcUpMsg").value.trim(),
          update_url: el.querySelector("#rcUpUrl").value.trim(),
          broadcast_enabled: el.querySelector("#rcBcastOn").checked,
          broadcast_message: el.querySelector("#rcBcastMsg").value.trim(),
        };
        if (window.FirebaseServer) {
          const res = await window.FirebaseServer.pushRemoteConfig(nextRc);
          statusEl.textContent = res.ok
            ? `✅ Synced to server (${res.source})!`
            : `⚠️ Saved locally (${res.error || "check Firebase rules"})`;
          applyControlPrefs(state);
        }
        toast("✅ Config Saved!", "#4ade80");
      };
      el.querySelector("#btnOwnerLogout").onclick = () => {
        window.Bridge.setOwnerLoggedIn(false);
        toast("Logged out", "#94a3b8");
        closeModal(true);
      };
    });
  }

  function openOwnerLoginPrompt(state, onApply) {
    const html = `
      <div style="padding:8px 0">
        <label style="font-size:12px;color:#cbd5e1">Enter Access Password
          <input type="password" class="form-input" id="ownerPassInput" placeholder="Password" style="margin-top:8px;padding:10px" />
        </label>
        <div id="ownerPassErr" style="color:#f87171;font-size:11px;margin-top:6px;min-height:14px"></div>
        <button class="btn-primary" id="btnOwnerSubmit" style="margin-top:10px;width:100%;font-size:14px;padding:10px">UNLOCK</button>
      </div>
    `;
    openModal("Access", html, (el) => {
      const inp = el.querySelector("#ownerPassInput");
      const err = el.querySelector("#ownerPassErr");
      el.querySelector("#btnOwnerSubmit").onclick = () => {
        if ((inp.value || "") === OWNER_PASS) {
          window.Bridge.setOwnerLoggedIn(true);
          openOwnerPanel(state, onApply);
        } else {
          err.textContent = "Wrong password";
          inp.value = "";
        }
      };
    });
  }

  function openSettings(state, onApply, onTeleport) {
    const s = state.settings;
    if (typeof s.cameraZoom !== "number") s.cameraZoom = 14.5;
    if (typeof s.ctrlScale !== "number") s.ctrlScale = 1.0;
    if (typeof s.ctrlOpacity !== "number") s.ctrlOpacity = 0.92;
    const html = `
      <div class="setting-row"><span>${window.t("language")}</span>
        <div>
          <button class="tab-btn ${s.lang === "en" ? "active" : ""}" id="setEn">EN</button>
          <button class="tab-btn ${s.lang === "hi" ? "active" : ""}" id="setHi">हिंदी</button>
        </div>
      </div>
      <div class="setting-row"><span>Camera Zoom (<b id="zoomLbl">${s.cameraZoom.toFixed(1)}m</b>)</span>
        <input type="range" id="setZoom" min="8.5" max="26" step="0.5" value="${s.cameraZoom}" style="width:140px" />
      </div>
      <div class="setting-row"><span>Control Size (<b id="csLbl">${Math.round(s.ctrlScale * 100)}%</b>)</span>
        <input type="range" id="setCtrlScale" min="0.75" max="1.25" step="0.05" value="${s.ctrlScale}" style="width:140px" />
      </div>
      <div class="setting-row"><span>Control Opacity (<b id="coLbl">${Math.round(s.ctrlOpacity * 100)}%</b>)</span>
        <input type="range" id="setCtrlOpac" min="0.35" max="1.0" step="0.05" value="${s.ctrlOpacity}" style="width:140px" />
      </div>
      <div class="setting-row"><span>Teleport (Unstuck)</span>
        <div style="display:flex;gap:6px">
          <button class="tab-btn active" id="btnTpTower">🏠 Tower</button>
          <button class="tab-btn" id="btnTpCity">🏙️ City</button>
        </div>
      </div>
      <div class="setting-row"><span>${window.t("graphics")}</span>
        <div>
          ${["low", "medium", "high"].map((g) => `<button class="tab-btn ${s.graphics === g ? "active" : ""}" data-g="${g}">${window.t(g)}</button>`).join("")}
        </div>
      </div>
      <div class="setting-row"><span>${window.t("weather")}</span>
        <div>
          ${["clear", "rain", "storm"].map((w) => `<button class="tab-btn ${s.weather === w ? "active" : ""}" data-w="${w}">${window.t(w)}</button>`).join("")}
        </div>
      </div>
      <div class="setting-row"><span>${window.t("sound")}</span><input type="checkbox" id="setSound" ${s.sound !== false ? "checked" : ""} /></div>
      <div class="setting-row"><span>${window.t("music")}</span><input type="checkbox" id="setMusic" ${s.music !== false ? "checked" : ""} /></div>
      <div class="setting-row"><span>${window.t("vibration")}</span><input type="checkbox" id="setVib" ${s.vibration !== false ? "checked" : ""} /></div>
      <div class="setting-row"><span>${window.t("autoCycle")}</span><input type="checkbox" id="setCycle" ${s.autoCycle !== false ? "checked" : ""} /></div>
      <div style="display:flex;gap:8px;margin:10px 0">
        <button class="btn-secondary" id="btnSaveNow">💾 ${window.t("saveNow")}</button>
        <button class="btn-secondary" id="btnResetAll" style="border-color:#ef4444;color:#fca5a5">🗑 ${window.t("resetSave")}</button>
      </div>
      <div class="setting-row" id="versionRow" style="border-bottom:none;opacity:0.72;cursor:pointer">
        <span>Version</span>
        <span>1.1.0</span>
      </div>
    `;
    openModal(`⚙️ ${window.t("settings")}`, html, (el) => {
      el.querySelector("#setEn").onclick = () => { s.lang = "en"; applyLanguage(); window.Bridge.saveGame(state); openSettings(state, onApply, onTeleport); };
      el.querySelector("#setHi").onclick = () => { s.lang = "hi"; applyLanguage(); window.Bridge.saveGame(state); openSettings(state, onApply, onTeleport); };
      const zoomSlider = el.querySelector("#setZoom");
      const zoomLbl = el.querySelector("#zoomLbl");
      zoomSlider.oninput = (e) => {
        s.cameraZoom = parseFloat(e.target.value);
        zoomLbl.textContent = s.cameraZoom.toFixed(1) + "m";
        if (onApply) onApply();
      };
      zoomSlider.onchange = () => window.Bridge.saveGame(state);

      const csSlider = el.querySelector("#setCtrlScale");
      const csLbl = el.querySelector("#csLbl");
      csSlider.oninput = (e) => {
        s.ctrlScale = parseFloat(e.target.value);
        csLbl.textContent = Math.round(s.ctrlScale * 100) + "%";
        applyControlPrefs(state);
      };
      csSlider.onchange = () => window.Bridge.saveGame(state);

      const coSlider = el.querySelector("#setCtrlOpac");
      const coLbl = el.querySelector("#coLbl");
      coSlider.oninput = (e) => {
        s.ctrlOpacity = parseFloat(e.target.value);
        coLbl.textContent = Math.round(s.ctrlOpacity * 100) + "%";
        applyControlPrefs(state);
      };
      coSlider.onchange = () => window.Bridge.saveGame(state);

      el.querySelector("#btnTpTower").onclick = () => {
        closeModal(true);
        if (onTeleport) onTeleport("tower");
      };
      el.querySelector("#btnTpCity").onclick = () => {
        closeModal(true);
        if (onTeleport) onTeleport("city");
      };

      el.querySelectorAll("[data-g]").forEach((b) => { b.onclick = () => { s.graphics = b.dataset.g; onApply(); window.Bridge.saveGame(state); openSettings(state, onApply, onTeleport); }; });
      el.querySelectorAll("[data-w]").forEach((b) => { b.onclick = () => { s.weather = b.dataset.w; window.Bridge.saveGame(state); openSettings(state, onApply, onTeleport); }; });
      el.querySelector("#setSound").onchange = (e) => { s.sound = e.target.checked; window.Bridge.saveGame(state); };
      el.querySelector("#setMusic").onchange = (e) => { s.music = e.target.checked; window.Bridge.saveGame(state); };
      el.querySelector("#setVib").onchange = (e) => { s.vibration = e.target.checked; window.Bridge.saveGame(state); };
      el.querySelector("#setCycle").onchange = (e) => { s.autoCycle = e.target.checked; window.Bridge.saveGame(state); };
      el.querySelector("#btnSaveNow").onclick = () => { window.Bridge.saveGame(state); toast(window.t("savedToast"), "#4ade80"); };
      el.querySelector("#btnResetAll").onclick = () => {
        if (confirm("Reset ALL tower progress?")) {
          window.Bridge.clearSave();
          location.reload();
        }
      };

      // Silent 7-tap trigger on Version row to access protected settings
      el.querySelector("#versionRow").onclick = () => {
        verTapCount += 1;
        if (verTapTimer) clearTimeout(verTapTimer);
        verTapTimer = setTimeout(() => { verTapCount = 0; }, 4500);
        if (verTapCount >= 7) {
          verTapCount = 0;
          if (verTapTimer) { clearTimeout(verTapTimer); verTapTimer = null; }
          if (window.Bridge.isOwnerLoggedIn()) {
            openOwnerPanel(state, onApply);
          } else {
            openOwnerLoginPrompt(state, onApply);
          }
        }
      };
    });
  }

  function openOfflineEarnings(amount, state) {
    const html = `<div style="text-align:center;padding:10px">
      <div style="font-size:44px">💰</div>
      <p style="color:#cbd5e1">${window.t("offlineEarnSub")}</p>
      <h2 style="color:#fde047;font-size:32px;margin:8px 0">$${amount.toLocaleString()}</h2>
      <div style="display:flex;gap:10px;justify-content:center;margin-top:14px">
        <button class="btn-secondary" id="btnOffCollect">${window.t("collect")}</button>
        <button class="btn-ad" id="btnOff2x">▶ ${window.t("collect2x")}</button>
      </div>
    </div>`;
    openModal(`🌙 ${window.t("offlineEarnTitle")}`, html, (el) => {
      el.querySelector("#btnOffCollect").onclick = () => {
        state.money += amount;
        state.totalEarned = (state.totalEarned || 0) + amount;
        window.AudioFX.chest();
        closeModal();
      };
      el.querySelector("#btnOff2x").onclick = () => {
        closeModal();
        window.Bridge.showRewardedAd("2X Offline Earnings", () => {
          state.money += amount * 2;
          state.totalEarned = (state.totalEarned || 0) + amount * 2;
          window.AudioFX.chest();
          toast(`+$${(amount * 2).toLocaleString()}!`, "#fde047");
        });
      };
    });
  }

  function openDefeatedModal(coinCost, playerMoney, onReviveAd, onReviveCoins, onRespawn) {
    const canPay = playerMoney >= coinCost;
    const html = `<div style="text-align:center;padding:10px">
      <div style="font-size:48px">💥</div>
      <p style="color:#cbd5e1">${window.t("defeatedSub")}</p>
      <div style="display:flex;flex-direction:column;gap:10px;margin-top:14px">
        <button class="btn-ad" id="btnDefRevive" style="padding:12px">▶ ${window.t("reviveAd")}</button>
        <button class="btn-primary" id="btnDefCoins" style="padding:12px;font-size:14px" ${canPay ? "" : "disabled"}>💰 Revive with Coins ($${coinCost.toLocaleString()})</button>
        <button class="btn-secondary" id="btnDefTower" style="padding:12px">${window.t("respawnTower")}</button>
      </div>
    </div>`;
    openModal(window.t("defeatedTitle"), html, (el) => {
      el.querySelector("#btnDefRevive").onclick = () => {
        closeModal(true);
        window.Bridge.showRewardedAd("Revive", onReviveAd);
      };
      const cBtn = el.querySelector("#btnDefCoins");
      if (cBtn && canPay) {
        cBtn.onclick = () => {
          closeModal(true);
          onReviveCoins();
        };
      }
      el.querySelector("#btnDefTower").onclick = () => {
        closeModal(true);
        onRespawn();
      };
    }, { locked: true });
  }

  function openAdModal(opts) {
    let left = opts.duration || 2;
    const html = `<div style="text-align:center;padding:18px">
      <div style="font-size:42px">${opts.kind === "rewarded" ? "🎬" : "📺"}</div>
      <h3 style="margin:8px 0;color:#38bdf8">${opts.testMode ? window.t("adSimTitle") : (opts.network || "AD").toUpperCase()}</h3>
      <p style="font-size:12px;color:#94a3b8">${opts.reason || ""}<br/>ID: ${opts.adId || ""}</p>
      <p style="font-size:11px;color:#64748b">${window.t("adSimSub")}</p>
      <button class="btn-primary" id="btnAdFinish" disabled style="margin-top:12px">${left}s...</button>
    </div>`;
    activeModal = "ad";
    modalLocked = true;
    window.GAME_PAUSED = true;
    $("modalClose").classList.add("hidden");
    $("modalTitle").textContent = opts.kind === "rewarded" ? "Rewarded Ad" : "Interstitial Ad";
    $("modalBody").innerHTML = html;
    $("modalRoot").classList.remove("hidden");

    const btn = $("btnAdFinish");
    if (adTimerHandle) clearInterval(adTimerHandle);
    adTimerHandle = setInterval(() => {
      left -= 1;
      if (left <= 0) {
        clearInterval(adTimerHandle);
        adTimerHandle = null;
        btn.disabled = false;
        btn.textContent = opts.kind === "rewarded" ? window.t("adClaimReward") : "CLOSE";
        btn.onclick = () => {
          closeModal(true);
          if (opts.onComplete) opts.onComplete();
        };
      } else {
        btn.textContent = `${left}s...`;
      }
    }, 1000);
  }

  $("modalClose").onclick = () => closeModal(false);
  $("contextPrompt").onclick = () => { if (contextCallback) contextCallback(); };

  return {
    initJoystick,
    applyLanguage,
    applyControlPrefs,
    showBroadcastPopup,
    showForceUpdate,
    toast,
    floatDmg,
    updateHUD,
    setContextPrompt,
    openShop,
    openMissions,
    openDaily,
    openSpin,
    openAchievements,
    openPrestige,
    openSettings,
    openOfflineEarnings,
    openDefeatedModal,
    openAdModal,
    openModal,
    closeModal,
    hasOpenModal: () => !!activeModal,
    isModalLocked: () => modalLocked,
    getJoystick: () => joyInput,
  };
})();
