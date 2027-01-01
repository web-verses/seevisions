/* ==========================================================================
   CORELITE 3D — COASTAL BRIDGE ROADS & STARLIGHT KEY (EAST ISLAND CITY)
   Builds:
     1. Three Coastal Causeway / Suspension / Arch Bridges over Biscayne Bay
        linking Mainland City (x = 148..222) to East Island (x = 445..825):
        - North Cable-Stayed Causeway (z = -195)
        - Midtown-Bay Bascule Drawbridge (z = -46 -> z = 0)
        - South Coastal Arch Bridge (z = +195)
     2. Complete Starlight Key Island road grid (Avenues x = 465, 565, 665, 765;
        Crosstown Streets z = -195, 0, +195), sidewalks, seawalls, streetlights,
        palms, crosswalks, stop bars, and reflector studs.
     3. Six distinct Island Districts:
        - Harbor Marina & Yacht Club (wooden slips, boats, Suncoast Oyster Bar)
        - Starlight Tech & Cyber Innovation District (diagrid towers, EV hub)
        - Coral Sands Casino & Resort Strip (Art Deco hotel, valet arch)
        - Tropical Botanical Conservatory (geodesic glass domes, palms, pond)
        - Intermodal Rail Freight Yard (gantry cranes, containers, sidings)
        - Little Havana Night Market & Art Row (colorful colonnades, festoons)
   ========================================================================== */

import { createCanvasTex, drawSignTexture } from './DriveArchitectureBuilder.js?v=6';
import { getQualityProfile } from './DrivePerfOptimizer.js?v=2';
import {
  buildWalkInShell,
  furnishInteriorByTheme,
  buildDetailedSkyscraperGroup,
  getSharedInteriorMats
} from './DriveWalkInBuilder.js';

export const EAST_ISLAND_MIN_X = 438.0;
export const EAST_ISLAND_MAX_X = 815.0;
export const EAST_ISLAND_MAX_Z = 216.0;

export const ISLAND_AVENUES = [
  { x: 465, w: 15, name: 'West Key Drive' },
  { x: 565, w: 14, name: 'Harborview Ave' },
  { x: 665, w: 15, name: 'Casino Row Blvd' },
  { x: 765, w: 15, name: 'Atlantic Promenade' }
];

export const ISLAND_STREETS = [
  { z: -195, w: 14, minX: 458, maxX: 774, name: 'North Causeway Blvd' },
  { z: 0, w: 16, minX: 458, maxX: 774, name: 'Starlight Central Ave' },
  { z: 195, w: 14, minX: 458, maxX: 774, name: 'South Shore Blvd' }
];

export function isOnEastIslandSurface(x, z, margin = 0) {
  return (
    x >= EAST_ISLAND_MIN_X - margin &&
    x <= EAST_ISLAND_MAX_X + margin &&
    Math.abs(z) <= EAST_ISLAND_MAX_Z + margin
  );
}

export function isOnEastIslandRoad(x, z, margin = 1.6) {
  for (let i = 0; i < ISLAND_AVENUES.length; i += 1) {
    const av = ISLAND_AVENUES[i];
    if (Math.abs(x - av.x) < av.w * 0.5 + margin && Math.abs(z) <= 206 + margin) return true;
  }
  for (let i = 0; i < ISLAND_STREETS.length; i += 1) {
    const st = ISLAND_STREETS[i];
    if (Math.abs(z - st.z) < st.w * 0.5 + margin && x >= st.minX - margin && x <= st.maxX + margin) return true;
  }
  // Island rail corridor right-of-way (x = 615)
  if (Math.abs(x - 615) < 5.2 + margin && Math.abs(z) <= 228) return true;
  return false;
}

export function getCoastalBridgeSpecs() {
  return [
    {
      id: 'coastal_north_bridge',
      label: 'NORTH BAY SUSPENSION BRIDGE',
      width: 14.5,
      segments: 140,
      style: 'suspension',
      pts: [
        [148, 0.0, -195],
        [192, 0.05, -195],
        [226, 2.2, -195],
        [278, 6.8, -195],
        [330, 8.2, -195],
        [382, 6.8, -195],
        [434, 2.2, -195],
        [465, 0.0, -195]
      ]
    },
    {
      id: 'coastal_midbay_bridge',
      label: 'MID-BAY BASCULE CAUSEWAY',
      width: 14.0,
      segments: 132,
      style: 'bascule',
      pts: [
        [208, 0.0, -44],
        [242, 1.25, -44],
        [288, 3.85, -44],
        [336, 5.20, -44],
        [384, 3.85, -44],
        [430, 1.25, -44],
        [465, 0.0, -44]
      ]
    },
    {
      id: 'coastal_south_bridge',
      label: 'SOUTH BAY ARCH CAUSEWAY',
      width: 14.5,
      segments: 140,
      style: 'arch',
      pts: [
        [148, 0.0, 195],
        [192, 0.05, 195],
        [226, 2.2, 195],
        [278, 6.4, 195],
        [330, 7.6, 195],
        [382, 6.4, 195],
        [434, 2.2, 195],
        [465, 0.0, 195]
      ]
    }
  ];
}

