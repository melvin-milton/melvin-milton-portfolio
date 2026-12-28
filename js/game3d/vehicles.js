/**
 * Detailed Semi-Realistic 3D Traffic Vehicles (Cars, Buses, Motorcycles)
 * --------------------------------------------------------------------------
 * Upgraded from flat boxes to contoured ExtrudeGeometry sedan profiles with
 * sloped hoods, angled windshields, wheel arches, chrome trim, license plates,
 * side mirrors, alloy rims, clearcoat paint, subtle daytime lamps & rotating
 * wheels.
 */
import * as THREE from 'three';
import { createLicensePlateTexture } from './textures.js';

const PLATE_TEXTS = [
  'KL 07 CK 2481',
  'KL 07 DB 4109',
  'KL 43 M 8821',
  'KL 07 BT 1904',
  'KL 39 E 5532',
];
let plateIdx = 0;

function makeAlloyWheel(radius, width, tireMat, rimMat) {
  const g = new THREE.Group();
  const tire = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, width, 22),
    tireMat
  );
  tire.rotation.z = Math.PI / 2;
  tire.castShadow = true;

  const rim = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.62, radius * 0.62, width + 0.015, 16),
    rimMat
  );
  rim.rotation.z = Math.PI / 2;

  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.18, radius * 0.18, width + 0.03, 10),
    tireMat
  );
  hub.rotation.z = Math.PI / 2;

  // 5-spoke accent bar so wheel rotation reads clearly
  const spokeGeo = new THREE.BoxGeometry(width + 0.025, radius * 1.15, 0.045);
  const spokeA = new THREE.Mesh(spokeGeo, rimMat);
  const spokeB = new THREE.Mesh(spokeGeo, rimMat);
  spokeB.rotation.x = Math.PI / 2;

  g.add(tire, rim, hub, spokeA, spokeB);
  return g;
}

/**
 * Contoured side-profile sedan silhouette extruded along X axis.
 * Local +Z is FRONT, -Z is REAR.
 */
function createSedanBodyGeometry() {
  const s = new THREE.Shape();
  s.moveTo(-2.05, 0.32); // rear bottom
  s.lineTo(-2.12, 0.68); // rear bumper
  s.lineTo(-2.02, 0.96); // trunk lip
  s.lineTo(-1.32, 1.02); // trunk deck
  s.lineTo(-0.84, 1.44); // sloped rear glass
  s.lineTo(0.42, 1.46);  // cabin roof
  s.lineTo(1.06, 1.02);  // sloped front windshield
  s.lineTo(1.94, 0.92);  // sculpted hood
  s.lineTo(2.14, 0.68);  // front nose
  s.lineTo(2.08, 0.32);  // front lower lip
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 1.72,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 3,
  });
  // Rotate so shape's X maps to Z (length) and depth X centers around 0
  geo.translate(0, 0, -0.86);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

const SEDAN_GEO = createSedanBodyGeometry();

