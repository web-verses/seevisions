/* ==========================================================================
   CORELITE 3D DRIVE — POLICE PATROL TRAFFIC, PEEL-OUT CHASE AI & 6-STAR HEAT
   - Police cruisers blend seamlessly into normal city & highway traffic at 0 heat.
   - When heat >= 1 star (up to 6 stars), nearby patrol cruisers peel out of
     traffic lanes, ignite flashing red/blue lightbars & siren audio, and chase
     the player around city building colliders.
   - Clean public API (`addHeatPoints`, `setHeatStars`, `clearHeat`) ready for
     future crime actions, plus Precinct Bail & cooldown evasion mechanics.
   ========================================================================== */

export const HEAT_MAX_STARS = 6;

function createPoliceDecalTex(THREE) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 256, 64);
    ctx.fillStyle = '#0e131e';
    ctx.font = '900 38px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('METRO PD', 128, 34);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function getPoliceTrafficSpawnSpecs() {
  return [
    { routeType: 'linear', axis: 'z', laneCoord: -5.5, pos: -132, dir: 1, speed: 16.0, roadHalfW: 7.4, isPolice: true },
    { routeType: 'linear', axis: 'x', laneCoord: 4.0, pos: 48, dir: 1, speed: 15.5, roadHalfW: 7.4, isPolice: true },
    { routeType: 'linear', axis: 'z', laneCoord: 96.5, pos: 64, dir: 1, speed: 17.5, roadHalfW: 6.3, isPolice: true },
    { routeType: 'curve', curveId: 'ocean_drive', sFrac: 0.48, dir: 1, laneOffset: 3.5, speed: 18.0, roadHalfW: 6.4, isPolice: true },
    { routeType: 'curve', curveId: 'country_highway_loop', sFrac: 0.54, dir: 1, laneOffset: 5.2, speed: 24.5, roadHalfW: 8.6, isPolice: true }
  ];
}

export function buildPoliceCruiserGroup(THREE, assets) {
  const {
    trafficBodyGeo,
    chassisGeo,
    cabinGeo,
    headLampGeo,
    rearLampGeo,
    wheelGeo,
    glassMat,
    headMat,
    tailIdleMat,
    tireMat,
    sharedShadow,
    isSoftwareGl
  } = assets;

  const grp = new THREE.Group();
  grp.name = 'PolicePatrolCruiser';

  const blackMat = new THREE.MeshPhysicalMaterial({
    color: 0x0c101b,
    roughness: 0.22,
    metalness: 0.62,
    clearcoat: 0.9,
    envMapIntensity: 1.5
  });
  const doorWhiteMat = new THREE.MeshPhysicalMaterial({
    color: 0xeff3fb,
    roughness: 0.26,
    metalness: 0.35,
    clearcoat: 0.85,
    envMapIntensity: 1.35
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xc8d2e2,
    roughness: 0.22,
    metalness: 0.9
  });

  const chassis = new THREE.Mesh(trafficBodyGeo || chassisGeo, blackMat);
  chassis.position.y = 0.72;
  chassis.receiveShadow = !isSoftwareGl;
  grp.add(chassis);

  // White cruiser side doors & roof cap
  const sideBand = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.56, 1.52), doorWhiteMat);
  sideBand.position.set(0, 0.68, 0.04);
  grp.add(sideBand);

  const roofCap = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.08, 1.32), doorWhiteMat);
  roofCap.position.set(0, 1.28, 0.12);
  grp.add(roofCap);

  const decalTex = createPoliceDecalTex(THREE);
  const decalMat = new THREE.MeshBasicMaterial({ map: decalTex, transparent: true });
  [-0.905, 0.905].forEach((sx) => {
    const badge = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 0.30), decalMat);
    badge.position.set(sx, 0.72, 0.04);
    badge.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
    grp.add(badge);
  });

  const cabin = new THREE.Mesh(cabinGeo, glassMat);
  cabin.position.set(0, 1.07, 0.1);
  cabin.receiveShadow = !isSoftwareGl;
  grp.add(cabin);

  // Front steel pushbar
  const pushBar = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.34, 0.16), chromeMat);
  pushBar.position.set(0, 0.48, -2.18);
  grp.add(pushBar);

  // Roof Red/Blue LED Lightbar
  const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.09, 0.24), blackMat);
  barBase.position.set(0, 1.36, 0.08);
  grp.add(barBase);

  const redLightMat = new THREE.MeshStandardMaterial({
    color: 0xff2238,
    emissive: 0xff1128,
    emissiveIntensity: 0.12,
    roughness: 0.18
  });
  const blueLightMat = new THREE.MeshStandardMaterial({
    color: 0x2482ff,
    emissive: 0x1e74ff,
    emissiveIntensity: 0.12,
    roughness: 0.18
  });
  const redPod = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.11, 0.22), redLightMat);
  redPod.position.set(-0.29, 1.38, 0.08);
  grp.add(redPod);
  const bluePod = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.11, 0.22), blueLightMat);
  bluePod.position.set(0.29, 1.38, 0.08);
  grp.add(bluePod);

  [[-0.86, -1.25], [0.86, -1.25], [-0.86, 1.25], [0.86, 1.25]].forEach(([wx, wz]) => {
    const w = new THREE.Mesh(wheelGeo, tireMat);
    w.position.set(wx, 0.32, wz);
    grp.add(w);
  });

  if (sharedShadow) {
    const shadow = new THREE.Mesh(sharedShadow.geo, sharedShadow.mat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.025;
    grp.add(shadow);
  }

  const tailMeshes = [];
  [-0.64, 0.64].forEach((lx) => {
    const frontLamp = new THREE.Mesh(headLampGeo, headMat);
    frontLamp.position.set(lx, 0.58, -2.12);
    grp.add(frontLamp);

    const rearLamp = new THREE.Mesh(rearLampGeo, tailIdleMat);
    rearLamp.position.set(lx, 0.6, 2.12);
    grp.add(rearLamp);
    tailMeshes.push(rearLamp);
  });

  return {
    group: grp,
    grp,
    tailMeshes,
    shadowMeshes: isSoftwareGl ? [] : [chassis, cabin],
    policeRedMat: redLightMat,
    policeBlueMat: blueLightMat
  };
}

