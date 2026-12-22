/* Iron Tower Tycoon - Piece-by-Piece Tower Builder, Machines, Money Point, Lock/Laser, CCTV, Lift, Electricity, Robot Helper */
window.Tower = (function () {
  let scene = null;
  let root = null;
  let floorGroups = [];
  let buildPads = []; // { floorIdx, def, mesh, ring, built, progress }
  let machines = []; // { mesh, income, watts, floorIdx, tier, isTurbo }
  let moneyPadMesh = null;
  let moneyPileGroup = null;
  let doorShieldMesh = null;
  let laserGridMesh = null;
  let cctvHead = null;
  let cctvCone = null;
  let robotMesh = null;
  let robotState = { carrying: 0, phase: "toPile" };
  let turboMachine = null;
  let liftCooldown = 0;
  let guideBeacon = null;
  let floorDoors = []; // { floorIdx, leftPanel, rightPanel, openAmt }

  const MONEY_POINT = { x: -4.2, z: 12.4 };
  const DOOR_POINT = { x: 0, z: 8.6 };
  const LIFT_LOCAL = { x: -5.6, z: 5.0 };

  function init(scn) {
    scene = scn;
    if (root) scene.remove(root);
    root = new THREE.Group();
    scene.add(root);

    floorGroups = [];
    buildPads = [];
    machines = [];
    floorDoors = [];
    cctvHead = null;
    cctvCone = null;
    doorShieldMesh = null;
    laserGridMesh = null;
    turboMachine = null;

    // Plot foundation outline
    const plot = new THREE.Mesh(
      new THREE.PlaneGeometry(window.GAME_DATA.TOWER_WIDTH + 1.5, window.GAME_DATA.TOWER_DEPTH + 1.5),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.78 })
    );
    plot.rotation.x = -Math.PI / 2;
    plot.position.y = 0.04;
    plot.receiveShadow = true;
    root.add(plot);

    // Glowing cyan blueprint perimeter
    const border = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(window.GAME_DATA.TOWER_WIDTH + 0.6, 0.08, window.GAME_DATA.TOWER_DEPTH + 0.6)),
      new THREE.LineBasicMaterial({ color: 0x38bdf8 })
    );
    border.position.y = 0.09;
    root.add(border);

    // Money Collection Point (front courtyard!)
    const padGeo = new THREE.CylinderGeometry(2.15, 2.35, 0.22, 24);
    const padMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.65,
      metalness: 0.75,
      roughness: 0.2,
    });
    moneyPadMesh = new THREE.Mesh(padGeo, padMat);
    moneyPadMesh.position.set(MONEY_POINT.x, 0.12, MONEY_POINT.z);
    root.add(moneyPadMesh);

    const mpSign = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 0.72),
      new THREE.MeshBasicMaterial({ map: window.Textures.signTex("CASH POINT", "#78350f", "#fde047"), side: THREE.DoubleSide })
    );
    mpSign.position.set(MONEY_POINT.x, 2.4, MONEY_POINT.z);
    root.add(mpSign);

    moneyPileGroup = new THREE.Group();
    moneyPileGroup.position.set(MONEY_POINT.x, 0.28, MONEY_POINT.z);
    root.add(moneyPileGroup);

    // Door security shield hologram & laser grid
    doorShieldMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(3.8, 3.6),
      new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.28, side: THREE.DoubleSide })
    );
    doorShieldMesh.position.set(0, 1.9, 8.15);
    root.add(doorShieldMesh);

    laserGridMesh = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.05, 4.0, 8),
        new THREE.MeshBasicMaterial({ color: 0xff1e42 })
      );
      beam.rotation.z = Math.PI / 2;
      beam.position.set(0, 0.8 + i * 0.75, 8.22);
      laserGridMesh.add(beam);
    }
    laserGridMesh.visible = false;
    root.add(laserGridMesh);

    // Robot Helper
    robotMesh = window.Models.createRobotHelper();
    robotMesh.position.set(-2.5, 0, 11.0);
    robotMesh.visible = false;
    root.add(robotMesh);

    // Tutorial floating 3D guide arrow beacon
    guideBeacon = new THREE.Mesh(
      new THREE.ConeGeometry(0.55, 1.25, 6),
      new THREE.MeshBasicMaterial({ color: 0xfde047 })
    );
    guideBeacon.rotation.x = Math.PI;
    guideBeacon.visible = false;
    root.add(guideBeacon);
  }

  function rebuildFromState(state) {
    // Remove previous floor meshes
    floorGroups.forEach((fg) => root.remove(fg));
    floorGroups = [];
    buildPads = [];
    machines = [];
    floorDoors = [];
    cctvHead = null;
    cctvCone = null;
    if (window.Collisions) window.Collisions.clearKind("tower");

    if (!state.built) state.built = {};
    for (let f = 0; f < window.GAME_DATA.NUM_FLOORS; f++) {
      const fg = new THREE.Group();
      fg.position.y = f * window.GAME_DATA.FLOOR_HEIGHT;
      root.add(fg);
      floorGroups.push(fg);

      if (!state.built[f]) state.built[f] = {};
      const defs = window.GAME_DATA.BUILD_FLOOR_PIECES(f);

      defs.forEach((def) => {
        if (def.builtDefault) state.built[f][def.key] = true;
        const isBuilt = !!state.built[f][def.key];

        if (isBuilt) {
          spawnPieceVisual(f, def, fg);
        } else {
          // Create glowing build pad on the floor
          const padG = new THREE.Group();
          padG.position.set(def.x, 0.14, def.z);

          const disc = new THREE.Mesh(
            new THREE.CylinderGeometry(1.18, 1.28, 0.14, 20),
            new THREE.MeshBasicMaterial({
              color: def.kind === "machine" ? 0xf59e0b : 0x38bdf8,
              transparent: true,
              opacity: 0.55,
            })
          );
          padG.add(disc);

          const ring = new THREE.Mesh(
            new THREE.RingGeometry(1.22, 1.5, 24),
            new THREE.MeshBasicMaterial({
              color: def.kind === "machine" ? 0xfde047 : 0x7dd3fc,
              side: THREE.DoubleSide,
              transparent: true,
              opacity: 0.9,
            })
          );
          ring.rotation.x = -Math.PI / 2;
          ring.position.y = 0.04;
          padG.add(ring);

          // Floating label sprite showing name + $cost
          const label = new THREE.Mesh(
            new THREE.PlaneGeometry(2.8, 0.68),
            new THREE.MeshBasicMaterial({
              map: window.Textures.signTex(`${def.en} $${shortNum(def.cost)}`, "#0f172a", def.kind === "machine" ? "#fde047" : "#38f2ff"),
              side: THREE.DoubleSide,
            })
          );
          label.position.set(0, 1.2, 0);
          padG.add(label);

          fg.add(padG);
          buildPads.push({ floorIdx: f, def, mesh: padG, disc, ring, label, progress: 0, paid: 0 });
        }
      });
    }

    refreshPadVisibility(state);
    updateTurboMachine(state);
    if (window.World && window.World.updateSolarVisual) {
      window.World.updateSolarVisual(state.solarLevel || 0);
    }
  }

  function shortNum(n) {
    if (n >= 1000000) return (n / 1000000).toFixed(1) + "M";
    if (n >= 1000) return (n / 1000).toFixed(1) + "K";
    return String(Math.round(n));
  }

  function spawnPieceVisual(floorIdx, def, fg) {
    const theme = window.GAME_DATA.FLOOR_THEMES[floorIdx];
    const W = window.GAME_DATA.TOWER_WIDTH;
    const D = window.GAME_DATA.TOWER_DEPTH;
    const H = window.GAME_DATA.FLOOR_HEIGHT;
    const wallMat = new THREE.MeshStandardMaterial({ color: theme.wallColor, roughness: 0.55, metalness: 0.15 });
    const trimMat = window.Models.metalMat(theme.accent, 0.78, 0.24);
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x2e7fb8,
      transparent: true,
      opacity: 0.45,
      metalness: 0.05,
      roughness: 0.2,
      side: THREE.DoubleSide,
    });

    const piece = new THREE.Group();

    switch (def.kind) {
      case "floor": {
        const slab = new THREE.Mesh(
          new THREE.BoxGeometry(W, 0.36, D),
          new THREE.MeshStandardMaterial({ color: 0x7e97b2, map: window.Textures.marble("#" + theme.accent.toString(16).padStart(6, "0")), roughness: 0.6 })
        );
        slab.position.y = 0.0;
        slab.receiveShadow = true;
        piece.add(slab);
        const rim = new THREE.Mesh(new THREE.BoxGeometry(W + 0.35, 0.22, D + 0.35), trimMat);
        rim.position.y = -0.05;
        piece.add(rim);
        break;
      }
      case "walls": {
        // Back wall
        const back = new THREE.Mesh(new THREE.BoxGeometry(W, H, 0.45), wallMat);
        back.position.set(0, H / 2, -D / 2 + 0.22);
        back.castShadow = true;
        back.receiveShadow = true;
        piece.add(back);
        if (window.Collisions) window.Collisions.addBox(`wall_b_${floorIdx}`, 0, -D / 2 + 0.22, W, 0.65, floorIdx * H, (floorIdx + 1) * H, "tower", floorIdx);
        // Left wall
        const left = new THREE.Mesh(new THREE.BoxGeometry(0.45, H, D), wallMat);
        left.position.set(-W / 2 + 0.22, H / 2, 0);
        left.castShadow = true;
        piece.add(left);
        if (window.Collisions) window.Collisions.addBox(`wall_l_${floorIdx}`, -W / 2 + 0.22, 0, 0.65, D, floorIdx * H, (floorIdx + 1) * H, "tower", floorIdx);
        // Corner golden/accent pillars
        [[-W / 2, -D / 2], [W / 2, -D / 2], [-W / 2, D / 2], [W / 2, D / 2]].forEach(([px, pz]) => {
          const col = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.5, H, 10), trimMat);
          col.position.set(px, H / 2, pz);
          piece.add(col);
        });
        break;
      }
      case "glass": {
        const right = new THREE.Mesh(new THREE.BoxGeometry(0.18, H - 0.3, D - 0.6), glassMat);
        right.position.set(W / 2 - 0.12, H / 2, 0);
        piece.add(right);
        if (window.Collisions) window.Collisions.addBox(`wall_r_${floorIdx}`, W / 2 - 0.12, 0, 0.55, D, floorIdx * H, (floorIdx + 1) * H, "tower", floorIdx);
        break;
      }
      case "windows": {
        // Front panoramic windows flanking the doorway
        [-5.2, 5.2].forEach((wx, wi) => {
          const pane = new THREE.Mesh(new THREE.BoxGeometry(5.2, H - 0.8, 0.2), glassMat);
          pane.position.set(wx, H / 2 + 0.1, D / 2 - 0.15);
          piece.add(pane);
          const sill = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.38, 0.42), wallMat);
          sill.position.set(wx, 0.22, D / 2 - 0.15);
          piece.add(sill);
          if (window.Collisions) window.Collisions.addBox(`win_${floorIdx}_${wi}`, wx, D / 2 - 0.15, 5.4, 0.6, floorIdx * H, (floorIdx + 1) * H, "tower", floorIdx);
        });
        break;
      }
      case "door": {
        [-2.2, 2.2].forEach((dx, di) => {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.6, H - 0.6, 0.55), trimMat);
          post.position.set(dx, H / 2 - 0.2, D / 2 - 0.1);
          piece.add(post);
          if (window.Collisions) window.Collisions.addBox(`dpost_${floorIdx}_${di}`, dx, D / 2 - 0.1, 0.72, 0.65, floorIdx * H, (floorIdx + 1) * H, "tower", floorIdx);
        });
        const lintel = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.65, 0.65), trimMat);
        lintel.position.set(0, 4.1, D / 2 - 0.1);
        piece.add(lintel);
        const sign = new THREE.Mesh(
          new THREE.PlaneGeometry(4.0, 0.72),
          new THREE.MeshBasicMaterial({ map: window.Textures.signTex(floorIdx === 0 ? "IRON TOWER" : `FLOOR ${floorIdx + 1}`, "#0f172a", "#facc15") })
        );
        sign.position.set(0, 4.7, D / 2 + 0.26);
        piece.add(sign);

        // Actual sliding double security door panels (open only when player comes near!)
        const doorMat = new THREE.MeshStandardMaterial({
          color: 0x1e293b,
          emissive: theme.accent,
          emissiveIntensity: 0.22,
          metalness: 0.25,
          roughness: 0.4,
          transparent: true,
          opacity: 0.88,
        });
        const leftPanel = new THREE.Mesh(new THREE.BoxGeometry(1.9, 3.7, 0.22), doorMat);
        leftPanel.position.set(-0.96, 1.95, D / 2 - 0.12);
        piece.add(leftPanel);
        const rightPanel = new THREE.Mesh(new THREE.BoxGeometry(1.9, 3.7, 0.22), doorMat);
        rightPanel.position.set(0.96, 1.95, D / 2 - 0.12);
        piece.add(rightPanel);
        floorDoors.push({ floorIdx, leftPanel, rightPanel, openAmt: 0 });
        if (window.Collisions) window.Collisions.addBox(`door_f${floorIdx}`, 0, D / 2 - 0.12, 3.8, 0.6, floorIdx * H, (floorIdx + 1) * H - 0.4, "tower", floorIdx);
        break;
      }
      case "lights": {
        [-3.5, 3.5].forEach((lx) => {
          const strip = new THREE.Mesh(
            new THREE.BoxGeometry(0.45, 0.12, 9.5),
            window.Models.glowMat(0xe0f2fe, 1.8)
          );
          strip.position.set(lx, H - 0.28, 0);
          piece.add(strip);
        });
        break;
      }
      case "stairs": {
        const stairGroup = new THREE.Group();
        stairGroup.position.set(5.4, 0, 0.5);
        for (let i = 0; i < 10; i++) {
          const step = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.22, 0.78), trimMat);
          step.position.set(0, 0.25 + i * (H / 10), -2.4 + i * 0.54);
          stairGroup.add(step);
        }
        piece.add(stairGroup);
        break;
      }
      case "lift": {
        const shaft = new THREE.Mesh(
          new THREE.BoxGeometry(2.4, H - 0.1, 2.4),
          glassMat
        );
        shaft.position.set(LIFT_LOCAL.x, H / 2, LIFT_LOCAL.z);
        piece.add(shaft);
        const base = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.18, 2.2), window.Models.glowMat(0x22d3ee, 1.2));
        base.position.set(LIFT_LOCAL.x, 0.16, LIFT_LOCAL.z);
        piece.add(base);
        const label = new THREE.Mesh(
          new THREE.PlaneGeometry(1.9, 0.45),
          new THREE.MeshBasicMaterial({ map: window.Textures.signTex("LIFT", "#082f49", "#67e8f9"), side: THREE.DoubleSide })
        );
        label.position.set(LIFT_LOCAL.x, 2.8, LIFT_LOCAL.z + 1.25);
        piece.add(label);
        break;
      }
      case "furniture": {
        // Cozy Sofa + Coffee Table + Big TV
        const sofa = new THREE.Mesh(
          new THREE.BoxGeometry(3.2, 0.9, 1.25),
          new THREE.MeshStandardMaterial({ color: floorIdx % 2 === 0 ? 0xb91c1c : 0x1d4ed8, roughness: 0.85 })
        );
        sofa.position.set(1.8, 0.55, -3.6);
        piece.add(sofa);
        const back = new THREE.Mesh(
          new THREE.BoxGeometry(3.2, 1.35, 0.35),
          new THREE.MeshStandardMaterial({ color: floorIdx % 2 === 0 ? 0x991b1b : 0x1e40af, roughness: 0.85 })
        );
        back.position.set(1.8, 0.82, -4.1);
        piece.add(back);
        // TV screen on wall
        const tv = new THREE.Mesh(
          new THREE.BoxGeometry(3.6, 1.9, 0.15),
          new THREE.MeshBasicMaterial({ map: window.Textures.signTex("STARK TV 4K", "#020617", "#38f2ff") })
        );
        tv.position.set(1.8, 2.8, -D / 2 + 0.58);
        piece.add(tv);
        if (window.Collisions) window.Collisions.addBox(`furn_${floorIdx}`, 1.8, -3.7, 3.2, 1.5, floorIdx * H, floorIdx * H + 1.8, "tower", floorIdx);
        break;
      }
      case "decor": {
        // Potted plants + painting
        [-3.0, -1.2].forEach((px) => {
          const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.32, 0.72, 10), new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.8 }));
          pot.position.set(px, 0.42, -5.8);
          piece.add(pot);
          const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.68, 0), new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.8 }));
          bush.position.set(px, 1.2, -5.8);
          piece.add(bush);
        });
        const art = new THREE.Mesh(
          new THREE.BoxGeometry(2.4, 1.7, 0.12),
          new THREE.MeshStandardMaterial({ color: theme.accent, emissive: theme.accent, emissiveIntensity: 0.35 })
        );
        art.position.set(-2.5, 2.9, -D / 2 + 0.56);
        piece.add(art);
        break;
      }
      case "special": {
        if (floorIdx === 2) {
          // Suit Display Hall mini armor statues!
          ["red", "black", "gold"].forEach((sid, idx) => {
            const sd = window.GAME_DATA.SUITS.find((s) => s.id === sid);
            const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.95, 0.4, 12), trimMat);
            ped.position.set(-2.2 + idx * 2.2, 0.22, -1.6);
            piece.add(ped);
            const statue = window.Models.createIronHero(sd);
            statue.scale.setScalar(0.75);
            statue.position.set(-2.2 + idx * 2.2, 0.42, -1.6);
            piece.add(statue);
          });
        } else if (floorIdx === 3) {
          // Golden Trophy Room
          const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.25, 0.7, 16), trimMat);
          ped.position.set(0, 0.35, -1.6);
          piece.add(ped);
          const cup = new THREE.Mesh(new THREE.ConeGeometry(0.65, 1.4, 14), window.Models.glowMat(0xfacc15, 1.2));
          cup.rotation.x = Math.PI;
          cup.position.set(0, 1.55, -1.6);
          piece.add(cup);
        } else {
          // Spinning Arc Hologram Globe
          const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 0.75, 16), trimMat);
          ped.position.set(0, 0.38, -1.6);
          piece.add(ped);
          const orb = new THREE.Mesh(
            new THREE.IcosahedronGeometry(0.95, 1),
            new THREE.MeshBasicMaterial({ color: theme.accent, wireframe: true })
          );
          orb.position.set(0, 2.0, -1.6);
          piece.add(orb);
        }
        if (window.Collisions) window.Collisions.addBox(`spec_${floorIdx}`, 0, -1.6, floorIdx === 2 ? 5.8 : 2.3, 2.2, floorIdx * H, floorIdx * H + 2.8, "tower", floorIdx);
        machines.push({ mesh: piece, income: def.income || 20, watts: def.watts || 6, floorIdx, tier: floorIdx + 1, isSpecial: true });
        break;
      }
      case "roof": {
        const roofMat =
          floorIdx === 5
            ? new THREE.MeshStandardMaterial({ map: window.Textures.helipad(), roughness: 0.4, metalness: 0.5 })
            : new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.45 });
        const roof = new THREE.Mesh(new THREE.BoxGeometry(W + 0.6, 0.42, D + 0.6), roofMat);
        roof.position.set(0, H, 0);
        roof.receiveShadow = true;
        piece.add(roof);
        if (floorIdx === 5) {
          // Giant glowing crown spire on top of the 6-floor Iron Tower!
          const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.55, 8.5, 10), trimMat);
          spire.position.set(0, H + 4.3, -4.5);
          piece.add(spire);
          const orb = new THREE.Mesh(new THREE.SphereGeometry(0.85, 14, 12), window.Models.glowMat(0x38f2ff, 2.6));
          orb.position.set(0, H + 8.8, -4.5);
          piece.add(orb);
        }
        break;
      }
      case "machine": {
        const mm = window.Models.createMoneyMachine(def.machineTier || 1, theme.accent, false);
        mm.position.set(def.x, 0.12, def.z);
        piece.add(mm);
        if (window.Collisions) window.Collisions.addBox(`mach_${floorIdx}_${def.key}`, def.x, def.z, 2.2, 2.2, floorIdx * H, floorIdx * H + 3.0, "tower", floorIdx);
        machines.push({ mesh: mm, income: def.income, watts: def.watts, floorIdx, tier: def.machineTier || 1 });
        break;
      }
      case "cctv": {
        const g = new THREE.Group();
        g.position.set(-3.4, 3.8, D / 2 + 0.35);
        const mount = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.6), new THREE.MeshStandardMaterial({ color: 0x1e293b }));
        g.add(mount);
        cctvHead = new THREE.Group();
        const cam = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.32, 0.72), window.Models.metalMat(0xf8fafc, 0.7, 0.2));
        cam.position.z = 0.25;
        cctvHead.add(cam);
        cctvCone = new THREE.Mesh(
          new THREE.ConeGeometry(1.7, 4.8, 12, 1, true),
          new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.16, side: THREE.DoubleSide })
        );
        cctvCone.rotation.x = Math.PI / 2;
        cctvCone.position.set(0, -0.4, 2.6);
        cctvHead.add(cctvCone);
        g.add(cctvHead);
        piece.add(g);
        break;
      }
    }

    fg.add(piece);
    return piece;
  }

  function refreshPadVisibility(state) {
    const unlockedFloors = (state.floorsDone || 0) + 1;
    buildPads.forEach((p) => {
      const fBuilt = state.built[p.floorIdx] || {};
      const floorUnlocked = p.floorIdx < unlockedFloors;
      const depsOk = !p.def.deps || p.def.deps.every((k) => !!fBuilt[k]);
      p.active = floorUnlocked && depsOk;
      p.mesh.visible = p.active;
    });
  }

  function updateTurboMachine(state) {
    const active = (state.turboMachineTimer || 0) > 0;
    if (active && !turboMachine) {
      turboMachine = window.Models.createMoneyMachine(6, 0xfde047, true);
      turboMachine.position.set(5.4, 0.12, 12.2);
      root.add(turboMachine);
      if (window.Collisions) window.Collisions.addCircle("turbo_machine", 5.4, 12.2, 1.25, 0, 3.0, "car");
    } else if (!active && turboMachine) {
      root.remove(turboMachine);
      turboMachine = null;
      if (window.Collisions) window.Collisions.updateCircle("turbo_machine", 999, 999, false);
    }
  }

  function getElectricityStats(state) {
    const solar = window.GAME_DATA.SOLAR_LEVELS[state.solarLevel || 0] || window.GAME_DATA.SOLAR_LEVELS[0];
    let demand = 0;
    machines.forEach((m) => { demand += m.watts || 8; });
    const supply = solar.watts;
    const ratio = demand <= supply ? 1.0 : Math.max(0.4, supply / Math.max(1, demand));
    return { supply, demand, ratio, brownout: demand > supply };
  }

  function getIncomePerSec(state) {
    let base = 0;
    machines.forEach((m) => { base += m.income || 0; });
    if ((state.turboMachineTimer || 0) > 0) base += 9 * (1 + (state.floorsDone || 0) * 0.35);
    const elec = getElectricityStats(state);
    const robot = window.GAME_DATA.ROBOT_LEVELS[state.robotLevel || 0] || window.GAME_DATA.ROBOT_LEVELS[0];
    const prestigeMult = 1 + (state.prestige || 0) * 0.35;
    const boostMult = (state.doubleMoneyTimer || 0) > 0 ? 2 : 1;
    let eventMult = 1;
    if (window.ACTIVE_EVENT) {
      if (window.ACTIVE_EVENT.id === "cashRush") eventMult = 2.0;
      else if (window.ACTIVE_EVENT.id === "festivalEvent" || window.ACTIVE_EVENT.id === "weekendBonus") eventMult = 1.5;
    }
    return base * elec.ratio * robot.bonus * prestigeMult * boostMult * eventMult;
  }

  function getFirstActivePad() {
    return buildPads.find((p) => p.active) || null;
  }

  function update(dt, playerPos, state, onFloorComplete, onPieceBuilt) {
    const now = performance.now() * 0.001;
    if (liftCooldown > 0) liftCooldown -= dt;

    // Auto-opening sliding doors (open ONLY when player comes near!)
    floorDoors.forEach((d) => {
      const floorY = d.floorIdx * window.GAME_DATA.FLOOR_HEIGHT;
      const distXZ = Math.hypot(playerPos.x - 0, playerPos.z - (window.GAME_DATA.TOWER_DEPTH / 2 - 0.12));
      const distY = Math.abs(playerPos.y - floorY);
      const shouldOpen = distXZ < 3.9 && distY < 3.2;
      d.openAmt += ((shouldOpen ? 1 : 0) - d.openAmt) * Math.min(1, dt * 8.0);
      d.leftPanel.position.x = -0.96 - d.openAmt * 1.48;
      d.rightPanel.position.x = 0.96 + d.openAmt * 1.48;
      if (window.Collisions) window.Collisions.setDoorOpen(d.floorIdx, d.openAmt > 0.55);
    });

    // 1. Passive income accumulation into Money Point
    if ((state.turboMachineTimer || 0) > 0) {
      state.turboMachineTimer = Math.max(0, state.turboMachineTimer - dt);
      if (state.turboMachineTimer === 0) updateTurboMachine(state);
    }
    if ((state.doubleMoneyTimer || 0) > 0) {
      state.doubleMoneyTimer = Math.max(0, state.doubleMoneyTimer - dt);
    }

    const ips = getIncomePerSec(state);
    state.pendingCash = (state.pendingCash || 0) + ips * dt;

    // Animate machines
    machines.forEach((m, idx) => {
      if (m.mesh.userData && m.mesh.userData.ring) {
        m.mesh.userData.ring.rotation.y += dt * 2.2;
        m.mesh.userData.coin.rotation.z += dt * 3.0;
        m.mesh.userData.coin.position.y = 2.8 + Math.sin(now * 3.2 + idx) * 0.16;
      }
    });
    if (turboMachine && turboMachine.userData.ring) {
      turboMachine.userData.ring.rotation.y += dt * 4.5;
      turboMachine.userData.coin.rotation.z += dt * 5.0;
    }

    // Visual growing cash stack on Money Point
    const desiredCoins = Math.min(18, Math.floor((state.pendingCash || 0) / Math.max(12, 12 + ips * 0.6)));
    while (moneyPileGroup.children.length < desiredCoins) {
      const i = moneyPileGroup.children.length;
      const coin = new THREE.Mesh(
        new THREE.BoxGeometry(0.68, 0.24, 0.36),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.3, metalness: 0.8, roughness: 0.2 })
      );
      coin.position.set(((i % 3) - 1) * 0.72, Math.floor(i / 6) * 0.26, ((Math.floor(i / 3) % 2) - 0.5) * 0.58);
      moneyPileGroup.add(coin);
    }
    while (moneyPileGroup.children.length > desiredCoins) {
      moneyPileGroup.remove(moneyPileGroup.children[moneyPileGroup.children.length - 1]);
    }

    // INSTANT BURST COLLECTION: Collects ALL pending cash in one go with gold particle burst!
    if (Math.hypot(playerPos.x - MONEY_POINT.x, playerPos.z - MONEY_POINT.z) < 3.4 && playerPos.y < 3.5) {
      const amt = Math.floor(state.pendingCash || 0);
      if (amt >= 1) {
        collectCash(amt, state, false);
        while (moneyPileGroup.children.length > 0) {
          moneyPileGroup.remove(moneyPileGroup.children[moneyPileGroup.children.length - 1]);
        }
        if (window.Combat && window.Combat.burst) {
          window.Combat.burst(MONEY_POINT.x, 1.3, MONEY_POINT.z, 0xfde047, 16);
        }
      }
    }

    // 2. Robot Helper auto-collector
    const rLevel = state.robotLevel || 0;
    if (rLevel > 0) {
      robotMesh.visible = true;
      const rDef = window.GAME_DATA.ROBOT_LEVELS[rLevel];
      robotMesh.userData.ring.rotation.z += dt * 4.0;
      robotMesh.userData.orb.position.y = 1.35 + Math.sin(now * 4) * 0.12;
      const tx = robotState.phase === "toPile" ? MONEY_POINT.x : 0;
      const tz = robotState.phase === "toPile" ? MONEY_POINT.z : 5.5;
      const dx = tx - robotMesh.position.x;
      const dz = tz - robotMesh.position.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.6) {
        robotMesh.position.x += (dx / d) * rDef.speed * dt;
        robotMesh.position.z += (dz / d) * rDef.speed * dt;
        robotMesh.rotation.y = Math.atan2(dx, dz);
      } else {
        if (robotState.phase === "toPile" && (state.pendingCash || 0) >= 1) {
          const amt = Math.floor(state.pendingCash);
          collectCash(amt, state, true);
          robotState.phase = "toBase";
        } else {
          robotState.phase = "toPile";
        }
      }
    } else {
      robotMesh.visible = false;
    }

    // 3. Piece-by-piece Build Pads (slowly deduct money like real tycoon!)
    window.IS_BUILDING_ACTIVE = false;
    for (let i = buildPads.length - 1; i >= 0; i--) {
      const p = buildPads[i];
      if (!p.active) continue;
      p.ring.scale.setScalar(0.95 + Math.sin(now * 4.2 + i) * 0.08);
      if (p.label) p.label.lookAt(window.CAMERA_POS || new THREE.Vector3(0, 8, 25));

      const padY = p.floorIdx * window.GAME_DATA.FLOOR_HEIGHT;
      const distXZ = Math.hypot(playerPos.x - p.def.x, playerPos.z - p.def.z);
      const distY = Math.abs(playerPos.y - padY);

      if (distXZ < 2.15 && distY < 3.0) {
        window.IS_BUILDING_ACTIVE = true;
        const remain = p.def.cost - p.paid;
        if (remain <= 0) {
          finishPad(i, state, onFloorComplete, onPieceBuilt);
        } else {
          const drainRate = Math.max(120, p.def.cost * 1.45);
          const step = Math.min(remain, drainRate * dt);
          if (state.money >= step) {
            state.money -= step;
            p.paid += step;
            p.progress = p.paid / p.def.cost;
            p.disc.scale.setScalar(1.0 + p.progress * 0.25);
            if (Math.random() < 0.25) window.AudioFX.buildTick();
            if (p.paid >= p.def.cost - 0.5) {
              finishPad(i, state, onFloorComplete, onPieceBuilt);
            }
          } else {
            if (Math.random() < 0.03 && window.UI) window.UI.toast(window.t("noMoney"), "#ef4444");
          }
        }
      }
    }

    // 4. Door Lock & Laser Security visuals
    const locked = (state.lockTimer || 0) > 0;
    const lockDef = window.GAME_DATA.LOCK_LEVELS[(state.lockLevel || 1) - 1] || window.GAME_DATA.LOCK_LEVELS[0];
    if (doorShieldMesh) {
      doorShieldMesh.material.color.setHex(locked ? 0x22c55e : 0xef4444);
      doorShieldMesh.material.opacity = locked ? 0.14 + Math.sin(now * 4) * 0.03 : 0.08 + Math.sin(now * 8) * 0.05;
    }
    if (laserGridMesh) {
      laserGridMesh.visible = locked && !!lockDef.laser;
    }

    // 5. CCTV Camera scanning & thief alert tint
    if (cctvHead) {
      const alert = !!window.THIEF_ACTIVE;
      cctvHead.rotation.y = alert ? 0 : Math.sin(now * 1.4) * 0.65;
      cctvCone.material.color.setHex(alert ? 0xff1e42 : 0x22c55e);
      cctvCone.material.opacity = alert ? 0.28 + Math.sin(now * 12) * 0.1 : 0.14;
    }

    // Money pad glow
    moneyPadMesh.material.emissiveIntensity = (state.pendingCash || 0) > 5 ? 0.65 + Math.sin(now * 5) * 0.25 : 0.25;

    // 6. Floating 3D Guide Beacon for tutorial clarity
    if (guideBeacon) {
      const step = state.tutorialStep || 0;
      const bounce = Math.sin(now * 6) * 0.38;
      if (step === 0) {
        guideBeacon.visible = true;
        guideBeacon.position.set(MONEY_POINT.x, 3.8 + bounce, MONEY_POINT.z);
        guideBeacon.rotation.y += dt * 3;
      } else if (step === 1) {
        const pad = getFirstActivePad();
        if (pad) {
          guideBeacon.visible = true;
          guideBeacon.position.set(pad.def.x, pad.floorIdx * window.GAME_DATA.FLOOR_HEIGHT + 3.0 + bounce, pad.def.z);
          guideBeacon.rotation.y += dt * 3;
        } else {
          guideBeacon.visible = false;
        }
      } else if (step === 2) {
        guideBeacon.visible = true;
        guideBeacon.position.set(DOOR_POINT.x, 4.4 + bounce, DOOR_POINT.z);
        guideBeacon.rotation.y += dt * 3;
      } else {
        guideBeacon.visible = false;
      }
    }
  }

  function finishPad(idx, state, onFloorComplete, onPieceBuilt) {
    const p = buildPads[idx];
    const f = p.floorIdx;
    state.built[f][p.def.key] = true;
    state.piecesBuilt = (state.piecesBuilt || 0) + 1;
    state.xp = (state.xp || 0) + 18 + f * 12;

    floorGroups[f].remove(p.mesh);
    buildPads.splice(idx, 1);

    const newObj = spawnPieceVisual(f, p.def, floorGroups[f]);
    if (newObj) {
      newObj.scale.setScalar(0.15);
      let s = 0.15;
      const anim = setInterval(() => {
        s = Math.min(1.0, s + 0.14);
        newObj.scale.setScalar(s);
        if (s >= 1.0) clearInterval(anim);
      }, 24);
    }

    window.AudioFX.buildDone();
    if (window.Combat && window.Combat.burst) {
      window.Combat.burst(p.def.x, f * window.GAME_DATA.FLOOR_HEIGHT + 1.4, p.def.z, 0x38f2ff, 12);
    }
    if (onPieceBuilt) onPieceBuilt(p.def);

    // Check if entire floor is completed!
    const defs = window.GAME_DATA.BUILD_FLOOR_PIECES(f);
    const allDone = defs.every((d) => !!state.built[f][d.key]);
    if (allDone && (state.floorsDone || 0) <= f) {
      state.floorsDone = f + 1;
      window.AudioFX.floorDone();
      // Unlock 3 powers of this floor!
      if (window.UI) {
        window.UI.toast(`🏆 ${window.t("floorLabel")} ${f + 1} ${window.t("floorDone")} +3 ${window.t("powers")}!`, "#fde047");
      }
      if (onFloorComplete) onFloorComplete(f + 1);
    }

    refreshPadVisibility(state);
    window.Bridge.saveGame(state);
  }

  function collectCash(amt, state, quiet) {
    const collected = Math.max(Math.floor(amt || 0), Math.floor(state.pendingCash || 0));
    state.money = (state.money || 0) + collected;
    state.totalEarned = (state.totalEarned || 0) + collected;
    state.pendingCash = 0;
    if (!quiet) {
      window.AudioFX.chest();
      if (window.UI) window.UI.toast(`💰 +$${collected.toLocaleString()} COLLECTED!`, "#fde047");
    }
  }

  function isNearDoor(playerPos) {
    return Math.hypot(playerPos.x - DOOR_POINT.x, playerPos.z - DOOR_POINT.z) < 3.6 && playerPos.y < 3.2;
  }

  function isNearLift(playerPos) {
    return Math.hypot(playerPos.x - LIFT_LOCAL.x, playerPos.z - LIFT_LOCAL.z) < 2.2 && liftCooldown <= 0;
  }

  function useLift(playerPos, state) {
    const maxFloor = Math.min(window.GAME_DATA.NUM_FLOORS - 1, state.floorsDone || 0);
    if (maxFloor < 1) {
      if (window.UI) window.UI.toast("Build Floor 1 to ride Lift to Floor 2!", "#38bdf8");
      return;
    }
    const curFloor = Math.round(playerPos.y / window.GAME_DATA.FLOOR_HEIGHT);
    const nextFloor = curFloor >= maxFloor ? 0 : curFloor + 1;
    playerPos.y = nextFloor * window.GAME_DATA.FLOOR_HEIGHT + 0.15;
    playerPos.x = LIFT_LOCAL.x + 2.0;
    playerPos.z = LIFT_LOCAL.z;
    liftCooldown = 0.8;
    window.AudioFX.teleport();
    if (window.UI) window.UI.toast(`🛗 ${window.t("floorLabel")} ${nextFloor + 1}`, "#38f2ff");
  }

  return {
    init,
    rebuildFromState,
    update,
    updateTurboMachine,
    getElectricityStats,
    getIncomePerSec,
    getFirstActivePad,
    collectCash,
    isNearDoor,
    isNearLift,
    useLift,
    MONEY_POINT,
    DOOR_POINT,
  };
})();
