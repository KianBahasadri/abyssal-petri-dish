// Abyssal Petri Dish — Interactive WebGL2 Application & Curated Presets

import { SPECIES } from "./species.js";
import { LeniaEngine, GRID_N } from "./engine.js";

// Golden-amber palette override for Pentacora smaragdina in Endosymbiosis Lab (matches Plate II)
const ENDOSYMBIOSIS_GOLD_PALETTE = {
  accent: "#f89c42",
  stops: [0.0, 0.14, 0.42, 0.76, 1.0],
  colors: [
    [5, 8, 15],
    [56, 24, 8],
    [186, 86, 20],
    [248, 162, 68],
    [255, 246, 214],
  ],
};

const PRESET_INFO = {
  reef: "4-Species Bioluminescent Reef",
  collider: "90° T-Bone Collision → 3-Chambered Super-Glider",
  symbiosis: "Two-Channel Endosymbiosis (γ₁₂=+0.30, γ₂₁=+0.12)",
  solo: "Solo Specimen Tank",
};

const simCanvas = document.getElementById("sim-canvas");
const overlayCanvas = document.getElementById("overlay-canvas");
const overlayCtx = overlayCanvas.getContext("2d");

let engine = null;
let paused = false;
let stepsPerFrame = 2;
let activePreset = "reef";
let selectedSpeciesIdx = 0; // SP-01 Lunavelum celeris
let activeChannelForSpawn = 0;
let hudHidden = false;

// Drag-to-aim / pan state
let dragging = false;
let dragMode = "spawn"; // "spawn" | "pan" | "erase"
let dragStartScreen = [0, 0];
let dragCurScreen = [0, 0];
let dragStartWorld = [0, 0];
let dragStartCam = [0.5, 0.5];

// FPS tracking
let fpsFrames = 0;
let fpsLast = performance.now();
let currentFps = 60;

// UI elements
const elHud = document.getElementById("hud");
const elShowHud = document.getElementById("btn-show-hud");
const elDrawer = document.getElementById("lab-drawer");
const elStatusDot = document.getElementById("status-dot");
const elSubtitle = document.getElementById("preset-subtitle");
const elFps = document.getElementById("telemetry-fps");
const elStep = document.getElementById("telemetry-step");
const elBtnPause = document.getElementById("btn-pause");
const elSpawnSwatch = document.getElementById("spawn-swatch");
const elSpawnName = document.getElementById("spawn-name");
const elSpeciesList = document.getElementById("species-list");
const elGenomeCanvas = document.getElementById("genome-canvas");
const elInspName = document.getElementById("insp-name");
const elInspArch = document.getElementById("insp-arch");
const elInspId = document.getElementById("insp-id");
const elInspNote = document.getElementById("insp-note");
const elInspStats = document.getElementById("insp-stats");

const slSpeed = document.getElementById("sl-speed");
const slBloom = document.getElementById("sl-bloom");
const slTrails = document.getElementById("sl-trails");
const slCoupling = document.getElementById("sl-coupling");
const slZoom = document.getElementById("sl-zoom");
const chkGrid = document.getElementById("chk-grid");

const valSpeed = document.getElementById("val-speed");
const valBloom = document.getElementById("val-bloom");
const valTrails = document.getElementById("val-trails");
const valCoupling = document.getElementById("val-coupling");
const valZoom = document.getElementById("val-zoom");

function resizeCanvases() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(1, Math.floor(window.innerWidth * dpr));
  const h = Math.max(1, Math.floor(window.innerHeight * dpr));
  if (simCanvas.width !== w || simCanvas.height !== h) {
    simCanvas.width = w;
    simCanvas.height = h;
  }
  if (overlayCanvas.width !== window.innerWidth || overlayCanvas.height !== window.innerHeight) {
    overlayCanvas.width = window.innerWidth;
    overlayCanvas.height = window.innerHeight;
  }
}

