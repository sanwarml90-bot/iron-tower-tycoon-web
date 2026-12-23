/* Iron Tower Tycoon - Master Engine (Fix 2: Loading, Firebase, Force Update, Broadcast, Pause, No Pinch Zoom, Teleport, Instant Coins, Revive Fix, Events) */
(function () {
  window.GAME_STARTED = false;
  window.GAME_PAUSED = false;
  window.GAME_OFFLINE = false;
  window.SCREEN_SHAKE = 0;
  window.ACTIVE_EVENT = null;
  window.CAMERA_POS = new THREE.Vector3(0, 10, 26);

  function defaultState() {
    return {
      money: 150,
      pendingCash: 15,
      totalEarned: 0,
      crystals: 1,
      level: 1,
      xp: 0,
      floorsDone: 0,
      piecesBuilt: 0,
      kills: 0,
      thievesCaught: 0,
      chestsOpened: 0,
      bossesKilled: 0,
      bossPowerUnlocked: false,
      prestige: 0,
      equippedSuit: "red",
      ownedSuits: ["red"],
      powerLevels: {},
      lockLevel: 1,
      lockTimer: 40,
      robotLevel: 0,
      solarLevel: 0,
      ownsPetDog: false,
      ownsCar: false,
      turboMachineTimer: 0,
      doubleMoneyTimer: 0,
      secretClaimed: false,
      tutorialStep: 0,
      dailyStreak: 0,
      lastDailyClaim: "",
      lastFreeSpin: "",
      claimedMissions: [],
      claimedAch: [],
      built: {},
      timeOfDay: 0.42,
      lastSavedAt: Date.now(),
      settings: {
        lang: "en",
        graphics: "medium",
        sound: true,
        music: true,
        vibration: true,
        weather: "clear",
        autoCycle: true,
        cameraZoom: 14.5,
        ctrlScale: 1.0,
        ctrlOpacity: 0.92,
      },
    };
  }

  let state = Object.assign(defaultState(), window.Bridge.loadGame() || {});
  if (!state.settings) state.settings = defaultState().settings;
  if (typeof state.settings.cameraZoom !== "number" || isNaN(state.settings.cameraZoom)) state.settings.cameraZoom = 14.5;
  if (typeof state.settings.ctrlScale !== "number" || isNaN(state.settings.ctrlScale)) state.settings.ctrlScale = 1.0;
  if (typeof state.settings.ctrlOpacity !== "number" || isNaN(state.settings.ctrlOpacity)) state.settings.ctrlOpacity = 0.92;
  window.GAME_STATE = state;

  // Offline Earning Calculation (balanced, if away > 60s)
  let pendingOfflineCash = 0;
  const elapsedSec = (Date.now() - (state.lastSavedAt || Date.now())) / 1000;
  if (elapsedSec > 60 && (state.piecesBuilt || 0) > 0) {
    const capped = Math.min(elapsedSec, 8 * 3600);
    const estIps = Math.max(2, (state.floorsDone + 1) * 4);
    pendingOfflineCash = Math.round(capped * estIps * 0.22);
  }

  // Three.js Renderer
  const canvas = document.getElementById("gameCanvas");
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  } catch (e) {
    const st = document.getElementById("loadStatusTxt");
    if (st) st.textContent = "WebGL nahi chal raha. Browser update karke page reload karo.";
    return;
  }
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.25, 290);

  function applyGraphics() {
    const q = state.settings.graphics || "medium";
    const dpr = window.devicePixelRatio || 1;
    if (q === "low") {
      renderer.setPixelRatio(Math.min(0.85, dpr));
      renderer.shadowMap.enabled = false;
    } else if (q === "high") {
      renderer.setPixelRatio(Math.min(2.0, dpr));
      renderer.shadowMap.enabled = true;
    } else {
      renderer.setPixelRatio(Math.min(1.25, dpr));
      renderer.shadowMap.enabled = true;
    }
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    if (window.World && window.World.setShadowQuality) window.World.setShadowQuality(q);
  }
  applyGraphics();
  window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    applyGraphics();
  });

  // Build World, Tower, Combat
  try { window.World.init(scene, renderer); } catch (e) { console.error("World init", e); }
  applyGraphics();
  try { window.Tower.init(scene); window.Tower.rebuildFromState(state); } catch (e) { console.error("Tower init", e); }
  try { window.Combat.init(scene); } catch (e) { console.error("Combat init", e); }

  // Player state & 3D Iron Man Hero mesh
  const suitDef = () => window.GAME_DATA.SUITS.find((s) => s.id === state.equippedSuit) || window.GAME_DATA.SUITS[0];
  let heroMesh = window.Models.createIronHero(suitDef());
  scene.add(heroMesh);

  function calcMaxHp() {
    return suitDef().hp + Math.max(0, (state.level || 1) - 1) * 24;
  }
  function calcMaxEnergy() {
    return suitDef().energy + Math.max(0, (state.level || 1) - 1) * 12;
  }

  const player = {
    pos: new THREE.Vector3(0, 0, 14.5),
    vy: 0,
    yaw: Math.PI,
    flying: false,
    flyUp: false,
    flyDown: false,
    hp: calcMaxHp(),
    maxHp: calcMaxHp(),
    energy: calcMaxEnergy(),
    maxEnergy: calcMaxEnergy(),
    walkPhase: 0,
    punchAnim: 0,
    ridingVehicle: null,
    dead: false,
  };

  // Multiplayer (optional layer; single-player works without it)
  if (window.Multiplayer) {
    try { window.Multiplayer.init(scene, player, () => {
      teleportSafe("tower");
      player.hp = player.maxHp;
      player.energy = player.maxEnergy;
      player.dead = false;
    }); } catch (e) { console.error("Multiplayer init", e); window.Multiplayer = null; }
  }

  function swapSuitMesh(sDef) {
    scene.remove(heroMesh);
    heroMesh = window.Models.createIronHero(sDef);
    scene.add(heroMesh);
    player.maxHp = sDef.hp + Math.max(0, (state.level || 1) - 1) * 24;
    player.maxEnergy = sDef.energy + Math.max(0, (state.level || 1) - 1) * 12;
    player.hp = player.maxHp;
    player.energy = player.maxEnergy;
  }

  function teleportSafe(dest) {
    if (player.ridingVehicle) {
      const v = player.ridingVehicle;
      player.ridingVehicle = null;
      if (window.Collisions) window.Collisions.updateCircle("veh_" + v.id, v.mesh.position.x, v.mesh.position.z, true);
    }
    player.flying = false;
    player.vy = 0;
    if (dest === "city") {
      player.pos.set(0, 0, 38);
      window.UI.toast("🏙️ Teleported to City!", "#38f2ff");
    } else {
      player.pos.set(0, 0, 14.5);
      window.UI.toast("🏠 Teleported to Tower!", "#4ade80");
    }
    if (window.Collisions) window.Collisions.resolve(player.pos, 0.72, 2.0);
    window.AudioFX.teleport();
  }

  // ---- ORBIT CAMERA ONLY (NO pinch zoom! Zoom comes ONLY from Settings slider!) ----
  let camYaw = 0;
  let camPitch = 0.44;
  let photoMode = false;
  let camTouchId = null;
  let camLastX = 0;
  let camLastY = 0;
  let mouseCamDrag = false;

  function clampZoom(z) {
    return Math.max(8.5, Math.min(26, z));
  }

  canvas.addEventListener("touchstart", (e) => {
    if ((!window.GAME_STARTED && !photoMode) || window.GAME_PAUSED) return;
    if (camTouchId === null && e.changedTouches.length > 0) {
      const t = e.changedTouches[0];
      camTouchId = t.identifier;
      camLastX = t.clientX;
      camLastY = t.clientY;
    }
  }, { passive: true });

  canvas.addEventListener("touchmove", (e) => {
    if ((!window.GAME_STARTED && !photoMode) || window.GAME_PAUSED) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === camTouchId) {
        camYaw -= (t.clientX - camLastX) * 0.0072;
        camPitch = Math.max(0.18, Math.min(1.05, camPitch + (t.clientY - camLastY) * 0.0055));
        camLastX = t.clientX;
        camLastY = t.clientY;
      }
    }
  }, { passive: true });

  function endCamTouch(e) {
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === camTouchId) camTouchId = null;
    }
  }
  canvas.addEventListener("touchend", endCamTouch);
  canvas.addEventListener("touchcancel", endCamTouch);

  // Desktop mouse orbit fallback (NO wheel zoom!)
  canvas.addEventListener("mousedown", (e) => {
    mouseCamDrag = true;
    camLastX = e.clientX;
    camLastY = e.clientY;
  });
  window.addEventListener("mousemove", (e) => {
    if (!mouseCamDrag || (!window.GAME_STARTED && !photoMode) || window.GAME_PAUSED) return;
    camYaw -= (e.clientX - camLastX) * 0.007;
    camPitch = Math.max(0.18, Math.min(1.05, camPitch + (e.clientY - camLastY) * 0.005));
    camLastX = e.clientX;
    camLastY = e.clientY;
  });
  window.addEventListener("mouseup", () => { mouseCamDrag = false; });

  // Keyboard support
  const keys = {};
  window.addEventListener("keydown", (e) => { keys[e.code] = true; });
  window.addEventListener("keyup", (e) => { keys[e.code] = false; });

  // Network / Internet Blocker Gate
  function checkNetwork(onlineOverride) {
    const online = onlineOverride !== undefined ? onlineOverride : window.Bridge.isOnline();
    window.GAME_OFFLINE = !online;
    document.getElementById("offlineScreen").classList.toggle("hidden", online);
  }
  window.__onNativeNetwork = (online) => checkNetwork(online);
  window.addEventListener("online", () => checkNetwork(true));
  window.addEventListener("offline", () => checkNetwork(false));
  document.getElementById("btnRetryNet").onclick = () => {
    window.Bridge.checkNetworkNow();
    checkNetwork();
  };
  checkNetwork();

  window.__onNativePause = () => {
    window.Bridge.saveGame(state);
  };
  window.__onNativeBack = () => {
    if (photoMode) { exitPhotoMode(); return true; }
    if (window.UI.isModalLocked && window.UI.isModalLocked()) return true; // Never cancel Revive or active Ad!
    if (window.UI.hasOpenModal()) { window.UI.closeModal(false); return true; }
    return false;
  };

  // Apply UI language & control size/opacity preferences immediately
  window.UI.initJoystick();
  window.UI.applyLanguage();
  window.UI.applyControlPrefs(state);

  // ---- LOADING SEQUENCE -> FIREBASE REMOTE CONFIG -> FORCE UPDATE -> BROADCAST -> START SCREEN ----
  async function runBootSequence() {
    const bar = document.getElementById("loadBarFill");
    const status = document.getElementById("loadStatusTxt");
    const loadScr = document.getElementById("loadingScreen");
    const titleScr = document.getElementById("titleScreen");

    const step = (pct, msg) => {
      if (bar) bar.style.width = pct + "%";
      if (status) status.textContent = msg;
    };

    try {
    step(22, "Loading 3D Iron Tower & City...");
    await new Promise((r) => setTimeout(r, 280));
    step(55, "Connecting to Firebase Server...");
    if (window.FirebaseServer) {
      await window.FirebaseServer.fetchRemoteConfig();
    }
    step(82, "Applying Server Settings...");
    window.UI.applyControlPrefs(state);
    await new Promise((r) => setTimeout(r, 260));
    step(100, "Ready!");
    await new Promise((r) => setTimeout(r, 220));

    if (loadScr) loadScr.classList.add("hidden");

    // 1. Check Force Update first!
    if (window.FirebaseServer && window.FirebaseServer.needsForceUpdate()) {
      const cfg = window.FirebaseServer.getConfig();
      window.UI.showForceUpdate(cfg.update_message, cfg.update_url);
      return;
    }

    // 2. Show Premium Start Screen
    if (titleScr) titleScr.classList.remove("hidden");

    // 3. Show Broadcast Popup first on open (auto-closes after 5s or manual Close)
    if (window.FirebaseServer && window.FirebaseServer.hasBroadcast()) {
      const cfg = window.FirebaseServer.getConfig();
      window.UI.showBroadcastPopup(cfg.broadcast_message);
    }
    } catch (e) {
      console.error("Boot", e);
      if (loadScr) loadScr.classList.add("hidden");
      if (titleScr) titleScr.classList.remove("hidden");
    }
    window.__GAME_BOOTED = true;
  }
  runBootSequence();

  // Weekend auto bonus event detection (Sat/Sun)
  const dow = new Date().getDay();
  if (dow === 0 || dow === 6) {
    const wk = window.GAME_DATA.EVENTS.find((e) => e.id === "weekendBonus");
    if (wk) window.ACTIVE_EVENT = Object.assign({ remain: 600 }, wk);
  }

  // Title & Language Buttons
  document.getElementById("langEnBtn").onclick = () => { state.settings.lang = "en"; window.UI.applyLanguage(); window.Bridge.saveGame(state); };
  document.getElementById("langHiBtn").onclick = () => { state.settings.lang = "hi"; window.UI.applyLanguage(); window.Bridge.saveGame(state); };
  document.getElementById("btnPlayGame").onclick = () => {
    window.AudioFX.unlock();
    if (!window.Bridge.isOnline()) return checkNetwork(false);
    window.GAME_STARTED = true;
    document.getElementById("titleScreen").classList.add("hidden");
    document.getElementById("hud").classList.remove("hidden");
    window.UI.applyControlPrefs(state);
    if (pendingOfflineCash > 10) {
      window.UI.openOfflineEarnings(pendingOfflineCash, state);
      pendingOfflineCash = 0;
    }
  };

  // Account + cloud save (guest play bina account ke bhi chalta hai)
  function applyCloudState(cloud) {
    if (!cloud || typeof cloud !== "object") return;
    const merged = Object.assign(defaultState(), cloud);
    merged.settings = Object.assign(defaultState().settings, cloud.settings || {});
    Object.keys(state).forEach((k) => { delete state[k]; });
    Object.assign(state, merged);
    window.GAME_STATE = state;
    try { window.Tower.rebuildFromState(state); } catch (e) { console.error("Cloud tower", e); }
    try { swapSuitMesh(suitDef()); } catch (e) { console.error("Cloud suit", e); }
    applyGraphics();
    window.UI.applyLanguage();
    window.UI.applyControlPrefs(state);
    window.Bridge.saveGame(state);
  }
  if (window.Account) {
    try { window.Account.init({ applyState: applyCloudState }); }
    catch (e) { console.error("Account init", e); }
  }
  ["btnAccount", "btnAccountTitle"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.onclick = () => {
      try { if (window.Account) window.Account.openAccountModal(); } catch (e) { console.error(e); }
    };
  });

  // HUD Button Wiring
  const shopCallbacks = { onSuitChange: swapSuitMesh };
  document.getElementById("btnShop").onclick = () => window.UI.openShop("suits", state, shopCallbacks);
  document.getElementById("btnMissions").onclick = () => window.UI.openMissions(state);
  document.getElementById("btnDaily").onclick = () => window.UI.openDaily(state);
  document.getElementById("btnSpin").onclick = () => window.UI.openSpin(state);
  document.getElementById("btnBadges").onclick = () => window.UI.openAchievements(state);
  document.getElementById("btnPrestige").onclick = () => window.UI.openPrestige(state, () => {
    const keepPrestige = (state.prestige || 0) + 1;
    const keepSettings = state.settings;
    const keepSuits = state.ownedSuits;
    const keepCrystals = (state.crystals || 0) + 10;
    state = defaultState();
    state.prestige = keepPrestige;
    state.settings = keepSettings;
    state.ownedSuits = keepSuits;
    state.crystals = keepCrystals;
    state.tutorialStep = 4;
    window.GAME_STATE = state;
    window.Tower.rebuildFromState(state);
    window.Combat.init(scene);
    teleportSafe("tower");
    player.maxHp = calcMaxHp();
    player.maxEnergy = calcMaxEnergy();
    player.hp = player.maxHp;
    player.energy = player.maxEnergy;
    window.Bridge.saveGame(state);
    window.AudioFX.floorDone();
    window.UI.toast(`⭐ PRESTIGE ${keepPrestige}! Permanent +${keepPrestige * 35}% Cash!`, "#fde047");
  });
  document.getElementById("btnSettings").onclick = () => window.UI.openSettings(state, applyGraphics, teleportSafe);
  ["btnMulti", "hudMpPill"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.onclick = () => {
      try { if (window.Multiplayer) window.Multiplayer.openJoinModal(); } catch (e) { console.error(e); }
    };
  });
  document.getElementById("hudLockPill").onclick = () => {
    if (window.Tower.isNearDoor(player.pos)) {
      const ld = window.GAME_DATA.LOCK_LEVELS[(state.lockLevel || 1) - 1];
      state.lockTimer = ld.duration;
      window.AudioFX.lock();
      if (state.tutorialStep === 2) state.tutorialStep = 3;
      window.UI.toast(`🔒 ${window.t("lockRestored")}`, "#4ade80");
    } else {
      window.UI.openShop("security", state, shopCallbacks);
    }
  };
  document.getElementById("hudBossPill").onclick = () => window.Combat.summonBoss();

  // Quick Ad Boost Buttons
  document.getElementById("btnAdDouble").onclick = () => window.Bridge.showRewardedAd("2X Money (120s)", () => {
    state.doubleMoneyTimer = (state.doubleMoneyTimer || 0) + 120;
    window.UI.toast("💰 2X Cash Boost ON (120s)!", "#fde047");
  });
  document.getElementById("btnAdTurbo").onclick = () => window.Bridge.showRewardedAd("Free Turbo Machine", () => {
    state.turboMachineTimer = 180;
    window.Tower.updateTurboMachine(state);
    window.UI.toast("⚡ Free Turbo Machine Active!", "#fde047");
  });
  document.getElementById("btnAdHeal").onclick = () => window.Bridge.showRewardedAd("Full HP", () => {
    player.hp = player.maxHp;
    window.AudioFX.heal();
    window.UI.toast("💚 Full Health!", "#4ade80");
  });
  document.getElementById("btnAdEnergy").onclick = () => window.Bridge.showRewardedAd("Full Energy", () => {
    player.energy = player.maxEnergy;
    window.AudioFX.heal();
    window.UI.toast("⚡ Full Energy!", "#38f2ff");
  });

  // Action Buttons
  function toggleFly() {
    if ((state.floorsDone || 0) < 1) {
      window.UI.toast("Build Floor 1 to unlock Flying!", "#38bdf8");
      return;
    }
    player.flying = !player.flying;
    if (player.flying && player.pos.y < 1.2) player.pos.y = 2.0;
    window.AudioFX.teleport();
  }
  document.getElementById("btnPunch").onclick = () => {
    if (player.dead || window.GAME_PAUSED) return;
    window.Combat.doPunch(player, state);
    try { if (window.Multiplayer) window.Multiplayer.tryAttack(24 + (state.level || 1) * 4, 3.6); } catch (e) { console.error(e); }
  };
  document.getElementById("btnJump").onclick = () => {
    if (player.dead || player.flying || window.GAME_PAUSED) return;
    if (player.vy === 0) {
      player.vy = 13.5;
      window.AudioFX.vibrate(18);
    }
  };
  document.getElementById("btnFly").onclick = () => { if (!window.GAME_PAUSED) toggleFly(); };
  const flyUpBtn = document.getElementById("btnFlyUp");
  const flyDnBtn = document.getElementById("btnFlyDown");
  flyUpBtn.addEventListener("touchstart", () => { player.flyUp = true; });
  flyUpBtn.addEventListener("touchend", () => { player.flyUp = false; });
  flyUpBtn.addEventListener("mousedown", () => { player.flyUp = true; });
  flyUpBtn.addEventListener("mouseup", () => { player.flyUp = false; });
  flyDnBtn.addEventListener("touchstart", () => { player.flyDown = true; });
  flyDnBtn.addEventListener("touchend", () => { player.flyDown = false; });
  flyDnBtn.addEventListener("mousedown", () => { player.flyDown = true; });
  flyDnBtn.addEventListener("mouseup", () => { player.flyDown = false; });

  // Photo Mode
  function exitPhotoMode() {
    photoMode = false;
    document.getElementById("photoBar").classList.add("hidden");
    document.getElementById("hud").classList.remove("hidden");
  }
  document.getElementById("btnPhoto").onclick = () => {
    photoMode = true;
    document.getElementById("hud").classList.add("hidden");
    document.getElementById("photoBar").classList.remove("hidden");
  };
  document.getElementById("btnExitPhoto").onclick = exitPhotoMode;
  document.getElementById("btnSnapPhoto").onclick = () => {
    renderer.render(scene, camera);
    const url = canvas.toDataURL("image/png");
    const ok = window.Bridge.savePhoto(url);
    window.AudioFX.chest();
    window.UI.toast(ok ? "📸 Photo Saved!" : "Photo ready!", "#4ade80");
  };

  function handlePlayerDefeated() {
    if (player.dead) return;
    player.dead = true;
    const coinCost = 150 + (state.floorsDone || 0) * 180;
    window.UI.openDefeatedModal(
      coinCost,
      state.money || 0,
      // Option 1: Revive via Ad
      () => {
        player.dead = false;
        player.hp = player.maxHp;
        player.energy = player.maxEnergy;
        window.UI.toast("❤️ Revived! Zero money lost!", "#4ade80");
      },
      // Option 2: Revive with Coins
      () => {
        state.money = Math.max(0, (state.money || 0) - coinCost);
        player.dead = false;
        player.hp = player.maxHp;
        player.energy = player.maxEnergy;
        window.Bridge.saveGame(state);
        window.UI.toast(`💰 Revived (-$${coinCost})!`, "#fde047");
      },
      // Option 3: Go to Tower
      () => {
        const loss = Math.min(800, Math.round((state.money || 0) * 0.1));
        state.money = Math.max(0, (state.money || 0) - loss);
        teleportSafe("tower");
        player.dead = false;
        player.hp = player.maxHp;
        player.energy = player.maxEnergy;
        window.Bridge.saveGame(state);
        window.UI.toast(`Woke up at Tower (-$${loss})`, "#f59e0b");
      }
    );
  }

  let saveTimer = 0;
  let eventTimer = 90;
  let titleSpin = 0;
  let lastT = performance.now();

  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;

    if (window.GAME_OFFLINE) return;

    // Scenic orbit behind Loading / Premium Start Screen
    if (!window.GAME_STARTED) {
      titleSpin += dt * 0.25;
      window.World.update(dt, player.pos, state);
      camera.position.set(Math.sin(titleSpin) * 24, 11.5, Math.cos(titleSpin) * 24 + 4);
      camera.lookAt(0, 4.0, 0);
      renderer.render(scene, camera);
      return;
    }

    // REAL PAUSE when Settings / any modal / Revive is active!
    if (window.GAME_PAUSED || player.dead) {
      renderer.render(scene, camera);
      return;
    }

    // ---- CAMERA-RELATIVE MOVEMENT VECTOR ----
    const joy = window.UI.getJoystick();
    let ix = joy.x;
    let iz = joy.y;
    if (keys["KeyA"] || keys["ArrowLeft"]) ix -= 1;
    if (keys["KeyD"] || keys["ArrowRight"]) ix += 1;
    if (keys["KeyW"] || keys["ArrowUp"]) iz -= 1;
    if (keys["KeyS"] || keys["ArrowDown"]) iz += 1;
    if (keys["Space"]) { if (!player.flying && player.vy === 0) player.vy = 13.5; }
    if (keys["KeyF"]) {
      window.Combat.doPunch(player, state);
      try { if (window.Multiplayer) window.Multiplayer.tryAttack(24 + (state.level || 1) * 4, 3.6); } catch (e) { console.error(e); }
      keys["KeyF"] = false;
    }

    const mag = Math.hypot(ix, iz);
    if (mag > 1) { ix /= mag; iz /= mag; }

    const fwdX = -Math.sin(camYaw);
    const fwdZ = -Math.cos(camYaw);
    const rightX = Math.cos(camYaw);
    const rightZ = -Math.sin(camYaw);
    const moveDirX = rightX * ix + fwdX * (-iz);
    const moveDirZ = rightZ * ix + fwdZ * (-iz);

    const sDef = suitDef();
    const buffs = window.Combat.getBuffs();
    let moveSpeed = (player.ridingVehicle ? player.ridingVehicle.speed : 11.2) * sDef.speed * (buffs.fastRun > 0 ? 1.55 : 1.0);
    if (player.flying) moveSpeed *= 1.45;

    if (!photoMode && mag > 0.08) {
      player.pos.x += moveDirX * moveSpeed * dt;
      player.pos.z += moveDirZ * moveSpeed * dt;
      const targetYaw = Math.atan2(moveDirX, moveDirZ);
      let yawDiff = targetYaw - player.yaw;
      while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
      while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
      player.yaw += yawDiff * Math.min(1, dt * 11);
      player.walkPhase += dt * moveSpeed * 1.15;
    }

    // Resolve solid collisions
    if (window.Collisions) {
      const entityR = player.ridingVehicle ? (player.ridingVehicle.id === "car" ? 1.75 : 1.05) : 0.72 * (sDef.scale || 1.0);
      const ignoreVeh = player.ridingVehicle ? "veh_" + player.ridingVehicle.id : undefined;
      window.Collisions.resolve(player.pos, entityR, 2.1, { ignoreVehicleId: ignoreVeh });
    }

    // Vertical physics / Flying
    const floorGround = (player.pos.x > -8.2 && player.pos.x < 8.2 && player.pos.z > -8.2 && player.pos.z < 8.2)
      ? Math.max(0, Math.floor((player.pos.y + 0.6) / window.GAME_DATA.FLOOR_HEIGHT)) * window.GAME_DATA.FLOOR_HEIGHT
      : 0;
    const clampedGround = floorGround > (state.floorsDone || 0) * window.GAME_DATA.FLOOR_HEIGHT ? 0 : floorGround;

    if (player.flying) {
      if (player.flyUp || keys["KeyE"]) player.pos.y += 14 * dt;
      if (player.flyDown || keys["KeyQ"]) player.pos.y -= 14 * dt;
      player.pos.y = Math.max(clampedGround + 0.4, Math.min(48, player.pos.y));
      player.energy = Math.max(0, player.energy - 1.8 * dt);
      if (player.energy <= 0.1) player.flying = false;
    } else {
      player.vy -= 30 * dt;
      player.pos.y += player.vy * dt;
      if (player.pos.y <= clampedGround) {
        player.pos.y = clampedGround;
        player.vy = 0;
      }
      player.energy = Math.min(player.maxEnergy, player.energy + (12 + (state.level || 1) * 0.7) * dt);
      if (Math.hypot(player.pos.x, player.pos.z) < 12) {
        player.hp = Math.min(player.maxHp, player.hp + 2.5 * dt);
      }
    }

    if (player.ridingVehicle) {
      player.ridingVehicle.mesh.position.set(player.pos.x, 0, player.pos.z);
      player.ridingVehicle.mesh.rotation.y = player.yaw;
      // Spin the ridden vehicle's wheels while moving
      if (mag > 0.08 && player.ridingVehicle.mesh.userData.wheels) {
        player.ridingVehicle.mesh.userData.wheels.forEach((w) => {
          w.rotation.x += (moveSpeed * dt) / (w.userData.radius || 0.35);
        });
      }
      if (window.Collisions) window.Collisions.updateCircle("veh_" + player.ridingVehicle.id, player.pos.x, player.pos.z, false);
      heroMesh.position.set(player.pos.x, 0.55, player.pos.z);
    } else {
      heroMesh.position.copy(player.pos);
    }
    heroMesh.rotation.y = player.yaw;

    // Smooth hero animation
    const ud = heroMesh.userData;
    const moving = mag > 0.08;
    ud.shieldDome.visible = buffs.shield > 0;
    const wantInvisible = buffs.invisible > 0;
    if (ud._invisibleApplied !== wantInvisible) {
      ud._invisibleApplied = wantInvisible;
      heroMesh.traverse((o) => {
        if (o.isMesh && o.material && o.material !== ud.shieldDome.material) {
          o.material.transparent = wantInvisible;
          o.material.opacity = wantInvisible ? 0.28 : 1.0;
        }
      });
    }

    if (player.flying) {
      ud.body.rotation.x = THREE.MathUtils.lerp(ud.body.rotation.x, moving ? 1.1 : 0.22, dt * 8);
      ud.armL.pivot.rotation.x = -0.35;
      ud.armR.pivot.rotation.x = -0.35;
      ud.legL.pivot.rotation.x = 0.12;
      ud.legR.pivot.rotation.x = 0.18;
      ud.backFlames.forEach((f) => { f.visible = true; f.scale.y = 0.8 + Math.random() * 0.65; });
      ud.bootFlames.forEach((f) => { f.visible = true; f.scale.y = 0.8 + Math.random() * 0.55; });
    } else {
      ud.body.rotation.x = THREE.MathUtils.lerp(ud.body.rotation.x, moving ? 0.14 : 0, dt * 10);
      ud.backFlames.forEach((f) => (f.visible = false));
      ud.bootFlames.forEach((f) => (f.visible = false));
      if (moving) {
        const sw = Math.sin(player.walkPhase);
        ud.legL.pivot.rotation.x = sw * 0.62;
        ud.legR.pivot.rotation.x = -sw * 0.62;
        ud.armL.pivot.rotation.x = -sw * 0.45;
        ud.armR.pivot.rotation.x = sw * 0.45;
        ud.body.position.y = Math.abs(sw) * 0.09;
      } else {
        ud.legL.pivot.rotation.x = 0;
        ud.legR.pivot.rotation.x = 0;
        ud.armL.pivot.rotation.x = Math.sin(now * 0.002) * 0.06;
        ud.armR.pivot.rotation.x = -Math.sin(now * 0.002) * 0.06;
        ud.body.position.y = Math.sin(now * 0.003) * 0.04;
      }
    }
    if (player.punchAnim > 0) {
      player.punchAnim -= dt;
      ud.armR.pivot.rotation.x = -1.55;
      ud.armR.pivot.rotation.z = -0.25;
    } else {
      ud.armR.pivot.rotation.z = 0;
    }

    // Subsystems update
    window.World.update(dt, player.pos, state);
    window.Tower.update(
      dt,
      player.pos,
      state,
      (doneFloor) => {
        if (doneFloor === 1 && state.tutorialStep < 3) state.tutorialStep = 2;
        window.Bridge.maybeShowInterstitial(true);
      },
      () => {
        if (state.tutorialStep === 1) state.tutorialStep = 2;
        if (window.Collisions) window.Collisions.resolve(player.pos, 0.75, 2.0);
      }
    );
    window.Combat.update(dt, player, state, handlePlayerDefeated);
    try { if (window.Multiplayer) window.Multiplayer.update(dt); } catch (e) { console.error("Multiplayer update", e); window.Multiplayer = null; }

    // Tutorial checks
    if (state.tutorialStep === 0 && state.totalEarned > 10) state.tutorialStep = 1;
    if (state.tutorialStep === 3 && (state.kills || 0) >= 1) {
      state.tutorialStep = 4;
      state.money += 180;
      state.crystals += 1;
      window.AudioFX.floorDone();
      window.UI.toast("🎉 Tutorial Complete! +$180 +1💎!", "#fde047");
    }

    // Level Up check
    const xpNeed = 100 + ((state.level || 1) - 1) * 75;
    if ((state.xp || 0) >= xpNeed) {
      state.xp -= xpNeed;
      state.level = (state.level || 1) + 1;
      const bonus = 100 * state.level;
      state.money += bonus;
      state.crystals = (state.crystals || 0) + 1;
      player.maxHp = calcMaxHp();
      player.hp = player.maxHp;
      player.maxEnergy = calcMaxEnergy();
      player.energy = player.maxEnergy;
      window.AudioFX.floorDone();
      window.UI.toast(`⭐ LEVEL UP ${state.level}! +HP +PWR +$${bonus} +1💎`, "#fde047");
    }

    // Live Events rotation (Double Money, Boss, Thief, Festival, Weekend, Crystal Meteor, Golden Villains!)
    if (window.ACTIVE_EVENT) {
      window.ACTIVE_EVENT.remain -= dt;
      if (window.ACTIVE_EVENT.remain <= 0) window.ACTIVE_EVENT = null;
    } else {
      eventTimer -= dt;
      if (eventTimer <= 0) {
        eventTimer = 105 + Math.random() * 45;
        // Boss / Golden Villains events are night-only (monsters sleep in day)
        const pool = window.GAME_DATA.EVENTS.filter((e) =>
          window.IS_NIGHT || (e.id !== "bossEvent" && e.id !== "goldenVillains"));
        const ev = pool[Math.floor(Math.random() * pool.length)];
        window.ACTIVE_EVENT = Object.assign({ remain: ev.duration }, ev);
        window.UI.toast(`🔥 EVENT: ${state.settings.lang === "hi" ? ev.hi : ev.en}`, ev.color);
        if (ev.id === "bossEvent") window.Combat.summonBoss();
        if (ev.id === "thiefEvent") window.Combat.spawnThief(state);
      }
    }

    // Contextual Prompt
    let promptLabel = null;
    let promptCb = null;
    if (player.ridingVehicle) {
      promptLabel = `🚪 ${window.t("exitVehicle")}`;
      promptCb = () => {
        const v = player.ridingVehicle;
        player.ridingVehicle = null;
        if (window.Collisions) {
          window.Collisions.updateCircle("veh_" + v.id, v.mesh.position.x, v.mesh.position.z, true);
          player.pos.x += 1.9;
          window.Collisions.resolve(player.pos, 0.72, 2.0);
        }
      };
    } else if (window.Tower.isNearDoor(player.pos) && (state.lockTimer || 0) < 10) {
      promptLabel = `🔒 ${window.t("relock")}`;
      promptCb = () => {
        const ld = window.GAME_DATA.LOCK_LEVELS[(state.lockLevel || 1) - 1];
        state.lockTimer = ld.duration;
        window.AudioFX.lock();
        if (state.tutorialStep === 2) state.tutorialStep = 3;
        window.UI.toast(`🔒 ${window.t("lockRestored")}`, "#4ade80");
      };
    } else if (window.Tower.isNearLift(player.pos)) {
      promptLabel = `🛗 ${window.t("enterLift")}`;
      promptCb = () => window.Tower.useLift(player.pos, state);
    } else {
      const chest = window.World.getChests().find((c) => !c.opened && Math.hypot(player.pos.x - c.x, player.pos.z - c.z) < 3.4);
      if (chest) {
        promptLabel = `🎁 ${window.t("openChest")}`;
        promptCb = () => {
          chest.opened = true;
          chest.mesh.visible = false;
          state.money += chest.reward;
          state.totalEarned += chest.reward;
          state.crystals += chest.crystals;
          state.chestsOpened = (state.chestsOpened || 0) + 1;
          window.AudioFX.chest();
          window.Combat.burst(chest.x, 1.0, chest.z, 0xfde047, 22);
          window.UI.toast(`🎁 +$${chest.reward} +${chest.crystals}💎!`, "#fde047");
        };
      } else {
        const sp = window.World.getSecretPos();
        if ((state.floorsDone || 0) >= 1 && !state.secretClaimed && Math.hypot(player.pos.x - sp.x, player.pos.z - sp.z) < 3.6) {
          promptLabel = `🗝️ ${window.t("secretRoom")}`;
          promptCb = () => {
            state.secretClaimed = true;
            state.money += 850;
            state.totalEarned += 850;
            state.crystals += 3;
            window.AudioFX.floorDone();
            window.UI.toast("🗝️ SECRET VAULT: +$850 +3💎!", "#fde047");
            window.Bridge.saveGame(state);
          };
        } else {
          const veh = window.World.getVehicles().find((v) => v.unlocked && Math.hypot(player.pos.x - v.mesh.position.x, player.pos.z - v.mesh.position.z) < 3.4);
          if (veh) {
            promptLabel = `🏍️ ${window.t("drive")} ${veh.name}`;
            promptCb = () => { player.ridingVehicle = veh; player.flying = false; window.AudioFX.lock(); };
          }
        }
      }
    }
    window.UI.setContextPrompt(promptLabel, promptCb);

    // Orbit camera follow (zoom EXCLUSIVELY from Settings slider!)
    const dist = clampZoom(state.settings.cameraZoom + (player.flying ? 3.0 : 0)) * (camera.aspect < 1 ? 0.82 : 1); // portrait: closer so hero is clearly visible
    const horiz = Math.cos(camPitch) * dist;
    const vert = Math.sin(camPitch) * dist + 1.8;
    const desiredCam = new THREE.Vector3(
      player.pos.x + Math.sin(camYaw) * horiz,
      Math.max(1.2, player.pos.y + vert),
      player.pos.z + Math.cos(camYaw) * horiz
    );
    camera.position.lerp(desiredCam, photoMode ? 0.16 : 0.18);
    if (window.SCREEN_SHAKE > 0) {
      camera.position.x += (Math.random() - 0.5) * window.SCREEN_SHAKE;
      camera.position.y += (Math.random() - 0.5) * window.SCREEN_SHAKE;
      window.SCREEN_SHAKE = Math.max(0, window.SCREEN_SHAKE - dt * 2.2);
    }
    camera.lookAt(player.pos.x, player.pos.y + 1.7, player.pos.z);
    window.CAMERA_POS.copy(camera.position);

    // Auto-save every 10s
    saveTimer += dt;
    if (saveTimer > 10) {
      saveTimer = 0;
      window.Bridge.saveGame(state);
    }

    window.UI.updateHUD(player, state, (pid) => {
      window.Combat.castPower(pid, player, state, toggleFly);
      const pDef = window.GAME_DATA.POWERS.find((p) => p.id === pid);
      if (pDef && pDef.dmg > 0 && window.Multiplayer) {
        try { window.Multiplayer.tryAttack(pDef.dmg * 0.7, 15); } catch (e) { console.error(e); }
      }
    });
    renderer.render(scene, camera);
  }

  requestAnimationFrame(animate);
})();