export function buildCoastalBridgeRoads(host, root, mats) {
  const THREE = host.THREE;
  if (!THREE || !root) return [];
  host.clearCityCollidersByTag?.('coastal_bridge_rail');

  const specs = getCoastalBridgeSpecs();
  const roadMat = mats.roadMat;
  const curbMat = mats.curbMat;
  const concreteMat = mats.landmarkAssets?.mats?.concreteWeatheredMat || curbMat;
  const steelMat = mats.landmarkAssets?.mats?.galvanizedSteelMat || mats.poleMat || new THREE.MeshStandardMaterial({ color: 0x3b485e, roughness: 0.42, metalness: 0.72 });
  const neonCyanMat = mats.neonCyanMat || new THREE.MeshStandardMaterial({ color: 0x52ecff, emissive: 0x2fd2ff, emissiveIntensity: 1.5, roughness: 0.25 });
  const neonPinkMat = mats.neonPinkMat || new THREE.MeshStandardMaterial({ color: 0xff4ad8, emissive: 0xff28c0, emissiveIntensity: 1.5, roughness: 0.25 });
  const bulbMat = host.cityStreetBulbMat || mats.lampGlowMat || new THREE.MeshStandardMaterial({ color: 0xffefd2, emissive: 0xffdf9e, emissiveIntensity: 2.0 });

  const builtCurves = [];

  specs.forEach((bSpec) => {
    const bCurve = new THREE.CatmullRomCurve3(
      bSpec.pts.map(([px, py, pz]) => new THREE.Vector3(px, py, pz)),
      false,
      'centripetal',
      0.32
    );

    const deckRibbon = new THREE.Mesh(
      host.createCurvedRoadRibbonGeo(bCurve, bSpec.width, bSpec.segments),
      roadMat
    );
    deckRibbon.position.y = 0.015;
    deckRibbon.receiveShadow = !host.isSoftwareGl;
    deckRibbon.userData = { editSlot: 'road', editTarget: 'asphalt' };
    root.add(deckRibbon);

    const deckCurb = new THREE.Mesh(
      host.createCurvedEmbankmentGeo(bCurve, bSpec.width, bSpec.segments, { isBridge: true }),
      curbMat
    );
    deckCurb.userData = { editSlot: 'road', editTarget: 'curb' };
    root.add(deckCurb);

    host.registerCurvedRoadCorridor(bSpec.id, bCurve, bSpec.width, false);
    const totalLen = bCurve.getLength();
    const bSamples = Math.max(84, Math.ceil(totalLen / 2.2));
    for (let i = 0; i <= bSamples; i += 1) {
      const u = i / bSamples;
      const bp = bCurve.getPointAt(u);
      host.highwayBridgeSamples.push({ x: bp.x, y: bp.y, z: bp.z, u, skipTerrainGrade: true });
    }

    // Visual marine piers, parapets, suspension cable towers / arches / bascule towers
    const grp = new THREE.Group();
    const halfW = bSpec.width * 0.5;
    const pierCount = 10;
    for (let i = 2; i < pierCount - 1; i += 1) {
      const u = i / pierCount;
      const pt = bCurve.getPointAt(u);
      if (pt.y < 1.2) continue;
      const tan = bCurve.getTangentAt(u);
      const yaw = Math.atan2(tan.x, tan.z);
      const rx = tan.z;
      const rz = -tan.x;
      const rLen = Math.hypot(rx, rz) || 1;
      const nx = rx / rLen;
      const nz = rz / rLen;
      const colH = pt.y + 1.8;
      [-1, 1].forEach((side) => {
        const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.86, colH, 10), concreteMat);
        pile.position.set(pt.x + side * nx * (halfW - 1.5), (pt.y - 1.8) * 0.5, pt.z + side * nz * (halfW - 1.5));
        grp.add(pile);
      });
      const cap = new THREE.Mesh(new THREE.BoxGeometry(bSpec.width - 0.6, 0.72, 2.0), concreteMat);
      cap.position.set(pt.x, pt.y - 0.45, pt.z);
      cap.rotation.y = yaw;
      grp.add(cap);
    }

    // Parapet guard walls & lamps along bridge sides
    const segs = 46;
    const startPt = bCurve.getPointAt(0);
    const endPt = bCurve.getPointAt(1);
    for (let s = 0; s < segs; s += 1) {
      const u0 = s / segs;
      const u1 = (s + 1) / segs;
      const p0 = bCurve.getPointAt(u0);
      const p1 = bCurve.getPointAt(u1);
      const midX = (p0.x + p1.x) * 0.5;
      const midY = (p0.y + p1.y) * 0.5;
      const midZ = (p0.z + p1.z) * 0.5;
      if (Math.hypot(midX - startPt.x, midZ - startPt.z) < 20.0) continue;
      if (Math.hypot(midX - endPt.x, midZ - endPt.z) < 16.0) continue;
      // Leave clean opening where open-water Bay Interchange skyway ramps peel off North/South bridges
      if (
        (bSpec.id === 'coastal_north_bridge' || bSpec.id === 'coastal_south_bridge') &&
        midX >= 286 && midX <= 334
      ) continue;

      const dx = p1.x - p0.x;
      const dz = p1.z - p0.z;
      const segLen = Math.hypot(dx, dz) || 1;
      const yaw = Math.atan2(dx, dz);
      const pitch = -Math.atan2(p1.y - p0.y, segLen);
      const rx = dz / segLen;
      const rz = -dx / segLen;

      [-1, 1].forEach((side) => {
        const wx = midX + side * rx * (halfW + 0.34);
        const wz = midZ + side * rz * (halfW + 0.34);
        const wall = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.92, segLen + 0.22), concreteMat);
        wall.position.set(wx, midY + 0.44, wz);
        wall.rotation.order = 'YXZ';
        wall.rotation.y = yaw;
        wall.rotation.x = pitch;
        grp.add(wall);

        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, segLen + 0.22), steelMat);
        rail.position.set(wx, midY + 1.02, wz);
        rail.rotation.order = 'YXZ';
        rail.rotation.y = yaw;
        rail.rotation.x = pitch;
        grp.add(rail);

        const subSteps = Math.max(2, Math.ceil(segLen / 2.2));
        for (let k = 0; k < subSteps; k += 1) {
          const f = (k + 0.5) / subSteps;
          const cx = p0.x + dx * f + side * rx * (halfW + 0.65);
          const cy = p0.y + (p1.y - p0.y) * f;
          const cz = p0.z + dz * f + side * rz * (halfW + 0.65);
          host.addCityCollider(cx - 0.36, cx + 0.36, cz - 0.36, cz + 0.36, cy + 0.05, cy + 2.4, 'coastal_bridge_rail');
        }
      });

      if (s % 5 === 2) {
        const lx = midX - rx * (halfW + 0.35);
        const lz = midZ - rz * (halfW + 0.35);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 5.8, 8), steelMat);
        pole.position.set(lx, midY + 2.9, lz);
        grp.add(pole);
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.14, 1.1), bulbMat);
        lamp.position.set(lx + rx * 1.1, midY + 5.75, lz + rz * 1.1);
        lamp.rotation.y = yaw + Math.PI * 0.5;
        grp.add(lamp);
      }
    }

    // Architectural Bridge Signature Superstructure
    if (bSpec.style === 'suspension') {
      [0.30, 0.76].forEach((tu) => {
        const pt = bCurve.getPointAt(tu);
        const tan = bCurve.getTangentAt(tu);
        const yaw = Math.atan2(tan.x, tan.z);
        const rx = tan.z;
        const rz = -tan.x;
        const rLen = Math.hypot(rx, rz) || 1;
        const nx = rx / rLen;
        const nz = rz / rLen;
        const towerH = 26.0;
        [-1, 1].forEach((side) => {
          const tx = pt.x + side * nx * (halfW + 0.85);
          const tz = pt.z + side * nz * (halfW + 0.85);
          const leg = new THREE.Mesh(new THREE.BoxGeometry(1.5, towerH, 1.8), steelMat);
          leg.position.set(tx, pt.y + towerH * 0.38, tz);
          leg.rotation.y = yaw;
          grp.add(leg);
          const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 1.4, 8), neonCyanMat);
          beacon.position.set(tx, pt.y + towerH * 0.88 + 0.7, tz);
          grp.add(beacon);
        });
        const portalBeam = new THREE.Mesh(new THREE.BoxGeometry(bSpec.width + 2.8, 1.4, 1.6), steelMat);
        portalBeam.position.set(pt.x, pt.y + 18.0, pt.z);
        portalBeam.rotation.y = yaw;
        grp.add(portalBeam);
        const neonBar = new THREE.Mesh(new THREE.BoxGeometry(bSpec.width + 2.4, 0.28, 1.72), neonPinkMat);
        neonBar.position.set(pt.x, pt.y + 18.0, pt.z);
        neonBar.rotation.y = yaw;
        grp.add(neonBar);

        // Fan stay cables forward and backward down to bridge edge (leaving center bay ramp opening clear)
        [-1, 1].forEach((side) => {
          const topX = pt.x + side * nx * (halfW + 0.85);
          const topY = pt.y + towerH * 0.82;
          const topZ = pt.z + side * nz * (halfW + 0.85);
          [-0.10, -0.06, 0.06, 0.10].forEach((du) => {
            const anchorU = Math.max(0.15, Math.min(0.85, tu + du));
            const ap = bCurve.getPointAt(anchorU);
            const at = bCurve.getTangentAt(anchorU);
            const arLen = Math.hypot(at.z, -at.x) || 1;
            const ax = ap.x + side * (at.z / arLen) * (halfW + 0.4);
            const ay = ap.y + 0.8;
            const az = ap.z + side * (-at.x / arLen) * (halfW + 0.4);
            const cLen = Math.hypot(ax - topX, ay - topY, az - topZ);
            const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, cLen, 5), steelMat);
            cable.position.set((ax + topX) * 0.5, (ay + topY) * 0.5, (az + topZ) * 0.5);
            cable.quaternion.setFromUnitVectors(
              new THREE.Vector3(0, 1, 0),
              new THREE.Vector3(ax - topX, ay - topY, az - topZ).normalize()
            );
            grp.add(cable);
          });
        });
      });
    } else if (bSpec.style === 'bascule') {
      // Twin Bascule Drawbridge Control Houses flanking mid-channel
      const pt = bCurve.getPointAt(0.5);
      const tan = bCurve.getTangentAt(0.5);
      const yaw = Math.atan2(tan.x, tan.z);
      const rLen = Math.hypot(tan.z, -tan.x) || 1;
      const nx = tan.z / rLen;
      const nz = -tan.x / rLen;
      [-1, 1].forEach((side) => {
        const house = new THREE.Mesh(new THREE.BoxGeometry(3.4, 9.5, 4.2), concreteMat);
        house.position.set(pt.x + side * nx * (halfW + 2.4), pt.y + 2.4, pt.z + side * nz * (halfW + 2.4));
        house.rotation.y = yaw;
        grp.add(house);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.45, 4.6), neonCyanMat);
        cap.position.set(pt.x + side * nx * (halfW + 2.4), pt.y + 7.2, pt.z + side * nz * (halfW + 2.4));
        cap.rotation.y = yaw;
        grp.add(cap);
      });
    } else if (bSpec.style === 'arch') {
      const archSegs = 14;
      for (let a = 0; a < archSegs; a += 1) {
        const ua = 0.25 + (a / archSegs) * 0.50;
        const ub = 0.25 + ((a + 1) / archSegs) * 0.50;
        const pa = bCurve.getPointAt(ua);
        const pb = bCurve.getPointAt(ub);
        const ha = Math.sin((a / archSegs) * Math.PI) * 10.5;
        const hb = Math.sin(((a + 1) / archSegs) * Math.PI) * 10.5;
        const dx = pb.x - pa.x;
        const dz = pb.z - pa.z;
        const hLen = Math.hypot(dx, dz) || 1;
        const rx = dz / hLen;
        const rz = -dx / hLen;
        const yaw = Math.atan2(dx, dz);
        [-1, 1].forEach((side) => {
          const rib = new THREE.Mesh(
            new THREE.BoxGeometry(0.54, 0.68, Math.hypot(hLen, (pb.y + hb) - (pa.y + ha)) + 0.2),
            steelMat
          );
          rib.position.set(
            (pa.x + pb.x) * 0.5 + side * rx * (halfW + 0.55),
            (pa.y + ha + pb.y + hb) * 0.5 + 0.4,
            (pa.z + pb.z) * 0.5 + side * rz * (halfW + 0.55)
          );
          rib.rotation.order = 'YXZ';
          rib.rotation.y = yaw;
          rib.rotation.x = -Math.atan2((pb.y + hb) - (pa.y + ha), hLen);
          grp.add(rib);
        });
      }
    }

    const midPt = bCurve.getPointAt(0.5);
    const bTag = host.createWorldTagSprite(bSpec.label, 'Starlight Key Coastal Link', '#52ecff', 0.98);
    bTag.position.set(midPt.x, midPt.y + 9.4, midPt.z);
    grp.add(bTag);

    root.add(grp);
    host.registerStreamChunk(grp, midPt.x, midPt.z, 420, { tier: 'terrain' });

    builtCurves.push({
      id: bSpec.id,
      label: bSpec.label,
      curve: bCurve,
      width: bSpec.width
    });
  });

  // Also ensure coastal bridge approach connectors clear the Mainland East Seawall
  return builtCurves;
}

