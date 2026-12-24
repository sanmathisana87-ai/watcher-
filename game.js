(() => {
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  // Logical play-area dimensions (16:9)
  const LOGICAL_WIDTH = 1280;
  const LOGICAL_HEIGHT = 720;
  const PLAY_MARGIN = 48;

  const playArea = {
    x: PLAY_MARGIN,
    y: PLAY_MARGIN,
    width: LOGICAL_WIDTH - PLAY_MARGIN * 2,
    height: LOGICAL_HEIGHT - PLAY_MARGIN * 2,
  };

  const state = {
    lastTime: 0,
    elapsed: 0,
    keys: new Set(),
    mouse: { x: LOGICAL_WIDTH / 2, y: LOGICAL_HEIGHT / 2 },
    player: {
      x: LOGICAL_WIDTH / 2,
      y: LOGICAL_HEIGHT / 2,
      radius: 10,
      speed: 220,
      angle: 0,
    },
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

  window.addEventListener("keydown", (e) => {
    const key = e.key.toLowerCase();
    if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(key)) {
      e.preventDefault();
      state.keys.add(key);
    }
  });

  window.addEventListener("keyup", (e) => {
    state.keys.delete(e.key.toLowerCase());
  });

  canvas.addEventListener("mousemove", (e) => {
    state.mouse = toLogicalCoords(e.clientX, e.clientY);
  });

  function update(dt) {
    state.elapsed += dt;

    let dx = 0;
    let dy = 0;
    if (state.keys.has("w") || state.keys.has("arrowup")) dy -= 1;
    if (state.keys.has("s") || state.keys.has("arrowdown")) dy += 1;
    if (state.keys.has("a") || state.keys.has("arrowleft")) dx -= 1;
    if (state.keys.has("d") || state.keys.has("arrowright")) dx += 1;

    if (dx !== 0 || dy !== 0) {
      const len = Math.hypot(dx, dy);
      dx /= len;
      dy /= len;
    }

    const p = state.player;
    p.x += dx * p.speed * dt;
    p.y += dy * p.speed * dt;

    // Clamp player inside the clear play area
    p.x = Math.max(playArea.x + p.radius, Math.min(playArea.x + playArea.width - p.radius, p.x));
    p.y = Math.max(playArea.y + p.radius, Math.min(playArea.y + playArea.height - p.radius, p.y));

    p.angle = Math.atan2(state.mouse.y - p.y, state.mouse.x - p.x);

    // Update ambient dust motes
    for (const m of state.motes) {
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      if (m.y < 0) m.y = LOGICAL_HEIGHT;
      if (m.x < 0) m.x = LOGICAL_WIDTH;
      if (m.x > LOGICAL_WIDTH) m.x = 0;
    }
  }

  function render() {
    ctx.save();
    ctx.setTransform(canvas.width / LOGICAL_WIDTH, 0, 0, canvas.height / LOGICAL_HEIGHT, 0, 0);

    // 1. Deep dark background
    ctx.fillStyle = "#06080b";
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    // 2. Subtle floor grid inside the play area
    ctx.strokeStyle = "rgba(120, 140, 165, 0.045)";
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
    ctx.strokeStyle = "rgba(160, 175, 195, 0.22)";
    ctx.lineWidth = 2;
    ctx.strokeRect(playArea.x, playArea.y, playArea.width, playArea.height);

    // 4. Flashlight cone
    const p = state.player;
    const flicker = 0.96 + Math.sin(state.elapsed * 17) * 0.02 + Math.cos(state.elapsed * 7.3) * 0.02;
    const coneLength = 340 * flicker;
    const coneHalfAngle = 0.42;

    const grad = ctx.createRadialGradient(p.x, p.y, 8, p.x, p.y, coneLength);
    grad.addColorStop(0, "rgba(215, 225, 235, 0.28)");
    grad.addColorStop(0.45, "rgba(170, 190, 210, 0.10)");
    grad.addColorStop(1, "rgba(6, 8, 11, 0)");

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.arc(p.x, p.y, coneLength, p.angle - coneHalfAngle, p.angle + coneHalfAngle);
    ctx.closePath();
    ctx.fill();

    // Subtle ambient aura around player
    const aura = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, 64);
    aura.addColorStop(0, "rgba(190, 205, 220, 0.16)");
    aura.addColorStop(1, "rgba(6, 8, 11, 0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 64, 0, Math.PI * 2);
    ctx.fill();

    // 5. Drifting dust motes
    for (const m of state.motes) {
      ctx.fillStyle = `rgba(180, 195, 210, ${m.alpha})`;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.size, 0, Math.PI * 2);
      ctx.fill();
    }

    // 6. Player entity
    ctx.fillStyle = "#d8e0ea";
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#06080b";
    ctx.lineWidth = 2;
    ctx.stroke();

    // 7. Minimalist HUD
    ctx.fillStyle = "rgba(190, 200, 215, 0.65)";
    ctx.font = "14px 'Courier New', Courier, monospace";
    ctx.fillText("WATCHER // PHASE 1", playArea.x, playArea.y - 16);

    ctx.textAlign = "right";
    ctx.fillStyle = "rgba(150, 165, 185, 0.5)";
    ctx.fillText("WASD / ARROWS TO MOVE  •  MOUSE TO AIM", playArea.x + playArea.width, playArea.y - 16);
    ctx.textAlign = "left";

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