export class DrivePoliceSystem {
  constructor() {
    this.heatStars = 0; // 0..6
    this.heatPoints = 0; // 0..600 (100 pts per star)
    this.lastCrimeAtMs = 0;
    this.evadeElapsed = 0;
    this.evadeDuration = 16;
    this.bustedTimer = 0;
    this.isEvading = false;
    this.flashClock = 0;
    this.sirenClock = 0;
    this.lastHudKey = '';
  }

  reset() {
    this.heatStars = 0;
    this.heatPoints = 0;
    this.lastCrimeAtMs = 0;
    this.evadeElapsed = 0;
    this.bustedTimer = 0;
    this.isEvading = false;
    this.lastHudKey = '';
  }

  setHeatStars(stars, reason = '') {
    const clamped = Math.max(0, Math.min(HEAT_MAX_STARS, Math.round(Number(stars) || 0)));
    this.heatStars = clamped;
    this.heatPoints = clamped * 100;
    this.evadeElapsed = 0;
    this.bustedTimer = 0;
    if (clamped > 0) {
      this.lastCrimeAtMs = performance.now();
      this.evadeDuration = 14 + clamped * 3.5;
    }
    return { heatStars: this.heatStars, reason };
  }

  addHeatPoints(points = 100, reason = '') {
    const add = Math.max(0, Number(points) || 0);
    if (add <= 0) return this.heatStars;
    this.heatPoints = Math.min(600, this.heatPoints + add);
    const nextStars = Math.max(1, Math.min(HEAT_MAX_STARS, Math.ceil(this.heatPoints / 100)));
    this.heatStars = Math.max(this.heatStars, nextStars);
    this.lastCrimeAtMs = performance.now();
    this.evadeElapsed = 0;
    this.evadeDuration = 14 + this.heatStars * 3.5;
    void reason;
    return this.heatStars;
  }

  clearHeat() {
    this.reset();
  }

  _snapCruiserBackToTraffic(tc, host) {
    tc.copState = 'patrol';
    tc.chaseSpeed = 0;
    tc.chaseSteerYaw = 0;
    tc.hitTimer = 0;
    if (tc.policeRedMat) tc.policeRedMat.emissiveIntensity = 0.12;
    if (tc.policeBlueMat) tc.policeBlueMat.emissiveIntensity = 0.12;

    if (tc.routeType === 'curve' && tc.curveRef) {
      // Find nearest s on curve
      const len = tc.curveLength || 1;
      let bestS = tc.s || 0;
      let bestD2 = Infinity;
      const steps = 40;
      for (let k = 0; k < steps; k += 1) {
        const sCand = (k / steps) * len;
        const pt = tc.curveRef.getPointAt(k / steps);
        const d2 = (pt.x - tc.x) ** 2 + (pt.z - tc.z) ** 2;
        if (d2 < bestD2) {
          bestD2 = d2;
          bestS = sCand;
        }
      }
      tc.s = bestS;
      tc.currentSpeed = tc.cruiseSpeed;
      host.computeTrafficPose?.(tc);
      tc.mesh?.position.set(tc.x, tc.y || 0, tc.z);
    } else {
      tc.axis = tc.axis || 'z';
      tc.pos = Math.max(-190, Math.min(190, tc.axis === 'z' ? tc.z : tc.x));
      tc.currentSpeed = tc.cruiseSpeed;
      host.computeTrafficPose?.(tc);
      tc.mesh?.position.set(tc.x, tc.y || 0, tc.z);
    }
  }