function drawGenomePlot(sp) {
  const ctx = elGenomeCanvas.getContext("2d");
  const W = elGenomeCanvas.width;
  const H = elGenomeCanvas.height;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = "#050810";
  ctx.fillRect(0, 0, W, H);

  const g = sp.genome;
  const acc = sp.palette.accent;
  const mid = W / 2;

  // Vertical divider
  ctx.strokeStyle = "rgba(112, 162, 206, 0.14)";
  ctx.beginPath();
  ctx.moveTo(mid, 6);
  ctx.lineTo(mid, H - 6);
  ctx.stroke();

  // Left: K(r)
  ctx.fillStyle = "#627b94";
  ctx.font = "600 9.5px 'JetBrains Mono', monospace";
  ctx.fillText("KERNEL K(r)", 8, 14);

  const lx0 = 8, lx1 = mid - 10, ly0 = 24, ly1 = H - 12;
  ctx.strokeStyle = "rgba(112, 162, 206, 0.18)";
  ctx.beginPath();
  ctx.moveTo(lx0, ly1);
  ctx.lineTo(lx1, ly1);
  ctx.stroke();

  const N = 64;
  const vals = new Float32Array(N);
  let vmax = 1e-6;
  for (let i = 0; i < N; i++) {
    const r = i / (N - 1);
    let accv = 0;
    for (let j = 0; j < g.betas.length; j++) {
      const d = (r - g.centers[j]) / g.widths[j];
      accv += g.betas[j] * Math.exp(-0.5 * d * d);
    }
    vals[i] = accv;
    if (accv > vmax) vmax = accv;
  }

  ctx.beginPath();
  ctx.moveTo(lx0, ly1);
  for (let i = 0; i < N; i++) {
    const x = lx0 + (i / (N - 1)) * (lx1 - lx0);
    const y = ly1 - (vals[i] / vmax) * (ly1 - ly0);
    ctx.lineTo(x, y);
  }
  ctx.lineTo(lx1, ly1);
  ctx.closePath();
  ctx.fillStyle = acc + "28";
  ctx.fill();

  ctx.beginPath();
  for (let i = 0; i < N; i++) {
    const x = lx0 + (i / (N - 1)) * (lx1 - lx0);
    const y = ly1 - (vals[i] / vmax) * (ly1 - ly0);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = acc;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Right: G(u)
  const rx0 = mid + 10, rx1 = W - 8, ry0 = 24, ry1 = H - 12;
  const zeroY = 0.5 * (ry0 + ry1);
  ctx.fillStyle = "#627b94";
  ctx.fillText("GROWTH G(u)", rx0, 14);
  ctx.strokeStyle = "rgba(112, 162, 206, 0.22)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(rx0, zeroY);
  ctx.lineTo(rx1, zeroY);
  ctx.stroke();

  const uMin = Math.max(0, g.mu - 4.2 * g.sigma);
  const uMax = Math.min(0.75, g.mu + 4.2 * g.sigma);
  ctx.beginPath();
  for (let i = 0; i < N; i++) {
    const u = uMin + (i / (N - 1)) * (uMax - uMin);
    const d = (u - g.mu) / g.sigma;
    const gv = 2 * Math.exp(-0.5 * d * d) - 1;
    const x = rx0 + (i / (N - 1)) * (rx1 - rx0);
    const y = zeroY - gv * (ry1 - ry0) * 0.44;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = acc;
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

function updateSelectedSpeciesUI() {
  const sp = SPECIES[selectedSpeciesIdx];
  elSpawnSwatch.style.background = sp.palette.accent;
  elSpawnSwatch.style.boxShadow = `0 0 8px ${sp.palette.accent}`;
  elSpawnName.textContent = sp.name;

  elInspName.textContent = sp.name;
  elInspArch.textContent = sp.archetype;
  elInspArch.style.color = sp.palette.accent;
  elInspId.textContent = sp.id;
  elInspNote.textContent = sp.note;
  elInspStats.innerHTML = `
    <div>R = <strong>${sp.genome.R.toFixed(1)}</strong></div>
    <div>v = <strong>${sp.metrics.speed.toFixed(2)} px/t</strong></div>
    <div>μ = <strong>${sp.genome.mu.toFixed(3)}</strong></div>
    <div>ω = <strong>${sp.metrics.omegaDeg.toFixed(2)}°/t</strong></div>
    <div>σ = <strong>${sp.genome.sigma.toFixed(4)}</strong></div>
    <div>Sym = <strong>${sp.metrics.symmetry}</strong></div>
  `;
  drawGenomePlot(sp);

  for (const card of elSpeciesList.querySelectorAll(".sp-card")) {
    const idx = Number(card.dataset.idx);
    card.classList.toggle("selected", idx === selectedSpeciesIdx);
  }
}

function buildSpeciesCards() {
  elSpeciesList.innerHTML = "";
  SPECIES.forEach((sp, idx) => {
    const btn = document.createElement("button");
    btn.className = "sp-card";
    btn.dataset.idx = String(idx);
    btn.style.setProperty("--sp-accent", sp.palette.accent);
    btn.innerHTML = `
      <div class="sp-card-top">
        <span class="swatch" style="background:${sp.palette.accent};box-shadow:0 0 7px ${sp.palette.accent}"></span>
        <span class="sp-card-name">${sp.name}</span>
      </div>
      <div class="sp-card-arch">${sp.archetype}</div>
    `;
    btn.addEventListener("click", () => {
      selectedSpeciesIdx = idx;
      if (activePreset === "solo") {
        applyPreset("solo", false);
      } else {
        // Check if this species is already active on a channel; otherwise bind to ch 0 or switch to solo
        const foundCh = engine.channelSpecies.findIndex((sIdx, ch) => engine.activeMask[ch] > 0.5 && sIdx === idx);
        if (foundCh >= 0) {
          activeChannelForSpawn = foundCh;
        } else if (activePreset === "reef") {
          // Swap channel 3 (or 2) to the newly selected species so clicking spawns it live!
          const nextSpecies = [...engine.channelSpecies];
          nextSpecies[3] = idx;
          engine.configureChannels({
            mode: "reef",
            speciesIndices: nextSpecies,
            activeMask: [1, 1, 1, 1],
            reefCoupling: engine.reefCoupling,
          });
          activeChannelForSpawn = 3;
        } else {
          // From collider/symbiosis, choosing an unrelated species switches cleanly to Solo Tank
          applyPreset("solo", false);
          return;
        }
      }
      updateSelectedSpeciesUI();
    });
    elSpeciesList.appendChild(btn);
  });
}

function syncSlidersUI() {
  slSpeed.value = String(stepsPerFrame);
  valSpeed.textContent = `${stepsPerFrame}×`;
  slBloom.value = String(engine.bloomStrength);
  valBloom.textContent = engine.bloomStrength.toFixed(2);
  slTrails.value = String(engine.trailDecay);
  valTrails.textContent = engine.trailDecay.toFixed(2);
  slZoom.value = String(engine.zoom);
  valZoom.textContent = `${engine.zoom.toFixed(2)}×`;

  const cVal = activePreset === "symbiosis" ? engine.symCoupling[0] : engine.reefCoupling;
  slCoupling.value = String(cVal);
  valCoupling.textContent = `${cVal >= 0 ? "+" : ""}${cVal.toFixed(2)}`;
}

function applyPreset(name, resetSelection = true) {
  activePreset = name;
  elSubtitle.textContent = PRESET_INFO[name] || "";
  for (const btn of document.querySelectorAll(".preset-btn")) {
    btn.classList.toggle("active", btn.dataset.preset === name);
  }

  engine.clear();
  engine.camCenter = [0.5, 0.5];
  const cx = GRID_N / 2;
  const cy = GRID_N / 2;

  if (name === "reef") {
    // 4-Species Abyssal Reef: Lunavelum (ch0), Gyronautilus (ch1), Heliorota (ch2), Cochleospira (ch3)
    engine.configureChannels({
      mode: "reef",
      speciesIndices: [0, 1, 3, 5],
      activeMask: [1, 1, 1, 1],
      reefCoupling: 0.0,
    });
    engine.bloomStrength = 0.58;
    engine.trailDecay = 0.90;
    engine.trailOpacity = 0.36;
    engine.zoom = 1.0;

    // Place all 4 distinct species gracefully inside the central 16:9-visible reef band
    engine.stampSpecies(0, 0, cx - 155, cy - 38, 0.24);        // Lunavelum glider #1 cruising NE-E
    engine.stampSpecies(0, 0, cx + 150, cy + 58, Math.PI + 0.2); // Lunavelum glider #2 cruising opposite
    engine.stampSpecies(1, 1, cx - 64, cy + 36, 0.4);          // Gyronautilus violet spinner
    engine.stampSpecies(2, 3, cx + 76, cy - 36, 0.0);          // Heliorota 5-fold solar star
    engine.stampSpecies(3, 5, cx + 8, cy + 48, 1.2);           // Cochleospira coral spiral

    if (resetSelection) selectedSpeciesIdx = 0;
    activeChannelForSpawn = 0;
  } else if (name === "collider") {
    // Exact Experiment A: 90-degree T-Bone collision of Ovocymba azurea (SP-05, index 4)
    const ov = SPECIES[4];
    const sep = Math.max(58.0, 2.2 * ov.genome.R);
    engine.configureChannels({
      mode: "single",
      speciesIndices: [4, 4, 4, 4],
      activeMask: [1, 0, 0, 0],
    });
    engine.bloomStrength = 0.62;
    engine.trailDecay = 0.94;
    engine.trailOpacity = 0.48;
    engine.zoom = 1.0;

    // Offset convergence down-right so the fused 3-chambered super-glider gets a wide center runway
    const tx = cx + 44;
    const ty = cy + 44;
    engine.stampSpecies(0, 4, tx - sep, ty, 0.0);
    engine.stampSpecies(0, 4, tx, ty - sep, Math.PI * 0.5);

    selectedSpeciesIdx = 4;
    activeChannelForSpawn = 0;
  } else if (name === "symbiosis") {
    // Exact Experiment B: Lunavelum celeris (ch0, cyan) + Pentacora smaragdina (ch1, solar gold)
    const R_avg = 0.5 * (SPECIES[0].genome.R + SPECIES[2].genome.R);
    engine.configureChannels({
      mode: "symbiosis",
      speciesIndices: [0, 2, 0, 2],
      activeMask: [1, 1, 0, 0],
      paletteOverrides: [null, ENDOSYMBIOSIS_GOLD_PALETTE, null, null],
      symCoupling: [0.30, 0.12],
    });
    engine.bloomStrength = 0.62;
    engine.trailDecay = 0.88;
    engine.trailOpacity = 0.30;
    engine.zoom = 1.35;

    // Exact Experiment B geometry: cyan glider dives straight into golden host ring!
    engine.stampSpecies(0, 0, cx - 1.65 * R_avg, cy - 0.35 * R_avg, 0.0);
    engine.stampSpecies(1, 2, cx + 0.55 * R_avg, cy + 0.15 * R_avg, 0.0);

    selectedSpeciesIdx = 0;
    activeChannelForSpawn = 0;
  } else if (name === "solo") {
    const sp = SPECIES[selectedSpeciesIdx];
    engine.configureChannels({
      mode: "single",
      speciesIndices: [selectedSpeciesIdx, selectedSpeciesIdx, selectedSpeciesIdx, selectedSpeciesIdx],
      activeMask: [1, 0, 0, 0],
    });
    engine.bloomStrength = 0.58;
    engine.trailDecay = sp.isGlider ? 0.92 : 0.86;
    engine.trailOpacity = sp.isGlider ? 0.42 : 0.28;
    engine.zoom = 1.15;

    if (sp.isGlider) {
      engine.stampSpecies(0, selectedSpeciesIdx, cx - 105, cy - 28, 0.18);
      engine.stampSpecies(0, selectedSpeciesIdx, cx + 105, cy + 36, Math.PI + 0.18);
    } else {
      engine.stampSpecies(0, selectedSpeciesIdx, cx - 72, cy, 0.0);
      engine.stampSpecies(0, selectedSpeciesIdx, cx + 72, cy, Math.PI * 0.5);
    }
    activeChannelForSpawn = 0;
  }

  updateSelectedSpeciesUI();
  syncSlidersUI();
}

function drawAimOverlay() {
  overlayCtx.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);
  if (!dragging || dragMode !== "spawn") return;

  const [x0, y0] = dragStartScreen;
  const [x1, y1] = dragCurScreen;
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy);
  const acc = SPECIES[selectedSpeciesIdx].palette.accent;

  // Origin ring
  overlayCtx.save();
  overlayCtx.strokeStyle = acc;
  overlayCtx.lineWidth = 1.5;
  overlayCtx.globalAlpha = 0.85;
  overlayCtx.beginPath();
  overlayCtx.arc(x0, y0, 14, 0, Math.PI * 2);
  overlayCtx.stroke();

  if (len > 10) {
    // Aiming line + arrowhead
    overlayCtx.beginPath();
    overlayCtx.moveTo(x0, y0);
    overlayCtx.lineTo(x1, y1);
    overlayCtx.stroke();

    const ang = Math.atan2(dy, dx);
    const head = 10;
    overlayCtx.beginPath();
    overlayCtx.moveTo(x1, y1);
    overlayCtx.lineTo(x1 - head * Math.cos(ang - 0.42), y1 - head * Math.sin(ang - 0.42));
    overlayCtx.moveTo(x1, y1);
    overlayCtx.lineTo(x1 - head * Math.cos(ang + 0.42), y1 - head * Math.sin(ang + 0.42));
    overlayCtx.stroke();
  }
  overlayCtx.restore();
}

function bindEvents() {
  window.addEventListener("resize", resizeCanvases);

  // Pointer controls on canvas
  simCanvas.addEventListener("contextmenu", (e) => e.preventDefault());

  simCanvas.addEventListener("pointerdown", (e) => {
    simCanvas.setPointerCapture(e.pointerId);
    dragging = true;
    dragStartScreen = [e.clientX, e.clientY];
    dragCurScreen = [e.clientX, e.clientY];
    dragStartWorld = engine.screenToWorld(e.clientX, e.clientY);
    dragStartCam = [...engine.camCenter];

    if (e.button === 2) {
      dragMode = "erase";
      engine.eraseAt(dragStartWorld[0], dragStartWorld[1]);
    } else if (e.button === 1 || e.shiftKey) {
      dragMode = "pan";
      simCanvas.style.cursor = "grabbing";
    } else {
      dragMode = "spawn";
      drawAimOverlay();
    }
  });

  simCanvas.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    dragCurScreen = [e.clientX, e.clientY];
    if (dragMode === "erase") {
      const [wx, wy] = engine.screenToWorld(e.clientX, e.clientY);
      engine.eraseAt(wx, wy);
    } else if (dragMode === "pan") {
      const rect = simCanvas.getBoundingClientRect();
      const aspect = rect.width / Math.max(rect.height, 1);
      const spanX = (aspect >= 1.0 ? 1.0 : aspect) / engine.zoom;
      const spanY = (aspect >= 1.0 ? 1.0 / aspect : 1.0) / engine.zoom;
      const du = (e.clientX - dragStartScreen[0]) / Math.max(rect.width, 1);
      const dv = (e.clientY - dragStartScreen[1]) / Math.max(rect.height, 1);
      engine.camCenter = [
        (((dragStartCam[0] - du * spanX) % 1.0) + 1.0) % 1.0,
        (((dragStartCam[1] - dv * spanY) % 1.0) + 1.0) % 1.0,
      ];
    } else {
      drawAimOverlay();
    }
  });

  simCanvas.addEventListener("pointerup", (e) => {
    if (!dragging) return;
    if (dragMode === "spawn") {
      const dx = e.clientX - dragStartScreen[0];
      const dy = e.clientY - dragStartScreen[1];
      const angle = Math.hypot(dx, dy) > 10 ? Math.atan2(dy, dx) : Math.random() * Math.PI * 2;
      engine.stampSpecies(activeChannelForSpawn, selectedSpeciesIdx, dragStartWorld[0], dragStartWorld[1], angle);
    }
    dragging = false;
    simCanvas.style.cursor = "crosshair";
    overlayCtx.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);
  });

  // Scroll wheel zoom
  simCanvas.addEventListener("wheel", (e) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.08 : 1 / 1.08;
    engine.zoom = Math.min(2.4, Math.max(0.55, engine.zoom * factor));
    slZoom.value = String(engine.zoom);
    valZoom.textContent = `${engine.zoom.toFixed(2)}×`;
  }, { passive: false });

  // Preset buttons
  for (const btn of document.querySelectorAll(".preset-btn")) {
    btn.addEventListener("click", () => applyPreset(btn.dataset.preset));
  }

  // Action buttons
  const togglePause = () => {
    paused = !paused;
    elBtnPause.textContent = paused ? "Play" : "Pause";
    elStatusDot.classList.toggle("paused", paused);
  };
  elBtnPause.addEventListener("click", togglePause);
  document.getElementById("btn-reset").addEventListener("click", () => applyPreset(activePreset, false));
  document.getElementById("btn-clear").addEventListener("click", () => engine.clear());

  const toggleDrawer = () => elDrawer.classList.toggle("collapsed");
  document.getElementById("btn-drawer").addEventListener("click", toggleDrawer);
  document.getElementById("btn-close-drawer").addEventListener("click", () => elDrawer.classList.add("collapsed"));
  document.getElementById("spawn-pill").addEventListener("click", toggleDrawer);

  const toggleHud = () => {
    hudHidden = !hudHidden;
    elHud.classList.toggle("hud-hidden", hudHidden);
    elShowHud.classList.toggle("hidden", !hudHidden);
  };
  document.getElementById("btn-hide").addEventListener("click", toggleHud);
  elShowHud.addEventListener("click", toggleHud);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };
  document.getElementById("btn-fullscreen").addEventListener("click", toggleFullscreen);

  // Sliders
  slSpeed.addEventListener("input", () => {
    stepsPerFrame = Number(slSpeed.value);
    valSpeed.textContent = `${stepsPerFrame}×`;
  });
  slBloom.addEventListener("input", () => {
    engine.bloomStrength = Number(slBloom.value);
    valBloom.textContent = engine.bloomStrength.toFixed(2);
  });
  slTrails.addEventListener("input", () => {
    engine.trailDecay = Number(slTrails.value);
    engine.trailOpacity = engine.trailDecay > 0.01 ? 0.42 : 0.0;
    valTrails.textContent = engine.trailDecay.toFixed(2);
  });
  slCoupling.addEventListener("input", () => {
    const v = Number(slCoupling.value);
    valCoupling.textContent = `${v >= 0 ? "+" : ""}${v.toFixed(2)}`;
    if (activePreset === "symbiosis") {
      engine.symCoupling = [v, v * 0.4];
    } else {
      engine.reefCoupling = v;
    }
  });
  slZoom.addEventListener("input", () => {
    engine.zoom = Number(slZoom.value);
    valZoom.textContent = `${engine.zoom.toFixed(2)}×`;
  });
  chkGrid.addEventListener("change", () => {
    engine.showGrid = chkGrid.checked;
  });

  // Keyboard shortcuts
  window.addEventListener("keydown", (e) => {
    if (e.target.tagName === "INPUT") return;
    if (e.code === "Space") { e.preventDefault(); togglePause(); }
    else if (e.key === "r" || e.key === "R") applyPreset(activePreset, false);
    else if (e.key === "c" || e.key === "C") engine.clear();
    else if (e.key === "h" || e.key === "H") toggleHud();
    else if (e.key === "f" || e.key === "F") toggleFullscreen();
    else if (e.key === "l" || e.key === "L" || e.key === "Tab") { e.preventDefault(); toggleDrawer(); }
    else if (e.key === "1") applyPreset("reef");
    else if (e.key === "2") applyPreset("collider");
    else if (e.key === "3") applyPreset("symbiosis");
    else if (e.key === "4") applyPreset("solo");
  });
}

