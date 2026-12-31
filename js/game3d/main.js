/**
 * Let's Go for a Ride! — Final Polished 3D Portfolio Game Engine (Three.js)
 * --------------------------------------------------------------------------
 *  - Progressive loading screen with graceful error fallback
 *  - Articulated 3D cyclist matching Melvin's rear-view reference photo
 *  - Slower, natural 2-bone IK leg-pedalling cadence synced to bicycle speed
 *  - Realistic 4-lane TWO-WAY city road with generous safe vehicle spacing
 *  - Subtle headlights, balanced golden-hour lighting & minimal bloom
 *  - Procedural Web Audio sound effects with session-persisted Mute toggle
 *  - Compact billboard information panels with Continue Riding (no full preview)
 *  - Sequential checkpoints + reused Contact Me form on completion
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

import { createContactShadowTexture, createCloudSkyTexture } from './textures.js';
import { createCyclistRig } from './cyclist.js';
import { createVehicleMesh } from './vehicles.js';
import { createAudioEngine } from './audio.js';
import {
  buildWorld,
  ROAD_WIDTH,
  ONCOMING_LANES,
  FORWARD_LANES,
  BAY_WIDTH,
  BAY_LENGTH,
} from './world.js';

const STORAGE_KEY = 'melvin_portfolio_ride_3d_v1';

const CHECKPOINTS = [
  {
    id: 1,
    title: 'Introduction',
    subtitle: "Hi, I'm Melvin Milton — MCA Student | Aspiring Software Developer",
    summary:
      'Transforming ideas into practical digital solutions. Currently pursuing my Master of Computer Applications (MCA) at Rajagiri College of Social Sciences with a strong interest in software development and web technologies.',
    highlights: [
      'Currently pursuing MCA at Rajagiri College of Social Sciences',
      'Focus: Software development, web technologies & real-world solutions',
      'Core stack: Python, Java, C, C++, Django, PHP, HTML, CSS, JavaScript, MySQL',
    ],
    image: '../assets/game/boards/01-introduction.jpg',
    worldZ: -90,
    side: 'right',
  },
  {
    id: 2,
    title: 'About Me',
    subtitle: 'The Person Behind the Work',
    summary:
      'I am a curious and dedicated individual who enjoys learning, exploring new ideas, and taking on challenges. I believe in continuous improvement, problem-solving, and making the most of every opportunity.',
    highlights: [
      'Values teamwork, effective communication & time management',
      'Motivated by continuous learning, personal growth & meaningful work',
      'Always learning. Always improving.',
    ],
    image: '../assets/game/boards/02-about.jpg',
    worldZ: -200,
    side: 'left',
  },
  {
    id: 3,
    title: 'Technical Skills',
    subtitle: 'Programming Languages, Web, Frameworks & Tools',
    summary:
      'A growing technical foundation spanning core programming languages, frontend web development, backend frameworks, relational databases, and everyday development tools.',
    highlights: [
      'Languages: C, C++, Java, Python, PHP',
      'Frontend & Backend: HTML, CSS, JavaScript, Bootstrap, Django, Flask',
      'Databases & Tools: MySQL, SQLite, Visual Studio Code, LibreOffice Base',
    ],
    image: '../assets/game/boards/03-skills.jpg',
    worldZ: -310,
    side: 'right',
  },
  {
    id: 4,
    title: 'My Projects',
    subtitle: 'Academic Software Solutions',
    summary:
      'Practical academic web applications built to explore full-stack development, database management, and structured problem-solving.',
    highlights: [
      "Hardley's Travelogue — Django travel, event & bike rental platform (4 modules)",
      'QuickCert — PHP certificate automation system with bulk PDF generation',
      'Status: Completed Academic Projects',
    ],
    image: '../assets/game/boards/04-projects.jpg',
    worldZ: -420,
    side: 'left',
  },
  {
    id: 5,
    title: 'Education',
    subtitle: 'Learning Today... Leading Tomorrow.',
    summary:
      'My academic journey has been a continuous step towards learning, growth, and achieving greater goals in computer applications.',
    highlights: [
      'MCA — Rajagiri College of Social Sciences, MG University (2026–2028, Pursuing)',
      'BCA — KMM College of Arts and Science, Thrikkakara (2023–2026, 79%)',
      'Higher Secondary (CS) — TDHSS Thuravoor (Completed 2023, 89%)',
    ],
    image: '../assets/game/boards/05-education.jpg',
    worldZ: -530,
    side: 'right',
  },
  {
    id: 6,
    title: 'Contact Me',
    subtitle: "Let's Connect",
    summary:
      "I'm open to professional opportunities, collaborations, and meaningful conversations. Reach out anytime — finish this stop to open the direct Contact Me message form!",
    highlights: [
      'Email: melvinmilton123@gmail.com',
      'LinkedIn: linkedin.com/in/melvin-milton',
      'GitHub: github.com/melvin-milton  •  Phone: 7994893167',
    ],
    image: '../assets/game/boards/06-contact.jpg',
    worldZ: -640,
    side: 'left',
  },
];

const VEHICLE_PRESETS = [
  { kind: 'car', colors: [0x9da7b0, 0x2c4356, 0x7d2e38, 0xd8dce0, 0x455a51, 0x3b4147], minSpd: 9, maxSpd: 13.5 },
  { kind: 'bus', colors: [0xc48b2d, 0x3d638c, 0xc9d0d6], minSpd: 6.5, maxSpd: 9 },
  { kind: 'moto', colors: [0x9e3a3a, 0x3b5868, 0xb8bec4], minSpd: 11, maxSpd: 15 },
];

/* DOM References */
const canvas = document.getElementById('game-canvas');
const loadingOverlay = document.getElementById('loading-overlay');
const loadingStatus = document.getElementById('loading-status');
const loadingBarFill = document.getElementById('loading-bar-fill');
const loadingPercent = document.getElementById('loading-percent');
const loadingErrorActions = document.getElementById('loading-error-actions');
const btnRetryLoad = document.getElementById('btn-retry-load');

