/* Iron Tower Tycoon - 3D City World, Day/Night Cycle, Weather, NPCs, Traffic, Solar, Secret Room, Chests */
window.World = (function () {
  let scene = null;
  let sunLight = null;
  let hemiLight = null;
  let moonMesh = null;
  let sunMesh = null;
  let starField = null;
  let streetGlows = [];
  let citizens = [];
  let traffic = [];
  let rainPoints = null;
  let lightningTimer = 6;
  let thunderFlash = 0;
  let solarGroup = null;
  let secretVaultGroup = null;
  let secretChestMesh = null;
  let playerVehicles = [];
  let chests = [];
  let chestRespawnTimer = 0;

  const CITY_HALF = 86;

  function init(scn) {
    scene = scn;
    streetGlows = [];
    citizens = [];
    traffic = [];
    playerVehicles = [];
    chests = [];
    if (window.Collisions) window.Collisions.clearAll();

    // Sky & Fog
    scene.background = new THREE.Color(0x6bb8f5);
    scene.fog = new THREE.FogExp2(0x7cc4fa, 0.0052);

    // Lights
    hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x3b4d3e, 0.85);
    scene.add(hemiLight);

    sunLight = new THREE.DirectionalLight(0xfff6dc, 1.35);
    sunLight.position.set(48, 72, 34);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(1024, 1024);
    sunLight.shadow.camera.left = -48;
    sunLight.shadow.camera.right = 48;
    sunLight.shadow.camera.top = 48;
    sunLight.shadow.camera.bottom = -48;
    sunLight.shadow.camera.near = 5;
    sunLight.shadow.camera.far = 170;
    scene.add(sunLight);

    // Sun & Moon orbs
    sunMesh = new THREE.Mesh(
      new THREE.SphereGeometry(5.5, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0xfff3a0 })
    );
    scene.add(sunMesh);

    moonMesh = new THREE.Mesh(
      new THREE.SphereGeometry(3.8, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0xdbeafe })
    );
    scene.add(moonMesh);

    // Stars
    const starCount = 320;
    const sp = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.44;
      const r = 160 + Math.random() * 25;
      sp[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      sp[i * 3 + 1] = 28 + r * Math.cos(phi) * 0.65;
      sp[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute("position", new THREE.BufferAttribute(sp, 3));
    starField = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({ color: 0xffffff, size: 1.4, transparent: true, opacity: 0.0 })
    );
    scene.add(starField);

    buildGroundAndRoads();
    buildCityBlocks();
    buildPark();
    buildZoneArchways();
    buildSolarFarm();
    buildSecretRoom();
    buildPlayerVehicles();
    buildTrafficAndCitizens();
    buildRain();
    spawnCityChests();
  }

  function buildGroundAndRoads() {
    // Base ground
    const base = new THREE.Mesh(
      new THREE.PlaneGeometry(240, 240),
      new THREE.MeshStandardMaterial({ color: 0x3f4c58, roughness: 0.92 })
    );
    base.rotation.x = -Math.PI / 2;
    base.position.y = -0.05;
    base.receiveShadow = true;
    scene.add(base);

    // Asphalt ring road around the Iron Tower plot
    const asphaltMat = new THREE.MeshStandardMaterial({
      map: window.Textures.asphalt(),
      roughness: 0.88,
    });
    const roadW = 10;
    [
      { x: 0, z: 22, w: 172, d: roadW },
      { x: 0, z: -22, w: 172, d: roadW },
      { x: 22, z: 0, w: roadW, d: 172 },
      { x: -22, z: 0, w: roadW, d: 172 },
      // Outer boulevard
      { x: 0, z: 58, w: 172, d: roadW },
      { x: 0, z: -58, w: 172, d: roadW },
      { x: 58, z: 0, w: roadW, d: 172 },
      { x: -58, z: 0, w: roadW, d: 172 },
    ].forEach((r) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(r.w, r.d), asphaltMat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(r.x, 0.01, r.z);
      m.receiveShadow = true;
      scene.add(m);
    });

    // Yellow dashed lane markings
    const lineMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    for (let i = -76; i <= 76; i += 8) {
      [22, -22, 58, -58].forEach((z) => {
        const l = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.35), lineMat);
        l.rotation.x = -Math.PI / 2;
        l.position.set(i, 0.03, z);
        scene.add(l);
      });
      [22, -22, 58, -58].forEach((x) => {
        const l = new THREE.Mesh(new THREE.PlaneGeometry(0.35, 3.6), lineMat);
        l.rotation.x = -Math.PI / 2;
        l.position.set(x, 0.03, i);
        scene.add(l);
      });
    }

    // Iron Tower sidewalk / manicured plot plaza
    const plaza = new THREE.Mesh(
      new THREE.BoxGeometry(34, 0.2, 34),
      new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.78 })
    );
    plaza.position.y = -0.02;
    plaza.receiveShadow = true;
    scene.add(plaza);

    // Streetlights along main plaza corners & boulevards
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.6, roughness: 0.4 });
    const bulbCoords = [
      [-16, 16], [16, 16], [-16, -16], [16, -16],
      [-28, 28], [28, 28], [-28, -28], [28, -28],
      [0, 28], [-44, 28], [44, 28], [0, -28],
      [28, 46], [-28, 46], [46, 0], [-46, 0],
    ];
    bulbCoords.forEach(([x, z]) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 6.2, 8), poleMat);
      pole.position.set(x, 3.1, z);
      scene.add(pole);
      const bulbMat = new THREE.MeshStandardMaterial({
        color: 0xfff7d6,
        emissive: 0xffd166,
        emissiveIntensity: 0.2,
      });
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.38, 10, 8), bulbMat);
      bulb.position.set(x, 6.3, z);
      scene.add(bulb);
      streetGlows.push(bulbMat);
    });
  }

  function buildCityBlocks() {
    const shops = [
      { x: -38, z: 38, w: 14, d: 12, h: 12, color: "#1e3a8a", win: "#93c5fd", sign: "TECH SHOP", sc: "#38f2ff" },
      { x: 38, z: 38, w: 14, d: 12, h: 10, color: "#9a3412", win: "#fde68a", sign: "HERO CAFE", sc: "#fbbf24" },
      { x: -38, z: -38, w: 15, d: 14, h: 16, color: "#334155", win: "#e0f2fe", sign: "CITY BANK", sc: "#4ade80" },
      { x: 38, z: -38, w: 14, d: 14, h: 14, color: "#581c87", win: "#f5d0fe", sign: "SUIT MALL", sc: "#e879f9" },
    ];
    shops.forEach((b) => {
      const mat = new THREE.MeshStandardMaterial({
        map: window.Textures.buildingFacade(b.color, b.win),
        roughness: 0.55,
      });
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.d), mat);
      mesh.position.set(b.x, b.h / 2, b.z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      scene.add(mesh);
      if (window.Collisions) window.Collisions.addBox("shop_" + b.sign, b.x, b.z, b.w, b.d, 0, b.h, "world");

      // Glowing shop sign
      const sign = new THREE.Mesh(
        new THREE.BoxGeometry(b.w * 0.72, 2.0, 0.35),
        new THREE.MeshBasicMaterial({ map: window.Textures.signTex(b.sign, "#0f172a", b.sc) })
      );
      sign.position.set(b.x, 4.2, b.z + (b.z > 0 ? -b.d / 2 - 0.2 : b.d / 2 + 0.2));
      scene.add(sign);
    });

    // Outer skyline skyscrapers (variety of heights & colors!)
    const skylinePalette = [
      ["#1e293b", "#7dd3fc"],
      ["#334155", "#fef08a"],
      ["#1f2937", "#c4b5fd"],
      ["#27272a", "#fca5a5"],
      ["#0f3460", "#67e8f9"],
    ];
    const outerSpots = [
      [-74, 38], [-74, 0], [-74, -38],
      [74, 38], [74, 0], [74, -38],
      [-38, 74], [0, 74], [38, 74],
      [-38, -74], [0, -74], [38, -74],
      [-74, 74], [74, 74], [-74, -74], [74, -74],
      [0, 40], [40, 0],
    ];
    outerSpots.forEach(([x, z], idx) => {
      // Keep direct plaza south entry clear for fighting/boss
      if (Math.abs(x) < 12 && z === 40) return;
      const pal = skylinePalette[idx % skylinePalette.length];
      const h = 16 + ((idx * 11) % 30);
      const w = 11 + (idx % 4) * 2.5;
      const d = 11 + ((idx + 2) % 4) * 2.2;
      const mat = new THREE.MeshStandardMaterial({
        map: window.Textures.buildingFacade(pal[0], pal[1]),
        roughness: 0.45,
        metalness: 0.25,
      });
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      b.position.set(x, h / 2, z);
      scene.add(b);
      if (window.Collisions) window.Collisions.addBox("sky_" + idx, x, z, w, d, 0, h, "world");

      // Rooftop beacon light
      const beacon = new THREE.Mesh(
        new THREE.SphereGeometry(0.45, 8, 8),
        new THREE.MeshBasicMaterial({ color: idx % 2 === 0 ? 0xff4444 : 0x38f2ff })
      );
      beacon.position.set(x, h + 0.5, z);
      scene.add(beacon);
    });
  }

  function buildPark() {
    // Lush park on West side (-40, 0)
    const lawn = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 30),
      new THREE.MeshStandardMaterial({ map: window.Textures.grass(), roughness: 0.92 })
    );
    lawn.rotation.x = -Math.PI / 2;
    lawn.position.set(-40, 0.02, 0);
    lawn.receiveShadow = true;
    scene.add(lawn);

    // Glowing fountain in park center
    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(3.2, 3.6, 0.8, 18),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.6 })
    );
    rim.position.set(-40, 0.4, 0);
    scene.add(rim);
    if (window.Collisions) window.Collisions.addCircle("fountain", -40, 0, 3.55, 0, 2.2, "world");
    const water = new THREE.Mesh(
      new THREE.CylinderGeometry(2.7, 2.7, 0.65, 18),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.4, roughness: 0.15 })
    );
    water.position.set(-40, 0.5, 0);
    scene.add(water);

    // Trees
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x713f12, roughness: 0.9 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.8 });
    [
      [-47, -10], [-47, 10], [-33, -10], [-33, 10],
      [-47, 0], [-33, 0], [34, 48], [-34, 48], [48, -32],
    ].forEach(([tx, tz], ti) => {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.44, 2.6, 8), trunkMat);
      trunk.position.set(tx, 1.3, tz);
      scene.add(trunk);
      if (window.Collisions) window.Collisions.addCircle("tree_" + ti, tx, tz, 0.55, 0, 4.0, "world");
      const canopy = new THREE.Mesh(new THREE.DodecahedronGeometry(2.1, 0), leafMat);
      canopy.position.set(tx, 3.6, tz);
      canopy.castShadow = true;
      scene.add(canopy);
    });
  }

  function buildZoneArchways() {
    const zones = [
      { x: 0, z: 32, rot: 0, label: "ZONE 1: DOWNTOWN", color: "#4ade80" },
      { x: 32, z: 0, rot: Math.PI / 2, label: "ZONE 2: MECH YARD", color: "#facc15" },
      { x: 0, z: -32, rot: 0, label: "ZONE 3: TITAN ZONE", color: "#f43f5e" },
    ];
    zones.forEach((z) => {
      const g = new THREE.Group();
      g.position.set(z.x, 0, z.z);
      g.rotation.y = z.rot;
      const pMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.3 });
      [-6.5, 6.5].forEach((px) => {
        const p = new THREE.Mesh(new THREE.BoxGeometry(0.9, 6.8, 0.9), pMat);
        p.position.set(px, 3.4, 0);
        g.add(p);
      });
      const top = new THREE.Mesh(
        new THREE.BoxGeometry(14.2, 1.7, 0.6),
        new THREE.MeshBasicMaterial({ map: window.Textures.signTex(z.label, "#090f1d", z.color) })
      );
      top.position.set(0, 6.8, 0);
      g.add(top);
      scene.add(g);
    });
  }

  function buildSolarFarm() {
    solarGroup = new THREE.Group();
    solarGroup.position.set(-12.2, 0, -10.5);
    scene.add(solarGroup);
    updateSolarVisual(0);
  }

  function updateSolarVisual(level) {
    if (!solarGroup) return;
    while (solarGroup.children.length) solarGroup.remove(solarGroup.children[0]);

    const panelMat = new THREE.MeshStandardMaterial({ map: window.Textures.solar(), metalness: 0.5, roughness: 0.2 });
    const count = Math.min(4, level);
    for (let i = 0; i < count; i++) {
      const stand = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.2, 1.4, 8),
        new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.7 })
      );
      stand.position.set((i % 2) * 3.0, 0.7, Math.floor(i / 2) * 3.0);
      solarGroup.add(stand);

      const p = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.12, 1.9), panelMat);
      p.position.set((i % 2) * 3.0, 1.5, Math.floor(i / 2) * 3.0);
      p.rotation.x = 0.42;
      solarGroup.add(p);
    }

    // Arc Generator turbine for Lv 3+
    if (level >= 3) {
      const gen = new THREE.Mesh(
        new THREE.CylinderGeometry(1.1, 1.3, 2.6, 14),
        window.Models.metalMat(0x0284c7, 0.8, 0.22)
      );
      gen.position.set(1.5, 1.3, -3.2);
      solarGroup.add(gen);

      const orb = new THREE.Mesh(
        new THREE.SphereGeometry(0.7, 14, 12),
        window.Models.glowMat(0x38f2ff, 2.2)
      );
      orb.position.set(1.5, 3.0, -3.2);
      solarGroup.add(orb);
    }
  }

  function buildSecretRoom() {
    // Hidden Secret Vault bunker on East side of plaza (unlocked at Floor 2+)
    secretVaultGroup = new THREE.Group();
    secretVaultGroup.position.set(12.8, 0, -10.5);

    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 3.4, 4.4),
      window.Models.metalMat(0x0f172a, 0.85, 0.22)
    );
    frame.position.y = 1.7;
    secretVaultGroup.add(frame);
    if (window.Collisions) window.Collisions.addBox("secret_vault", 12.8, -10.5, 4.4, 4.4, 0, 3.4, "world");

    const doorRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.15, 0.12, 10, 24),
      window.Models.glowMat(0xfacc15, 2.0)
    );
    doorRing.position.set(0, 1.55, 2.25);
    secretVaultGroup.add(doorRing);

    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 0.72),
      new THREE.MeshBasicMaterial({ map: window.Textures.signTex("SECRET VAULT", "#1e1b4b", "#facc15") })
    );
    sign.position.set(0, 3.0, 2.26);
    secretVaultGroup.add(sign);

    secretChestMesh = window.Models.createChest();
    secretChestMesh.position.set(0, 0.1, 3.2);
    secretChestMesh.visible = false;
    secretVaultGroup.add(secretChestMesh);

    scene.add(secretVaultGroup);
  }

  function buildPlayerVehicles() {
    const bike = window.Models.createVehicle("bike");
    bike.position.set(-10.8, 0, 13.5);
    bike.rotation.y = Math.PI * 0.2;
    scene.add(bike);
    playerVehicles.push({ id: "bike", name: "Cyber Bike", mesh: bike, speed: 24, homeX: -10.8, homeZ: 13.5, unlocked: true });
    if (window.Collisions) window.Collisions.addCircle("veh_bike", -10.8, 13.5, 1.15, 0, 1.8, "car");

    const car = window.Models.createVehicle("car");
    car.position.set(10.8, 0, 13.5);
    car.rotation.y = -Math.PI * 0.2;
    scene.add(car);
    playerVehicles.push({ id: "car", name: "Super Car", mesh: car, speed: 28, homeX: 10.8, homeZ: 13.5, unlocked: false });
    if (window.Collisions) window.Collisions.addCircle("veh_car", 10.8, 13.5, 1.85, 0, 1.8, "car");
  }

  function buildTrafficAndCitizens() {
    const carColors = [0xef4444, 0x3b82f6, 0x10b981, 0xf59e0b, 0xa855f7, 0xf1f5f9];
    for (let i = 0; i < 6; i++) {
      const c = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(1.9, 0.85, 3.8),
        new THREE.MeshStandardMaterial({ color: carColors[i % carColors.length], metalness: 0.65, roughness: 0.25 })
      );
      body.position.y = 0.65;
      c.add(body);
      const top = new THREE.Mesh(
        new THREE.BoxGeometry(1.55, 0.6, 1.9),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2, metalness: 0.8 })
      );
      top.position.set(0, 1.3, -0.2);
      c.add(top);

      // Headlights & Taillights
      [-0.6, 0.6].forEach((hx) => {
        const hl = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.16, 0.08), new THREE.MeshBasicMaterial({ color: 0xfff3b0 }));
        hl.position.set(hx, 0.68, 1.92);
        c.add(hl);
        const tl = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.14, 0.08), new THREE.MeshBasicMaterial({ color: 0xff2244 }));
        tl.position.set(hx, 0.68, -1.92);
        c.add(tl);
      });

      const lane = i % 2 === 0 ? 22 : -22;
      const dir = i % 2 === 0 ? 1 : -1;
      const axis = i < 3 ? "x" : "z";
      const pos = -50 + i * 20;
      if (axis === "x") c.position.set(pos, 0, lane);
      else c.position.set(lane, 0, pos);
      scene.add(c);
      const cid = "traffic_" + i;
      if (window.Collisions) window.Collisions.addCircle(cid, c.position.x, c.position.z, 1.8, 0, 2.0, "car");
      traffic.push({ id: cid, mesh: c, axis, dir, speed: 8 + (i % 3) * 2.5 });
    }

    const shirtColors = [0xf43f5e, 0x0ea5e9, 0xf59e0b, 0x22c55e, 0xc084fc, 0xf8fafc, 0x14b8a6, 0xeab308];
    for (let i = 0; i < 12; i++) {
      const npc = window.Models.createCitizen(shirtColors[i % shirtColors.length]);
      const side = i % 4;
      const dist = -38 + ((i * 17) % 76);
      const x = side < 2 ? dist : side === 2 ? 17.5 : -17.5;
      const z = side < 2 ? (side === 0 ? 17.5 : -17.5) : dist;
      npc.position.set(x, 0, z);
      scene.add(npc);
      citizens.push({
        mesh: npc,
        axis: side < 2 ? "x" : "z",
        dir: Math.random() > 0.5 ? 1 : -1,
        speed: 2.1 + Math.random() * 1.1,
        phase: Math.random() * 6.28,
      });
    }
  }

  function buildRain() {
    const count = 750;
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3] = (Math.random() - 0.5) * 90;
      arr[i * 3 + 1] = Math.random() * 44;
      arr[i * 3 + 2] = (Math.random() - 0.5) * 90;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(arr, 3));
    rainPoints = new THREE.Points(
      geo,
      new THREE.PointsMaterial({ color: 0xa5f3fc, size: 0.34, transparent: true, opacity: 0.68 })
    );
    rainPoints.visible = false;
    scene.add(rainPoints);
  }

  function spawnCityChests() {
    chests.forEach((c) => scene.remove(c.mesh));
    chests = [];
    const spots = [
      { x: -40, z: 6, reward: 120, crystals: 1 },
      { x: 42, z: 26, reward: 180, crystals: 1 },
      { x: -28, z: -48, reward: 260, crystals: 2 },
      { x: 48, z: -46, reward: 420, crystals: 2 },
      { x: 0, z: 64, reward: 210, crystals: 1 },
    ];
    spots.forEach((s) => {
      const m = window.Models.createChest();
      m.position.set(s.x, 0, s.z);
      scene.add(m);
      chests.push({ mesh: m, x: s.x, z: s.z, reward: s.reward, crystals: s.crystals, opened: false });
    });
  }

  function update(dt, playerPos, state) {
    const now = performance.now() * 0.001;

    // Day/Night Cycle
    if (state.settings.autoCycle !== false) {
      state.timeOfDay = (state.timeOfDay + dt * 0.0065) % 1.0;
    }
    const t = state.timeOfDay; // 0.0 midnight, 0.25 dawn, 0.5 noon, 0.75 sunset
    const sunAngle = (t - 0.25) * Math.PI * 2;
    const sunElev = Math.sin(sunAngle);

    sunLight.position.set(Math.cos(sunAngle) * 70, Math.max(12, sunElev * 75), 32);
    sunMesh.position.copy(sunLight.position).multiplyScalar(1.8);
    sunMesh.visible = sunElev > -0.15;

    moonMesh.position.set(-Math.cos(sunAngle) * 115, Math.max(18, -sunElev * 110), -45);
    moonMesh.visible = sunElev < 0.15;

    const weather = state.settings.weather || "clear";
    const isStorm = weather === "storm";
    const isRain = weather === "rain" || isStorm;
    const isNight = sunElev < 0.08;
    const dayFactor = Math.max(0, Math.min(1, (sunElev + 0.18) / 0.65));

    // Sky color blend
    const nightCol = new THREE.Color(0x0b132b);
    const sunsetCol = new THREE.Color(0xe9724c);
    const dayCol = new THREE.Color(isRain ? 0x4b5c6e : 0x62b6f5);
    const sky = nightCol.clone();
    if (dayFactor > 0.05 && dayFactor < 0.45) {
      sky.lerp(sunsetCol, (dayFactor - 0.05) / 0.4);
    } else if (dayFactor >= 0.45) {
      sky.copy(sunsetCol).lerp(dayCol, (dayFactor - 0.45) / 0.55);
    }
    if (isStorm) sky.multiplyScalar(0.55);
    if (thunderFlash > 0) {
      sky.lerp(new THREE.Color(0xe0f2fe), thunderFlash);
      thunderFlash = Math.max(0, thunderFlash - dt * 3.5);
    }
    if (window.BOSS_ACTIVE) {
      sky.lerp(new THREE.Color(0x5c1118), 0.45);
    }

    scene.background.copy(sky);
    scene.fog.color.copy(sky);
    scene.fog.density = isStorm ? 0.0082 : isRain ? 0.0068 : 0.0046;

    sunLight.intensity = isStorm ? 0.55 : 0.25 + dayFactor * 1.15;
    hemiLight.intensity = 0.28 + dayFactor * 0.62;
    starField.material.opacity = isNight && !isRain ? 0.85 : 0.0;

    // Streetlights glow at night / rain
    const lampEm = isNight || isRain ? 2.4 : 0.15;
    for (let i = 0; i < streetGlows.length; i++) {
      streetGlows[i].emissiveIntensity = lampEm;
    }

    // Rain animation
    rainPoints.visible = isRain;
    if (isRain) {
      rainPoints.position.set(playerPos.x, 0, playerPos.z);
      const pos = rainPoints.geometry.attributes.position.array;
      const fall = (isStorm ? 46 : 30) * dt;
      for (let i = 1; i < pos.length; i += 3) {
        pos[i] -= fall;
        if (pos[i] < 0) pos[i] = 42;
      }
      rainPoints.geometry.attributes.position.needsUpdate = true;

      if (isStorm) {
        lightningTimer -= dt;
        if (lightningTimer <= 0) {
          lightningTimer = 7 + Math.random() * 10;
          thunderFlash = 0.9;
          window.AudioFX.thunder();
        }
      }
    }

    // Moving traffic cars + live collider sync!
    traffic.forEach((c) => {
      if (c.axis === "x") {
        c.mesh.position.x += c.dir * c.speed * dt;
        c.mesh.rotation.y = c.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
        if (c.mesh.position.x > 72) c.mesh.position.x = -72;
        if (c.mesh.position.x < -72) c.mesh.position.x = 72;
      } else {
        c.mesh.position.z += c.dir * c.speed * dt;
        c.mesh.rotation.y = c.dir > 0 ? 0 : Math.PI;
        if (c.mesh.position.z > 72) c.mesh.position.z = -72;
        if (c.mesh.position.z < -72) c.mesh.position.z = 72;
      }
      if (window.Collisions && c.id) {
        window.Collisions.updateCircle(c.id, c.mesh.position.x, c.mesh.position.z, true);
      }
    });

    // Walking citizens
    citizens.forEach((n) => {
      n.phase += dt * n.speed * 3.2;
      if (n.axis === "x") {
        n.mesh.position.x += n.dir * n.speed * dt;
        n.mesh.rotation.y = n.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
        if (Math.abs(n.mesh.position.x) > 48) n.dir *= -1;
      } else {
        n.mesh.position.z += n.dir * n.speed * dt;
        n.mesh.rotation.y = n.dir > 0 ? 0 : Math.PI;
        if (Math.abs(n.mesh.position.z) > 48) n.dir *= -1;
      }
      n.mesh.userData.legL.rotation.x = Math.sin(n.phase) * 0.45;
      n.mesh.userData.legR.rotation.x = -Math.sin(n.phase) * 0.45;
    });

    // Treasure Chest shimmer & respawn
    let allOpened = true;
    chests.forEach((c) => {
      if (!c.opened) {
        allOpened = false;
        c.mesh.userData.aura.scale.setScalar(0.92 + Math.sin(now * 4) * 0.12);
      }
    });
    if (allOpened) {
      chestRespawnTimer += dt;
      if (chestRespawnTimer > 120) {
        chestRespawnTimer = 0;
        spawnCityChests();
      }
    }

    // Secret vault unlocks at Floor 2+
    if (secretChestMesh) {
      const unlocked = (state.floorsDone || 0) >= 1 && !state.secretClaimed;
      secretChestMesh.visible = unlocked;
      if (unlocked) secretChestMesh.userData.aura.scale.setScalar(0.95 + Math.sin(now * 5) * 0.14);
    }

    // Sync vehicle unlock state
    if (playerVehicles[1]) playerVehicles[1].unlocked = !!state.ownsCar;
  }

  return {
    init,
    update,
    updateSolarVisual,
    getVehicles: () => playerVehicles,
    getChests: () => chests,
    getSecretPos: () => ({ x: 12.8, z: -7.3 }),
    CITY_HALF,
  };
})();
