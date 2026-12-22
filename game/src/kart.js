// Kart roster, steering physics, off-road traction, kart-to-kart bumping, and exact single-rotation (360 deg) spin-out.
import { createBoostState, triggerBoost, updateBoost } from './boost.js';
import { createDriftState, updateDrift } from './drift.js';
import { queryShortcutSurface } from './shortcuts.js';
import { projectPointToTrack } from './track.js';

export const KART_ROSTER = [
  { id: 'velo', name: 'Velo', number: '01', body: '#1c7df5', accent: '#ffffff', trim: '#0d3f8c', helmet: '#ffd43b', visor: '#132038', isPlayer: true },
  { id: 'ember', name: 'Ember', number: '07', body: '#ea3546', accent: '#fff4e6', trim: '#821521', helmet: '#222733', visor: '#ff922b', isPlayer: false },
  { id: 'citrus', name: 'Citrus', number: '14', body: '#ff8a1e', accent: '#1f2937', trim: '#994700', helmet: '#f8fafc', visor: '#1e293b', isPlayer: false },
  { id: 'clover', name: 'Clover', number: '22', body: '#14b86a', accent: '#fef08a', trim: '#0a6137', helmet: '#ffffff', visor: '#064e3b', isPlayer: false },
  { id: 'orchid', name: 'Orchid', number: '33', body: '#9346f8', accent: '#f5d0fe', trim: '#4c1d95', helmet: '#f472b6', visor: '#1e1b4b', isPlayer: false },
  { id: 'sol', name: 'Sol', number: '88', body: '#f5c518', accent: '#1e3a8a', trim: '#9a7100', helmet: '#1e3a8a', visor: '#38bdf8', isPlayer: false },
];

export const SPINOUT_DURATION = 0.72;

export function createKarts(track, playerGridIndex = 5) {
  // Player starts on the grid (default P6 on the 2x3 staggered grid for exciting overtakes!)
  const ordered = [];
  const rivals = KART_ROSTER.filter((r) => !r.isPlayer);
  const player = KART_ROSTER.find((r) => r.isPlayer);

  let rivalIdx = 0;
  for (let slot = 0; slot < 6; slot += 1) {
    const spec = slot === playerGridIndex ? player : rivals[rivalIdx++];
    const grid = track.gridSlots[slot];
    ordered.push({
      id: spec.id,
      name: spec.name,
      number: spec.number,
      colors: {
        body: spec.body,
        accent: spec.accent,
        trim: spec.trim,
        helmet: spec.helmet,
        visor: spec.visor,
      },
      isPlayer: spec.isPlayer,
      gridRank: slot,
      x: grid.x,
      y: grid.y,
      z: grid.z,
      heading: grid.heading,
      visualYaw: grid.heading,
      steerAngle: 0,
      speed: 0,
      maxSpeed: spec.isPlayer ? 92 : 87 + (slot % 3) * 2.1,
      accel: 54,
      segIndex: grid.segIndex,
      trackS: grid.s,
      latOffset: grid.latOffset,
      onRoad: true,
      onShortcutId: null,
      lastShortcutId: null,
      drift: createDriftState(),
      boost: createBoostState(),
      // Item & defense state
      heldItem: null,
      rouletteTimer: 0,
      shieldTimer: 0,
      // Spin-out state: spins the kart through an exact 2*PI rotation once!
      spinTimer: 0,
      spinDuration: SPINOUT_DURATION,
      spinDir: 1,
      spinAngle: 0,
      invulnTimer: 0,
      // Race progression & stats
      lap: 1,
      maxSector: 0,
      lapStartTime: 0,
      bestLapTime: Infinity,
      finished: false,
      finishTime: 0,
      place: slot + 1,
      totalProgress: -14 - slot * 6,
      driftBoosts: 0,
      shortcutsTaken: 0,
      hitsLanded: 0,
      wheelSpin: 0,
      // AI personality parameters
      aiSkill: 0.92 + (slot % 5) * 0.025,
      aiPreferredLane: (slot % 2 === 0 ? -1 : 1) * (1.8 + (slot % 3) * 1.4),
      aiItemCooldown: 1.5 + slot * 0.4,
      aiShortcutChance: 0.35 + (slot % 3) * 0.18,
    });
  }
  return ordered;
}

export function triggerSpinout(kart, dir = 1, onSpin) {
  if (kart.invulnTimer > 0) return false;
  if (kart.shieldTimer > 0) {
    kart.shieldTimer = 0;
    kart.invulnTimer = 0.7;
    if (onSpin) onSpin(kart, true);
    return false;
  }
  kart.spinTimer = kart.spinDuration;
  kart.spinDir = dir >= 0 ? 1 : -1;
  kart.spinAngle = 0;
  kart.invulnTimer = kart.spinDuration + 0.65;
  kart.speed = Math.min(kart.speed * 0.42, 34);
  kart.drift.active = false;
  kart.drift.tier = 0;
  kart.drift.chargeTime = 0;
  kart.boost.timer = 0;
  kart.boost.power = 0;
  if (onSpin) onSpin(kart, false);
  return true;
}

function easeOutCubic(t) {
  const inv = 1 - Math.max(0, Math.min(1, t));
  return 1 - inv * inv * inv;
}