const hudCheckpoint = document.getElementById('hud-checkpoint');
const hudProgress = document.getElementById('hud-progress');
const progressDotsEl = document.getElementById('progress-dots');
const parkPrompt = document.getElementById('park-prompt');
const parkPromptText = document.getElementById('park-prompt-text');
const toastEl = document.getElementById('checkpoint-toast');

const btnSound = document.getElementById('btn-sound');
const iconSoundOn = document.getElementById('icon-sound-on');
const iconSoundOff = document.getElementById('icon-sound-off');
const labelSound = document.getElementById('label-sound');

const btnPause = document.getElementById('btn-pause');
const btnResume = document.getElementById('btn-resume');
const btnRestart = document.getElementById('btn-restart');
const btnPauseRestart = document.getElementById('btn-pause-restart');
const btnRestartCheckpoint = document.getElementById('btn-restart-checkpoint');
const btnRestartBeginning = document.getElementById('btn-restart-beginning');
const btnCloseBoard = document.getElementById('btn-close-board');
const btnBoardContinue = document.getElementById('btn-board-continue');
const btnPlayAgain = document.getElementById('btn-play-again');

const pauseOverlay = document.getElementById('pause-overlay');
const introOverlay = document.getElementById('intro-overlay');
const btnStartRide = document.getElementById('btn-start-ride');
const gameoverOverlay = document.getElementById('gameover-overlay');
const gameoverTitle = document.getElementById('gameover-title');
const gameoverReason = document.getElementById('gameover-reason');
const gameoverCheckpoint = document.getElementById('gameover-checkpoint');
const boardOverlay = document.getElementById('board-overlay');
const boardStep = document.getElementById('board-modal-step');
const boardTitle = document.getElementById('board-modal-title');
const boardImg = document.getElementById('board-modal-img');
const completionOverlay = document.getElementById('completion-overlay');

function setLoadProgress(pct, text) {
  const clamped = Math.max(0, Math.min(100, Math.round(pct)));
  if (loadingBarFill) loadingBarFill.style.width = `${clamped}%`;
  if (loadingPercent) loadingPercent.textContent = `${clamped}%`;
  if (loadingStatus && text) loadingStatus.textContent = text;
}

function hideLoadingOverlay() {
  if (!loadingOverlay || loadingOverlay.hidden) return;
  loadingOverlay.hidden = true;
  if (introOverlay && state.mode === 'howto') {
    introOverlay.hidden = false;
    if (btnStartRide) btnStartRide.focus();
  }
}

/* Audio Engine */
const audio = createAudioEngine();

function syncSoundUi() {
  const muted = audio.isMuted();
  if (btnSound) {
    btnSound.setAttribute('aria-pressed', muted ? 'false' : 'true');
    btnSound.classList.toggle('hud-btn--muted', muted);
    btnSound.title = muted ? 'Sound Off — click to unmute' : 'Sound On — click to mute';
  }
  if (iconSoundOn) iconSoundOn.style.display = muted ? 'none' : '';
  if (iconSoundOff) iconSoundOff.style.display = muted ? '' : 'none';
  if (labelSound) labelSound.textContent = muted ? 'Muted' : 'Sound On';
}

