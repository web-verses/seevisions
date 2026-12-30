/* ==========================================================================
   CORELITE 3D DRIVE — RIDESHARE CHAUFFEUR AI VEHICLE
   - Ordered from the 3D Phone RideShare App to any city POI destination.
   - Drives along the city GPS road network (`solveGpsRoute`) to pick up the
     player at the nearest curb, waits for boarding [E], chauffeurs player
     (and Iris in Story Mode) to the destination curb, and lets them out.
   ========================================================================== */

import { getQualityProfile } from './DrivePerfOptimizer.js?v=2';

export function computeRideShareFare(distMeters) {
  const km = Math.max(0.1, Number(distMeters || 0) / 1000);
  return Math.max(8, Math.min(36, Math.round(7 + km * 22)));
}

function createRideSignTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#071c22';
    ctx.fillRect(0, 0, 256, 64);
    ctx.strokeStyle = '#4be8ff';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 248, 56);
    ctx.fillStyle = '#5effd2';
    ctx.font = '900 34px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('CORELITE RIDE', 128, 33);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class DriveRideShareController {
  constructor(THREE) {
    this.THREE = THREE;
    this.state = 'idle'; // 'idle' | 'enroute_pickup' | 'waiting_pickup' | 'enroute_dest' | 'departing'
    this.destination = null;
    this.fare = 12;
    this.driverName = 'Devon · Midnight Lux';
    this.group = null;
    this.signMat = null;
    this.tailMat = null;
    this.wheels = [];
    this.ownedGeos = [];
    this.ownedMats = [];
    this.ownedTexs = [];

    this.x = 0;
    this.y = 0;
    this.z = 0;
    this.yaw = 0;
    this.speed = 0;
    this.route = [];
    this.routeIdx = 0;
    this.pickupTarget = null;
    this.dropoffTarget = null;
    this.waitTimer = 0;
    this.fareCharged = false;
  }

  getSnapshot(playerX = 0, playerZ = 0) {
    const distToPlayer = this.state !== 'idle' ? Math.hypot(this.x - playerX, this.z - playerZ) : 0;
    const distToDest = (this.state === 'enroute_dest' && this.dropoffTarget)
      ? Math.hypot(this.dropoffTarget.x - this.x, this.dropoffTarget.z - this.z)
      : 0;
    return {
      state: this.state,
      destination: this.destination,
      fare: this.fare,
      driverName: this.driverName,
      distToPlayer: Math.round(distToPlayer),
      distToDest: Math.round(distToDest),
      canBoard: this.state === 'waiting_pickup' && distToPlayer <= 9.5,
      isRiding: this.state === 'enroute_dest'
    };
  }

  _ensureMesh(scene, sharedShadow) {
    if (this.group) return;
    const THREE = this.THREE;
    const grp = new THREE.Group();
    grp.name = 'RideShareChauffeurCar';

    const liteMat = Boolean(getQualityProfile()?.useLiteMaterials);
    const bodyMat = liteMat
      ? new THREE.MeshStandardMaterial({
          color: 0x0e1422,
          roughness: 0.18,
          metalness: 0.72,
          envMapIntensity: 1.5
        })
      : new THREE.MeshPhysicalMaterial({
          color: 0x0e1422,
          roughness: 0.18,
          metalness: 0.68,
          clearcoat: 0.95,
          envMapIntensity: 1.65
        });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x38f2d4, emissive: 0x16a89c, emissiveIntensity: 0.8 });
    const glassMat = liteMat
      ? new THREE.MeshStandardMaterial({ color: 0x0a0e1a, roughness: 0.10, metalness: 0.32 })
      : new THREE.MeshPhysicalMaterial({ color: 0x0a0e1a, roughness: 0.08, metalness: 0.2, clearcoat: 1.0 });
    const headMat = new THREE.MeshStandardMaterial({ color: 0xfff3d4, emissive: 0xffefc4, emissiveIntensity: 1.4 });
    const tailMat = new THREE.MeshStandardMaterial({ color: 0xff2845, emissive: 0xff223d, emissiveIntensity: 1.25 });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x101218, roughness: 0.82 });
    const signTex = createRideSignTexture(THREE);
    const signMat = new THREE.MeshBasicMaterial({ map: signTex });
    this.signMat = signMat;
    this.tailMat = tailMat;

    const prof = new THREE.Shape();
    prof.moveTo(-2.12, 0.24);
    prof.lineTo(-2.16, 0.64);
    prof.lineTo(-1.12, 0.82);
    prof.lineTo(-0.44, 1.26);
    prof.lineTo(0.88, 1.26);
    prof.lineTo(1.56, 0.84);
    prof.lineTo(2.14, 0.78);
    prof.lineTo(2.16, 0.24);
    prof.closePath();

    const bodyGeo = new THREE.ExtrudeGeometry(prof, { depth: 1.78, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.06, bevelSegments: 2 });
    bodyGeo.center();
    bodyGeo.rotateY(-Math.PI / 2);

    const chassis = new THREE.Mesh(bodyGeo, bodyMat);
    chassis.position.y = 0.72;
    grp.add(chassis);

    const cabinGeo = new THREE.BoxGeometry(1.52, 0.38, 1.76);
    const cabin = new THREE.Mesh(cabinGeo, glassMat);
    cabin.position.set(0, 1.08, 0.1);
    grp.add(cabin);

    // Glowing roof RideShare topper
    const topperGeo = new THREE.BoxGeometry(0.76, 0.18, 0.26);
    const topper = new THREE.Mesh(topperGeo, signMat);
    topper.position.set(0, 1.38, 0.08);
    grp.add(topper);

    const stripGeo = new THREE.BoxGeometry(1.82, 0.04, 3.6);
    const strip = new THREE.Mesh(stripGeo, trimMat);
    strip.position.set(0, 0.28, 0);
    grp.add(strip);

    const wheelGeo = new THREE.CylinderGeometry(0.33, 0.33, 0.25, 16);
    wheelGeo.rotateZ(Math.PI / 2);
    this.wheels = [];
    [[-0.89, -1.28], [0.89, -1.28], [-0.89, 1.28], [0.89, 1.28]].forEach(([wx, wz]) => {
      const w = new THREE.Mesh(wheelGeo, tireMat);
      w.position.set(wx, 0.33, wz);
      grp.add(w);
      this.wheels.push(w);
    });

    const lampGeo = new THREE.BoxGeometry(0.42, 0.13, 0.08);
    [-0.64, 0.64].forEach((lx) => {
      const fl = new THREE.Mesh(lampGeo, headMat);
      fl.position.set(lx, 0.58, -2.18);
      grp.add(fl);
      const rl = new THREE.Mesh(lampGeo, tailMat);
      rl.position.set(lx, 0.6, 2.18);
      grp.add(rl);
    });

    if (sharedShadow) {
      const shadow = new THREE.Mesh(sharedShadow.geo, sharedShadow.mat);
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.y = 0.025;
      grp.add(shadow);
    }

    this.ownedGeos.push(bodyGeo, cabinGeo, topperGeo, stripGeo, wheelGeo, lampGeo);
    this.ownedMats.push(bodyMat, trimMat, glassMat, headMat, tailMat, tireMat, signMat);
    this.ownedTexs.push(signTex);
    this.group = grp;
    scene.add(grp);
  }

  requestRide(destinationPoi, host) {
    if (!destinationPoi || !host || !host.scene) return { ok: false, message: 'No destination chosen.' };
    if (host.raceState && host.raceState !== 'idle' && host.raceState !== 'lobby') {
      return { ok: false, message: 'Finish or exit current race first.' };
    }

    const px = host.isOnFoot ? host.playerX : host.carX;
    const pz = host.isOnFoot ? host.playerZ : host.carZ;
    const tripDist = Math.hypot(destinationPoi.x - px, destinationPoi.z - pz);
    if (tripDist < 12) {
      return { ok: false, message: 'You are already right next to that destination!' };
    }

    const fare = computeRideShareFare(tripDist);
    if ((host.cash || 0) + 0.001 < fare) {
      return { ok: false, message: `Need ${host.formatCurrency(fare)} cash for this RideShare.` };
    }

    this._ensureMesh(host.scene, host.getTrafficContactShadowAssets?.());
    this.group.visible = true;

    // Pick pickup curb point projected onto nearest GPS road segment
    const pickupProj = host.projectPointToGpsSegment?.(px, pz);
    const destProj = host.projectPointToGpsSegment?.(destinationPoi.x, destinationPoi.z);
    const pickupPt = pickupProj ? { x: pickupProj.x, z: pickupProj.z } : { x: px, z: pz };
    const dropoffPt = destProj ? { x: destProj.x, z: destProj.z } : { x: destinationPoi.x, z: destinationPoi.z };

    // Spawn RideShare car ~38-75m away on a nearby GPS node so it arrives reliably fast
    const nodes = host.gpsNodes || [];
    let spawnNode = null;
    let bestScore = Infinity;
    for (let i = 0; i < nodes.length; i += 1) {
      const d = Math.hypot(nodes[i].x - pickupPt.x, nodes[i].z - pickupPt.z);
      if (d >= 34 && d <= 88) {
        const diff = Math.abs(d - 52);
        if (diff < bestScore) {
          bestScore = diff;
          spawnNode = nodes[i];
        }
      }
    }
    if (!spawnNode) {
      spawnNode = { x: pickupPt.x, z: pickupPt.z - 42 };
    }

    this.x = spawnNode.x;
    this.z = spawnNode.z;
    this.y = host.sampleElevationAt?.(this.x, this.z, 0) ?? 0;
    const rawRoute = host.solveGpsRoute?.(this.x, this.z, pickupPt.x, pickupPt.z) || [];
    this.route = rawRoute.length >= 2 ? rawRoute : [{ x: this.x, z: this.z }, pickupPt];
    this.routeIdx = 1;
    if (this.route.length >= 2) {
      this.yaw = Math.atan2(-(this.route[1].x - this.x), -(this.route[1].z - this.z));
    }

    this.destination = { ...destinationPoi };
    this.pickupTarget = pickupPt;
    this.dropoffTarget = dropoffPt;
    this.fare = fare;
    this.fareCharged = false;
    this.speed = 11;
    this.waitTimer = 0;
    this.routeTimer = 0;
    this.state = 'enroute_pickup';

    this.group.position.set(this.x, this.y, this.z);
    this.group.rotation.set(0, this.yaw, 0);
    host.phoneSystem?.markDirty();
    return { ok: true, fare };
  }

  boardRide(host) {
    if (this.state !== 'waiting_pickup' || !host) return false;
    const px = host.isOnFoot ? host.playerX : host.carX;
    const pz = host.isOnFoot ? host.playerZ : host.carZ;
    if (Math.hypot(this.x - px, this.z - pz) > 10.5) return false;

    if (!this.fareCharged) {
      if ((host.cash || 0) + 0.001 < this.fare) {
        if (host.statusBadgeEl) {
          host.statusBadgeEl.textContent = `Not enough cash for RideShare (${host.formatCurrency(this.fare)}).`;
        }
        return false;
      }
      this.fareCharged = true;
      host.saveWalletCash?.(host.cash - this.fare, true);
      host.recordWalletTransaction?.(`RideShare · ${this.destination?.label || 'Trip'}`, -this.fare);
      host.updateFuelAndStatusUI?.();
    }

    if (host.isPhoneOpen) host.closePhone?.();
    if (!host.isOnFoot) {
      host.exitCarToFoot?.();
    }
    host.resetInputs?.();

    const dest = this.dropoffTarget || this.destination;
    this.route = host.solveGpsRoute?.(this.x, this.z, dest.x, dest.z) || [{ x: this.x, z: this.z }, dest];
    this.routeIdx = 1;
    this.speed = 4;
    this.state = 'enroute_dest';
    host.setPlayerWaypoint?.(this.destination);
    if (host.statusBadgeEl) {
      host.statusBadgeEl.textContent = `Riding in RideShare to ${this.destination?.label || 'Destination'} · Press [G] to step out early.`;
    }
    host.phoneSystem?.markDirty();
    return true;
  }

  exitRideEarly(host) {
    if (this.state !== 'enroute_dest') return false;
    this._dropOffPlayer(host, false);
    return true;
  }

  cancelRide(host) {
    if (this.state === 'idle') return;
    if (this.state === 'enroute_dest') {
      this._dropOffPlayer(host, false);
      return;
    }
    this.state = 'idle';
    if (this.group) this.group.visible = false;
    host?.phoneSystem?.markDirty();
  }

  _dropOffPlayer(host, arrivedAtDest = true) {
    if (host) {
      const rightX = Math.cos(this.yaw);
      const rightZ = -Math.sin(this.yaw);
      let dropX = this.x + rightX * 2.25;
      let dropZ = this.z + rightZ * 2.25;
      const dropY = host.sampleElevationAt?.(dropX, dropZ, this.y) ?? this.y;
      host.playerX = dropX;
      host.playerZ = dropZ;
      host.playerY = dropY;
      host.playerYaw = this.yaw;
      host.footSpeed = 0;
      host.footVelX = 0;
      host.footVelZ = 0;
      if (arrivedAtDest) {
        host.clearPlayerWaypoint?.();
      }
      if (host.statusBadgeEl) {
        host.statusBadgeEl.textContent = arrivedAtDest
          ? `Arrived at ${this.destination?.label || 'your destination'}! Thanks for riding CoreLite RideShare.`
          : 'Stepped out of RideShare sedan.';
      }
    }
    this.state = 'departing';
    this.waitTimer = 5.5;
    host?.phoneSystem?.markDirty();
  }

  update(dt, host) {
    if (this.state === 'idle' || !this.group) return;

    if (this.state === 'waiting_pickup') {
      this.waitTimer += dt;
      if (this.tailMat) this.tailMat.emissiveIntensity = 2.1;
      // Gentle flash on roof sign while waiting at curb
      if (this.signMat) {
        const pulse = 0.78 + 0.22 * Math.sin(this.waitTimer * 6.0);
        this.signMat.color.setRGB(pulse, 1, pulse);
      }
      return;
    }

    if (this.state === 'departing') {
      this.waitTimer -= dt;
      this.speed = Math.min(18, this.speed + 9 * dt);
      const fwdX = -Math.sin(this.yaw);
      const fwdZ = -Math.cos(this.yaw);
      this.x += fwdX * this.speed * dt;
      this.z += fwdZ * this.speed * dt;
      this.y = host?.sampleElevationAt?.(this.x, this.z, this.y) ?? 0;
      this.group.position.set(this.x, this.y, this.z);
      this.wheels.forEach((w) => { w.rotation.x -= (this.speed * dt) / 0.33; });
      if (this.waitTimer <= 0) {
        this.state = 'idle';
        this.group.visible = false;
      }
      return;
    }

    // Follow GPS waypoint route (`enroute_pickup` or `enroute_dest`)
    this.routeTimer = (this.routeTimer || 0) + dt;
    if (this.state === 'enroute_pickup' && this.routeTimer > 20.0 && this.pickupTarget) {
      this.x = this.pickupTarget.x;
      this.z = this.pickupTarget.z;
      this.routeIdx = this.route.length;
    }

    const wp = this.route[this.routeIdx];
    if (!wp) {
      if (this.state === 'enroute_pickup') {
        this.speed = 0;
        this.routeTimer = 0;
        this.state = 'waiting_pickup';
        this.waitTimer = 0;
        if (host?.statusBadgeEl) {
          host.statusBadgeEl.textContent = 'Your RideShare driver has arrived! Walk up & press [E] to board.';
        }
        host?.showPickupToast?.('RideShare arrived outside! Press [E] to board.', 'info');
        host?.phoneSystem?.markDirty();
      } else if (this.state === 'enroute_dest') {
        this.speed = 0;
        this.routeTimer = 0;
        this._dropOffPlayer(host, true);
      }
      return;
    }

    const dx = wp.x - this.x;
    const dz = wp.z - this.z;
    const distToWp = Math.hypot(dx, dz);
    const isFinalWp = this.routeIdx >= this.route.length - 1;
    const arriveTol = isFinalWp ? 4.8 : 5.6;

    if (distToWp <= arriveTol) {
      this.routeIdx += 1;
      return;
    }

    const desiredYaw = Math.atan2(-dx, -dz);
    let yawDiff = desiredYaw - this.yaw;
    yawDiff = Math.atan2(Math.sin(yawDiff), Math.cos(yawDiff));
    const maxTurn = 3.8 * dt;
    this.yaw += Math.max(-maxTurn, Math.min(maxTurn, yawDiff));

    const cruiseMax = this.state === 'enroute_dest' ? 22.0 : 18.5;
    let targetSpeed = cruiseMax;
    if (isFinalWp && distToWp < 20) {
      targetSpeed = Math.max(3.8, (distToWp / 20) * cruiseMax);
    }
    if (Math.abs(yawDiff) > 0.35) {
      targetSpeed = Math.min(targetSpeed, Math.max(3.0, 12.0 * (1 - Math.min(0.8, Math.abs(yawDiff) / Math.PI))));
    }

    this.speed += (targetSpeed - this.speed) * Math.min(1, 5.0 * dt);
    const fwdX = -Math.sin(this.yaw);
    const fwdZ = -Math.cos(this.yaw);
    this.x += fwdX * this.speed * dt;
    this.z += fwdZ * this.speed * dt;
    this.y = host?.sampleElevationAt?.(this.x, this.z, this.y) ?? 0;

    this.group.position.set(this.x, this.y, this.z);
    this.group.rotation.order = 'YXZ';
    this.group.rotation.y = this.yaw;
    this.wheels.forEach((w) => { w.rotation.x -= (this.speed * dt) / 0.33; });

    if (this.tailMat) {
      this.tailMat.emissiveIntensity = targetSpeed < this.speed - 1.5 ? 2.3 : 1.25;
    }

    // Carry player (and Iris seamlessly follows playerX/Z) while riding inside sedan
    if (this.state === 'enroute_dest' && host) {
      host.playerX = this.x;
      host.playerY = this.y + 0.12;
      host.playerZ = this.z;
      host.playerYaw = this.yaw;
      host.footSpeed = 0;
    }
  }

  dispose() {
    this.state = 'idle';
    if (this.group?.parent) {
      this.group.parent.remove(this.group);
    }
    this.ownedGeos.forEach((g) => g?.dispose?.());
    this.ownedMats.forEach((m) => m?.dispose?.());
    this.ownedTexs.forEach((t) => t?.dispose?.());
    this.ownedGeos = [];
    this.ownedMats = [];
    this.ownedTexs = [];
    this.group = null;
  }
}
