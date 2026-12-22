/* Iron Tower Tycoon - High-Detail Sculpted 3D Models (NOT box-like!) */
window.Models = (function () {
  function metalMat(color, metalness, roughness, emissive, emInt) {
    const opts = {
      color: color,
      metalness: metalness !== undefined ? metalness : 0.78,
      roughness: roughness !== undefined ? roughness : 0.24,
      map: window.Textures ? window.Textures.brushedMetal() : null,
    };
    if (emissive !== undefined) {
      opts.emissive = emissive;
      opts.emissiveIntensity = emInt !== undefined ? emInt : 0.6;
    }
    return new THREE.MeshStandardMaterial(opts);
  }

  function glowMat(color, intensity) {
    return new THREE.MeshStandardMaterial({
      color: color,
      emissive: color,
      emissiveIntensity: intensity !== undefined ? intensity : 2.1,
      metalness: 0.2,
      roughness: 0.1,
    });
  }

  function createIronHero(suitDef) {
    const s = suitDef || window.GAME_DATA.SUITS[0];
    const isHulk = s.id === "hulkbuster";
    const bulk = s.bulk || 1.0;

    const root = new THREE.Group();
    const body = new THREE.Group();
    root.add(body);

    const primary = metalMat(s.primary, 0.86, 0.2);
    const secondary = metalMat(s.secondary, 0.9, 0.18);
    const darkJoint = new THREE.MeshStandardMaterial({
      color: 0x1e2532,
      metalness: 0.65,
      roughness: 0.42,
    });
    const glow = glowMat(s.glow, 2.4);

    // ---- TORSO (sculpted V-taper + abs + chest armor) ----
    const torsoGroup = new THREE.Group();
    torsoGroup.position.y = 1.48;
    body.add(torsoGroup);

    // Tapered upper chest core
    const upperChest = new THREE.Mesh(
      new THREE.CylinderGeometry(0.44 * bulk, 0.30 * bulk, 0.66, 16),
      primary
    );
    upperChest.scale.set(1.12, 1.0, 0.78);
    upperChest.position.y = 0.16;
    upperChest.castShadow = true;
    torsoGroup.add(upperChest);

    // Sculpted pectoral plates (smooth flattened spheres)
    [-1, 1].forEach((side) => {
      const pec = new THREE.Mesh(new THREE.SphereGeometry(0.24 * bulk, 14, 12), primary);
      pec.scale.set(1.06, 0.82, 0.62);
      pec.position.set(side * 0.19 * bulk, 0.26, 0.18 * bulk);
      torsoGroup.add(pec);

      // Collarbone gold trim accent
      const collar = new THREE.Mesh(
        new THREE.TorusGeometry(0.14 * bulk, 0.032 * bulk, 8, 16, Math.PI * 0.75),
        secondary
      );
      collar.position.set(side * 0.17 * bulk, 0.44, 0.12 * bulk);
      collar.rotation.set(0.55, side * -0.45, side * 0.8);
      torsoGroup.add(collar);
    });

    // Abs segmented metallic plates
    for (let i = 0; i < 3; i++) {
      const seg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.29 * bulk - i * 0.015, 0.26 * bulk - i * 0.012, 0.12, 12),
        i === 1 ? secondary : primary
      );
      seg.scale.set(1.04, 1.0, 0.72);
      seg.position.y = -0.14 - i * 0.115;
      torsoGroup.add(seg);
    }

    // Arc Reactor chest core (layered bezel + glowing ring + inner crystal!)
    const reactorBezel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.135 * bulk, 0.15 * bulk, 0.07, 18),
      secondary
    );
    reactorBezel.rotation.x = Math.PI / 2;
    reactorBezel.position.set(0, 0.24, 0.305 * bulk);
    torsoGroup.add(reactorBezel);

    const reactorCore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.092 * bulk, 0.092 * bulk, 0.085, 18),
      glow
    );
    reactorCore.rotation.x = Math.PI / 2;
    reactorCore.position.set(0, 0.24, 0.312 * bulk);
    torsoGroup.add(reactorCore);

    const reactorRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.115 * bulk, 0.016 * bulk, 8, 20),
      glow
    );
    reactorRing.position.set(0, 0.24, 0.345 * bulk);
    torsoGroup.add(reactorRing);

    // Back spine + stabilizer jetpack pods
    const jetpack = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24 * bulk, 0.18 * bulk, 0.56, 12),
      darkJoint
    );
    jetpack.scale.set(1.15, 1.0, 0.6);
    jetpack.position.set(0, 0.14, -0.25 * bulk);
    torsoGroup.add(jetpack);

    const backFlames = [];
    [-1, 1].forEach((side) => {
      const pod = new THREE.Mesh(
        new THREE.CylinderGeometry(0.09 * bulk, 0.12 * bulk, 0.38, 12),
        secondary
      );
      pod.position.set(side * 0.2 * bulk, 0.1, -0.34 * bulk);
      pod.rotation.x = 0.16;
      torsoGroup.add(pod);

      const flap = new THREE.Mesh(new THREE.BoxGeometry(0.24 * bulk, 0.03, 0.22 * bulk), primary);
      flap.position.set(side * 0.24 * bulk, 0.32, -0.32 * bulk);
      flap.rotation.z = side * -0.4;
      torsoGroup.add(flap);

      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.09 * bulk, 0.65 * bulk, 10),
        glowMat(0x55e6ff, 2.8)
      );
      flame.position.set(side * 0.2 * bulk, -0.36, -0.38 * bulk);
      flame.rotation.x = Math.PI - 0.16;
      flame.visible = false;
      torsoGroup.add(flame);
      backFlames.push(flame);
    });

    // Waist / Pelvis belt
    const pelvis = new THREE.Mesh(
      new THREE.SphereGeometry(0.28 * bulk, 14, 12),
      primary
    );
    pelvis.scale.set(1.12, 0.72, 0.85);
    pelvis.position.set(0, -0.44, 0);
    torsoGroup.add(pelvis);

    const belt = new THREE.Mesh(
      new THREE.TorusGeometry(0.285 * bulk, 0.042 * bulk, 8, 20),
      secondary
    );
    belt.rotation.x = Math.PI / 2;
    belt.position.set(0, -0.38, 0);
    torsoGroup.add(belt);

    // ---- NECK & SCULPTED HELMET ----
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.62, 0);
    torsoGroup.add(headGroup);

    const neck = new THREE.Mesh(
      new THREE.CylinderGeometry(0.115 * bulk, 0.155 * bulk, 0.18, 12),
      darkJoint
    );
    neck.position.y = -0.06;
    headGroup.add(neck);

    // Main aerodynamic helmet dome
    const helm = new THREE.Mesh(
      new THREE.SphereGeometry(0.24 * bulk, 20, 16),
      primary
    );
    helm.scale.set(0.9, 1.08, 1.0);
    helm.position.y = 0.14;
    helm.castShadow = true;
    headGroup.add(helm);

    // Sculpted faceplate (gold / secondary mask contour)
    const faceplate = new THREE.Mesh(
      new THREE.SphereGeometry(0.215 * bulk, 16, 14, -Math.PI * 0.36, Math.PI * 0.72, 0.25, Math.PI * 0.66),
      secondary
    );
    faceplate.scale.set(0.88, 1.06, 0.98);
    faceplate.rotation.y = -Math.PI / 2;
    faceplate.position.set(0, 0.14, 0.042 * bulk);
    headGroup.add(faceplate);

    // Jaw chin guard
    const chin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.145 * bulk, 0.105 * bulk, 0.14, 12),
      secondary
    );
    chin.scale.set(0.95, 1.0, 0.95);
    chin.position.set(0, -0.03, 0.075 * bulk);
    headGroup.add(chin);

    // Sleek slanted glowing eye slits
    [-1, 1].forEach((side) => {
      const eye = new THREE.Mesh(
        new THREE.BoxGeometry(0.088 * bulk, 0.03 * bulk, 0.028 * bulk),
        glow
      );
      eye.position.set(side * 0.078 * bulk, 0.17, 0.22 * bulk);
      eye.rotation.z = side * 0.18;
      eye.rotation.y = side * -0.18;
      headGroup.add(eye);
    });

    // Hulkbuster armored dome hood + extra chest floodlights!
    if (isHulk) {
      const hood = new THREE.Mesh(
        new THREE.SphereGeometry(0.36 * bulk, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
        primary
      );
      hood.position.set(0, 0.05, -0.05);
      headGroup.add(hood);
      [-1, 1].forEach((side) => {
        const subLight = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), glow);
        subLight.position.set(side * 0.28 * bulk, 0.42, 0.22 * bulk);
        torsoGroup.add(subLight);
      });
    }

    // ---- ARTICULATED ARMS (Shoulder pauldrons + bicep + elbow + gauntlet + palm repulsor) ----
    function makeArm(side) {
      const pivot = new THREE.Group();
      pivot.position.set(side * (0.50 * bulk), 0.36, 0);

      // Curved shoulder pauldron
      const pauldron = new THREE.Mesh(
        new THREE.SphereGeometry(0.195 * bulk, 14, 12),
        isHulk ? secondary : primary
      );
      pauldron.scale.set(1.15, 0.92, 1.05);
      pauldron.position.set(side * 0.06 * bulk, 0.04, 0);
      pivot.add(pauldron);

      const pauldronRim = new THREE.Mesh(
        new THREE.TorusGeometry(0.175 * bulk, 0.025 * bulk, 8, 16, Math.PI),
        secondary
      );
      pauldronRim.position.set(side * 0.06 * bulk, 0.02, 0);
      pauldronRim.rotation.z = side * -Math.PI * 0.4;
      pivot.add(pauldronRim);

      // Upper bicep
      const upper = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12 * bulk, 0.095 * bulk, 0.42, 12),
        secondary
      );
      upper.position.y = -0.22;
      pivot.add(upper);

      // Elbow sphere
      const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.095 * bulk, 10, 10), darkJoint);
      elbow.position.y = -0.44;
      pivot.add(elbow);

      // Lower gauntlet forearm
      const forearm = new THREE.Group();
      forearm.position.y = -0.44;
      pivot.add(forearm);

      const gaunt = new THREE.Mesh(
        new THREE.CylinderGeometry(0.125 * bulk, 0.092 * bulk, 0.42, 12),
        primary
      );
      gaunt.position.y = -0.21;
      forearm.add(gaunt);

      // Sculpted fist
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.105 * bulk, 12, 10), isHulk ? secondary : primary);
      hand.scale.set(0.95, 1.05, 0.85);
      hand.position.y = -0.46;
      forearm.add(hand);

      // Glowing Palm Repulsor
      const palm = new THREE.Mesh(new THREE.SphereGeometry(0.055 * bulk, 10, 8), glow);
      palm.position.set(0, -0.52, 0.04);
      forearm.add(palm);

      torsoGroup.add(pivot);
      return { pivot, forearm, palm };
    }

    const armL = makeArm(-1);
    const armR = makeArm(1);

    // ---- ARTICULATED LEGS (Hip + Thigh + Knee + Greave + Thruster Boot) ----
    const bootFlames = [];
    function makeLeg(side) {
      const pivot = new THREE.Group();
      pivot.position.set(side * (0.21 * bulk), -0.46, 0);

      const hip = new THREE.Mesh(new THREE.SphereGeometry(0.12 * bulk, 10, 10), darkJoint);
      pivot.add(hip);

      const thigh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.155 * bulk, 0.122 * bulk, 0.48, 12),
        primary
      );
      thigh.position.y = -0.25;
      thigh.castShadow = true;
      pivot.add(thigh);

      const thighTrim = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14 * bulk, 0.132 * bulk, 0.12, 12),
        secondary
      );
      thighTrim.position.y = -0.18;
      pivot.add(thighTrim);

      const knee = new THREE.Mesh(new THREE.SphereGeometry(0.12 * bulk, 12, 10), secondary);
      knee.position.set(0, -0.5, 0.03 * bulk);
      pivot.add(knee);

      const shinGroup = new THREE.Group();
      shinGroup.position.y = -0.5;
      pivot.add(shinGroup);

      const shin = new THREE.Mesh(
        new THREE.CylinderGeometry(0.128 * bulk, 0.095 * bulk, 0.48, 12),
        primary
      );
      shin.position.y = -0.24;
      shin.castShadow = true;
      shinGroup.add(shin);

      // Sleek boot
      const boot = new THREE.Mesh(
        new THREE.SphereGeometry(0.135 * bulk, 12, 10),
        primary
      );
      boot.scale.set(0.95, 0.56, 1.48);
      boot.position.set(0, -0.51, 0.09 * bulk);
      shinGroup.add(boot);

      // Boot sole thruster flame
      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.085 * bulk, 0.58 * bulk, 10),
        glowMat(0x55e6ff, 2.8)
      );
      flame.position.set(0, -0.82, 0.02);
      flame.rotation.x = Math.PI;
      flame.visible = false;
      shinGroup.add(flame);
      bootFlames.push(flame);

      torsoGroup.add(pivot);
      return { pivot, shinGroup };
    }

    const legL = makeLeg(-1);
    const legR = makeLeg(1);

    // Energy Shield Dome (for Shield power!)
    const shieldDome = new THREE.Mesh(
      new THREE.SphereGeometry(1.55 * bulk, 20, 14),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.24,
        wireframe: true,
      })
    );
    shieldDome.position.y = 1.45;
    shieldDome.visible = false;
    root.add(shieldDome);

    root.scale.setScalar(s.scale || 1.0);
    root.userData = {
      body,
      torsoGroup,
      headGroup,
      armL,
      armR,
      legL,
      legR,
      backFlames,
      bootFlames,
      shieldDome,
      suitId: s.id,
      glowMat: glow,
      primaryMat: primary,
      secondaryMat: secondary,
      baseScale: s.scale || 1.0,
    };
    return root;
  }

  function createVillain(def) {
    const root = new THREE.Group();
    const isBoss = def.id === "megaBoss";
    const mainMat = metalMat(def.color, 0.72, 0.34);
    const accentMat = glowMat(def.accent, isBoss ? 2.6 : 1.9);
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.6, roughness: 0.5 });

    const body = new THREE.Group();
    root.add(body);

    const torso = new THREE.Mesh(
      new THREE.CylinderGeometry(0.48, 0.32, 0.85, 10),
      mainMat
    );
    torso.scale.set(1.15, 1, 0.82);
    torso.position.y = 1.42;
    torso.castShadow = true;
    body.add(torso);

    // Glowing furnace chest
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 1), accentMat);
    core.position.set(0, 1.48, 0.35);
    body.add(core);

    // Head + menacing horns/visor
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 12), mainMat);
    head.scale.set(0.95, 1.05, 1.02);
    head.position.set(0, 2.08, 0);
    body.add(head);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, 0.08), accentMat);
    visor.position.set(0, 2.1, 0.24);
    body.add(visor);

    [-1, 1].forEach((side) => {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.08, isBoss ? 0.58 : 0.28, 6), mainMat);
      horn.position.set(side * 0.22, 2.34, 0);
      horn.rotation.z = side * -0.45;
      body.add(horn);
    });

    // Spiked shoulder armor & arms
    const arms = [];
    [-1, 1].forEach((side) => {
      const p = new THREE.Group();
      p.position.set(side * 0.58, 1.72, 0);
      const pauldron = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22, 0), mainMat);
      p.add(pauldron);
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.1, 0.72, 8), darkMat);
      arm.position.y = -0.38;
      p.add(arm);
      const claw = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.3, 6), accentMat);
      claw.rotation.x = Math.PI;
      claw.position.y = -0.82;
      p.add(claw);
      body.add(p);
      arms.push(p);
    });

    // Legs
    const legs = [];
    [-1, 1].forEach((side) => {
      const l = new THREE.Group();
      l.position.set(side * 0.22, 0.96, 0);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.12, 0.88, 8), mainMat);
      leg.position.y = -0.44;
      l.add(leg);
      const foot = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 8), darkMat);
      foot.scale.set(1, 0.55, 1.4);
      foot.position.set(0, -0.9, 0.08);
      l.add(foot);
      body.add(l);
      legs.push(l);
    });

    let bossHalo = null;
    if (isBoss) {
      bossHalo = new THREE.Mesh(
        new THREE.TorusGeometry(1.15, 0.07, 8, 28),
        accentMat
      );
      bossHalo.position.set(0, 1.78, -0.45);
      body.add(bossHalo);
    }

    // Floating HP bar above head
    const hpBg = new THREE.Mesh(
      new THREE.PlaneGeometry(1.25, 0.14),
      new THREE.MeshBasicMaterial({ color: 0x0f172a, side: THREE.DoubleSide })
    );
    hpBg.position.y = 2.75;
    root.add(hpBg);

    const hpFill = new THREE.Mesh(
      new THREE.PlaneGeometry(1.18, 0.09),
      new THREE.MeshBasicMaterial({ color: isBoss ? 0xff2244 : 0xef4444, side: THREE.DoubleSide })
    );
    hpFill.position.set(0, 2.75, 0.01);
    root.add(hpFill);

    root.scale.setScalar(def.scale || 1.0);
    root.userData = { arms, legs, hpBg, hpFill, bossHalo, core, mainMat };
    return root;
  }

  function createThief() {
    const root = new THREE.Group();
    const cloth = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.78 });
    const stripe = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.6 });

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.25, 0.78, 12), cloth);
    torso.position.y = 1.2;
    root.add(torso);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.23, 14, 12), cloth);
    head.position.y = 1.82;
    root.add(head);

    // Bandana/Goggles
    const goggles = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.09, 0.08), glowMat(0xff2244, 1.8));
    goggles.position.set(0, 1.84, 0.2);
    root.add(goggles);

    // Beanie hat
    const beanie = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), stripe);
    beanie.position.y = 1.9;
    root.add(beanie);

    // Loot sack on back!
    const sack = new THREE.Mesh(
      new THREE.SphereGeometry(0.3, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0xa16207, roughness: 0.9 })
    );
    sack.scale.set(1, 1.15, 0.85);
    sack.position.set(0, 1.35, -0.36);
    root.add(sack);

    const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.76, 8), cloth);
    legL.position.set(-0.14, 0.42, 0);
    root.add(legL);
    const legR = legL.clone();
    legR.position.x = 0.14;
    root.add(legR);

    // Warning exclamation beacon
    const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), glowMat(0xfacc15, 2.5));
    beacon.position.y = 2.65;
    root.add(beacon);

    root.userData = { legL, legR, beacon, sack };
    return root;
  }

  function createRobotHelper() {
    const root = new THREE.Group();
    const shell = metalMat(0xf8fafc, 0.75, 0.18);
    const glow = glowMat(0x22d3ee, 2.2);

    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.46, 18, 16), shell);
    orb.position.y = 1.35;
    root.add(orb);

    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.54, 0.16, 0.12),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2, metalness: 0.8 })
    );
    visor.position.set(0, 1.38, 0.4);
    root.add(visor);

    [-1, 1].forEach((side) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), glow);
      eye.position.set(side * 0.14, 1.38, 0.45);
      root.add(eye);
    });

    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.05, 8, 24), glow);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 1.15;
    root.add(ring);

    root.userData = { ring, orb };
    return root;
  }

  function createPetDog() {
    const root = new THREE.Group();
    const metal = metalMat(0xe2e8f0, 0.72, 0.24);
    const trim = metalMat(0x2563eb, 0.8, 0.22);
    const glow = glowMat(0x38f2ff, 2.0);

    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.2, 0.68, 12), metal);
    body.rotation.x = Math.PI / 2;
    body.position.y = 0.46;
    root.add(body);

    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.035, 8, 16), glow);
    collar.position.set(0, 0.5, 0.26);
    root.add(collar);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), metal);
    head.scale.set(0.95, 0.9, 1.15);
    head.position.set(0, 0.68, 0.4);
    root.add(head);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.08, 0.08), glow);
    visor.position.set(0, 0.71, 0.6);
    root.add(visor);

    [-1, 1].forEach((side) => {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.18, 6), trim);
      ear.position.set(side * 0.14, 0.9, 0.36);
      ear.rotation.z = side * -0.25;
      root.add(ear);
    });

    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.04, 0.32, 6), trim);
    tail.position.set(0, 0.66, -0.38);
    tail.rotation.x = -0.6;
    root.add(tail);

    const legs = [];
    [
      [-0.14, 0.22],
      [0.14, 0.22],
      [-0.14, -0.22],
      [0.14, -0.22],
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.4, 8), trim);
      leg.position.set(lx, 0.2, lz);
      root.add(leg);
      legs.push(leg);
    });

    root.userData = { tail, legs };
    return root;
  }

  function createCitizen(colorHex) {
    const g = new THREE.Group();
    const shirt = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.75 });
    const pants = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 });
    const skin = new THREE.MeshStandardMaterial({ color: 0xe5b899, roughness: 0.7 });

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.21, 0.68, 10), shirt);
    torso.position.y = 1.1;
    g.add(torso);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 10), skin);
    head.position.y = 1.66;
    g.add(head);

    const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.74, 8), pants);
    legL.position.set(-0.11, 0.38, 0);
    g.add(legL);
    const legR = legL.clone();
    legR.position.x = 0.11;
    g.add(legR);

    g.userData = { legL, legR };
    return g;
  }

  function createVehicle(type) {
    const g = new THREE.Group();
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8 });
    const rimGlow = glowMat(type === "bike" ? 0x00ffff : 0xffb703, 2.0);

    if (type === "bike") {
      // Sleek futuristic Cyber Bike
      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(0.62, 0.52, 2.4),
        metalMat(0x0ea5e9, 0.85, 0.18)
      );
      frame.position.y = 0.72;
      g.add(frame);

      const canopy = new THREE.Mesh(
        new THREE.SphereGeometry(0.35, 12, 10),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.9, roughness: 0.1 })
      );
      canopy.scale.set(0.85, 0.65, 1.85);
      canopy.position.set(0, 1.02, 0.2);
      g.add(canopy);

      [-0.95, 0.95].forEach((wz) => {
        const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.12, 10, 18), wheelMat);
        wheel.rotation.y = Math.PI / 2;
        wheel.position.set(0, 0.45, wz);
        g.add(wheel);

        const glowR = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.035, 6, 18), rimGlow);
        glowR.rotation.y = Math.PI / 2;
        glowR.position.set(0, 0.45, wz);
        g.add(glowR);
      });
    } else {
      // Low aerodynamic Super Car
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(2.05, 0.56, 4.15),
        metalMat(0xdc2626, 0.88, 0.16)
      );
      body.position.y = 0.62;
      body.castShadow = true;
      g.add(body);

      const cabin = new THREE.Mesh(
        new THREE.SphereGeometry(1.0, 14, 12),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.92, roughness: 0.08 })
      );
      cabin.scale.set(0.86, 0.52, 1.28);
      cabin.position.set(0, 0.98, -0.15);
      g.add(cabin);

      // Spoiler wing
      const wing = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.08, 0.36), metalMat(0x111827, 0.8, 0.2));
      wing.position.set(0, 1.22, -1.82);
      g.add(wing);

      // Glowing headlights
      [-0.65, 0.65].forEach((hx) => {
        const hl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.12, 0.08), glowMat(0xfff7d6, 2.5));
        hl.position.set(hx, 0.66, 2.08);
        g.add(hl);
      });

      [
        [-1.02, 1.28],
        [1.02, 1.28],
        [-1.02, -1.28],
        [1.02, -1.28],
      ].forEach(([wx, wz]) => {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.26, 14), wheelMat);
        w.rotation.z = Math.PI / 2;
        w.position.set(wx, 0.38, wz);
        g.add(w);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.03, 6, 14), rimGlow);
        rim.rotation.y = Math.PI / 2;
        rim.position.set(wx + (wx > 0 ? 0.14 : -0.14), 0.38, wz);
        g.add(rim);
      });
    }
    return g;
  }

  function createMoneyMachine(tier, accentHex, isTurbo) {
    const g = new THREE.Group();
    const baseColor = isTurbo ? 0xf59e0b : tier >= 5 ? 0x312e81 : tier >= 3 ? 0x0f766e : 0x334155;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.2, 0.45, 16), metalMat(baseColor, 0.78, 0.28));
    base.position.y = 0.22;
    g.add(base);

    const coreCol = isTurbo ? 0xfde047 : accentHex || 0x38bdf8;
    const tube = new THREE.Mesh(
      new THREE.CylinderGeometry(0.48, 0.56, 1.75, 14),
      new THREE.MeshStandardMaterial({
        color: coreCol,
        emissive: coreCol,
        emissiveIntensity: 0.9,
        transparent: true,
        opacity: 0.85,
      })
    );
    tube.position.y = 1.28;
    g.add(tube);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.08, 10, 20), metalMat(0xfbbf24, 0.9, 0.18));
    ring.position.y = 1.35;
    g.add(ring);

    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.92, 0.28, 14), metalMat(0x1e293b, 0.8, 0.22));
    cap.position.y = 2.24;
    g.add(cap);

    const coin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.32, 0.08, 16),
      glowMat(0xfacc15, 1.8)
    );
    coin.rotation.x = Math.PI / 2;
    coin.position.y = 2.8;
    g.add(coin);

    g.userData = { ring, coin, tube };
    return g;
  }

  function createChest() {
    const g = new THREE.Group();
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(1.25, 0.72, 0.86),
      new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.55, metalness: 0.3 })
    );
    box.position.y = 0.38;
    g.add(box);

    const lid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.43, 0.43, 1.25, 12, 1, false, 0, Math.PI),
      metalMat(0xf59e0b, 0.88, 0.2)
    );
    lid.rotation.z = Math.PI / 2;
    lid.position.y = 0.72;
    g.add(lid);

    const lock = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), glowMat(0x38f2ff, 2.2));
    lock.position.set(0, 0.62, 0.46);
    g.add(lock);

    const aura = new THREE.Mesh(
      new THREE.RingGeometry(0.9, 1.22, 24),
      new THREE.MeshBasicMaterial({ color: 0xfde047, side: THREE.DoubleSide, transparent: true, opacity: 0.75 })
    );
    aura.rotation.x = -Math.PI / 2;
    aura.position.y = 0.06;
    g.add(aura);

    g.userData = { aura, lock };
    return g;
  }

  return {
    createIronHero,
    createVillain,
    createThief,
    createRobotHelper,
    createPetDog,
    createCitizen,
    createVehicle,
    createMoneyMachine,
    createChest,
    metalMat,
    glowMat,
  };
})();