syncSoundUi();

/* Safe Progressive Init with WebGL Detection, Fallbacks & Clean Disposal */
let renderer = null;
let scene = null;
let pmrem = null;
let camera = null;
let composer = null;
let bloomPass = null;
let useComposer = false;
let sunLight = null;
let contactShadowTex = null;
let world = null;
let cyclist = null;
let isInitializing = false;
let failsafeTimer = null;
let contextLostHandler = null;
let contextRestoredHandler = null;

function detectWebGLSupport() {
  try {
    const testCanvas = document.createElement('canvas');
    const gl2 = testCanvas.getContext('webgl2');
    if (gl2) return { ok: true, version: 2 };
    const gl1 = testCanvas.getContext('webgl') || testCanvas.getContext('experimental-webgl');
    if (gl1) return { ok: true, version: 1 };
    return { ok: false, version: 0 };
  } catch {
    return { ok: false, version: 0 };
  }
}

function createSafeRenderer(targetCanvas) {
  const attempts = [
    { canvas: targetCanvas, antialias: true, powerPreference: 'high-performance' },
    { canvas: targetCanvas, antialias: true, powerPreference: 'default' },
    { canvas: targetCanvas, antialias: false, powerPreference: 'default' },
  ];
  let lastError = null;
  for (const opts of attempts) {
    try {
      return new THREE.WebGLRenderer(opts);
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError || new Error('Unable to create WebGL rendering context.');
}

function disposeEngine() {
  if (failsafeTimer) {
    window.clearTimeout(failsafeTimer);
    failsafeTimer = null;
  }
  if (rafId) {
    window.cancelAnimationFrame(rafId);
    rafId = null;
  }
  if (contextLostHandler && canvas) {
    canvas.removeEventListener('webglcontextlost', contextLostHandler);
    contextLostHandler = null;
  }
  if (contextRestoredHandler && canvas) {
    canvas.removeEventListener('webglcontextrestored', contextRestoredHandler);
    contextRestoredHandler = null;
  }
  if (composer) {
    composer.dispose();
    composer = null;
  }
  bloomPass = null;
  useComposer = false;
  if (pmrem) {
    pmrem.dispose();
    pmrem = null;
  }
  if (renderer) {
    renderer.dispose();
    renderer = null;
  }
  scene = null;
  camera = null;
  sunLight = null;
  world = null;
  cyclist = null;
}

function showLoadError(message, badgeText = 'Error') {
  if (loadingOverlay) loadingOverlay.hidden = false;
  if (loadingStatus) loadingStatus.textContent = message;
  if (loadingPercent) loadingPercent.textContent = badgeText;
  if (loadingErrorActions) loadingErrorActions.hidden = false;
}

function renderFrame() {
  if (!renderer || !scene || !camera) return;
  if (useComposer && composer) {
    composer.render();
  } else {
    renderer.render(scene, camera);
  }
}

function initEngine() {
  if (isInitializing) return;
  isInitializing = true;

  disposeEngine();
  if (loadingErrorActions) loadingErrorActions.hidden = true;
  if (loadingOverlay) loadingOverlay.hidden = false;

  const webgl = detectWebGLSupport();
  if (!webgl.ok) {
    isInitializing = false;
    showLoadError(
      'WebGL graphics are unavailable or disabled in this browser. Enable hardware acceleration in Chrome/Edge/Firefox settings, or explore the rest of my portfolio below.',
      'WebGL Unavailable'
    );
    return;
  }

  try {
    setLoadProgress(15, 'Initializing 3D WebGL renderer…');
    renderer = createSafeRenderer(canvas);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.02;

    contextLostHandler = (e) => {
      e.preventDefault();
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      showLoadError(
        'Your browser temporarily lost the 3D graphics context. Click Retry Loading to restore the ride.',
        'Context Lost'
      );
    };
    contextRestoredHandler = () => {
      initEngine();
    };
    canvas.addEventListener('webglcontextlost', contextLostHandler, false);
    canvas.addEventListener('webglcontextrestored', contextRestoredHandler, false);

    /* Natural Daytime City-Road Sky & Atmospheric Perspective */
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0xcde0ec);
    scene.fog = new THREE.FogExp2(0xcde0ec, 0.0052);

    setLoadProgress(35, 'Setting up natural daytime lighting & sky…');
    try {
      pmrem = new THREE.PMREMGenerator(renderer);
      scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environmentIntensity = 0.52;
    } catch (envErr) {
      console.warn('PMREM environment fallback:', envErr);
    }

    camera = new THREE.PerspectiveCamera(52, 16 / 9, 0.2, 260);
    camera.position.set(1.9, 3.65, 7.4);

    // Isolate optional post-processing so GPU/FBO limits never break gameplay
    try {
      composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));
      bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.06, 0.28, 0.98);
      composer.addPass(bloomPass);
      composer.addPass(new OutputPass());
      useComposer = true;
    } catch (ppErr) {
      console.warn('Post-processing disabled, using direct WebGL rendering:', ppErr);
      useComposer = false;
    }

    const hemiLight = new THREE.HemisphereLight(0xe6f3ff, 0x5c6e58, 1.15);
    scene.add(hemiLight);

    const maxTex = (renderer.capabilities && renderer.capabilities.maxTextureSize) || 1024;
    const shadowRes = maxTex >= 2048 ? 2048 : 1024;

    sunLight = new THREE.DirectionalLight(0xfff5e0, 2.0);
    sunLight.position.set(22, 32, 18);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(shadowRes, shadowRes);
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 96;
    sunLight.shadow.camera.left = -30;
    sunLight.shadow.camera.right = 30;
    sunLight.shadow.camera.top = 30;
    sunLight.shadow.camera.bottom = -30;
    sunLight.shadow.bias = -0.0005;
    scene.add(sunLight);
    scene.add(sunLight.target);

    const skyTex = createCloudSkyTexture();
    const skyGeo = new THREE.SphereGeometry(235, 28, 18);
    const skyMat = new THREE.MeshBasicMaterial({
      map: skyTex,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    scene.add(new THREE.Mesh(skyGeo, skyMat));

    setLoadProgress(60, 'Building 3D road, trees, buildings & billboards…');
    const manager = new THREE.LoadingManager();
    manager.onProgress = (_url, loaded, total) => {
      const frac = total > 0 ? loaded / total : 1;
      setLoadProgress(60 + frac * 35, `Loading billboard textures (${loaded}/${total})…`);
    };
    manager.onError = () => {
      setLoadProgress(92, 'Finalizing scene (some optional texture unavailable)…');
    };
    manager.onLoad = () => {
      setLoadProgress(100, 'Ready to ride!');
      if (failsafeTimer) {
        window.clearTimeout(failsafeTimer);
        failsafeTimer = null;
      }
      window.setTimeout(hideLoadingOverlay, 240);
    };

    contactShadowTex = createContactShadowTexture();
    const textureLoader = new THREE.TextureLoader(manager);
    world = buildWorld(scene, CHECKPOINTS, textureLoader);

    setLoadProgress(82, 'Rigging 3D cyclist & bicycle…');
    cyclist = createCyclistRig(contactShadowTex);
    scene.add(cyclist.root);

    world.refreshCheckpointVisuals(completedCount);
    clearVehicles();
    for (let i = 0; i < 4; i++) {
      spawnVehicle();
    }

    handleResize();
    updateHud();
    lastTime = 0;
    rafId = window.requestAnimationFrame(animate);

    // Failsafe so the player is NEVER stuck if a single optional texture stalls
    failsafeTimer = window.setTimeout(() => {
      if (loadingOverlay && !loadingOverlay.hidden) {
        setLoadProgress(100, 'Ready to ride!');
        hideLoadingOverlay();
      }
    }, 5000);
  } catch (err) {
    console.error('3D initialization error:', err);
    disposeEngine();
    showLoadError(
      'Unable to initialize the 3D scene on this browser. Please click Retry Loading, or check that graphics acceleration is enabled.',
      'Load Failed'
    );
  } finally {
    isInitializing = false;
  }
}