export function buildEastIslandRoadNetwork(host, root, roadMats) {
  const THREE = host.THREE;
  if (!THREE || !root) return;

  const { roadMat, intersectionMat, sidewalkMat, groundMat } = roadMats;

  // Main Island Landmass Slab (x = 442..814, z = -214..214)
  const islandGround = new THREE.Mesh(
    new THREE.PlaneGeometry(374, 428),
    groundMat
  );
  islandGround.rotation.x = -Math.PI / 2;
  islandGround.position.set(628, -0.055, 0);
  islandGround.receiveShadow = !host.isSoftwareGl;
  islandGround.userData = { editSlot: 'road', editTarget: 'shoulder' };
  root.add(islandGround);

  // Island Avenues (North-South: z = -202..202)
  ISLAND_AVENUES.forEach((av) => {
    const road = new THREE.Mesh(host.createRoadStripGeo(av.w, 404), roadMat);
    road.rotation.x = -Math.PI / 2;
    road.position.set(av.x, 0.005, 0);
    road.receiveShadow = !host.isSoftwareGl;
    road.userData = { editSlot: 'road', editTarget: 'asphalt' };
    root.add(road);
  });

  // Island Streets (East-West)
  ISLAND_STREETS.forEach((st) => {
    const len = st.maxX - st.minX;
    const cx = (st.minX + st.maxX) * 0.5;
    const road = new THREE.Mesh(host.createRoadStripGeo(st.w, len), roadMat);
    road.rotation.order = 'YXZ';
    road.rotation.y = Math.PI / 2;
    road.rotation.x = -Math.PI / 2;
    road.position.set(cx, 0.007, st.z);
    road.receiveShadow = !host.isSoftwareGl;
    road.userData = { editSlot: 'road', editTarget: 'asphalt' };
    root.add(road);
  });

  // Intersection Caps & Crosswalks
  const crosswalkMat = new THREE.MeshBasicMaterial({
    map: host.crosswalkTex,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2
  });
  ISLAND_AVENUES.forEach((av) => {
    ISLAND_STREETS.forEach((st) => {
      const cap = new THREE.Mesh(new THREE.PlaneGeometry(av.w + 0.5, st.w + 0.5), intersectionMat);
      cap.rotation.x = -Math.PI / 2;
      cap.position.set(av.x, 0.009, st.z);
      cap.userData = { editSlot: 'road', editTarget: 'asphalt' };
      root.add(cap);

      [-1, 1].forEach((dir) => {
        const cwNS = new THREE.Mesh(new THREE.PlaneGeometry(av.w - 1.2, 2.1), crosswalkMat);
        cwNS.rotation.x = -Math.PI / 2;
        cwNS.position.set(av.x, 0.017, st.z + dir * (st.w * 0.5 + 1.2));
        root.add(cwNS);
      });
    });
  });

  // Coastal Seawall Boardwalks around Starlight Key perimeter
  const eastBoardwalk = new THREE.Mesh(host.createMiamiBoxGeo(11, 0.18, 412, 4.4), sidewalkMat);
  eastBoardwalk.position.set(788, 0.08, 0);
  eastBoardwalk.userData = { editSlot: 'road', editTarget: 'sidewalk' };
  root.add(eastBoardwalk);

  const westSeawallNorthTop = new THREE.Mesh(host.createMiamiBoxGeo(8, 0.18, 134, 4.4), sidewalkMat);
  westSeawallNorthTop.position.set(451, 0.08, -118);
  root.add(westSeawallNorthTop);

  const westSeawallNorthMid = new THREE.Mesh(host.createMiamiBoxGeo(8, 0.18, 26, 4.4), sidewalkMat);
  westSeawallNorthMid.position.set(451, 0.08, -23);
  root.add(westSeawallNorthMid);

  const westSeawallSouth = new THREE.Mesh(host.createMiamiBoxGeo(8, 0.18, 174, 4.4), sidewalkMat);
  westSeawallSouth.position.set(451, 0.08, 98);
  root.add(westSeawallSouth);
}