function frameLoop(now) {
  if (!paused) {
    for (let i = 0; i < stepsPerFrame; i++) {
      engine.step();
    }
  }
  engine.render();

  fpsFrames++;
  if (now - fpsLast >= 500) {
    currentFps = Math.round((fpsFrames * 1000) / (now - fpsLast));
    fpsFrames = 0;
    fpsLast = now;
    elFps.textContent = `${currentFps} FPS · ${engine.precisionLabel}`;
  }
  elStep.textContent = `t = ${engine.stepCount}`;

  requestAnimationFrame(frameLoop);
}

async function init() {
  resizeCanvases();
  try {
    engine = new LeniaEngine(simCanvas, SPECIES);
    await engine.loadSprites();
  } catch (err) {
    console.error("WebGL2 initialization failed:", err);
    document.getElementById("fallback-banner").classList.remove("hidden");
    document.getElementById("fallback-msg").textContent = err.message;
    elHud.classList.add("hidden");
    return;
  }

  buildSpeciesCards();
  bindEvents();
  applyPreset("reef");

  // Expose debug handle for automated verification & console tinkering
  window.__abyssal = { engine, applyPreset, stepN: (n) => { for (let i = 0; i < n; i++) engine.step(); engine.render(); } };

  requestAnimationFrame(frameLoop);
}

init();