if (btnRetryLoad) {
  btnRetryLoad.addEventListener('click', () => {
    initEngine();
  });
}

/* Progress Persistence */
function loadProgress() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const n = JSON.parse(raw).completedCount;
      if (typeof n === 'number') return Math.max(0, Math.min(CHECKPOINTS.length, n));
    }
  } catch { /* ignore */ }
  return 0;
}

function saveProgress(n) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ completedCount: n }));
  } catch { /* ignore */ }
}

let completedCount = loadProgress();
if (world) world.refreshCheckpointVisuals(completedCount);

const PLAYER_START_X = FORWARD_LANES[0];

const state = {
  mode: 'howto', // howto | playing | paused | preview | gameover | complete
  x: PLAYER_START_X,
  z: 0,
  speed: 0,
  prevSpeed: 0,
  vx: 0,
  smoothSteer: 0,
  invuln: 0,
  activeBayCp: null,
  vehicles: [],
  spawnTimer: 0.7,
};

const keys = { ArrowUp: false, ArrowDown: false, ArrowLeft: false, ArrowRight: false };
let toastTimer = null;
let rafId = null;
let lastTime = 0;

function handleResize() {
  if (!renderer || !camera) return;
  const parent = canvas.parentElement.getBoundingClientRect();
  const w = Math.max(1, parent.width);
  const h = Math.max(1, parent.height);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
  if (useComposer && composer) {
    composer.setSize(w, h);
    if (bloomPass) bloomPass.resolution.set(w, h);
  }
}

