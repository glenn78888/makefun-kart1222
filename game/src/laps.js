// Checkpoint sector validation, lap counter, best lap timing, and live 1st-6th race standings.

const SECTOR_COUNT = 4;

export function updateLapsAndStandings(karts, track, raceTime, hooks = {}) {
  const len = track.totalLength;

  for (const kart of karts) {
    if (kart.finished) continue;

    const frac = kart.trackS / len;
    const sector = Math.min(SECTOR_COUNT - 1, Math.floor(frac * SECTOR_COUNT));

    // Advance sectors in forward order; allows legitimate shortcuts that bridge adjacent sectors
    if (sector === kart.maxSector + 1 || (sector === kart.maxSector + 2 && kart.onShortcutId)) {
      kart.maxSector = sector;
    }

    // Crossing the Start/Finish line after completing the circuit's final sector
    if (kart.maxSector >= SECTOR_COUNT - 1 && frac < 0.22) {
      const lapDuration = raceTime - kart.lapStartTime;
      if (lapDuration > 4 && lapDuration < kart.bestLapTime) {
        kart.bestLapTime = lapDuration;
      }
      kart.lapStartTime = raceTime;
      kart.maxSector = 0;

      if (kart.lap >= track.laps) {
        kart.finished = true;
        kart.finishTime = raceTime;
        kart.totalProgress = track.laps * len + (1000 - raceTime * 10);
        if (hooks.onFinish) hooks.onFinish(kart);
      } else {
        kart.lap += 1;
        if (hooks.onLap) hooks.onLap(kart, kart.lap);
      }
    }

    if (!kart.finished) {
      // Handle starting grid positions just behind s = 0 cleanly
      const effectiveS = kart.lap === 1 && kart.maxSector === 0 && frac > 0.78 ? kart.trackS - len : kart.trackS;
      kart.totalProgress = (kart.lap - 1) * len + effectiveS;
    }
  }

  // Rank all 6 karts from 1st to 6th
  const ranked = [...karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.totalProgress - a.totalProgress;
  });

  ranked.forEach((kart, index) => {
    kart.place = index + 1;
  });

  return ranked;
}

export function formatOrdinal(place) {
  if (place === 1) return '1ST';
  if (place === 2) return '2ND';
  if (place === 3) return '3RD';
  return `${place}TH`;
}

export function formatRaceTime(seconds) {
  const safe = Math.max(0, seconds);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const ms = Math.floor((safe - Math.floor(safe)) * 100);
  return `${mins}:${String(secs).padStart(2, '0')}.${String(ms).padStart(2, '0')}`;
}
