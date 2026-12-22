// Boost system: drift mini-turbos, track boost pads, Overdrive/Comet surges, slipstream draft, and flame visuals.

export function createBoostState() {
  return {
    timer: 0,
    power: 0,
    source: '', // 'drift' | 'pad' | 'item' | 'comet'
    intensity: 0, // 0..1 smoothed visual intensity for flames, FOV & speed lines
    draftCharge: 0,
    draftActive: false,
    padCooldown: 0,
  };
}

export function triggerBoost(kart, duration, power, source = 'pad', onBoost) {
  const b = kart.boost;
  b.timer = Math.max(b.timer, duration);
  b.power = Math.max(b.power, power);
  b.source = source;
  b.intensity = 1;
  kart.speed = Math.max(kart.speed, kart.maxSpeed + power * 0.72);
  if (source === 'drift') kart.driftBoosts += 1;
  if (onBoost) onBoost(kart, source, power);
}

export function updateBoost(kart, karts, track, shortcuts, dt, particles, onBoost, rng = null) {
  const b = kart.boost;
  if (b.padCooldown > 0) b.padCooldown = Math.max(0, b.padCooldown - dt);

  if (b.timer > 0) {
    b.timer = Math.max(0, b.timer - dt);
    if (b.timer === 0) {
      b.power = 0;
      b.source = '';
    }
  }

  // Check main-track boost pads
  if (b.padCooldown <= 0 && kart.spinTimer <= 0) {
    for (const pad of track.boostPads) {
      const dist = Math.hypot(kart.x - pad.x, kart.z - pad.z);
      if (dist < 6.4) {
        b.padCooldown = 0.65;
        triggerBoost(kart, 1.15, 34, 'pad', onBoost);
        break;
      }
    }
  }

  // Check shortcut boost pads
  if (b.padCooldown <= 0 && kart.spinTimer <= 0) {
    for (const sc of shortcuts) {
      const dist = Math.hypot(kart.x - sc.boostPad.x, kart.z - sc.boostPad.z);
      if (dist < 6.5) {
        b.padCooldown = 0.75;
        triggerBoost(kart, 1.35, 38, 'pad', onBoost);
        break;
      }
    }
  }

  // Slipstream drafting behind a rival kart
  let drafting = false;
  if (kart.speed > 55 && kart.spinTimer <= 0) {
    const fx = Math.sin(kart.heading);
    const fz = Math.cos(kart.heading);
    for (const other of karts) {
      if (other === kart) continue;
      const dx = other.x - kart.x;
      const dz = other.z - kart.z;
      const forwardDist = dx * fx + dz * fz;
      if (forwardDist > 5 && forwardDist < 26) {
        const lateral = Math.abs(dx * fz - dz * fx);
        if (lateral < 3.4) {
          drafting = true;
          break;
        }
      }
    }
  }
  b.draftActive = drafting;
  if (drafting) {
    b.draftCharge = Math.min(1, b.draftCharge + dt * 0.75);
    if (b.draftCharge >= 1) {
      b.draftCharge = 0;
      triggerBoost(kart, 0.85, 24, 'draft', onBoost);
    }
  } else {
    b.draftCharge = Math.max(0, b.draftCharge - dt * 0.6);
  }

  const targetIntensity = b.timer > 0 ? Math.min(1, 0.55 + b.power / 55) : 0;
  b.intensity += (targetIntensity - b.intensity) * Math.min(1, dt * 10);

  // Emit blazing dual exhaust flame particles while boosting
  if (b.intensity > 0.18 && particles) {
    const rand = () => (rng ? rng.next() : 0.5);
    const fx = Math.sin(kart.visualYaw);
    const fz = Math.cos(kart.visualYaw);
    const rx = fz;
    const rz = -fx;
    const flameColor = b.source === 'comet' ? '#f0abfc' : b.source === 'drift' ? '#38bdf8' : '#fbbf24';
    for (const pipe of [-0.95, 0.95]) {
      particles.push({
        kind: 'flame',
        x: kart.x - fx * 2.55 + rx * pipe,
        y: kart.y + 0.95 + kart.drift.hopHeight,
        z: kart.z - fz * 2.55 + rz * pipe,
        vx: -fx * 18 + (rand() - 0.5) * 2.5,
        vy: 0.8 + rand() * 1.4,
        vz: -fz * 18 + (rand() - 0.5) * 2.5,
        color: flameColor,
        size: 1.3 + b.intensity * 1.0,
        life: 0.18,
        maxLife: 0.18,
      });
    }
  }
}