function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.hidden = false;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toastEl.hidden = true;
  }, 3000);
}

function renderDots() {
  progressDotsEl.innerHTML = '';
  CHECKPOINTS.forEach((cp, idx) => {
    const d = document.createElement('span');
    d.className = 'progress-dot';
    d.title = `${cp.id}. ${cp.title}`;
    if (idx < completedCount) d.classList.add('is-done');
    else if (idx === completedCount) d.classList.add('is-current');
    progressDotsEl.appendChild(d);
  });
}

function updateHud() {
  hudCheckpoint.textContent = completedCount > 0 ? CHECKPOINTS[completedCount - 1].title : 'Start';
  hudProgress.textContent = `${completedCount} / ${CHECKPOINTS.length}`;
  btnPause.textContent = state.mode === 'paused' ? 'Resume' : 'Pause';
  renderDots();
}

function clearKeys() {
  keys.ArrowUp = false;
  keys.ArrowDown = false;
  keys.ArrowLeft = false;
  keys.ArrowRight = false;
}

/* Parking Bay & Road Bounds */
function findParkingBay(x, z) {
  for (const cp of CHECKPOINTS) {
    const isRight = cp.side === 'right';
    const x0 = isRight ? ROAD_WIDTH * 0.5 + 0.1 : -ROAD_WIDTH * 0.5 - BAY_WIDTH - 0.1;
    const x1 = isRight ? ROAD_WIDTH * 0.5 + BAY_WIDTH + 0.1 : -ROAD_WIDTH * 0.5 - 0.1;
    if (x >= x0 - 0.3 && x <= x1 + 0.3 && Math.abs(z - cp.worldZ) <= BAY_LENGTH * 0.48) {
      return cp;
    }
  }
  return null;
}

/* Proper Two-Way Spaced Traffic */
function clearVehicles() {
  if (!scene) return;
  state.vehicles.forEach((v) => scene.remove(v.mesh.group));
  state.vehicles = [];
}

function spawnVehicle() {
  if (!scene) return;
  const isOncoming = Math.random() < 0.52;
  const lanes = isOncoming ? ONCOMING_LANES : FORWARD_LANES;
  const x = lanes[Math.floor(Math.random() * lanes.length)];
  const z = isOncoming ? state.z - 95 - Math.random() * 25 : state.z + 22;

  // Never spawn directly in front of or behind a stationary player in their lane
  if (Math.abs(x - state.x) < 2.4 && (Math.abs(z - state.z) < 24 || (!isOncoming && state.speed < 1.5))) {
    return;
  }

  const MIN_GAP = 28;
  const crowded = state.vehicles.some((v) => Math.abs(v.x - x) < 1.2 && Math.abs(v.z - z) < MIN_GAP);
  if (crowded) return;

  const sideBlocked = state.vehicles.some(
    (v) => v.dir === (isOncoming ? 1 : -1) && Math.abs(v.z - z) < 16
  );
  if (sideBlocked) return;

  const preset = VEHICLE_PRESETS[Math.floor(Math.random() * VEHICLE_PRESETS.length)];
  const color = preset.colors[Math.floor(Math.random() * preset.colors.length)];
  const speed = preset.minSpd + Math.random() * (preset.maxSpd - preset.minSpd);

  const mesh = createVehicleMesh(preset.kind, color, contactShadowTex);
  mesh.group.position.set(x, 0, z);
  mesh.group.rotation.y = isOncoming ? 0 : Math.PI;
  scene.add(mesh.group);

  state.vehicles.push({
    kind: preset.kind,
    dir: isOncoming ? 1 : -1,
    x,
    z,
    speed,
    passed: false,
    mesh,
  });
}

