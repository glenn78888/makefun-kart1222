// 3D closed-spline circuits, elevation, kerbs, boost pads, item rows, starting grid, and scenic props.

export const CIRCUIT_LIST = [
  {
    id: 'sunspire-coast',
    name: 'Sunspire Coast',
    subtitle: 'Harbor Cliffs & Lighthouse Cut',
    laps: 3,
    roadWidth: 26,
    runoffWidth: 16,
    palette: {
      skyTop: '#1664c0',
      skyMid: '#48a8eb',
      skyHorizon: '#d7f2ff',
      sun: '#fff4b8',
      sunHalo: 'rgba(255, 236, 158, 0.35)',
      sea: '#1a85c6',
      seaHighlight: '#35a9e6',
      ground: '#4fa353',
      groundAlt: '#439348',
      apron: '#d9c48d',
      asphalt: '#333b4c',
      asphaltAlt: '#3b4457',
      kerbA: '#e84438',
      kerbB: '#f7f4ec',
      edgeLine: '#f9fbff',
      barrier: '#eef3f8',
      barrierAccent: '#1c7ed6',
      mountainFar: '#5a8ec2',
      mountainNear: '#3b7f6e',
    },
    // Sweeping clockwise Mediterranean harbor circuit with clear corners, elevation & two real shortcut chords.
    controlPoints: [
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 0, z: 125 },
      { x: 26, y: 3.5, z: 235 },
      { x: 118, y: 8.5, z: 302 },
      { x: 235, y: 6.5, z: 288 },
      { x: 312, y: 2.0, z: 205 },
      { x: 285, y: 0.5, z: 98 },
      { x: 196, y: 3.0, z: 54 },
      { x: 185, y: 7.5, z: -48 },
      { x: 278, y: 9.0, z: -140 },
      { x: 265, y: 4.5, z: -255 },
      { x: 155, y: 1.5, z: -315 },
      { x: 42, y: 0.5, z: -272 },
      { x: -12, y: 0, z: -158 },
    ],
    boostPadFractions: [0.11, 0.37, 0.63, 0.87],
    itemRowFractions: [0.085, 0.158, 0.32, 0.54, 0.76, 0.92],
    shortcutDefs: [
      {
        id: 'lighthouse-cut',
        name: 'Lighthouse Cut',
        entryFrac: 0.145,
        exitFrac: 0.255,
        width: 11.5,
        surface: 'gravel',
        rampLift: 4.2,
        boostAt: 0.55,
        bollardFrac: 0.12,
        hintSide: 1,
      },
      {
        id: 'cliff-bridge',
        name: 'Cliffside Bypass',
        entryFrac: 0.57,
        exitFrac: 0.68,
        width: 10.5,
        surface: 'timber',
        rampLift: 3.4,
        boostAt: 0.48,
        bollardFrac: 0.14,
        hintSide: 1,
      },
    ],
  },
  {
    id: 'cinder-mesa',
    name: 'Cinder Mesa',
    subtitle: 'Red Rock Arches & Canyon Gap',
    laps: 3,
    roadWidth: 25,
    runoffWidth: 16,
    palette: {
      skyTop: '#b0482b',
      skyMid: '#e68449',
      skyHorizon: '#ffe0a8',
      sun: '#fff0a6',
      sunHalo: 'rgba(255, 210, 120, 0.36)',
      sea: '#c4794a',
      seaHighlight: '#d9905d',
      ground: '#c2693e',
      groundAlt: '#b15c34',
      apron: '#e4a66a',
      asphalt: '#3b3740',
      asphaltAlt: '#443f4a',
      kerbA: '#f59f00',
      kerbB: '#fff6e5',
      edgeLine: '#fff8ec',
      barrier: '#f2e4d5',
      barrierAccent: '#d9480f',
      mountainFar: '#994735',
      mountainNear: '#7d3428',
    },
    controlPoints: [
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 2.0, z: 130 },
      { x: 58, y: 8.0, z: 245 },
      { x: 185, y: 12.0, z: 270 },
      { x: 295, y: 5.0, z: 185 },
      { x: 240, y: 1.5, z: 72 },
      { x: 132, y: 4.5, z: 32 },
      { x: 118, y: 9.0, z: -72 },
      { x: 242, y: 7.5, z: -162 },
      { x: 210, y: 2.0, z: -285 },
      { x: 75, y: 0.5, z: -290 },
      { x: -16, y: 0, z: -152 },
    ],
    boostPadFractions: [0.14, 0.44, 0.72, 0.9],
    itemRowFractions: [0.09, 0.31, 0.56, 0.81],
    shortcutDefs: [
      {
        id: 'canyon-jump',
        name: 'Canyon Gap Jump',
        entryFrac: 0.19,
        exitFrac: 0.31,
        width: 11,
        surface: 'timber',
        rampLift: 5.2,
        boostAt: 0.42,
        bollardFrac: 0.1,
        hintSide: 1,
      },
    ],
  },
  {
    id: 'verdant-mill',
    name: 'Verdant Mill',
    subtitle: 'Alpine Windmills & Timber Cut',
    laps: 3,
    roadWidth: 26,
    runoffWidth: 16,
    palette: {
      skyTop: '#2378a8',
      skyMid: '#68c3dc',
      skyHorizon: '#e4f9ec',
      sun: '#fff9cc',
      sunHalo: 'rgba(255, 250, 200, 0.32)',
      sea: '#3693b8',
      seaHighlight: '#54b4d6',
      ground: '#479e55',
      groundAlt: '#3b8d49',
      apron: '#a8c27a',
      asphalt: '#36414f',
      asphaltAlt: '#3f4b5b',
      kerbA: '#1ea866',
      kerbB: '#f7f8f2',
      edgeLine: '#ffffff',
      barrier: '#f0f5ee',
      barrierAccent: '#188a55',
      mountainFar: '#598fa6',
      mountainNear: '#356d5c',
    },
    controlPoints: [
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 1.5, z: 120 },
      { x: -42, y: 6.0, z: 230 },
      { x: 45, y: 10.5, z: 315 },
      { x: 185, y: 7.0, z: 295 },
      { x: 268, y: 3.0, z: 192 },
      { x: 205, y: 1.0, z: 88 },
      { x: 255, y: 5.0, z: -45 },
      { x: 215, y: 8.5, z: -195 },
      { x: 96, y: 3.5, z: -278 },
      { x: -12, y: 0.5, z: -205 },
      { x: -4, y: 0, z: -102 },
    ],
    boostPadFractions: [0.12, 0.39, 0.66, 0.88],
    itemRowFractions: [0.08, 0.29, 0.52, 0.77],
    shortcutDefs: [
      {
        id: 'millpond-cut',
        name: 'Millpond Timber Cut',
        entryFrac: 0.22,
        exitFrac: 0.34,
        width: 11,
        surface: 'timber',
        rampLift: 3.6,
        boostAt: 0.5,
        bollardFrac: 0.12,
        hintSide: 1,
      },
    ],
  },
];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (
    2 * p1 +
    (-p0 + p2) * t +
    (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
    (-p0 + 3 * p1 - 3 * p2 + p3) * t3
  );
}

