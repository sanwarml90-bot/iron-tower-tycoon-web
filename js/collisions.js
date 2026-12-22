/* Iron Tower Tycoon - Centralized AABB + Circle Collision System (Player, Villains, Boss, Thief, Doors, Walls, Buildings, Cars, Machines) */
window.Collisions = (function () {
  const staticBoxes = []; // { id, minX, maxX, minZ, maxZ, minY, maxY, kind, floorIdx }
  const dynamicCircles = []; // { id, x, z, r, minY, maxY, kind }

  function clearAll() {
    staticBoxes.length = 0;
    dynamicCircles.length = 0;
  }

  function clearKind(kind) {
    for (let i = staticBoxes.length - 1; i >= 0; i--) {
      if (staticBoxes[i].kind === kind) staticBoxes.splice(i, 1);
    }
  }

  function clearDynamicKind(kind) {
    for (let i = dynamicCircles.length - 1; i >= 0; i--) {
      if (dynamicCircles[i].kind === kind) dynamicCircles.splice(i, 1);
    }
  }

  function addBox(id, cx, cz, w, d, minY, maxY, kind, floorIdx) {
    staticBoxes.push({
      id: id || "",
      minX: cx - w / 2,
      maxX: cx + w / 2,
      minZ: cz - d / 2,
      maxZ: cz + d / 2,
      minY: minY !== undefined ? minY : -1,
      maxY: maxY !== undefined ? maxY : 100,
      kind: kind || "world",
      floorIdx: floorIdx !== undefined ? floorIdx : -1,
      enabled: true,
    });
  }

  function removeByIdPrefix(prefix) {
    for (let i = staticBoxes.length - 1; i >= 0; i--) {
      if (staticBoxes[i].id && staticBoxes[i].id.indexOf(prefix) === 0) staticBoxes.splice(i, 1);
    }
    for (let i = dynamicCircles.length - 1; i >= 0; i--) {
      if (dynamicCircles[i].id && dynamicCircles[i].id.indexOf(prefix) === 0) dynamicCircles.splice(i, 1);
    }
  }

  function setBoxEnabled(id, enabled) {
    for (let i = 0; i < staticBoxes.length; i++) {
      if (staticBoxes[i].id === id) staticBoxes[i].enabled = !!enabled;
    }
  }

  function setDoorOpen(floorIdx, isOpen) {
    const id = "door_f" + floorIdx;
    for (let i = 0; i < staticBoxes.length; i++) {
      if (staticBoxes[i].id === id) {
        staticBoxes[i].enabled = !isOpen;
      }
    }
  }

  function addCircle(id, x, z, r, minY, maxY, kind) {
    dynamicCircles.push({
      id: id || "",
      x,
      z,
      r,
      minY: minY !== undefined ? minY : -1,
      maxY: maxY !== undefined ? maxY : 4,
      kind: kind || "car",
      enabled: true,
    });
  }

  function updateCircle(id, x, z, enabled) {
    for (let i = 0; i < dynamicCircles.length; i++) {
      if (dynamicCircles[i].id === id) {
        dynamicCircles[i].x = x;
        dynamicCircles[i].z = z;
        if (enabled !== undefined) dynamicCircles[i].enabled = enabled;
        return;
      }
    }
  }

  /**
   * Push an XZ circle entity out of all overlapping solid AABBs and dynamic circles.
   * Performs two solver passes so corners and tight doorways glide smoothly without jitter or tunneling!
   */
  function resolve(pos, radius, entityHeight, opts) {
    const h = entityHeight || 2.0;
    const ey0 = (pos.y || 0) + 0.15;
    const ey1 = (pos.y || 0) + h;
    const ignoreDoorId = opts && opts.ignoreDoorId;
    const ignoreVehicleId = opts && opts.ignoreVehicleId;
    const ignoreTowerWalls = opts && opts.ignoreTowerWalls;
    const maxCity = 112; // includes multiplayer player-plot district

    let hit = false;

    for (let pass = 0; pass < 2; pass++) {
      // Static AABBs (buildings, walls, closed doors, machines, furniture)
      for (let i = 0; i < staticBoxes.length; i++) {
        const b = staticBoxes[i];
        if (!b.enabled) continue;
        if (ignoreDoorId && b.id === ignoreDoorId) continue;
        if (ignoreTowerWalls && b.kind === "tower") continue;
        if (ey1 <= b.minY || ey0 >= b.maxY) continue;

        const closestX = Math.max(b.minX, Math.min(pos.x, b.maxX));
        const closestZ = Math.max(b.minZ, Math.min(pos.z, b.maxZ));
        const dx = pos.x - closestX;
        const dz = pos.z - closestZ;
        const distSq = dx * dx + dz * dz;

        if (distSq < radius * radius) {
          hit = true;
          if (distSq > 0.00001) {
            const dist = Math.sqrt(distSq);
            const push = radius - dist;
            pos.x += (dx / dist) * push;
            pos.z += (dz / dist) * push;
          } else {
            // Entity center is strictly inside box: push out along shallowest axis
            const left = Math.abs(pos.x - b.minX);
            const right = Math.abs(b.maxX - pos.x);
            const back = Math.abs(pos.z - b.minZ);
            const front = Math.abs(b.maxZ - pos.z);
            const m = Math.min(left, right, back, front);
            if (m === left) pos.x = b.minX - radius;
            else if (m === right) pos.x = b.maxX + radius;
            else if (m === back) pos.z = b.minZ - radius;
            else pos.z = b.maxZ + radius;
          }
        }
      }

      // Dynamic circles (moving traffic cars, parked bike/car, fountain)
      for (let i = 0; i < dynamicCircles.length; i++) {
        const c = dynamicCircles[i];
        if (!c.enabled) continue;
        if (ignoreVehicleId && c.id === ignoreVehicleId) continue;
        if (ey1 <= c.minY || ey0 >= c.maxY) continue;

        const dx = pos.x - c.x;
        const dz = pos.z - c.z;
        const minD = radius + c.r;
        const distSq = dx * dx + dz * dz;
        if (distSq < minD * minD) {
          hit = true;
          if (distSq > 0.00001) {
            const dist = Math.sqrt(distSq);
            const push = minD - dist;
            pos.x += (dx / dist) * push;
            pos.z += (dz / dist) * push;
          } else {
            pos.x += minD;
          }
        }
      }

      // City boundary clamp
      if (pos.x < -maxCity) { pos.x = -maxCity; hit = true; }
      if (pos.x > maxCity) { pos.x = maxCity; hit = true; }
      if (pos.z < -maxCity) { pos.z = -maxCity; hit = true; }
      if (pos.z > maxCity) { pos.z = maxCity; hit = true; }
    }
    return hit;
  }

  return {
    clearAll,
    clearKind,
    clearDynamicKind,
    removeByIdPrefix,
    setBoxEnabled,
    addBox,
    addCircle,
    updateCircle,
    setDoorOpen,
    resolve,
    countStatic: () => staticBoxes.length,
    countDynamic: () => dynamicCircles.length,
  };
})();
