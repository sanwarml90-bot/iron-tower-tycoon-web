/* Iron Tower Tycoon - Multiplayer (Firestore presence, player plots, remote
   towers, house-lock barrier, PvP punch/power combat).
   No custom server: static site + Firestore REST. Single-player keeps
   working if join fails or the network drops. */
window.Multiplayer = (function () {
  const PROJECT_ID = "iron-tower-tycoon";
  const COLLECTION = "mp_players";
  const POLL_MS = 1600;
  const PUBLISH_MS = 1100;
  const STALE_MS = 14000;

  // 8 player plots in the north/south Player Towers district.
  const PLOTS = [
    { x: -57, z: 94 }, { x: -19, z: 94 }, { x: 19, z: 94 }, { x: 57, z: 94 },
    { x: -57, z: -94 }, { x: -19, z: -94 }, { x: 19, z: -94 }, { x: 57, z: -94 },
  ];
  const PLOT_COLORS = [
    ["#7c2d12", "#fde68a"], ["#164e63", "#a5f3fc"], ["#365314", "#bef264"], ["#581c87", "#f5d0fe"],
    ["#7f1d1d", "#fecaca"], ["#1e3a8a", "#bfdbfe"], ["#713f12", "#fef08a"], ["#134e4a", "#99f6e4"],
  ];

  let scene = null;
  let player = null;
  let onRespawn = null;
  let joined = false;
  let joining = false;
  let myId = "";
  let myName = "";
  let myPlot = 0;
  let joinTime = 0;
  let punchCounter = 0;
  let attackCooldown = 0;
  let lastHitId = "";
  let lastKillId = "";
  let publishTimer = null;
  let pollTimer = null;
  let lastPublishAt = 0;
  let lastPublishKey = "";
  let lastStateKey = "";
  const remotes = new Map(); // id -> remote record
  let watchList = []; // online players seen before joining (for list/minimap)
  let watchTimer = null;
  let ownLabel = null;
  let ownLabelName = "";
  let selfTower = null;
  let selfTowerKey = "";

  const $ = (id) => document.getElementById(id);
  const state = () => window.GAME_STATE || {};
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function apiKey() {
    return (window.FirebaseServer && window.FirebaseServer.API_KEY) || "";
  }
  function docUrl(id) {
    return "https://firestore.googleapis.com/v1/projects/" + PROJECT_ID +
      "/databases/(default)/documents/" + COLLECTION + "/" + encodeURIComponent(id) +
      "?key=" + apiKey();
  }
  function listUrl() {
    return "https://firestore.googleapis.com/v1/projects/" + PROJECT_ID +
      "/databases/(default)/documents/" + COLLECTION + "?pageSize=50&key=" + apiKey();
  }
  function timeoutFetch(url, opts, ms) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("timeout")), ms || 6000);
      fetch(url, opts || {}).then((r) => { clearTimeout(timer); resolve(r); })
        .catch((e) => { clearTimeout(timer); reject(e); });
    });
  }
  function encField(v) {
    if (typeof v === "boolean") return { booleanValue: v };
    if (typeof v === "number") {
      return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
    }
    return { stringValue: String(v == null ? "" : v) };
  }
  // PATCH with updateMask: only listed fields change, inbox fields survive.
  async function patchDoc(id, obj) {
    const fields = {};
    const mask = [];
    Object.keys(obj).forEach((k) => {
      fields[k] = encField(obj[k]);
      mask.push("updateMask.fieldPaths=" + encodeURIComponent(k));
    });
    const res = await timeoutFetch(docUrl(id) + "&" + mask.join("&"), {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fields }),
    }, 6000);
    if (!res.ok) throw new Error("Firestore HTTP " + res.status);
    return res;
  }
  function parseDoc(doc) {
    const out = { id: (doc.name || "").split("/").pop() };
    const f = doc.fields || {};
    Object.keys(f).forEach((k) => {
      const v = f[k];
      if ("booleanValue" in v) out[k] = !!v.booleanValue;
      else if ("integerValue" in v) out[k] = parseInt(v.integerValue, 10);
      else if ("doubleValue" in v) out[k] = Number(v.doubleValue);
      else if ("stringValue" in v) out[k] = String(v.stringValue);
    });
    return out;
  }
  async function listPlayers() {
    const res = await timeoutFetch(listUrl(), { method: "GET" }, 6000);
    if (!res.ok) throw new Error("Firestore HTTP " + res.status);
    const json = await res.json();
    return (json.documents || []).map(parseDoc);
  }

  function sanitizeName(raw) {
    const clean = String(raw || "").replace(/[^a-zA-Z0-9 _\-]/g, "").trim().slice(0, 14);
    return clean || "Player" + Math.floor(100 + Math.random() * 900);
  }
  function toast(msg, color) {
    if (window.UI && window.UI.toast) window.UI.toast(msg, color || "#38f2ff");
  }
  function updatePill() {
    const pill = $("hudMpPill");
    if (!pill) return;
    const txt = $("hudMp");
    if (txt) txt.textContent = joined ? String(remotes.size + 1) + " online"
      : (watchList.length ? watchList.length + " online" : "JOIN");
    pill.classList.toggle("mp-on", joined);
  }

  // ---------- Player Towers district (pads, roads, signs, lamps) ----------
  function buildDistrict() {
    const g = new THREE.Group();
    const asphalt = new THREE.MeshStandardMaterial({
      map: window.Textures ? window.Textures.asphalt() : null, roughness: 0.88 });
    const walkMat = new THREE.MeshStandardMaterial({ color: 0x9aa5b1, roughness: 0.9 });
    const padMat = new THREE.MeshStandardMaterial({ color: 0x3d4a5c, roughness: 0.8 });
    const lineMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });

    [82, -82].forEach((z) => {
      const road = new THREE.Mesh(new THREE.PlaneGeometry(172, 10), asphalt);
      road.rotation.x = -Math.PI / 2;
      road.position.set(0, 0.012, z);
      road.receiveShadow = true;
      g.add(road);
      for (let x = -76; x <= 76; x += 8) {
        const dash = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.35), lineMat);
        dash.rotation.x = -Math.PI / 2;
        dash.position.set(x, 0.03, z);
        g.add(dash);
      }
      const walk = new THREE.Mesh(new THREE.BoxGeometry(172, 0.14, 1.7), walkMat);
      walk.position.set(0, 0.05, z + (z > 0 ? 5.8 : -5.8));
      walk.receiveShadow = true;
      g.add(walk);
    });
    // Paths from city to each plot row
    PLOTS.forEach((plot, i) => {
      const dir = plot.z > 0 ? 1 : -1;
      const path = new THREE.Mesh(new THREE.PlaneGeometry(5, 30), walkMat);
      path.rotation.x = -Math.PI / 2;
      path.position.set(plot.x, 0.02, dir * 72);
      path.receiveShadow = true;
      g.add(path);
      // Plot pad + glowing border + number sign
      const pad = new THREE.Mesh(new THREE.BoxGeometry(18, 0.18, 18), padMat);
      pad.position.set(plot.x, 0.02, plot.z);
      pad.receiveShadow = true;
      g.add(pad);
      const border = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.BoxGeometry(18.2, 0.1, 18.2)),
        new THREE.LineBasicMaterial({ color: 0x38bdf8 }));
      border.position.set(plot.x, 0.14, plot.z);
      g.add(border);
      if (window.Textures && window.Textures.signTex) {
        const sign = new THREE.Mesh(
          new THREE.PlaneGeometry(4.6, 1.05),
          new THREE.MeshBasicMaterial({
            map: window.Textures.signTex("PLOT " + (i + 1), "#0f172a", "#38f2ff"),
            side: THREE.DoubleSide }));
        sign.position.set(plot.x, 2.1, plot.z - dir * 9.4);
        g.add(sign);
        [-2.1, 2.1].forEach((off) => {
          const post = new THREE.Mesh(
            new THREE.CylinderGeometry(0.07, 0.07, 2.1, 8),
            new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.6, roughness: 0.4 }));
          post.position.set(plot.x + off, 1.05, plot.z - dir * 9.4);
          g.add(post);
        });
      }
    });
    // District entry signs
    if (window.Textures && window.Textures.signTex) {
      [[19, 64], [19, -64]].forEach(([x, z]) => {
        const sign = new THREE.Mesh(
          new THREE.PlaneGeometry(9, 1.7),
          new THREE.MeshBasicMaterial({
            map: window.Textures.signTex("PLAYER TOWERS", "#111827", "#facc15"),
            side: THREE.DoubleSide }));
        sign.position.set(x, 5.4, z);
        g.add(sign);
        [-4.2, 4.2].forEach((off) => {
          const post = new THREE.Mesh(
            new THREE.CylinderGeometry(0.12, 0.16, 5.4, 8),
            new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.65, roughness: 0.35 }));
          post.position.set(x + off, 2.7, z);
          g.add(post);
        });
      });
    }
    scene.add(g);
  }

  // ---------- Name / HP label sprite ----------
  function makeLabel() {
    const canvas = document.createElement("canvas");
    canvas.width = 320; canvas.height = 104;
    const tex = new THREE.CanvasTexture(canvas);
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: tex, transparent: true, depthTest: false }));
    sprite.scale.set(4.4, 1.43, 1);
    sprite.position.y = 3.25;
    sprite.renderOrder = 20;
    return { sprite, canvas, tex, key: "" };
  }
  function drawLabel(label, name, hp, maxHp, locked) {
    const key = name + "|" + Math.round(hp) + "|" + Math.round(maxHp) + "|" + (locked ? 1 : 0);
    if (label.key === key) return;
    label.key = key;
    const ctx = label.canvas.getContext("2d");
    ctx.clearRect(0, 0, 320, 104);
    ctx.fillStyle = "rgba(8,15,32,0.82)";
    ctx.fillRect(24, 4, 272, 66);
    ctx.strokeStyle = locked ? "#22c55e" : "#38bdf8";
    ctx.lineWidth = 4;
    ctx.strokeRect(24, 4, 272, 66);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 34px Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText((locked ? "🔒 " : "") + name, 160, 30, 258);
    // HP bar
    const frac = clamp(maxHp > 0 ? hp / maxHp : 0, 0, 1);
    ctx.fillStyle = "rgba(255,255,255,0.25)";
    ctx.fillRect(56, 52, 208, 11);
    ctx.fillStyle = frac > 0.45 ? "#22c55e" : frac > 0.2 ? "#f59e0b" : "#ef4444";
    ctx.fillRect(56, 52, 208 * frac, 11);
    label.tex.needsUpdate = true;
  }

  function ownDisplayName() {
    if (window.Account && window.Account.getDisplayName && window.Account.getDisplayName()) {
      return window.Account.getDisplayName();
    }
    if (myName) return myName;
    try {
      const saved = localStorage.getItem("iron_mp_name");
      if (saved) return saved;
    } catch (_) {}
    return "Tum";
  }
  function refreshOwnLabel() {
    if (!scene) return;
    if (!ownLabel) {
      ownLabel = makeLabel();
      scene.add(ownLabel.sprite);
    }
    const name = sanitizeName(ownDisplayName());
    ownLabelName = name;
    ownLabel.key = "";
    drawLabel(ownLabel, name, player ? player.hp : 100, player ? player.maxHp : 100, false);
  }

  // ---------- Remote / self tower on a plot ----------
  function disposeGroup(group) {
    group.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material && o.material.map && o.material.map.isCanvasTexture &&
          o.material.map !== (window.Textures && window.Textures.signTex ? o.material.map : null)) {
        // sign textures are cached/shared; only label textures are unique and
        // they live outside tower groups, so nothing to dispose here.
      }
      if (o.material && !o.material._mpShared) o.material.dispose();
    });
  }

  function buildPlotTower(ownerId, data, isSelf) {
    const plot = PLOTS[clamp(Math.round(data.plot || 0), 0, PLOTS.length - 1)];
    const rotY = plot.z > 0 ? Math.PI : 0; // door faces the district road
    const g = new THREE.Group();
    g.position.set(plot.x, 0, plot.z);
    g.rotation.y = rotY;

    const floors = clamp(Math.round(data.floors || 0), 0, 6);
    const pieces = Math.max(0, Math.round(data.pieces || 0));
    const locked = !!data.lock;
    const FH = 3.4;
    const W = 11;
    const pal = PLOT_COLORS[clamp(Math.round(data.plot || 0), 0, 7)];
    const wallMat = new THREE.MeshStandardMaterial({
      map: window.Textures ? window.Textures.buildingFacade(pal[0], pal[1]) : null,
      roughness: 0.55, metalness: 0.15 });
    const trimMat = window.Models.metalMat(0x38bdf8, 0.8, 0.25);
    const slabMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.75 });

    function box(w, h, d, mat, x, y, z) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      m.castShadow = true;
      m.receiveShadow = true;
      g.add(m);
      return m;
    }

    // Foundation
    box(12.4, 0.3, 12.4, slabMat, 0, 0.15, 0);

    const builtFloors = Math.max(floors, pieces > 0 ? 1 : 0);
    const totalH = Math.max(1.2, builtFloors * FH);
    if (builtFloors > 0) {
      for (let f = 0; f < builtFloors; f++) {
        const y0 = f * FH;
        box(W + 0.5, 0.24, W + 0.5, slabMat, 0, y0 + 0.12, 0); // floor slab
        // Back + side walls (window facade)
        box(W, FH, 0.32, wallMat, 0, y0 + FH / 2, -W / 2);
        box(0.32, FH, W, wallMat, -W / 2, y0 + FH / 2, 0);
        box(0.32, FH, W, wallMat, W / 2, y0 + FH / 2, 0);
        if (f === 0) {
          // Front wall with a real door gap in the middle
          const segW = (W - 2.3) / 2;
          box(segW, FH, 0.32, wallMat, -(1.15 + segW / 2), y0 + FH / 2, W / 2);
          box(segW, FH, 0.32, wallMat, 1.15 + segW / 2, y0 + FH / 2, W / 2);
          box(2.3, FH - 2.55, 0.32, wallMat, 0, 2.55 + (FH - 2.55) / 2, W / 2); // lintel
        } else {
          box(W, FH, 0.32, wallMat, 0, y0 + FH / 2, W / 2);
        }
        // Corner trim pillars
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
          box(0.42, FH, 0.42, trimMat, sx * W / 2, y0 + FH / 2, sz * W / 2);
        });
      }
      // Roof slab + parapet + beacon
      const roofY = builtFloors * FH;
      box(W + 0.7, 0.3, W + 0.7, slabMat, 0, roofY + 0.15, 0);
      box(W + 0.7, 0.5, 0.28, trimMat, 0, roofY + 0.5, W / 2 + 0.2);
      box(W + 0.7, 0.5, 0.28, trimMat, 0, roofY + 0.5, -W / 2 - 0.2);
      const beacon = new THREE.Mesh(
        new THREE.SphereGeometry(0.34, 10, 8),
        window.Models.glowMat(locked ? 0x22c55e : 0xfacc15, 2.2));
      beacon.position.set(0, roofY + 1.0, 0);
      g.add(beacon);
      // Construction crane while tower is still growing
      if (floors < 6) {
        const craneMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.5, roughness: 0.45 });
        const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, roofY + 4.5, 8), craneMat);
        mast.position.set(W / 2 + 1.6, (roofY + 4.5) / 2, -W / 2 + 1);
        g.add(mast);
        const jib = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.22, 0.22), craneMat);
        jib.position.set(W / 2 - 2.2, roofY + 4.4, -W / 2 + 1);
        g.add(jib);
        const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.6, 6), craneMat);
        cable.position.set(0.5, roofY + 3.1, -W / 2 + 1);
        g.add(cable);
        box(1.1, 0.7, 1.1, slabMat, 0.5, roofY + 1.55, -W / 2 + 1);
      }
    } else {
      // Empty plot: blueprint outline only
      const border = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.BoxGeometry(W, 0.12, W)),
        new THREE.LineBasicMaterial({ color: 0x38bdf8 }));
      border.position.y = 0.36;
      g.add(border);
    }

    // Door panels: closed + shield when locked, slid open when unlocked.
    // Owner always sees own door open (owner can enter own house).
    const doorOpen = isSelf || !locked;
    const doorMat = window.Models.metalMat(0x1e3a5f, 0.85, 0.22);
    [-1, 1].forEach((side) => {
      const panel = box(1.12, 2.55, 0.14, doorMat,
        side * (doorOpen ? 1.62 : 0.57), 1.28, W / 2 + 0.05);
      panel.castShadow = false;
      const strip = box(0.1, 2.2, 0.05, window.Models.glowMat(locked && !isSelf ? 0x22c55e : 0x38f2ff, 2.0),
        side * (doorOpen ? 1.62 : 0.57), 1.28, W / 2 + 0.15);
      strip.castShadow = false;
    });
    if (locked && !isSelf) {
      const shield = new THREE.Mesh(
        new THREE.PlaneGeometry(3.1, 3.0),
        new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.3, side: THREE.DoubleSide }));
      shield.position.set(0, 1.55, W / 2 + 0.55);
      g.add(shield);
      const shieldBox = new THREE.Mesh(
        new THREE.BoxGeometry(W + 1.2, totalH + 1.5, W + 1.2),
        new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.07, side: THREE.DoubleSide, depthWrite: false }));
      shieldBox.position.y = (totalH + 1.5) / 2;
      g.add(shieldBox);
    }

    // Owner name sign above door
    if (window.Textures && window.Textures.signTex) {
      const label = sanitizeName(data.name) + " Lv" + Math.max(1, Math.round(data.level || 1)) +
        (locked ? " LOCKED" : " OPEN");
      const sign = new THREE.Mesh(
        new THREE.PlaneGeometry(5.6, 1.05),
        new THREE.MeshBasicMaterial({
          map: window.Textures.signTex(label, "#0f172a", locked ? "#4ade80" : "#facc15"),
          side: THREE.DoubleSide }));
      sign.position.set(0, Math.max(4.1, totalH + 1.15), W / 2 + 0.7);
      g.add(sign);
    }

    // Money machines in the courtyard (grow with the tower)
    const machineCount = clamp(floors + (pieces > 0 ? 1 : 0), 0, 4);
    const machineSpots = [[-4.2, 8.1], [4.2, 8.1], [-7.6, 3.5], [7.6, 3.5]];
    for (let i = 0; i < machineCount; i++) {
      try {
        const machine = window.Models.createMoneyMachine(i, 0xf59e0b, false);
        machine.position.set(machineSpots[i][0], 0.1, machineSpots[i][1]);
        machine.scale.setScalar(0.85);
        g.add(machine);
      } catch (_) {}
    }

    scene.add(g);

    // Collisions in world space (rotation is 0 or PI, so sizes stay axis-aligned)
    if (window.Collisions) {
      const prefix = "mp_" + ownerId + "_";
      window.Collisions.removeByIdPrefix(prefix);
      if (builtFloors > 0) {
        const flip = rotY !== 0 ? -1 : 1;
        const wx = (lx) => plot.x + flip * lx;
        const wz = (lz) => plot.z + flip * lz;
        const H = totalH;
        window.Collisions.addBox(prefix + "back", wx(0), wz(-W / 2), W, 0.5, 0, H, "mp");
        window.Collisions.addBox(prefix + "left", wx(-W / 2), wz(0), 0.5, W, 0, H, "mp");
        window.Collisions.addBox(prefix + "right", wx(W / 2), wz(0), 0.5, W, 0, H, "mp");
        const segW = (W - 2.3) / 2;
        window.Collisions.addBox(prefix + "frontL", wx(-(1.15 + segW / 2)), wz(W / 2), segW, 0.5, 0, H, "mp");
        window.Collisions.addBox(prefix + "frontR", wx(1.15 + segW / 2), wz(W / 2), segW, 0.5, 0, H, "mp");
        if (builtFloors > 1) {
          window.Collisions.addBox(prefix + "frontTop", wx(0), wz(W / 2), 2.3, 0.5, 2.55, H, "mp");
        }
      }
      // House-lock barrier: locked owner's house cannot be entered at all
      // (not through door, not by flying over). Owner's own tower: no barrier.
      window.Collisions.addBox(prefix + "lock", plot.x, plot.z, W + 1.6, W + 1.6, 0, 70, "mp");
      window.Collisions.setBoxEnabled(prefix + "lock", locked && !isSelf);
    }
    return g;
  }

  function towerKeyOf(data) {
    return [data.plot, data.floors, data.pieces, data.lock ? 1 : 0, data.name, data.level].join("|");
  }

  // ---------- Remote avatar ----------
  function suitDefOf(id) {
    const suits = (window.GAME_DATA && window.GAME_DATA.SUITS) || [];
    return suits.find((s) => s.id === id) || suits[0];
  }
  function createRemote(data) {
    const root = new THREE.Group();
    const hero = window.Models.createIronHero(suitDefOf(data.suit));
    root.add(hero);
    const label = makeLabel();
    root.add(label.sprite);
    root.position.set(data.x || 0, data.y || 0, data.z || 0);
    scene.add(root);
    const rec = {
      id: data.id, data, root, hero, label,
      suitId: data.suit || "red",
      target: new THREE.Vector3(data.x || 0, data.y || 0, data.z || 0),
      yaw: data.yaw || 0,
      walkPhase: 0, punchTimer: 0, lastPunch: data.punch || 0,
      lastTs: data.ts || 0, lastChangeAt: Date.now(),
      tower: null, towerKey: "", lockWarned: false,
    };
    rec.tower = buildPlotTower(data.id, data, false);
    rec.towerKey = towerKeyOf(data);
    drawLabel(label, sanitizeName(data.name), data.hp || 100, data.maxHp || 100, !!data.lock);
    return rec;
  }
  function removeRemote(rec) {
    scene.remove(rec.root);
    if (rec.tower) { scene.remove(rec.tower); disposeGroup(rec.tower); }
    if (window.Collisions) window.Collisions.removeByIdPrefix("mp_" + rec.id + "_");
    if (rec.label) { rec.label.tex.dispose(); rec.label.sprite.material.dispose(); }
    remotes.delete(rec.id);
  }

  // ---------- Presence publish / poll ----------
  function presenceData() {
    const s = state();
    return {
      name: myName,
      x: Math.round(player.pos.x * 100) / 100,
      y: Math.round(player.pos.y * 100) / 100,
      z: Math.round(player.pos.z * 100) / 100,
      yaw: Math.round(player.yaw * 1000) / 1000,
      hp: Math.max(0, Math.round(player.hp)),
      maxHp: Math.round(player.maxHp),
      level: s.level || 1,
      floors: s.floorsDone || 0,
      pieces: s.piecesBuilt || 0,
      lock: (s.lockTimer || 0) > 0,
      lockTimer: Math.ceil(s.lockTimer || 0),
      suit: s.equippedSuit || "red",
      plot: myPlot,
      joinTs: joinTime,
      flying: !!player.flying,
      punch: punchCounter,
      ts: Date.now(),
    };
  }
  async function publish(force) {
    if (!joined || !player) return;
    const data = presenceData();
    const key = [data.x, data.y, data.z, data.hp, data.floors, data.pieces,
      data.lock ? 1 : 0, data.suit, data.plot, data.punch].join("|");
    const now = Date.now();
    if (!force && key === lastPublishKey && now - lastPublishAt < 4000) return;
    lastPublishKey = key;
    lastPublishAt = now;
    try { await patchDoc(myId, data); } catch (_) { /* next tick retries */ }
  }

  function processInbox(own) {
    if (!own || !player) return;
    // Incoming hit
    if (own.hitId && own.hitId !== lastHitId && (own.hitTs || 0) > joinTime - 10000) {
      lastHitId = own.hitId;
      if (!player.dead) {
        const dmg = clamp(Math.round(own.hitDmg || 0), 1, 60);
        player.hp -= dmg;
        window.SCREEN_SHAKE = 0.3;
        if (window.AudioFX && window.AudioFX.punch) window.AudioFX.punch();
        if (window.Combat && window.Combat.burst) {
          window.Combat.burst(player.pos.x, player.pos.y + 1.4, player.pos.z, 0xef4444, 14);
        }
        toast("⚔️ " + sanitizeName(own.hitByName) + " ne mara! -" + dmg + " HP", "#fca5a5");
        if (player.hp <= 0) {
          const s = state();
          const loss = Math.min(500, Math.round((s.money || 0) * 0.1));
          s.money = Math.max(0, (s.money || 0) - loss);
          toast("💀 " + sanitizeName(own.hitByName) + " ne tumhe hara diya! -$" + loss, "#ef4444");
          if (own.hitBy && loss > 0) {
            patchDoc(own.hitBy, {
              killId: "k" + Date.now() + Math.floor(Math.random() * 9999),
              killAmt: loss,
              killByName: myName,
              killTs: Date.now(),
            }).catch(() => {});
          }
          if (onRespawn) onRespawn();
          if (window.Bridge) window.Bridge.saveGame(s);
          publish(true);
        }
      }
    }
    // Kill credit from someone I defeated
    if (own.killId && own.killId !== lastKillId && (own.killTs || 0) > joinTime - 10000) {
      lastKillId = own.killId;
      const amt = clamp(Math.round(own.killAmt || 0), 0, 500);
      if (amt > 0) {
        const s = state();
        s.money = (s.money || 0) + amt;
        s.totalEarned = (s.totalEarned || 0) + amt;
        toast("🏆 Kill! " + sanitizeName(own.killByName) + " ko haraya +$" + amt, "#fde047");
        if (window.AudioFX && window.AudioFX.chest) window.AudioFX.chest();
        if (window.Bridge) window.Bridge.saveGame(s);
      }
    }
  }

  async function poll() {
    if (!joined) return;
    let docs;
    try { docs = await listPlayers(); } catch (_) { return; }
    const now = Date.now();
    const seen = new Set();
    let own = null;
    const freshPlots = new Map();

    docs.forEach((d) => {
      if (d.id === myId) { own = d; return; }
      const existing = remotes.get(d.id);
      if (!existing && (d.ts || 0) < now - 60000) return; // leftover doc
      seen.add(d.id);
      if (!existing) {
        const rec = createRemote(d);
        remotes.set(d.id, rec);
        toast("🌐 " + sanitizeName(d.name) + " join ho gaya! Plot " + ((d.plot || 0) + 1), "#4ade80");
      } else {
        if ((d.ts || 0) !== existing.lastTs) {
          existing.lastTs = d.ts || 0;
          existing.lastChangeAt = now;
        }
        existing.data = d;
        existing.target.set(d.x || 0, d.y || 0, d.z || 0);
        existing.yaw = d.yaw || 0;
        if ((d.punch || 0) !== existing.lastPunch) {
          existing.lastPunch = d.punch || 0;
          existing.punchTimer = 0.3;
        }
        if ((d.suit || "red") !== existing.suitId) {
          existing.suitId = d.suit || "red";
          existing.root.remove(existing.hero);
          existing.hero = window.Models.createIronHero(suitDefOf(existing.suitId));
          existing.root.add(existing.hero);
        }
        const tk = towerKeyOf(d);
        if (tk !== existing.towerKey) {
          existing.towerKey = tk;
          if (existing.tower) { scene.remove(existing.tower); disposeGroup(existing.tower); }
          existing.tower = buildPlotTower(d.id, d, false);
          if (d.lock) existing.lockWarned = false;
        }
        drawLabel(existing.label, sanitizeName(d.name), d.hp || 0, d.maxHp || 100, !!d.lock);
      }
      if (now - (remotes.get(d.id) ? remotes.get(d.id).lastChangeAt : now) < STALE_MS) {
        freshPlots.set(Math.round(d.plot || 0), d.id);
      }
    });

    // Remove stale / vanished players
    Array.from(remotes.values()).forEach((rec) => {
      if (!seen.has(rec.id) || now - rec.lastChangeAt > STALE_MS) {
        toast("🌐 " + sanitizeName(rec.data.name) + " chala gaya", "#94a3b8");
        removeRemote(rec);
      }
    });

    // Plot conflict: earlier joiner keeps the plot, I move to a free one
    if (freshPlots.has(myPlot)) {
      const otherId = freshPlots.get(myPlot);
      const other = remotes.get(otherId);
      if (other && (other.data.joinTs || 0) < joinTime) {
        let free = -1;
        for (let i = 0; i < PLOTS.length; i++) {
          if (!freshPlots.has(i)) { free = i; break; }
        }
        if (free >= 0 && free !== myPlot) {
          myPlot = free;
          selfTowerKey = "";
          toast("🏠 Tumhara plot badal gaya: Plot " + (myPlot + 1), "#facc15");
          publish(true);
        }
      }
    }

    processInbox(own);
    updatePill();
  }

  // ---------- Online watch (before joining: list + minimap) ----------
  async function watchPoll() {
    if (joined) return;
    try {
      const docs = await listPlayers();
      const now = Date.now();
      watchList = docs.filter((d) => (d.ts || 0) > now - 20000);
      updatePill();
    } catch (_) { /* offline: keep last list */ }
  }
  function startWatch() {
    if (watchTimer) return;
    watchPoll();
    watchTimer = setInterval(watchPoll, 5000);
  }
  function getOnlinePlayers() {
    if (joined) {
      return Array.from(remotes.values()).map((rec) => Object.assign({}, rec.data, {
        x: rec.root.position.x, z: rec.root.position.z,
      }));
    }
    return watchList.slice();
  }
  function teleportNearPlayer(id) {
    const target = getOnlinePlayers().find((d) => d.id === id);
    if (!target || !player) return;
    player.pos.set((target.x || 0) + 3.2, 0, (target.z || 0) + 3.2);
    player.vy = 0;
    player.flying = false;
    if (window.Collisions) window.Collisions.resolve(player.pos, 0.72, 2.0);
    if (window.AudioFX && window.AudioFX.teleport) window.AudioFX.teleport();
    toast("📍 " + sanitizeName(target.name) + " ke paas aa gaye!", "#4ade80");
    publish(true);
  }

  // ---------- Join / leave ----------
  async function join(name) {
    if (joined || joining) return joined;
    joining = true;
    try {
      myName = sanitizeName(name ||
        (window.Account && window.Account.getDisplayName && window.Account.getDisplayName()) || "");
      try {
        localStorage.setItem("iron_mp_name", myName);
        let base = localStorage.getItem("iron_mp_id");
        if (!base) {
          base = "p" + Math.random().toString(36).slice(2, 10);
          localStorage.setItem("iron_mp_id", base);
        }
        myId = base + "_" + Math.random().toString(36).slice(2, 6);
      } catch (_) {
        myId = "p" + Math.random().toString(36).slice(2, 12);
      }
      joinTime = Date.now();
      lastHitId = "";
      lastKillId = "";

      const docs = await listPlayers();
      const now = Date.now();
      const taken = new Set();
      docs.forEach((d) => {
        if (d.id !== myId && (d.ts || 0) > now - 30000) taken.add(Math.round(d.plot || 0));
      });
      myPlot = 0;
      for (let i = 0; i < PLOTS.length; i++) {
        if (!taken.has(i)) { myPlot = i; break; }
        if (i === PLOTS.length - 1) myPlot = Math.floor(Math.random() * PLOTS.length);
      }

      joined = true;
      refreshOwnLabel();
      await patchDoc(myId, presenceData());
      selfTowerKey = "";
      publishTimer = setInterval(() => publish(false), PUBLISH_MS);
      pollTimer = setInterval(poll, POLL_MS);
      await poll(); // show existing players/towers immediately
      updatePill();
      toast("🌐 Multiplayer JOIN! Tumhara Plot " + (myPlot + 1) +
        " hai. MULTI button se wahan jao.", "#4ade80");
      return true;
    } catch (e) {
      joined = false;
      toast("🌐 Multiplayer join nahi hua (" + (e.message || "network") +
        "). Single player chal raha hai.", "#ef4444");
      return false;
    } finally {
      joining = false;
    }
  }

  function leave(silent) {
    if (!joined) return;
    joined = false;
    if (publishTimer) clearInterval(publishTimer);
    if (pollTimer) clearInterval(pollTimer);
    publishTimer = pollTimer = null;
    const id = myId;
    timeoutFetch(docUrl(id), { method: "DELETE" }, 4000).catch(() => {});
    Array.from(remotes.values()).forEach(removeRemote);
    if (selfTower) { scene.remove(selfTower); disposeGroup(selfTower); selfTower = null; }
    if (window.Collisions) window.Collisions.removeByIdPrefix("mp_" + id + "_");
    selfTowerKey = "";
    updatePill();
    if (!silent) toast("🌐 Multiplayer leave kar diya", "#94a3b8");
  }

  function teleportToMyPlot() {
    if (!joined || !player) return;
    const plot = PLOTS[myPlot];
    const dir = plot.z > 0 ? 1 : -1;
    player.pos.set(plot.x, 0, plot.z - dir * 13);
    player.vy = 0;
    player.flying = false;
    if (window.Collisions) window.Collisions.resolve(player.pos, 0.72, 2.0);
    if (window.AudioFX && window.AudioFX.teleport) window.AudioFX.teleport();
    toast("🏠 Apne Plot " + (myPlot + 1) + " par aa gaye", "#4ade80");
    publish(true);
  }

  // ---------- Combat ----------
  function tryAttack(dmg, range) {
    if (!joined || !player || attackCooldown > 0) return false;
    let best = null;
    let bestDist = range || 3.6;
    remotes.forEach((rec) => {
      const p = rec.root.position;
      const d = Math.hypot(p.x - player.pos.x, p.z - player.pos.z);
      if (d > bestDist || Math.abs(p.y - player.pos.y) > 4) return;
      const fx = Math.sin(player.yaw), fz = Math.cos(player.yaw);
      const dot = d > 0.01 ? ((p.x - player.pos.x) / d) * fx + ((p.z - player.pos.z) / d) * fz : 1;
      if (d > 2.1 && dot < 0.15) return; // must roughly face the target
      best = rec;
      bestDist = d;
    });
    if (!best) return false;
    attackCooldown = 0.45;
    punchCounter += 1;
    player.punchAnim = 0.28;
    const finalDmg = clamp(Math.round(dmg || 24), 1, 60);
    patchDoc(best.id, {
      hitId: "h" + Date.now() + Math.floor(Math.random() * 9999),
      hitDmg: finalDmg,
      hitBy: myId,
      hitByName: myName,
      hitTs: Date.now(),
    }).catch(() => {});
    if (window.Combat && window.Combat.burst) {
      const p = best.root.position;
      window.Combat.burst(p.x, p.y + 1.4, p.z, 0x38f2ff, 12);
    }
    toast("👊 " + sanitizeName(best.data.name) + " ko " + finalDmg + " damage!", "#fde047");
    publish(true);
    return true;
  }

  // ---------- Join modal ----------
  function openJoinModal() {
    if (!window.UI || !window.UI.openModal) return;
    if (joined) {
      const rows = Array.from(remotes.values()).map((rec) => {
        const d = rec.data;
        return "<div class=\"setting-row\"><span>🟣 <b>" + sanitizeName(d.name) + "</b>" +
          " • Lv " + (d.level || 1) + " • ❤️ " + Math.round(d.hp || 0) + "/" + Math.round(d.maxHp || 100) +
          "<br><small>Plot " + ((d.plot || 0) + 1) + " • Floor " + (d.floors || 0) +
          " • " + (d.lock ? "🔒 Locked" : "🔓 Open") + "</small></span>" +
          "<button class=\"btn-secondary mp-find\" data-pid=\"" + rec.id + "\">📍 Find</button></div>";
      }).join("");
      window.UI.openModal("🌐 Multiplayer (" + (remotes.size + 1) + " online)",
        "<p style=\"font-size:13px;color:#cbd5e1\">Tum: <b>" + myName + "</b> • Plot " + (myPlot + 1) +
        " • Ghar lock: <b>" + ((state().lockTimer || 0) > 0 ? "🔒 ON (dusre andar nahi aa sakte)" : "🔓 OFF") + "</b></p>" +
        (rows || "<p style=\"font-size:13px;color:#94a3b8\">Abhi koi dusra player nahi hai. Link dost ko bhejo, wo bhi MULTI se join karega.</p>") +
        "<button class=\"btn-primary\" id=\"mpGoPlot\" style=\"width:100%;margin-top:10px\">🏠 Mere Plot Par Jao</button>" +
        "<button class=\"btn-secondary\" id=\"mpRefresh\" style=\"width:100%;margin-top:8px\">🔄 List Refresh Karo</button>" +
        "<button class=\"btn-secondary\" id=\"mpLeave\" style=\"width:100%;margin-top:8px\">Multiplayer Leave Karo</button>",
        (el) => {
          el.querySelector("#mpGoPlot").onclick = () => { window.UI.closeModal(true); teleportToMyPlot(); };
          el.querySelector("#mpRefresh").onclick = () => openJoinModal();
          el.querySelector("#mpLeave").onclick = () => { window.UI.closeModal(true); leave(false); };
          el.querySelectorAll(".mp-find").forEach((b) => {
            b.onclick = () => { window.UI.closeModal(true); teleportNearPlayer(b.dataset.pid); };
          });
        });
      return;
    }
    let savedName = "";
    try { savedName = localStorage.getItem("iron_mp_name") || ""; } catch (_) {}
    if (window.Account && window.Account.getDisplayName && window.Account.getDisplayName()) {
      savedName = window.Account.getDisplayName();
    }
    const onlineRows = watchList.map((d) =>
      "<div class=\"setting-row\"><span>🟣 <b>" + sanitizeName(d.name) + "</b> • Lv " + (d.level || 1) +
      " • ❤️ " + Math.round(d.hp || 0) + "<br><small>Plot " + ((d.plot || 0) + 1) +
      " • Floor " + (d.floors || 0) + " • " + (d.lock ? "🔒 Locked" : "🔓 Open") + "</small></span>" +
      "<button class=\"btn-secondary mp-find\" data-pid=\"" + d.id + "\">📍 Find</button></div>").join("");
    window.UI.openModal("🌐 Multiplayer Join",
      "<p style=\"font-size:13px;color:#cbd5e1;line-height:1.55\">Dusre players ke saath khelo:<br>" +
      "• Sab ek dusre ko live dekhenge, naam aur HP ke saath<br>" +
      "• Har player ko apna <b>Plot</b> milega, wahan uski building banti dikhegi<br>" +
      "• <b>Lock ON</b> wala ghar dusre player ke liye band rahega, andar nahi aa sakta<br>" +
      "• Punch / power se dusre player ko mar sakte ho, kill par paise milenge</p>" +
      "<b style=\"color:#e2e8f0\">🟣 Online Players (" + watchList.length + ")</b>" +
      (onlineRows || "<p style=\"font-size:12px;color:#94a3b8\">Abhi koi online nahi dikha. JOIN karo, dost link khol kar join karega to yahan aur map par 🟣 dikhega.</p>") +
      "<label style=\"font-size:12px;color:#94a3b8\">Tumhara naam" +
      "<input class=\"form-input\" id=\"mpName\" maxlength=\"14\" placeholder=\"Jaise: Sanji\" value=\"" +
      sanitizeName(savedName === "" ? "" : savedName).replace(/"/g, "") + "\" style=\"margin-top:6px;padding:10px\" /></label>" +
      "<button class=\"btn-primary\" id=\"mpJoin\" style=\"width:100%;margin-top:12px;font-size:15px;padding:11px\">🌐 JOIN MULTIPLAYER</button>" +
      "<p style=\"font-size:11px;color:#64748b;margin-top:8px\">Join na ho to single player waise hi chalta rahega.</p>",
      (el) => {
        el.querySelectorAll(".mp-find").forEach((b) => {
          b.onclick = () => { window.UI.closeModal(true); teleportNearPlayer(b.dataset.pid); };
        });
        const btn = el.querySelector("#mpJoin");
        btn.onclick = async () => {
          btn.disabled = true;
          btn.textContent = "Join ho raha hai...";
          const ok = await join(el.querySelector("#mpName").value);
          if (ok) window.UI.closeModal(true);
          else { btn.disabled = false; btn.textContent = "🌐 JOIN MULTIPLAYER"; }
        };
      });
  }

  // ---------- Per-frame update ----------
  function update(dt) {
    if (attackCooldown > 0) attackCooldown -= dt;
    if (player && scene) {
      if (!ownLabel) refreshOwnLabel();
      if (ownLabel) {
        ownLabel.sprite.position.set(player.pos.x, player.pos.y + 3.25, player.pos.z);
        const nm = sanitizeName(ownDisplayName());
        if (nm !== ownLabelName || Math.round(player.hp) !== ownLabel._hp) {
          ownLabel._hp = Math.round(player.hp);
          refreshOwnLabel();
        }
      }
    }
    if (!joined || !player) return;
    const s = state();
    const now = performance.now() * 0.001;

    // Own plot tower mirrors my real tower (owner can always enter)
    const selfData = {
      name: myName, plot: myPlot, floors: s.floorsDone || 0,
      pieces: s.piecesBuilt || 0, lock: (s.lockTimer || 0) > 0, level: s.level || 1,
    };
    const sk = towerKeyOf(selfData);
    if (sk !== selfTowerKey) {
      selfTowerKey = sk;
      if (selfTower) { scene.remove(selfTower); disposeGroup(selfTower); }
      selfTower = buildPlotTower(myId, selfData, true);
    }
    // Publish quickly when lock/build/hp state flips
    const stateKey = [selfData.lock ? 1 : 0, selfData.floors, selfData.pieces,
      Math.round(player.hp)].join("|");
    if (stateKey !== lastStateKey) {
      lastStateKey = stateKey;
      publish(false);
    }

    const myLock = (s.lockTimer || 0) > 0;
    remotes.forEach((rec) => {
      // If my house is locked, a remote player who is inside their own
      // centre tower is shown waiting at my door: locked ghar band hai.
      const t = rec.target;
      let tx = t.x, ty = t.y, tz = t.z;
      const insideMyHouse = Math.abs(t.x) < 8.4 && Math.abs(t.z) < 8.4 &&
        t.y < ((s.floorsDone || 0) + 1) * 5.2 + 1;
      if (myLock && insideMyHouse) {
        let hash = 0;
        for (let i = 0; i < rec.id.length; i++) hash += rec.id.charCodeAt(i);
        tx = (hash % 5) - 2;
        ty = 0;
        tz = 10.4;
      }
      const prevX = rec.root.position.x;
      const prevZ = rec.root.position.z;
      const k = 1 - Math.exp(-dt * 6.5);
      rec.root.position.x += (tx - rec.root.position.x) * k;
      rec.root.position.y += (ty - rec.root.position.y) * k;
      rec.root.position.z += (tz - rec.root.position.z) * k;
      let yawDiff = rec.yaw - rec.root.rotation.y;
      while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
      while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
      rec.root.rotation.y += yawDiff * Math.min(1, dt * 9);

      const speed = dt > 0 ? Math.hypot(rec.root.position.x - prevX, rec.root.position.z - prevZ) / dt : 0;
      const ud = rec.hero.userData;
      if (ud && ud.armL) {
        if (rec.punchTimer > 0) {
          rec.punchTimer -= dt;
          ud.armR.pivot.rotation.x = -1.55;
        } else if (rec.data.flying) {
          ud.body.rotation.x = 0.9;
          ud.armL.pivot.rotation.x = -0.35;
          ud.armR.pivot.rotation.x = -0.35;
          ud.backFlames.forEach((f) => { f.visible = true; f.scale.y = 0.8 + Math.random() * 0.6; });
          ud.bootFlames.forEach((f) => { f.visible = true; });
        } else {
          ud.body.rotation.x = speed > 0.6 ? 0.13 : 0;
          ud.backFlames.forEach((f) => { f.visible = false; });
          ud.bootFlames.forEach((f) => { f.visible = false; });
          if (speed > 0.6) {
            rec.walkPhase += dt * speed * 1.25;
            const sw = Math.sin(rec.walkPhase);
            ud.legL.pivot.rotation.x = sw * 0.6;
            ud.legR.pivot.rotation.x = -sw * 0.6;
            ud.armL.pivot.rotation.x = -sw * 0.45;
            ud.armR.pivot.rotation.x = sw * 0.45;
            ud.body.position.y = Math.abs(sw) * 0.09;
          } else {
            ud.legL.pivot.rotation.x = 0;
            ud.legR.pivot.rotation.x = 0;
            ud.armL.pivot.rotation.x = Math.sin(now * 2 + rec.walkPhase) * 0.06;
            ud.armR.pivot.rotation.x = -Math.sin(now * 2 + rec.walkPhase) * 0.06;
            ud.body.position.y = Math.sin(now * 3 + rec.walkPhase) * 0.04;
          }
        }
      }

      // Warn once if I am standing inside a plot whose owner just locked it
      const plot = PLOTS[clamp(Math.round(rec.data.plot || 0), 0, PLOTS.length - 1)];
      const insideTheirPlot = Math.abs(player.pos.x - plot.x) < 6.4 &&
        Math.abs(player.pos.z - plot.z) < 6.4 && player.pos.y < 12;
      if (insideTheirPlot && rec.data.lock && !rec.lockWarned) {
        rec.lockWarned = true;
        toast("🔒 " + sanitizeName(rec.data.name) + " ne ghar lock kar diya! Bahar nikalo.", "#facc15");
      }
    });
  }

  function init(scn, playerRef, respawnCb) {
    scene = scn;
    player = playerRef;
    onRespawn = respawnCb;
    try { buildDistrict(); } catch (e) { console.error("MP district", e); }
    try { refreshOwnLabel(); } catch (e) { console.error("Own label", e); }
    startWatch();
    updatePill();
    window.addEventListener("beforeunload", () => {
      if (!joined) return;
      try {
        fetch(docUrl(myId), { method: "DELETE", keepalive: true }).catch(() => {});
      } catch (_) {}
    });
  }

  return {
    init, update, join, leave, tryAttack, openJoinModal, teleportToMyPlot,
    getOnlinePlayers, teleportNearPlayer, refreshOwnLabel,
    isJoined: () => joined,
    getCount: () => (joined ? remotes.size + 1 : 0),
    PLOTS,
  };
})();