function sampleRawSpline(points, count) {
  const n = points.length;
  const raw = [];
  for (let i = 0; i < count; i += 1) {
    const u = (i / count) * n;
    const idx = Math.floor(u);
    const localT = u - idx;
    const p0 = points[(idx - 1 + n) % n];
    const p1 = points[idx % n];
    const p2 = points[(idx + 1) % n];
    const p3 = points[(idx + 2) % n];
    raw.push({
      x: catmullRom(p0.x, p1.x, p2.x, p3.x, localT),
      y: catmullRom(p0.y, p1.y, p2.y, p3.y, localT),
      z: catmullRom(p0.z, p1.z, p2.z, p3.z, localT),
    });
  }
  return raw;
}

function buildUniformSamples(controlPoints, sampleCount, roadWidth) {
  const dense = sampleRawSpline(controlPoints, sampleCount * 4);
  const cumLen = [0];
  for (let i = 1; i <= dense.length; i += 1) {
    const a = dense[i - 1];
    const b = dense[i % dense.length];
    const d = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
    cumLen.push(cumLen[i - 1] + d);
  }
  const totalLength = cumLen[cumLen.length - 1];
  const samples = [];
  let cursor = 0;
  for (let i = 0; i < sampleCount; i += 1) {
    const targetS = (i / sampleCount) * totalLength;
    while (cursor < dense.length - 1 && cumLen[cursor + 1] < targetS) cursor += 1;
    const segLen = Math.max(1e-6, cumLen[cursor + 1] - cumLen[cursor]);
    const frac = (targetS - cumLen[cursor]) / segLen;
    const a = dense[cursor];
    const b = dense[(cursor + 1) % dense.length];
    samples.push({
      index: i,
      s: targetS,
      frac: i / sampleCount,
      x: a.x + (b.x - a.x) * frac,
      y: a.y + (b.y - a.y) * frac,
      z: a.z + (b.z - a.z) * frac,
      width: roadWidth,
      tx: 0,
      ty: 0,
      tz: 1,
      rx: 1,
      rz: 0,
      heading: 0,
      curvature: 0,
    });
  }

  for (let i = 0; i < sampleCount; i += 1) {
    const prev = samples[(i - 1 + sampleCount) % sampleCount];
    const next = samples[(i + 1) % sampleCount];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const dz = next.z - prev.z;
    const hLen = Math.hypot(dx, dz) || 1;
    const len3 = Math.hypot(dx, dy, dz) || 1;
    const cur = samples[i];
    cur.tx = dx / len3;
    cur.ty = dy / len3;
    cur.tz = dz / len3;
    cur.rx = dz / hLen;
    cur.rz = -dx / hLen;
    cur.heading = Math.atan2(dx, dz);
  }

  for (let i = 0; i < sampleCount; i += 1) {
    const prev = samples[(i - 2 + sampleCount) % sampleCount];
    const next = samples[(i + 2) % sampleCount];
    let diff = next.heading - prev.heading;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    samples[i].curvature = diff;
  }

  return { samples, totalLength };
}

