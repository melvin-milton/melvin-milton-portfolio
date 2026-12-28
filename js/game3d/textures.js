/**
 * Procedural PBR Texture & Noise Generators
 * --------------------------------------------------------------------------
 * Generates genuine albedo, normal, roughness, AO, facade, flow-water, and
 * contact-shadow textures directly via HTML5 Canvas so zero external image
 * requests are required for surface detail.
 */
import * as THREE from 'three';

function hash2(x, y) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

/**
 * Convert a grayscale heightfield buffer into a tangent-space normal map.
 */
function heightToNormalTexture(heightData, size, strength = 2.0) {
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const d = img.data;

  const sample = (x, y) => {
    const wx = ((x % size) + size) % size;
    const wy = ((y % size) + size) % size;
    return heightData[wy * size + wx];
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (sample(x + 1, y) - sample(x - 1, y)) * strength;
      const dy = (sample(x, y + 1) - sample(x, y - 1)) * strength;
      const nx = -dx;
      const ny = -dy;
      const nz = 1.0;
      const len = Math.hypot(nx, ny, nz);
      const i = (y * size + x) * 4;
      d[i] = Math.round(((nx / len) * 0.5 + 0.5) * 255);
      d[i + 1] = Math.round(((ny / len) * 0.5 + 0.5) * 255);
      d[i + 2] = Math.round(((nz / len) * 0.5 + 0.5) * 255);
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * Asphalt PBR texture set: albedo (with subtle lane wear), normal, roughness, AO.
 */
export function createAsphaltTextures() {
  const size = 512;
  const colCanvas = makeCanvas(size, size);
  const colCtx = colCanvas.getContext('2d');
  const colImg = colCtx.createImageData(size, size);

  const roughCanvas = makeCanvas(size, size);
  const roughCtx = roughCanvas.getContext('2d');
  const roughImg = roughCtx.createImageData(size, size);

  const height = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const fine = hash2(x * 1.15, y * 1.15);
      const med = hash2(Math.floor(x / 4), Math.floor(y / 4));
      const macro = hash2(Math.floor(x / 24), Math.floor(y / 24));
      const speck = fine * 0.55 + med * 0.3 + macro * 0.15;
      height[y * size + x] = speck;

      // Subtle tire wear tracks aligned to lanes
      const u = x / size;
      const track1 = Math.exp(-Math.pow((u - 0.25) * 14, 2));
      const track2 = Math.exp(-Math.pow((u - 0.75) * 14, 2));
      const wear = (track1 + track2) * 10;

      // Realistic daytime charcoal-slate asphalt
      const base = 66 + speck * 22 - wear;
      const i = (y * size + x) * 4;
      colImg.data[i] = Math.round(Math.max(0, Math.min(255, base)));
      colImg.data[i + 1] = Math.round(Math.max(0, Math.min(255, base + 2)));
      colImg.data[i + 2] = Math.round(Math.max(0, Math.min(255, base + 4)));
      colImg.data[i + 3] = 255;

      // Slightly smoother roughness along tire tracks
      const rough = Math.round(Math.max(145, Math.min(245, 200 + speck * 42 - wear * 3.5)));
      roughImg.data[i] = rough;
      roughImg.data[i + 1] = rough;
      roughImg.data[i + 2] = rough;
      roughImg.data[i + 3] = 255;
    }
  }
  colCtx.putImageData(colImg, 0, 0);
  roughCtx.putImageData(roughImg, 0, 0);

  // Subtle realistic hairline asphalt cracks
  colCtx.strokeStyle = 'rgba(28, 32, 36, 0.32)';
  colCtx.lineWidth = 1.2;
  for (let c = 0; c < 5; c++) {
    let cx = hash2(c, 9.1) * size;
    let cy = hash2(c, 3.7) * size;
    colCtx.beginPath();
    colCtx.moveTo(cx, cy);
    for (let s = 0; s < 10; s++) {
      cx += (hash2(c * 13 + s, 1.4) - 0.5) * 24;
      cy += hash2(c * 13 + s, 5.2) * 22;
      colCtx.lineTo(cx, cy);
    }
    colCtx.stroke();
  }

  const map = new THREE.CanvasTexture(colCanvas);
  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  const normalMap = heightToNormalTexture(height, size, 1.65);

  [map, roughnessMap, normalMap].forEach((t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(2, 68);
  });
  map.colorSpace = THREE.SRGBColorSpace;

  return { map, roughnessMap, normalMap };
}

/**
 * Procedural grass/roadside terrain textures with natural noise variation.
 */
