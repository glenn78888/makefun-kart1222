// Main game loop, world state orchestration, audio wiring, UI actions, and deterministic ?shot= / ?seed= bootstrap.
import { computeAiInput } from './ai.js';
import { createAudioEngine } from './audio.js';
import { createFinishState, recordFinish, updateFinish } from './finish.js';
import { renderHud } from './hud.js';
import { createInputController } from './input.js';
import { createItemSystem, updateItems, useHeldItem } from './items.js';
import { createKarts, resolveKartCollisions, stepKart } from './kart.js';
import { updateLapsAndStandings } from './laps.js';
import { createRng } from './random.js';
import { createCameraState, renderWorld, updateCamera } from './render.js';
import { buildShortcuts, updateShortcuts } from './shortcuts.js';
import { stageShotScene } from './shots.js';
import { buildTrack, CIRCUIT_LIST } from './track.js';

const CANVAS_W = 1280;
const CANVAS_H = 720;
const FIXED_DT = 1 / 60;

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
canvas.width = CANVAS_W;
canvas.height = CANVAS_H;

const params = new URLSearchParams(window.location.search);
const shotParam = params.get('shot');
const seedParam = Number(params.get('seed')) || 42;

const audio = createAudioEngine();

const world = {
  seed: seedParam,
  rng: createRng(seedParam),
  circuitId: CIRCUIT_LIST[0].id,
  track: null,
  shortcuts: [],
  karts: [],
  itemSystem: null,
  finishState: null,
  particles: [],
  skidMarks: [],
  cam: createCameraState(),
  mode: 'title', // 'title' | 'grid' | 'race' | 'finish'
  time: 0,
  raceTime: 0,
  countdown: 3.0,
  lastCountdownInt: 4,
  toast: { text: '', color: '#fde047', timer: 0 },
  audioMuted: false,
  reset(circuitId = this.circuitId) {
    this.circuitId = circuitId;
    this.rng = createRng(this.seed);
    this.track = buildTrack(circuitId);
    this.shortcuts = buildShortcuts(this.track);
    this.karts = createKarts(this.track, 5);
    this.itemSystem = createItemSystem(this.track);
    this.finishState = createFinishState();
    this.particles = [];
    this.skidMarks = [];
    this.cam = createCameraState();
    this.time = 0;
    this.raceTime = 0;
    this.countdown = 3.0;
    this.lastCountdownInt = 4;
    this.toast = { text: '', color: '#fde047', timer: 0 };
    const player = this.karts.find((k) => k.isPlayer);
    updateCamera(this.cam, player, 'grid', 0, true);
  },
};

function showToast(text, color = '#fde047', duration = 1.8) {
  world.toast = { text, color, timer: duration };
}

function updateParticles(dt) {
  for (let i = world.particles.length - 1; i >= 0; i -= 1) {
    const p = world.particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      world.particles.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += p.vz * dt;
    if (p.kind === 'spark') p.vy -= 18 * dt;
  }
  for (let i = world.skidMarks.length - 1; i >= 0; i -= 1) {
    world.skidMarks[i].life -= dt;
    if (world.skidMarks[i].life <= 0) world.skidMarks.splice(i, 1);
  }
}

