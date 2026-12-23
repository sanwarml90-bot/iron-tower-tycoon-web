/* Iron Tower Tycoon - All 19 Powers, Punch Combo, Villains, Boss, Thief AI, Pet Dog K9, VFX */
window.Combat = (function () {
  let scene = null;
  let villains = [];
  let boss = null;
  let thief = null;
  let thiefSpawnTimer = 50;
  let bossTimer = 90; // counts down only at night; boss comes once per night
  let wasNight = null; // null = first update not seen yet
  let projectiles = [];
  let beams = [];
  let particles = [];
  let cooldowns = {};
  let petDog = null;
  let petAttackTimer = 0;

  let buffTimers = {
    fastRun: 0,
    shield: 0,
    invisible: 0,
    overdrive: 0,
  };

  function init(scn) {
    scene = scn;
    villains.forEach((v) => scene.remove(v.mesh));
    if (boss) scene.remove(boss.mesh);
    if (thief) scene.remove(thief.mesh);
    projectiles.forEach((p) => scene.remove(p.mesh));
    beams.forEach((b) => scene.remove(b.mesh));
    particles.forEach((p) => scene.remove(p.mesh));

    villains = [];
    boss = null;
    thief = null;
    projectiles = [];
    beams = [];
    particles = [];
    cooldowns = {};
    window.BOSS_ACTIVE = false;
    window.THIEF_ACTIVE = false;
    wasNight = null;

    // Monsters/villains only come at night — none at game start (daytime)
    if (isNightNow()) spawnInitialVillains();

    // Pet Robot Dog (Bolt K9)
    if (!petDog) {
      petDog = window.Models.createPetDog();
      petDog.position.set(2.5, 0, 12);
      petDog.visible = false;
      scene.add(petDog);
    }
  }

  // Night = dusk -> dawn, set every frame by World.update. Fallback computes
  // it from saved timeOfDay so Combat.init (before first World.update) is safe.
  function isNightNow() {
    if (typeof window.IS_NIGHT === "boolean") return window.IS_NIGHT;
    const t = (window.GAME_STATE && window.GAME_STATE.timeOfDay) || 0.42;
    return Math.sin((t - 0.25) * Math.PI * 2) < 0.03;
  }

  // Dawn: every monster leaves. No rewards, they just despawn.
  function despawnAllMonsters() {
    villains.forEach((v) => scene.remove(v.mesh));
    villains = [];
    if (boss) {
      scene.remove(boss.mesh);
      boss = null;
      window.BOSS_ACTIVE = false;
      bossTimer = 90;
    }
  }

  function spawnInitialVillains() {
    const spots = [
      // Zone 1 (South - Easy)
      { zone: 1, x: -6, z: 38 }, { zone: 1, x: 8, z: 42 }, { zone: 1, x: -16, z: 48 },
      { zone: 1, x: 16, z: 46 }, { zone: 1, x: 0, z: 54 },
      // Zone 2 (East - Medium)
      { zone: 2, x: 40, z: -8 }, { zone: 2, x: 46, z: 12 }, { zone: 2, x: 54, z: 0 },
      // Zone 3 (North - Hard)
      { zone: 3, x: -10, z: -42 }, { zone: 3, x: 12, z: -46 }, { zone: 3, x: 0, z: -56 },
    ];
    spots.forEach((s) => spawnVillainAt(s.zone, s.x, s.z));
  }

  function getEnemyScale(state) {
    const lv = Math.max(1, (state && state.level) || 1);
    const fl = Math.max(0, (state && state.floorsDone) || 0);
    return {
      hp: 1 + (lv - 1) * 0.14 + fl * 0.18,
      dmg: 1 + (lv - 1) * 0.11 + fl * 0.14,
      spd: Math.min(1.55, 1 + (lv - 1) * 0.03 + fl * 0.04),
    };
  }

  function spawnVillainAt(zone, x, z) {
    if (!isNightNow()) return; // monsters only spawn at night
    const pool = window.GAME_DATA.VILLAINS.filter((v) => v.zone === zone);
    const def = pool[Math.floor(Math.random() * pool.length)] || window.GAME_DATA.VILLAINS[0];
    const isGolden = window.ACTIVE_EVENT && window.ACTIVE_EVENT.id === "goldenVillains";
    const sc = getEnemyScale(window.GAME_STATE);
    const mesh = window.Models.createVillain(isGolden ? Object.assign({}, def, { color: 0xf59e0b, accent: 0xfef08a }) : def);
    mesh.position.set(x, 0, z);
    if (window.Collisions) window.Collisions.resolve(mesh.position, 1.0, 2.2);
    scene.add(mesh);

    const maxHp = Math.round(def.hp * sc.hp);
    villains.push({
      mesh,
      def,
      hp: maxHp,
      maxHp,
      scaledDmg: Math.round(def.dmg * sc.dmg),
      scaledSpeed: def.speed * sc.spd,
      homeX: x,
      homeZ: z,
      attackCd: 1.0,
      freezeTimer: 0,
      hitFlash: 0,
      phase: Math.random() * 6.28,
      golden: isGolden,
    });
  }

  function summonBoss() {
    if (boss) return;
    if (!isNightNow()) {
      if (window.UI) window.UI.toast("🌙 Boss sirf raat ko aayega!", "#93c5fd");
      return;
    }
    const def = window.GAME_DATA.BOSS_DEF;
    const sc = getEnemyScale(window.GAME_STATE);
    const mesh = window.Models.createVillain(def);
    mesh.position.set(0, 0, 44);
    scene.add(mesh);
    const maxHp = Math.round(def.hp * (0.9 + sc.hp * 0.45));
    boss = {
      mesh,
      def,
      hp: maxHp,
      maxHp,
      scaledDmg: Math.round(def.dmg * (0.9 + sc.dmg * 0.35)),
      scaledSpeed: def.speed * Math.min(1.38, sc.spd),
      attackCd: 1.6,
      freezeTimer: 0,
      hitFlash: 0,
      phase: 0,
      isBoss: true,
    };
    window.BOSS_ACTIVE = true;
    window.AudioFX.bossRoar();
    window.SCREEN_SHAKE = 0.65;
    if (window.UI) window.UI.toast(`⚠️ ${window.t("bossHere")} ${def.name}!`, "#ff2244");
  }

  function spawnThief(state) {
    if (thief) return;
    const mesh = window.Models.createThief();
    mesh.position.set(Math.random() > 0.5 ? -18 : 18, 0, 26);
    scene.add(mesh);
    thief = {
      mesh,
      hp: Math.round(75 + (state.floorsDone || 0) * 40 + (state.level || 1) * 15),
      maxHp: Math.round(75 + (state.floorsDone || 0) * 40 + (state.level || 1) * 15),
      stage: "toDoor", // toDoor -> escape
      stolenAmount: 0,
      phase: 0,
    };
    window.THIEF_ACTIVE = true;
    window.AudioFX.alarm();
    if (window.UI) window.UI.toast(`🚨 ${window.t("thiefAlert")}`, "#facc15");
  }

  function scareThiefAway(state) {
    if (!thief) return false;
    if (thief.stolenAmount > 0) {
      state.money = (state.money || 0) + thief.stolenAmount;
      thief.stolenAmount = 0;
    }
    burst(thief.mesh.position.x, 1.5, thief.mesh.position.z, 0xfacc15, 18);
    scene.remove(thief.mesh);
    thief = null;
    window.THIEF_ACTIVE = false;
    if (window.UI) window.UI.toast(`✅ ${window.t("thiefScared")}`, "#4ade80");
    return true;
  }

  function burst(x, y, z, color, count) {
    const n = (window.GAME_STATE && window.GAME_STATE.settings.graphics === "low") ? Math.min(6, count) : count;
    const mat = new THREE.MeshBasicMaterial({ color: color });
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.14 + Math.random() * 0.12, 5, 5), mat);
      m.position.set(x, y, z);
      scene.add(m);
      particles.push({
        mesh: m,
        vx: (Math.random() - 0.5) * 10,
        vy: 1.5 + Math.random() * 7,
        vz: (Math.random() - 0.5) * 10,
        life: 0.45 + Math.random() * 0.35,
      });
    }
  }

  function spawnBeam(origin, dir, length, color, radius) {
    const geo = new THREE.CylinderGeometry(radius || 0.12, radius || 0.12, length, 8);
    geo.rotateX(Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: 0.92 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(origin).addScaledVector(dir, length * 0.5);
    mesh.lookAt(origin.clone().addScaledVector(dir, length));
    scene.add(mesh);
    beams.push({ mesh, life: 0.22 });
  }

  function getPowerLevel(state, id) {
    return (state.powerLevels && state.powerLevels[id]) || 1;
  }

  function getSuitPowerMult(state) {
    const suit = window.GAME_DATA.SUITS.find((s) => s.id === state.equippedSuit) || window.GAME_DATA.SUITS[0];
    const levelMult = 1 + ((state.level || 1) - 1) * 0.12;
    const prestigeMult = 1 + (state.prestige || 0) * 0.2;
    const over = buffTimers.overdrive > 0 ? 2.0 : 1.0;
    const stealth = buffTimers.invisible > 0 ? 1.8 : 1.0;
    return suit.power * levelMult * prestigeMult * over * stealth;
  }

  function damageTarget(target, rawDmg, state, isThief) {
    const dmg = Math.max(1, Math.round(rawDmg));
    target.hp -= dmg;
    target.hitFlash = 0.14;
    burst(target.mesh.position.x, 1.5, target.mesh.position.z, isThief ? 0xfacc15 : 0xff6b35, 6);
    window.AudioFX.hit();
    if (window.UI && window.UI.toast && Math.random() < 0.35) {
      window.UI.floatDmg(`-${dmg}`, "#fde047");
    }

    if (target.hp <= 0) {
      if (isThief) {
        const recover = target.stolenAmount || 0;
        const bonus = 90 + (state.floorsDone || 0) * 85;
        state.money = (state.money || 0) + recover + bonus;
        state.totalEarned = (state.totalEarned || 0) + recover + bonus;
        state.thievesCaught = (state.thievesCaught || 0) + 1;
        state.xp = (state.xp || 0) + 75;
        burst(target.mesh.position.x, 1.6, target.mesh.position.z, 0x4ade80, 22);
        window.AudioFX.chest();
        scene.remove(target.mesh);
        thief = null;
        window.THIEF_ACTIVE = false;
        if (window.UI) window.UI.toast(`🚔 ${window.t("thiefCaught")} +$${(recover + bonus).toLocaleString()}`, "#4ade80");
        window.Bridge.saveGame(state);
        return;
      }

      if (target.isBoss) {
        const rew = target.def.reward * (1 + (state.prestige || 0) * 0.5);
        state.money = (state.money || 0) + Math.round(rew);
        state.totalEarned = (state.totalEarned || 0) + Math.round(rew);
        state.crystals = (state.crystals || 0) + target.def.crystals;
        state.bossesKilled = (state.bossesKilled || 0) + 1;
        state.bossPowerUnlocked = true;
        state.xp = (state.xp || 0) + target.def.xp;
        burst(target.mesh.position.x, 2.8, target.mesh.position.z, 0xff2244, 38);
        window.AudioFX.floorDone();
        window.SCREEN_SHAKE = 0.85;
        scene.remove(target.mesh);
        boss = null;
        window.BOSS_ACTIVE = false;
        bossTimer = 150;
        if (window.UI) window.UI.toast(`👑 BOSS DEFEATED! +$${Math.round(rew).toLocaleString()} +${target.def.crystals}💎 +Orbital Strike!`, "#fde047");
        window.Bridge.saveGame(state);
        window.Bridge.maybeShowInterstitial(true);
        return;
      }

      // Regular villain
      const mult = (target.golden ? 2 : 1) * (1 + (state.prestige || 0) * 0.5);
      const rew = Math.round(target.def.reward * mult);
      state.money = (state.money || 0) + rew;
      state.totalEarned = (state.totalEarned || 0) + rew;
      state.kills = (state.kills || 0) + 1;
      const xpMult = window.ACTIVE_EVENT && window.ACTIVE_EVENT.id === "festivalEvent" ? 1.5 : 1;
      state.xp = (state.xp || 0) + Math.round(target.def.xp * xpMult);

      const crystalBonus = window.ACTIVE_EVENT && window.ACTIVE_EVENT.id === "crystalMeteor" ? 0.35 : 0;
      let gotCrystal = false;
      if (Math.random() < target.def.crystalChance + crystalBonus) {
        state.crystals = (state.crystals || 0) + 1;
        gotCrystal = true;
      }

      burst(target.mesh.position.x, 1.5, target.mesh.position.z, target.def.accent, 18);
      window.AudioFX.explosion();
      scene.remove(target.mesh);
      const idx = villains.indexOf(target);
      if (idx >= 0) villains.splice(idx, 1);

      // Respawn villain after delay
      const z = target.def.zone;
      const hx = target.homeX;
      const hz = target.homeZ;
      setTimeout(() => {
        if (scene) spawnVillainAt(z, hx, hz);
      }, 11000);

      if (window.UI) {
        window.UI.toast(`+$${rew.toLocaleString()}${gotCrystal ? " +1💎" : ""}`, gotCrystal ? "#c084fc" : "#fde047");
      }
    }
  }

  function findNearestTargets(pos, radius) {
    const list = [];
    villains.forEach((v) => {
      const d = pos.distanceTo(v.mesh.position);
      if (d <= radius) list.push({ obj: v, dist: d, isThief: false });
    });
    if (boss) {
      const d = pos.distanceTo(boss.mesh.position);
      if (d <= radius) list.push({ obj: boss, dist: d, isThief: false });
    }
    if (thief) {
      const d = pos.distanceTo(thief.mesh.position);
      if (d <= radius) list.push({ obj: thief, dist: d, isThief: true });
    }
    return list.sort((a, b) => a.dist - b.dist);
  }

  function doPunch(player, state) {
    if (cooldowns.punch > 0) return;
    cooldowns.punch = 0.34;
    player.punchAnim = 0.28;
    window.AudioFX.punch();

    const pMult = getSuitPowerMult(state);
    const dmg = 28 * pMult;
    const hitPos = player.pos.clone().add(new THREE.Vector3(Math.sin(player.yaw) * 2.2, 1.2, Math.cos(player.yaw) * 2.2));
    burst(hitPos.x, hitPos.y, hitPos.z, 0x38f2ff, 8);

    const targets = findNearestTargets(player.pos, 5.2);
    if (targets.length > 0) {
      damageTarget(targets[0].obj, dmg, state, targets[0].isThief);
      window.SCREEN_SHAKE = 0.16;
    }
  }

  function castPower(powerId, player, state, toggleFlyCb) {
    const def = window.GAME_DATA.POWERS.find((p) => p.id === powerId);
    if (!def) return;
    if (powerId === "flying") {
      if (toggleFlyCb) toggleFlyCb();
      return;
    }
    if ((cooldowns[powerId] || 0) > 0) return;

    const eCost = buffTimers.overdrive > 0 ? 0 : def.energy;
    if (player.energy < eCost) {
      if (window.UI) window.UI.toast(window.t("noEnergy"), "#f59e0b");
      return;
    }
    player.energy -= eCost;
    cooldowns[powerId] = def.cooldown;

    const lv = getPowerLevel(state, powerId);
    const lvMult = 1 + (lv - 1) * 0.38;
    const dmg = def.dmg * getSuitPowerMult(state) * lvMult;

    const dir = new THREE.Vector3(Math.sin(player.yaw), 0, Math.cos(player.yaw)).normalize();
    const nearest = findNearestTargets(player.pos, 26);
    if (nearest.length > 0 && !def.buff && powerId !== "teleport" && powerId !== "highJump") {
      const toT = nearest[0].obj.mesh.position.clone().sub(player.pos);
      toT.y = 0;
      if (toT.length() > 0.2) {
        dir.copy(toT.normalize());
        player.yaw = Math.atan2(dir.x, dir.z);
      }
    }

    const origin = player.pos.clone().add(new THREE.Vector3(0, 1.6, 0));

    switch (powerId) {
      case "handBeam":
        window.AudioFX.beam();
        spawnBeam(origin, dir, 20, 0x38f2ff, 0.14);
        if (nearest.length > 0 && nearest[0].dist < 22) damageTarget(nearest[0].obj, dmg, state, nearest[0].isThief);
        break;
      case "doubleBeam": {
        window.AudioFX.beam();
        const right = new THREE.Vector3(dir.z, 0, -dir.x);
        spawnBeam(origin.clone().addScaledVector(right, -0.45), dir, 24, 0x22d3ee, 0.2);
        spawnBeam(origin.clone().addScaledVector(right, 0.45), dir, 24, 0xfde047, 0.2);
        nearest.slice(0, 3).forEach((t) => damageTarget(t.obj, dmg, state, t.isThief));
        window.SCREEN_SHAKE = 0.24;
        break;
      }
      case "laserEyes": {
        window.AudioFX.beam();
        const right = new THREE.Vector3(dir.z, 0, -dir.x);
        const eyeBase = origin.clone().add(new THREE.Vector3(0, 0.48, 0));
        spawnBeam(eyeBase.clone().addScaledVector(right, -0.1), dir, 26, 0xef4444, 0.09);
        spawnBeam(eyeBase.clone().addScaledVector(right, 0.1), dir, 26, 0xff5555, 0.09);
        nearest.slice(0, 2).forEach((t) => damageTarget(t.obj, dmg, state, t.isThief));
        break;
      }
      case "fastRun":
        buffTimers.fastRun = 7 + lv;
        window.AudioFX.teleport();
        if (window.UI) window.UI.toast("⚡ FAST RUN!", "#fde047");
        break;
      case "highJump":
        player.vy = 19.5 + lv * 1.4;
        burst(player.pos.x, player.pos.y + 0.3, player.pos.z, 0x6ee7b7, 14);
        window.AudioFX.rocket();
        nearest.filter((t) => t.dist < 7).forEach((t) => damageTarget(t.obj, dmg, state, t.isThief));
        break;
      case "shield":
        buffTimers.shield = 9 + lv * 1.5;
        window.AudioFX.heal();
        if (window.UI) window.UI.toast("🛡️ SHIELD ON!", "#38bdf8");
        break;
      case "healing":
        player.hp = Math.min(player.maxHp, player.hp + player.maxHp * (0.45 + lv * 0.08));
        burst(player.pos.x, player.pos.y + 1.4, player.pos.z, 0x4ade80, 18);
        window.AudioFX.heal();
        if (window.UI) window.UI.toast("💚 HEALED!", "#4ade80");
        break;
      case "invisible":
        buffTimers.invisible = 5 + (lv - 1) * 0.8;
        window.AudioFX.teleport();
        if (window.UI) window.UI.toast("👻 INVISIBLE (5s)!", "#c084fc");
        break;
      case "overdrive":
        buffTimers.overdrive = 10 + lv;
        window.AudioFX.bossRoar();
        if (window.UI) window.UI.toast("☢️ OVERDRIVE 2X!", "#f97316");
        break;
      case "rocket":
      case "bomb": {
        window.AudioFX.rocket();
        const isBomb = powerId === "bomb";
        const m = new THREE.Mesh(
          new THREE.SphereGeometry(isBomb ? 0.42 : 0.28, 10, 8),
          window.Models.glowMat(isBomb ? 0xf43f5e : 0xfb923c, 2.5)
        );
        m.position.copy(origin);
        scene.add(m);
        projectiles.push({
          mesh: m,
          vel: dir.clone().multiplyScalar(isBomb ? 20 : 28),
          dmg,
          radius: isBomb ? 9 : 6,
          life: 1.8,
          color: isBomb ? 0xf43f5e : 0xfb923c,
          target: nearest[0] ? nearest[0].obj : null,
        });
        break;
      }
      case "tornado":
      case "gravityWell": {
        const col = powerId === "tornado" ? 0xe2e8f0 : 0x818cf8;
        burst(player.pos.x, 2.0, player.pos.z, col, 28);
        window.AudioFX.explosion();
        window.SCREEN_SHAKE = 0.45;
        findNearestTargets(player.pos, 15).forEach((t) => {
          damageTarget(t.obj, dmg, state, t.isThief);
          // Pull/toss
          t.obj.mesh.position.x = (t.obj.mesh.position.x + player.pos.x) * 0.5;
          t.obj.mesh.position.z = (t.obj.mesh.position.z + player.pos.z) * 0.5;
        });
        break;
      }
      case "bigBlast":
        burst(player.pos.x, player.pos.y + 1.5, player.pos.z, 0xfbbf24, 34);
        window.AudioFX.explosion();
        window.SCREEN_SHAKE = 0.7;
        findNearestTargets(player.pos, 16).forEach((t) => damageTarget(t.obj, dmg, state, t.isThief));
        break;
      case "freeze":
        window.AudioFX.freeze();
        burst(player.pos.x, player.pos.y + 1.5, player.pos.z, 0x7dd3fc, 24);
        findNearestTargets(player.pos, 15).forEach((t) => {
          t.obj.freezeTimer = 4.2 + lv * 0.6;
          damageTarget(t.obj, dmg, state, t.isThief);
        });
        break;
      case "teleport":
        burst(player.pos.x, player.pos.y + 1.4, player.pos.z, 0xa78bfa, 14);
        player.pos.addScaledVector(dir, 14);
        player.pos.x = Math.max(-76, Math.min(76, player.pos.x));
        player.pos.z = Math.max(-76, Math.min(76, player.pos.z));
        if (window.Collisions) window.Collisions.resolve(player.pos, 0.72, 2.0);
        burst(player.pos.x, player.pos.y + 1.4, player.pos.z, 0xa78bfa, 14);
        window.AudioFX.teleport();
        findNearestTargets(player.pos, 6).forEach((t) => damageTarget(t.obj, dmg, state, t.isThief));
        break;
      case "lightning":
        window.AudioFX.thunder();
        findNearestTargets(player.pos, 18).slice(0, 6).forEach((t) => {
          spawnBeam(new THREE.Vector3(t.obj.mesh.position.x, 20, t.obj.mesh.position.z), new THREE.Vector3(0, -1, 0), 20, 0x93c5fd, 0.25);
          damageTarget(t.obj, dmg, state, t.isThief);
        });
        break;
      case "orbitalStrike": {
        const hitPt = nearest[0] ? nearest[0].obj.mesh.position.clone() : player.pos.clone().addScaledVector(dir, 10);
        spawnBeam(new THREE.Vector3(hitPt.x, 42, hitPt.z), new THREE.Vector3(0, -1, 0), 42, 0xff44cc, 0.95);
        burst(hitPt.x, 1.5, hitPt.z, 0xff44cc, 40);
        window.AudioFX.explosion();
        window.SCREEN_SHAKE = 0.85;
        findNearestTargets(hitPt, 14).forEach((t) => damageTarget(t.obj, dmg, state, t.isThief));
        break;
      }
    }
  }

  function update(dt, player, state, onPlayerDefeated) {
    window.IN_COMBAT = false;

    // Cooldowns & buffs
    Object.keys(cooldowns).forEach((k) => { if (cooldowns[k] > 0) cooldowns[k] = Math.max(0, cooldowns[k] - dt); });
    Object.keys(buffTimers).forEach((k) => { if (buffTimers[k] > 0) buffTimers[k] = Math.max(0, buffTimers[k] - dt); });

    // Door Lock Countdown
    if ((state.lockTimer || 0) > 0) {
      state.lockTimer = Math.max(0, state.lockTimer - dt);
      if (state.lockTimer === 0 && window.UI) {
        window.UI.toast("🔓 Door Lock OFF! Go lock the door!", "#ef4444");
      }
    }

    // Thief Spawner (only when lock is OFF & player has started building)
    if (!thief && (state.lockTimer || 0) <= 0 && (state.piecesBuilt || 0) >= 1) {
      thiefSpawnTimer -= dt;
      if (thiefSpawnTimer <= 0) {
        thiefSpawnTimer = 55 + Math.random() * 25;
        spawnThief(state);
      }
    }

    // Day/night monster cycle: monsters only exist at night.
    const night = isNightNow();
    if (wasNight === null) {
      wasNight = night;
      if (night && villains.length === 0) spawnInitialVillains();
      if (!night && (villains.length > 0 || boss)) despawnAllMonsters();
    } else if (night && !wasNight) {
      wasNight = true;
      spawnInitialVillains();
      if (window.UI) window.UI.toast("🌙 Raat ho gayi! Monsters aa gaye, sambhal ke!", "#93c5fd");
    } else if (!night && wasNight) {
      wasNight = false;
      despawnAllMonsters();
      if (window.UI) window.UI.toast("☀️ Subah ho gayi! Monsters chale gaye.", "#fde047");
    }

    // Boss timer counts down only at night (boss event is night-only)
    if (!boss && night) {
      bossTimer -= dt;
      if (bossTimer <= 0) {
        bossTimer = 150;
        summonBoss();
      }
    }

    // Update projectiles
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i];
      p.life -= dt;
      if (p.target && p.target.mesh && p.target.hp > 0) {
        const aim = p.target.mesh.position.clone().add(new THREE.Vector3(0, 1.4, 0)).sub(p.mesh.position).normalize();
        p.vel.lerp(aim.multiplyScalar(28), dt * 4.5);
      }
      p.mesh.position.addScaledVector(p.vel, dt);
      const hit = findNearestTargets(p.mesh.position, 2.2);
      if (hit.length > 0 || p.life <= 0) {
        burst(p.mesh.position.x, p.mesh.position.y, p.mesh.position.z, p.color, 18);
        window.AudioFX.explosion();
        window.SCREEN_SHAKE = 0.3;
        findNearestTargets(p.mesh.position, p.radius).forEach((t) => damageTarget(t.obj, p.dmg, state, t.isThief));
        scene.remove(p.mesh);
        projectiles.splice(i, 1);
      }
    }

    // Beams fade
    for (let i = beams.length - 1; i >= 0; i--) {
      const b = beams[i];
      b.life -= dt;
      b.mesh.material.opacity = Math.max(0, b.life / 0.22);
      if (b.life <= 0) {
        scene.remove(b.mesh);
        beams.splice(i, 1);
      }
    }

    // Particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.life -= dt;
      pt.vy -= 18 * dt;
      pt.mesh.position.x += pt.vx * dt;
      pt.mesh.position.y += pt.vy * dt;
      pt.mesh.position.z += pt.vz * dt;
      pt.mesh.scale.setScalar(Math.max(0.05, pt.life * 1.4));
      if (pt.life <= 0) {
        scene.remove(pt.mesh);
        particles.splice(i, 1);
      }
    }

    // Thief AI
    if (thief) {
      window.IN_COMBAT = true;
      thief.phase += dt * 10;
      const target = thief.stage === "toDoor" ? { x: 0, z: 8.6 } : { x: 0, z: 68 };
      const dx = target.x - thief.mesh.position.x;
      const dz = target.z - thief.mesh.position.z;
      const d = Math.hypot(dx, dz);
      const speed = thief.stage === "toDoor" ? 5.6 : 7.0;
      if (d > 1.2) {
        thief.mesh.position.x += (dx / d) * speed * dt;
        thief.mesh.position.z += (dz / d) * speed * dt;
        if (window.Collisions) {
          window.Collisions.resolve(thief.mesh.position, 0.65, 2.0, {
            ignoreDoorId: (state.lockTimer || 0) <= 0 ? "door_f0" : undefined,
          });
        }
        thief.mesh.rotation.y = Math.atan2(dx, dz);
        thief.mesh.userData.legL.rotation.x = Math.sin(thief.phase) * 0.65;
        thief.mesh.userData.legR.rotation.x = -Math.sin(thief.phase) * 0.65;
        thief.mesh.userData.beacon.rotation.y += dt * 6;
      } else {
        if (thief.stage === "toDoor") {
          // If player locked the door with Laser Security!
          const lockLv = state.lockLevel || 1;
          const lockDef = window.GAME_DATA.LOCK_LEVELS[lockLv - 1];
          if ((state.lockTimer || 0) > 0 && lockDef && lockDef.laser) {
            damageTarget(thief, 999, state, true);
          } else if ((state.lockTimer || 0) > 0) {
            thief.stage = "escape";
            if (window.UI) window.UI.toast("🛡️ Door Lock stopped the thief!", "#4ade80");
          } else {
            const steal = Math.min(Math.round((state.money || 0) * 0.14), 480 + (state.floorsDone || 0) * 420);
            state.money = Math.max(0, (state.money || 0) - steal);
            thief.stolenAmount = steal;
            thief.stage = "escape";
            window.AudioFX.alarm();
            if (window.UI) window.UI.toast(`💸 ${window.t("thiefStole")} $${steal}!`, "#ef4444");
          }
        } else {
          // Escaped!
          scene.remove(thief.mesh);
          thief = null;
          window.THIEF_ACTIVE = false;
        }
      }
    }

    // Villains & Boss AI
    const enemies = boss ? villains.concat([boss]) : villains;
    enemies.forEach((v) => {
      v.phase += dt * 5;
      // Billboard HP bar
      if (window.CAMERA_POS) v.mesh.userData.hpBg.lookAt(window.CAMERA_POS);
      if (window.CAMERA_POS) v.mesh.userData.hpFill.lookAt(window.CAMERA_POS);
      const ratio = Math.max(0, v.hp / v.maxHp);
      v.mesh.userData.hpFill.scale.x = Math.max(0.01, ratio);
      if (v.mesh.userData.bossHalo) v.mesh.userData.bossHalo.rotation.z += dt * 1.8;

      if (v.hitFlash > 0) {
        v.hitFlash -= dt;
        if (v.mesh.userData.mainMat) {
          v.mesh.userData.mainMat.emissive.setHex(0xffffff);
          v.mesh.userData.mainMat.emissiveIntensity = 0.65;
        }
      } else if (v.mesh.userData.mainMat) {
        v.mesh.userData.mainMat.emissiveIntensity = 0;
      }

      if (v.freezeTimer > 0) {
        v.freezeTimer -= dt;
        return;
      }

      const dToPlayer = Math.hypot(player.pos.x - v.mesh.position.x, player.pos.z - v.mesh.position.z);
      const aggro = v.isBoss ? 68 : 19;
      const moveSpd = v.scaledSpeed || v.def.speed;
      if (dToPlayer < aggro && buffTimers.invisible <= 0 && player.pos.y < 6.5) {
        window.IN_COMBAT = true;
        const dx = player.pos.x - v.mesh.position.x;
        const dz = player.pos.z - v.mesh.position.z;
        const stopDist = v.isBoss ? 4.4 : 2.6;
        if (dToPlayer > stopDist) {
          v.mesh.position.x += (dx / dToPlayer) * moveSpd * dt;
          v.mesh.position.z += (dz / dToPlayer) * moveSpd * dt;
          if (window.Collisions) {
            window.Collisions.resolve(v.mesh.position, v.isBoss ? 1.85 : 0.92, v.isBoss ? 4.5 : 2.2);
          }
          v.mesh.rotation.y = Math.atan2(dx, dz);
          v.mesh.userData.legs[0].rotation.x = Math.sin(v.phase) * 0.5;
          v.mesh.userData.legs[1].rotation.x = -Math.sin(v.phase) * 0.5;
        } else {
          v.attackCd -= dt;
          if (v.attackCd <= 0) {
            v.attackCd = v.isBoss ? 1.35 : 1.15;
            const dmgMult = buffTimers.shield > 0 ? 0.25 : 1.0;
            const dmg = (v.scaledDmg || v.def.dmg) * dmgMult;
            player.hp = Math.max(0, player.hp - dmg);
            window.AudioFX.hurt();
            window.SCREEN_SHAKE = 0.24;
            if (player.hp <= 0 && onPlayerDefeated) onPlayerDefeated();
          }
        }
      } else {
        // Gentle idle patrol around home spot
        const px = v.homeX || 0;
        const pz = v.homeZ || 42;
        if (!v.isBoss) {
          v.mesh.position.x += Math.sin(v.phase * 0.22) * 0.9 * dt;
          v.mesh.position.z += Math.cos(v.phase * 0.18) * 0.9 * dt;
          if (Math.hypot(v.mesh.position.x - px, v.mesh.position.z - pz) > 10) {
            v.mesh.position.x += (px - v.mesh.position.x) * dt * 0.5;
            v.mesh.position.z += (pz - v.mesh.position.z) * dt * 0.5;
          }
          if (window.Collisions) window.Collisions.resolve(v.mesh.position, 0.92, 2.2);
        }
      }
    });

    // Pet Robot Dog K9 AI
    if (petDog) {
      petDog.visible = !!state.ownsPetDog;
      if (petDog.visible) {
        petAttackTimer -= dt;
        const targetPos = player.pos.clone().add(new THREE.Vector3(-1.9, 0, -1.6));
        const dx = targetPos.x - petDog.position.x;
        const dz = targetPos.z - petDog.position.z;
        const d = Math.hypot(dx, dz);
        if (d > 1.0) {
          petDog.position.x += (dx / d) * Math.min(12, d * 3.8) * dt;
          petDog.position.z += (dz / d) * Math.min(12, d * 3.8) * dt;
          petDog.rotation.y = Math.atan2(dx, dz);
          petDog.userData.legs.forEach((l, i) => { l.rotation.x = Math.sin(performance.now() * 0.014 + i * Math.PI) * 0.45; });
        }
        petDog.position.y = Math.max(0, player.pos.y < 1.5 ? 0 : player.pos.y);
        petDog.userData.tail.rotation.z = Math.sin(performance.now() * 0.012) * 0.45;

        // K9 bites nearby villain/thief!
        if (petAttackTimer <= 0) {
          const near = findNearestTargets(petDog.position, 6.5);
          if (near.length > 0) {
            petAttackTimer = 2.0;
            window.AudioFX.bark();
            damageTarget(near[0].obj, 18 * getSuitPowerMult(state), state, near[0].isThief);
          }
        }
      }
    }
  }

  return {
    init,
    update,
    doPunch,
    castPower,
    summonBoss,
    spawnThief,
    scareThiefAway,
    burst,
    getVillains: () => villains,
    getBoss: () => boss,
    getThief: () => thief,
    getBossTimer: () => bossTimer,
    getBuffs: () => buffTimers,
    getCooldown: (id) => cooldowns[id] || 0,
  };
})();