export function buildEastIslandDistricts(host, root, mats, landmarkAssets) {
  const THREE = host.THREE;
  if (!THREE || !root) return;

  const arch = mats.archPack;
  const neonCyanMat = mats.neonCyanMat;
  const neonPinkMat = mats.neonPinkMat;
  const neonGoldMat = mats.neonGoldMat || neonCyanMat;
  const neonAquaMat = mats.neonAquaMat || neonCyanMat;
  const bulbMat = host.cityStreetBulbMat || mats.lampGlowMat;
  const concreteMat = landmarkAssets?.mats?.concreteWeatheredMat || mats.curbConcreteMat;
  const steelMat = landmarkAssets?.mats?.galvanizedSteelMat || mats.poleMat;
  const darkMetal = landmarkAssets?.mats?.steelDarkMat || arch.mats.darkMetalMat;

  const maxAniso = host.maxAnisotropy || 4;
  const mkSignMat = (title, sub, border, subColor) => {
    const tex = drawSignTexture(THREE, title, sub, {
      bg: '#0c1222',
      border,
      subColor,
      maxAnisotropy: maxAniso
    });
    return new THREE.MeshStandardMaterial({
      map: tex,
      emissiveMap: tex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 1.35,
      roughness: 0.25,
      metalness: 0.1
    });
  };

  // =========================================================================
  // DISTRICT 1: HARBOR MARINA & YACHT CLUB (x = 474..556, z = -186..-10)
  // =========================================================================
  {
    const grp = new THREE.Group();
    const deckTex = createCanvasTex(THREE, 256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#4e392b';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 14; i += 1) {
        const y = (i * h) / 14;
        ctx.fillStyle = i % 2 === 0 ? '#654a36' : '#573f2e';
        ctx.fillRect(0, y + 1, w, h / 14 - 2);
      }
    }, { maxAnisotropy: maxAniso, repeatX: 4, repeatY: 6 });
    const deckMat = new THREE.MeshStandardMaterial({ map: deckTex, roughness: 0.82, metalness: 0.04 });

    const slipWater = new THREE.Mesh(
      new THREE.PlaneGeometry(78, 168),
      host.bayWaterMat || new THREE.MeshStandardMaterial({ color: 0x072638, roughness: 0.2 })
    );
    slipWater.rotation.x = -Math.PI / 2;
    slipWater.position.set(515, 0.02, -98);
    grp.add(slipWater);

    // Timber marina boardwalk promenade along x = 476..494 & finger piers
    const mainWalk = new THREE.Mesh(new THREE.BoxGeometry(18, 0.34, 174), deckMat);
    mainWalk.position.set(483, 0.16, -98);
    grp.add(mainWalk);

    [-160, -118, -74, -34].forEach((pz, idx) => {
      const finger = new THREE.Mesh(new THREE.BoxGeometry(44, 0.28, 4.6), deckMat);
      finger.position.set(512, 0.14, pz);
      grp.add(finger);

      // Moored Multi-Part Yacht at each slip
      const yacht = new THREE.Group();
      const yX = 520;
      const yZ = pz + 9.5;
      const hull = new THREE.Mesh(new THREE.BoxGeometry(22, 2.2, 6.0), arch.mats.fasciaWhiteMat);
      hull.position.set(yX, 1.1, yZ);
      yacht.add(hull);
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(11.5, 2.0, 4.6), arch.mats.glassCyanMat);
      cabin.position.set(yX - 1.5, 2.9, yZ);
      yacht.add(cabin);
      const flybridge = new THREE.Mesh(new THREE.BoxGeometry(6.8, 1.1, 3.8), arch.mats.fasciaWhiteMat);
      flybridge.position.set(yX - 1.5, 4.2, yZ);
      yacht.add(flybridge);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(22.2, 0.18, 6.1), neonAquaMat);
      strip.position.set(yX, 1.9, yZ);
      yacht.add(strip);
      grp.add(yacht);
      const yId = `bldg:island_yacht_${idx + 1}`;
      host.withBuilderTag?.(yId, () => {
        host.addCityCollider(yX - 11.2, yX + 11.2, yZ - 3.2, yZ + 3.2, -2, 6);
      });
      host.registerChildBuildingTarget?.(yId, yacht, { cx: yX, cz: yZ, kind: 'prop', label: `Marina Yacht #${idx + 1}` });
    });

    // Yacht Club & Suncoast Oyster Bar Pavilion
    const clubPad = new THREE.Mesh(host.createMiamiBoxGeo(30, 0.28, 46, 4.4), mats.sidewalkMat);
    clubPad.position.set(540, 0.12, -160);
    grp.add(clubPad);
    const clubGrp = new THREE.Group();
    clubGrp.position.set(542, 0.14, -160);
    const imIsl = getSharedInteriorMats(THREE);
    host.withBuilderTag?.('bldg:island_yacht_club', () => {
      buildWalkInShell(THREE, host, clubGrp, {
        cx: 542,
        cz: -160,
        baseY: 0.14,
        rotY: 0,
        width: 22,
        depth: 34,
        wallHeight: 7.0,
        floorY: 0.06,
        wallThick: 0.42,
        doorSide: '-X',
        doorWidth: 3.8,
        doorHeight: 3.4,
        exteriorMat: arch.mats.stuccoWhiteMat,
        interiorMat: imIsl.plasterWall,
        floorMat: imIsl.woodFloor,
        ceilingMat: arch.mats.stuccoWhiteMat,
        frameMat: darkMetal,
        glassMat: imIsl.glassClear,
        accentMat: neonAquaMat,
        floorKind: 'interior',
        addRoofSlab: true,
        registerWorld: true,
        partPrefix: 'YachtClub'
      });
      furnishInteriorByTheme(THREE, host, clubGrp, {
        theme: 'yacht_club',
        cx: 542,
        cz: -160,
        baseY: 0.14,
        rotY: 0,
        width: 22,
        depth: 34,
        floorY: 0.06,
        wallHeight: 7.0,
        doorSide: '-X',
        registerWorld: true
      });
    });
    const clubRoof = new THREE.Mesh(new THREE.BoxGeometry(25, 0.6, 37), neonAquaMat);
    clubRoof.position.set(0, 7.26, 0);
    clubGrp.add(clubRoof);
    const clubSign = new THREE.Mesh(
      new THREE.BoxGeometry(0.4, 2.0, 12.0),
      mkSignMat('SUNCOAST OYSTER', 'HARBOR MARINA & YACHT CLUB', '#38f2e8', '#d2fffb')
    );
    clubSign.position.set(-11.3, 5.2, 0);
    clubGrp.add(clubSign);
    grp.add(clubGrp);
    host.registerChildBuildingTarget?.('bldg:island_yacht_club', clubGrp, { skipCenter: true, kind: 'building', label: 'Suncoast Yacht Club' });

    const marinaTag = host.createWorldTagSprite('HARBOR MARINA & YACHT CLUB', 'Suncoast Oyster Bar · Boats & Slips', '#38f2e8', 1.0);
    marinaTag.position.set(540, 10.6, -160);
    grp.add(marinaTag);

    host.stopZones.push({
      kind: 'food_shop',
      shopName: 'Suncoast Oyster Bar',
      label: 'Suncoast Oyster Bar (Starlight Key)',
      minX: 522,
      maxX: 534,
      minZ: -175,
      maxZ: -145,
      centerX: 528,
      centerZ: -160
    });

    root.add(grp);
    host.registerStreamChunk(grp, 515, -98, 260, { tier: 'building' });
  }

  // =========================================================================
  // DISTRICT 2: STARLIGHT TECH & CYBER INNOVATION (x = 574..656, z = -186..-10)
  // =========================================================================
  {
    const grp = new THREE.Group();
    const slab = new THREE.Mesh(host.createMiamiBoxGeo(78, 0.24, 174, 4.4), mats.sidewalkMat);
    slab.position.set(615, 0.1, -98);
    grp.add(slab);

    // Detailed Walk-In Tech Skyscrapers (with ground lobbies & working rooftop elevators!)
    [
      { cx: 590, cz: -148, w: 22, d: 28, h: 52, style: 'glass', doorSide: '+Z' },
      { cx: 590, cz: -60, w: 22, d: 28, h: 42, style: 'cyber', doorSide: '+Z' },
      { cx: 642, cz: -148, w: 22, d: 28, h: 58, style: 'cyber', doorSide: '-X' },
      { cx: 642, cz: -56, w: 22, d: 28, h: 46, style: 'glass', doorSide: '-X' }
    ].forEach((t, idx) => {
      const tId = `bldg:island_tech_${idx + 1}`;
      let tGrp;
      const buildTower = () => {
        tGrp = buildDetailedSkyscraperGroup(THREE, host, {
          cx: t.cx,
          cz: t.cz,
          baseY: 0.14,
          rotY: 0,
          width: t.w,
          depth: t.d,
          height: t.h,
          style: t.style,
          doorSide: t.doorSide,
          label: `Starlight Tech Skyscraper #${idx + 1}`,
          registerWorld: true
        }, arch, mats);
      };
      if (typeof host.withBuilderTag === 'function') host.withBuilderTag(tId, buildTower);
      else buildTower();
      tGrp.position.set(t.cx, 0.14, t.cz);
      grp.add(tGrp);
      host.registerChildBuildingTarget?.(tId, tGrp, { skipCenter: true, kind: 'building', label: `Starlight Tech Skyscraper #${idx + 1}` });
    });

    const techTag = host.createWorldTagSprite('STARLIGHT TECH DISTRICT', 'Cyber Innovation Towers', '#62eeff', 1.0);
    techTag.position.set(590, 44, -148);
    grp.add(techTag);

    root.add(grp);
    host.registerStreamChunk(grp, 615, -98, 260, { tier: 'building' });
  }

  // =========================================================================
  // DISTRICT 3: CORAL SANDS CASINO & RESORT STRIP (x = 674..756, z = -186..-10)
  // =========================================================================
  {
    const grp = new THREE.Group();
    const plaza = new THREE.Mesh(host.createMiamiBoxGeo(80, 0.28, 174, 4.4), mats.sidewalkMat);
    plaza.position.set(715, 0.12, -98);
    grp.add(plaza);

    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xf4c860,
      emissive: 0x5c3e0a,
      emissiveIntensity: 0.45,
      roughness: 0.24,
      metalness: 0.85
    });

    // Grand Art Deco Walk-In Casino Resort Tower
    const casGrp = new THREE.Group();
    const casCx = 722;
    const casCz = -98;
    casGrp.position.set(casCx, 0.14, casCz);
    const imCas = getSharedInteriorMats(THREE);
    host.withBuilderTag?.('bldg:island_casino', () => {
      buildWalkInShell(THREE, host, casGrp, {
        cx: casCx,
        cz: casCz,
        baseY: 0.14,
        rotY: 0,
        width: 46,
        depth: 74,
        wallHeight: 8.5,
        floorY: 0.06,
        wallThick: 0.55,
        doorSide: '-X',
        doorWidth: 6.4,
        doorHeight: 4.5,
        exteriorMat: arch.mats.stuccoCoralMat || arch.mats.stuccoWhiteMat,
        interiorMat: imCas.plasterWall,
        floorMat: imCas.marbleFloor,
        ceilingMat: goldMat,
        frameMat: goldMat,
        glassMat: imCas.glassClear,
        accentMat: goldMat,
        floorKind: 'sky_lobby',
        addRoofSlab: true,
        registerWorld: true,
        partPrefix: 'Casino'
      });
      furnishInteriorByTheme(THREE, host, casGrp, {
        theme: 'casino',
        cx: casCx,
        cz: casCz,
        baseY: 0.14,
        rotY: 0,
        width: 46,
        depth: 74,
        floorY: 0.06,
        wallHeight: 8.5,
        doorSide: '-X',
        registerWorld: true
      });
    });
    const upperHallBand = new THREE.Mesh(new THREE.BoxGeometry(46, 3.5, 74), arch.mats.stuccoCoralMat || arch.mats.stuccoWhiteMat);
    upperHallBand.position.set(0, 8.5 + 1.75, 0);
    casGrp.add(upperHallBand);
    const towerUpper = new THREE.Mesh(new THREE.BoxGeometry(28, 34, 44), arch.mats.stuccoWhiteMat);
    towerUpper.position.set(6, 29, 0);
    casGrp.add(towerUpper);
    const goldCrown = new THREE.Mesh(new THREE.CylinderGeometry(8, 14, 6, 12), goldMat);
    goldCrown.position.set(6, 49, 0);
    casGrp.add(goldCrown);

    // Valet Porte-Cochere Arch facing Casino Row Ave (x = 665)
    const archRoof = new THREE.Mesh(new THREE.BoxGeometry(18, 1.1, 34), goldMat);
    archRoof.position.set(-32, 5.4, 0);
    casGrp.add(archRoof);
    [-14, 14].forEach((cz) => {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.78, 5.4, 10), arch.mats.fasciaWhiteMat);
      col.position.set(-39, 2.7, cz);
      casGrp.add(col);
    });
    const casinoSign = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 3.2, 20),
      mkSignMat('CORAL SANDS', 'CASINO · RESORT · NIGHTCLUB', '#ffcf58', '#ff70c8')
    );
    casinoSign.position.set(-41, 7.6, 0);
    casGrp.add(casinoSign);
    grp.add(casGrp);
    host.registerChildBuildingTarget?.('bldg:island_casino', casGrp, { skipCenter: true, kind: 'building', label: 'Coral Sands Casino Resort' });

    // Glowing Resort Fountain in North Courtyard
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 7.8, 0.85, 20), concreteMat);
    basin.position.set(710, 0.55, -162);
    grp.add(basin);
    const fWater = new THREE.Mesh(new THREE.CylinderGeometry(6.4, 6.4, 0.4, 20), neonAquaMat);
    fWater.position.set(710, 0.82, -162);
    grp.add(fWater);
    host.addCityCollider(702, 718, -170, -154, -2, 3);

    const casinoTag = host.createWorldTagSprite('CORAL SANDS CASINO', 'Resort & Valet Plaza', '#ffcf58', 1.05);
    casinoTag.position.set(718, 54, -98);
    grp.add(casinoTag);

    host.stopZones.push({
      kind: 'food_shop',
      shopName: 'Coral Sands Lounge',
      label: 'Coral Sands Casino Lounge',
      minX: 678,
      maxX: 696,
      minZ: -115,
      maxZ: -81,
      centerX: 687,
      centerZ: -98
    });

    root.add(grp);
    host.registerStreamChunk(grp, 715, -98, 275, { tier: 'building' });
  }

  // =========================================================================
  // DISTRICT 4: BOTANICAL CONSERVATORY & LAGOON PARK (x = 474..556, z = 10..186)
  // =========================================================================
  {
    const grp = new THREE.Group();
    const grassMat = new THREE.MeshStandardMaterial({ color: 0x163d28, roughness: 0.92, metalness: 0.02 });
    const lawn = new THREE.Mesh(new THREE.PlaneGeometry(78, 174), grassMat);
    lawn.rotation.x = -Math.PI / 2;
    lawn.position.set(515, 0.04, 98);
    grp.add(lawn);

    const liteGlassMat = Boolean(host?._qualityProfile?.useLiteMaterials || getQualityProfile()?.useLiteMaterials);
    const glassDomeMat = liteGlassMat
      ? new THREE.MeshStandardMaterial({
          color: 0x62f5c8,
          emissive: 0x0b3a2e,
          emissiveIntensity: 0.52,
          transparent: true,
          opacity: 0.48,
          roughness: 0.14,
          metalness: 0.3
        })
      : new THREE.MeshPhysicalMaterial({
          color: 0x62f5c8,
          emissive: 0x0b3a2e,
          emissiveIntensity: 0.52,
          transparent: true,
          opacity: 0.48,
          roughness: 0.12,
          metalness: 0.25,
          wireframe: false
        });
    const ribMat = new THREE.MeshStandardMaterial({ color: 0xbfe6dc, roughness: 0.28, metalness: 0.72 });

    // Twin Geodesic Botanical Conservatory Domes
    [{ cx: 515, cz: 58, r: 16 }, { cx: 515, cz: 136, r: 12 }].forEach((dm, idx) => {
      const dGrp = new THREE.Group();
      const base = new THREE.Mesh(new THREE.CylinderGeometry(dm.r + 1.0, dm.r + 1.2, 1.4, 24), concreteMat);
      base.position.set(dm.cx, 0.7, dm.cz);
      dGrp.add(base);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(dm.r, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), glassDomeMat);
      dome.position.set(dm.cx, 1.2, dm.cz);
      dGrp.add(dome);
      const cage = new THREE.Mesh(
        new THREE.IcosahedronGeometry(dm.r + 0.15, 1),
        new THREE.MeshBasicMaterial({ color: 0xb8f5e0, wireframe: true, transparent: true, opacity: 0.45 })
      );
      cage.position.set(dm.cx, 1.2, dm.cz);
      dGrp.add(cage);
      const coreGlow = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.8, 6.5, 10), neonAquaMat);
      coreGlow.position.set(dm.cx, 4.4, dm.cz);
      dGrp.add(coreGlow);
      grp.add(dGrp);
      const dId = `bldg:island_dome_${idx + 1}`;
      host.withBuilderTag?.(dId, () => {
        host.addCityCollider(dm.cx - dm.r, dm.cx + dm.r, dm.cz - dm.r, dm.cz + dm.r, -2, dm.r + 2);
      });
      host.registerChildBuildingTarget?.(dId, dGrp, { cx: dm.cx, cz: dm.cz, kind: 'building', label: `Botanical Dome #${idx + 1}` });
    });

    // Illuminated Park Palm Groves around the Conservatory (clear of Starlight Key Metro Station at x=474..502, z=13..41)
    [
      [514, 28], [548, 26], [482, 98], [548, 98], [482, 172], [548, 172]
    ].forEach(([px, pz], idx) => {
      grp.add(host.buildDetailedPalmTree(px, pz, mats, { scale: 1.08 + (idx % 2) * 0.14, leanX: idx % 2 === 0 ? -0.18 : 0.18 }));
    });
    void ribMat;

    const parkTag = host.createWorldTagSprite('BOTANICAL CONSERVATORY', 'Starlight Glass Domes & Park', '#5effb2', 1.0);
    parkTag.position.set(515, 21, 58);
    grp.add(parkTag);

    root.add(grp);
    host.registerStreamChunk(grp, 515, 98, 260, { tier: 'building' });
  }

  // =========================================================================
  // DISTRICT 5: INTERMODAL RAIL FREIGHT YARD (x = 574..656, z = 10..186)
  // =========================================================================
  {
    const grp = new THREE.Group();
    const yardPad = new THREE.Mesh(new THREE.BoxGeometry(78, 0.16, 174), concreteMat);
    yardPad.position.set(615, 0.04, 98);
    grp.add(yardPad);

    const craneMats = landmarkAssets?.mats || {};
    const cYellow = craneMats.craneYellowMat || neonGoldMat;
    const cList = Array.isArray(craneMats.containerMats) && craneMats.containerMats.length
      ? craneMats.containerMats
      : [neonCyanMat];

    // Stacked Intermodal Freight Containers along West & East sidings (keeping x = 615 Rail Track wide open!)
    const stacks = [
      { x: 586, z: 45 }, { x: 586, z: 85 }, { x: 586, z: 130 },
      { x: 644, z: 50 }, { x: 644, z: 100 }, { x: 644, z: 145 }
    ];
    stacks.forEach((st, idx) => {
      const stGrp = new THREE.Group();
      for (let tier = 0; tier < 2 + (idx % 2); tier += 1) {
        const box = new THREE.Mesh(new THREE.BoxGeometry(6.2, 2.7, 13.0), cList[(idx + tier) % cList.length]);
        box.position.set(st.x, 1.45 + tier * 2.72, st.z);
        stGrp.add(box);
      }
      grp.add(stGrp);
      const stId = `bldg:island_freight_${idx + 1}`;
      host.withBuilderTag?.(stId, () => {
        host.addCityCollider(st.x - 3.3, st.x + 3.3, st.z - 6.7, st.z + 6.7, -2, 10);
      });
      host.registerChildBuildingTarget?.(stId, stGrp, { cx: st.x, cz: st.z, kind: 'prop', label: `Freight Container Stack #${idx + 1}` });
    });

    // Straddle Rail Gantry Bridge spanning the Freight Rail Track at x = 615!
    [70, 138].forEach((gz) => {
      [-12, 12].forEach((ox) => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(1.1, 14.5, 1.2), cYellow);
        leg.position.set(615 + ox, 7.25, gz);
        grp.add(leg);
        host.addCityCollider(615 + ox - 0.7, 615 + ox + 0.7, gz - 0.8, gz + 0.8, -2, 14);
      });
      const beam = new THREE.Mesh(new THREE.BoxGeometry(27, 1.4, 2.0), cYellow);
      beam.position.set(615, 14.2, gz);
      grp.add(beam);
    });

    const yardTag = host.createWorldTagSprite('INTERMODAL RAIL YARD', 'Container Freight Terminal', '#ffa63a', 1.0);
    yardTag.position.set(615, 18.5, 70);
    grp.add(yardTag);

    root.add(grp);
    host.registerStreamChunk(grp, 615, 98, 260, { tier: 'building' });
  }

  // =========================================================================
  // DISTRICT 6: LITTLE HAVANA NIGHT MARKET & ART ROW (x = 674..756, z = 10..186)
  // =========================================================================
  {
    const grp = new THREE.Group();
    const cobble = new THREE.Mesh(host.createMiamiBoxGeo(80, 0.24, 174, 4.4), mats.sidewalkMat);
    cobble.position.set(715, 0.1, 98);
    grp.add(cobble);

    const shopColors = [0xd64e3e, 0xe8a82e, 0x269e9a, 0xc84b86];
    const shopSpecs = [
      { cx: 690, cz: 46, col: 0 },
      { cx: 740, cz: 46, col: 1 },
      { cx: 690, cz: 102, col: 2 },
      { cx: 740, cz: 102, col: 3 },
      { cx: 690, cz: 156, col: 1 },
      { cx: 740, cz: 156, col: 0 }
    ];
    const imHav = getSharedInteriorMats(THREE);
    shopSpecs.forEach((sp, idx) => {
      const shGrp = new THREE.Group();
      shGrp.position.set(sp.cx, 0.14, sp.cz);
      const wallMat = new THREE.MeshStandardMaterial({ color: shopColors[sp.col], roughness: 0.72, metalness: 0.05 });
      const doorSide = sp.cx < 715 ? '+X' : '-X';
      const shId = `bldg:island_havana_shop_${idx + 1}`;
      host.withBuilderTag?.(shId, () => {
        buildWalkInShell(THREE, host, shGrp, {
          cx: sp.cx,
          cz: sp.cz,
          baseY: 0.14,
          rotY: 0,
          width: 22,
          depth: 26,
          wallHeight: 5.0,
          floorY: 0.06,
          wallThick: 0.38,
          doorSide,
          doorWidth: 3.2,
          doorHeight: 3.2,
          exteriorMat: wallMat,
          interiorMat: imHav.plasterWall,
          floorMat: imHav.woodFloor,
          ceilingMat: wallMat,
          frameMat: darkMetal,
          glassMat: imHav.glassClear,
          accentMat: neonGoldMat,
          floorKind: 'interior',
          addRoofSlab: true,
          registerWorld: true,
          partPrefix: 'HavanaShop'
        });
        furnishInteriorByTheme(THREE, host, shGrp, {
          theme: idx % 2 === 0 ? 'bistro' : 'shop',
          cx: sp.cx,
          cz: sp.cz,
          baseY: 0.14,
          rotY: 0,
          width: 22,
          depth: 26,
          floorY: 0.06,
          wallHeight: 5.0,
          doorSide,
          registerWorld: true
        });
      });
      const upperBand = new THREE.Mesh(new THREE.BoxGeometry(22, 2.6, 26), wallMat);
      upperBand.position.set(0, 5.0 + 1.3, 0);
      shGrp.add(upperBand);
      const awning = new THREE.Mesh(new THREE.BoxGeometry(24, 0.45, 28), darkMetal);
      awning.position.set(0, 4.4, 0);
      shGrp.add(awning);
      const trim = new THREE.Mesh(new THREE.BoxGeometry(22.4, 0.26, 26.4), neonGoldMat);
      trim.position.set(0, 7.5, 0);
      shGrp.add(trim);
      grp.add(shGrp);
      host.registerChildBuildingTarget?.(shId, shGrp, { skipCenter: true, kind: 'building', label: `Little Havana Shop #${idx + 1}` });
    });

    // Overhead Market String-Light Festoons spanning the pedestrian plaza between rows
    for (let fz = 36; fz <= 164; fz += 16) {
      const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 28, 4), darkMetal);
      cable.rotation.z = Math.PI / 2;
      cable.position.set(715, 6.2, fz);
      grp.add(cable);
      for (let bx = -10; bx <= 10; bx += 5) {
        const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 6), bulbMat);
        lantern.position.set(715 + bx, 6.0, fz);
        grp.add(lantern);
      }
    }

    const havanaSign = new THREE.Mesh(
      new THREE.BoxGeometry(0.35, 1.8, 10.5),
      mkSignMat('HAVANA NIGHTS', 'ESPRESSO · TACOS · ART ROW', '#ffaa38', '#ffe9b8')
    );
    havanaSign.position.set(701.2, 5.4, 46);
    grp.add(havanaSign);

    const marketTag = host.createWorldTagSprite('LITTLE HAVANA NIGHT MARKET', 'Havana Espresso & Grill · Art Row', '#ffb042', 1.0);
    marketTag.position.set(715, 10.5, 46);
    grp.add(marketTag);

    host.stopZones.push({
      kind: 'food_shop',
      shopName: 'Havana Espresso & Grill',
      label: 'Havana Espresso & Grill (Little Havana)',
      minX: 703,
      maxX: 727,
      minZ: 34,
      maxZ: 58,
      centerX: 715,
      centerZ: 46
    });

    // Atlantic Promenade Waterfront Palms (x = 785)
    for (let pz = -170; pz <= 170; pz += 34) {
      if (Math.abs(pz) < 18) continue;
      grp.add(host.buildDetailedPalmTree(786, pz, mats, { scale: 1.08, leanX: 0.25 }));
    }

    root.add(grp);
    host.registerStreamChunk(grp, 715, 98, 275, { tier: 'building' });
  }

  // Island outer seawall colliders (prevent driving directly into deep ocean except bridge/waterfront landings)
  // West coast (x = 444): open at z = -195 (North Bridge), z = -44 (Midbay Bridge), z = 0 (Skyway), z = +195 (South Bridge)
  [[-214, -206], [-182, -55], [-33, -16], [16, 182], [206, 214]].forEach(([z0, z1]) => {
    host.addCityCollider(440, 444, z0, z1, -4, 6, 'island_seawall');
  });
  // East Atlantic edge (x = 794)
  host.addCityCollider(794, 798, -214, 214, -4, 6, 'island_seawall');
  // North & South edges (z = +-210) clear of rail bridge x = 615 +- 7
  [[444, 606], [624, 795]].forEach(([x0, x1]) => {
    host.addCityCollider(x0, x1, -214, -210, -4, 6, 'island_seawall');
    host.addCityCollider(x0, x1, 210, 214, -4, 6, 'island_seawall');
  });
}