function updateTraffic(dt) {
  state.spawnTimer -= dt;
  if (state.spawnTimer <= 0 && state.vehicles.length < 12) {
    spawnVehicle();
    state.spawnTimer = 1.15 + Math.random() * 0.9;
  }

  for (let i = state.vehicles.length - 1; i >= 0; i--) {
    const v = state.vehicles[i];
    const prevZ = v.z;
    v.z += v.dir * v.speed * dt;
    v.mesh.group.position.set(v.x, 0, v.z);

    // Subtle passing sound when a vehicle crosses beside the player
    if (!v.passed && ((prevZ < state.z && v.z >= state.z) || (prevZ > state.z && v.z <= state.z))) {
      v.passed = true;
      const dist = Math.abs(v.x - state.x);
      if (dist < 10) {
        audio.playPassWhoosh(1 - dist / 12);
      }
    }

    const wDelta = (v.speed * dt) / v.mesh.radius;
    v.mesh.wheels.forEach((w) => {
      w.rotation.x += wDelta;
    });

    for (let j = 0; j < state.vehicles.length; j++) {
      if (i === j) continue;
      const o = state.vehicles[j];
      if (o.dir === v.dir && Math.abs(o.x - v.x) < 0.8) {
        const ahead = v.dir > 0 ? o.z - v.z : v.z - o.z;
        if (ahead > 0 && ahead < v.mesh.halfL + o.mesh.halfL + 10) {
          v.speed = Math.min(v.speed, o.speed);
        }
      }
    }

    if (v.z > state.z + 36 || v.z < state.z - 140) {
      scene.remove(v.mesh.group);
      state.vehicles.splice(i, 1);
    }
  }
}

/* Checkpoint & Compact Info Panel Flow */
function spawnAtCheckpoint(count) {
  clearVehicles();
  state.x = PLAYER_START_X;
  state.z = count > 0 ? CHECKPOINTS[count - 1].worldZ + 12 : 0;
  state.speed = 0;
  state.prevSpeed = 0;
  state.vx = 0;
  state.invuln = 2.0;
  state.activeBayCp = null;
  parkPrompt.hidden = true;
  pauseOverlay.hidden = true;
  gameoverOverlay.hidden = true;
  boardOverlay.hidden = true;
  completionOverlay.hidden = true;
  clearKeys();
  state.mode = 'playing';
  if (world) world.refreshCheckpointVisuals(completedCount);
  updateHud();
}

function triggerGameOver(title, reason) {
  state.mode = 'gameover';
  state.speed = 0;
  state.vx = 0;
  clearKeys();
  parkPrompt.hidden = true;
  gameoverTitle.textContent = title;
  gameoverReason.textContent = reason;
  gameoverCheckpoint.textContent = completedCount > 0 ? CHECKPOINTS[completedCount - 1].title : 'Start';
  gameoverOverlay.hidden = false;
}

function openBoardInfo(cp) {
  clearKeys();
  state.speed = 0;
  state.vx = 0;
  state.mode = 'preview';
  parkPrompt.hidden = true;

  boardStep.textContent = `Checkpoint ${cp.id} of ${CHECKPOINTS.length}`;
  boardTitle.textContent = cp.title;
  if (boardImg) {
    boardImg.src = cp.image;
    boardImg.alt = `${cp.title} portfolio billboard`;
  }

  if (cp.id === completedCount + 1) {
    completedCount = cp.id;
    saveProgress(completedCount);
    if (world) world.refreshCheckpointVisuals(completedCount);
    updateHud();
    audio.playCheckpointChime();
    showToast(`Checkpoint ${cp.id} Complete: ${cp.title}`);
  } else if (cp.id > completedCount + 1) {
    showToast(`Visit Checkpoint ${completedCount + 1} (${CHECKPOINTS[completedCount].title}) first.`);
  }

  btnBoardContinue.dataset.lastBoard =
    cp.id === CHECKPOINTS.length && completedCount === CHECKPOINTS.length ? '1' : '0';
  btnBoardContinue.textContent =
    btnBoardContinue.dataset.lastBoard === '1' ? 'Finish Journey' : 'Continue Journey';
  boardOverlay.hidden = false;
  btnBoardContinue.focus();
}

