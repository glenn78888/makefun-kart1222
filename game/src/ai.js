// Rival AI racers: apex racing lines, corner drifting, selective shortcut attempts, hazard dodging, and tactical item use.
import { sampleTrackAtS, wrapS } from './track.js';

function normalizeAngle(a) {
  let out = a;
  while (out > Math.PI) out -= Math.PI * 2;
  while (out < -Math.PI) out += Math.PI * 2;
  return out;
}

export function computeAiInput(kart, track, shortcuts, itemSystem, player, dt, rng) {
  const lookAheadDist = 26 + kart.speed * 0.24;
  const aheadS = wrapS(track, kart.trackS + lookAheadDist);
  const aheadSample = sampleTrackAtS(track, aheadS);
  const farSample = sampleTrackAtS(track, wrapS(track, kart.trackS + lookAheadDist * 1.9));

  // Aim toward inner apex on corners for authentic racing lines
  const apexBias = -Math.sign(farSample.curvature) * Math.min(track.halfWidth * 0.62, Math.abs(farSample.curvature) * 28);
  let targetLat = kart.aiPreferredLane * 0.45 + apexBias;

  // Dodge nearby Honey Slick hazards on the road
  for (const hz of itemSystem.hazards) {
    const dist = Math.hypot(hz.x - kart.x, hz.z - kart.z);
    if (dist < 32) {
      const dx = hz.x - kart.x;
      const dz = hz.z - kart.z;
      const side = dx * aheadSample.rx + dz * aheadSample.rz;
      targetLat += side > 0 ? -7.5 : 7.5;
    }
  }
  targetLat = Math.max(-track.halfWidth * 0.78, Math.min(track.halfWidth * 0.78, targetLat));

  let targetX = aheadSample.x + aheadSample.rx * targetLat;
  let targetZ = aheadSample.z + aheadSample.rz * targetLat;

  // Occasionally line up for a discoverable shortcut on Lap 2+
  for (const sc of shortcuts) {
    const distToEntry = Math.hypot(sc.startX - kart.x, sc.startZ - kart.z);
    const inShortcut = kart.onShortcutId === sc.id;
    if (inShortcut) {
      targetX = sc.endX;
      targetZ = sc.endZ;
      break;
    }
    if (kart.lap >= 2 && distToEntry < 42 && kart.aiShortcutChance > 0.45) {
      targetX = sc.startX + sc.tx * 24;
      targetZ = sc.startZ + sc.tz * 24;
      break;
    }
  }

  const desiredHeading = Math.atan2(targetX - kart.x, targetZ - kart.z);
  const angleErr = normalizeAngle(desiredHeading - kart.heading);
  const steer = Math.max(-1, Math.min(1, angleErr * 2.2));

  // Drift around sharper bends
  const wantsDrift = Math.abs(farSample.curvature) > 0.14 && Math.abs(angleErr) > 0.16 && kart.speed > 55;

  // Gentle rubber-banding keeps races thrilling without feeling unfair
  let throttle = 1.0;
  if (player && !player.finished && !kart.finished) {
    const gap = kart.totalProgress - player.totalProgress;
    if (gap > 95) throttle = 0.87;
    else if (gap < -110) throttle = 1.08;
  }

  // Tactical item deployment
  let useItem = false;
  if (kart.heldItem && kart.rouletteTimer <= 0) {
    kart.aiItemCooldown -= dt;
    if (kart.aiItemCooldown <= 0) {
      useItem = true;
      kart.aiItemCooldown = 1.8 + rng.next() * 2.0;
    }
  }

  return {
    throttle: Math.min(1, throttle * kart.aiSkill),
    brake: Math.abs(angleErr) > 1.05 ? 0.5 : 0,
    steer,
    drift: wantsDrift,
    driftJustPressed: false,
    useItem,
  };
}