function stepWorld(dt, playerInputOverride = null) {
  world.time += dt;
  if (world.toast.timer > 0) world.toast.timer = Math.max(0, world.toast.timer - dt);

  const player = world.karts.find((k) => k.isPlayer);

  if (world.mode === 'title') {
    updateCamera(world.cam, player, 'grid', dt, false);
    return;
  }

  if (world.mode === 'grid') {
    world.countdown -= dt;
    const countInt = Math.ceil(world.countdown);
    if (countInt < world.lastCountdownInt && countInt >= 0) {
      world.lastCountdownInt = countInt;
      audio.playCountdown(countInt === 0);
    }
    if (world.countdown <= 0) {
      world.mode = 'race';
      showToast('GO! DRIFT & BOOST!', '#4ade80', 1.5);
    }
    updateCamera(world.cam, player, 'grid', dt, false);
    audio.update(player, world.mode, dt);
    return;
  }

  // Active racing or post-finish coasting
  world.raceTime += dt;

  const hooks = {
    onDriftStart: () => {},
    onTierUp: (kart, tierInfo) => {
      if (kart.isPlayer) audio.playDriftTier(tierInfo.tier);
    },
    onBoost: (kart, source) => {
      if (kart.isPlayer) {
        audio.playBoost(source);
        world.cam.shake = Math.max(world.cam.shake, 0.35);
      }
    },
    onItemPickup: (kart) => {
      if (kart.isPlayer) audio.playItemPickup();
    },
    onItemUse: (kart) => {
      if (kart.isPlayer) audio.playItemUse();
    },
    onSpin: (kart, blocked) => {
      if (kart.isPlayer) {
        audio.playSpinout(blocked);
        world.cam.shake = Math.max(world.cam.shake, blocked ? 0.25 : 0.75);
        showToast(blocked ? 'AEGIS BLOCKED HIT!' : 'SPIN-OUT! 360°', blocked ? '#34d399' : '#f87171', 1.3);
      }
    },
    onLap: (kart, lap) => {
      if (kart.isPlayer) {
        const finalLap = lap === world.track.laps;
        audio.playLap(finalLap);
        showToast(finalLap ? 'FINAL LAP!' : `LAP ${lap} / ${world.track.laps}`, finalLap ? '#fb7185' : '#38bdf8', 1.8);
      }
    },
    onFinish: (kart) => {
      recordFinish(world.finishState, kart, world.karts, world.rng);
      if (kart.isPlayer) {
        world.mode = 'finish';
        audio.playVictory();
      }
    },
  };

  for (const kart of world.karts) {
    let ctrl;
    if (kart.isPlayer && world.mode === 'race') {
      ctrl = playerInputOverride ?? input.sample();
    } else {
      ctrl = computeAiInput(kart, world.track, world.shortcuts, world.itemSystem, player, dt, world.rng);
    }

    if (ctrl.useItem) {
      useHeldItem(kart, world.itemSystem, world.karts, world.track, hooks);
    }

    stepKart(kart, ctrl, world.track, world.shortcuts, world.karts, dt, world.particles, world.skidMarks, hooks, world.rng);
  }

  resolveKartCollisions(world.karts);
  updateShortcuts(world.shortcuts, world.karts, dt, (kart, sc) => {
    if (kart.isPlayer) {
      audio.playShortcut();
      showToast(`SHORTCUT! ${sc.name.toUpperCase()}`, '#fde047', 1.9);
    }
  });
  updateItems(world.itemSystem, world.karts, world.track, dt, world.rng, world.particles, hooks);
  updateLapsAndStandings(world.karts, world.track, world.raceTime, hooks);
  updateFinish(world.finishState, world.karts, dt);
  updateParticles(dt);

  updateCamera(world.cam, player, world.mode, dt, false);
  audio.update(player, world.mode, dt);
}

function handleButtonClick(id) {
  audio.unlock();
  if (id === 'mute') {
    world.audioMuted = audio.toggleMute();
    return;
  }
  if (id.startsWith('circuit:')) {
    const cid = id.slice('circuit:'.length);
    world.reset(cid);
    world.mode = 'title';
    return;
  }
  if (id === 'start' || id === 'restart') {
    world.reset(world.circuitId);
    world.mode = 'grid';
    return;
  }
  if (id === 'next-track') {
    const idx = CIRCUIT_LIST.findIndex((c) => c.id === world.circuitId);
    const next = CIRCUIT_LIST[(idx + 1) % CIRCUIT_LIST.length];
    world.reset(next.id);
    world.mode = 'grid';
  }
}

const input = createInputController(canvas, handleButtonClick);

// Also allow keyboard Enter/Space to start from title or restart from finish, and M to mute
window.addEventListener('keydown', (e) => {
  audio.unlock();
  if (e.code === 'KeyM') {
    world.audioMuted = audio.toggleMute();
  }
  if (world.mode === 'title' && (e.code === 'Enter' || e.code === 'Space')) {
    handleButtonClick('start');
  } else if (world.mode === 'finish' && (e.code === 'Enter' || e.code === 'KeyR')) {
    handleButtonClick('restart');
  }
});

function renderFrame() {
  renderWorld(ctx, world, CANVAS_W, CANVAS_H);
  const buttons = renderHud(ctx, world, CANVAS_W, CANVAS_H);
  input.setButtons(buttons);
}

world.reset(CIRCUIT_LIST[0].id);

if (shotParam) {
  stageShotScene(shotParam, world, stepWorld, () => {
    const player = world.karts.find((k) => k.isPlayer);
    updateCamera(world.cam, player, world.mode, 0, true);
  });
  renderFrame();
  window.__shotReady = true;
} else {
  let prevTime = performance.now();
  let accum = 0;

  function tick(now) {
    const elapsed = Math.min(0.08, (now - prevTime) / 1000);
    prevTime = now;

    if (input.consumeRestart() && world.mode !== 'title') {
      handleButtonClick('restart');
    }

    accum += elapsed;
    while (accum >= FIXED_DT) {
      stepWorld(FIXED_DT);
      accum -= FIXED_DT;
    }

    renderFrame();
    requestAnimationFrame(tick);
  }

  requestAnimationFrame(tick);
}
