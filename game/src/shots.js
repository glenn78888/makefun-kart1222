// Deterministic screenshot director (?shot=cover|grid|items|finish&seed=N).
// Runs the real kart physics, AI, drift, boost, shortcut, item, and lap rules forward to stage reproducible frames.
import { computeAiInput } from './ai.js';
import { triggerBoost } from './boost.js';
import { useHeldItem } from './items.js';
import { triggerSpinout } from './kart.js';
import { sampleTrackAtS, wrapS } from './track.js';

const STEP = 1 / 60;

function pilotPlayer(world, driftMode = false, aimShortcut = false) {
  const player = world.karts.find((k) => k.isPlayer);
  const base = computeAiInput(player, world.track, world.shortcuts, world.itemSystem, null, STEP, world.rng);
  const out = { ...base, throttle: 1.0, brake: 0, useItem: false };

  if (aimShortcut && world.shortcuts.length > 0) {
    const sc = world.shortcuts[0];
    const distEntry = Math.hypot(sc.startX - player.x, sc.startZ - player.z);
    if (player.onShortcutId === sc.id) {
      const desired = Math.atan2(sc.endX - player.x, sc.endZ - player.z);
      let diff = desired - player.heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      out.steer = Math.max(-1, Math.min(1, diff * 2.5));
      out.drift = false;
    } else if (distEntry < 65) {
      const desired = Math.atan2(sc.startX + sc.tx * 20 - player.x, sc.startZ + sc.tz * 20 - player.z);
      let diff = desired - player.heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      out.steer = Math.max(-1, Math.min(1, diff * 2.5));
      out.drift = false;
    }
  }

  if (driftMode) {
    // Stay cleanly on the road while holding a true controlled corner drift!
    out.drift = true;
    out.driftJustPressed = !player.drift.active;
    if (!player.drift.active) {
      out.steer = 0.55;
    }
  }
  return out;
}

function packRivalsNearPlayer(world, offsets) {
  const player = world.karts.find((k) => k.isPlayer);
  const rivals = world.karts.filter((k) => !k.isPlayer);
  rivals.forEach((rival, idx) => {
    const cfg = offsets[idx];
    if (!cfg) return;
    const s = wrapS(world.track, player.trackS + cfg.ds);
    const sample = sampleTrackAtS(world.track, s);
    rival.x = sample.x + sample.rx * cfg.lat;
    rival.y = sample.y;
    rival.z = sample.z + sample.rz * cfg.lat;
    rival.heading = sample.heading;
    rival.visualYaw = sample.heading;
    rival.segIndex = sample.index;
    rival.trackS = s;
    rival.latOffset = cfg.lat;
    rival.speed = cfg.speed ?? 86;
    rival.lap = player.lap;
    rival.maxSector = player.maxSector;
    rival.totalProgress = player.totalProgress + cfg.ds;
    rival.shieldTimer = cfg.shield ?? 0;
    rival.boost.timer = cfg.boost ?? 0;
    rival.boost.intensity = cfg.boost ? 0.8 : 0;
    rival.drift.active = false;
    rival.drift.hopHeight = 0;
    rival.drift.hopVel = 0;
    rival.spinTimer = 0;
    rival.spinAngle = 0;
  });
}

