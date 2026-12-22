// Item pods, comeback-weighted roulette, Seeker Pulse homing discs, Honey Slick traps, Aegis shields, and Comet surges.
import { triggerBoost } from './boost.js';
import { triggerSpinout } from './kart.js';
import { projectPointToTrack, sampleTrackAtS, wrapS } from './track.js';

export const ITEM_TYPES = {
  OVERDRIVE: {
    id: 'OVERDRIVE',
    name: 'Overdrive Cell',
    short: 'TURBO',
    color: '#fbbf24',
    accent: '#fef08a',
    description: 'Instant nitro burst that ignores off-road drag.',
  },
  SEEKER: {
    id: 'SEEKER',
    name: 'Seeker Pulse',
    short: 'SEEKER',
    color: '#22d3ee',
    accent: '#cffafe',
    description: 'Homing energy disc that spins the rival ahead once.',
  },
  HONEY: {
    id: 'HONEY',
    name: 'Honey Slick',
    short: 'SLICK',
    color: '#f59e0b',
    accent: '#fde68a',
    description: 'Drops a high-visibility amber hazard puddle behind you.',
  },
  AEGIS: {
    id: 'AEGIS',
    name: 'Aegis Bubble',
    short: 'SHIELD',
    color: '#34d399',
    accent: '#d1fae5',
    description: 'Hex shield that absorbs one hit and protects your lead.',
  },
  COMET: {
    id: 'COMET',
    name: 'Comet Surge',
    short: 'COMET',
    color: '#e879f9',
    accent: '#fae8ff',
    description: 'Comeback mega-boost with shockwave surge.',
  },
};

export function createItemSystem(track) {
  return {
    pods: track.itemSpawns.map((spawn) => ({
      ...spawn,
      active: true,
      respawnTimer: 0,
      phase: spawn.latOffset * 0.4 + spawn.segIndex * 0.1,
    })),
    projectiles: [],
    hazards: [],
    shockwaves: [],
  };
}

export function rollComebackItem(place, rng) {
  // Position-weighted comeback table: leaders get defensive tools, trailing karts get strong comeback items
  const r = rng.next();
  if (place === 1) {
    if (r < 0.45) return 'HONEY';
    if (r < 0.8) return 'AEGIS';
    return 'OVERDRIVE';
  }
  if (place <= 3) {
    if (r < 0.34) return 'SEEKER';
    if (r < 0.64) return 'OVERDRIVE';
    if (r < 0.84) return 'HONEY';
    return 'AEGIS';
  }
  if (place <= 5) {
    if (r < 0.38) return 'SEEKER';
    if (r < 0.72) return 'OVERDRIVE';
    return 'COMET';
  }
  // 6th place gets major comeback power!
  if (r < 0.56) return 'COMET';
  if (r < 0.84) return 'SEEKER';
  return 'OVERDRIVE';
}

export function useHeldItem(kart, itemSystem, allKarts, track, hooks = {}) {
  if (!kart.heldItem || kart.rouletteTimer > 0 || kart.spinTimer > 0) return false;
  const itemId = kart.heldItem;
  kart.heldItem = null;

  const fx = Math.sin(kart.heading);
  const fz = Math.cos(kart.heading);

  if (itemId === 'OVERDRIVE') {
    triggerBoost(kart, 1.75, 42, 'item', hooks.onBoost);
    if (hooks.onItemUse) hooks.onItemUse(kart, itemId);
    return true;
  }

  if (itemId === 'COMET') {
    triggerBoost(kart, 2.45, 52, 'comet', hooks.onBoost);
    itemSystem.shockwaves.push({
      x: kart.x,
      y: kart.y + 0.8,
      z: kart.z,
      radius: 2.5,
      maxRadius: 22,
      life: 0.48,
      maxLife: 0.48,
      color: '#e879f9',
      ownerId: kart.id,
    });
    if (hooks.onItemUse) hooks.onItemUse(kart, itemId);
    return true;
  }

  if (itemId === 'AEGIS') {
    kart.shieldTimer = 6.5;
    if (hooks.onItemUse) hooks.onItemUse(kart, itemId);
    return true;
  }

  if (itemId === 'HONEY') {
    const dropX = kart.x - fx * 5.2;
    const dropZ = kart.z - fz * 5.2;
    itemSystem.hazards.push({
      id: `slick-${kart.id}-${itemSystem.hazards.length}`,
      kind: 'HONEY',
      ownerId: kart.id,
      x: dropX,
      y: kart.y + 0.08,
      z: dropZ,
      radius: 3.6,
      life: 26,
      armDelay: 0.35,
    });
    if (hooks.onItemUse) hooks.onItemUse(kart, itemId);
    return true;
  }

  if (itemId === 'SEEKER') {
    // Pick the nearest rival kart ahead on the race leaderboard
    let target = null;
    let bestScore = Infinity;
    for (const other of allKarts) {
      if (other.id === kart.id || other.finished) continue;
      const aheadDist = other.totalProgress - kart.totalProgress;
      if (aheadDist > -10 && aheadDist < 320 && aheadDist < bestScore) {
        bestScore = aheadDist;
        target = other;
      }
    }
    const startX = kart.x + fx * 5.2;
    const startZ = kart.z + fz * 5.2;
    const proj = projectPointToTrack(track, startX, startZ, kart.segIndex);
    itemSystem.projectiles.push({
      id: `seeker-${kart.id}-${itemSystem.projectiles.length}`,
      kind: 'SEEKER',
      ownerId: kart.id,
      targetId: target ? target.id : null,
      x: startX,
      y: kart.y + 1.1,
      z: startZ,
      s: proj.s,
      latOffset: proj.latOffset,
      heading: kart.heading,
      speed: Math.max(128, kart.speed + 44),
      life: 6.2,
      spin: 0,
      segIndex: proj.segIndex,
    });
    if (hooks.onItemUse) hooks.onItemUse(kart, itemId);
    return true;
  }

  return false;
}

