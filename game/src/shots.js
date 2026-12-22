// Deterministic screenshot director (?shot=cover|grid|items|finish&seed=N).
// Runs the real kart physics, AI, drift, boost, shortcut, item, and lap rules forward to stage reproducible frames.
import { computeAiInput } from './ai.js';
import { triggerBoost } from './boost.js';
import { useHeldItem } from './items.js';
import { triggerSpinout } from './kart.js';
import { sampleTrackAtS, wrapS } from './track.js';

const STEP = 1 / 60;

function pilotPlayer(world, forceDrift = 0, aimShortcut = false) {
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

  if (forceDrift !== 0) {
    out.steer = forceDrift;
    out.drift = true;
    out.driftJustPressed = !player.drift.active;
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
    rival.speed = cfg.speed ?? 84;
    rival.lap = player.lap;
    rival.maxSector = player.maxSector;
    rival.totalProgress = player.totalProgress + cfg.ds;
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

    // Run real race simulation forward into Lap 2 approaching the sweeping harbor corner + Item Pods
    for (let i = 0; i < 1260; i += 1) {
      stepWorld(STEP, pilotPlayer(world));
      if (player.lap >= 2 && player.trackS > world.track.totalLength * 0.055 && player.trackS < world.track.totalLength * 0.14) {
        break;
      }
    }

    // Bring rivals into tight wheel-to-wheel pack ahead & alongside so all colors read clearly
    packRivalsNearPlayer(world, [
      { ds: 34, lat: -5.5, speed: 88 },
      { ds: 21, lat: 4.8, speed: 87 },
      { ds: 12, lat: -4.2, speed: 86 },
      { ds: 48, lat: 2.2, speed: 88 },
      { ds: -10, lat: 5.0, speed: 82 },
    ]);

    // Ensure player holds Overdrive Cell and actively carves a Tier-2 orange spark drift through the turn
    player.heldItem = 'OVERDRIVE';
    player.rouletteTimer = 0;

    // Place a visible Honey Slick on the right lane ahead & fire a rival Seeker Pulse to show items in action
    const aheadS = wrapS(world.track, player.trackS + 38);
    const aheadPt = sampleTrackAtS(world.track, aheadS);
    world.itemSystem.hazards.push({
      id: 'shot-slick',
      kind: 'HONEY',
      ownerId: world.karts[1].id,
      x: aheadPt.x + aheadPt.rx * 6.4,
      y: aheadPt.y + 0.08,
      z: aheadPt.z + aheadPt.rz * 6.4,
      radius: 3.6,
      life: 20,
      armDelay: 0,
    });

    // Step 80 frames of intentional right-hand drift so Tier-2 orange sparks & dark skid marks build authentically
    for (let i = 0; i < 82; i += 1) {
      stepWorld(STEP, pilotPlayer(world, 0.72, false));
    }
    snapCamera();
    return;
  }

  if (shotName === 'items') {
    world.reset('sunspire-coast');
    world.mode = 'race';
    world.countdown = 0;
    const player = world.karts.find((k) => k.isPlayer);

    // Simulate forward toward the Lighthouse Cut shortcut entry
    for (let i = 0; i < 1500; i += 1) {
      stepWorld(STEP, pilotPlayer(world, 0, true));
      if (player.onShortcutId === 'lighthouse-cut') break;
    }

    // Pack rivals right ahead & beside the shortcut/exit, and trigger a real Seeker Pulse + 360-degree spin-out on a rival!
    const sc = world.shortcuts[0];
    const rivalSpin = world.karts.find((k) => !k.isPlayer);
    const rivalAhead = world.karts.filter((k) => !k.isPlayer)[1];
    const rivalSide = world.karts.filter((k) => !k.isPlayer)[2];

    if (sc && rivalSpin) {
      // Place rivalSpin right on the shortcut/merge ahead in mid-360-degree spinout!
      rivalSpin.x = player.x + Math.sin(player.heading) * 18 - Math.cos(player.heading) * 4.2;
      rivalSpin.z = player.z + Math.cos(player.heading) * 18 + Math.sin(player.heading) * 4.2;
      rivalSpin.y = player.y;
      rivalSpin.heading = player.heading;
      rivalSpin.invulnTimer = 0;
      rivalSpin.shieldTimer = 0;
      triggerSpinout(rivalSpin, 1);
    }
    if (rivalAhead) {
      rivalAhead.x = player.x + Math.sin(player.heading) * 38 + Math.cos(player.heading) * 3.0;
      rivalAhead.z = player.z + Math.cos(player.heading) * 38 - Math.sin(player.heading) * 3.0;
      rivalAhead.y = player.y;
      rivalAhead.heading = player.heading;
      rivalAhead.speed = 84;
    }
    if (rivalSide) {
      rivalSide.x = player.x + Math.sin(player.heading) * 26 + Math.cos(player.heading) * 6.5;
      rivalSide.z = player.z + Math.cos(player.heading) * 26 - Math.sin(player.heading) * 6.5;
      rivalSide.y = player.y;
      rivalSide.heading = player.heading;
      rivalSide.speed = 85;
      rivalSide.shieldTimer = 5.0;
    }

    // Fire a live Comet Surge boost & Seeker Pulse so boost flames, speed lines, shockwave, and shortcut toast all read at once!
    player.heldItem = 'SEEKER';
    player.rouletteTimer = 0;
    useHeldItem(player, world.itemSystem, world.karts, world.track);
    triggerBoost(player, 2.2, 48, 'comet');
    player.heldItem = 'COMET';
    world.toast = { text: 'SHORTCUT! LIGHTHOUSE CUT', color: '#fde047', timer: 2.0 };

    for (let i = 0; i < 14; i += 1) {
      stepWorld(STEP, pilotPlayer(world, 0, true));
    }
    snapCamera();
    return;
  }

  if (shotName === 'finish') {
    world.reset('sunspire-coast');
    world.mode = 'race';
    world.countdown = 0;
    const player = world.karts.find((k) => k.isPlayer);

    // Run the real simulation all the way across all 3 laps until the player crosses the Finish Line in 1ST PLACE!
    for (let i = 0; i < 4200; i += 1) {
      // Give player strong apex pace so they legitimately win in 1st place
      if (player.heldItem && player.rouletteTimer <= 0) {
        useHeldItem(player, world.itemSystem, world.karts, world.track);
      }
      stepWorld(STEP, pilotPlayer(world, 0, true));
      if (player.finished) break;
    }

    // Place 2nd and 3rd place rivals visibly right behind the finish gantry for an electric photo-finish composition
    packRivalsNearPlayer(world, [
      { ds: -16, lat: -4.2, speed: 86 },
      { ds: -28, lat: 4.8, speed: 84 },
      { ds: -44, lat: -1.8, speed: 82 },
      { ds: -62, lat: 3.2, speed: 80 },
      { ds: -80, lat: -5.0, speed: 78 },
    ]);
    // Step a brief beat of celebration so confetti fills the sky above the gantry
    for (let i = 0; i < 24; i += 1) {
      stepWorld(STEP, pilotPlayer(world, 0, false));
    }
    // Aim camera slightly back-right of finish gantry so both the winning blue kart and checkered FINISH arch shine
    snapCamera();
  }
}