export function createTerrainTextures() {
  const size = 256;
  const colCanvas = makeCanvas(size, size);
  const ctx = colCanvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const height = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n1 = hash2(x * 0.7, y * 0.7);
      const n2 = hash2(Math.floor(x / 6), Math.floor(y / 6));
      const v = n1 * 0.55 + n2 * 0.45;
      height[y * size + x] = v;

      const i = (y * size + x) * 4;
      img.data[i] = Math.round(18 + v * 26);
      img.data[i + 1] = Math.round(62 + v * 48);
      img.data[i + 2] = Math.round(52 + v * 34);
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const map = new THREE.CanvasTexture(colCanvas);
  const normalMap = heightToNormalTexture(height, size, 1.8);
  [map, normalMap].forEach((t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(16, 65);
  });
  map.colorSpace = THREE.SRGBColorSpace;
  return { map, normalMap };
}

/**
 * Concrete texture for sidewalks, curbs, and parking bays.
 */
export function createConcreteTextures() {
  const size = 128;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const height = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const v = hash2(x, y) * 0.6 + hash2(Math.floor(x / 8), Math.floor(y / 8)) * 0.4;
      height[y * size + x] = v;
      const base = 78 + v * 34;
      const i = (y * size + x) * 4;
      img.data[i] = base * 0.9;
      img.data[i + 1] = base * 1.04;
      img.data[i + 2] = base * 1.1;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const map = new THREE.CanvasTexture(c);
  const normalMap = heightToNormalTexture(height, size, 1.2);
  [map, normalMap].forEach((t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(2, 4);
  });
  map.colorSpace = THREE.SRGBColorSpace;
  return { map, normalMap };
}

/**
 * Architectural window facade texture for roadside 3D buildings.
 */
export function createFacadeTexture(variant = 0) {
  const c = makeCanvas(256, 512);
  const ctx = c.getContext('2d');
  const palettes = [
    ['#d4cfc5', '#8fb4cc'], // warm limestone + sky-reflecting glass
    ['#b8bec4', '#729bb8'], // modern pale concrete + blue glass
    ['#c9a68c', '#82a3b8'], // soft muted terracotta
    ['#8d98a3', '#a5c6db'], // brushed architectural slate
  ];
  const [wall, winGlass] = palettes[variant % palettes.length];
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, 256, 512);

  // Subtle vertical pilasters & horizontal floor bands
  ctx.fillStyle = 'rgba(0,0,0,0.06)';
  for (let x = 0; x < 256; x += 64) {
    ctx.fillRect(x, 0, 4, 512);
  }
  for (let y = 0; y < 512; y += 52) {
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(0, y, 256, 3);
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.fillRect(0, y + 3, 256, 3);
  }

  for (let row = 0; row < 9; row++) {
    for (let col = 0; col < 5; col++) {
      const rx = 17 + col * 46;
      const ry = 14 + row * 50;
      // Window frame recess
      ctx.fillStyle = '#38434c';
      ctx.fillRect(rx, ry, 34, 34);
      // Daytime sky-reflective window pane
      const shade = hash2(col + variant * 5, row + 2);
      ctx.fillStyle = shade > 0.45 ? winGlass : '#4a6578';
      ctx.fillRect(rx + 3, ry + 3, 28, 28);
      // Diagonal sky highlight
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.fillRect(rx + 5, ry + 5, 9, 24);
      // Subtle balcony/sill ledge
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(rx - 2, ry + 34, 38, 4);
    }
  }

  // Ground-floor recessed storefront / lobby door strip
  ctx.fillStyle = '#2d3740';
  ctx.fillRect(0, 456, 256, 56);
  ctx.fillStyle = '#5c7c91';
  for (let i = 0; i < 4; i++) {
    ctx.fillRect(16 + i * 60, 464, 42, 42);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * Soft radial ambient occlusion contact shadow texture.
 */
export function createContactShadowTexture() {
  const size = 128;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 6, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(0, 0, 0, 0.55)');
  g.addColorStop(0.55, 'rgba(0, 0, 0, 0.22)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(c);
}

/**
 * Animated caustic / flow-mapped shimmer texture for roadside water channel.
 */
export function createFlowWaterNormal() {
  const size = 128;
  const height = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size) * Math.PI * 2;
      const v = (y / size) * Math.PI * 2;
      height[y * size + x] =
        0.5 +
        0.25 * Math.sin(u * 3 + v * 2) +
        0.2 * Math.cos(u * 5 - v * 4) +
        0.1 * hash2(x, y);
    }
  }
  return heightToNormalTexture(height, size, 1.8);
}

