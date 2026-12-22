// Finish line crossing, photo-finish standings table, and celebratory confetti particles.

export function createFinishState() {
  return {
    playerFinished: false,
    winnerId: null,
    confetti: [],
    celebrationTime: 0,
    results: [],
  };
}

export function recordFinish(finishState, kart, allKarts, rng) {
  if (!finishState.winnerId) {
    finishState.winnerId = kart.id;
  }
  if (kart.isPlayer) {
    finishState.playerFinished = true;
    finishState.celebrationTime = 0;
    spawnConfettiBurst(finishState, kart, rng);
  }
  finishState.results = buildResultsTable(allKarts);
}

export function buildResultsTable(karts) {
  const ordered = [...karts].sort((a, b) => a.place - b.place);
  const leaderProg = ordered[0]?.totalProgress ?? 0;
  return ordered.map((k) => ({
    id: k.id,
    name: k.name,
    number: k.number,
    place: k.place,
    isPlayer: k.isPlayer,
    color: k.colors.body,
    finished: k.finished,
    finishTime: k.finishTime,
    gapMeters: Math.max(0, leaderProg - k.totalProgress),
    bestLapTime: Number.isFinite(k.bestLapTime) ? k.bestLapTime : 0,
    driftBoosts: k.driftBoosts,
    shortcutsTaken: k.shortcutsTaken,
    hitsLanded: k.hitsLanded,
  }));
}

export function spawnConfettiBurst(finishState, kart, rng) {
  const palette = ['#ffd43b', '#ff6b6b', '#38bdf8', '#4ade80', '#e879f9', '#ffffff'];
  for (let i = 0; i < 90; i += 1) {
    finishState.confetti.push({
      x: rng.range(0.08, 0.92),
      y: rng.range(-0.18, 0.25),
      vx: rng.range(-0.08, 0.08),
      vy: rng.range(0.18, 0.42),
      rot: rng.range(0, Math.PI * 2),
      vrot: rng.range(-6, 6),
      size: rng.range(6, 13),
      color: palette[i % palette.length],
    });
  }
}

export function updateFinish(finishState, allKarts, dt) {
  if (!finishState.playerFinished) return;
  finishState.celebrationTime += dt;
  finishState.results = buildResultsTable(allKarts);
  for (const c of finishState.confetti) {
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.rot += c.vrot * dt;
    if (c.y > 1.08) {
      c.y = -0.05;
    }
  }
}
