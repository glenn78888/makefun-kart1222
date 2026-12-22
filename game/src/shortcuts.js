// Discoverable geometric shortcuts: inner apex dirt/timber cuts, breakaway bollards, and jump ramps.
import { sampleTrackAtS } from './track.js';

export function buildShortcuts(track) {
  return track.shortcutDefs.map((def) => {
    const entryS = def.entryFrac * track.totalLength;
    const exitS = def.exitFrac * track.totalLength;
    const entry = sampleTrackAtS(track, entryS);
    const exit = sampleTrackAtS(track, exitS);

    const startX = entry.x + entry.rx * (track.halfWidth * 0.65 * def.hintSide);
    const startZ = entry.z + entry.rz * (track.halfWidth * 0.65 * def.hintSide);
    const endX = exit.x + exit.rx * (track.halfWidth * 0.65 * def.hintSide);
    const endZ = exit.z + exit.rz * (track.halfWidth * 0.65 * def.hintSide);

    const segCount = 16;
    const samples = [];
    for (let i = 0; i <= segCount; i += 1) {
      const t = i / segCount;
      const x = startX + (endX - startX) * t;
      const z = startZ + (endZ - startZ) * t;
      const baseY = entry.y + (exit.y - entry.y) * t;
      // Smooth jump crest near the middle of the shortcut
      const lift = Math.sin(t * Math.PI) * def.rampLift;
      samples.push({ t, x, y: baseY + lift, z });
    }

    const dx = endX - startX;
    const dz = endZ - startZ;
    const length = Math.hypot(dx, dz) || 1;
    const tx = dx / length;
    const tz = dz / length;
    const rx = tz;
    const rz = -tx;
    const heading = Math.atan2(dx, dz);

    // Breakaway warning bollards guarding the shortcut entrance
    const bollardPos = samples[Math.max(1, Math.floor(def.bollardFrac * segCount))];
    const bollards = [-2.8, 0, 2.8].map((offset, idx) => ({
      id: `${def.id}-bollard-${idx}`,
      x: bollardPos.x + rx * offset,
      y: bollardPos.y,
      z: bollardPos.z + rz * offset,
      knocked: false,
      knockTimer: 0,
      vx: 0,
      vy: 0,
      vz: 0,
    }));

    const boostSample = samples[Math.floor(def.boostAt * segCount)];

    return {
      id: def.id,
      name: def.name,
      surface: def.surface,
      width: def.width,
      halfWidth: def.width * 0.5,
      entryS,
      exitS,
      startX,
      startZ,
      endX,
      endZ,
      tx,
      tz,
      rx,
      rz,
      heading,
      length,
      samples,
      bollards,
      boostPad: {
        x: boostSample.x,
        y: boostSample.y + 0.08,
        z: boostSample.z,
        heading,
        width: def.width * 0.62,
        length: 12,
      },
    };
  });
}

export function queryShortcutSurface(shortcuts, x, z) {
  for (const sc of shortcuts) {
    const dx = x - sc.startX;
    const dz = z - sc.startZ;
    const along = dx * sc.tx + dz * sc.tz;
    if (along < -3 || along > sc.length + 3) continue;
    const lat = dx * sc.rx + dz * sc.rz;
    if (Math.abs(lat) <= sc.halfWidth + 1.2) {
      const t = Math.max(0, Math.min(1, along / sc.length));
      const idx = Math.min(sc.samples.length - 2, Math.floor(t * (sc.samples.length - 1)));
      const localT = t * (sc.samples.length - 1) - idx;
      const a = sc.samples[idx];
      const b = sc.samples[idx + 1];
      return {
        shortcut: sc,
        t,
        lat,
        y: a.y + (b.y - a.y) * localT,
        onBoost: Math.abs(t - 0.5) < 0.14 && Math.abs(lat) < sc.halfWidth * 0.72,
      };
    }
  }
  return null;
}

export function updateShortcuts(shortcuts, karts, dt, onShortcutFound) {
  for (const sc of shortcuts) {
    for (const bollard of sc.bollards) {
      if (bollard.knocked) {
        bollard.knockTimer = Math.max(0, bollard.knockTimer - dt);
        if (bollard.knockTimer <= 0) {
          bollard.knocked = false;
        }
        continue;
      }
      for (const kart of karts) {
        const dist = Math.hypot(kart.x - bollard.x, kart.z - bollard.z);
        if (dist < 3.4) {
          bollard.knocked = true;
          bollard.knockTimer = 6.0;
          break;
        }
      }
    }
  }

  for (const kart of karts) {
    const hit = queryShortcutSurface(shortcuts, kart.x, kart.z);
    if (hit) {
      kart.onShortcutId = hit.shortcut.id;
      if (hit.t > 0.35 && hit.t < 0.75 && kart.lastShortcutId !== hit.shortcut.id) {
        kart.lastShortcutId = hit.shortcut.id;
        kart.shortcutsTaken += 1;
        if (onShortcutFound) onShortcutFound(kart, hit.shortcut);
      }
    } else {
      kart.onShortcutId = null;
      if (kart.lastShortcutId && !hit) {
        // Allow re-crediting on the next lap once away from the shortcut
        const sc = shortcuts.find((s) => s.id === kart.lastShortcutId);
        if (sc && Math.hypot(kart.x - sc.endX, kart.z - sc.endZ) > 35) {
          kart.lastShortcutId = null;
        }
      }
    }
  }
}
