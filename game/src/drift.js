// Intentional drift mechanics: chassis hop, counter-steer slip angle, 3-tier spark charging, and road skid marks.

export const DRIFT_TIERS = [
  { tier: 0, minTime: 0, label: '', color: 'rgba(255,255,255,0.4)', boostDuration: 0, boostPower: 0 },
  { tier: 1, minTime: 0.48, label: 'MINI', color: '#38bdf8', boostDuration: 0.72, boostPower: 26 },
  { tier: 2, minTime: 1.15, label: 'SUPER', color: '#fb923c', boostDuration: 1.25, boostPower: 34 },
  { tier: 3, minTime: 1.95, label: 'ULTRA', color: '#e879f9', boostDuration: 1.85, boostPower: 42 },
];

export function createDriftState() {
  return {
    active: false,
    dir: 0, // -1 left, +1 right
    chargeTime: 0,
    tier: 0,
    yawOffset: 0,
    hopHeight: 0,
    hopVel: 0,
    sparkAccum: 0,
  };
}

export function getDriftTierInfo(tier) {
  return DRIFT_TIERS[Math.max(0, Math.min(DRIFT_TIERS.length - 1, tier))];
}

export function updateDrift(kart, input, dt, sparks, skidMarks, hooks = {}, rng = null) {
  const drift = kart.drift;
  const wantsDrift = Boolean(input.drift) && kart.speed > 34 && kart.spinTimer <= 0;

  // Vertical hop spring physics
  if (drift.hopHeight > 0 || drift.hopVel !== 0) {
    drift.hopHeight += drift.hopVel * dt;
    drift.hopVel -= 44 * dt;
    if (drift.hopHeight <= 0) {
      drift.hopHeight = 0;
      drift.hopVel = 0;
    }
  }

  // Initiate drift with a crisp chassis hop
  if (wantsDrift && !drift.active) {
    if (Math.abs(input.steer) > 0.14) {
      drift.active = true;
      drift.dir = input.steer > 0 ? 1 : -1;
      drift.chargeTime = 0;
      drift.tier = 0;
      drift.hopVel = 10.5;
      if (hooks.onDriftStart) hooks.onDriftStart(kart);
    } else if (input.driftJustPressed && drift.hopHeight === 0) {
      // Small neutral hop even without steer input
      drift.hopVel = 8.5;
    }
  }

  // Active drift slide + 3-tier spark charge
  if (drift.active) {
    if (!wantsDrift || kart.speed < 24) {
      const releasedTier = drift.tier;
      drift.active = false;
      drift.dir = 0;
      drift.chargeTime = 0;
      drift.tier = 0;
      if (releasedTier > 0 && hooks.onDriftRelease) {
        hooks.onDriftRelease(kart, getDriftTierInfo(releasedTier));
      }
    } else {
      // Steering deeper into the turn charges sparks faster; counter-steering widens the arc
      const intoTurn = input.steer * drift.dir;
      const chargeRate = 0.92 + Math.max(-0.2, intoTurn) * 0.58;
      drift.chargeTime += dt * chargeRate;

      let nextTier = 0;
      for (let i = DRIFT_TIERS.length - 1; i >= 1; i -= 1) {
        if (drift.chargeTime >= DRIFT_TIERS[i].minTime) {
          nextTier = i;
          break;
        }
      }
      if (nextTier > drift.tier) {
        drift.tier = nextTier;
        if (hooks.onTierUp) hooks.onTierUp(kart, getDriftTierInfo(nextTier));
      }

      const targetYaw = drift.dir * (0.34 + Math.max(-0.1, intoTurn) * 0.12);
      drift.yawOffset += (targetYaw - drift.yawOffset) * Math.min(1, dt * 11);

      // Emit rear wheel sparks & record tire skid marks
      const tierInfo = getDriftTierInfo(drift.tier);
      drift.sparkAccum += dt * (drift.tier > 0 ? 55 : 26);
      const cosH = Math.cos(kart.visualYaw);
      const sinH = Math.sin(kart.visualYaw);
      const rx = cosH;
      const rz = -sinH;
      const fx = sinH;
      const fz = cosH;

      if (skidMarks && drift.hopHeight < 0.25) {
        for (const wheelSide of [-1.45, 1.45]) {
          skidMarks.push({
            x: kart.x - fx * 1.9 + rx * wheelSide,
            y: kart.y + 0.06,
            z: kart.z - fz * 1.9 + rz * wheelSide,
            life: 2.6,
            maxLife: 2.6,
          });
        }
        if (skidMarks.length > 260) skidMarks.splice(0, skidMarks.length - 260);
      }

      const rand = () => (rng ? rng.next() : 0.5);
      while (drift.sparkAccum >= 1 && sparks) {
        drift.sparkAccum -= 1;
        const side = rand() > 0.5 ? 1.55 : -1.55;
        sparks.push({
          kind: 'spark',
          x: kart.x - fx * 2.1 + rx * side,
          y: kart.y + 0.35,
          z: kart.z - fz * 2.1 + rz * side,
          vx: -fx * (14 + rand() * 14) + rx * (-drift.dir * 8 + (rand() - 0.5) * 10),
          vy: 3.5 + rand() * 6.5,
          vz: -fz * (14 + rand() * 14) + rz * (-drift.dir * 8 + (rand() - 0.5) * 10),
          color: tierInfo.color,
          size: drift.tier >= 2 ? 1.55 : 1.15,
          life: 0.24 + rand() * 0.14,
          maxLife: 0.38,
        });
      }
    }
  } else {
    drift.yawOffset += (0 - drift.yawOffset) * Math.min(1, dt * 12);
  }
}