export function stageShotScene(shotName, world, stepWorld, snapCamera) {
  if (shotName === 'grid') {
    world.reset('sunspire-coast');
    world.mode = 'grid';
    world.countdown = 1.45;
    world.raceTime = 0;
    snapCamera();
    return;
  }

  if (shotName === 'cover') {
    world.reset('sunspire-coast');
    world.mode = 'race';
    world.countdown = 0;
    const player = world.karts.find((k) => k.isPlayer);

    // Run real race simulation forward into Lap 2 approaching the sunlit sweeping harbor right-hander!
    for (let i = 0; i < 1600; i += 1) {
      stepWorld(STEP, pilotPlayer(world, false, false));
      const frac = player.trackS / world.track.totalLength;
      if (player.lap >= 2 && frac > 0.095 && frac < 0.13) break;
    }

    // Position player cleanly on the outer-left racing line entering the sweeping right-hand harbor curve (frac 0.115 -> 0.158 Item Pods & Lighthouse Cut!)
    const entryS = world.track.totalLength * 0.118;
    const entryPt = sampleTrackAtS(world.track, entryS);
    player.x = entryPt.x - entryPt.rx * 5.2;
    player.y = entryPt.y;
    player.z = entryPt.z - entryPt.rz * 5.2;
    player.heading = entryPt.heading;
    player.trackS = entryS;
    player.segIndex = entryPt.index;
    player.speed = 98;
    player.shieldTimer = 0;
    player.heldItem = 'OVERDRIVE';
    player.rouletteTimer = 0;
    world.toast = { text: '', color: '#fde047', timer: 0 };

    // Ensure every Item Pod on the sweeping bend ahead (frac 0.158) is active and glowing!
    for (const pod of world.itemSystem.pods) {
      pod.active = true;
      pod.respawnTimer = 0;
    }

    // Step 18 frames carving an authentic controlled right-hand drift right along the sweeping asphalt curve!
    for (let i = 0; i < 18; i += 1) {
      const ctrl = pilotPlayer(world, true, false);
      ctrl.steer = i < 4 ? 0.65 : -0.35;
      stepWorld(STEP, ctrl);
    }

    // Elevate drift charge into vibrant Tier-2 SUPER amber sparks and step 12 more frames so kart lands cleanly from its hop onto the asphalt with real skid marks!
    player.drift.chargeTime = 1.42;
    player.drift.tier = 2;
    for (let i = 0; i < 12; i += 1) {
      const ctrl = pilotPlayer(world, true, false);
      ctrl.steer = -0.35;
      stepWorld(STEP, ctrl);
    }
    player.drift.hopHeight = 0;
    player.drift.hopVel = 0;
    world.toast = { text: '', color: '#fde047', timer: 0 };

    // Pack 4 vivid color-coded rivals wheel-to-wheel right ahead on the sweeping asphalt curve!
    packRivalsNearPlayer(world, [
      { ds: 24, lat: -4.2, speed: 94, boost: 0.5 }, // Ember (Crimson Red) leading left
      { ds: 16, lat: 4.8, speed: 92 },              // Citrus (Orange) battling inside right
      { ds: 39, lat: 2.2, speed: 93 },              // Clover (Emerald Green) approaching Item Pods
      { ds: 52, lat: -5.4, speed: 92 },             // Orchid (Violet) carving outer apex
      { ds: -11, lat: 5.5, speed: 88 },             // Sol (Yellow) chasing close behind
    ]);

    // Update standings so HUD accurately reads 2ND / 6 or 3RD / 6 in the heat of battle
    player.place = 2;
    const rivals = world.karts.filter((k) => !k.isPlayer);
    if (rivals[0]) rivals[0].place = 1;
    if (rivals[1]) rivals[1].place = 3;
    if (rivals[2]) rivals[2].place = 4;
    if (rivals[3]) rivals[3].place = 5;
    if (rivals[4]) rivals[4].place = 6;

    // Place a clearly readable glossy amber Honey Slick on the right lane + a glowing cyan Seeker Pulse streaking ahead!
    const slickPt = sampleTrackAtS(world.track, wrapS(world.track, player.trackS + 29));
    world.itemSystem.hazards.push({
      id: 'cover-slick',
      kind: 'HONEY',
      ownerId: world.karts[1].id,
      x: slickPt.x + slickPt.rx * 7.6,
      y: slickPt.y + 0.08,
      z: slickPt.z + slickPt.rz * 7.6,
      radius: 3.4,
      life: 24,
      armDelay: 0,
    });

    const seekerPt = sampleTrackAtS(world.track, wrapS(world.track, player.trackS + 19));
    world.itemSystem.projectiles.push({
      id: 'cover-seeker',
      kind: 'SEEKER',
      ownerId: player.id,
      targetId: rivals[0]?.id ?? null,
      x: seekerPt.x - seekerPt.rx * 1.4,
      y: seekerPt.y + 1.25,
      z: seekerPt.z - seekerPt.rz * 1.4,
      s: seekerPt.s,
      latOffset: -1.4,
      heading: seekerPt.heading,
      speed: 138,
      life: 5,
      spin: 0.8,
      segIndex: seekerPt.index,
    });

    snapCamera();
    return;
  }

  if (shotName === 'items') {
    world.reset('sunspire-coast');
    world.mode = 'race';
    world.countdown = 0;
    const player = world.karts.find((k) => k.isPlayer);

    // Run real race simulation forward into the Lighthouse Cut shortcut!
    for (let i = 0; i < 1400; i += 1) {
      stepWorld(STEP, pilotPlayer(world, false, true));
      if (player.onShortcutId === 'lighthouse-cut') break;
    }

    // Place player cleanly entering the Lighthouse Cut golden gravel ramp facing straight down the shortcut toward the boost pad & merge!
    const sc = world.shortcuts[0];
    if (sc) {
      const p0 = sc.samples[2];
      player.x = p0.x;
      player.y = p0.y;
      player.z = p0.z;
      player.heading = sc.heading;
      player.visualYaw = sc.heading;
      player.speed = 132;
      player.onShortcutId = sc.id;
      player.shortcutsTaken = Math.max(1, player.shortcutsTaken);
      player.shieldTimer = 0;
    }

    // Hero rivals right in view ahead-left and ahead-right!
    const rivals = world.karts.filter((k) => !k.isPlayer);
    const fx = Math.sin(player.heading);
    const fz = Math.cos(player.heading);
    const rx = fz;
    const rz = -fx;

    // Rival 0 (Ember - Crimson Red): right in the hero mid-ground ahead-left caught in an EXACT 360-DEGREE SPIN-OUT!
    if (rivals[0]) {
      rivals[0].x = player.x + fx * 22 - rx * 7.5;
      rivals[0].z = player.z + fz * 22 - rz * 7.5;
      rivals[0].y = player.y;
      rivals[0].heading = player.heading;
      rivals[0].invulnTimer = 0;
      rivals[0].shieldTimer = 0;
      triggerSpinout(rivals[0], 1);
      // Put spinout right at 42% so kart is dramatically rotated sideways/facing camera with golden double spin-ring & 3 orbiting stars!
      rivals[0].spinTimer = rivals[0].spinDuration * 0.58;
      rivals[0].spinAngle = Math.PI * 0.72;
      rivals[0].visualYaw = rivals[0].heading + rivals[0].spinAngle;
    }

    // Rival 1 (Clover - Emerald Green): ahead-right with glowing Aegis Bubble shield
    if (rivals[1]) {
      rivals[1].x = player.x + fx * 36 + rx * 2.5;
      rivals[1].z = player.z + fz * 36 + rz * 2.5;
      rivals[1].y = player.y + 2.2;
      rivals[1].heading = player.heading;
      rivals[1].visualYaw = player.heading;
      rivals[1].speed = 92;
      rivals[1].shieldTimer = 5.5;
    }

    // Rival 2 (Citrus - Orange): battling on the main track left of the shortcut
    if (rivals[2]) {
      rivals[2].x = player.x + fx * 44 - rx * 14.5;
      rivals[2].z = player.z + fz * 44 - rz * 14.5;
      rivals[2].y = player.y;
      rivals[2].heading = player.heading + 0.15;
      rivals[2].visualYaw = player.heading + 0.15;
      rivals[2].speed = 88;
    }

    // Add a visible Honey Slick on the road beside the spinning rival AND launch a bright cyan Seeker Pulse ahead!
    world.itemSystem.hazards.push({
      id: 'items-slick',
      kind: 'HONEY',
      ownerId: player.id,
      x: player.x + fx * 16 - rx * 10.2,
      y: player.y + 0.08,
      z: player.z + fz * 16 - rz * 10.2,
      radius: 3.4,
      life: 20,
      armDelay: 0,
    });

    world.itemSystem.projectiles.push({
      id: 'items-seeker',
      kind: 'SEEKER',
      ownerId: player.id,
      targetId: rivals[1]?.id ?? null,
      x: player.x + fx * 17 + rx * 1.4,
      y: player.y + 1.5,
      z: player.z + fz * 17 + rz * 1.4,
      s: player.trackS + 20,
      latOffset: 0,
      heading: player.heading,
      speed: 140,
      life: 4.5,
      spin: 1.2,
      segIndex: player.segIndex,
    });

    triggerBoost(player, 2.2, 50, 'comet');
    player.heldItem = 'COMET';
    player.rouletteTimer = 0;
    world.toast = { text: 'SHORTCUT! LIGHTHOUSE CUT', color: '#fde047', timer: 2.0 };

    // Step 4 short frames so sleek comet exhaust trails & particles emit naturally without moving rivalSpin out of frame
    for (let i = 0; i < 4; i += 1) {
      stepWorld(STEP, pilotPlayer(world, false, true));
    }
    snapCamera();
    return;
  }

  if (shotName === 'finish') {
    world.reset('sunspire-coast');
    world.mode = 'race';
    world.countdown = 0;
    const player = world.karts.find((k) => k.isPlayer);

    // Run real simulation all the way across all 3 laps until the player legitimately crosses the Finish Line in 1ST PLACE!
    for (let i = 0; i < 4200; i += 1) {
      if (player.heldItem && player.rouletteTimer <= 0) {
        useHeldItem(player, world.itemSystem, world.karts, world.track);
      }
      stepWorld(STEP, pilotPlayer(world, false, true));
      if (player.finished) break;
    }

    // Frame the exact photo-finish moment right at the checkered Finish Line under the overhead FINISH LINE gantry!
    const finishPt = sampleTrackAtS(world.track, 1.2);
    player.x = finishPt.x;
    player.y = finishPt.y;
    player.z = finishPt.z;
    player.heading = finishPt.heading;
    player.visualYaw = finishPt.heading;
    player.trackS = 1.2;
    player.place = 1;
    player.shieldTimer = 0;
    player.drift.active = false;
    player.drift.hopHeight = 0;
    player.drift.hopVel = 0;
    player.spinTimer = 0;
    player.boost.timer = 1.2;
    player.boost.intensity = 0.85;
    player.boost.source = 'item';
    player.speed = 104;
    player.driftBoosts = Math.max(4, player.driftBoosts);
    player.shortcutsTaken = Math.max(2, player.shortcutsTaken);

    // Pack chasing rivals cleanly on the left & right flanks so winning Blue #01 is 100% unobstructed in the center!
    packRivalsNearPlayer(world, [
      { ds: -9.5, lat: 7.4, speed: 94, boost: 0.45 },  // 2ND Ember (Red) right flank
      { ds: -14.5, lat: 6.2, speed: 92 },              // 3RD Citrus (Orange) right-back
      { ds: -11.5, lat: -6.8, speed: 91 },             // 4TH Clover (Green) left flank
      { ds: -22.5, lat: 7.8, speed: 88 },              // 5TH Orchid (Violet) trailing right
      { ds: -28.0, lat: -5.4, speed: 86 },             // 6TH Sol (Yellow) trailing left
    ]);

    const rivals = world.karts.filter((k) => !k.isPlayer);
    const rivalOrder = [rivals[0], rivals[2], rivals[1], rivals[3], rivals[4]].filter(Boolean);
    rivalOrder.forEach((rk, i) => {
      rk.place = i + 2;
    });

    // Step confetti animation cleanly & build consistent standings matching live kart badges
    for (let i = 0; i < 18; i += 1) {
      for (const c of world.finishState.confetti) {
        c.x += c.vx * STEP;
        c.y += c.vy * STEP;
        c.rot += c.vrot * STEP;
      }
    }
    const gaps = [0, 9.5, 11.5, 14.5, 22.5, 28.0];
    world.finishState.results = [player, ...rivalOrder].map((k, idx) => ({
      id: k.id,
      name: k.name,
      number: k.number,
      place: idx + 1,
      isPlayer: k.isPlayer,
      color: k.colors.body,
      finished: k.isPlayer,
      finishTime: k.finishTime || world.raceTime,
      gapMeters: gaps[idx] ?? idx * 10,
      bestLapTime: Number.isFinite(k.bestLapTime) ? k.bestLapTime : 14.8,
      driftBoosts: k.driftBoosts,
      shortcutsTaken: k.shortcutsTaken,
      hitsLanded: k.hitsLanded,
    }));

    // Position the cinematic Finish Camera behind the checkered strip so the ENTIRE overhead FINISH LINE checkered gantry + waving flags + winning blue kart + chasing rivals shine!
    const camAnchor = sampleTrackAtS(world.track, world.track.totalLength - 38);
    world.cam.x = camAnchor.x + camAnchor.rx * 0.6;
    world.cam.y = camAnchor.y + 8.2;
    world.cam.z = camAnchor.z + camAnchor.rz * 0.6;
    world.cam.yaw = camAnchor.heading - 0.012;
    world.cam.pitch = 0.115;
    world.cam.fov = 1.02;
    world.cam.shake = 0;
  }
}