function buildScenicProps(def, samples) {
  const props = [];
  const n = samples.length;
  const halfW = def.roadWidth * 0.5;
  const theme = def.id;

  // Grandstands near start/finish straight
  for (let i = 0; i < 4; i += 1) {
    const idx = (n - 10 + i * 7) % n;
    const pt = samples[idx];
    const side = i % 2 === 0 ? -1 : 1;
    const dist = halfW + 17;
    props.push({
      kind: 'grandstand',
      x: pt.x + pt.rx * side * dist,
      y: pt.y,
      z: pt.z + pt.rz * side * dist,
      heading: pt.heading,
      side,
      scale: 1,
      segIndex: idx,
    });
  }

  // Signature landmark for each circuit (placed cleanly off-road beside the shortcut curve)
  if (theme === 'sunspire-coast') {
    const lhPt = samples[Math.floor(n * 0.19)];
    props.push({
      kind: 'lighthouse',
      x: lhPt.x + lhPt.rx * 52,
      y: lhPt.y + 1.5,
      z: lhPt.z + lhPt.rz * 52,
      heading: lhPt.heading,
      side: 1,
      scale: 1.25,
      segIndex: Math.floor(n * 0.19),
    });
  } else if (theme === 'verdant-mill') {
    const wmPt = samples[Math.floor(n * 0.24)];
    props.push({
      kind: 'windmill',
      x: wmPt.x + wmPt.rx * 44,
      y: wmPt.y + 1.0,
      z: wmPt.z + wmPt.rz * 44,
      heading: wmPt.heading,
      side: 1,
      scale: 1.2,
      segIndex: Math.floor(n * 0.24),
    });
  } else {
    const archPt = samples[Math.floor(n * 0.22)];
    props.push({
      kind: 'mesa-spire',
      x: archPt.x - archPt.rx * 44,
      y: archPt.y,
      z: archPt.z - archPt.rz * 44,
      heading: archPt.heading,
      side: -1,
      scale: 1.3,
      segIndex: Math.floor(n * 0.22),
    });
  }

  // Outer-turn chevron warning boards on sharp corners so racing lines read clearly
  for (let i = 10; i < n - 10; i += 5) {
    const pt = samples[i];
    if (Math.abs(pt.curvature) > 0.13) {
      const outside = pt.curvature > 0 ? -1 : 1;
      const dist = halfW + 4.8;
      props.push({
        kind: 'chevron-board',
        x: pt.x + pt.rx * outside * dist,
        y: pt.y,
        z: pt.z + pt.rz * outside * dist,
        heading: pt.heading,
        side: outside,
        turnDir: pt.curvature > 0 ? 1 : -1,
        scale: 1.0,
        segIndex: i,
      });
    }
  }

  // Trees, banners, canyon rocks, and balloons distributed deterministically around the circuit
  for (let i = 0; i < n; i += 4) {
    if (i < 14 || i > n - 14) continue;
    const pt = samples[i];
    const side = (i / 4) % 2 === 0 ? -1 : 1;
    // Keep inner side clear around shortcut entrances/exits
    const frac = i / n;
    const nearShortcut = def.shortcutDefs.some(
      (sc) => frac >= sc.entryFrac - 0.03 && frac <= sc.exitFrac + 0.03 && side === sc.hintSide,
    );
    if (nearShortcut) continue;
    const dist = halfW + 17 + ((i * 19) % 18);
    const kind =
      theme === 'cinder-mesa'
        ? i % 16 === 0
          ? 'banner'
          : 'mesa-rock'
        : i % 20 === 0
          ? 'banner'
          : i % 12 === 0
            ? 'cypress'
            : 'pine';
    props.push({
      kind,
      x: pt.x + pt.rx * side * dist,
      y: pt.y,
      z: pt.z + pt.rz * side * dist,
      heading: pt.heading,
      side,
      scale: 0.85 + ((i * 13) % 10) * 0.045,
      segIndex: i,
    });
    if (i % 36 === 12) {
      props.push({
        kind: 'balloon',
        x: pt.x - pt.rx * side * (halfW + 46),
        y: pt.y + 34 + (i % 15),
        z: pt.z - pt.rz * side * (halfW + 46),
        heading: 0,
        side: -side,
        scale: 1.0,
        colorIndex: Math.floor(i / 36) % 4,
        segIndex: i,
      });
    }
  }
  return props;
}