export function updateItems(itemSystem, karts, track, dt, rng, particles, hooks = {}) {
  // Respawn & pickup item pods
  for (const pod of itemSystem.pods) {
    pod.phase += dt * 2.8;
    if (!pod.active) {
      pod.respawnTimer -= dt;
      if (pod.respawnTimer <= 0) pod.active = true;
      continue;
    }
    for (const kart of karts) {
      if (Math.hypot(kart.x - pod.x, kart.z - pod.z) < 4.2) {
        pod.active = false;
        pod.respawnTimer = 4.8;
        if (!kart.heldItem) {
          kart.heldItem = rollComebackItem(kart.place, rng);
          kart.rouletteTimer = kart.isPlayer ? 0.45 : 0.25;
          if (hooks.onItemPickup) hooks.onItemPickup(kart, kart.heldItem);
        }
        break;
      }
    }
  }

  for (const kart of karts) {
    if (kart.rouletteTimer > 0) {
      kart.rouletteTimer = Math.max(0, kart.rouletteTimer - dt);
    }
  }

  // Update Seeker Pulse homing projectiles along the track ribbon
  for (let i = itemSystem.projectiles.length - 1; i >= 0; i -= 1) {
    const p = itemSystem.projectiles[i];
    p.life -= dt;
    p.spin += dt * 11;
    if (p.life <= 0) {
      itemSystem.projectiles.splice(i, 1);
      continue;
    }

    const target = p.targetId ? karts.find((k) => k.id === p.targetId) : null;
    if (target && Math.hypot(target.x - p.x, target.z - p.z) < 72) {
      // Final homing lock-on directly toward the target kart
      const dx = target.x - p.x;
      const dz = target.z - p.z;
      const dist = Math.hypot(dx, dz) || 1;
      const step = p.speed * dt;
      p.x += (dx / dist) * step;
      p.z += (dz / dist) * step;
      p.y += (target.y + 1.0 - p.y) * Math.min(1, dt * 10);
      p.heading = Math.atan2(dx, dz);
    } else {
      // Follow track spline cleanly so Seeker Pulses stay visible on the road
      p.s = wrapS(track, p.s + p.speed * dt);
      const sample = sampleTrackAtS(track, p.s);
      p.latOffset *= Math.max(0, 1 - dt * 1.4);
      p.x = sample.x + sample.rx * p.latOffset;
      p.y = sample.y + 1.15;
      p.z = sample.z + sample.rz * p.latOffset;
      p.heading = sample.heading;
      p.segIndex = sample.index;
    }

    if (particles) {
      particles.push({
        kind: 'pulse',
        x: p.x,
        y: p.y,
        z: p.z,
        vx: 0,
        vy: 0.4,
        vz: 0,
        color: '#22d3ee',
        size: 1.1,
        life: 0.18,
        maxLife: 0.18,
      });
    }

    // Check hit against any kart except owner
    let hit = false;
    for (const kart of karts) {
      if (kart.id === p.ownerId) continue;
      if (Math.hypot(kart.x - p.x, kart.z - p.z) < 4.3) {
        const spun = triggerSpinout(kart, 1, hooks.onSpin);
        if (spun) {
          const owner = karts.find((k) => k.id === p.ownerId);
          if (owner) owner.hitsLanded += 1;
        }
        itemSystem.shockwaves.push({
          x: kart.x,
          y: kart.y + 1.2,
          z: kart.z,
          radius: 1.4,
          maxRadius: 11,
          life: 0.32,
          maxLife: 0.32,
          color: '#22d3ee',
          ownerId: p.ownerId,
        });
        hit = true;
        break;
      }
    }
    if (hit) {
      itemSystem.projectiles.splice(i, 1);
    }
  }

  // Update Honey Slick puddles
  for (let i = itemSystem.hazards.length - 1; i >= 0; i -= 1) {
    const hz = itemSystem.hazards[i];
    hz.life -= dt;
    if (hz.armDelay > 0) hz.armDelay = Math.max(0, hz.armDelay - dt);
    if (hz.life <= 0) {
      itemSystem.hazards.splice(i, 1);
      continue;
    }
    let triggered = false;
    for (const kart of karts) {
      if (kart.id === hz.ownerId && hz.armDelay > 0) continue;
      if (Math.hypot(kart.x - hz.x, kart.z - hz.z) < hz.radius + 1.4) {
        const spun = triggerSpinout(kart, -1, hooks.onSpin);
        if (spun) {
          const owner = karts.find((k) => k.id === hz.ownerId);
          if (owner && owner.id !== kart.id) owner.hitsLanded += 1;
        }
        triggered = true;
        break;
      }
    }
    if (triggered) {
      itemSystem.hazards.splice(i, 1);
    }
  }

  // Update shockwave rings
  for (let i = itemSystem.shockwaves.length - 1; i >= 0; i -= 1) {
    const sw = itemSystem.shockwaves[i];
    sw.life -= dt;
    const t = 1 - sw.life / sw.maxLife;
    sw.radius = 1.5 + (sw.maxRadius - 1.5) * t;
    if (sw.life <= 0) itemSystem.shockwaves.splice(i, 1);
  }
}

export function getIncomingThreat(player, itemSystem) {
  let closest = null;
  let minDist = Infinity;
  for (const p of itemSystem.projectiles) {
    if (p.ownerId === player.id) continue;
    const dist = Math.hypot(p.x - player.x, p.z - player.z);
    if (dist < 110 && dist < minDist) {
      minDist = dist;
      closest = { kind: p.kind, dist, x: p.x, z: p.z };
    }
  }
  return closest;
}