  _stepChasingCruiser(tc, dt, host, allCops) {
    const targetX = host.isOnFoot ? host.playerX : host.carX;
    const targetZ = host.isOnFoot ? host.playerZ : host.carZ;
    const targetY = host.isOnFoot ? host.playerY : host.carY;
    const tgtFwdX = host.isOnFoot ? -Math.sin(host.playerYaw) : -Math.sin(host.carYaw);
    const tgtFwdZ = host.isOnFoot ? -Math.cos(host.playerYaw) : -Math.cos(host.carYaw);
    const tgtSpeed = host.isOnFoot ? host.footSpeed : Math.abs(host.forwardSpeed);

    const dxRaw = targetX - tc.x;
    const dzRaw = targetZ - tc.z;
    const dist = Math.hypot(dxRaw, dzRaw) || 0.001;

    // Lead intercept slightly ahead of player if player is moving fast
    const leadDist = dist > 18 ? Math.min(14, tgtSpeed * 0.45) : 0;
    const aimX = targetX + tgtFwdX * leadDist;
    const aimZ = targetZ + tgtFwdZ * leadDist;

    let steerX = (aimX - tc.x) / (Math.hypot(aimX - tc.x, aimZ - tc.z) || 1);
    let steerZ = (aimZ - tc.z) / (Math.hypot(aimX - tc.x, aimZ - tc.z) || 1);

    // Avoid bunching up onto fellow chasing cops
    for (let k = 0; k < allCops.length; k += 1) {
      const other = allCops[k];
      if (!other || other === tc) continue;
      const odx = tc.x - other.x;
      const odz = tc.z - other.z;
      const dSq = odx * odx + odz * odz;
      if (dSq > 0.01 && dSq < 42) {
        const od = Math.sqrt(dSq);
        const w = ((6.5 - od) / 6.5) * 1.35;
        steerX += (odx / od) * w;
        steerZ += (odz / od) * w;
      }
    }

    // Repel gently from nearby city building colliders so cruisers flow down roads cleanly
    const boxes = host.getNearbyCityColliders?.(tc.x, tc.z, 3.6) || [];
    for (let bi = 0; bi < boxes.length; bi += 1) {
      const b = boxes[bi];
      if ((tc.y || 0) + 1.8 < b.minY || (tc.y || 0) - 0.5 > b.maxY) continue;
      const cx = Math.max(b.minX, Math.min(b.maxX, tc.x));
      const cz = Math.max(b.minZ, Math.min(b.maxZ, tc.z));
      const bx = tc.x - cx;
      const bz = tc.z - cz;
      const bdSq = bx * bx + bz * bz;
      if (bdSq < 11.5 && bdSq > 0.0001) {
        const bd = Math.sqrt(bdSq);
        const force = ((3.4 - bd) / 3.4) * 2.1;
        steerX += (bx / bd) * force;
        steerZ += (bz / bd) * force;
      }
    }

    const desiredYaw = Math.atan2(-steerX, -steerZ);
    let yawDiff = desiredYaw - tc.yaw;
    yawDiff = Math.atan2(Math.sin(yawDiff), Math.cos(yawDiff));
    const maxTurnRate = (2.15 + Math.min(1.1, this.heatStars * 0.16)) * dt;
    tc.yaw += Math.max(-maxTurnRate, Math.min(maxTurnRate, yawDiff));

    tc.fwdX = -Math.sin(tc.yaw);
    tc.fwdZ = -Math.cos(tc.yaw);

    // Speed scales smoothly with heat stars (1 star ~26 m/s up to 6 stars ~43 m/s)
    const maxChaseSpeed = 24.5 + this.heatStars * 3.1;
    let goalSpeed = dist < 6.2 ? Math.max(3.5, tgtSpeed * 0.85) : maxChaseSpeed;
    if (Math.abs(yawDiff) > 0.72) goalSpeed *= 0.62;
    if ((tc.hitTimer || 0) > 0.3) goalSpeed = 2.0;

    tc.currentSpeed = (tc.currentSpeed || 0) + (goalSpeed - (tc.currentSpeed || 0)) * Math.min(1, 3.8 * dt);
    tc.speed = tc.currentSpeed;

    let nx = tc.x + tc.fwdX * tc.currentSpeed * dt;
    let nz = tc.z + tc.fwdZ * tc.currentSpeed * dt;

    // Solid pushout against city walls
    const hitBoxes = host.getNearbyCityColliders?.(nx, nz, 1.5) || [];
    for (let bi = 0; bi < hitBoxes.length; bi += 1) {
      const b = hitBoxes[bi];
      if ((tc.y || 0) + 1.8 < b.minY || (tc.y || 0) - 0.5 > b.maxY) continue;
      const cx = Math.max(b.minX, Math.min(b.maxX, nx));
      const cz = Math.max(b.minZ, Math.min(b.maxZ, nz));
      const dx = nx - cx;
      const dz = nz - cz;
      const dSq = dx * dx + dz * dz;
      const rad = 1.45;
      if (dSq < rad * rad && dSq > 0.0001) {
        const d = Math.sqrt(dSq);
        const push = rad - d;
        nx += (dx / d) * push;
        nz += (dz / d) * push;
        tc.currentSpeed *= 0.78;
      }
    }

    tc.x = nx;
    tc.z = nz;
    tc.y = host.sampleElevationAt?.(nx, nz, targetY || 0) ?? 0;
    tc.mesh?.position.set(tc.x, tc.y, tc.z);
    if (tc.mesh) {
      tc.mesh.rotation.order = 'YXZ';
      tc.mesh.rotation.y = tc.yaw;
      tc.mesh.rotation.x = 0;
    }

    // Lightbar red/blue flash strobe
    const strobe = Math.sin(this.flashClock * 16 + (tc._strobeSeed || 0));
    if (tc.policeRedMat) tc.policeRedMat.emissiveIntensity = strobe > 0 ? 3.4 : 0.15;
    if (tc.policeBlueMat) tc.policeBlueMat.emissiveIntensity = strobe <= 0 ? 3.4 : 0.15;

    if (tc.tailMeshes && tc.tailIdleMat && tc.tailBrakeMat) {
      const braking = goalSpeed < tc.currentSpeed - 2.0;
      const nextMat = braking ? tc.tailBrakeMat : tc.tailIdleMat;
      for (let m = 0; m < tc.tailMeshes.length; m += 1) {
        tc.tailMeshes[m].material = nextMat;
      }
    }
  }

