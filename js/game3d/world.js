/**
 * Realistic 4-Lane Two-Way City Road, Scenery & Portfolio Billboards
 * --------------------------------------------------------------------------
 *  - Left 2 lanes (-5.7m, -1.9m): Opposite-direction oncoming traffic (+Z)
 *  - Double-yellow center divider at x = 0 clearly separating directions
 *  - Right 2 lanes (+1.9m, +5.7m): Player-direction traffic (-Z)
 *  - Dedicated paved parking bays flanking the road beside each billboard
 *  - Multi-cluster organic street trees (no bare low-poly spheres)
 *  - Realistic buildings with rooftops, concrete bands & reflective windows
 *  - Subtle, balanced streetlight fixtures (no excessive glowing cones)
 */
import * as THREE from 'three';
import {
  createAsphaltTextures,
  createTerrainTextures,
  createConcreteTextures,
  createFacadeTexture,
  createFlowWaterNormal,
  createParkingBayTexture,
  createLeafClusterTexture,
} from './textures.js';

export const ROAD_WIDTH = 15.2; // 4 lanes x 3.8m
export const LANE_WIDTH = 3.8;
export const ONCOMING_LANES = [-5.7, -1.9]; // Moving toward +Z (facing player)
export const FORWARD_LANES = [1.9, 5.7];    // Moving toward -Z (same direction as player)
export const ROAD_LENGTH = 760;
export const BAY_WIDTH = 4.6;
export const BAY_LENGTH = 13.5;