/**
 * Painted parking bay surface texture with crisp cyan "P" marking.
 */
export function createParkingBayTexture(label = 'P', done = false) {
  const c = makeCanvas(256, 512);
  const ctx = c.getContext('2d');

  ctx.fillStyle = done ? '#133d33' : '#143848';
  ctx.fillRect(0, 0, 256, 512);

  // Subtle asphalt grain
  for (let i = 0; i < 1200; i++) {
    const x = hash2(i, 1.3) * 256;
    const y = hash2(i, 4.7) * 512;
    ctx.fillStyle = 'rgba(255,255,255,0.04)';
    ctx.fillRect(x, y, 2, 2);
  }

  // Border dashes
  ctx.strokeStyle = done ? '#4ade80' : '#6ce1ea';
  ctx.lineWidth = 10;
  ctx.setLineDash([28, 18]);
  ctx.strokeRect(10, 10, 236, 492);
  ctx.setLineDash([]);

  // Center bay marker
  ctx.fillStyle = done ? 'rgba(74, 222, 128, 0.85)' : 'rgba(108, 225, 234, 0.88)';
  ctx.font = '800 124px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 128, 256);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Alpha-tested layered leaf-cluster texture for natural tree crowns that cast
 * realistic dappled shadows across the asphalt road.
 */
export function createLeafClusterTexture() {
  const size = 256;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  const colors = ['#2e5d30', '#3d7438', '#4f8c42', '#64a14c', '#264d29'];
  for (let i = 0; i < 62; i++) {
    const angle = hash2(i, 1.7) * Math.PI * 2;
    const dist = Math.sqrt(hash2(i, 5.1)) * (size * 0.34);
    const lx = size * 0.5 + Math.cos(angle) * dist;
    const ly = size * 0.5 + Math.sin(angle) * dist;
    const rx = 14 + hash2(i, 2.3) * 18;
    const ry = 8 + hash2(i, 8.9) * 10;
    const rot = hash2(i, 3.3) * Math.PI;

    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(rot);
    ctx.fillStyle = colors[Math.floor(hash2(i, 7.1) * colors.length)];
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Subtle woven cotton fabric normal map for realistic cyclist shirt & trousers.
 */
export function createFabricNormalTexture() {
  const size = 64;
  const height = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const weave = ((x + y) % 2 === 0 ? 0.55 : 0.45) + (hash2(x, y) - 0.5) * 0.25;
      height[y * size + x] = weave;
    }
  }
  const tex = heightToNormalTexture(height, size, 0.9);
  tex.repeat.set(4, 4);
  return tex;
}

/**
 * Crisp realistic Indian registration plate texture (e.g. "KL 07 CK 2481").
 */
export function createLicensePlateTexture(text = 'KL 07 CK 2481') {
  const c = makeCanvas(256, 64);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f2f2ee';
  ctx.fillRect(0, 0, 256, 64);
  ctx.strokeStyle = '#222830';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 252, 60);
  // Subtle blue IND strip on left
  ctx.fillStyle = '#1b50a1';
  ctx.fillRect(4, 4, 24, 56);
  ctx.fillStyle = '#1a1e24';
  ctx.font = '800 28px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 140, 34);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Soft daytime cloud sky texture for the sky dome.
 */
export function createCloudSkyTexture() {
  const c = makeCanvas(1024, 512);
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0.0, '#3e79b8');
  g.addColorStop(0.32, '#78aad8');
  g.addColorStop(0.56, '#c2dbee');
  g.addColorStop(0.75, '#e2ebf0');
  g.addColorStop(1.0, '#cfdce4');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 512);

  // Soft sunlit cumulus clouds
  for (let i = 0; i < 48; i++) {
    const cx = hash2(i, 1.9) * 1024;
    const cy = 70 + hash2(i, 4.3) * 190;
    const rw = 48 + hash2(i, 2.7) * 95;
    const rh = 16 + hash2(i, 6.2) * 32;
    const grad = ctx.createRadialGradient(cx, cy - rh * 0.2, rw * 0.1, cx, cy, rw);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.72)');
    grad.addColorStop(0.55, 'rgba(242, 247, 252, 0.36)');
    grad.addColorStop(1, 'rgba(220, 234, 245, 0)');
    ctx.fillStyle = grad;
    ctx.save();
    ctx.scale(1, rh / rw);
    ctx.beginPath();
    ctx.arc(cx, cy * (rw / rh), rw, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