export function stepKart(kart, input, track, shortcuts, allKarts, dt, particles, skidMarks, hooks = {}, rng = null) {
  if (kart.invulnTimer > 0) kart.invulnTimer = Math.max(0, kart.invulnTimer - dt);
  if (kart.shieldTimer > 0) kart.shieldTimer = Math.max(0, kart.shieldTimer - dt);

  // Spin-out animation: exact single 360-degree (2 * Math.PI) rotation with clean recovery!
  const spinning = kart.spinTimer > 0;
  if (spinning) {
    kart.spinTimer = Math.max(0, kart.spinTimer - dt);
    const progress = 1 - kart.spinTimer / kart.spinDuration;
    kart.spinAngle = kart.spinDir * easeOutCubic(progress) * Math.PI * 2;
    if (kart.spinTimer === 0) {
      kart.spinAngle = 0;
    }
  } else {
    kart.spinAngle = 0;
  }

  // Update drift & boost systems
  updateDrift(
    kart,
    input,
    dt,
    particles,
    skidMarks,
    {
      onDriftStart: hooks.onDriftStart,
      onTierUp: hooks.onTierUp,
      onDriftRelease: (k, tierInfo) => {
        triggerBoost(k, tierInfo.boostDuration, tierInfo.boostPower, 'drift', hooks.onBoost);
      },
    },
    rng,
  );
  updateBoost(kart, allKarts, track, shortcuts, dt, particles, hooks.onBoost, rng);

  const shortcutHit = queryShortcutSurface(shortcuts, kart.x, kart.z);
  const proj = projectPointToTrack(track, kart.x, kart.z, kart.segIndex);
  const onMainRoad = Math.abs(proj.latOffset) <= track.halfWidth + 1.0;
  kart.onRoad = onMainRoad || Boolean(shortcutHit);

  // Speed & acceleration model
  const boostBonus = kart.boost.timer > 0 ? kart.boost.power : 0;
  const offroadPenalty = !kart.onRoad && kart.boost.timer <= 0 ? 0.63 : 1.0;
  const targetTopSpeed = (kart.maxSpeed + boostBonus) * offroadPenalty;

  const throttle = spinning ? 0 : input.throttle;
  const brake = spinning ? 0.65 : input.brake;

  if (throttle > 0) {
    const boostAccel = kart.boost.timer > 0 ? 1.85 : 1.0;
    const rate = kart.accel * boostAccel * (kart.speed < targetTopSpeed ? 1 : 0.25);
    kart.speed += throttle * rate * dt;
  } else if (brake > 0) {
    kart.speed -= brake * 78 * dt;
  } else {
    kart.speed -= Math.sign(kart.speed) * Math.min(Math.abs(kart.speed), 24 * dt);
  }

  // Smoothly pull down toward top speed when exceeding it after a boost fades
  if (kart.speed > targetTopSpeed) {
    kart.speed -= (kart.speed - targetTopSpeed) * Math.min(1, dt * 3.8);
  }
  kart.speed = Math.max(-18, Math.min(156, kart.speed));

  // Steering & drift arc turning
  const speedRatio = Math.min(1, Math.abs(kart.speed) / 48);
  const steerDir = kart.speed >= -1 ? 1 : -1;
  let turnRate = 0;
  if (!spinning) {
    if (kart.drift.active) {
      // Drifting lets you carve tighter apexes by steering into the drift, or widen by counter-steering
      const into = input.steer * kart.drift.dir;
      const baseTurn = kart.drift.dir * (1.28 + into * 0.72);
      turnRate = baseTurn * speedRatio;
    } else {
      turnRate = input.steer * 1.62 * speedRatio * steerDir;
    }
  }
  kart.heading += turnRate * dt;
  kart.steerAngle += (input.steer * 0.55 - kart.steerAngle) * Math.min(1, dt * 12);

  // Advance world position
  const moveX = Math.sin(kart.heading) * kart.speed * dt;
  const moveZ = Math.cos(kart.heading) * kart.speed * dt;
  kart.x += moveX;
  kart.z += moveZ;

  // Re-project onto track / shortcut for elevation & soft outer barrier guidance
  const nextShortcut = queryShortcutSurface(shortcuts, kart.x, kart.z);
  const nextProj = projectPointToTrack(track, kart.x, kart.z, proj.segIndex);

  if (!nextShortcut) {
    const maxLat = track.halfWidth + track.runoffWidth;
    if (Math.abs(nextProj.latOffset) > maxLat) {
      const clampedLat = Math.sign(nextProj.latOffset) * maxLat;
      kart.x = nextProj.sample.x + nextProj.sample.rx * clampedLat;
      kart.z = nextProj.sample.z + nextProj.sample.rz * clampedLat;
      kart.speed *= 0.88;
      // Gently align heading back toward track tangent so karts never stick on walls
      let diff = nextProj.heading - kart.heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      kart.heading += diff * Math.min(1, dt * 5.5);
    }
  }

  const targetY = nextShortcut ? nextShortcut.y : nextProj.y;
  kart.y += (targetY - kart.y) * Math.min(1, dt * 14);
  kart.segIndex = nextProj.segIndex;
  kart.trackS = nextProj.s;
  kart.latOffset = nextProj.latOffset;
  kart.visualYaw = kart.heading + kart.drift.yawOffset + kart.spinAngle;
  kart.wheelSpin += kart.speed * dt * 0.65;
}

export function resolveKartCollisions(karts) {
  const minDist = 4.2;
  for (let i = 0; i < karts.length; i += 1) {
    for (let j = i + 1; j < karts.length; j += 1) {
      const a = karts[i];
      const b = karts[j];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.001 && dist < minDist) {
        const nx = dx / dist;
        const nz = dz / dist;
        const overlap = (minDist - dist) * 0.52;
        a.x -= nx * overlap;
        a.z -= nz * overlap;
        b.x += nx * overlap;
        b.z += nz * overlap;
        // Aegis shield shoves rivals aside slightly harder
        if (a.shieldTimer > 0 && b.shieldTimer <= 0) {
          b.speed *= 0.88;
        } else if (b.shieldTimer > 0 && a.shieldTimer <= 0) {
          a.speed *= 0.88;
        }
      }
    }
  }
}