export function buildTrack(circuitId = 'sunspire-coast') {
  const def = CIRCUIT_LIST.find((c) => c.id === circuitId) ?? CIRCUIT_LIST[0];
  const sampleCount = 360;
  const { samples, totalLength } = buildUniformSamples(def.controlPoints, sampleCount, def.roadWidth);

  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const pt of samples) {
    if (pt.x < minX) minX = pt.x;
    if (pt.x > maxX) maxX = pt.x;
    if (pt.z < minZ) minZ = pt.z;
    if (pt.z > maxZ) maxZ = pt.z;
  }

  const boostPads = def.boostPadFractions.map((frac, idx) => {
    const segIndex = Math.floor(frac * sampleCount) % sampleCount;
    const pt = samples[segIndex];
    const latOffset = idx % 2 === 0 ? -4.2 : 4.2;
    return {
      id: `pad-${idx}`,
      segIndex,
      s: pt.s,
      latOffset,
      width: 6.2,
      length: 14,
      x: pt.x + pt.rx * latOffset,
      y: pt.y + 0.08,
      z: pt.z + pt.rz * latOffset,
      heading: pt.heading,
    };
  });

  const itemSpawns = [];
  def.itemRowFractions.forEach((frac, rowIdx) => {
    const segIndex = Math.floor(frac * sampleCount) % sampleCount;
    const pt = samples[segIndex];
    const lanes = [-7.5, -2.5, 2.5, 7.5];
    lanes.forEach((lat, laneIdx) => {
      itemSpawns.push({
        id: `pod-${rowIdx}-${laneIdx}`,
        segIndex,
        s: pt.s,
        latOffset: lat,
        x: pt.x + pt.rx * lat,
        y: pt.y + 1.85,
        z: pt.z + pt.rz * lat,
      });
    });
  });

  // 2x3 staggered starting grid right behind the checkered Start/Finish line (s = 0)
  const gridSlots = [];
  for (let rank = 0; rank < 6; rank += 1) {
    const row = Math.floor(rank / 2);
    const col = rank % 2;
    const distBack = 14 + row * 12.5 + col * 4.5;
    const s = ((totalLength - distBack) % totalLength + totalLength) % totalLength;
    const sample = sampleTrackAtS({ samples, totalLength }, s);
    const latOffset = col === 0 ? -5.0 : 5.0;
    gridSlots.push({
      rank,
      s,
      latOffset,
      x: sample.x + sample.rx * latOffset,
      y: sample.y,
      z: sample.z + sample.rz * latOffset,
      heading: sample.heading,
      segIndex: sample.index,
    });
  }

  return {
    id: def.id,
    name: def.name,
    subtitle: def.subtitle,
    laps: def.laps,
    roadWidth: def.roadWidth,
    halfWidth: def.roadWidth * 0.5,
    runoffWidth: def.runoffWidth,
    palette: def.palette,
    samples,
    sampleCount,
    totalLength,
    bounds: { minX, maxX, minZ, maxZ },
    boostPads,
    itemSpawns,
    gridSlots,
    shortcutDefs: def.shortcutDefs,
    props: buildScenicProps(def, samples),
  };
}

