/* Iron Tower Tycoon - High-Detail Sculpted 3D Models (NOT box-like!) */
window.Models = (function () {
  function metalMat(color, metalness, roughness, emissive, emInt) {
    const opts = {
      color: color,
      // Cap metalness: high metalness kills diffuse color in r128 -> hero
      // turned black/white mirror instead of red/gold. Keep color visible.
      metalness: Math.min(metalness !== undefined ? metalness : 0.3, 0.35),
      roughness: Math.max(roughness !== undefined ? roughness : 0.38, 0.34),
      envMap: window.ENV_TEX || null,
      envMapIntensity: 0.35,
    };
    if (emissive !== undefined) {
      opts.emissive = emissive;
      opts.emissiveIntensity = emInt !== undefined ? emInt : 0.6;
    } else {
      // faint self-tint: armor color stays visible on shadow/back side
      opts.emissive = color;
      opts.emissiveIntensity = 0.22;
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
      color: 0x39445a,
      metalness: 0.2,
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

    // Mouth slit + ear discs + helmet seam
    box(headGroup, 0.13 * bulk, 0.022 * bulk, 0.02, darkJoint, 0, -0.015, 0.205 * bulk);
    [-1, 1].forEach((side) => {
      const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.065 * bulk, 0.065 * bulk, 0.04, 12), secondary);
      ear.rotation.z = Math.PI / 2;
      ear.position.set(side * 0.215 * bulk, 0.1, 0);
      headGroup.add(ear);
    });
    const seam = new THREE.Mesh(new THREE.TorusGeometry(0.222 * bulk, 0.012 * bulk, 6, 22), darkJoint);
    seam.scale.set(0.92, 1.06, 1);
    seam.position.set(0, 0.14, 0.01);
    headGroup.add(seam);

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
    const skin = new THREE.MeshStandardMaterial({ color: 0xd9a066, roughness: 0.7 });
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.9 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 });

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.2, 0.66, 12), shirt);
    torso.scale.set(1.15, 1, 0.82);
    torso.position.y = 1.12;
    torso.castShadow = true;
    g.add(torso);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 12), skin);
    head.scale.set(0.92, 1.05, 0.98);
    head.position.y = 1.68;
    g.add(head);
    // Hair cap
    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.205, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), hairMat
    );
    hair.scale.set(0.94, 1.02, 1.0);
    hair.position.set(0, 1.7, -0.015);
    g.add(hair);

    // Arms on shoulder pivots (swing while walking)
    function makeArm(side) {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.3, 1.38, 0);
      const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.075, 0.3, 8), shirt);
      sleeve.position.y = -0.14;
      pivot.add(sleeve);
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.052, 0.42, 8), skin);
      arm.position.y = -0.48;
      pivot.add(arm);
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), skin);
      hand.position.y = -0.72;
      pivot.add(hand);
      pivot.rotation.z = side * 0.1;
      g.add(pivot);
      return pivot;
    }
    const armL = makeArm(-1);
    const armR = makeArm(1);

    function makeLeg(side) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.07, 0.76, 8), pants);
      leg.position.set(side * 0.12, 0.4, 0);
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.08, 0.27), shoeMat);
      shoe.position.set(0, -0.36, 0.05);
      leg.add(shoe);
      g.add(leg);
      return leg;
    }
    const legL = makeLeg(-1);
    const legR = makeLeg(1);

    g.userData = { legL, legR, armL, armR };
    return g;
  }

  /* ================= REALISTIC VEHICLES =================
     Forward = +Z, up = +Y. Wheels stored in userData.wheels
     (each with userData.radius) so callers can spin them. */
  const _vehMats = {};
  function vehMat(key, make) {
    if (!_vehMats[key]) _vehMats[key] = make();
    return _vehMats[key];
  }
  function paintMat(color) {
    return vehMat("paint_" + color, () =>
      new THREE.MeshPhysicalMaterial({
        color: color, emissive: color, emissiveIntensity: 0.14, metalness: 0.08, roughness: 0.38,
        clearcoat: 0.6, clearcoatRoughness: 0.2, envMap: window.ENV_TEX || null, envMapIntensity: 0.35,
      })
    );
  }
  function glassMat() {
    return vehMat("glass", () =>
      new THREE.MeshPhysicalMaterial({
        color: 0x1d3a52, metalness: 0.05, roughness: 0.18,
        clearcoat: 0.5, clearcoatRoughness: 0.15, envMap: window.ENV_TEX || null, envMapIntensity: 0.45,
        transparent: true, opacity: 0.94,
      })
    );
  }
  function chromeMat() {
    return vehMat("chrome", () =>
      new THREE.MeshStandardMaterial({ color: 0xaeb9c6, metalness: 0.55, roughness: 0.32, envMap: window.ENV_TEX || null, envMapIntensity: 0.45 })
    );
  }
  function plasticMat() {
    return vehMat("plastic", () =>
      new THREE.MeshStandardMaterial({ color: 0x171a1f, metalness: 0.2, roughness: 0.72 })
    );
  }
  function tireMat() {
    return vehMat("tire", () =>
      new THREE.MeshStandardMaterial({ color: 0x0b0c0e, metalness: 0.0, roughness: 0.95 })
    );
  }
  function headlightMat() {
    return vehMat("headlight", () => glowMat(0xfff3cf, 1.9));
  }
  function taillightMat() {
    return vehMat("taillight", () => glowMat(0xe0112b, 1.6));
  }
  function indicatorMat() {
    return vehMat("indicator", () => glowMat(0xff9f1a, 1.4));
  }

  // Wheel with tire, alloy rim face (spoke texture) and hub. Axle along X.
  function makeWheel(radius, width, side) {
    const w = new THREE.Group();
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 22), tireMat());
    tire.rotation.z = Math.PI / 2;
    w.add(tire);
    // Rounded tire shoulders
    const shoulder = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 0.86, radius * 0.17, 8, 22), tireMat()
    );
    shoulder.rotation.y = Math.PI / 2;
    w.add(shoulder);
    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.6, radius * 0.6, width * 0.92, 18),
      vehMat("rimdark", () => new THREE.MeshStandardMaterial({ color: 0x2a2f36, metalness: 0.8, roughness: 0.35 }))
    );
    rim.rotation.z = Math.PI / 2;
    w.add(rim);
    if (window.Textures && window.Textures.wheelFace) {
      const face = new THREE.Mesh(
        new THREE.CircleGeometry(radius * 0.6, 20),
        new THREE.MeshStandardMaterial({ map: window.Textures.wheelFace(), metalness: 0.55, roughness: 0.35 })
      );
      face.rotation.y = side >= 0 ? Math.PI / 2 : -Math.PI / 2;
      face.position.x = side * (width / 2 + 0.006);
      w.add(face);
    }
    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.16, radius * 0.16, width + 0.03, 10), chromeMat()
    );
    hub.rotation.z = Math.PI / 2;
    w.add(hub);
    w.userData.radius = radius;
    return w;
  }

  // Extrude a side-profile Shape (x = length, front +x; y = height)
  // across the vehicle width. Result: front faces +Z.
  function profileMesh(shape, width, mat, bevel) {
    const b = bevel === undefined ? 0.1 : bevel;
    const depth = Math.max(0.05, width - b * 2);
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: depth, bevelEnabled: true, bevelThickness: b,
      bevelSize: b * 0.9, bevelSegments: 4, curveSegments: 14, steps: 1,
    });
    geo.translate(0, 0, -depth / 2);
    const m = new THREE.Mesh(geo, mat);
    m.rotation.y = -Math.PI / 2;
    m.castShadow = true;
    return m;
  }

  function box(parent, w, h, d, mat, x, y, z, rx, ry, rz) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    if (rx) m.rotation.x = rx;
    if (ry) m.rotation.y = ry;
    if (rz) m.rotation.z = rz;
    parent.add(m);
    return m;
  }

  // Cylinder tube between two points (forks, handlebars, rails...)
  function tube(parent, x1, y1, z1, x2, y2, z2, r, mat) {
    const a = new THREE.Vector3(x1, y1, z1);
    const b = new THREE.Vector3(x2, y2, z2);
    const len = a.distanceTo(b);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 8), mat);
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()
    );
    parent.add(m);
    return m;
  }

  function addPlate(parent, x, y, z, ry) {
    const mat = window.Textures && window.Textures.plate
      ? new THREE.MeshStandardMaterial({ map: window.Textures.plate(), roughness: 0.5 })
      : new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.14, 0.02), mat);
    p.position.set(x, y, z);
    if (ry) p.rotation.y = ry;
    parent.add(p);
    return p;
  }

  function addMirrors(parent, halfW, y, z, paint) {
    [-1, 1].forEach((side) => {
      tube(parent, side * halfW, y - 0.06, z, side * (halfW + 0.13), y, z, 0.025, plasticMat());
      box(parent, 0.07, 0.15, 0.24, paint, side * (halfW + 0.16), y + 0.02, z);
      box(parent, 0.015, 0.12, 0.2, chromeMat(), side * (halfW + 0.2), y + 0.02, z);
    });
  }

  function buildCarBody(cfg, color) {
    const g = new THREE.Group();
    const paint = paintMat(color);
    const W = cfg.width, halfW = W / 2;
    const front = cfg.front, rear = cfg.rear; // shape x extents (front +, rear -)

    // ---- Lower body: sculpted side profile ----
    const s = new THREE.Shape();
    s.moveTo(rear + 0.06, 0.3);
    s.quadraticCurveTo(rear - 0.04, 0.55, rear, cfg.trunkY - 0.12);
    s.quadraticCurveTo(rear + 0.1, cfg.trunkY, cfg.trunkX, cfg.beltY);
    s.lineTo(cfg.hoodX, cfg.beltY - 0.02);
    s.quadraticCurveTo(front - 0.35, cfg.hoodY, front - 0.04, cfg.noseY);
    s.quadraticCurveTo(front + 0.04, cfg.noseY - 0.18, front - 0.05, 0.34);
    s.lineTo(rear + 0.25, 0.26);
    s.quadraticCurveTo(rear + 0.05, 0.26, rear + 0.06, 0.3);
    g.add(profileMesh(s, W, paint));

    // ---- Glasshouse (dark tinted windows) ----
    const gs = new THREE.Shape();
    gs.moveTo(cfg.glassRearX, cfg.beltY - 0.04);
    gs.quadraticCurveTo(cfg.roofRearX - 0.18, cfg.roofY - 0.06, cfg.roofRearX, cfg.roofY);
    gs.lineTo(cfg.roofFrontX, cfg.roofY);
    gs.quadraticCurveTo(cfg.roofFrontX + 0.3, cfg.roofY - 0.1, cfg.glassFrontX, cfg.beltY - 0.02);
    gs.lineTo(cfg.glassRearX, cfg.beltY - 0.04);
    const glassW = W - 0.3;
    g.add(profileMesh(gs, glassW, glassMat(), 0.045));

    // Roof panel in body colour
    const roofLen = cfg.roofFrontX - cfg.roofRearX + 0.34;
    const roof = box(g, glassW - 0.04, 0.07, roofLen, paint,
      0, cfg.roofY + 0.035, (cfg.roofFrontX + cfg.roofRearX) / 2, 0.03);
    roof.castShadow = true;

    // A-pillars + B-pillars
    [-1, 1].forEach((side) => {
      tube(g, side * (glassW / 2), cfg.beltY, cfg.glassFrontX - 0.06,
        side * (glassW / 2 - 0.03), cfg.roofY, cfg.roofFrontX + 0.04, 0.035, paint);
      box(g, 0.04, cfg.roofY - cfg.beltY, 0.07, plasticMat(),
        side * (glassW / 2 + 0.01), (cfg.roofY + cfg.beltY) / 2, cfg.bPillarZ);
      // Chrome window sill + side skirt + door handles
      box(g, 0.03, 0.035, cfg.glassFrontX - cfg.glassRearX, chromeMat(),
        side * (halfW - 0.06), cfg.beltY + 0.01, (cfg.glassFrontX + cfg.glassRearX) / 2);
      box(g, 0.05, 0.16, cfg.wheelZ * 2 - 0.5, plasticMat(), side * (halfW - 0.03), 0.3, 0);
      box(g, 0.03, 0.035, 0.2, chromeMat(), side * (halfW + 0.005), cfg.beltY - 0.14, 0.18);
      box(g, 0.03, 0.035, 0.2, chromeMat(), side * (halfW + 0.005), cfg.beltY - 0.14, -0.72);
    });

    // ---- Sculpted sides: fender bulges, door crease, handles line, interior ----
    const seatMat2 = vehMat("carseat", () =>
      new THREE.MeshStandardMaterial({ color: 0x22262e, roughness: 0.9 }));
    // Interior visible through glass: dash, steering, seats
    box(g, glassW - 0.24, 0.16, 0.42, seatMat2, 0, cfg.beltY + 0.08, cfg.glassFrontX - 0.34);
    const steer = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.028, 8, 18), seatMat2);
    steer.position.set(-0.38, cfg.beltY + 0.2, cfg.glassFrontX - 0.55);
    steer.rotation.x = -0.5;
    g.add(steer);
    [-0.4, 0.4].forEach((sx) => {
      const seat = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 8), seatMat2);
      seat.scale.set(0.85, 1.25, 0.55);
      seat.position.set(sx, cfg.beltY + 0.18, cfg.bPillarZ - 0.28);
      g.add(seat);
      const bench = new THREE.Mesh(new THREE.SphereGeometry(0.36, 10, 8), seatMat2);
      bench.scale.set(1.9, 1.05, 0.5);
      bench.position.set(0, cfg.beltY + 0.12, cfg.glassRearX + 0.34);
      g.add(bench);
    });
    // Windshield wipers
    [-0.34, 0.3].forEach((sx) => {
      tube(g, sx, cfg.beltY + 0.05, cfg.glassFrontX - 0.04,
        sx + 0.22, cfg.beltY + 0.34, cfg.glassFrontX - 0.3, 0.016, plasticMat());
    });
    [-1, 1].forEach((side) => {
      // Rounded fender haunches over both wheels (kills the flat slab side)
      [cfg.wheelZ, -cfg.wheelZ].forEach((wz) => {
        const haunch = new THREE.Mesh(new THREE.SphereGeometry(cfg.wheelR + 0.24, 14, 10), paint);
        haunch.scale.set(0.34, 0.92, 1.55);
        haunch.position.set(side * (halfW - 0.07), cfg.wheelR + 0.3, wz);
        haunch.castShadow = true;
        g.add(haunch);
        // Arch lip trim
        const lip = new THREE.Mesh(
          new THREE.TorusGeometry(cfg.wheelR + 0.1, 0.045, 8, 20, Math.PI), plasticMat());
        lip.rotation.y = Math.PI / 2;
        lip.position.set(side * (halfW + 0.015), cfg.wheelR + 0.02, wz);
        g.add(lip);
      });
      // Door shut-lines + character crease along the flank
      const creaseY = cfg.beltY - 0.3;
      tube(g, side * (halfW + 0.012), creaseY + 0.06, cfg.wheelZ - 0.55,
        side * (halfW + 0.012), creaseY - 0.04, -cfg.wheelZ + 0.55, 0.018, chromeMat());
      [0.42, -0.52].forEach((dz) => {
        tube(g, side * (halfW + 0.008), cfg.beltY - 0.06, dz,
          side * (halfW + 0.008), 0.34, dz - 0.05, 0.012, plasticMat());
      });
      // Side indicator + fuel flap
      box(g, 0.025, 0.05, 0.16, indicatorMat(), side * (halfW + 0.01), cfg.beltY - 0.18, cfg.wheelZ - 0.62);
      const flap = new THREE.Mesh(new THREE.CircleGeometry(0.09, 14), paint);
      flap.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      flap.position.set(side * (halfW + 0.012), cfg.beltY - 0.16, -cfg.wheelZ + 0.42);
      g.add(flap);
    });
    // Rounded hood + trunk crowns so top surfaces are not flat slabs
    const hoodCrown = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), paint);
    hoodCrown.scale.set(halfW - 0.14, 0.17, Math.max(0.5, (front - cfg.hoodX) * 0.62));
    hoodCrown.position.set(0, cfg.hoodY - 0.1, (front + cfg.hoodX) / 2 + 0.08);
    hoodCrown.castShadow = true;
    g.add(hoodCrown);
    const trunkCrown = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), paint);
    trunkCrown.scale.set(halfW - 0.16, 0.15, Math.max(0.42, (cfg.trunkX - rear) * 0.6));
    trunkCrown.position.set(0, cfg.trunkY - 0.09, (rear + cfg.trunkX) / 2);
    g.add(trunkCrown);
    // Curved roof skin over the flat roof panel
    const roofSkin = new THREE.Mesh(
      new THREE.CylinderGeometry(halfW + 0.55, halfW + 0.55, roofLen + 0.1, 18, 1, true, Math.PI * 0.86, Math.PI * 0.28),
      paint);
    roofSkin.rotation.x = Math.PI / 2;
    roofSkin.scale.set(1, 1, 0.32);
    roofSkin.position.set(0, cfg.roofY - (halfW + 0.55) * 0.32 + 0.16, (cfg.roofFrontX + cfg.roofRearX) / 2);
    roofSkin.castShadow = true;
    g.add(roofSkin);

    // ---- Wheels + dark wheel arches ----
    const wheels = [];
    [[-1, cfg.wheelZ], [1, cfg.wheelZ], [-1, -cfg.wheelZ], [1, -cfg.wheelZ]].forEach(([side, wz]) => {
      const arch = new THREE.Mesh(
        new THREE.CircleGeometry(cfg.wheelR + 0.11, 20),
        vehMat("arch", () => new THREE.MeshStandardMaterial({ color: 0x0a0b0d, roughness: 0.95 }))
      );
      arch.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      arch.position.set(side * (halfW - 0.015), cfg.wheelR, wz);
      g.add(arch);
      const w = makeWheel(cfg.wheelR, cfg.wheelW, side);
      w.position.set(side * (halfW - cfg.wheelW / 2 + 0.02), cfg.wheelR, wz);
      g.add(w);
      wheels.push(w);
    });

    // ---- Front face: grille, headlights, bumper, plate ----
    const fz = front - 0.02;
    box(g, W * 0.52, 0.2, 0.07, plasticMat(), 0, cfg.noseY - 0.04, fz, -0.12);
    box(g, W * 0.52, 0.045, 0.08, chromeMat(), 0, cfg.noseY + 0.02, fz + 0.005, -0.12);
    [-1, 1].forEach((side) => {
      const hl = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), headlightMat());
      hl.scale.set(1.55, 0.62, 0.55);
      hl.position.set(side * halfW * 0.68, cfg.noseY + 0.05, fz - 0.03);
      g.add(hl);
      const ind = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), indicatorMat());
      ind.scale.set(1.2, 0.7, 0.6);
      ind.position.set(side * halfW * 0.93, cfg.noseY + 0.03, fz - 0.09);
      g.add(ind);
      const fog = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.05, 10), headlightMat());
      fog.rotation.x = Math.PI / 2;
      fog.position.set(side * halfW * 0.66, 0.36, fz + 0.03);
      g.add(fog);
    });
    box(g, W - 0.12, 0.24, 0.2, paint, 0, 0.38, fz - 0.06);
    box(g, W - 0.3, 0.13, 0.1, plasticMat(), 0, 0.27, fz + 0.02);
    addPlate(g, 0, 0.44, fz + 0.05);

    // ---- Rear face: tail-light strip, bumper, exhausts, plate ----
    const rz = rear + 0.02;
    box(g, W * 0.78, 0.13, 0.06, taillightMat(), 0, cfg.trunkY - 0.14, rz);
    box(g, W - 0.12, 0.24, 0.2, paint, 0, 0.4, rz + 0.06);
    addPlate(g, 0, 0.58, rz - 0.02, Math.PI);
    [-1, 1].forEach((side) => {
      const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.22, 10), chromeMat());
      ex.rotation.x = Math.PI / 2;
      ex.position.set(side * halfW * 0.58, 0.26, rz - 0.04);
      g.add(ex);
    });

    // Rounded bumper bars + DRL strips + grille slats + rear diffuser
    [[fz - 0.02, 0.42], [rz + 0.02, 0.44]].forEach(([bz, by]) => {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, W - 0.24, 14), paint);
      bar.rotation.z = Math.PI / 2;
      bar.scale.set(1, 1, 0.72);
      bar.position.set(0, by, bz);
      bar.castShadow = true;
      g.add(bar);
    });
    [-1, 1].forEach((side) => {
      const drl = box(g, 0.42, 0.045, 0.04, headlightMat(), side * halfW * 0.66, cfg.noseY + 0.16, fz + 0.01, -0.1);
      drl.castShadow = false;
      const housing = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 10), plasticMat());
      housing.scale.set(1.6, 0.66, 0.4);
      housing.position.set(side * halfW * 0.68, cfg.noseY + 0.05, fz - 0.07);
      g.add(housing);
    });
    for (let gi = -2; gi <= 2; gi++) {
      box(g, 0.045, 0.17, 0.03, chromeMat(), gi * W * 0.1, cfg.noseY - 0.04, fz + 0.045, -0.12);
    }
    box(g, W * 0.62, 0.16, 0.12, plasticMat(), 0, 0.2, rz + 0.03);
    for (let di = -3; di <= 3; di++) {
      box(g, 0.04, 0.13, 0.14, plasticMat(), di * W * 0.09, 0.2, rz + 0.02);
    }

    addMirrors(g, halfW - 0.08, cfg.beltY + 0.16, cfg.glassFrontX - 0.18, paint);
    // Shark-fin antenna
    const fin = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.18, 4), paint);
    fin.scale.set(0.45, 1, 1.6);
    fin.position.set(0, cfg.roofY + 0.13, cfg.roofRearX + 0.12);
    g.add(fin);

    g.userData.wheels = wheels;
    return g;
  }

  const CAR_CONFIGS = {
    sedan: {
      width: 1.86, front: 2.24, rear: -2.24, beltY: 0.92, trunkY: 0.94, trunkX: -1.55,
      hoodX: 0.85, hoodY: 0.8, noseY: 0.62, roofY: 1.42,
      glassFrontX: 0.8, roofFrontX: 0.02, roofRearX: -0.95, glassRearX: -1.55,
      bPillarZ: -0.45, wheelZ: 1.42, wheelR: 0.34, wheelW: 0.24,
    },
    hatch: {
      width: 1.8, front: 2.05, rear: -1.95, beltY: 0.95, trunkY: 1.0, trunkX: -1.6,
      hoodX: 0.75, hoodY: 0.84, noseY: 0.66, roofY: 1.48,
      glassFrontX: 0.72, roofFrontX: -0.02, roofRearX: -1.05, glassRearX: -1.62,
      bPillarZ: -0.4, wheelZ: 1.28, wheelR: 0.33, wheelW: 0.23,
    },
    suv: {
      width: 1.98, front: 2.3, rear: -2.3, beltY: 1.12, trunkY: 1.16, trunkX: -2.0,
      hoodX: 0.95, hoodY: 1.02, noseY: 0.82, roofY: 1.82,
      glassFrontX: 0.9, roofFrontX: 0.25, roofRearX: -1.75, glassRearX: -2.05,
      bPillarZ: -0.55, wheelZ: 1.5, wheelR: 0.42, wheelW: 0.28,
    },
    sports: {
      width: 1.98, front: 2.32, rear: -2.28, beltY: 0.8, trunkY: 0.86, trunkX: -1.7,
      hoodX: 0.7, hoodY: 0.68, noseY: 0.5, roofY: 1.2,
      glassFrontX: 0.55, roofFrontX: -0.12, roofRearX: -1.0, glassRearX: -1.7,
      bPillarZ: -0.55, wheelZ: 1.48, wheelR: 0.38, wheelW: 0.3,
    },
  };

  function buildAuto(color) {
    const g = new THREE.Group();
    const paint = paintMat(color === undefined ? 0xf5b301 : color); // auto yellow
    const green = paintMat(0x1d7a3a);
    const seatMat = vehMat("seat", () =>
      new THREE.MeshStandardMaterial({ color: 0x23262b, roughness: 0.85 }));

    // Lower body tub (green) + side panels
    const tub = box(g, 1.32, 0.62, 2.05, green, 0, 0.58, -0.28);
    tub.castShadow = true;
    box(g, 1.36, 0.3, 2.0, paint, 0, 0.34, -0.28); // yellow lower band
    box(g, 1.2, 0.08, 0.7, plasticMat(), 0, 0.3, 0.72); // driver floor

    // Front cowl (rounded nose) in yellow
    const cowl = new THREE.Mesh(new THREE.SphereGeometry(0.52, 16, 12), paint);
    cowl.scale.set(1.05, 1.25, 0.95);
    cowl.position.set(0, 0.78, 0.88);
    cowl.castShadow = true;
    g.add(cowl);
    // Round headlight + indicators
    const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.12, 14), headlightMat());
    hl.rotation.x = Math.PI / 2 - 0.18;
    hl.position.set(0, 0.98, 1.34);
    g.add(hl);
    [-1, 1].forEach((side) => {
      const ind = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), indicatorMat());
      ind.position.set(side * 0.42, 0.86, 1.24);
      g.add(ind);
    });
    addPlate(g, 0, 0.52, 1.38);

    // Windshield with frame
    const shield = box(g, 1.08, 0.78, 0.035, glassMat(), 0, 1.52, 0.78, -0.22);
    shield.castShadow = false;
    box(g, 1.14, 0.06, 0.06, plasticMat(), 0, 1.9, 0.7, -0.22);
    box(g, 1.14, 0.06, 0.06, plasticMat(), 0, 1.15, 0.87, -0.22);

    // Canopy hood (elongated dome, open look via dark underside disc)
    const canopy = new THREE.Mesh(
      new THREE.SphereGeometry(1.0, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
      new THREE.MeshStandardMaterial({ color: 0x2b2b2e, roughness: 0.8, side: THREE.DoubleSide })
    );
    canopy.scale.set(0.72, 0.62, 1.28);
    canopy.position.set(0, 1.42, -0.3);
    canopy.castShadow = true;
    g.add(canopy);
    // Canopy support poles
    [-1, 1].forEach((side) => {
      tube(g, side * 0.62, 0.9, 0.62, side * 0.62, 1.86, 0.62, 0.028, plasticMat());
      tube(g, side * 0.62, 0.9, -1.22, side * 0.62, 1.8, -1.22, 0.028, plasticMat());
    });

    // Driver saddle + passenger bench with backrest
    box(g, 0.55, 0.14, 0.55, seatMat, 0, 0.92, 0.28);
    box(g, 1.14, 0.16, 0.55, seatMat, 0, 0.9, -0.72);
    box(g, 1.14, 0.55, 0.14, seatMat, 0, 1.22, -1.05, -0.12);

    // Handlebar + stem + mirrors
    tube(g, 0, 0.75, 0.95, 0, 1.28, 0.68, 0.04, plasticMat());
    tube(g, -0.34, 1.3, 0.66, 0.34, 1.3, 0.66, 0.032, chromeMat());
    [-1, 1].forEach((side) => {
      tube(g, side * 0.3, 1.3, 0.66, side * 0.42, 1.52, 0.62, 0.018, plasticMat());
      box(g, 0.05, 0.14, 0.18, plasticMat(), side * 0.44, 1.56, 0.62);
    });

    // Wheels: 1 front, 2 rear + mudguards
    const wheels = [];
    const fw = makeWheel(0.28, 0.16, 1);
    fw.position.set(0, 0.28, 1.08);
    g.add(fw); wheels.push(fw);
    const fender = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.07, 8, 14, Math.PI), paint);
    fender.rotation.y = Math.PI / 2;
    fender.position.set(0, 0.3, 1.08);
    g.add(fender);
    [-1, 1].forEach((side) => {
      const w = makeWheel(0.29, 0.18, side);
      w.position.set(side * 0.64, 0.29, -0.92);
      g.add(w); wheels.push(w);
      box(g, 0.24, 0.1, 0.78, green, side * 0.64, 0.62, -0.92); // rear mudguard
      const tl = box(g, 0.16, 0.1, 0.05, taillightMat(), side * 0.45, 0.78, -1.32);
      tl.castShadow = false;
    });
    addPlate(g, 0, 0.55, -1.33, Math.PI);
    // Exhaust
    const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.5, 8), chromeMat());
    ex.rotation.x = Math.PI / 2;
    ex.position.set(0.4, 0.24, -1.25);
    g.add(ex);

    g.userData.wheels = wheels;
    return g;
  }

  function buildTruck(color) {
    const g = new THREE.Group();
    const paint = paintMat(color === undefined ? 0x2563eb : color);
    const cargoMat = vehMat("cargo", () =>
      new THREE.MeshStandardMaterial({ color: 0xe8ebef, metalness: 0.25, roughness: 0.55 }));

    // Chassis
    box(g, 1.7, 0.28, 5.5, plasticMat(), 0, 0.52, -0.1);
    // Cab: extruded profile (front +x in shape)
    const cs = new THREE.Shape();
    cs.moveTo(1.15, 0.55);
    cs.lineTo(2.72, 0.55);
    cs.quadraticCurveTo(2.86, 0.7, 2.84, 1.15);
    cs.lineTo(2.78, 1.5);              // grille face
    cs.quadraticCurveTo(2.55, 2.15, 2.2, 2.32); // windshield slope
    cs.lineTo(1.25, 2.36);             // roof
    cs.quadraticCurveTo(1.12, 2.3, 1.12, 1.6);
    cs.lineTo(1.15, 0.55);
    g.add(profileMesh(cs, 1.95, paint, 0.05));
    // Cab glass band
    const cg = new THREE.Shape();
    cg.moveTo(1.22, 1.62);
    cg.lineTo(2.42, 1.62);
    cg.quadraticCurveTo(2.32, 2.12, 2.08, 2.26);
    cg.lineTo(1.28, 2.28);
    cg.lineTo(1.22, 1.62);
    g.add(profileMesh(cg, 1.99, glassMat(), 0.03));
    box(g, 1.9, 0.08, 1.15, paint, 0, 2.4, 1.72); // cab roof
    box(g, 1.85, 0.06, 0.4, paint, 0, 2.22, 2.62, 0.25); // sun visor
    // Grille + headlights + bumper
    box(g, 1.35, 0.55, 0.08, plasticMat(), 0, 1.05, 2.83);
    box(g, 1.35, 0.07, 0.09, chromeMat(), 0, 1.22, 2.84);
    box(g, 1.35, 0.07, 0.09, chromeMat(), 0, 0.92, 2.84);
    [-1, 1].forEach((side) => {
      box(g, 0.34, 0.2, 0.07, headlightMat(), side * 0.74, 1.08, 2.83);
      box(g, 0.34, 0.09, 0.07, indicatorMat(), side * 0.74, 0.88, 2.83);
    });
    box(g, 2.0, 0.3, 0.22, plasticMat(), 0, 0.55, 2.82);
    addPlate(g, 0, 0.55, 2.94);
    addMirrors(g, 0.92, 2.0, 2.35, paint);
    // Exhaust stack behind cab
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.1, 10), chromeMat());
    stack.position.set(0.88, 1.7, 1.02);
    g.add(stack);
    // Fuel tank
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 1.1, 14), chromeMat());
    tank.rotation.x = Math.PI / 2;
    tank.position.set(-0.82, 0.55, 0.55);
    g.add(tank);

    // Cargo box with ribbed sides + rear doors
    const cargo = box(g, 2.14, 2.05, 3.7, cargoMat, 0, 1.72, -1.05);
    cargo.castShadow = true;
    box(g, 2.2, 0.1, 3.76, paint, 0, 2.79, -1.05); // cargo roof band
    box(g, 2.16, 0.34, 3.72, paint, 0, 0.88, -1.05); // lower colour band
    [-1, 1].forEach((side) => {
      for (let i = 0; i < 7; i++) {
        box(g, 0.04, 1.6, 0.09, vehMat("rib", () =>
          new THREE.MeshStandardMaterial({ color: 0xc9ced6, metalness: 0.3, roughness: 0.6 })),
          side * 1.08, 1.85, -2.62 + i * 0.52);
      }
    });
    box(g, 0.05, 1.9, 0.05, plasticMat(), 0, 1.72, -2.92); // rear door seam
    [-1, 1].forEach((side) => {
      box(g, 0.3, 0.16, 0.06, taillightMat(), side * 0.82, 0.82, -2.92);
      box(g, 0.3, 0.1, 0.06, indicatorMat(), side * 0.82, 1.0, -2.92);
    });
    addPlate(g, 0, 0.62, -2.93, Math.PI);

    // Wheels: front pair + rear double axle
    const wheels = [];
    [[-1, 1.95], [1, 1.95], [-1, -1.35], [1, -1.35], [-1, -2.2], [1, -2.2]].forEach(([side, wz]) => {
      const w = makeWheel(0.46, 0.32, side);
      w.position.set(side * 0.88, 0.46, wz);
      g.add(w); wheels.push(w);
    });
    g.userData.wheels = wheels;
    return g;
  }

  function buildBike(color) {
    const g = new THREE.Group();
    const paint = paintMat(color === undefined ? 0x0ea5e9 : color);
    const darkMetal = vehMat("darkmetal", () =>
      new THREE.MeshStandardMaterial({ color: 0x1f242c, metalness: 0.75, roughness: 0.4 }));
    const seatMat = vehMat("seat", () =>
      new THREE.MeshStandardMaterial({ color: 0x17181c, roughness: 0.85 }));

    // Wheels with brake discs
    const wheels = [];
    [0.98, -0.98].forEach((wz) => {
      const w = makeWheel(0.43, 0.15, 1);
      w.position.set(0, 0.43, wz);
      g.add(w); wheels.push(w);
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.03, 16), chromeMat());
      disc.rotation.z = Math.PI / 2;
      disc.position.set(0.09, 0.43, wz);
      g.add(disc);
    });

    // Engine + frame
    box(g, 0.4, 0.42, 0.62, darkMetal, 0, 0.46, -0.02);
    tube(g, 0, 0.62, 0.28, 0, 1.06, 0.62, 0.05, paint);       // steering head tube
    tube(g, 0, 1.0, 0.55, 0, 0.62, -0.35, 0.045, paint);      // top frame spine
    [-1, 1].forEach((side) => {
      tube(g, side * 0.09, 0.5, -0.25, side * 0.07, 0.43, -0.98, 0.04, darkMetal); // swingarm
      tube(g, side * 0.1, 0.78, -0.62, side * 0.08, 0.46, -0.9, 0.035, chromeMat()); // rear shock
    });

    // Sculpted fuel tank + side fairings
    const tank = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 12), paint);
    tank.scale.set(0.42, 0.42, 0.95);
    tank.position.set(0, 0.94, 0.16);
    tank.castShadow = true;
    g.add(tank);
    [-1, 1].forEach((side) => {
      const fair = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 10), paint);
      fair.scale.set(0.16, 0.5, 0.95);
      fair.position.set(side * 0.2, 0.72, 0.34);
      fair.rotation.x = 0.25;
      g.add(fair);
    });

    // Seat + tail cowl + taillight + plate
    box(g, 0.36, 0.13, 0.95, seatMat, 0, 0.98, -0.55, 0.06);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.62, 10), paint);
    tail.scale.set(0.9, 1, 0.62);
    tail.rotation.x = -Math.PI / 2 + 0.18;
    tail.position.set(0, 1.02, -1.08);
    g.add(tail);
    box(g, 0.26, 0.09, 0.05, taillightMat(), 0, 1.0, -1.32);
    addPlate(g, 0, 0.78, -1.34, Math.PI);

    // Front forks + fender + headlight + windscreen
    [-1, 1].forEach((side) => {
      tube(g, side * 0.09, 0.43, 0.98, side * 0.09, 1.14, 0.66, 0.035, chromeMat());
      tube(g, side * 0.09, 0.43, 0.98, side * 0.09, 0.78, 0.82, 0.05, darkMetal);
    });
    const fender = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.06, 8, 14, Math.PI * 0.8), paint);
    fender.rotation.y = Math.PI / 2;
    fender.rotation.x = 0; // arc over the top after Y-rotation below
    fender.rotation.z = 0;
    fender.position.set(0, 0.45, 0.98);
    fender.scale.set(1, 1, 1.6);
    g.add(fender);
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), headlightMat());
    hl.scale.set(1.15, 0.8, 0.7);
    hl.position.set(0, 1.02, 0.82);
    g.add(hl);
    const screen = box(g, 0.42, 0.42, 0.03, glassMat(), 0, 1.24, 0.72, -0.5);
    screen.castShadow = false;
    [-1, 1].forEach((side) => {
      const ind = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), indicatorMat());
      ind.position.set(side * 0.26, 0.96, 0.8);
      g.add(ind);
    });

    // Handlebar + grips + mirrors
    tube(g, -0.36, 1.2, 0.6, 0.36, 1.2, 0.6, 0.03, chromeMat());
    [-1, 1].forEach((side) => {
      tube(g, side * 0.3, 1.2, 0.6, side * 0.42, 1.2, 0.52, 0.038, seatMat);
      tube(g, side * 0.28, 1.2, 0.6, side * 0.4, 1.42, 0.56, 0.016, plasticMat());
      box(g, 0.05, 0.13, 0.2, plasticMat(), side * 0.42, 1.46, 0.56);
    });

    // Exhaust pipe + muffler (right side)
    tube(g, 0.16, 0.34, 0.3, 0.2, 0.36, -0.55, 0.045, chromeMat());
    const muffler = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.62, 12), chromeMat());
    muffler.rotation.x = Math.PI / 2 - 0.1;
    muffler.position.set(0.22, 0.42, -0.88);
    g.add(muffler);

    g.userData.wheels = wheels;
    return g;
  }

  function createVehicle(type, color) {
    let g;
    if (type === "bike") {
      g = buildBike(color);
    } else if (type === "auto") {
      g = buildAuto(color);
    } else if (type === "truck") {
      g = buildTruck(color);
    } else if (type === "suv" || type === "hatch" || type === "sedan") {
      g = buildCarBody(CAR_CONFIGS[type], color === undefined ? 0x3b82f6 : color);
    } else {
      // Player "car": low sports coupe with spoiler + splitter
      g = buildCarBody(CAR_CONFIGS.sports, color === undefined ? 0xdc2626 : color);
      const paint = paintMat(color === undefined ? 0xdc2626 : color);
      [-1, 1].forEach((side) => {
        box(g, 0.08, 0.3, 0.3, plasticMat(), side * 0.72, 1.02, -2.05, 0.15);
        box(g, 0.05, 0.3, 0.85, plasticMat(), side * 0.98, 0.52, -0.85); // side intake
      });
      const wing = box(g, 1.95, 0.07, 0.42, plasticMat(), 0, 1.2, -2.12, 0.12);
      wing.castShadow = true;
      box(g, 1.9, 0.09, 0.34, plasticMat(), 0, 0.2, 2.3); // front splitter
      box(g, 1.2, 0.05, 0.5, paint, 0, 0.86, 1.55, -0.1); // hood scoop panel
    }
    g.userData.vehicleType = type || "car";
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
