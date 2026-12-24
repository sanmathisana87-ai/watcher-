(() => {
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");
  const restartBtn = document.getElementById("restartBtn");

  // Logical play-area dimensions (16:9)
  const LOGICAL_WIDTH = 1280;
  const LOGICAL_HEIGHT = 720;
  const PLAY_MARGIN = 48;

  // Restrained Phase 2 Palette
  const PALETTE = {
    bg: "#050706",
    grayGreenDark: "#1c2420",
    grayGreenMid: "#38443e",
    grayGreenLight: "#6f8278",
    player: "#d9e6de",
    warningRed: "#d9383a",
    warningRedGlow: "rgba(217, 56, 58, 0.24)",
    shardLime: "#a6ff4d",
    shardLimeGlow: "rgba(166, 255, 77, 0.22)",
  };

  const playArea = {
    x: PLAY_MARGIN,
    y: PLAY_MARGIN,
    width: LOGICAL_WIDTH - PLAY_MARGIN * 2,
    height: LOGICAL_HEIGHT - PLAY_MARGIN * 2,
  };

  const TOTAL_PHASES = 20;

  const LEVELS = [
    {
      playerStart: { x: playArea.x + 90, y: LOGICAL_HEIGHT / 2 },
      watcherStart: { x: playArea.x + playArea.width - 110, y: LOGICAL_HEIGHT / 2 },
      watcherSpeed: 155,
      obstacles: [
        { x: 340, y: 170, w: 90, h: 150 },
        { x: 600, y: 390, w: 130, h: 80 },
        { x: 830, y: 160, w: 80, h: 140 },
      ],
      hazards: [
        { x: 470, y: 270, w: 96, h: 96, baseX: 470, baseY: 270, dx: 0, dy: 80, speed: 1.4, phase: 0 },
        { x: 760, y: 460, w: 110, h: 72, baseX: 760, baseY: 460, dx: 90, dy: 0, speed: 1.2, phase: 1.5 },
      ],
      shards: [
        { x: 260, y: 140, radius: 9, collected: false },
        { x: 640, y: 180, radius: 9, collected: false },
        { x: 980, y: 540, radius: 9, collected: false },
      ],
    },
    {
      playerStart: { x: playArea.x + 80, y: playArea.y + 80 },
      watcherStart: { x: playArea.x + playArea.width - 90, y: playArea.y + playArea.height - 90 },
      watcherSpeed: 175,
      obstacles: [
        { x: 260, y: 140, w: 70, h: 210 },
        { x: 480, y: 310, w: 170, h: 70 },
        { x: 560, y: 120, w: 70, h: 130 },
        { x: 780, y: 230, w: 80, h: 230 },
        { x: 960, y: 130, w: 110, h: 70 },
      ],
      hazards: [
        { x: 370, y: 440, w: 110, h: 80, baseX: 370, baseY: 440, dx: 110, dy: 0, speed: 1.7, phase: 0 },
        { x: 660, y: 140, w: 90, h: 90, baseX: 660, baseY: 140, dx: 0, dy: 120, speed: 1.9, phase: 1.1 },
        { x: 900, y: 480, w: 120, h: 75, baseX: 900, baseY: 480, dx: 95, dy: 0, speed: 1.6, phase: 2.3 },
      ],
      shards: [
        { x: 200, y: 560, radius: 9, collected: false },
        { x: 520, y: 210, radius: 9, collected: false },
        { x: 720, y: 540, radius: 9, collected: false },
        { x: 1080, y: 260, radius: 9, collected: false },
      ],
    },
  ];

  const state = {
    lastTime: 0,
    elapsed: 0,
    level: 1,
    score: 0,
    shardsCollected: 0,
    started: false,
    transitionTimer: 0,
    gameOver: false,
    loseReason: "THE WATCHER FOUND YOU",
    levelCleared: false,
    keys: new Set(),
    mouse: { x: LOGICAL_WIDTH / 2, y: LOGICAL_HEIGHT / 2 },
    pointer: { active: false, id: null, x: LOGICAL_WIDTH / 2, y: LOGICAL_HEIGHT / 2 },
    player: {
      x: playArea.x + 140,
      y: LOGICAL_HEIGHT / 2,
      vx: 0,
      vy: 0,
      radius: 11,
      speed: 240,
      accel: 1800,
      friction: 12,
      angle: 0,
    },
    watcher: {
      x: playArea.x + playArea.width - 170,
      y: LOGICAL_HEIGHT / 2,
      radius: 18,
      speed: 155,
      isMoving: false,
    },
    obstacles: [
      { x: 340, y: 170, w: 90, h: 150 },
      { x: 600, y: 390, w: 130, h: 80 },
      { x: 830, y: 160, w: 80, h: 140 },
    ],
    hazards: [
      { x: 470, y: 270, w: 96, h: 96 },
      { x: 760, y: 460, w: 110, h: 72 },
    ],
    shards: [
      { x: 260, y: 140, radius: 9, collected: false },
      { x: 640, y: 180, radius: 9, collected: false },
      { x: 980, y: 540, radius: 9, collected: false },
    ],
    motes: [],
  };

  // Populate ambient dust motes for atmosphere
  for (let i = 0; i < 45; i++) {
    state.motes.push({
      x: Math.random() * LOGICAL_WIDTH,
      y: Math.random() * LOGICAL_HEIGHT,
      vx: (Math.random() - 0.5) * 14,
      vy: -4 - Math.random() * 12,
      size: 0.8 + Math.random() * 1.8,
      alpha: 0.08 + Math.random() * 0.22,
    });
  }

  function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    canvas.height = Math.max(1, Math.floor(rect.height * dpr));
  }

  function toLogicalCoords(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * LOGICAL_WIDTH,
      y: ((clientY - rect.top) / rect.height) * LOGICAL_HEIGHT,
    };
  }

  window.addEventListener("resize", resizeCanvas);

  function loadLevel(levelNum) {
    const def = LEVELS[levelNum - 1];
    state.level = levelNum;
    state.shardsCollected = 0;
    state.gameOver = false;
    state.levelCleared = false;
    state.player.x = def.playerStart.x;
    state.player.y = def.playerStart.y;
    state.player.vx = 0;
    state.player.vy = 0;
    state.watcher.x = def.watcherStart.x;
    state.watcher.y = def.watcherStart.y;
    state.watcher.speed = def.watcherSpeed;
    state.watcher.isMoving = false;
    state.pointer.active = false;
    state.obstacles = def.obstacles.map((o) => ({ ...o }));
    state.hazards = def.hazards.map((h) => ({ ...h }));
    state.shards = def.shards.map((s) => ({ ...s, collected: false }));
  }

  function resetRun() {
    state.elapsed = 0;
    state.score = 0;
    state.transitionTimer = 0;
    state.started = true;
    loadLevel(1);
  }

  if (restartBtn) {
    restartBtn.addEventListener("click", () => {
      resetRun();
      canvas.focus();
    });
  }

  window.addEventListener("keydown", (e) => {
    const key = e.key.toLowerCase();
    if (!state.started) {
      if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright", " ", "enter"].includes(key)) {
        e.preventDefault();
        state.started = true;
      }
      return;
    }
    if (key === "r" && (state.gameOver || state.levelCleared)) {
      resetRun();
      return;
    }
    if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(key)) {
      e.preventDefault();
      state.keys.add(key);
    }
  });

  window.addEventListener("keyup", (e) => {
    state.keys.delete(e.key.toLowerCase());
  });

  window.addEventListener("blur", () => {
    state.keys.clear();
  });

  canvas.addEventListener("pointerdown", (e) => {
    if (!state.started) {
      state.started = true;
      return;
    }
    if (state.gameOver || state.levelCleared) {
      resetRun();
      return;
    }
    const pos = toLogicalCoords(e.clientX, e.clientY);
    state.pointer.active = true;
    state.pointer.id = e.pointerId;
    state.pointer.x = pos.x;
    state.pointer.y = pos.y;
    state.mouse = pos;
    canvas.setPointerCapture(e.pointerId);
  });

  canvas.addEventListener("pointermove", (e) => {
    const pos = toLogicalCoords(e.clientX, e.clientY);
    state.mouse = pos;
    if (state.pointer.active && e.pointerId === state.pointer.id) {
      state.pointer.x = pos.x;
      state.pointer.y = pos.y;
    }
  });

  function endPointer(e) {
    if (state.pointer.active && e.pointerId === state.pointer.id) {
      state.pointer.active = false;
      state.pointer.id = null;
    }
  }

  canvas.addEventListener("pointerup", endPointer);
  canvas.addEventListener("pointercancel", endPointer);

  function circleIntersectsRect(circle, rect) {
    const closestX = Math.max(rect.x, Math.min(circle.x, rect.x + rect.w));
    const closestY = Math.max(rect.y, Math.min(circle.y, rect.y + rect.h));
    const dx = circle.x - closestX;
    const dy = circle.y - closestY;
    return dx * dx + dy * dy <= circle.radius * circle.radius;
  }

  function resolveCircleRectCollision(circle, rect) {
    const closestX = Math.max(rect.x, Math.min(circle.x, rect.x + rect.w));
    const closestY = Math.max(rect.y, Math.min(circle.y, rect.y + rect.h));
    const dx = circle.x - closestX;
    const dy = circle.y - closestY;
    const distSq = dx * dx + dy * dy;

    if (distSq < circle.radius * circle.radius) {
      const dist = Math.sqrt(distSq);
      if (dist > 0.0001) {
        const overlap = circle.radius - dist;
        circle.x += (dx / dist) * overlap;
        circle.y += (dy / dist) * overlap;
      } else {
        // Fallback if center is inside rect
        circle.x += circle.radius;
      }
    }
  }

  function update(dt) {
    if (!state.started || state.gameOver || state.levelCleared) {
      return;
    }
    if (state.transitionTimer > 0) {
      state.transitionTimer = Math.max(0, state.transitionTimer - dt);
      return;
    }
    state.elapsed += dt;

    let dx = 0;
    let dy = 0;
    if (state.keys.has("w") || state.keys.has("arrowup")) dy -= 1;
    if (state.keys.has("s") || state.keys.has("arrowdown")) dy += 1;
    if (state.keys.has("a") || state.keys.has("arrowleft")) dx -= 1;
    if (state.keys.has("d") || state.keys.has("arrowright")) dx += 1;

    const p = state.player;
    if (dx === 0 && dy === 0 && state.pointer.active) {
      const pdx = state.pointer.x - p.x;
      const pdy = state.pointer.y - p.y;
      const pDist = Math.hypot(pdx, pdy);
      if (pDist > 6) {
        dx = pdx / pDist;
        dy = pdy / pDist;
      }
    } else if (dx !== 0 || dy !== 0) {
      const len = Math.hypot(dx, dy);
      dx /= len;
      dy /= len;
    }

    // Uniform 360-degree velocity interpolation
    const targetVx = dx * p.speed;
    const targetVy = dy * p.speed;
    const blend = 1 - Math.exp(-p.friction * dt);
    p.vx += (targetVx - p.vx) * blend;
    p.vy += (targetVy - p.vy) * blend;

    p.x += p.vx * dt;
    p.y += p.vy * dt;

    // Resolve collisions with static obstacles and clamp inside play-area walls
    for (const obs of state.obstacles) {
      resolveCircleRectCollision(p, obs);
    }
    p.x = Math.max(playArea.x + p.radius, Math.min(playArea.x + playArea.width - p.radius, p.x));
    p.y = Math.max(playArea.y + p.radius, Math.min(playArea.y + playArea.height - p.radius, p.y));

    p.angle = Math.atan2(state.mouse.y - p.y, state.mouse.x - p.x);

    // Watcher moves toward the player only when the player stops moving
    const w = state.watcher;
    const playerMoving = Math.hypot(p.vx, p.vy) > 12;
    if (!playerMoving) {
      const wdx = p.x - w.x;
      const wdy = p.y - w.y;
      const wDist = Math.hypot(wdx, wdy);
      if (wDist > 1) {
        w.x += (wdx / wDist) * w.speed * dt;
        w.y += (wdy / wDist) * w.speed * dt;
        w.isMoving = true;
      } else {
        w.isMoving = false;
      }

      for (const obs of state.obstacles) {
        resolveCircleRectCollision(w, obs);
      }
      w.x = Math.max(playArea.x + w.radius, Math.min(playArea.x + playArea.width - w.radius, w.x));
      w.y = Math.max(playArea.y + w.radius, Math.min(playArea.y + playArea.height - w.radius, w.y));
    } else {
      w.isMoving = false;
    }

    // Check signal shard collection
    for (const s of state.shards) {
      if (!s.collected && Math.hypot(p.x - s.x, p.y - s.y) <= p.radius + s.radius) {
        s.collected = true;
        state.shardsCollected += 1;
        state.score += 100;
      }
    }

    if (state.shardsCollected === state.shards.length) {
      if (state.level < LEVELS.length) {
        loadLevel(state.level + 1);
        state.transitionTimer = 2.6;
      } else {
        state.levelCleared = true;
        w.isMoving = false;
      }
      return;
    }

    // Update patrolling hazards and check collision
    for (const haz of state.hazards) {
      if (haz.speed) {
        const offset = Math.sin(state.elapsed * haz.speed + (haz.phase || 0));
        haz.x = haz.baseX + (haz.dx || 0) * offset;
        haz.y = haz.baseY + (haz.dy || 0) * offset;
      }
      if (circleIntersectsRect(p, haz)) {
        state.gameOver = true;
        state.loseReason = "TERMINATED BY HAZARD";
        w.isMoving = false;
        return;
      }
    }

    // Check capture collision
    if (Math.hypot(p.x - w.x, p.y - w.y) <= p.radius + w.radius) {
      state.gameOver = true;
      state.loseReason = "THE WATCHER FOUND YOU";
      w.isMoving = false;
    }

    // Update ambient dust motes
    for (const m of state.motes) {
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      if (m.y < 0) m.y = LOGICAL_HEIGHT;
      if (m.x < 0) m.x = LOGICAL_WIDTH;
      if (m.x > LOGICAL_WIDTH) m.x = 0;
    }
  }

  function drawObstacles() {
    for (const obs of state.obstacles) {
      ctx.fillStyle = PALETTE.grayGreenDark;
      ctx.fillRect(obs.x, obs.y, obs.w, obs.h);

      ctx.strokeStyle = PALETTE.grayGreenLight;
      ctx.lineWidth = 2;
      ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);

      // Subtle inner bevel
      ctx.strokeStyle = "rgba(111, 130, 120, 0.22)";
      ctx.lineWidth = 1;
      ctx.strokeRect(obs.x + 5, obs.y + 5, obs.w - 10, obs.h - 10);
    }
  }

  function drawHazards() {
    const pulse = 0.55 + Math.sin(state.elapsed * 4.5) * 0.25;
    for (const haz of state.hazards) {
      ctx.fillStyle = `rgba(217, 56, 58, ${0.12 * pulse})`;
      ctx.fillRect(haz.x, haz.y, haz.w, haz.h);

      // Warning diagonal stripes
      ctx.save();
      ctx.beginPath();
      ctx.rect(haz.x, haz.y, haz.w, haz.h);
      ctx.clip();
      ctx.strokeStyle = `rgba(217, 56, 58, ${0.35 * pulse})`;
      ctx.lineWidth = 2;
      const step = 14;
      for (let d = -haz.h; d < haz.w + haz.h; d += step) {
        ctx.beginPath();
        ctx.moveTo(haz.x + d, haz.y);
        ctx.lineTo(haz.x + d - haz.h, haz.y + haz.h);
        ctx.stroke();
      }
      ctx.restore();

      ctx.strokeStyle = PALETTE.warningRed;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(haz.x, haz.y, haz.w, haz.h);
    }
  }

  function drawShards() {
    for (let i = 0; i < state.shards.length; i++) {
      const s = state.shards[i];
      if (s.collected) continue;
      const bob = Math.sin(state.elapsed * 3 + i * 1.7) * 2.5;
      const rot = state.elapsed * 1.4 + i;

      // Soft lime glow
      const glow = ctx.createRadialGradient(s.x, s.y + bob, 1, s.x, s.y + bob, 26);
      glow.addColorStop(0, PALETTE.shardLimeGlow);
      glow.addColorStop(1, "rgba(5, 7, 6, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(s.x, s.y + bob, 26, 0, Math.PI * 2);
      ctx.fill();

      // Rotating diamond shard
      ctx.save();
      ctx.translate(s.x, s.y + bob);
      ctx.rotate(rot);
      ctx.fillStyle = PALETTE.shardLime;
      ctx.beginPath();
      ctx.moveTo(0, -s.radius);
      ctx.lineTo(s.radius * 0.72, 0);
      ctx.lineTo(0, s.radius);
      ctx.lineTo(-s.radius * 0.72, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  function drawWatcher() {
    const w = state.watcher;
    const pulse = 0.8 + Math.sin(state.elapsed * 3.2) * 0.2;

    // Threatening pursuit sightline when hunting
    if (w.isMoving) {
      const p = state.player;
      const dist = Math.hypot(p.x - w.x, p.y - w.y);
      const proximity = Math.max(0.15, Math.min(0.65, 1 - dist / 600));
      ctx.save();
      ctx.strokeStyle = `rgba(217, 56, 58, ${proximity})`;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(w.x, w.y);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      ctx.restore();
    }

    // Threat aura
    const aura = ctx.createRadialGradient(w.x, w.y, 4, w.x, w.y, 88 * pulse);
    aura.addColorStop(0, PALETTE.warningRedGlow);
    aura.addColorStop(1, "rgba(5, 7, 6, 0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(w.x, w.y, 88 * pulse, 0, Math.PI * 2);
    ctx.fill();

    // Outer scan ring (intensifies when hunting)
    ctx.strokeStyle = w.isMoving ? "rgba(217, 56, 58, 0.85)" : "rgba(217, 56, 58, 0.35)";
    ctx.lineWidth = w.isMoving ? 2 : 1.5;
    ctx.beginPath();
    ctx.arc(w.x, w.y, w.radius + 8 + Math.sin(state.elapsed * 4) * 2, 0, Math.PI * 2);
    ctx.stroke();

    // Angular Watcher body
    ctx.fillStyle = "#16090a";
    ctx.strokeStyle = PALETTE.warningRed;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(w.x, w.y - w.radius);
    ctx.lineTo(w.x + w.radius, w.y);
    ctx.lineTo(w.x, w.y + w.radius);
    ctx.lineTo(w.x - w.radius, w.y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Watching eye core
    ctx.fillStyle = PALETTE.warningRed;
    ctx.beginPath();
    ctx.arc(w.x, w.y, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  function render() {
    ctx.save();
    ctx.setTransform(canvas.width / LOGICAL_WIDTH, 0, 0, canvas.height / LOGICAL_HEIGHT, 0, 0);

    // 1. Near-black background
    ctx.fillStyle = PALETTE.bg;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    // 2. Subtle muted gray-green floor grid inside the play area
    ctx.strokeStyle = "rgba(90, 107, 99, 0.08)";
    ctx.lineWidth = 1;
    const gridSize = 48;
    ctx.beginPath();
    for (let x = playArea.x; x <= playArea.x + playArea.width; x += gridSize) {
      ctx.moveTo(x, playArea.y);
      ctx.lineTo(x, playArea.y + playArea.height);
    }
    for (let y = playArea.y; y <= playArea.y + playArea.height; y += gridSize) {
      ctx.moveTo(playArea.x, y);
      ctx.lineTo(playArea.x + playArea.width, y);
    }
    ctx.stroke();

    // 3. Clear play-area boundary
    ctx.strokeStyle = PALETTE.grayGreenMid;
    ctx.lineWidth = 2;
    ctx.strokeRect(playArea.x, playArea.y, playArea.width, playArea.height);

    // 4. Environment & Entities
    drawHazards();
    drawObstacles();
    drawShards();
    drawWatcher();

    // 5. Player Flashlight cone
    const p = state.player;
    const flicker = 0.96 + Math.sin(state.elapsed * 17) * 0.02 + Math.cos(state.elapsed * 7.3) * 0.02;
    const coneLength = 320 * flicker;
    const coneHalfAngle = 0.4;

    const grad = ctx.createRadialGradient(p.x, p.y, 8, p.x, p.y, coneLength);
    grad.addColorStop(0, "rgba(217, 230, 222, 0.24)");
    grad.addColorStop(0.45, "rgba(111, 130, 120, 0.09)");
    grad.addColorStop(1, "rgba(5, 7, 6, 0)");

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.arc(p.x, p.y, coneLength, p.angle - coneHalfAngle, p.angle + coneHalfAngle);
    ctx.closePath();
    ctx.fill();

    // 6. Drifting dust motes
    for (const m of state.motes) {
      ctx.fillStyle = `rgba(142, 163, 152, ${m.alpha})`;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.size, 0, Math.PI * 2);
      ctx.fill();
    }

    // 7. Player entity (distinct pale silhouette + directional notch)
    ctx.fillStyle = PALETTE.player;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = PALETTE.bg;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.strokeStyle = PALETTE.player;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(p.x + Math.cos(p.angle) * (p.radius + 2), p.y + Math.sin(p.angle) * (p.radius + 2));
    ctx.lineTo(p.x + Math.cos(p.angle) * (p.radius + 8), p.y + Math.sin(p.angle) * (p.radius + 8));
    ctx.stroke();

    // 8. Phase 3 / Phase 15 HUD (20-phase progress meter)
    const hudY = playArea.y - 16;
    const totalShards = state.shards.length;
    const mins = String(Math.floor(state.elapsed / 60)).padStart(2, "0");
    const secs = String(Math.floor(state.elapsed % 60)).padStart(2, "0");

    const basePhase = (state.level - 1) * 10 + 1;
    const shardStep = totalShards > 0 ? Math.floor((state.shardsCollected / totalShards) * 9) : 0;
    const currentPhase = state.levelCleared ? TOTAL_PHASES : Math.min(state.level * 10, basePhase + shardStep);
    const phaseLabel = `PHASE ${String(currentPhase).padStart(2, "0")}/${TOTAL_PHASES}`;

    ctx.font = "14px 'Courier New', Courier, monospace";
    ctx.textAlign = "left";
    ctx.fillStyle = PALETTE.player;
    ctx.fillText(phaseLabel, playArea.x, hudY);

    // 20-phase progress bar
    const barX = playArea.x + 124;
    const barY = hudY - 10;
    const barW = 140;
    const barH = 8;
    ctx.fillStyle = PALETTE.grayGreenDark;
    ctx.fillRect(barX, barY, barW, barH);
    ctx.fillStyle = PALETTE.shardLime;
    ctx.fillRect(barX, barY, (barW * currentPhase) / TOTAL_PHASES, barH);
    ctx.strokeStyle = PALETTE.grayGreenMid;
    ctx.lineWidth = 1;
    ctx.strokeRect(barX, barY, barW, barH);

    // Elapsed time & Score
    ctx.fillStyle = PALETTE.grayGreenLight;
    ctx.fillText(`TIME ${mins}:${secs}`, barX + barW + 28, hudY);
    ctx.fillText(`SCORE ${String(state.score).padStart(4, "0")}`, barX + barW + 148, hudY);

    // Signal shards collected
    ctx.fillStyle = PALETTE.shardLime;
    ctx.fillText(`SHARDS ${state.shardsCollected}/${totalShards}`, barX + barW + 278, hudY);

    // Controls hint
    ctx.textAlign = "right";
    ctx.fillStyle = "rgba(111, 130, 120, 0.7)";
    ctx.fillText("WASD / ARROWS • MOUSE", playArea.x + playArea.width, hudY);
    ctx.textAlign = "left";

    // 9. Opening / Lose / Level Cleared overlays
    if (!state.started) {
      ctx.fillStyle = "rgba(5, 7, 6, 0.84)";
      ctx.fillRect(playArea.x, playArea.y, playArea.width, playArea.height);

      ctx.strokeStyle = PALETTE.grayGreenMid;
      ctx.lineWidth = 2;
      ctx.strokeRect(playArea.x + 2, playArea.y + 2, playArea.width - 4, playArea.height - 4);

      const cx = LOGICAL_WIDTH / 2;
      const cy = LOGICAL_HEIGHT / 2;

      ctx.textAlign = "center";
      ctx.fillStyle = PALETTE.player;
      ctx.font = "bold 40px 'Courier New', Courier, monospace";
      ctx.fillText("WATCHER", cx, cy - 64);

      ctx.fillStyle = PALETTE.shardLime;
      ctx.font = "16px 'Courier New', Courier, monospace";
      ctx.fillText("OBJECTIVE: COLLECT EVERY SIGNAL SHARD TO ADVANCE", cx, cy - 12);

      ctx.fillStyle = PALETTE.warningRed;
      ctx.font = "16px 'Courier New', Courier, monospace";
      ctx.fillText("RULE: KEEP MOVING — THE WATCHER ADVANCES WHENEVER YOU STOP", cx, cy + 20);

      ctx.fillStyle = PALETTE.grayGreenLight;
      ctx.font = "14px 'Courier New', Courier, monospace";
      ctx.fillText("PRESS WASD / ARROWS / ENTER OR CLICK / TAP TO BEGIN", cx, cy + 72);
      ctx.textAlign = "left";
    } else if (state.transitionTimer > 0) {
      ctx.fillStyle = "rgba(5, 7, 6, 0.84)";
      ctx.fillRect(playArea.x, playArea.y, playArea.width, playArea.height);

      ctx.strokeStyle = PALETTE.shardLime;
      ctx.lineWidth = 2;
      ctx.strokeRect(playArea.x + 2, playArea.y + 2, playArea.width - 4, playArea.height - 4);

      const cx = LOGICAL_WIDTH / 2;
      const cy = LOGICAL_HEIGHT / 2;

      ctx.textAlign = "center";
      ctx.fillStyle = PALETTE.shardLime;
      ctx.font = "bold 34px 'Courier New', Courier, monospace";
      ctx.fillText("LEVEL 1 CLEARED", cx, cy - 42);

      ctx.fillStyle = PALETTE.player;
      ctx.font = "16px 'Courier New', Courier, monospace";
      ctx.fillText("ENTERING LEVEL 2 (PHASES 11–20)", cx, cy + 2);

      ctx.fillStyle = PALETTE.warningRed;
      ctx.font = "15px 'Courier New', Courier, monospace";
      ctx.fillText("MORE SIGNAL SHARD TARGETS & MOVING HAZARDS AHEAD", cx, cy + 38);
      ctx.textAlign = "left";
    } else if (state.gameOver || state.levelCleared) {
      ctx.fillStyle = "rgba(5, 7, 6, 0.82)";
      ctx.fillRect(playArea.x, playArea.y, playArea.width, playArea.height);

      const accent = state.levelCleared ? PALETTE.shardLime : PALETTE.warningRed;
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      ctx.strokeRect(playArea.x + 2, playArea.y + 2, playArea.width - 4, playArea.height - 4);

      const cx = LOGICAL_WIDTH / 2;
      const cy = LOGICAL_HEIGHT / 2;

      ctx.textAlign = "center";
      ctx.fillStyle = accent;
      ctx.font = "bold 36px 'Courier New', Courier, monospace";
      ctx.fillText(state.levelCleared ? "ALL 20 PHASES COMPLETE" : "CAPTURED", cx, cy - 36);

      ctx.fillStyle = PALETTE.player;
      ctx.font = "16px 'Courier New', Courier, monospace";
      const subtitle = state.levelCleared
        ? `YOU ESCAPED THE WATCHER  •  TIME ${mins}:${secs}  •  FINAL SCORE ${state.score}`
        : `${state.loseReason}  •  TIME ${mins}:${secs}  •  SCORE ${state.score}`;
      ctx.fillText(subtitle, cx, cy + 6);

      ctx.fillStyle = PALETTE.grayGreenLight;
      ctx.font = "14px 'Courier New', Courier, monospace";
      ctx.fillText(
        state.levelCleared ? "PRESS [R] OR CLICK / TAP TO PLAY AGAIN" : "PRESS [R] OR CLICK / TAP TO RETRY",
        cx,
        cy + 48
      );
      ctx.textAlign = "left";
    }

    ctx.restore();
  }

  function loop(timestamp) {
    if (!state.lastTime) state.lastTime = timestamp;
    const dt = Math.min((timestamp - state.lastTime) / 1000, 0.1);
    state.lastTime = timestamp;

    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  resizeCanvas();
  requestAnimationFrame(loop);
})();
