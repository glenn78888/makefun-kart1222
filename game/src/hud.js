// High-contrast racing HUD: lap counter, position badge, item slot, drift/boost gauges, threat warning, circuit minimap, and title/grid/finish overlays.
import { getDriftTierInfo } from './drift.js';
import { getIncomingThreat, ITEM_TYPES } from './items.js';
import { formatOrdinal, formatRaceTime } from './laps.js';
import { CIRCUIT_LIST } from './track.js';

function drawPanel(ctx, x, y, w, h, radius = 14, fill = 'rgba(12, 20, 36, 0.82)', border = 'rgba(255,255,255,0.22)') {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();
  ctx.strokeStyle = border;
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawItemGlyph(ctx, itemId, cx, cy, r) {
  ctx.save();
  ctx.translate(cx, cy);
  if (itemId === 'OVERDRIVE') {
    // Twin lightning bolt
    ctx.fillStyle = '#fbbf24';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(r * 0.15, -r * 0.85);
    ctx.lineTo(-r * 0.55, r * 0.08);
    ctx.lineTo(0, r * 0.08);
    ctx.lineTo(-r * 0.2, r * 0.85);
    ctx.lineTo(r * 0.58, -r * 0.12);
    ctx.lineTo(r * 0.05, -r * 0.12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (itemId === 'SEEKER') {
    // Homing cyan disc + crosshairs
    ctx.strokeStyle = '#cffafe';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#22d3ee';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
    ctx.fill();
  } else if (itemId === 'HONEY') {
    // Amber hazard puddle
    ctx.fillStyle = '#f59e0b';
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, r * 0.1, r * 0.78, r * 0.46, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (itemId === 'AEGIS') {
    // Hex shield
    ctx.fillStyle = '#34d399';
    ctx.strokeStyle = '#ecfdf5';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
      const vx = Math.cos(a) * r * 0.74;
      const vy = Math.sin(a) * r * 0.74;
      if (i === 0) ctx.moveTo(vx, vy);
      else ctx.lineTo(vx, vy);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (itemId === 'COMET') {
    // Comeback star-comet
    ctx.fillStyle = '#e879f9';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const rad = i % 2 === 0 ? r * 0.82 : r * 0.38;
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const vx = Math.cos(a) * rad;
      const vy = Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(vx, vy);
      else ctx.lineTo(vx, vy);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawMinimap(ctx, world, width, height) {
  const { track, shortcuts, karts } = world;
  const boxW = 192;
  const boxH = 178;
  const x = width - boxW - 22;
  const y = height - boxH - 22;

  drawPanel(ctx, x, y, boxW, boxH, 16, 'rgba(12, 20, 36, 0.78)', 'rgba(255,255,255,0.24)');

  const pad = 22;
  const b = track.bounds;
  const spanX = Math.max(1, b.maxX - b.minX);
  const spanZ = Math.max(1, b.maxZ - b.minZ);
  const scale = Math.min((boxW - pad * 2) / spanX, (boxH - pad * 2 - 14) / spanZ);
  const offX = x + boxW * 0.5 - ((b.minX + b.maxX) * 0.5) * scale;
  const offY = y + boxH * 0.54 + ((b.minZ + b.maxZ) * 0.5) * scale;
  const mapPt = (wx, wz) => ({ mx: offX + wx * scale, my: offY - wz * scale });

  // Track title header inside minimap
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '800 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(track.name.toUpperCase(), x + boxW * 0.5, y + 16);

  // Discoverable shortcut dashed path
  ctx.save();
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 3;
  ctx.setLineDash([4, 3]);
  for (const sc of shortcuts) {
    const a = mapPt(sc.startX, sc.startZ);
    const e = mapPt(sc.endX, sc.endZ);
    ctx.beginPath();
    ctx.moveTo(a.mx, a.my);
    ctx.lineTo(e.mx, e.my);
    ctx.stroke();
  }
  ctx.restore();

  // Main circuit loop outline
  ctx.beginPath();
  track.samples.forEach((pt, idx) => {
    const p = mapPt(pt.x, pt.z);
    if (idx === 0) ctx.moveTo(p.mx, p.my);
    else ctx.lineTo(p.mx, p.my);
  });
  ctx.closePath();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 10;
  ctx.stroke();
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 6;
  ctx.stroke();

  // Start/Finish marker bar
  const sf = mapPt(track.samples[0].x, track.samples[0].z);
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(sf.mx - 6, sf.my - 2.5, 12, 5);

  // All 6 color-coded kart dots (player drawn last on top with white ring)
  const ordered = [...karts].sort((a, b) => (a.isPlayer ? 1 : b.isPlayer ? -1 : 0));
  for (const kart of ordered) {
    const p = mapPt(kart.x, kart.z);
    ctx.fillStyle = kart.colors.body;
    ctx.strokeStyle = kart.isPlayer ? '#ffffff' : '#0f172a';
    ctx.lineWidth = kart.isPlayer ? 2.5 : 1.5;
    ctx.beginPath();
    ctx.arc(p.mx, p.my, kart.isPlayer ? 6.2 : 4.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

export function renderHud(ctx, world, width, height) {
  const { karts, track, itemSystem, mode, raceTime, countdown, toast, finishState, audioMuted } = world;
  const player = karts.find((k) => k.isPlayer);
  if (!player) return [];

  const buttons = [];

  // Top-left: Bold Position & Lap Counter (crisp non-overlapping layout even when shrunk!)
  drawPanel(ctx, 22, 18, 294, 86, 16, 'rgba(12, 20, 36, 0.86)', '#38bdf8');
  // Position badge
  const ordText = formatOrdinal(player.place);
  ctx.fillStyle = player.place === 1 ? '#fde047' : player.place <= 3 ? '#38bdf8' : '#f8fafc';
  ctx.font = '900 42px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(ordText, 36, 62);
  const ordW = ctx.measureText(ordText).width;

  ctx.fillStyle = '#94a3b8';
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.fillText('/ 6', 42 + ordW, 71);

  // Vertical divider
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(178, 30, 2, 60);

  // Lap Counter
  ctx.fillStyle = '#94a3b8';
  ctx.font = '800 13px system-ui, sans-serif';
  ctx.fillText('LAP', 196, 41);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 32px system-ui, sans-serif';
  ctx.fillText(`${Math.min(player.lap, track.laps)}/${track.laps}`, 196, 73);

  // Top-center: Active Held Item Slot (shown during live racing & title; hidden on grid/finish so overhead gantry shines!)
  const heldInfo = player.heldItem ? ITEM_TYPES[player.heldItem] : null;
  if (mode === 'race' || heldInfo) {
    const slotW = 148;
    const slotH = 88;
    const slotX = width * 0.5 - slotW * 0.5;
    const slotY = 16;
    drawPanel(
      ctx,
      slotX,
      slotY,
      slotW,
      slotH,
      18,
      'rgba(12, 20, 36, 0.88)',
      heldInfo ? heldInfo.color : 'rgba(255,255,255,0.28)',
    );

    if (heldInfo) {
      drawItemGlyph(ctx, heldInfo.id, width * 0.5, slotY + 38, 25);
      ctx.fillStyle = heldInfo.accent;
      ctx.font = '900 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(heldInfo.short, width * 0.5, slotY + 74);
    } else {
      ctx.fillStyle = 'rgba(148, 163, 184, 0.72)';
      ctx.font = '800 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('ITEM SLOT', width * 0.5, slotY + 38);
      ctx.font = '700 11px system-ui, sans-serif';
      ctx.fillText('HIT PODS', width * 0.5, slotY + 58);
    }
  }

  // Top-right: Race Timer + Circuit Name + Mute button
  drawPanel(ctx, width - 246, 18, 224, 86, 16, 'rgba(12, 20, 36, 0.85)', 'rgba(255,255,255,0.22)');
  ctx.fillStyle = '#94a3b8';
  ctx.font = '800 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('TIME', width - 228, 39);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 28px ui-monospace, SFMono-Regular, monospace';
  ctx.fillText(formatRaceTime(raceTime), width - 228, 69);

  // Audio toggle icon button
  const muteBtn = { id: 'mute', x: width - 64, y: 28, w: 34, h: 30 };
  drawPanel(ctx, muteBtn.x, muteBtn.y, muteBtn.w, muteBtn.h, 8, 'rgba(30, 41, 59, 0.9)', 'rgba(255,255,255,0.3)');
  ctx.fillStyle = audioMuted ? '#f87171' : '#38bdf8';
  ctx.font = '800 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(audioMuted ? 'OFF' : 'SFX', muteBtn.x + muteBtn.w * 0.5, muteBtn.y + muteBtn.h * 0.52);
  buttons.push(muteBtn);

  // Incoming Seeker threat warning badge (items that read before they hit!)
  const threat = mode === 'race' ? getIncomingThreat(player, itemSystem) : null;
  if (threat) {
    drawPanel(ctx, width * 0.5 - 112, 114, 224, 34, 12, 'rgba(220, 38, 38, 0.9)', '#fef08a');
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('! INCOMING SEEKER !', width * 0.5, 132);
  }

  // Toast notifications (SHORTCUT FOUND, LAP 2, FINAL LAP, DRIFT ULTRA!)
  if (toast && toast.timer > 0) {
    const ty = threat ? 160 : 122;
    drawPanel(ctx, width * 0.5 - 148, ty, 296, 42, 14, 'rgba(15, 23, 42, 0.9)', toast.color || '#fde047');
    ctx.fillStyle = toast.color || '#fde047';
    ctx.font = '900 18px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(toast.text, width * 0.5, ty + 22);
  }

  // Bottom-left: Speedometer + Drift Charge & Boost Status
  drawPanel(ctx, 22, height - 106, 250, 84, 16, 'rgba(12, 20, 36, 0.85)', player.boost.intensity > 0.2 ? '#fbbf24' : 'rgba(255,255,255,0.22)');
  const kmh = Math.max(0, Math.round(player.speed * 1.92));
  ctx.fillStyle = player.boost.intensity > 0.2 ? '#fde047' : '#ffffff';
  ctx.font = '900 38px ui-monospace, SFMono-Regular, monospace';
  ctx.textAlign = 'left';
  ctx.fillText(String(kmh), 38, height - 67);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '800 13px system-ui, sans-serif';
  ctx.fillText('KM/H', 114, height - 58);

  if (player.boost.intensity > 0.2) {
    ctx.fillStyle = '#fbbf24';
    ctx.font = '900 15px system-ui, sans-serif';
    ctx.fillText('BOOST!', 178, height - 68);
  } else if (player.drift.active) {
    const tInfo = getDriftTierInfo(player.drift.tier);
    ctx.fillStyle = tInfo.tier > 0 ? tInfo.color : '#e2e8f0';
    ctx.font = '900 14px system-ui, sans-serif';
    ctx.fillText(tInfo.tier > 0 ? `DRIFT ${tInfo.label}` : 'DRIFTING', 165, height - 68);
  }

  // Drift charge / Boost progress bar
  const barX = 38;
  const barY = height - 42;
  const barW = 218;
  const barH = 10;
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath();
  ctx.roundRect(barX, barY, barW, barH, 5);
  ctx.fill();

  let fillFrac = Math.min(1, player.speed / 120);
  let barColor = '#38bdf8';
  if (player.boost.intensity > 0.15) {
    fillFrac = Math.min(1, player.boost.timer / 1.8);
    barColor = '#fbbf24';
  } else if (player.drift.active) {
    fillFrac = Math.min(1, player.drift.chargeTime / 2.0);
    barColor = player.drift.tier > 0 ? getDriftTierInfo(player.drift.tier).color : '#94a3b8';
  }
  ctx.fillStyle = barColor;
  ctx.beginPath();
  ctx.roundRect(barX, barY, Math.max(6, barW * fillFrac), barH, 5);
  ctx.fill();

  // Drift tier notch markers (Mini / Super / Ultra)
  if (player.drift.active) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.75)';
    for (const frac of [0.24, 0.58, 0.96]) {
      ctx.fillRect(barX + barW * frac, barY, 2, barH);
    }
  }

  // Bottom-right: Circuit Minimap with shortcut & colored kart dots
  drawMinimap(ctx, world, width, height);

  // Mode-specific overlays: Title / Grid Countdown / Finish Podium
  if (mode === 'title') {
    drawTitleOverlay(ctx, world, width, height, buttons);
  } else if (mode === 'grid') {
    drawGridOverlay(ctx, countdown, width, height);
  } else if (mode === 'finish') {
    drawFinishOverlay(ctx, finishState, track, width, height, buttons);
  }

  // Controls hint strip at very bottom center during live racing
  if (mode === 'race') {
    ctx.fillStyle = 'rgba(12, 20, 36, 0.72)';
    ctx.beginPath();
    ctx.roundRect(width * 0.5 - 235, height - 34, 470, 24, 8);
    ctx.fill();
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('WASD / Arrows: Drive   |   Shift / Space: Drift Boost   |   E / Click: Use Item   |   R: Restart', width * 0.5, height - 21);
  }

  return buttons;
}

function drawTitleOverlay(ctx, world, width, height, buttons) {
  const cardW = 540;
  const cardH = 310;
  const x = width * 0.5 - cardW * 0.5;
  const y = height * 0.5 - cardH * 0.5 + 16;

  drawPanel(ctx, x, y, cardW, cardH, 22, 'rgba(11, 18, 34, 0.9)', '#38bdf8');

  ctx.textAlign = 'center';
  ctx.fillStyle = '#fde047';
  ctx.font = '900 44px system-ui, -apple-system, sans-serif';
  ctx.fillText('SUNSPIRE KART', width * 0.5, y + 58);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText('Drift corners, discover hidden shortcuts, and unleash comeback items!', width * 0.5, y + 92);

  // Track selector buttons
  const btnW = 154;
  const btnH = 62;
  const startX = width * 0.5 - (btnW * 3 + 20) * 0.5;
  CIRCUIT_LIST.forEach((circuit, idx) => {
    const bx = startX + idx * (btnW + 10);
    const by = y + 118;
    const selected = circuit.id === world.track.id;
    drawPanel(
      ctx,
      bx,
      by,
      btnW,
      btnH,
      12,
      selected ? 'rgba(28, 125, 245, 0.92)' : 'rgba(30, 41, 59, 0.85)',
      selected ? '#fde047' : 'rgba(255,255,255,0.2)',
    );
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 14px system-ui, sans-serif';
    ctx.fillText(circuit.name, bx + btnW * 0.5, by + 24);
    ctx.fillStyle = selected ? '#fef08a' : '#94a3b8';
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.fillText(`${circuit.laps} LAPS`, bx + btnW * 0.5, by + 44);
    buttons.push({ id: `circuit:${circuit.id}`, x: bx, y: by, w: btnW, h: btnH });
  });

  // Start Race button
  const playBtn = { id: 'start', x: width * 0.5 - 125, y: y + 206, w: 250, h: 52 };
  drawPanel(ctx, playBtn.x, playBtn.y, playBtn.w, playBtn.h, 14, '#16a34a', '#bbf7d0');
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 22px system-ui, sans-serif';
  ctx.fillText('START GRAND PRIX', width * 0.5, playBtn.y + 27);
  buttons.push(playBtn);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillText('Keyboard (WASD/Arrows, Shift=Drift, E=Item) + Mouse Click supported', width * 0.5, y + 286);
}

function drawGridOverlay(ctx, countdown, width, height) {
  const num = Math.ceil(countdown);
  const label = num > 0 ? String(num) : 'GO!';
  const color = num > 0 ? '#fbbf24' : '#4ade80';

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Compact countdown pill placed cleanly in the upper-right sky so the overhead SUNSPIRE GP gantry & all 6 karts stay 100% unobstructed!
  const pillW = 248;
  const pillH = 68;
  const px = width - pillW - 22;
  const py = 116;
  drawPanel(ctx, px, py, pillW, pillH, 16, 'rgba(12, 20, 36, 0.88)', color);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '800 13px system-ui, sans-serif';
  ctx.fillText('STARTING GRID', px + 18, py + 24);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillText('LIGHTS OUT SOON', px + 18, py + 46);

  ctx.textAlign = 'center';
  ctx.font = '900 42px system-ui, -apple-system, sans-serif';
  ctx.fillStyle = color;
  ctx.fillText(label, px + pillW - 42, py + 36);
  ctx.restore();
}

function drawFinishOverlay(ctx, finishState, track, width, height, buttons) {
  // Celebratory confetti rain
  for (const c of finishState.confetti) {
    ctx.save();
    ctx.translate(c.x * width, c.y * height);
    ctx.rotate(c.rot);
    ctx.fillStyle = c.color;
    ctx.fillRect(-c.size * 0.5, -c.size * 0.3, c.size, c.size * 0.6);
    ctx.restore();
  }

  const playerRes = finishState.results.find((r) => r.isPlayer);
  const won = playerRes && playerRes.place === 1;

  // Compact top victory badge (positioned neatly below the overhead FINISH LINE gantry!)
  const topW = 450;
  const topH = 68;
  drawPanel(ctx, width * 0.5 - topW * 0.5, 22, topW, topH, 16, 'rgba(12, 20, 36, 0.92)', won ? '#fde047' : '#38bdf8');
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#fde047' : '#38bdf8';
  ctx.font = '900 32px system-ui, -apple-system, sans-serif';
  ctx.fillText(won ? '1ST PLACE — VICTORY!' : `${formatOrdinal(playerRes ? playerRes.place : 1)} PLACE — FINISH!`, width * 0.5, 49);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillText(
    `${track.name} • ${track.laps} Laps • Boosts: ${playerRes ? playerRes.driftBoosts : 0} • Shortcuts: ${playerRes ? playerRes.shortcutsTaken : 0}`,
    width * 0.5,
    74,
  );

  // Compact translucent results table on left side so the finish gantry, winning kart & chasing rivals shine!
  const cardW = 352;
  const cardH = 294;
  const x = 22;
  const y = 204;
  drawPanel(ctx, x, y, cardW, cardH, 18, 'rgba(12, 20, 36, 0.88)', 'rgba(255,255,255,0.28)');

  ctx.textAlign = 'left';
  ctx.fillStyle = '#94a3b8';
  ctx.font = '800 12px system-ui, sans-serif';
  ctx.fillText('FINAL STANDINGS', x + 18, y + 24);
  ctx.textAlign = 'right';
  ctx.fillText('TIME / GAP', x + cardW - 18, y + 24);

  const leaderTime = finishState.results[0]?.finishTime || 0;
  finishState.results.forEach((row, idx) => {
    const ry = y + 48 + idx * 33;
    if (row.isPlayer) {
      ctx.fillStyle = 'rgba(28, 125, 245, 0.34)';
      ctx.beginPath();
      ctx.roundRect(x + 10, ry - 14, cardW - 20, 28, 8);
      ctx.fill();
    }
    ctx.fillStyle = row.color;
    ctx.beginPath();
    ctx.arc(x + 26, ry, 6.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.textAlign = 'left';
    ctx.fillStyle = row.place === 1 ? '#fde047' : '#ffffff';
    ctx.font = '900 14px system-ui, sans-serif';
    ctx.fillText(`${formatOrdinal(row.place)}  ${row.name}${row.isPlayer ? ' (YOU)' : ''}`, x + 42, ry + 1);

    ctx.textAlign = 'right';
    ctx.fillStyle = idx === 0 ? '#fde047' : '#cbd5e1';
    ctx.font = '700 14px ui-monospace, monospace';
    let timeText = formatRaceTime(row.finishTime);
    if (!row.finished) {
      const gapSec = Math.max(0.24, (row.gapMeters || (idx * 18)) / 82);
      timeText = `+${gapSec.toFixed(2)}s`;
    } else if (idx > 0 && leaderTime > 0) {
      timeText = `+${Math.max(0.05, row.finishTime - leaderTime).toFixed(2)}s`;
    }
    ctx.fillText(timeText, x + cardW - 18, ry + 1);
  });

  // Action buttons at bottom of results card
  const replayBtn = { id: 'restart', x: x + 14, y: y + cardH - 48, w: 154, h: 36 };
  const nextBtn = { id: 'next-track', x: x + 182, y: y + cardH - 48, w: 156, h: 36 };
  drawPanel(ctx, replayBtn.x, replayBtn.y, replayBtn.w, replayBtn.h, 10, '#16a34a', '#bbf7d0');
  drawPanel(ctx, nextBtn.x, nextBtn.y, nextBtn.w, nextBtn.h, 10, '#2563eb', '#bfdbfe');
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 14px system-ui, sans-serif';
  ctx.fillText('RACE AGAIN', replayBtn.x + replayBtn.w * 0.5, replayBtn.y + 19);
  ctx.fillText('NEXT CIRCUIT', nextBtn.x + nextBtn.w * 0.5, nextBtn.y + 19);
  buttons.push(replayBtn, nextBtn);
}
