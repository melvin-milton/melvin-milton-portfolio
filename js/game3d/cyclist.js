/**
 * Articulated 3D Cyclist & Bicycle Rig
 * --------------------------------------------------------------------------
 * Faithfully modeled from Melvin Milton's character reference:
 *  - Curly black hair, warm skin tone (subtle subsurface-like sheen)
 *  - Light grey rolled-sleeve button-down shirt, black smartwatch (left wrist)
 *  - Dark charcoal cargo pants with pockets, grey-and-white low-top sneakers
 *  - Brushed silver/black mountain bike with rotating spoked wheels,
 *    turning front fork & handlebars, rotating crankset & pedals
 *  - Analytical 2-bone IK leg solver locks both feet cleanly to the moving
 *    pedals so legs pedal naturally synchronized with bicycle velocity.
 */
import * as THREE from 'three';
import { createFabricNormalTexture } from './textures.js';

const WHEEL_RADIUS = 0.34;
const CRANK_LENGTH = 0.17;
const THIGH_LEN = 0.42;
const SHIN_LEN = 0.42;

/**
 * Helper: build a spoked bicycle wheel rotated around local X axis.
 */
function createSpokedWheel(tireMat, rimMat, spokeMat) {
  const wheel = new THREE.Group();

  const tire = new THREE.Mesh(
    new THREE.TorusGeometry(WHEEL_RADIUS, 0.042, 12, 28),
    tireMat
  );
  tire.rotation.y = Math.PI / 2;
  tire.castShadow = true;
  wheel.add(tire);

  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(WHEEL_RADIUS - 0.042, 0.014, 8, 24),
    rimMat
  );
  rim.rotation.y = Math.PI / 2;
  wheel.add(rim);

  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.032, 0.1, 12),
    rimMat
  );
  hub.rotation.z = Math.PI / 2;
  wheel.add(hub);

  const spokeGeo = new THREE.CylinderGeometry(0.004, 0.004, (WHEEL_RADIUS - 0.05) * 2, 4);
  for (let i = 0; i < 6; i++) {
    const spoke = new THREE.Mesh(spokeGeo, spokeMat);
    spoke.rotation.x = (i * Math.PI) / 6;
    wheel.add(spoke);
  }
  return wheel;
}

/**
 * Helper: connect two 3D points with a cylinder tube.
 */
function createTube(pA, pB, radius, material) {
  const dir = new THREE.Vector3().subVectors(pB, pA);
  const len = dir.length();
  const geo = new THREE.CylinderGeometry(radius, radius, len, 10);
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.copy(pA).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  mesh.castShadow = true;
  return mesh;
}

/**
 * Analytical 2-bone IK solver in the sagittal (Y-Z) plane.
 * Returns knee world-local coordinates relative to hip.
 */
function solveKnee(hipY, hipZ, footY, footZ, L1, L2) {
  const dy = footY - hipY;
  const dz = footZ - hipZ;
  const dist = Math.max(0.15, Math.min(L1 + L2 - 0.01, Math.hypot(dy, dz)));
  const baseAngle = Math.atan2(dy, dz);
  const cosAngle = THREE.MathUtils.clamp((L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist), -1, 1);
  // Knee bends forward (negative Z direction is forward up the road)
  const kneeAngle = baseAngle - Math.acos(cosAngle);
  return {
    y: hipY + Math.sin(kneeAngle) * L1,
    z: hipZ + Math.cos(kneeAngle) * L1,
  };
}