export function wrapS(track, s) {
  const len = track.totalLength;
  return ((s % len) + len) % len;
}

export function sampleTrackAtS(track, s) {
  const wrapped = wrapS(track, s);
  const n = track.samples.length;
  const fIdx = (wrapped / track.totalLength) * n;
  const i0 = Math.floor(fIdx) % n;
  const i1 = (i0 + 1) % n;
  const t = fIdx - Math.floor(fIdx);
  const a = track.samples[i0];
  const b = track.samples[i1];
  const x = a.x + (b.x - a.x) * t;
  const y = a.y + (b.y - a.y) * t;
  const z = a.z + (b.z - a.z) * t;
  let dHead = b.heading - a.heading;
  while (dHead > Math.PI) dHead -= Math.PI * 2;
  while (dHead < -Math.PI) dHead += Math.PI * 2;
  const heading = a.heading + dHead * t;
  const tx = Math.sin(heading);
  const tz = Math.cos(heading);
  return {
    index: i0,
    s: wrapped,
    x,
    y,
    z,
    tx,
    tz,
    rx: tz,
    rz: -tx,
    heading,
    width: a.width,
    curvature: a.curvature + (b.curvature - a.curvature) * t,
  };
}

export function projectPointToTrack(track, x, z, hintIndex = -1) {
  const samples = track.samples;
  const n = samples.length;
  let bestIdx = 0;
  let bestDistSq = Infinity;

  if (hintIndex >= 0 && hintIndex < n) {
    const windowRadius = 24;
    for (let d = -windowRadius; d <= windowRadius; d += 1) {
      const idx = (hintIndex + d + n) % n;
      const pt = samples[idx];
      const dx = x - pt.x;
      const dz = z - pt.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        bestIdx = idx;
      }
    }
  }

  // Fallback full scan if far from hint (e.g., exiting a shortcut)
  if (bestDistSq > 1600) {
    for (let i = 0; i < n; i += 1) {
      const pt = samples[i];
      const dx = x - pt.x;
      const dz = z - pt.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        bestIdx = i;
      }
    }
  }

  const base = samples[bestIdx];
  const dx = x - base.x;
  const dz = z - base.z;
  const along = dx * base.tx + dz * base.tz;
  const s = wrapS(track, base.s + along);
  const refined = sampleTrackAtS(track, s);
  const rdx = x - refined.x;
  const rdz = z - refined.z;
  const latOffset = rdx * refined.rx + rdz * refined.rz;
  return {
    segIndex: refined.index,
    s,
    latOffset,
    y: refined.y,
    heading: refined.heading,
    curvature: refined.curvature,
    distSq: rdx * rdx + rdz * rdz,
    sample: refined,
  };
}