function closeBoardInfo() {
  boardOverlay.hidden = true;
  if (btnBoardContinue.dataset.lastBoard === '1') {
    state.mode = 'complete';
    completionOverlay.hidden = false;
    return;
  }
  // Return player to the exact parked spot and state
  state.mode = 'playing';
  if (state.activeBayCp) {
    parkPrompt.hidden = false;
    parkPromptText.textContent = `Press ENTER to Read — ${state.activeBayCp.title}`;
  }
}

function togglePause() {
  if (state.mode === 'playing') {
    clearKeys();
    state.speed = 0;
    state.vx = 0;
    state.mode = 'paused';
    pauseOverlay.hidden = false;
  } else if (state.mode === 'paused') {
    pauseOverlay.hidden = true;
    state.mode = 'playing';
  }
  updateHud();
}

/* Main Game Loop */
function animate(ts) {
  rafId = window.requestAnimationFrame(animate);
  if (!composer || !world || !cyclist) return;

  if (!lastTime) lastTime = ts;
  const dt = Math.min((ts - lastTime) / 1000, 0.05);
  lastTime = ts;

  if (state.mode === 'howto' || state.mode === 'paused' || state.mode === 'gameover' || state.mode === 'complete') {
    audio.update(dt, 0, false);
    renderFrame();
    return;
  }

  world.updateWater(dt);
  updateTraffic(dt);

  const steerInput = (keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0);

  if (state.mode === 'playing') {
    if (state.invuln > 0) state.invuln = Math.max(0, state.invuln - dt);

    state.prevSpeed = state.speed;

    // STRICT HOLD-TO-MOVE: smooth acceleration, stops cleanly when arrow keys are released
    if (keys.ArrowUp) {
      state.speed = Math.min(11.0, state.speed + 20 * dt);
    } else if (keys.ArrowDown) {
      state.speed = Math.max(-4.5, state.speed - 18 * dt);
    } else {
      if (state.prevSpeed > 3.5) {
        audio.playBrakeWhisper();
      }
      state.speed += (0 - state.speed) * Math.min(1, dt * 12);
      if (Math.abs(state.speed) < 0.08) state.speed = 0;
    }

    // Smooth, gradual lateral steering & natural lean (no sudden lane snapping)
    state.smoothSteer += (steerInput - state.smoothSteer) * Math.min(1, dt * 6.5);
    if (Math.abs(state.smoothSteer) < 0.01 && steerInput === 0) state.smoothSteer = 0;
    const targetVx = steerInput * 5.2;
    state.vx += (targetVx - state.vx) * Math.min(1, dt * 7.5);
    if (Math.abs(state.vx) < 0.03 && steerInput === 0) state.vx = 0;

    state.z = Math.max(-685, Math.min(4, state.z - state.speed * dt));
    const nextX = state.x + state.vx * dt;

    // Compute dynamic playable boundary so the bicycle stays safely inside road or parking bays
    let minX = -ROAD_WIDTH * 0.5 + 0.55;
    let maxX = ROAD_WIDTH * 0.5 - 0.55;
    for (const cp of CHECKPOINTS) {
      if (Math.abs(state.z - cp.worldZ) <= BAY_LENGTH * 0.52) {
        if (cp.side === 'left') minX = -ROAD_WIDTH * 0.5 - BAY_WIDTH + 0.55;
        if (cp.side === 'right') maxX = ROAD_WIDTH * 0.5 + BAY_WIDTH - 0.55;
      }
    }
    state.x = Math.max(minX, Math.min(maxX, nextX));
    if (state.x === minX || state.x === maxX) state.vx = 0;

    const bayCp = findParkingBay(state.x, state.z);
    state.activeBayCp = bayCp;
    if (bayCp) {
      parkPrompt.hidden = false;
      parkPromptText.textContent = `Press ENTER to Read — ${bayCp.title}`;
    } else {
      parkPrompt.hidden = true;
    }

    if (!bayCp && state.invuln <= 0 && state.mode === 'playing') {
      for (const v of state.vehicles) {
        if (Math.abs(state.x - v.x) < 0.4 + v.mesh.halfW * 0.82 && Math.abs(state.z - v.z) < 0.85 + v.mesh.halfL * 0.82) {
          triggerGameOver(
            'Oops! Watch the Traffic',
            `You collided with a ${v.kind}. Your completed checkpoints are safely saved.`
          );
          break;
        }
      }
    }
  }

  audio.update(dt, state.speed, state.mode === 'playing');

  cyclist.root.position.set(state.x, 0, state.z);
  cyclist.updateAnimation(dt, state.mode === 'playing' ? state.speed : 0, state.mode === 'playing' ? state.smoothSteer : 0);

  sunLight.position.set(state.x + 22, 32, state.z + 18);
  sunLight.target.position.set(state.x, 0, state.z - 10);
  sunLight.target.updateMatrixWorld();

  const desiredCamPos = new THREE.Vector3(state.x * 0.58, 3.65, state.z + 7.4);
  camera.position.lerp(desiredCamPos, Math.min(1, dt * 6));
  camera.lookAt(state.x * 0.65, 1.4, state.z - 12);

  renderFrame();
}

