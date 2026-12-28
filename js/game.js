/**
 * Let's Go for a Ride! — Interactive Portfolio Bicycle Game
 * --------------------------------------------------------------------------
 * Pure HTML5 Canvas + requestAnimationFrame engine using Melvin Milton's
 * actual bicycle-riding character PNG and six real portfolio webpage
 * screenshots mounted on roadside billboards with dedicated parking bays.
 *
 * Controls:
 *  - ArrowUp / ArrowDown: Move forward / brake & reverse
 *  - ArrowLeft / ArrowRight: Steer smoothly across lanes & into parking bays
 *  - STRICT ZERO DRIFT: releasing all arrow keys stops the bicycle completely.
 *  - Enter: Open enlarged advertisement preview when parked in a bay.
 *  - Escape: Close preview modal (or toggle Pause when no modal is open).
 */

(function () {
  "use strict";

  const STORAGE_KEY = "melvin_portfolio_ride_v1";

  const CHECKPOINTS = [
    {
      id: 1,
      key: "introduction",
      title: "Introduction",
      subtitle: "Hi, I'm Melvin Milton.",
      caption: "MCA Student at Rajagiri College of Social Sciences — transforming ideas into practical digital solutions.",
      image: "../assets/game/boards/01-introduction.jpg",
      url: "../pages/introduction.html",
      worldY: 1180,
      side: "right",
    },
    {
      id: 2,
      key: "about",
      title: "About Me",
      subtitle: "The Person Behind the Work",
      caption: "Curious, dedicated, and focused on continuous improvement, teamwork, and meaningful work.",
      image: "../assets/game/boards/02-about.jpg",
      url: "../pages/about.html",
      worldY: 2380,
      side: "left",
    },
    {
      id: 3,
      key: "skills",
      title: "Technical Skills",
      subtitle: "Languages, Web, Frameworks & Tools",
      caption: "C, C++, Java, Python, PHP, HTML, CSS, JavaScript, Bootstrap, Django, Flask, MySQL, SQLite.",
      image: "../assets/game/boards/03-skills.jpg",
      url: "../skills/index.html",
      worldY: 3580,
      side: "right",
    },
    {
      id: 4,
      key: "projects",
      title: "My Projects",
      subtitle: "Academic Software Solutions",
      caption: "Hardley's Travelogue (Django) & QuickCert (PHP Certificate Automation System).",
      image: "../assets/game/boards/04-projects.jpg",
      url: "../projects/index.html",
      worldY: 4780,
      side: "left",
    },
    {
      id: 5,
      key: "education",
      title: "Education",
      subtitle: "Academic Journey",
      caption: "MCA (2026–2028), BCA (2023–2026, 79%), and Higher Secondary CS (2023, 89%).",
      image: "../assets/game/boards/05-education.jpg",
      url: "../education/index.html",
      worldY: 5980,
      side: "right",
    },
    {
      id: 6,
      key: "contact",
      title: "Contact Me",
      subtitle: "Get In Touch",
      caption: "Open to professional opportunities, collaborations, and meaningful conversations.",
      image: "../assets/game/boards/06-contact.jpg",
      url: "../contact/index.html",
      worldY: 7180,
      side: "left",
    },
  ];

  /* Virtual World Geometry */
  const LOGICAL_W = 1000;
  const LOGICAL_H = 680;
  const ROAD_LEFT = 240;
  const ROAD_RIGHT = 760;
  const LANE_WIDTH = (ROAD_RIGHT - ROAD_LEFT) / 3; // 173.33px per lane
  const LANE_CENTERS = [
    ROAD_LEFT + LANE_WIDTH * 0.5, // Lane 0: left oncoming
    ROAD_LEFT + LANE_WIDTH * 1.5, // Lane 1: center riding path
    ROAD_LEFT + LANE_WIDTH * 2.5, // Lane 2: right oncoming
  ];
  const BAY_WIDTH = 132;
  const BAY_LENGTH = 290;
  const PLAYER_SCREEN_Y = 495;
  const MAX_WORLD_Y = 7680;

  /* Vehicle Definitions (independent oncoming traffic) */
  const VEHICLE_TYPES = [
    { kind: "car", w: 58, h: 108, minSpeed: 135, maxSpeed: 205, colors: ["#3ec1d3", "#e85d75", "#f6c90e", "#d6e4f0", "#45b79c"] },
    { kind: "bus", w: 72, h: 168, minSpeed: 105, maxSpeed: 145, colors: ["#f59e0b", "#64a1f4", "#e0e7ef"] },
    { kind: "moto", w: 30, h: 66, minSpeed: 190, maxSpeed: 260, colors: ["#ff6b6b", "#6ce1ea", "#cbd5e1"] },
  ];

  /* DOM Elements */
  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");

  const hudCheckpoint = document.getElementById("hud-checkpoint");
  const hudProgress = document.getElementById("hud-progress");
  const progressDotsEl = document.getElementById("progress-dots");
  const parkPrompt = document.getElementById("park-prompt");
  const parkPromptText = document.getElementById("park-prompt-text");
  const toastEl = document.getElementById("checkpoint-toast");

  const btnPause = document.getElementById("btn-pause");
  const btnResume = document.getElementById("btn-resume");
  const btnRestart = document.getElementById("btn-restart");
  const btnPauseRestart = document.getElementById("btn-pause-restart");
  const btnRestartCheckpoint = document.getElementById("btn-restart-checkpoint");
  const btnRestartBeginning = document.getElementById("btn-restart-beginning");
  const btnCloseBoard = document.getElementById("btn-close-board");
  const btnBoardContinue = document.getElementById("btn-board-continue");
  const btnPlayAgain = document.getElementById("btn-play-again");

  const pauseOverlay = document.getElementById("pause-overlay");
  const gameoverOverlay = document.getElementById("gameover-overlay");
  const gameoverTitle = document.getElementById("gameover-title");
  const gameoverReason = document.getElementById("gameover-reason");
  const gameoverCheckpoint = document.getElementById("gameover-checkpoint");
  const boardOverlay = document.getElementById("board-overlay");
  const boardStep = document.getElementById("board-modal-step");
  const boardTitle = document.getElementById("board-modal-title");
  const boardImg = document.getElementById("board-modal-img");
  const boardCaption = document.getElementById("board-modal-caption");
  const boardLink = document.getElementById("board-modal-link");
  const completionOverlay = document.getElementById("completion-overlay");

  /* Load Actual Provided Assets */
  const cyclistImg = new Image();
  cyclistImg.src = "../assets/game/cyclist.png";

  const boardImages = {};
  CHECKPOINTS.forEach((cp) => {
    const img = new Image();
    img.src = cp.image;
    boardImages[cp.id] = img;
  });

  /* Persistent Progress State */
  function loadProgress() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (typeof parsed.completedCount === "number") {
          return Math.max(0, Math.min(CHECKPOINTS.length, parsed.completedCount));
        }
      }
    } catch {
      /* ignore storage errors */
    }
    return 0;
  }

  function saveProgress(count) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ completedCount: count }));
    } catch {
      /* ignore storage errors */
    }
  }

  let completedCount = loadProgress();

  /* Game State */
  const state = {
    mode: "playing", // "playing" | "paused" | "preview" | "gameover" | "complete"
    player: {
      x: LANE_CENTERS[1],
      worldY: 0,
      vx: 0,
      speed: 0,
      tilt: 0,
      bobPhase: 0,
      w: 58,
      h: 96,
      invulnTimer: 0,
    },
    vehicles: [],
    spawnTimer: 0.4,
    activeBayCp: null,
    activePreviewCp: null,
    elapsed: 0,
  };

  /* Held Input Keys */
  const keys = {
    ArrowUp: false,
    ArrowDown: false,
    ArrowLeft: false,
    ArrowRight: false,
  };

  let toastTimer = null;
  let lastFrameTime = 0;
  let rafId = null;

  /* Responsive Canvas Scaling */
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;

  function resizeCanvas() {
    const parent = canvas.parentElement;
    const rect = parent.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Fill width comfortably while preserving readability on mobile
    const scaleX = rect.width / LOGICAL_W;
    const scaleY = rect.height / LOGICAL_H;
    scale = Math.min(scaleX, scaleY);
    if (rect.width < 680) {
      // Keep the road, parking bays, and billboards cleanly framed on narrow mobile screens
      scale = scaleX;
    }

    offsetX = (rect.width - LOGICAL_W * scale) * 0.5;
    offsetY = (rect.height - LOGICAL_H * scale) * 0.5;
  }

  /* UI Helpers */
  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.hidden = false;
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      toastEl.hidden = true;
    }, 3000);
  }

  function renderProgressDots() {
    progressDotsEl.innerHTML = "";
    CHECKPOINTS.forEach((cp, idx) => {
      const dot = document.createElement("span");
      dot.className = "progress-dot";
      dot.title = `${cp.id}. ${cp.title}`;
      if (idx < completedCount) {
        dot.classList.add("is-done");
      } else if (idx === completedCount) {
        dot.classList.add("is-current");
      }
      progressDotsEl.appendChild(dot);
    });
  }

  function updateHud() {
    const latest = completedCount > 0 ? CHECKPOINTS[completedCount - 1].title : "Start";
    hudCheckpoint.textContent = latest;
    hudProgress.textContent = `${completedCount} / ${CHECKPOINTS.length}`;
    btnPause.textContent = state.mode === "paused" ? "Resume" : "Pause";
    renderProgressDots();
  }

  function clearKeys() {
    keys.ArrowUp = false;
    keys.ArrowDown = false;
    keys.ArrowLeft = false;
    keys.ArrowRight = false;
  }

  /* Parking Bay Helper */
  function getBayRect(cp) {
    const yStart = cp.worldY - BAY_LENGTH * 0.5;
    const yEnd = cp.worldY + BAY_LENGTH * 0.5;
    if (cp.side === "right") {
      return { x0: ROAD_RIGHT + 4, x1: ROAD_RIGHT + BAY_WIDTH, y0: yStart, y1: yEnd };
    }
    return { x0: ROAD_LEFT - BAY_WIDTH, x1: ROAD_LEFT - 4, y0: yStart, y1: yEnd };
  }

  function findBayAt(x, worldY) {
    for (const cp of CHECKPOINTS) {
      const b = getBayRect(cp);
      if (x >= b.x0 - 8 && x <= b.x1 + 8 && worldY >= b.y0 + 18 && worldY <= b.y1 - 18) {
        return cp;
      }
    }
    return null;
  }

  function isWithinPlayableRoad(x, worldY) {
    if (x >= ROAD_LEFT + 18 && x <= ROAD_RIGHT - 18) {
      return true;
    }
    // Allow smoothly entering or leaving any parking bay near a billboard
    for (const cp of CHECKPOINTS) {
      const b = getBayRect(cp);
      if (worldY >= b.y0 - 45 && worldY <= b.y1 + 45) {
        if (cp.side === "right" && x >= ROAD_RIGHT - 20 && x <= b.x1 - 12) return true;
        if (cp.side === "left" && x <= ROAD_LEFT + 20 && x >= b.x0 + 12) return true;
      }
    }
    return false;
  }

  /* Checkpoint Completion */
  function markCheckpointCompleted(cp) {
    if (cp.id === completedCount + 1) {
      completedCount = cp.id;
      saveProgress(completedCount);
      updateHud();
      showToast(`Checkpoint ${cp.id} Complete: ${cp.title}`);
      return true;
    }
    return false;
  }

  /* Restart / Respawn */
  function spawnAtCheckpoint(count) {
    const safeY = count > 0 ? Math.max(0, CHECKPOINTS[count - 1].worldY - 120) : 0;
    state.player.x = LANE_CENTERS[1];
    state.player.worldY = safeY;
    state.player.vx = 0;
    state.player.speed = 0;
    state.player.tilt = 0;
    state.player.invulnTimer = 2.0;
    state.vehicles = [];
    state.spawnTimer = 0.6;
    state.activeBayCp = null;
    state.activePreviewCp = null;
    parkPrompt.hidden = true;
    pauseOverlay.hidden = true;
    gameoverOverlay.hidden = true;
    boardOverlay.hidden = true;
    completionOverlay.hidden = true;
    clearKeys();
    state.mode = "playing";
    updateHud();
  }

  function triggerGameOver(reasonTitle, reasonText) {
    state.mode = "gameover";
    state.player.speed = 0;
    state.player.vx = 0;
    clearKeys();
    parkPrompt.hidden = true;
    gameoverTitle.textContent = reasonTitle;
    gameoverReason.textContent = reasonText;
    gameoverCheckpoint.textContent =
      completedCount > 0 ? CHECKPOINTS[completedCount - 1].title : "Start";
    gameoverOverlay.hidden = false;
  }

  /* Billboard Preview Modal */
  function openBoardPreview(cp) {
    if (!cp) return;
    clearKeys();
    state.player.speed = 0;
    state.player.vx = 0;
    state.activePreviewCp = cp;
    state.mode = "preview";
    parkPrompt.hidden = true;

    boardStep.textContent = `Checkpoint ${cp.id} of ${CHECKPOINTS.length}`;
    boardTitle.textContent = cp.title;
    boardImg.src = cp.image;
    boardImg.alt = `${cp.title} webpage screenshot`;
    boardCaption.textContent = cp.caption;
    boardLink.href = cp.url;

    // Sequential checkpoint progression check
    if (cp.id === completedCount + 1) {
      markCheckpointCompleted(cp);
    } else if (cp.id > completedCount + 1) {
      showToast(`Visit Checkpoint ${completedCount + 1} (${CHECKPOINTS[completedCount].title}) first to unlock progress.`);
    }

    btnBoardContinue.textContent =
      completedCount === CHECKPOINTS.length ? "Finish Journey" : "Continue Riding";

    boardOverlay.hidden = false;
    btnCloseBoard.focus();
  }

  function closeBoardPreview() {
    boardOverlay.hidden = true;
    state.activePreviewCp = null;

    if (completedCount === CHECKPOINTS.length) {
      state.mode = "complete";
      completionOverlay.hidden = false;
      return;
    }

    state.mode = "playing";
  }

  /* Independent Traffic Spawner & Updater */
  function spawnVehicle() {
    // Keep the center riding path (Lane 1) safe; oncoming traffic uses Lanes 0 and 2
    const laneChoices = [0, 2];
    const lane = laneChoices[Math.floor(Math.random() * laneChoices.length)];
    const type = VEHICLE_TYPES[Math.floor(Math.random() * VEHICLE_TYPES.length)];
    const color = type.colors[Math.floor(Math.random() * type.colors.length)];
    const speed = type.minSpeed + Math.random() * (type.maxSpeed - type.minSpeed);
    const spawnWorldY = state.player.worldY + 760 + Math.random() * 140;

    // Ensure safe spacing so vehicles never overlap on spawn
    const tooClose = state.vehicles.some(
      (v) => v.lane === lane && Math.abs(v.worldY - spawnWorldY) < v.h + type.h + 150
    );
    if (tooClose) return;

    state.vehicles.push({
      lane,
      x: LANE_CENTERS[lane],
      worldY: spawnWorldY,
      w: type.w,
      h: type.h,
      kind: type.kind,
      color,
      speed,
    });
  }

  function updateTraffic(dt) {
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      spawnVehicle();
      state.spawnTimer = 0.85 + Math.random() * 0.75;
    }

    // Move vehicles independently toward the player (decreasing worldY)
    for (let i = state.vehicles.length - 1; i >= 0; i--) {
      const v = state.vehicles[i];
      v.worldY -= v.speed * dt;

      // Maintain safe lane spacing behind slower vehicles ahead
      for (let j = 0; j < state.vehicles.length; j++) {
        if (i === j) continue;
        const other = state.vehicles[j];
        if (other.lane === v.lane && other.worldY < v.worldY) {
          const gap = v.worldY - other.worldY - (v.h + other.h) * 0.5;
          if (gap < 90) {
            v.speed = Math.min(v.speed, other.speed);
          }
        }
      }

      // Cull vehicles well behind the camera
      if (v.worldY < state.player.worldY - 360) {
        state.vehicles.splice(i, 1);
      }
    }
  }

  /* Main Simulation Update */
  function update(dt) {
    if (state.mode === "paused" || state.mode === "gameover" || state.mode === "complete") {
      return;
    }

    state.elapsed += dt;

    // Traffic ALWAYS keeps moving while playing OR parked reading a billboard
    updateTraffic(dt);

    if (state.mode !== "playing") {
      return;
    }

    const p = state.player;
    if (p.invulnTimer > 0) {
      p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    }

    /* STRICT ZERO-DRIFT MOVEMENT: move ONLY while an arrow key is pressed */
    const maxFwd = 340;
    const maxRev = -150;
    const steerSpeed = 270;

    if (keys.ArrowUp) {
      p.speed = Math.min(maxFwd, p.speed + 680 * dt);
    } else if (keys.ArrowDown) {
      p.speed = Math.max(maxRev, p.speed - 560 * dt);
    } else {
      // Stop immediately when vertical arrow keys are released
      p.speed = 0;
    }

    if (keys.ArrowLeft && !keys.ArrowRight) {
      p.vx = -steerSpeed;
    } else if (keys.ArrowRight && !keys.ArrowLeft) {
      p.vx = steerSpeed;
    } else {
      // Stop immediately when horizontal arrow keys are released
      p.vx = 0;
    }

    p.worldY = Math.max(0, Math.min(MAX_WORLD_Y, p.worldY + p.speed * dt));
    p.x += p.vx * dt;

    // Smooth visual tilt & subtle pedal bob ONLY when moving
    const targetTilt = p.vx < 0 ? -0.095 : p.vx > 0 ? 0.095 : 0;
    p.tilt += (targetTilt - p.tilt) * Math.min(1, dt * 14);
    if (Math.abs(p.speed) > 10 || Math.abs(p.vx) > 10) {
      p.bobPhase += dt * 11;
    } else {
      p.bobPhase = 0;
    }

    // Clamp extreme outer bounds
    p.x = Math.max(60, Math.min(LOGICAL_W - 60, p.x));

    // Check parking bay state
    const bayCp = findBayAt(p.x, p.worldY);
    state.activeBayCp = bayCp;

    if (bayCp) {
      parkPrompt.hidden = false;
      parkPromptText.textContent = `Press ENTER to Read — ${bayCp.title}`;
    } else {
      parkPrompt.hidden = true;
    }

    // Check off-road boundary (only outside main road & outside parking bays)
    if (!isWithinPlayableRoad(p.x, p.worldY) && p.invulnTimer <= 0) {
      triggerGameOver(
        "Off the Playable Road",
        "Stay on the road lanes or steer into the marked cyan parking bays beside each billboard."
      );
      return;
    }

    // Check collisions with traffic (safe while parked inside a bay!)
    if (!bayCp && p.invulnTimer <= 0) {
      const pHalfW = p.w * 0.34;
      const pHalfH = p.h * 0.34;
      for (const v of state.vehicles) {
        const dx = Math.abs(p.x - v.x);
        const dy = Math.abs(p.worldY - v.worldY);
        if (dx < pHalfW + v.w * 0.42 && dy < pHalfH + v.h * 0.42) {
          triggerGameOver(
            "Oops! Watch the Road",
            `You collided with an oncoming ${v.kind}. Your completed checkpoints are safely saved.`
          );
          return;
        }
      }
    }
  }

  /* Coordinate Conversion: World Y -> Canvas Logical Y */
  function worldToScreenY(worldY) {
    return PLAYER_SCREEN_Y - (worldY - state.player.worldY);
  }

  /* ========================================================================
     Rendering
     ======================================================================== */

  function drawScenery(camY, bounds) {
    // Full-bleed deep teal-slate roadside ground matching portfolio aesthetic
    const bgGrad = ctx.createLinearGradient(bounds.left, 0, bounds.right, 0);
    bgGrad.addColorStop(0, "#052230");
    bgGrad.addColorStop(0.24, "#0b394b");
    bgGrad.addColorStop(0.76, "#0b394b");
    bgGrad.addColorStop(1, "#052230");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(bounds.left, bounds.top, bounds.right - bounds.left, bounds.bottom - bounds.top);

    // Repeating trees, buildings & streetlights synced to world coordinates
    const step = 220;
    const firstTile = Math.floor((camY - 420) / step) * step;

    for (let wy = firstTile; wy < camY + 980; wy += step) {
      const sy = worldToScreenY(wy);
      if (sy < bounds.top - 180 || sy > bounds.bottom + 180) continue;

      const idx = Math.abs(Math.round(wy / step));

      // Skip scenery directly overlapping a parking bay
      const blockedLeft = CHECKPOINTS.some((cp) => cp.side === "left" && Math.abs(wy - cp.worldY) < 230);
      const blockedRight = CHECKPOINTS.some((cp) => cp.side === "right" && Math.abs(wy - cp.worldY) < 230);

      // Left side building or tree
      if (!blockedLeft) {
        if (idx % 2 === 0) {
          drawTree(130, sy);
          drawBuilding(24, sy - 42, 76, 84);
        } else {
          drawTree(78, sy - 10);
          drawStreetlight(ROAD_LEFT - 18, sy, "left");
        }
      }

      // Right side building or tree
      if (!blockedRight) {
        if (idx % 2 === 1) {
          drawTree(872, sy);
          drawBuilding(904, sy - 42, 76, 84);
        } else {
          drawTree(920, sy + 8);
          drawStreetlight(ROAD_RIGHT + 18, sy, "right");
        }
      }
    }
  }

  function drawTree(x, y) {
    ctx.save();
    ctx.fillStyle = "rgba(0,0,0,0.28)";
    ctx.beginPath();
    ctx.ellipse(x + 4, y + 8, 28, 20, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#125c5a";
    ctx.beginPath();
    ctx.arc(x, y, 26, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#1f8079";
    ctx.beginPath();
    ctx.arc(x - 6, y - 6, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawBuilding(x, y, w, h) {
    ctx.save();
    ctx.fillStyle = "#082938";
    ctx.strokeStyle = "rgba(108, 225, 234, 0.2)";
    ctx.lineWidth = 2;
    ctx.fillRect(x, y, w, h);
    ctx.strokeRect(x, y, w, h);

    // Subtle lit windows
    ctx.fillStyle = "rgba(108, 225, 234, 0.24)";
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        ctx.fillRect(x + 12 + c * 20, y + 14 + r * 22, 10, 12);
      }
    }
    ctx.restore();
  }

  function drawStreetlight(x, y, side) {
    ctx.save();
    ctx.fillStyle = "#2b4a57";
    ctx.fillRect(x - 3, y - 4, 6, 8);
    const glowX = side === "left" ? x + 22 : x - 22;
    const g = ctx.createRadialGradient(glowX, y, 2, glowX, y, 52);
    g.addColorStop(0, "rgba(108, 225, 234, 0.28)");
    g.addColorStop(1, "rgba(108, 225, 234, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(glowX, y, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawRoad(camY, bounds) {
    const roadH = bounds.bottom - bounds.top;

    // Full-height asphalt surface
    ctx.fillStyle = "#172730";
    ctx.fillRect(ROAD_LEFT, bounds.top, ROAD_RIGHT - ROAD_LEFT, roadH);

    // Subtle edge shoulders
    ctx.fillStyle = "#223945";
    ctx.fillRect(ROAD_LEFT - 8, bounds.top, 8, roadH);
    ctx.fillRect(ROAD_RIGHT, bounds.top, 8, roadH);

    // Solid outer lane borders
    ctx.strokeStyle = "#f3f0e4";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(ROAD_LEFT + 6, bounds.top);
    ctx.lineTo(ROAD_LEFT + 6, bounds.bottom);
    ctx.moveTo(ROAD_RIGHT - 6, bounds.top);
    ctx.lineTo(ROAD_RIGHT - 6, bounds.bottom);
    ctx.stroke();

    // Dashed lane dividers scrolling cleanly with worldY
    const dashStep = 76;
    const offset = camY % dashStep;
    ctx.strokeStyle = "rgba(243, 240, 228, 0.72)";
    ctx.lineWidth = 3;
    ctx.setLineDash([36, 40]);
    ctx.lineDashOffset = -offset;

    for (let i = 1; i <= 2; i++) {
      const lx = ROAD_LEFT + LANE_WIDTH * i;
      ctx.beginPath();
      ctx.moveTo(lx, bounds.top - 80);
      ctx.lineTo(lx, bounds.bottom + 80);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Start line marker at worldY = 0
    const startY = worldToScreenY(0);
    if (startY > bounds.top - 40 && startY < bounds.bottom + 40) {
      ctx.fillStyle = "rgba(108, 225, 234, 0.2)";
      ctx.fillRect(ROAD_LEFT + 10, startY - 12, ROAD_RIGHT - ROAD_LEFT - 20, 24);
      ctx.fillStyle = "#f3f0e4";
      ctx.font = "700 13px 'Space Grotesk', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("START JOURNEY", LANE_CENTERS[1], startY + 5);
    }
  }

  function drawParkingBaysAndBillboards() {
    CHECKPOINTS.forEach((cp) => {
      const b = getBayRect(cp);
      const yTop = worldToScreenY(b.y1);
      const yBot = worldToScreenY(b.y0);
      if (yBot < -220 || yTop > LOGICAL_H + 220) return;

      const isDone = cp.id <= completedCount;
      const isNext = cp.id === completedCount + 1;
      const isInside = state.activeBayCp && state.activeBayCp.id === cp.id;
      const pulse = 0.65 + 0.35 * Math.sin(state.elapsed * 4.5);

      // Paved Parking Bay surface
      ctx.save();
      ctx.fillStyle = isInside
        ? "rgba(108, 225, 234, 0.22)"
        : isNext
        ? `rgba(108, 225, 234, ${0.1 + 0.06 * pulse})`
        : "rgba(21, 52, 66, 0.85)";
      ctx.fillRect(b.x0, yTop, b.x1 - b.x0, yBot - yTop);

      // Cyan bay border
      ctx.strokeStyle = isDone ? "#4ade80" : isNext ? "#6ce1ea" : "rgba(108, 225, 234, 0.55)";
      ctx.lineWidth = isNext || isInside ? 3.5 : 2;
      ctx.setLineDash([12, 8]);
      ctx.strokeRect(b.x0, yTop, b.x1 - b.x0, yBot - yTop);
      ctx.setLineDash([]);

      // Big "P" marker inside parking bay
      const bayMidX = (b.x0 + b.x1) * 0.5;
      const bayMidY = (yTop + yBot) * 0.5;
      ctx.fillStyle = isDone ? "rgba(74, 222, 128, 0.28)" : "rgba(108, 225, 234, 0.28)";
      ctx.font = "800 34px 'Plus Jakarta Sans', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(isDone ? "✓" : "P", bayMidX, bayMidY + 12);

      // Roadside Billboard displaying ACTUAL webpage screenshot (cleanly above parking bay)
      const boardW = 204;
      const boardH = 136;
      const boardX = cp.side === "right" ? ROAD_RIGHT + 20 : ROAD_LEFT - boardW - 20;
      const boardY = yTop - boardH - 28;

      // Support posts
      ctx.fillStyle = "#335463";
      ctx.fillRect(boardX + 26, boardY + boardH, 8, 26);
      ctx.fillRect(boardX + boardW - 34, boardY + boardH, 8, 26);

      // Billboard glow + frame
      ctx.shadowColor = isDone ? "rgba(74, 222, 128, 0.35)" : "rgba(108, 225, 234, 0.45)";
      ctx.shadowBlur = isNext ? 22 : 12;
      ctx.fillStyle = "#062836";
      ctx.strokeStyle = isDone ? "#4ade80" : "#6ce1ea";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(boardX, boardY, boardW, boardH, 10);
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Draw actual portfolio screenshot inside billboard
      const img = boardImages[cp.id];
      if (img && img.complete && img.naturalWidth > 0) {
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(boardX + 4, boardY + 4, boardW - 8, boardH - 28, 7);
        ctx.clip();
        ctx.drawImage(img, boardX + 4, boardY + 4, boardW - 8, boardH - 28);
        ctx.restore();
      }

      // Billboard title bar
      ctx.fillStyle = "rgba(4, 24, 34, 0.92)";
      ctx.fillRect(boardX + 3, boardY + boardH - 26, boardW - 6, 23);
      ctx.fillStyle = isDone ? "#4ade80" : "#6ce1ea";
      ctx.font = "800 11px 'Space Grotesk', sans-serif";
      ctx.textAlign = "left";
      ctx.fillText(`0${cp.id}`, boardX + 10, boardY + boardH - 10);

      ctx.fillStyle = "#f3f0e4";
      ctx.font = "700 12px 'Plus Jakarta Sans', sans-serif";
      ctx.fillText(cp.title, boardX + 32, boardY + boardH - 10);

      ctx.restore();
    });
  }

  function drawVehicle(v) {
    const sy = worldToScreenY(v.worldY);
    if (sy < -200 || sy > LOGICAL_H + 200) return;

    ctx.save();
    ctx.translate(v.x, sy);

    // Shadow
    ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
    ctx.beginPath();
    ctx.roundRect(-v.w * 0.5 + 4, -v.h * 0.5 + 6, v.w, v.h, 10);
    ctx.fill();

    // Body
    ctx.fillStyle = v.color;
    ctx.beginPath();
    ctx.roundRect(-v.w * 0.5, -v.h * 0.5, v.w, v.h, v.kind === "bus" ? 8 : 12);
    ctx.fill();

    // Windshield facing player (bottom edge = approaching front)
    ctx.fillStyle = "#0e222e";
    if (v.kind === "moto") {
      ctx.beginPath();
      ctx.roundRect(-v.w * 0.34, 6, v.w * 0.68, 16, 4);
      ctx.fill();
      // Rider helmet
      ctx.fillStyle = "#f3f0e4";
      ctx.beginPath();
      ctx.arc(0, -4, 9, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.roundRect(-v.w * 0.38, v.h * 0.14, v.w * 0.76, v.kind === "bus" ? 20 : 22, 5);
      ctx.fill();
      ctx.beginPath();
      ctx.roundRect(-v.w * 0.36, -v.h * 0.34, v.w * 0.72, 16, 4);
      ctx.fill();
    }

    // Glowing oncoming headlights
    ctx.fillStyle = "rgba(255, 248, 196, 0.92)";
    if (v.kind === "moto") {
      ctx.beginPath();
      ctx.arc(0, v.h * 0.5 - 3, 4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillRect(-v.w * 0.38, v.h * 0.5 - 5, 11, 5);
      ctx.fillRect(v.w * 0.38 - 11, v.h * 0.5 - 5, 11, 5);
    }

    // Subtle headlight cone
    const beam = ctx.createLinearGradient(0, v.h * 0.5, 0, v.h * 0.5 + 56);
    beam.addColorStop(0, "rgba(255, 248, 196, 0.2)");
    beam.addColorStop(1, "rgba(255, 248, 196, 0)");
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(-v.w * 0.42, v.h * 0.5);
    ctx.lineTo(v.w * 0.42, v.h * 0.5);
    ctx.lineTo(v.w * 0.72, v.h * 0.5 + 56);
    ctx.lineTo(-v.w * 0.72, v.h * 0.5 + 56);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  function drawPlayer() {
    const p = state.player;
    const bob = p.bobPhase ? Math.sin(p.bobPhase) * 2.5 : 0;

    ctx.save();
    ctx.translate(p.x, PLAYER_SCREEN_Y + bob);
    ctx.rotate(p.tilt);

    // Subtle invulnerability blink after respawn
    if (p.invulnTimer > 0 && Math.floor(p.invulnTimer * 10) % 2 === 0) {
      ctx.globalAlpha = 0.55;
    }

    // Contact shadow beneath bicycle tires
    ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
    ctx.beginPath();
    ctx.ellipse(0, 44, 24, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    // Draw the user's ACTUAL bicycle-riding character PNG preserving exact proportions
    if (cyclistImg.complete && cyclistImg.naturalWidth > 0) {
      const targetH = 112;
      const ratio = cyclistImg.naturalWidth / cyclistImg.naturalHeight;
      const targetW = targetH * ratio;
      ctx.drawImage(cyclistImg, -targetW * 0.5, -targetH * 0.56, targetW, targetH);
    }

    ctx.restore();
  }

  function render() {
    const parent = canvas.parentElement.getBoundingClientRect();
    ctx.fillStyle = "#041d29";
    ctx.fillRect(0, 0, parent.width, parent.height);

    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);

    const bounds = {
      left: -offsetX / scale - 40,
      right: (parent.width - offsetX) / scale + 40,
      top: -offsetY / scale - 40,
      bottom: (parent.height - offsetY) / scale + 40,
    };

    drawScenery(state.player.worldY, bounds);
    drawRoad(state.player.worldY, bounds);
    drawParkingBaysAndBillboards();

    // Draw vehicles sorted top-to-bottom
    const sorted = [...state.vehicles].sort((a, b) => b.worldY - a.worldY);
    sorted.forEach(drawVehicle);

    drawPlayer();
    ctx.restore();
  }

  /* Animation Loop */
  function loop(timestamp) {
    if (!lastFrameTime) lastFrameTime = timestamp;
    const dt = Math.min((timestamp - lastFrameTime) / 1000, 0.05);
    lastFrameTime = timestamp;

    update(dt);
    render();
    rafId = window.requestAnimationFrame(loop);
  }

  /* Event Handlers */
  function onKeyDown(event) {
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.key)) {
      if (state.mode === "playing") {
        event.preventDefault();
        keys[event.key] = true;
      }
      return;
    }

    if (event.key === "Enter" && state.mode === "playing" && state.activeBayCp) {
      event.preventDefault();
      openBoardPreview(state.activeBayCp);
      return;
    }

    if (event.key === "Escape") {
      if (state.mode === "preview") {
        closeBoardPreview();
      } else if (state.mode === "playing") {
        togglePause();
      } else if (state.mode === "paused") {
        togglePause();
      }
    }
  }

  function onKeyUp(event) {
    if (event.key in keys) {
      keys[event.key] = false;
    }
  }

  function togglePause() {
    if (state.mode === "playing") {
      clearKeys();
      state.player.speed = 0;
      state.player.vx = 0;
      state.mode = "paused";
      pauseOverlay.hidden = false;
    } else if (state.mode === "paused") {
      pauseOverlay.hidden = true;
      state.mode = "playing";
    }
    updateHud();
  }

  /* Bind Touch Buttons as Held Keys */
  document.querySelectorAll(".touch-btn").forEach((btn) => {
    const key = btn.dataset.key;
    const press = (e) => {
      e.preventDefault();
      if (state.mode === "playing") {
        keys[key] = true;
        btn.classList.add("is-pressed");
      }
    };
    const release = () => {
      keys[key] = false;
      btn.classList.remove("is-pressed");
    };
    btn.addEventListener("pointerdown", press);
    btn.addEventListener("pointerup", release);
    btn.addEventListener("pointercancel", release);
    btn.addEventListener("pointerleave", release);
  });

  window.addEventListener("keydown", onKeyDown, { passive: false });
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", clearKeys);
  window.addEventListener("resize", resizeCanvas);

  btnPause.addEventListener("click", togglePause);
  btnResume.addEventListener("click", togglePause);
  btnRestart.addEventListener("click", () => spawnAtCheckpoint(completedCount));
  btnPauseRestart.addEventListener("click", () => spawnAtCheckpoint(completedCount));
  btnRestartCheckpoint.addEventListener("click", () => spawnAtCheckpoint(completedCount));
  btnRestartBeginning.addEventListener("click", () => {
    completedCount = 0;
    saveProgress(0);
    spawnAtCheckpoint(0);
  });
  btnPlayAgain.addEventListener("click", () => {
    completedCount = 0;
    saveProgress(0);
    spawnAtCheckpoint(0);
  });
  parkPrompt.addEventListener("click", () => {
    if (state.activeBayCp) openBoardPreview(state.activeBayCp);
  });
  btnCloseBoard.addEventListener("click", closeBoardPreview);
  btnBoardContinue.addEventListener("click", closeBoardPreview);

  /* Initialize */
  resizeCanvas();
  updateHud();
  rafId = window.requestAnimationFrame(loop);

  window.addEventListener("beforeunload", () => {
    if (rafId) window.cancelAnimationFrame(rafId);
  });
})();