  _playSirenPulse(nearestDist, host) {
    if (!host?.isSoundEnabled?.()) return;
    const ctx = host.driveAudio?.ctx;
    if (!ctx) return;
    try {
      if (ctx.state === 'suspended') return;
      const now = ctx.currentTime;
      const gainScale = Math.max(0.015, Math.min(0.095, 0.11 * (1 - nearestDist / 135)));
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const hi = this.sirenClock % 2 === 0;
      osc.frequency.setValueAtTime(hi ? 740 : 960, now);
      osc.frequency.linearRampToValueAtTime(hi ? 980 : 690, now + 0.34);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(gainScale, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.38);
      this.sirenClock += 1;
    } catch (_err) {}
  }

  update(dt, host) {
    if (!host || !Array.isArray(host.trafficCars)) return;
    const cops = host.trafficCars.filter((tc) => tc && tc.isPolice);
    if (cops.length === 0) return;

    this.flashClock += dt;

    // During active racing / inside buildings / customs, keep police calm
    const chasePaused = Boolean(
      host.isInsideBuilding ||
      host.isInCustomsGarage ||
      (host.raceState && host.raceState !== 'idle' && host.raceState !== 'lobby')
    );

    if (this.heatStars <= 0 || chasePaused) {
      this.isEvading = false;
      this.bustedTimer = 0;
      for (let i = 0; i < cops.length; i += 1) {
        const c = cops[i];
        if (c.copState === 'chasing') {
          this._snapCruiserBackToTraffic(c, host);
        } else {
          if (c.policeRedMat) c.policeRedMat.emissiveIntensity = 0.12;
          if (c.policeBlueMat) c.policeBlueMat.emissiveIntensity = 0.12;
        }
      }
      return;
    }

    const px = host.isOnFoot ? host.playerX : host.carX;
    const pz = host.isOnFoot ? host.playerZ : host.carZ;

    // Sort police cruisers by proximity so nearest units peel out of traffic to chase
    const ranked = cops
      .map((c) => ({ c, d: Math.hypot(c.x - px, c.z - pz) }))
      .sort((a, b) => a.d - b.d);

    const maxDispatch = Math.min(cops.length, Math.max(1, this.heatStars));
    let nearestChaserDist = Infinity;

    for (let i = 0; i < ranked.length; i += 1) {
      const { c, d } = ranked[i];
      if (!c._strobeSeed) c._strobeSeed = (i + 1) * 1.37;
      if (i < maxDispatch) {
        if (c.copState !== 'chasing') {
          c.copState = 'chasing';
          // If cruiser is super far away (> 240m), relocate cleanly onto a nearby boulevard edge behind line-of-sight
          if (d > 240) {
            const ang = Math.random() * Math.PI * 2;
            const spawnR = 105 + Math.random() * 25;
            c.x = Math.max(-210, Math.min(210, px + Math.cos(ang) * spawnR));
            c.z = Math.max(-205, Math.min(205, pz + Math.sin(ang) * spawnR));
            c.yaw = Math.atan2(-(px - c.x), -(pz - c.z));
          }
        }
        this._stepChasingCruiser(c, dt, host, cops);
        const nowD = Math.hypot(c.x - px, c.z - pz);
        if (nowD < nearestChaserDist) nearestChaserDist = nowD;
      } else if (c.copState === 'chasing') {
        this._snapCruiserBackToTraffic(c, host);
      }
    }

    // Siren cadence when any chasing cop is nearby
    if (nearestChaserDist < 130) {
      if (!this._sirenTimer) this._sirenTimer = 0;
      this._sirenTimer -= dt;
      if (this._sirenTimer <= 0) {
        this._sirenTimer = 0.42;
        this._playSirenPulse(nearestChaserDist, host);
      }
    }

    // Evade / Cooldown when player shakes police line of sight (> 118m)
    if (nearestChaserDist > 118) {
      this.isEvading = true;
      this.evadeElapsed += dt;
      this.bustedTimer = Math.max(0, this.bustedTimer - dt * 2.0);
      if (this.evadeElapsed >= this.evadeDuration) {
        this.clearHeat();
        if (host.statusBadgeEl && !host.swapDrawerOpen) {
          host.statusBadgeEl.textContent = 'Police pursuit evaded — heat cleared.';
        }
        return;
      }
    } else {
      this.isEvading = false;
      this.evadeElapsed = Math.max(0, this.evadeElapsed - dt * 0.6);

      // Busted check if pinned close and stationary next to a chasing cruiser
      const spd = host.isOnFoot ? host.footSpeed : Math.abs(host.forwardSpeed);
      if (nearestChaserDist < 7.2 && spd < 1.9 && !host.inRideShare) {
        this.bustedTimer += dt;
        if (this.bustedTimer >= 3.8) {
          this.handlePlayerBusted(host);
        }
      } else {
        this.bustedTimer = Math.max(0, this.bustedTimer - dt * 1.5);
      }
    }
  }