/* Input Listeners — independent simultaneous key handling via event.code + event.key */
function resolveArrowKey(e) {
  if (e.code === 'ArrowUp' || e.key === 'ArrowUp') return 'ArrowUp';
  if (e.code === 'ArrowDown' || e.key === 'ArrowDown') return 'ArrowDown';
  if (e.code === 'ArrowLeft' || e.key === 'ArrowLeft') return 'ArrowLeft';
  if (e.code === 'ArrowRight' || e.key === 'ArrowRight') return 'ArrowRight';
  return null;
}

function onKeyDown(e) {
  audio.unlock();
  const arrow = resolveArrowKey(e);
  if (arrow) {
    if (state.mode === 'playing') {
      e.preventDefault();
      // Only update the pressed key — never interrupt other held keys (e.g. UP + LEFT/RIGHT)
      keys[arrow] = true;
    }
    return;
  }
  if ((e.key === 'Enter' || e.code === 'Enter') && state.mode === 'howto' && !e.repeat) {
    e.preventDefault();
    startRide();
    return;
  }
  if ((e.key === 'Enter' || e.code === 'Enter') && state.mode === 'playing' && state.activeBayCp && !e.repeat) {
    e.preventDefault();
    openBoardInfo(state.activeBayCp);
    return;
  }
  if (e.key === 'Escape' || e.code === 'Escape') {
    if (state.mode === 'preview') closeBoardInfo();
    else if (state.mode === 'playing' || state.mode === 'paused') togglePause();
  }
}

function onKeyUp(e) {
  const arrow = resolveArrowKey(e);
  if (arrow) {
    keys[arrow] = false;
  }
}

document.querySelectorAll('.touch-btn').forEach((btn) => {
  const key = btn.dataset.key;
  const press = (e) => {
    e.preventDefault();
    audio.unlock();
    if (state.mode === 'playing') {
      keys[key] = true;
      btn.classList.add('is-pressed');
    }
  };
  const release = () => {
    keys[key] = false;
    btn.classList.remove('is-pressed');
  };
  btn.addEventListener('pointerdown', press);
  btn.addEventListener('pointerup', release);
  btn.addEventListener('pointercancel', release);
  btn.addEventListener('pointerleave', release);
});

window.addEventListener('keydown', onKeyDown, { passive: false });
window.addEventListener('keyup', onKeyUp);
window.addEventListener('pointerdown', () => audio.unlock());
window.addEventListener('blur', clearKeys);
window.addEventListener('resize', handleResize);

if (btnSound) {
  btnSound.addEventListener('click', () => {
    audio.toggleMute();
    syncSoundUi();
  });
}

function startRide() {
  audio.unlock();
  if (introOverlay) introOverlay.hidden = true;
  state.mode = 'playing';
  updateHud();
}

if (btnStartRide) {
  btnStartRide.addEventListener('click', startRide);
}

btnPause.addEventListener('click', togglePause);
btnResume.addEventListener('click', togglePause);
btnRestart.addEventListener('click', () => spawnAtCheckpoint(completedCount));
btnPauseRestart.addEventListener('click', () => spawnAtCheckpoint(completedCount));
btnRestartCheckpoint.addEventListener('click', () => spawnAtCheckpoint(completedCount));
btnRestartBeginning.addEventListener('click', () => {
  completedCount = 0;
  saveProgress(0);
  spawnAtCheckpoint(0);
});
btnPlayAgain.addEventListener('click', () => {
  completedCount = 0;
  saveProgress(0);
  spawnAtCheckpoint(0);
});
parkPrompt.addEventListener('click', () => {
  audio.unlock();
  if (state.activeBayCp) openBoardInfo(state.activeBayCp);
});
btnCloseBoard.addEventListener('click', closeBoardInfo);
btnBoardContinue.addEventListener('click', closeBoardInfo);

initEngine();

window.addEventListener('beforeunload', () => {
  audio.dispose();
  disposeEngine();
});
