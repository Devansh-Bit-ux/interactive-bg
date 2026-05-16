// ===== Interactive Background Engine =====
(() => {
  "use strict";

  // --- Canvas Setup ---
  const canvas = document.getElementById("bgCanvas");
  const ctx = canvas.getContext("2d");
  let W, H;

  function resize() {
    W = canvas.width = window.innerWidth;
    H = canvas.height = window.innerHeight;
  }
  resize();
  window.addEventListener("resize", resize);

  // --- Color Palettes ---
  const PALETTES = {
    cosmic: {
      primary: [99, 102, 241],    // indigo
      secondary: [236, 72, 153],  // pink
      tertiary: [168, 85, 247],   // purple
      accent: [56, 189, 248],     // cyan
      bg: [10, 10, 18],
    },
    ocean: {
      primary: [6, 182, 212],
      secondary: [59, 130, 246],
      tertiary: [14, 165, 233],
      accent: [34, 211, 238],
      bg: [8, 12, 20],
    },
    sunset: {
      primary: [245, 158, 11],
      secondary: [239, 68, 68],
      tertiary: [249, 115, 22],
      accent: [252, 211, 77],
      bg: [18, 10, 8],
    },
    forest: {
      primary: [16, 185, 129],
      secondary: [5, 150, 105],
      tertiary: [52, 211, 153],
      accent: [167, 243, 208],
      bg: [8, 18, 12],
    },
    neon: {
      primary: [168, 85, 247],
      secondary: [6, 255, 165],
      tertiary: [236, 72, 153],
      accent: [0, 255, 255],
      bg: [5, 5, 15],
    },
  };

  // --- State ---
  let currentMode = "particles";
  let currentPalette = "cosmic";
  let density = 150;
  let speedFactor = 0.3;
  let showConnections = true;
  let showTrails = false;
  let mouseX = W / 2;
  let mouseY = H / 2;
  let mouseVX = 0;
  let mouseVY = 0;
  let prevMouseX = W / 2;
  let prevMouseY = H / 2;
  let isMouseDown = false;
  let scrollOffset = 0;
  let particles = [];
  let lastTime = 0;
  let frameCount = 0;
  let fps = 60;
  let fpsTimer = 0;

  // --- Mouse Tracking ---
  document.addEventListener("mousemove", (e) => {
    prevMouseX = mouseX;
    prevMouseY = mouseY;
    mouseX = e.clientX;
    mouseY = e.clientY;
    mouseVX = mouseX - prevMouseX;
    mouseVY = mouseY - prevMouseY;
  });

  document.addEventListener("mousedown", (e) => {
    isMouseDown = true;
    spawnBurst(e.clientX, e.clientY);
    createRipple(e.clientX, e.clientY);
  });

  document.addEventListener("mouseup", () => {
    isMouseDown = false;
  });

  document.addEventListener("wheel", (e) => {
    scrollOffset += e.deltaY * 0.01;
  });

  // Touch support
  document.addEventListener("touchmove", (e) => {
    const t = e.touches[0];
    prevMouseX = mouseX;
    prevMouseY = mouseY;
    mouseX = t.clientX;
    mouseY = t.clientY;
    mouseVX = mouseX - prevMouseX;
    mouseVY = mouseY - prevMouseY;
  }, { passive: true });

  document.addEventListener("touchstart", (e) => {
    const t = e.touches[0];
    mouseX = t.clientX;
    mouseY = t.clientY;
    isMouseDown = true;
    spawnBurst(t.clientX, t.clientY);
    createRipple(t.clientX, t.clientY);
  }, { passive: true });

  document.addEventListener("touchend", () => {
    isMouseDown = false;
  });

  // --- Visual Ripple on Click ---
  function createRipple(x, y) {
    const el = document.createElement("div");
    el.className = "click-ripple";
    el.style.left = x + "px";
    el.style.top = y + "px";
    el.style.marginLeft = "-100px";
    el.style.marginTop = "-100px";
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 800);
  }

  // --- Particle Class ---
  class Particle {
    constructor(x, y, opts = {}) {
      this.x = x ?? Math.random() * W;
      this.y = y ?? Math.random() * H;
      this.size = opts.size ?? (Math.random() * 3 + 1);
      this.baseSize = this.size;
      const angle = opts.angle ?? Math.random() * Math.PI * 2;
      const speed = opts.speed ?? (Math.random() * 1 + 0.3);
      this.vx = Math.cos(angle) * speed;
      this.vy = Math.sin(angle) * speed;
      this.life = opts.life ?? Infinity;
      this.maxLife = this.life;
      this.opacity = 1;
      this.colorIndex = opts.colorIndex ?? Math.floor(Math.random() * 4);
      this.phase = Math.random() * Math.PI * 2;
      this.pulseSpeed = Math.random() * 0.02 + 0.01;
    }

    update(dt) {
      // Mouse attraction
      const dx = mouseX - this.x;
      const dy = mouseY - this.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const attractRadius = isMouseDown ? 300 : 180;
      const attractForce = isMouseDown ? 0.0015 : 0.0005;

      if (dist < attractRadius && dist > 1) {
        const force = (1 - dist / attractRadius) * attractForce;
        this.vx += dx * force;
        this.vy += dy * force;
      }

      // Push from mouse velocity
      if (dist < 120) {
        this.vx += mouseVX * 0.01 * (1 - dist / 120);
        this.vy += mouseVY * 0.01 * (1 - dist / 120);
      }

      // Damping
      this.vx *= 0.99;
      this.vy *= 0.99;

      this.x += this.vx * speedFactor * dt;
      this.y += this.vy * speedFactor * dt;

      // Pulsing
      this.phase += this.pulseSpeed * dt;
      this.size = this.baseSize + Math.sin(this.phase) * this.baseSize * 0.3;

      // Proximity glow
      if (dist < 150) {
        this.size = this.baseSize + (1 - dist / 150) * 4;
      }

      // Wrap
      if (this.x < -50) this.x = W + 50;
      if (this.x > W + 50) this.x = -50;
      if (this.y < -50) this.y = H + 50;
      if (this.y > H + 50) this.y = -50;

      // Life
      if (this.life !== Infinity) {
        this.life -= dt;
        this.opacity = Math.max(0, this.life / this.maxLife);
      }

      return this.life > 0;
    }

    getColor(pal, alpha = 1) {
      const colors = [pal.primary, pal.secondary, pal.tertiary, pal.accent];
      const c = colors[this.colorIndex % colors.length];
      return `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${alpha * this.opacity})`;
    }
  }

  // --- Init Particles ---
  function initParticles() {
    particles = [];
    for (let i = 0; i < density; i++) {
      particles.push(new Particle());
    }
  }
  initParticles();

  // --- Spawn Burst ---
  function spawnBurst(x, y) {
    const count = 20;
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 / count) * i + Math.random() * 0.3;
      particles.push(new Particle(x, y, {
        angle,
        speed: Math.random() * 5 + 2,
        size: Math.random() * 2 + 1,
        life: 80 + Math.random() * 40,
        colorIndex: Math.floor(Math.random() * 4),
      }));
    }
  }

  // --- Render Modes ---

  function renderParticles(dt, pal) {
    // Trails or clear
    if (showTrails) {
      ctx.fillStyle = `rgba(${pal.bg[0]}, ${pal.bg[1]}, ${pal.bg[2]}, 0.08)`;
      ctx.fillRect(0, 0, W, H);
    } else {
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = `rgb(${pal.bg[0]}, ${pal.bg[1]}, ${pal.bg[2]})`;
      ctx.fillRect(0, 0, W, H);
    }

    // Update & draw
    particles = particles.filter((p) => p.update(dt));

    // Connections
    if (showConnections) {
      const maxDist = 120;
      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const dx = particles[i].x - particles[j].x;
          const dy = particles[i].y - particles[j].y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < maxDist) {
            const alpha = (1 - dist / maxDist) * 0.15 * particles[i].opacity * particles[j].opacity;
            ctx.beginPath();
            ctx.moveTo(particles[i].x, particles[i].y);
            ctx.lineTo(particles[j].x, particles[j].y);
            ctx.strokeStyle = particles[i].getColor(pal, alpha);
            ctx.lineWidth = 0.5;
            ctx.stroke();
          }
        }
      }
    }

    // Draw particles
    for (const p of particles) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fillStyle = p.getColor(pal, 0.8);
      ctx.fill();

      // Glow
      if (p.size > 2) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 3, 0, Math.PI * 2);
        ctx.fillStyle = p.getColor(pal, 0.08);
        ctx.fill();
      }
    }

    // Keep population
    while (particles.length < density) {
      particles.push(new Particle());
    }
  }

  function renderAurora(dt, pal) {
    if (showTrails) {
      ctx.fillStyle = `rgba(${pal.bg[0]}, ${pal.bg[1]}, ${pal.bg[2]}, 0.03)`;
      ctx.fillRect(0, 0, W, H);
    } else {
      ctx.fillStyle = `rgb(${pal.bg[0]}, ${pal.bg[1]}, ${pal.bg[2]})`;
      ctx.fillRect(0, 0, W, H);
    }

    const time = performance.now() * 0.001 * speedFactor;
    const layers = 5;

    for (let l = 0; l < layers; l++) {
      ctx.beginPath();
      const yBase = H * 0.3 + l * 60 + Math.sin(time * 0.5 + l) * 40;
      const mouseInfluence = (mouseY / H - 0.5) * 100;

      ctx.moveTo(0, H);
      for (let x = 0; x <= W; x += 4) {
        const normalX = x / W;
        const mouseDistX = Math.abs(mouseX - x) / W;
        const mousePull = Math.exp(-mouseDistX * mouseDistX * 8) * mouseInfluence;

        const y = yBase
          + Math.sin(normalX * 4 + time + l * 0.7) * 50
          + Math.sin(normalX * 7 - time * 1.3 + l) * 30
          + Math.sin(normalX * 2 + time * 0.7) * 20
          + mousePull
          + scrollOffset * (l + 1) * 2;

        ctx.lineTo(x, y);
      }
      ctx.lineTo(W, H);
      ctx.closePath();

      const colors = [pal.primary, pal.secondary, pal.tertiary, pal.accent, pal.primary];
      const c = colors[l % colors.length];
      const grad = ctx.createLinearGradient(0, yBase - 100, 0, H);
      grad.addColorStop(0, `rgba(${c[0]}, ${c[1]}, ${c[2]}, 0)`);
      grad.addColorStop(0.3, `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${0.12 - l * 0.015})`);
      grad.addColorStop(0.6, `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${0.06 - l * 0.008})`);
      grad.addColorStop(1, `rgba(${c[0]}, ${c[1]}, ${c[2]}, 0)`);
      ctx.fillStyle = grad;
      ctx.fill();
    }

    // Floating light particles
    particles = particles.filter((p) => p.update(dt));
    for (const p of particles) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * 0.8, 0, Math.PI * 2);
      ctx.fillStyle = p.getColor(pal, 0.3);
      ctx.fill();
    }
    while (particles.length < Math.floor(density * 0.3)) {
      particles.push(new Particle(null, null, { size: Math.random() * 2 + 0.5 }));
    }
  }

  function renderWaves(dt, pal) {
    ctx.fillStyle = `rgb(${pal.bg[0]}, ${pal.bg[1]}, ${pal.bg[2]})`;
    ctx.fillRect(0, 0, W, H);

    const time = performance.now() * 0.001 * speedFactor;
    const waveCount = 8;

    for (let w = 0; w < waveCount; w++) {
      ctx.beginPath();
      const baseY = H * 0.5 + w * 30 - waveCount * 15;

      for (let x = 0; x <= W; x += 2) {
        const normalX = x / W;
        const mouseDistX = (mouseX - x) / W;
        const mouseDistY = (mouseY - (baseY + Math.sin(normalX * 6 + time) * 40)) / H;
        const mouseDist = Math.sqrt(mouseDistX * mouseDistX + mouseDistY * mouseDistY);
        const mouseEffect = Math.exp(-mouseDist * mouseDist * 20) * 60;

        const y = baseY
          + Math.sin(normalX * 6 + time * (1 + w * 0.1) + w * 0.5) * (40 + w * 5)
          + Math.sin(normalX * 3 - time * 0.5) * 20
          + mouseEffect * Math.sin(time * 3 + w)
          + scrollOffset * w;

        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }

      const colors = [pal.primary, pal.secondary, pal.tertiary, pal.accent];
      const c = colors[w % colors.length];
      ctx.strokeStyle = `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${0.4 - w * 0.04})`;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Fill below
      ctx.lineTo(W, H);
      ctx.lineTo(0, H);
      ctx.closePath();
      ctx.fillStyle = `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${0.03})`;
      ctx.fill();
    }

    // Dots on wave intersections
    particles = particles.filter((p) => p.update(dt));
    for (const p of particles) {
      p.y += Math.sin(performance.now() * 0.002 + p.x * 0.01) * 0.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * 0.6, 0, Math.PI * 2);
      ctx.fillStyle = p.getColor(pal, 0.4);
      ctx.fill();
    }
    while (particles.length < Math.floor(density * 0.2)) {
      particles.push(new Particle());
    }
  }

  function renderCosmic(dt, pal) {
    if (showTrails) {
      ctx.fillStyle = `rgba(${pal.bg[0]}, ${pal.bg[1]}, ${pal.bg[2]}, 0.05)`;
      ctx.fillRect(0, 0, W, H);
    } else {
      ctx.fillStyle = `rgb(${pal.bg[0]}, ${pal.bg[1]}, ${pal.bg[2]})`;
      ctx.fillRect(0, 0, W, H);
    }

    const time = performance.now() * 0.001 * speedFactor;
    const cx = W / 2 + (mouseX - W / 2) * 0.3;
    const cy = H / 2 + (mouseY - H / 2) * 0.3;

    // Nebula clouds
    for (let i = 0; i < 3; i++) {
      const nx = cx + Math.cos(time * 0.3 + i * 2) * 200;
      const ny = cy + Math.sin(time * 0.4 + i * 2) * 150;
      const radius = 200 + Math.sin(time + i) * 50;
      const grad = ctx.createRadialGradient(nx, ny, 0, nx, ny, radius);
      const colors = [pal.primary, pal.secondary, pal.tertiary];
      const c = colors[i % 3];
      grad.addColorStop(0, `rgba(${c[0]}, ${c[1]}, ${c[2]}, 0.08)`);
      grad.addColorStop(0.5, `rgba(${c[0]}, ${c[1]}, ${c[2]}, 0.03)`);
      grad.addColorStop(1, `rgba(${c[0]}, ${c[1]}, ${c[2]}, 0)`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
    }

    // Orbiting particles
    particles = particles.filter((p) => p.update(dt));

    for (const p of particles) {
      // Orbital pull toward center
      const dx = cx - p.x;
      const dy = cy - p.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist > 10) {
        // Tangential force (orbit)
        const tx = -dy / dist;
        const ty = dx / dist;
        const orbitForce = 0.02 * speedFactor;
        p.vx += tx * orbitForce + dx * 0.00005;
        p.vy += ty * orbitForce + dy * 0.00005;
      }

      // Draw with trail
      const trailLen = Math.sqrt(p.vx * p.vx + p.vy * p.vy) * 5;
      if (trailLen > 2) {
        const angle = Math.atan2(p.vy, p.vx);
        ctx.beginPath();
        ctx.moveTo(p.x - Math.cos(angle) * trailLen, p.y - Math.sin(angle) * trailLen);
        ctx.lineTo(p.x, p.y);
        ctx.strokeStyle = p.getColor(pal, 0.3);
        ctx.lineWidth = p.size * 0.8;
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fillStyle = p.getColor(pal, 0.9);
      ctx.fill();

      // Outer glow
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * 4, 0, Math.PI * 2);
      ctx.fillStyle = p.getColor(pal, 0.04);
      ctx.fill();
    }

    // Central glow
    const cGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, 80);
    cGrad.addColorStop(0, `rgba(${pal.accent[0]}, ${pal.accent[1]}, ${pal.accent[2]}, 0.15)`);
    cGrad.addColorStop(1, `rgba(${pal.accent[0]}, ${pal.accent[1]}, ${pal.accent[2]}, 0)`);
    ctx.fillStyle = cGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, 80, 0, Math.PI * 2);
    ctx.fill();

    while (particles.length < density) {
      const angle = Math.random() * Math.PI * 2;
      const r = Math.random() * Math.min(W, H) * 0.4 + 50;
      particles.push(new Particle(cx + Math.cos(angle) * r, cy + Math.sin(angle) * r, {
        size: Math.random() * 2 + 0.5,
      }));
    }
  }

  function renderFireflies(dt, pal) {
    if (showTrails) {
      ctx.fillStyle = `rgba(${pal.bg[0]}, ${pal.bg[1]}, ${pal.bg[2]}, 0.04)`;
      ctx.fillRect(0, 0, W, H);
    } else {
      ctx.fillStyle = `rgb(${pal.bg[0]}, ${pal.bg[1]}, ${pal.bg[2]})`;
      ctx.fillRect(0, 0, W, H);
    }

    const time = performance.now() * 0.001;

    // Ambient gradient
    const ambGrad = ctx.createRadialGradient(mouseX, mouseY, 0, mouseX, mouseY, 350);
    ambGrad.addColorStop(0, `rgba(${pal.primary[0]}, ${pal.primary[1]}, ${pal.primary[2]}, 0.06)`);
    ambGrad.addColorStop(1, `rgba(${pal.primary[0]}, ${pal.primary[1]}, ${pal.primary[2]}, 0)`);
    ctx.fillStyle = ambGrad;
    ctx.fillRect(0, 0, W, H);

    particles = particles.filter((p) => p.update(dt));

    for (const p of particles) {
      // Firefly glow pulsing
      const glowIntensity = (Math.sin(time * 2 + p.phase * 10) * 0.5 + 0.5);
      const glowSize = p.size * (8 + glowIntensity * 12);
      const baseAlpha = 0.02 + glowIntensity * 0.08;

      // Wandering behavior
      p.vx += (Math.random() - 0.5) * 0.05;
      p.vy += (Math.random() - 0.5) * 0.05;

      // Outer glow
      const gGrad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, glowSize);
      gGrad.addColorStop(0, p.getColor(pal, baseAlpha * 2));
      gGrad.addColorStop(0.4, p.getColor(pal, baseAlpha));
      gGrad.addColorStop(1, p.getColor(pal, 0));
      ctx.fillStyle = gGrad;
      ctx.beginPath();
      ctx.arc(p.x, p.y, glowSize, 0, Math.PI * 2);
      ctx.fill();

      // Core
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.8 + glowIntensity * 0.5), 0, Math.PI * 2);
      ctx.fillStyle = p.getColor(pal, 0.6 + glowIntensity * 0.4);
      ctx.fill();
    }

    while (particles.length < Math.floor(density * 0.5)) {
      particles.push(new Particle(null, null, {
        size: Math.random() * 2 + 1,
        speed: Math.random() * 0.5 + 0.1,
      }));
    }
  }

  // --- Render Dispatch ---
  const RENDERERS = {
    particles: renderParticles,
    aurora: renderAurora,
    waves: renderWaves,
    cosmic: renderCosmic,
    fireflies: renderFireflies,
  };

  // --- Animation Loop ---
  function animate(timestamp) {
    const rawDt = timestamp - lastTime;
    lastTime = timestamp;
    const dt = Math.min(rawDt * 0.06, 4); // normalize

    // FPS counter
    frameCount++;
    fpsTimer += rawDt;
    if (fpsTimer >= 1000) {
      fps = frameCount;
      frameCount = 0;
      fpsTimer = 0;
      document.getElementById("fpsCounter").textContent = fps + " FPS";
      document.getElementById("particleCount").textContent = particles.length + " particles";
    }

    // Render current mode
    const pal = PALETTES[currentPalette];
    RENDERERS[currentMode](dt, pal);

    // Cursor glow
    const cursorGrad = ctx.createRadialGradient(mouseX, mouseY, 0, mouseX, mouseY, isMouseDown ? 80 : 50);
    cursorGrad.addColorStop(0, `rgba(${pal.accent[0]}, ${pal.accent[1]}, ${pal.accent[2]}, ${isMouseDown ? 0.12 : 0.06})`);
    cursorGrad.addColorStop(1, `rgba(${pal.accent[0]}, ${pal.accent[1]}, ${pal.accent[2]}, 0)`);
    ctx.fillStyle = cursorGrad;
    ctx.beginPath();
    ctx.arc(mouseX, mouseY, isMouseDown ? 80 : 50, 0, Math.PI * 2);
    ctx.fill();

    requestAnimationFrame(animate);
  }
  requestAnimationFrame(animate);

  // --- UI Controls ---

  // Mode buttons
  document.querySelectorAll(".mode-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".mode-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      currentMode = btn.dataset.mode;
      particles = [];
    });
  });

  // Settings toggle
  document.getElementById("toggleControls").addEventListener("click", () => {
    document.getElementById("controlsBody").classList.toggle("open");
  });

  // Density slider
  document.getElementById("densitySlider").addEventListener("input", (e) => {
    density = parseInt(e.target.value);
  });

  // Speed slider
  document.getElementById("speedSlider").addEventListener("input", (e) => {
    speedFactor = parseInt(e.target.value) / 100;
  });

  // Palette buttons
  document.querySelectorAll(".palette-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".palette-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      currentPalette = btn.dataset.palette;
    });
  });

  // Connect toggle
  document.getElementById("connectToggle").addEventListener("change", (e) => {
    showConnections = e.target.checked;
  });

  // Trail toggle
  document.getElementById("trailToggle").addEventListener("change", (e) => {
    showTrails = e.target.checked;
  });

  // Close controls when clicking outside
  document.addEventListener("click", (e) => {
    const panel = document.getElementById("controlsPanel");
    if (!panel.contains(e.target)) {
      document.getElementById("controlsBody").classList.remove("open");
    }
  });
})();