  handlePlayerBusted(host) {
    const fine = Math.min(host.cash || 0, 50 * Math.max(1, this.heatStars));
    this.clearHeat();
    if (fine > 0.01 && typeof host.saveWalletCash === 'function') {
      host.saveWalletCash(host.cash - fine, true);
      host.recordWalletTransaction?.('Precinct Impound Fine', -fine);
    }
    host.forwardSpeed = 0;
    host.lateralSpeed = 0;
    // Place neatly outside Metro Police Precinct 04 curb
    if (host.isOnFoot) {
      host.playerX = 12;
      host.playerZ = 132;
      host.playerY = host.sampleElevationAt?.(12, 132, 0) ?? 0;
    } else {
      host.carX = 12;
      host.carZ = 132;
      host.carY = host.sampleElevationAt?.(12, 132, 0) ?? 0;
      host.carYaw = Math.PI;
      if (host.playerCar) {
        host.playerCar.position.set(host.carX, host.carY, host.carZ);
        host.playerCar.rotation.set(0, host.carYaw, 0);
      }
    }
    if (host.statusBadgeEl) {
      host.statusBadgeEl.textContent = fine > 0
        ? `Pulled over outside Precinct 04 (-${host.formatCurrency(fine)} citation).`
        : 'Pulled over outside Precinct 04 — heat cleared.';
    }
    host.updateFuelAndStatusUI?.();
  }
}