export function createVehicleMesh(kind, colorHex, contactShadowTex) {
  const group = new THREE.Group();
  const wheels = [];

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    metalness: 0.45,
    roughness: 0.26,
    clearcoat: 0.92,
    clearcoatRoughness: 0.12,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x222830, roughness: 0.65, metalness: 0.25 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd9e1e8, metalness: 0.92, roughness: 0.16 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x1a3040,
    metalness: 0.25,
    roughness: 0.06,
    reflectivity: 1.0,
    clearcoat: 1.0,
  });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x1a1e22, roughness: 0.92 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xc8d2da, metalness: 0.85, roughness: 0.22 });

  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xf6f8fa,
    emissive: 0xfff0cc,
    emissiveIntensity: 0.24,
    roughness: 0.18,
  });
  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0xbd2626,
    emissive: 0xd92424,
    emissiveIntensity: 0.52,
    roughness: 0.22,
  });

  // Soft AO contact shadow
  const shadowW = kind === 'bus' ? 2.9 : kind === 'moto' ? 1.05 : 2.38;
  const shadowL = kind === 'bus' ? 7.6 : kind === 'moto' ? 2.4 : 4.8;
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(shadowW, shadowL),
    new THREE.MeshBasicMaterial({ map: contactShadowTex, transparent: true, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.018;
  group.add(shadow);

  if (kind === 'car') {
    const body = new THREE.Mesh(SEDAN_GEO, paintMat);
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    // Side greenhouse window strips
    [-0.93, 0.93].forEach((x) => {
      const sideWin = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.36, 1.56), glassMat);
      sideWin.position.set(x, 1.21, -0.18);
      group.add(sideWin);
    });

    // Angled front & rear windshields
    const frontGlass = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.06, 0.84), glassMat);
    frontGlass.position.set(0, 1.23, 0.72);
    frontGlass.rotation.x = 0.62;
    const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.06, 0.74), glassMat);
    rearGlass.position.set(0, 1.22, -1.04);
    rearGlass.rotation.x = -0.68;
    group.add(frontGlass, rearGlass);

    // Side mirrors
    [-1.02, 1.02].forEach((x) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.11, 0.15), paintMat);
      m.position.set(x, 1.02, 0.66);
      group.add(m);
    });

    // Grille & chrome trim
    const grille = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.22, 0.06), trimMat);
    grille.position.set(0, 0.62, 2.15);
    const chromeStrip = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.035, 0.04), chromeMat);
    chromeStrip.position.set(0, 0.74, 2.17);
    const rearChrome = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.035, 0.04), chromeMat);
    rearChrome.position.set(0, 0.78, -2.14);
    group.add(grille, chromeStrip, rearChrome);

    // Registration plate on rear & front
    const plateTex = createLicensePlateTexture(PLATE_TEXTS[plateIdx++ % PLATE_TEXTS.length]);
    const plateMat = new THREE.MeshBasicMaterial({ map: plateTex });
    const plateRear = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.14), plateMat);
    plateRear.position.set(0, 0.56, -2.17);
    plateRear.rotation.y = Math.PI;
    const plateFront = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.14), plateMat);
    plateFront.position.set(0, 0.48, 2.17);
    group.add(plateRear, plateFront);

    // Alloy wheels
    [[-0.9, 0.34, 1.32], [0.9, 0.34, 1.32], [-0.9, 0.34, -1.3], [0.9, 0.34, -1.3]].forEach(([x, y, z]) => {
      const w = makeAlloyWheel(0.34, 0.24, tireMat, rimMat);
      w.position.set(x, y, z);
      group.add(w);
      wheels.push(w);
    });

    // Headlights & Taillights
    [-0.68, 0.68].forEach((x) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.13, 0.07), headlightMat);
      hl.position.set(x, 0.73, 2.12);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.13, 0.07), taillightMat);
      tl.position.set(x, 0.78, -2.11);
      group.add(hl, tl);
    });

    return { group, wheels, halfW: 0.96, halfL: 2.18, radius: 0.34 };
  }

  if (kind === 'bus') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.24, 2.3, 6.45), paintMat);
    body.position.y = 1.54;
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    const roofAC = new THREE.Mesh(
      new THREE.BoxGeometry(1.3, 0.22, 1.9),
      new THREE.MeshStandardMaterial({ color: 0xe6eaee, roughness: 0.55 })
    );
    roofAC.position.set(0, 2.79, 0.25);
    group.add(roofAC);

    // Front destination strip & reflective wraparound glass
    const dest = new THREE.Mesh(
      new THREE.BoxGeometry(1.6, 0.22, 0.06),
      new THREE.MeshBasicMaterial({ color: 0x161b20 })
    );
    dest.position.set(0, 2.48, 3.24);
    const frontGlass = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.88, 0.08), glassMat);
    frontGlass.position.set(0, 1.92, 3.22);
    const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(2.28, 0.78, 5.4), glassMat);
    sideGlass.position.set(0, 1.92, -0.05);
    const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.68, 0.08), glassMat);
    rearGlass.position.set(0, 1.98, -3.22);
    group.add(dest, frontGlass, sideGlass, rearGlass);

    // Tall bus side mirrors
    [-1.24, 1.24].forEach((x) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.34, 0.14), trimMat);
      m.position.set(x, 1.88, 3.12);
      group.add(m);
    });

    const bumper = new THREE.Mesh(new THREE.BoxGeometry(2.28, 0.28, 0.18), trimMat);
    bumper.position.set(0, 0.48, 3.24);
    group.add(bumper);

    [[-1.02, 0.44, 1.98], [1.02, 0.44, 1.98], [-1.02, 0.44, -1.98], [1.02, 0.44, -1.98]].forEach(([x, y, z]) => {
      const w = makeAlloyWheel(0.44, 0.28, tireMat, rimMat);
      w.position.set(x, y, z);
      group.add(w);
      wheels.push(w);
    });

    [-0.78, 0.78].forEach((x) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.06), headlightMat);
      hl.position.set(x, 0.78, 3.25);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.16, 0.06), taillightMat);
      tl.position.set(x, 0.78, -3.25);
      group.add(hl, tl);
    });
    return { group, wheels, halfW: 1.13, halfL: 3.28, radius: 0.44 };
  }

  // Detailed Motorcycle & Rider
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.72, 12), paintMat);
  tank.rotation.x = Math.PI / 2;
  tank.position.set(0, 0.78, 0.15);
  tank.castShadow = true;
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.14, 0.72), trimMat);
  seat.position.set(0, 0.68, -0.35);
  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.9, 8), chromeMat);
  exhaust.rotation.x = Math.PI / 2;
  exhaust.position.set(0.24, 0.4, -0.32);
  const bars = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.68, 8), trimMat);
  bars.rotation.z = Math.PI / 2;
  bars.position.set(0, 1.02, 0.46);
  group.add(tank, seat, exhaust, bars);

  const rider = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.62, 0.3),
    new THREE.MeshStandardMaterial({ color: 0x222a32, roughness: 0.82 })
  );
  rider.position.set(0, 1.16, -0.06);
  rider.castShadow = true;
  const helmet = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 14, 14),
    new THREE.MeshPhysicalMaterial({ color: 0x1d2329, clearcoat: 0.95, roughness: 0.18 })
  );
  helmet.position.set(0, 1.6, 0.0);
  helmet.castShadow = true;
  group.add(rider, helmet);

  [0.72, -0.72].forEach((z) => {
    const w = makeAlloyWheel(0.32, 0.14, tireMat, rimMat);
    w.position.set(0, 0.32, z);
    group.add(w);
    wheels.push(w);
  });

  const hl = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 10), headlightMat);
  hl.position.set(0, 0.88, 0.74);
  const tl = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.05), taillightMat);
  tl.position.set(0, 0.8, -0.74);
  group.add(hl, tl);

  return { group, wheels, halfW: 0.44, halfL: 1.1, radius: 0.32 };
}