export function createCyclistRig(contactShadowTex) {
  const root = new THREE.Group();
  const leanGroup = new THREE.Group();
  root.add(leanGroup);

  /* Materials faithful to Melvin's reference */
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0xc8d2da,
    metalness: 0.78,
    roughness: 0.28,
  });
  const blackMetalMat = new THREE.MeshStandardMaterial({
    color: 0x1d232a,
    metalness: 0.5,
    roughness: 0.45,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x15181c,
    roughness: 0.92,
    metalness: 0.05,
  });
  const spokeMat = new THREE.MeshStandardMaterial({
    color: 0x9aa6b0,
    metalness: 0.85,
    roughness: 0.25,
  });
  const fabricNormal = createFabricNormalTexture();
  const shirtMat = new THREE.MeshStandardMaterial({
    color: 0xa4a9ab,
    normalMap: fabricNormal,
    normalScale: new THREE.Vector2(0.35, 0.35),
    roughness: 0.84,
    metalness: 0.03,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: 0x262b30,
    normalMap: fabricNormal,
    normalScale: new THREE.Vector2(0.4, 0.4),
    roughness: 0.9,
    metalness: 0.02,
  });
  const skinMat = new THREE.MeshPhysicalMaterial({
    color: 0xc68a62,
    roughness: 0.62,
    metalness: 0.02,
    sheen: 0.35, // subtle warm subsurface-like skin scattering look
    sheenColor: new THREE.Color(0xffb58a),
    sheenRoughness: 0.7,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x14161a,
    roughness: 0.88,
  });
  const shoeMainMat = new THREE.MeshStandardMaterial({ color: 0xe6e6e4, roughness: 0.65 });
  const shoeAccentMat = new THREE.MeshStandardMaterial({ color: 0x3f454c, roughness: 0.72 });

  /* Ground contact shadow (AO) */
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15, 2.2),
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
    })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.018;
  root.add(shadowPlane);

  /* ---- Bicycle Frame Points (forward = -Z) ---- */
  const rearAxle = new THREE.Vector3(0, WHEEL_RADIUS, 0.56);
  const frontAxle = new THREE.Vector3(0, WHEEL_RADIUS, -0.58);
  const bb = new THREE.Vector3(0, 0.32, 0.08);
  const seatCluster = new THREE.Vector3(0, 0.82, 0.24);
  const headTop = new THREE.Vector3(0, 0.88, -0.34);
  const headBottom = new THREE.Vector3(0, 0.68, -0.4);

  const rearWheel = createSpokedWheel(tireMat, frameMat, spokeMat);
  rearWheel.position.copy(rearAxle);
  leanGroup.add(rearWheel);

  // Frame tubes
  leanGroup.add(createTube(bb, seatCluster, 0.024, frameMat));
  leanGroup.add(createTube(bb, headBottom, 0.026, frameMat));
  leanGroup.add(createTube(seatCluster, headTop, 0.022, frameMat));
  leanGroup.add(createTube(headBottom, headTop, 0.026, frameMat));
  leanGroup.add(createTube(new THREE.Vector3(-0.055, rearAxle.y, rearAxle.z), new THREE.Vector3(-0.04, bb.y, bb.z), 0.014, frameMat));
  leanGroup.add(createTube(new THREE.Vector3(0.055, rearAxle.y, rearAxle.z), new THREE.Vector3(0.04, bb.y, bb.z), 0.014, frameMat));
  leanGroup.add(createTube(new THREE.Vector3(-0.055, rearAxle.y, rearAxle.z), seatCluster, 0.013, frameMat));
  leanGroup.add(createTube(new THREE.Vector3(0.055, rearAxle.y, rearAxle.z), seatCluster, 0.013, frameMat));

  // Seatpost & saddle
  const saddleTop = new THREE.Vector3(0, 0.96, 0.28);
  leanGroup.add(createTube(seatCluster, saddleTop, 0.017, blackMetalMat));
  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.048, 0.26), blackMetalMat);
  saddle.position.copy(saddleTop);
  saddle.castShadow = true;
  leanGroup.add(saddle);

  // Subtle rear red LED tail reflector
  const tailLight = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 0.03, 0.02),
    new THREE.MeshStandardMaterial({ color: 0xff3b3b, emissive: 0xff2a2a, emissiveIntensity: 2.2 })
  );
  tailLight.position.set(0, 0.87, 0.31);
  leanGroup.add(tailLight);

  /* ---- Steering Fork + Front Wheel + Handlebars ---- */
  const forkPivot = new THREE.Group();
  forkPivot.position.copy(headTop);
  leanGroup.add(forkPivot);

  const forkLen = 0.54;
  const localFrontAxle = new THREE.Vector3(0, frontAxle.y - headTop.y, frontAxle.z - headTop.z);
  forkPivot.add(createTube(new THREE.Vector3(-0.05, -0.14, -0.05), new THREE.Vector3(-0.055, localFrontAxle.y, localFrontAxle.z), 0.016, frameMat));
  forkPivot.add(createTube(new THREE.Vector3(0.05, -0.14, -0.05), new THREE.Vector3(0.055, localFrontAxle.y, localFrontAxle.z), 0.016, frameMat));
  forkPivot.add(createTube(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.12, -0.04), 0.02, blackMetalMat));

  const handlebarBar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.016, 0.016, 0.68, 10),
    blackMetalMat
  );
  handlebarBar.rotation.z = Math.PI / 2;
  handlebarBar.position.set(0, 0.13, -0.04);
  handlebarBar.castShadow = true;
  forkPivot.add(handlebarBar);

  // Small front headlight
  const bikeLight = new THREE.Mesh(
    new THREE.CylinderGeometry(0.028, 0.032, 0.06, 10),
    new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xe6faff, emissiveIntensity: 2.0 })
  );
  bikeLight.rotation.x = Math.PI / 2;
  bikeLight.position.set(0, 0.11, -0.11);
  forkPivot.add(bikeLight);

  const frontWheel = createSpokedWheel(tireMat, frameMat, spokeMat);
  frontWheel.position.copy(localFrontAxle);
  forkPivot.add(frontWheel);

  /* ---- Crankset & Pedals ---- */
  const crankGroup = new THREE.Group();
  crankGroup.position.copy(bb);
  leanGroup.add(crankGroup);

  const chainring = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.09, 0.015, 18),
    blackMetalMat
  );
  chainring.rotation.z = Math.PI / 2;
  chainring.position.x = 0.055;
  crankGroup.add(chainring);

  const leftCrank = createTube(new THREE.Vector3(-0.08, 0, 0), new THREE.Vector3(-0.08, 0, -CRANK_LENGTH), 0.012, blackMetalMat);
  const rightCrank = createTube(new THREE.Vector3(0.08, 0, 0), new THREE.Vector3(0.08, 0, CRANK_LENGTH), 0.012, blackMetalMat);
  crankGroup.add(leftCrank, rightCrank);

  const pedalGeo = new THREE.BoxGeometry(0.09, 0.022, 0.075);
  const leftPedal = new THREE.Mesh(pedalGeo, blackMetalMat);
  leftPedal.position.set(-0.125, 0, -CRANK_LENGTH);
  const rightPedal = new THREE.Mesh(pedalGeo, blackMetalMat);
  rightPedal.position.set(0.125, 0, CRANK_LENGTH);
  crankGroup.add(leftPedal, rightPedal);

  /* ---- Articulated 3D Cyclist (Melvin Milton) ---- */
  const cyclist = new THREE.Group();
  leanGroup.add(cyclist);

  // Pelvis seated naturally on saddle
  const hipBase = new THREE.Vector3(0, 1.03, 0.27);
  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.2), pantsMat);
  pelvis.position.copy(hipBase);
  pelvis.castShadow = true;
  cyclist.add(pelvis);

  // Torso (grey button-down shirt leaning naturally toward handlebars)
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 1.09, 0.25);
  torsoPivot.rotation.x = -0.34;
  cyclist.add(torsoPivot);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.48, 0.2), shirtMat);
  torso.position.set(0, 0.24, 0);
  torso.castShadow = true;
  torsoPivot.add(torso);

  // Collar
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.06, 12), shirtMat);
  collar.position.set(0, 0.49, 0);
  torsoPivot.add(collar);

  // Neck + Head
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.07, 0.1, 10), skinMat);
  neck.position.set(0, 0.54, 0);
  torsoPivot.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 18, 16), skinMat);
  head.position.set(0, 0.67, -0.02);
  head.castShadow = true;
  torsoPivot.add(head);

  // Ears
  const earGeo = new THREE.SphereGeometry(0.032, 8, 8);
  const earL = new THREE.Mesh(earGeo, skinMat);
  earL.position.set(-0.14, 0.66, -0.01);
  const earR = new THREE.Mesh(earGeo, skinMat);
  earR.position.set(0.14, 0.66, -0.01);
  torsoPivot.add(earL, earR);

  // Curly black hair cluster matching reference silhouette
  const hairGroup = new THREE.Group();
  hairGroup.position.set(0, 0.72, 0.02);
  const curlOffsets = [
    [0, 0.09, 0, 0.11], [-0.09, 0.07, 0.03, 0.09], [0.09, 0.07, 0.03, 0.09],
    [-0.1, 0.02, -0.03, 0.08], [0.1, 0.02, -0.03, 0.08], [0, 0.05, 0.08, 0.1],
    [-0.07, 0.0, 0.09, 0.085], [0.07, 0.0, 0.09, 0.085], [0, -0.04, 0.09, 0.08],
    [0, 0.09, -0.07, 0.09], [-0.08, 0.08, -0.07, 0.08], [0.08, 0.08, -0.07, 0.08],
  ];
  curlOffsets.forEach(([x, y, z, r]) => {
    const c = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 10), hairMat);
    c.position.set(x, y, z);
    c.castShadow = true;
    hairGroup.add(c);
  });
  torsoPivot.add(hairGroup);

  // Arms reaching forward to handlebar grips (left arm includes black smartwatch!)
  function createArm(side) {
    const xS = side * 0.23;
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.048, 0.27, 10), shirtMat);
    upper.castShadow = true;
    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.035, 0.28, 10), skinMat);
    forearm.castShadow = true;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 8), skinMat);
    const armGroup = { side, xS, upper, forearm, hand };
    cyclist.add(upper, forearm, hand);

    if (side === -1) {
      const watch = new THREE.Mesh(
        new THREE.BoxGeometry(0.082, 0.032, 0.06),
        blackMetalMat
      );
      armGroup.watch = watch;
      cyclist.add(watch);
    }
    return armGroup;
  }

  const leftArm = createArm(-1);
  const rightArm = createArm(1);

  // Dynamic leg meshes driven by analytical IK solver
  function createLeg(side) {
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.062, THIGH_LEN, 12), pantsMat);
    thigh.castShadow = true;
    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 10), pantsMat);
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.048, SHIN_LEN, 12), pantsMat);
    shin.castShadow = true;

    // Sneaker (grey & white low-top)
    const shoe = new THREE.Group();
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.038, 0.22), shoeMainMat);
    sole.position.set(0, 0.019, -0.02);
    const upperShoe = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.06, 0.19), shoeAccentMat);
    upperShoe.position.set(0, 0.062, -0.01);
    const heel = new THREE.Mesh(new THREE.BoxGeometry(0.106, 0.05, 0.06), shoeMainMat);
    heel.position.set(0, 0.06, 0.06);
    shoe.add(sole, upperShoe, heel);

    cyclist.add(thigh, knee, shin, shoe);
    return { side, x: side * 0.135, thigh, knee, shin, shoe };
  }

  const leftLeg = createLeg(-1);
  const rightLeg = createLeg(1);

  function placeSegment(mesh, a, b) {
    const dir = new THREE.Vector3().subVectors(b, a);
    mesh.position.copy(a).addScaledVector(dir, 0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  }

  let crankAngle = 0;
  let crankVel = 0;
  let steerAngle = 0;

  function updateLegIK(leg, pedalWorldY, pedalWorldZ) {
    const hip = new THREE.Vector3(leg.x, hipBase.y, hipBase.z);
    const foot = new THREE.Vector3(leg.x, pedalWorldY + 0.04, pedalWorldZ);
    const k = solveKnee(hip.y, hip.z, foot.y, foot.z, THIGH_LEN, SHIN_LEN);
    const kneePt = new THREE.Vector3(leg.x, k.y, k.z);

    placeSegment(leg.thigh, hip, kneePt);
    leg.knee.position.copy(kneePt);
    placeSegment(leg.shin, kneePt, foot);
    leg.shoe.position.set(foot.x, pedalWorldY, pedalWorldZ);
  }

  function updateArms(steer) {
    [leftArm, rightArm].forEach((arm) => {
      const shoulderLocal = new THREE.Vector3(arm.xS, 0.42, 0.0);
      const shoulder = shoulderLocal.applyMatrix4(torsoPivot.matrixWorld);
      // Convert back to leanGroup space
      leanGroup.worldToLocal(shoulder);

      const gripLocal = new THREE.Vector3(arm.side * 0.28, 0.14, -0.04);
      const grip = gripLocal.applyAxisAngle(new THREE.Vector3(0, 1, 0), steer).add(forkPivot.position);

      const elbow = new THREE.Vector3(
        (shoulder.x + grip.x) * 0.5 + arm.side * 0.06,
        (shoulder.y + grip.y) * 0.5 - 0.06,
        (shoulder.z + grip.z) * 0.5 + 0.08
      );
      placeSegment(arm.upper, shoulder, elbow);
      placeSegment(arm.forearm, elbow, grip);
      arm.hand.position.copy(grip);
      if (arm.watch) {
        arm.watch.position.lerpVectors(elbow, grip, 0.8);
      }
    });
  }

  // Initial pose update
  root.updateMatrixWorld(true);

  function updateAnimation(dt, speedMps, steerInput) {
    // Rotate wheels strictly proportional to bicycle speed
    const wheelDelta = (speedMps * dt) / WHEEL_RADIUS;
    rearWheel.rotation.x -= wheelDelta;
    frontWheel.rotation.x -= wheelDelta;

    // Comfortable, slower, natural cycling cadence (smooth ramp down to stop)
    const targetCrankVel =
      Math.abs(speedMps) > 0.15 ? -speedMps / (WHEEL_RADIUS * 2.15) : 0;
    crankVel += (targetCrankVel - crankVel) * Math.min(1, dt * 6.5);
    if (Math.abs(crankVel) < 0.02 && Math.abs(speedMps) <= 0.15) {
      crankVel = 0;
    }
    crankAngle += crankVel * dt;
    crankGroup.rotation.x = crankAngle;

    // Keep pedals level relative to ground
    leftPedal.rotation.x = -crankAngle;
    rightPedal.rotation.x = -crankAngle;

    // Smooth steering & bicycle leaning
    const targetSteer = -steerInput * 0.28;
    steerAngle += (targetSteer - steerAngle) * Math.min(1, dt * 9);
    forkPivot.rotation.y = steerAngle;

    const targetLean = -steerInput * 0.11;
    leanGroup.rotation.z += (targetLean - leanGroup.rotation.z) * Math.min(1, dt * 8);

    // Subtle natural upper-body pedalling sway synchronized to cadence
    const swayAmt = Math.min(1, Math.abs(crankVel) / 6.0);
    torsoPivot.rotation.z = Math.sin(crankAngle) * 0.036 * swayAmt;
    pelvis.position.y = hipBase.y + Math.abs(Math.sin(crankAngle)) * 0.012 * swayAmt;

    // Solve left & right leg IK from current crank angle
    const leftPedalY = bb.y + Math.sin(crankAngle) * CRANK_LENGTH;
    const leftPedalZ = bb.z - Math.cos(crankAngle) * CRANK_LENGTH;
    const rightPedalY = bb.y + Math.sin(crankAngle + Math.PI) * CRANK_LENGTH;
    const rightPedalZ = bb.z - Math.cos(crankAngle + Math.PI) * CRANK_LENGTH;

    updateLegIK(leftLeg, leftPedalY, leftPedalZ);
    updateLegIK(rightLeg, rightPedalY, rightPedalZ);

    leanGroup.updateMatrixWorld(true);
    updateArms(steerAngle);
  }

  // Run one initial pose tick so cyclist starts seated naturally with feet on pedals
  updateAnimation(0.016, 0, 0);

  return {
    root,
    updateAnimation,
  };
}