export function buildWorld(scene, checkpoints, textureLoader) {
  const asphalt = createAsphaltTextures();
  const terrain = createTerrainTextures();
  const concrete = createConcreteTextures();
  const waterNormal = createFlowWaterNormal();

  /* Terrain Ground */
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(240, ROAD_LENGTH + 90),
    new THREE.MeshStandardMaterial({
      map: terrain.map,
      normalMap: terrain.normalMap,
      roughness: 0.95,
      metalness: 0.01,
    })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, -0.025, -ROAD_LENGTH * 0.5 + 30);
  ground.receiveShadow = true;
  scene.add(ground);

  /* Main 4-Lane Asphalt Road */
  const road = new THREE.Mesh(
    new THREE.PlaneGeometry(ROAD_WIDTH, ROAD_LENGTH + 70),
    new THREE.MeshStandardMaterial({
      map: asphalt.map,
      normalMap: asphalt.normalMap,
      roughnessMap: asphalt.roughnessMap,
      roughness: 0.88,
      metalness: 0.05,
    })
  );
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, 0, -ROAD_LENGTH * 0.5 + 20);
  road.receiveShadow = true;
  scene.add(road);

  /* Sidewalk strips flanking both edges of road */
  const sidewalkMat = new THREE.MeshStandardMaterial({
    map: concrete.map,
    normalMap: concrete.normalMap,
    roughness: 0.88,
    metalness: 0.02,
  });
  [-ROAD_WIDTH * 0.5 - 2.2, ROAD_WIDTH * 0.5 + 2.2].forEach((sx) => {
    const sw = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.14, ROAD_LENGTH + 60), sidewalkMat);
    sw.position.set(sx, 0.05, -ROAD_LENGTH * 0.5 + 20);
    sw.receiveShadow = true;
    scene.add(sw);
  });

  /* Subtle flow-mapped roadside drainage channel */
  waterNormal.wrapS = waterNormal.wrapT = THREE.RepeatWrapping;
  waterNormal.repeat.set(1, 32);
  const waterStrip = new THREE.Mesh(
    new THREE.PlaneGeometry(2.4, ROAD_LENGTH),
    new THREE.MeshPhysicalMaterial({
      color: 0x1c4f61,
      normalMap: waterNormal,
      roughness: 0.12,
      metalness: 0.1,
      reflectivity: 0.9,
      clearcoat: 0.85,
    })
  );
  waterStrip.rotation.x = -Math.PI / 2;
  waterStrip.position.set(-ROAD_WIDTH * 0.5 - 9.8, 0.01, -ROAD_LENGTH * 0.5 + 20);
  scene.add(waterStrip);

  /* Double Solid Amber/Yellow Center Divider (x = 0) separating directions */
  const yellowMat = new THREE.MeshBasicMaterial({ color: 0xe6b83c });
  [-0.14, 0.14].forEach((cx) => {
    const line = new THREE.Mesh(new THREE.PlaneGeometry(0.13, ROAD_LENGTH + 60), yellowMat);
    line.rotation.x = -Math.PI / 2;
    line.position.set(cx, 0.014, -ROAD_LENGTH * 0.5 + 20);
    scene.add(line);
  });

  /* Solid White Outer Borders */
  const whiteMat = new THREE.MeshBasicMaterial({ color: 0xe9e6dc });
  [-ROAD_WIDTH * 0.5 + 0.25, ROAD_WIDTH * 0.5 - 0.25].forEach((x) => {
    const b = new THREE.Mesh(new THREE.PlaneGeometry(0.18, ROAD_LENGTH + 60), whiteMat);
    b.rotation.x = -Math.PI / 2;
    b.position.set(x, 0.013, -ROAD_LENGTH * 0.5 + 20);
    scene.add(b);
  });

  /* Instanced Dashed Lane Dividers within each direction */
  const dashCount = Math.floor((ROAD_LENGTH + 40) / 7.5);
  const dashGeo = new THREE.PlaneGeometry(0.14, 3.0);
  dashGeo.rotateX(-Math.PI / 2);
  const dashInst = new THREE.InstancedMesh(dashGeo, whiteMat, dashCount * 2);
  const dummy = new THREE.Object3D();
  let di = 0;
  for (let i = 0; i < dashCount; i++) {
    const z = 18 - i * 7.5;
    [-LANE_WIDTH, LANE_WIDTH].forEach((x) => {
      dummy.position.set(x, 0.013, z);
      dummy.updateMatrix();
      dashInst.setMatrixAt(di++, dummy.matrix);
    });
  }
  scene.add(dashInst);

  /* Subtle Start Line */
  const startStrip = new THREE.Mesh(
    new THREE.PlaneGeometry(ROAD_WIDTH - 1.2, 1.0),
    new THREE.MeshBasicMaterial({ color: 0x6ce1ea, transparent: true, opacity: 0.32 })
  );
  startStrip.rotation.x = -Math.PI / 2;
  startStrip.position.set(0, 0.015, 0);
  scene.add(startStrip);

  /* Natural Alpha-Tested Layered Leaf Trees + Roadside Shrubs (cast dappled shadows!) */
  const leafTex = createLeafClusterTexture();
  const leafMat = new THREE.MeshStandardMaterial({
    map: leafTex,
    alphaTest: 0.38,
    side: THREE.DoubleSide,
    roughness: 0.85,
  });

  const treeSpots = [];
  for (let z = 14; z > -ROAD_LENGTH + 20; z -= 15) {
    const blockedL = checkpoints.some((c) => c.side === 'left' && Math.abs(z - c.worldZ) < 22);
    const blockedR = checkpoints.some((c) => c.side === 'right' && Math.abs(z - c.worldZ) < 22);
    if (!blockedL) treeSpots.push([-ROAD_WIDTH * 0.5 - 5.2, z, 0.95 + (Math.abs(z) % 5) * 0.09]);
    if (!blockedR) treeSpots.push([ROAD_WIDTH * 0.5 + 5.2, z - 6, 0.95 + (Math.abs(z + 2) % 5) * 0.09]);
  }
  const trunkInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.14, 0.28, 3.2, 10),
    new THREE.MeshStandardMaterial({ color: 0x5c4734, roughness: 0.96 }),
    treeSpots.length
  );
  const cardsPerTree = 7;
  const leafCardGeo = new THREE.PlaneGeometry(3.4, 3.2);
  const foliageInst = new THREE.InstancedMesh(leafCardGeo, leafMat, treeSpots.length * cardsPerTree);
  trunkInst.castShadow = true;
  foliageInst.castShadow = true;
  foliageInst.receiveShadow = true;

  let fi = 0;
  treeSpots.forEach(([x, z, s], idx) => {
    dummy.position.set(x, 1.6 * s, z);
    dummy.scale.set(s, s, s);
    dummy.rotation.set(0, idx * 0.9, 0);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(idx, dummy.matrix);

    // 7 crossed & angled leafy canopy cards per tree for organic 3D volume
    const offsets = [
      [0, 3.8, 0, 0.15, 0, 0],
      [0, 3.7, 0, -0.1, Math.PI * 0.35, 0.08],
      [0, 3.7, 0, 0.12, Math.PI * 0.68, -0.1],
      [-0.85, 3.25, 0.6, 0.25, 0.4, 0.18],
      [0.85, 3.3, -0.5, -0.22, -0.35, -0.12],
      [0.35, 4.35, 0.25, 1.25, 0.5, 0],
      [-0.35, 4.15, -0.3, -1.15, 0.9, 0],
    ];
    offsets.forEach(([ox, oy, oz, rx, ry, rz]) => {
      dummy.position.set(x + ox * s, oy * s, z + oz * s);
      dummy.rotation.set(rx, ry + idx * 0.5, rz);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      foliageInst.setMatrixAt(fi++, dummy.matrix);
    });
  });
  scene.add(trunkInst, foliageInst);

  /* Wrought-Iron Perimeter Fences & Low Hedges flanking sidewalks (clear of parking bays) */
  const fencePosts = [];
  for (let z = 18; z > -ROAD_LENGTH + 20; z -= 12) {
    const blockedL = checkpoints.some((c) => c.side === 'left' && Math.abs(z - c.worldZ) < BAY_LENGTH * 0.5 + 8);
    const blockedR = checkpoints.some((c) => c.side === 'right' && Math.abs(z - c.worldZ) < BAY_LENGTH * 0.5 + 8);
    if (!blockedL) fencePosts.push([-ROAD_WIDTH * 0.5 - 4.0, z]);
    if (!blockedR) fencePosts.push([ROAD_WIDTH * 0.5 + 4.0, z]);
  }
  const hedgeGeo = new THREE.BoxGeometry(1.1, 0.95, 7.6);
  const hedgeInst = new THREE.InstancedMesh(
    hedgeGeo,
    new THREE.MeshStandardMaterial({ color: 0x336236, roughness: 0.94 }),
    fencePosts.length
  );
  const railGeo = new THREE.BoxGeometry(0.08, 1.25, 10.6);
  const railInst = new THREE.InstancedMesh(
    railGeo,
    new THREE.MeshStandardMaterial({ color: 0x2a3136, metalness: 0.72, roughness: 0.42 }),
    fencePosts.length
  );
  fencePosts.forEach(([x, z], idx) => {
    dummy.position.set(x, 0.48, z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    hedgeInst.setMatrixAt(idx, dummy.matrix);

    const railX = x < 0 ? x - 1.0 : x + 1.0;
    dummy.position.set(railX, 0.72, z);
    dummy.updateMatrix();
    railInst.setMatrixAt(idx, dummy.matrix);
  });
  hedgeInst.castShadow = true;
  hedgeInst.receiveShadow = true;
  scene.add(hedgeInst, railInst);

  /* Realistic Slender Streetlights — strictly outside ALL parking bays & entrances */
  const lampSpots = [];
  for (let z = 6; z > -ROAD_LENGTH + 20; z -= 30) {
    const leftZ = z;
    const rightZ = z - 15;
    // Wide clearance around every parking bay (guarantees Technical Skills & all bays are 100% clear)
    const blockedLeft = checkpoints.some(
      (c) => c.side === 'left' && Math.abs(leftZ - c.worldZ) < BAY_LENGTH * 0.5 + 15.0
    );
    const blockedRight = checkpoints.some(
      (c) => c.side === 'right' && Math.abs(rightZ - c.worldZ) < BAY_LENGTH * 0.5 + 15.0
    );
    if (!blockedLeft) lampSpots.push([-ROAD_WIDTH * 0.5 - 1.35, leftZ, 1]);
    if (!blockedRight) lampSpots.push([ROAD_WIDTH * 0.5 + 1.35, rightZ, -1]);
  }
  const poleInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.06, 0.095, 6.4, 8),
    new THREE.MeshStandardMaterial({ color: 0x3b4852, metalness: 0.75, roughness: 0.38 }),
    lampSpots.length
  );
  const armInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1.4, 0.08, 0.08),
    new THREE.MeshStandardMaterial({ color: 0x3b4852, metalness: 0.75, roughness: 0.38 }),
    lampSpots.length
  );
  const lampBulbInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.46, 0.08, 0.22),
    new THREE.MeshStandardMaterial({ color: 0xfff6dc, emissive: 0xffe8b8, emissiveIntensity: 1.25 }),
    lampSpots.length
  );
  lampSpots.forEach(([x, z, dir], idx) => {
    dummy.position.set(x, 3.2, z);
    dummy.scale.set(1, 1, 1);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    poleInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(x + dir * 0.65, 6.32, z);
    dummy.updateMatrix();
    armInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(x + dir * 1.15, 6.26, z);
    dummy.updateMatrix();
    lampBulbInst.setMatrixAt(idx, dummy.matrix);
  });
  scene.add(poleInst, armInst, lampBulbInst);

  /* Architectural City Buildings with 3D Projecting Balconies & Distant Skyline */
  const facadeMats = [0, 1, 2, 3].map(
    (v) =>
      new THREE.MeshStandardMaterial({
        map: createFacadeTexture(v),
        roughness: 0.72,
        metalness: 0.12,
      })
  );
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x5c6670, roughness: 0.85 });
  const balconyMat = new THREE.MeshStandardMaterial({ color: 0xcbc6bd, roughness: 0.75 });
  const balconyGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x7ca2b8,
    roughness: 0.1,
    metalness: 0.2,
    transparent: true,
    opacity: 0.55,
  });

  function addBuilding(xPos, zPos, w, h, d, variant, sideSign) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), facadeMats[variant]);
    b.position.set(xPos, h * 0.5, zPos);
    b.castShadow = true;
    b.receiveShadow = true;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 0.55, d + 0.6), roofMat);
    roof.position.set(xPos, h + 0.27, zPos);
    scene.add(b, roof);

    // Projecting 3D balconies facing the road
    const bx = xPos + sideSign * (w * 0.5 + 0.45);
    const floors = Math.floor((h - 3.5) / 3.4);
    for (let fl = 0; fl < Math.min(floors, 4); fl++) {
      const by = 4.2 + fl * 3.4;
      [-d * 0.24, d * 0.24].forEach((bz) => {
        const slab = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.18, 3.6), balconyMat);
        slab.position.set(bx, by, zPos + bz);
        slab.castShadow = true;
        const glass = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.85, 3.55), balconyGlassMat);
        glass.position.set(bx + sideSign * 0.42, by + 0.5, zPos + bz);
        scene.add(slab, glass);
      });
    }
  }

  for (let z = -12; z > -ROAD_LENGTH + 20; z -= 34) {
    const blockedL = checkpoints.some((c) => c.side === 'left' && Math.abs(z - c.worldZ) < 20);
    const blockedR = checkpoints.some((c) => c.side === 'right' && Math.abs(z - c.worldZ) < 20);

    if (!blockedL) {
      const h = 13 + (Math.abs(z * 3) % 15);
      const w = 10 + (Math.abs(z) % 4);
      addBuilding(-ROAD_WIDTH * 0.5 - 17.5, z, w, h, 15, Math.abs(Math.round(z)) % 4, 1);
    }
    if (!blockedR) {
      const h = 14 + (Math.abs((z + 7) * 5) % 16);
      const w = 10 + (Math.abs(z + 3) % 4);
      addBuilding(ROAD_WIDTH * 0.5 + 17.5, z - 8, w, h, 15, Math.abs(Math.round(z + 1)) % 4, -1);
    }
  }

  // Distant horizon city skyline towers fading naturally into morning haze
  const skylineMat = new THREE.MeshStandardMaterial({ color: 0x8ea7b8, roughness: 0.8 });
  for (let i = 0; i < 18; i++) {
    const tx = -95 + i * 11 + (i % 3) * 2;
    const tz = -ROAD_LENGTH - 55 - (i % 4) * 18;
    const th = 22 + ((i * 19) % 42);
    const tw = 9 + (i % 5) * 2;
    const tower = new THREE.Mesh(new THREE.BoxGeometry(tw, th, tw), skylineMat);
    tower.position.set(tx, th * 0.5, tz);
    scene.add(tower);
  }

  /* Six 3D Roadside Portfolio Billboards & Dedicated Parking Bays */
  const billboardRefs = [];
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x364652, metalness: 0.78, roughness: 0.34 });

  checkpoints.forEach((cp) => {
    const isRight = cp.side === 'right';
    const bayX = isRight ? ROAD_WIDTH * 0.5 + BAY_WIDTH * 0.5 + 0.15 : -ROAD_WIDTH * 0.5 - BAY_WIDTH * 0.5 - 0.15;

    const bayMat = new THREE.MeshStandardMaterial({
      map: createParkingBayTexture('P', false),
      roughness: 0.82,
      metalness: 0.05,
    });
    const bay = new THREE.Mesh(new THREE.PlaneGeometry(BAY_WIDTH, BAY_LENGTH), bayMat);
    bay.rotation.x = -Math.PI / 2;
    bay.position.set(bayX, 0.125, cp.worldZ);
    bay.receiveShadow = true;
    scene.add(bay);

    const boardGroup = new THREE.Group();
    const bx = isRight ? ROAD_WIDTH * 0.5 + 5.6 : -ROAD_WIDTH * 0.5 - 5.6;
    boardGroup.position.set(bx, 0, cp.worldZ - 3.6);
    // Face more directly toward approaching cyclist for crystal-clear readability
    boardGroup.rotation.y = isRight ? -0.14 : 0.14;

    [-2.8, 2.8].forEach((px) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 4.9, 10), steelMat);
      pole.position.set(px, 2.45, -0.2);
      pole.castShadow = true;
      boardGroup.add(pole);
    });

    // Controlled metallic frame (crisp readable billboard right from the road)
    const frameMat = new THREE.MeshStandardMaterial({
      color: 0x1e3845,
      emissive: 0x2c8b99,
      emissiveIntensity: 0.28,
      metalness: 0.55,
      roughness: 0.35,
    });
    const housing = new THREE.Mesh(new THREE.BoxGeometry(8.2, 5.45, 0.34), frameMat);
    housing.position.set(0, 5.0, 0);
    housing.castShadow = true;
    boardGroup.add(housing);

    const shotTex = textureLoader.load(cp.image);
    shotTex.colorSpace = THREE.SRGBColorSpace;
    shotTex.anisotropy = 8;
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(7.75, 5.05),
      new THREE.MeshBasicMaterial({ map: shotTex, toneMapped: false })
    );
    screen.position.set(0, 5.0, 0.19);
    boardGroup.add(screen);

    scene.add(boardGroup);
    billboardRefs.push({ cp, bayMat, frameMat });
  });

  function updateWater(dt) {
    waterNormal.offset.y -= dt * 0.22;
    waterNormal.offset.x += dt * 0.04;
  }

  function refreshCheckpointVisuals(completedCount) {
    billboardRefs.forEach(({ cp, bayMat, frameMat }) => {
      const done = cp.id <= completedCount;
      bayMat.map.dispose();
      bayMat.map = createParkingBayTexture(done ? '✓' : 'P', done);
      bayMat.needsUpdate = true;
      frameMat.emissive.setHex(done ? 0x2f9e5f : 0x2c8b99);
    });
  }

  return { updateWater, refreshCheckpointVisuals };
}
