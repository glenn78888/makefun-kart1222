// Custom 3D perspective chase-camera renderer: clipped track ribbons, shortcuts, scenic landmarks, articulated karts, items, drift sparks, boost flames, and spin-out effects.
import { getDriftTierInfo } from './drift.js';
import { sampleTrackAtS } from './track.js';

const Z_NEAR = 1.6;
const MAX_DRAW_DIST = 340;

export function createCameraState() {
  return {
    x: 0,
    y: 9,
    z: -18,
    yaw: 0,
    pitch: 0.16,
    fov: 1.02,
    shake: 0,
  };
}

export function updateCamera(cam, targetKart, mode, dt, instant = false) {
  const boostPull = targetKart.boost.intensity * 3.4;
  const distBack = mode === 'grid' ? 24.5 : mode === 'finish' ? 21.0 : 15.2 + boostPull;
  const heightAbove = mode === 'grid' ? 7.4 : mode === 'finish' ? 6.8 : 6.2 + targetKart.boost.intensity * 0.45;
  const desiredYaw = targetKart.heading + targetKart.drift.yawOffset * 0.22;
  const desiredFov = 1.02 + targetKart.boost.intensity * 0.16;

  const desiredX = targetKart.x - Math.sin(desiredYaw) * distBack;
  const desiredZ = targetKart.z - Math.cos(desiredYaw) * distBack;
  const desiredY = targetKart.y + heightAbove + targetKart.drift.hopHeight * 0.35;

  if (instant) {
    cam.x = desiredX;
    cam.y = desiredY;
    cam.z = desiredZ;
    cam.yaw = desiredYaw;
    cam.fov = desiredFov;
    cam.pitch = mode === 'grid' ? 0.135 : mode === 'finish' ? 0.13 : 0.155;
    cam.shake = 0;
    return;
  }

  const follow = Math.min(1, dt * 8.5);
  cam.x += (desiredX - cam.x) * follow;
  cam.y += (desiredY - cam.y) * Math.min(1, dt * 7.5);
  cam.z += (desiredZ - cam.z) * follow;

  let dYaw = desiredYaw - cam.yaw;
  while (dYaw > Math.PI) dYaw -= Math.PI * 2;
  while (dYaw < -Math.PI) dYaw += Math.PI * 2;
  cam.yaw += dYaw * Math.min(1, dt * 8.0);
  cam.fov += (desiredFov - cam.fov) * Math.min(1, dt * 6.0);
  cam.pitch = mode === 'grid' ? 0.135 : mode === 'finish' ? 0.13 : 0.155 - targetKart.boost.intensity * 0.018;
  cam.shake = Math.max(0, cam.shake - dt * 4.0);
}

function makeProjector(cam, width, height) {
  const sinY = Math.sin(cam.yaw);
  const cosY = Math.cos(cam.yaw);
  const sinP = Math.sin(cam.pitch);
  const cosP = Math.cos(cam.pitch);
  const focal = (width * 0.5) / Math.tan(cam.fov * 0.5);
  const cx = width * 0.5;
  const cy = height * 0.44;

  function toCam(wx, wy, wz) {
    const dx = wx - cam.x;
    const dy = wy - cam.y;
    const dz = wz - cam.z;
    const rx = dx * cosY - dz * sinY;
    const fz = dx * sinY + dz * cosY;
    const cz = fz * cosP - dy * sinP;
    const uy = fz * sinP + dy * cosP;
    return { x: rx, y: uy, z: cz };
  }

  function projectCam(p) {
    const inv = focal / p.z;
    return {
      x: cx + p.x * inv,
      y: cy - p.y * inv,
      z: p.z,
      scale: inv,
    };
  }

  function projectWorld(wx, wy, wz) {
    const p = toCam(wx, wy, wz);
    if (p.z < Z_NEAR) return null;
    return projectCam(p);
  }

  function clipPolyToNear(camPts) {
    const out = [];
    for (let i = 0; i < camPts.length; i += 1) {
      const a = camPts[i];
      const b = camPts[(i + 1) % camPts.length];
      const aIn = a.z >= Z_NEAR;
      const bIn = b.z >= Z_NEAR;
      if (aIn) out.push(a);
      if (aIn !== bIn) {
        const t = (Z_NEAR - a.z) / (b.z - a.z);
        out.push({
          x: a.x + (b.x - a.x) * t,
          y: a.y + (b.y - a.y) * t,
          z: Z_NEAR,
        });
      }
    }
    return out;
  }

  function drawWorldQuad(p0, p1, p2, p3, fillStyle, strokeStyle = null, lineWidth = 1) {
    const camPts = [
      toCam(p0.x, p0.y, p0.z),
      toCam(p1.x, p1.y, p1.z),
      toCam(p2.x, p2.y, p2.z),
      toCam(p3.x, p3.y, p3.z),
    ];
    if (camPts[0].z < Z_NEAR && camPts[1].z < Z_NEAR && camPts[2].z < Z_NEAR && camPts[3].z < Z_NEAR) return false;
    const clipped = clipPolyToNear(camPts);
    if (clipped.length < 3) return false;
    const screen = clipped.map(projectCam);
    return { screen, fillStyle, strokeStyle, lineWidth };
  }

  return { toCam, projectCam, projectWorld, drawWorldQuad, focal, cx, cy, width, height };
}

function fillScreenPoly(ctx, poly) {
  if (!poly) return;
  const pts = poly.screen;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  if (poly.fillStyle) {
    ctx.fillStyle = poly.fillStyle;
    ctx.fill();
  }
  if (poly.strokeStyle) {
    ctx.strokeStyle = poly.strokeStyle;
    ctx.lineWidth = poly.lineWidth;
    ctx.stroke();
  }
}

function drawSkyAndBackdrop(ctx, track, cam, width, height, time) {
  const pal = track.palette;
  const horizonY = height * 0.44 - Math.tan(cam.pitch) * height * 0.24;

  // Sunlit gradient sky
  const skyGrad = ctx.createLinearGradient(0, 0, 0, Math.max(120, horizonY + 30));
  skyGrad.addColorStop(0, pal.skyTop);
  skyGrad.addColorStop(0.62, pal.skyMid);
  skyGrad.addColorStop(1, pal.skyHorizon);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, horizonY + 40);

  // Sun disc & glowing atmospheric halo rotating smoothly with camera yaw
  const sunAngle = -cam.yaw + 0.55;
  const wrappedSun = ((((sunAngle + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI;
  const sunX = width * 0.5 + wrappedSun * (width * 0.45);
  const sunY = horizonY * 0.34;
  if (sunX > -160 && sunX < width + 160) {
    const halo = ctx.createRadialGradient(sunX, sunY, 12, sunX, sunY, 145);
    halo.addColorStop(0, pal.sun);
    halo.addColorStop(0.32, pal.sunHalo);
    halo.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 145, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = pal.sun;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
    ctx.fill();
  }

  // Stylized sunlit clouds
  const cloudShift = -cam.yaw * 220 + time * 6;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
  for (let i = 0; i < 8; i += 1) {
    const base = ((i * 210 + cloudShift) % (width + 260) + (width + 260)) % (width + 260) - 130;
    const cy = 54 + (i % 3) * 34;
    const s = 0.8 + (i % 3) * 0.25;
    ctx.beginPath();
    ctx.arc(base, cy, 24 * s, 0, Math.PI * 2);
    ctx.arc(base + 24 * s, cy - 8 * s, 28 * s, 0, Math.PI * 2);
    ctx.arc(base + 52 * s, cy, 22 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  // Distant parallax mountain range
  const drawRidge = (color, amp, freq, phaseOffset, baseOffset) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, horizonY + 40);
    for (let x = 0; x <= width + 24; x += 24) {
      const a = (x / width) * Math.PI * 2 * freq + cam.yaw * 2.1 + phaseOffset;
      const ridgeH =
        Math.sin(a) * amp * 0.5 +
        Math.sin(a * 2.3 + 1.1) * amp * 0.3 +
        Math.cos(a * 0.7) * amp * 0.2;
      ctx.lineTo(x, horizonY - baseOffset - Math.max(0, ridgeH + amp * 0.45));
    }
    ctx.lineTo(width, horizonY + 40);
    ctx.closePath();
    ctx.fill();
  };
  drawRidge(pal.mountainFar, 78, 1.4, 0.3, 6);
  drawRidge(pal.mountainNear, 46, 2.1, 1.9, -4);

  // Shimmering ocean / valley backdrop below horizon
  const seaGrad = ctx.createLinearGradient(0, horizonY - 2, 0, height);
  seaGrad.addColorStop(0, pal.seaHighlight);
  seaGrad.addColorStop(0.28, pal.sea);
  seaGrad.addColorStop(0.55, pal.ground);
  seaGrad.addColorStop(1, pal.groundAlt);
  ctx.fillStyle = seaGrad;
  ctx.fillRect(0, horizonY - 2, width, height - horizonY + 4);
}

function drawTrackAndShortcuts(ctx, proj, track, shortcuts, skidMarks, time) {
  const pal = track.palette;
  const n = track.sampleCount;
  const halfW = track.halfWidth;
  const kerbW = 2.6;
  const apronW = track.runoffWidth + 24;

  // Gather visible road slices sorted back-to-front by camera Z
  const slices = [];
  for (let i = 0; i < n; i += 1) {
    const a = track.samples[i];
    const b = track.samples[(i + 1) % n];
    const midCam = proj.toCam((a.x + b.x) * 0.5, (a.y + b.y) * 0.5, (a.z + b.z) * 0.5);
    if (midCam.z < -25 || midCam.z > MAX_DRAW_DIST) continue;
    slices.push({ i, a, b, depth: midCam.z });
  }
  slices.sort((u, v) => v.depth - u.depth);

  const edgePt = (pt, offset, dy = 0) => ({
    x: pt.x + pt.rx * offset,
    y: pt.y + dy,
    z: pt.z + pt.rz * offset,
  });

  // Draw ground aprons first so roads never clip beneath neighboring terrain bands
  for (const s of slices) {
    const alt = Math.floor(s.i / 2) % 2 === 0;
    const grassColor = alt ? pal.ground : pal.groundAlt;
    const poly = proj.drawWorldQuad(
      edgePt(s.a, -halfW - apronW, -0.08),
      edgePt(s.a, halfW + apronW, -0.08),
      edgePt(s.b, halfW + apronW, -0.08),
      edgePt(s.b, -halfW - apronW, -0.08),
      grassColor,
    );
    fillScreenPoly(ctx, poly);
  }

  // Draw discoverable shortcut lanes (elevated timber or sandy gravel chords with bright borders)
  for (const sc of shortcuts) {
    const segs = [];
    for (let i = 0; i < sc.samples.length - 1; i += 1) {
      const a = sc.samples[i];
      const b = sc.samples[i + 1];
      const mid = proj.toCam((a.x + b.x) * 0.5, (a.y + b.y) * 0.5, (a.z + b.z) * 0.5);
      if (mid.z > -15 && mid.z < MAX_DRAW_DIST) segs.push({ i, a, b, depth: mid.z });
    }
    segs.sort((u, v) => v.depth - u.depth);

    const scEdge = (pt, off, dy = 0) => ({
      x: pt.x + sc.rx * off,
      y: pt.y + dy,
      z: pt.z + sc.rz * off,
    });

    for (const seg of segs) {
      const alt = seg.i % 2 === 0;
      const surfaceFill =
        sc.surface === 'timber'
          ? alt ? '#a96b38' : '#965c2d'
          : alt ? '#d6a45c' : '#c6934d';
      const railFill = sc.surface === 'timber' ? '#f5d08a' : '#f59f00';
      const hw = sc.halfWidth;
      fillScreenPoly(
        ctx,
        proj.drawWorldQuad(
          scEdge(seg.a, -hw - 0.8, 0.04),
          scEdge(seg.a, hw + 0.8, 0.04),
          scEdge(seg.b, hw + 0.8, 0.04),
          scEdge(seg.b, -hw - 0.8, 0.04),
          railFill,
        ),
      );
      fillScreenPoly(
        ctx,
        proj.drawWorldQuad(
          scEdge(seg.a, -hw, 0.06),
          scEdge(seg.a, hw, 0.06),
          scEdge(seg.b, hw, 0.06),
          scEdge(seg.b, -hw, 0.06),
          surfaceFill,
        ),
      );
    }

    // Shortcut glowing boost pad at jump crest
    drawBoostPadQuad(ctx, proj, sc.boostPad, time);
  }

  // Draw main track kerbs, asphalt, crisp white edge lines, dashed racing guide & checkered Start/Finish line
  for (const s of slices) {
    const alt = Math.floor(s.i / 2) % 2 === 0;
    const kerbColor = alt ? pal.kerbA : pal.kerbB;
    const asphaltColor = alt ? pal.asphalt : pal.asphaltAlt;

    // Left & right kerbs
    fillScreenPoly(
      ctx,
      proj.drawWorldQuad(
        edgePt(s.a, -halfW - kerbW),
        edgePt(s.a, -halfW),
        edgePt(s.b, -halfW),
        edgePt(s.b, -halfW - kerbW),
        kerbColor,
      ),
    );
    fillScreenPoly(
      ctx,
      proj.drawWorldQuad(
        edgePt(s.a, halfW),
        edgePt(s.a, halfW + kerbW),
        edgePt(s.b, halfW + kerbW),
        edgePt(s.b, halfW),
        kerbColor,
      ),
    );

    // Asphalt surface
    fillScreenPoly(
      ctx,
      proj.drawWorldQuad(
        edgePt(s.a, -halfW),
        edgePt(s.a, halfW),
        edgePt(s.b, halfW),
        edgePt(s.b, -halfW),
        asphaltColor,
      ),
    );

    // Crisp bright white outer edge lines (for instant track boundary readability!)
    const lineW = 0.65;
    fillScreenPoly(
      ctx,
      proj.drawWorldQuad(
        edgePt(s.a, -halfW + 0.15, 0.03),
        edgePt(s.a, -halfW + 0.15 + lineW, 0.03),
        edgePt(s.b, -halfW + 0.15 + lineW, 0.03),
        edgePt(s.b, -halfW + 0.15, 0.03),
        pal.edgeLine,
      ),
    );
    fillScreenPoly(
      ctx,
      proj.drawWorldQuad(
        edgePt(s.a, halfW - 0.15 - lineW, 0.03),
        edgePt(s.a, halfW - 0.15, 0.03),
        edgePt(s.b, halfW - 0.15, 0.03),
        edgePt(s.b, halfW - 0.15 - lineW, 0.03),
        pal.edgeLine,
      ),
    );

    // Center dashed lane markers
    if (s.i % 3 === 0 && s.i > 2 && s.i < n - 3) {
      fillScreenPoly(
        ctx,
        proj.drawWorldQuad(
          edgePt(s.a, -0.35, 0.03),
          edgePt(s.a, 0.35, 0.03),
          edgePt(s.b, 0.35, 0.03),
          edgePt(s.b, -0.35, 0.03),
          'rgba(255, 255, 255, 0.35)',
        ),
      );
    }

    // Checkered Start / Finish line right at s = 0
    if (s.i === 0 || s.i === n - 1) {
      const cols = 10;
      const stepW = (halfW * 2) / cols;
      for (let c = 0; c < cols; c += 1) {
        const x0 = -halfW + c * stepW;
        const x1 = x0 + stepW;
        const white = (c + s.i) % 2 === 0;
        fillScreenPoly(
          ctx,
          proj.drawWorldQuad(
            edgePt(s.a, x0, 0.06),
            edgePt(s.a, x1, 0.06),
            edgePt(s.b, x1, 0.06),
            edgePt(s.b, x0, 0.06),
            white ? '#ffffff' : '#111827',
          ),
        );
      }
    }
  }

  // Painted starting grid U-boxes right behind the Start/Finish line
  for (const slot of track.gridSlots) {
    const sFront = sampleTrackAtS(track, slot.s + 3.6);
    const sBack = sampleTrackAtS(track, slot.s - 3.6);
    const boxW = 2.6;
    const thick = 0.42;
    const lat = slot.latOffset;
    const p = (sObj, off) => ({ x: sObj.x + sObj.rx * off, y: sObj.y + 0.05, z: sObj.z + sObj.rz * off });
    // Front bar
    fillScreenPoly(
      ctx,
      proj.drawWorldQuad(
        p(sFront, lat - boxW),
        p(sFront, lat + boxW),
        p(sampleTrackAtS(track, slot.s + 3.0), lat + boxW),
        p(sampleTrackAtS(track, slot.s + 3.0), lat - boxW),
        'rgba(255,255,255,0.92)',
      ),
    );
    // Left & right side bars
    fillScreenPoly(
      ctx,
      proj.drawWorldQuad(
        p(sFront, lat - boxW),
        p(sFront, lat - boxW + thick),
        p(sBack, lat - boxW + thick),
        p(sBack, lat - boxW),
        'rgba(255,255,255,0.85)',
      ),
    );
    fillScreenPoly(
      ctx,
      proj.drawWorldQuad(
        p(sFront, lat + boxW - thick),
        p(sFront, lat + boxW),
        p(sBack, lat + boxW),
        p(sBack, lat + boxW - thick),
        'rgba(255,255,255,0.85)',
      ),
    );
  }

  // Main track boost pads
  for (const pad of track.boostPads) {
    drawBoostPadQuad(ctx, proj, pad, time);
  }

  // Road skid marks from drifting karts
  for (const mark of skidMarks) {
    const sp = proj.projectWorld(mark.x, mark.y, mark.z);
    if (!sp || sp.z > 180) continue;
    const rad = Math.max(1.2, sp.scale * 0.42);
    ctx.fillStyle = `rgba(18, 22, 30, ${0.42 * (mark.life / mark.maxLife)})`;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, rad, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBoostPadQuad(ctx, proj, pad, time) {
  const fx = Math.sin(pad.heading);
  const fz = Math.cos(pad.heading);
  const rx = fz;
  const rz = -fx;
  const hw = pad.width * 0.5;
  const hl = pad.length * 0.5;
  const pt = (f, r) => ({
    x: pad.x + fx * f + rx * r,
    y: pad.y + 0.06,
    z: pad.z + fz * f + rz * r,
  });

  // Base glowing strip
  fillScreenPoly(
    ctx,
    proj.drawWorldQuad(pt(-hl, -hw), pt(-hl, hw), pt(hl, hw), pt(hl, -hw), '#0f172a', '#38bdf8', 2),
  );

  // 3 animated glowing forward chevrons
  const pulse = (time * 3.5) % 1;
  for (let c = 0; c < 3; c += 1) {
    const t = -0.65 + c * 0.62 + pulse * 0.18;
    const fBase = t * hl;
    const fTip = (t + 0.34) * hl;
    const color = c === 2 ? '#fef08a' : c === 1 ? '#38bdf8' : '#22d3ee';
    fillScreenPoly(
      ctx,
      proj.drawWorldQuad(pt(fBase, -hw * 0.72), pt(fTip, 0), pt(fBase, hw * 0.72), pt(fBase + 1.2, 0), color),
    );
  }
}

function drawStartFinishGantry(ctx, proj, track, countdown, mode, time) {
  const pt = track.samples[0];
  const halfSpan = track.halfWidth + 2.6;
  const leftBase = { x: pt.x - pt.rx * halfSpan, y: pt.y, z: pt.z - pt.rz * halfSpan };
  const rightBase = { x: pt.x + pt.rx * halfSpan, y: pt.y, z: pt.z + pt.rz * halfSpan };

  const archH = 10.8;
  const lb = proj.projectWorld(leftBase.x, leftBase.y, leftBase.z);
  const rb = proj.projectWorld(rightBase.x, rightBase.y, rightBase.z);
  const lt = proj.projectWorld(leftBase.x, leftBase.y + archH, leftBase.z);
  const rt = proj.projectWorld(rightBase.x, rightBase.y + archH, rightBase.z);
  if (!lb || !rb || !lt || !rt) return;

  const postW = Math.max(4, lb.scale * 1.45);
  const postWR = Math.max(4, rb.scale * 1.45);

  // Left and right steel truss pillars with red/white racing stripes
  for (const [b, t, pw] of [
    [lb, lt, postW],
    [rb, rt, postWR],
  ]) {
    ctx.fillStyle = '#f1f5f9';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = Math.max(1.5, b.scale * 0.16);
    ctx.beginPath();
    ctx.moveTo(b.x - pw * 0.5, b.y);
    ctx.lineTo(b.x + pw * 0.5, b.y);
    ctx.lineTo(t.x + pw * 0.45, t.y);
    ctx.lineTo(t.x - pw * 0.45, t.y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Red racing band on each pillar
    const midY = b.y + (t.y - b.y) * 0.45;
    ctx.fillStyle = '#e84438';
    ctx.fillRect(b.x - pw * 0.45, midY - pw * 0.55, pw * 0.9, pw * 1.1);
  }

  // Overhead banner board with checkered border trim
  const bannerH = Math.max(16, ((lt.scale + rt.scale) * 0.5) * 3.4);
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.moveTo(lt.x - postW * 0.6, lt.y - bannerH * 0.5);
  ctx.lineTo(rt.x + postWR * 0.6, rt.y - bannerH * 0.5);
  ctx.lineTo(rt.x + postWR * 0.6, rt.y + bannerH * 0.5);
  ctx.lineTo(lt.x - postW * 0.6, lt.y + bannerH * 0.5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = Math.max(2, lt.scale * 0.2);
  ctx.stroke();

  const midX = (lt.x + rt.x) * 0.5;
  const midY = (lt.y + rt.y) * 0.5;
  const span = Math.hypot(rt.x - lt.x, rt.y - lt.y);
  if (span > 45) {
    const angle = Math.atan2(rt.y - lt.y, rt.x - lt.x);
    ctx.save();
    ctx.translate(midX, midY);
    ctx.rotate(angle);

    // Checkered squares on left & right ends of overhead gantry
    const sq = Math.max(4, bannerH * 0.24);
    for (const endSign of [-1, 1]) {
      const startX = endSign * (span * 0.5 - sq * 3.2);
      for (let r = 0; r < 4; r += 1) {
        for (let c = 0; c < 3; c += 1) {
          ctx.fillStyle = (r + c) % 2 === 0 ? '#ffffff' : '#111827';
          ctx.fillRect(startX + (endSign < 0 ? c * sq : -c * sq - sq), -bannerH * 0.48 + r * sq, sq, sq);
        }
      }
    }

    ctx.fillStyle = mode === 'finish' ? '#fde047' : '#ffffff';
    ctx.font = `900 ${Math.max(12, Math.min(34, bannerH * 0.56))}px system-ui, -apple-system, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(mode === 'finish' ? 'FINISH LINE' : 'SUNSPIRE GP', 0, 0);

    // 3 live starting-grid signal lamps mounted cleanly beneath the banner
    const lampR = Math.max(4, Math.min(11, bannerH * 0.22));
    const lampY = bannerH * 0.78;
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-lampR * 4.7, lampY - lampR * 1.45, lampR * 9.4, lampR * 2.9, lampR);
    ctx.fill();
    ctx.stroke();

    for (let i = 0; i < 3; i += 1) {
      const lx = (i - 1) * lampR * 3.0;
      let lampColor = '#334155';
      if (mode === 'grid') {
        if (countdown <= 0) lampColor = '#22c55e';
        else if (countdown <= 3 - i) lampColor = '#ef4444';
      } else if (mode === 'race' || mode === 'finish') {
        lampColor = '#22c55e';
      }
      ctx.fillStyle = lampColor;
      ctx.beginPath();
      ctx.arc(lx, lampY, lampR, 0, Math.PI * 2);
      ctx.fill();
      if (lampColor !== '#334155') {
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.beginPath();
        ctx.arc(lx - lampR * 0.3, lampY - lampR * 0.3, lampR * 0.32, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Fluttering checkered flags atop both gantry corners
    const wave = Math.sin(time * 7) * 3;
    for (const endSign of [-1, 1]) {
      const fx = endSign * (span * 0.5 + postW * 0.2);
      const fy = -bannerH * 0.5;
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.lineTo(fx, fy - bannerH * 0.85);
      ctx.stroke();
      const fw = bannerH * 0.62;
      const fh = bannerH * 0.42;
      for (let r = 0; r < 2; r += 1) {
        for (let c = 0; c < 3; c += 1) {
          ctx.fillStyle = (r + c) % 2 === 0 ? '#ffffff' : '#111827';
          ctx.fillRect(fx + endSign * (c * (fw / 3)) + (endSign < 0 ? -fw / 3 : 0), fy - bannerH * 0.85 + r * (fh / 2) + (c === 2 ? wave * 0.4 : 0), fw / 3, fh / 2);
        }
      }
    }
    ctx.restore();
  }
}

function drawScenicProp(ctx, proj, prop, time) {
  const sp = proj.projectWorld(prop.x, prop.y, prop.z);
  if (!sp || sp.z > MAX_DRAW_DIST) return;
  const s = sp.scale * prop.scale;
  if (s < 0.8) return;

  ctx.save();
  ctx.translate(sp.x, sp.y);

  if (prop.kind === 'pine' || prop.kind === 'cypress') {
    // Contact shadow
    ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 2.6, s * 0.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Trunk
    ctx.fillStyle = '#6b4226';
    ctx.fillRect(-s * 0.45, -s * 2.6, s * 0.9, s * 2.6);

    // Layered sunlit canopy
    const narrow = prop.kind === 'cypress';
    ctx.fillStyle = narrow ? '#1f6f4a' : '#257d47';
    ctx.strokeStyle = '#13422a';
    ctx.lineWidth = Math.max(1, s * 0.14);
    for (let layer = 0; layer < 3; layer += 1) {
      const w = (narrow ? 2.1 : 3.6) * (1 - layer * 0.22) * s;
      const base = -s * (2.1 + layer * 2.1);
      const top = base - s * (narrow ? 3.8 : 3.2);
      ctx.beginPath();
      ctx.moveTo(0, top);
      ctx.lineTo(w, base);
      ctx.lineTo(-w, base);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  } else if (prop.kind === 'lighthouse') {
    const h = s * 24;
    const wBot = s * 3.8;
    const wTop = s * 2.3;
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = Math.max(1.5, s * 0.18);
    ctx.beginPath();
    ctx.moveTo(-wBot, 0);
    ctx.lineTo(wBot, 0);
    ctx.lineTo(wTop, -h);
    ctx.lineTo(-wTop, -h);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Red lighthouse stripes
    ctx.fillStyle = '#e84438';
    for (let stripe = 0; stripe < 2; stripe += 1) {
      const y0 = -h * (0.25 + stripe * 0.38);
      const y1 = y0 - h * 0.18;
      const rw = wBot * (1 - (0.25 + stripe * 0.38) * 0.38);
      ctx.fillRect(-rw, y1, rw * 2, y0 - y1);
    }
    // Glowing beacon dome
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(0, -h - s * 1.4, s * 2.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e84438';
    ctx.beginPath();
    ctx.moveTo(-wTop * 1.2, -h - s * 2.4);
    ctx.lineTo(wTop * 1.2, -h - s * 2.4);
    ctx.lineTo(0, -h - s * 5.2);
    ctx.closePath();
    ctx.fill();
  } else if (prop.kind === 'windmill') {
    const h = s * 19;
    ctx.fillStyle = '#f8f5ec';
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = Math.max(1.5, s * 0.16);
    ctx.beginPath();
    ctx.moveTo(-s * 4.0, 0);
    ctx.lineTo(s * 4.0, 0);
    ctx.lineTo(s * 2.4, -h);
    ctx.lineTo(-s * 2.4, -h);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Rotating sails
    ctx.save();
    ctx.translate(0, -h * 0.85);
    ctx.rotate(time * 0.8);
    ctx.strokeStyle = '#7c4a21';
    ctx.fillStyle = '#fde68a';
    ctx.lineWidth = Math.max(1.5, s * 0.25);
    for (let blade = 0; blade < 4; blade += 1) {
      ctx.rotate(Math.PI * 0.5);
      ctx.fillRect(0, -s * 0.6, s * 8.5, s * 1.5);
      ctx.strokeRect(0, -s * 0.6, s * 8.5, s * 1.5);
    }
    ctx.restore();
  } else if (prop.kind === 'mesa-rock' || prop.kind === 'mesa-spire') {
    const mult = prop.kind === 'mesa-spire' ? 2.4 : 1.0;
    ctx.fillStyle = '#a8472a';
    ctx.strokeStyle = '#5c2112';
    ctx.lineWidth = Math.max(1.2, s * 0.14);
    ctx.beginPath();
    ctx.moveTo(-s * 4.6 * mult, 0);
    ctx.lineTo(-s * 3.1 * mult, -s * 7.8 * mult);
    ctx.lineTo(s * 2.8 * mult, -s * 8.4 * mult);
    ctx.lineTo(s * 4.8 * mult, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (prop.kind === 'grandstand') {
    const w = s * 12;
    const h = s * 7.5;
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = Math.max(1.2, s * 0.14);
    ctx.fillRect(-w * 0.5, -h, w, h);
    ctx.strokeRect(-w * 0.5, -h, w, h);
    // Canopy awning
    ctx.fillStyle = '#e84438';
    ctx.fillRect(-w * 0.55, -h - s * 1.5, w * 1.1, s * 1.8);
    // Colorful spectator crowd rows
    const colors = ['#ffd43b', '#38bdf8', '#fb7185', '#4ade80', '#ffffff'];
    for (let r = 0; r < 3; r += 1) {
      for (let c = 0; c < 8; c += 1) {
        ctx.fillStyle = colors[(r * 3 + c) % colors.length];
        ctx.beginPath();
        ctx.arc(-w * 0.42 + (c / 7) * w * 0.84, -h * (0.24 + r * 0.25), Math.max(1.2, s * 0.45), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (prop.kind === 'chevron-board') {
    const bw = s * 3.4;
    const bh = s * 2.1;
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(-s * 0.22, -bh - s * 1.2, s * 0.44, bh + s * 1.2);
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = Math.max(1, s * 0.12);
    ctx.fillRect(-bw * 0.5, -bh - s * 1.1, bw, bh);
    ctx.strokeRect(-bw * 0.5, -bh - s * 1.1, bw, bh);
    // Bold yellow directional chevron
    const dir = prop.turnDir || 1;
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.moveTo(-bw * 0.28 * dir, -bh * 0.85 - s * 1.1);
    ctx.lineTo(bw * 0.28 * dir, -bh * 0.5 - s * 1.1);
    ctx.lineTo(-bw * 0.28 * dir, -bh * 0.15 - s * 1.1);
    ctx.lineTo(-bw * 0.02 * dir, -bh * 0.5 - s * 1.1);
    ctx.closePath();
    ctx.fill();
  } else if (prop.kind === 'banner') {
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(-s * 0.25, -s * 7.5, s * 0.5, s * 7.5);
    ctx.fillStyle = '#1c7ed6';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(1, s * 0.12);
    ctx.fillRect(0, -s * 7.3, s * 4.6, s * 2.3);
    ctx.strokeRect(0, -s * 7.3, s * 4.6, s * 2.3);
  } else if (prop.kind === 'balloon') {
    const bob = Math.sin(time * 1.4 + prop.segIndex) * s * 1.2;
    const palette = ['#ef4444', '#f59e0b', '#3b82f6', '#10b981'];
    ctx.fillStyle = palette[prop.colorIndex % palette.length];
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(1, s * 0.15);
    ctx.beginPath();
    ctx.arc(0, bob - s * 4.8, s * 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#92400e';
    ctx.fillRect(-s * 1.1, bob + s * 0.2, s * 2.2, s * 1.6);
  }

  ctx.restore();
}

function drawItemPod(ctx, proj, pod) {
  if (!pod.active) return;
  const bob = Math.sin(pod.phase) * 0.45;
  const sp = proj.projectWorld(pod.x, pod.y + bob, pod.z);
  const ground = proj.projectWorld(pod.x, pod.y - 1.75, pod.z);
  if (!sp || sp.z > 240) return;

  const r = Math.max(4, sp.scale * 1.45);
  // Ground glow halo so pods read clearly on the road
  if (ground) {
    ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.beginPath();
    ctx.ellipse(ground.x, ground.y, r * 1.15, r * 0.38, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.save();
  ctx.translate(sp.x, sp.y);
  ctx.rotate(Math.sin(pod.phase * 0.7) * 0.22);

  // Outer crystal glow
  const glow = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 1.55);
  glow.addColorStop(0, 'rgba(254, 240, 138, 0.95)');
  glow.addColorStop(0.55, 'rgba(34, 211, 238, 0.65)');
  glow.addColorStop(1, 'rgba(34, 211, 238, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.55, 0, Math.PI * 2);
  ctx.fill();

  // Faceted hexagonal crystal pod
  ctx.fillStyle = '#0ea5e9';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = Math.max(1.5, r * 0.14);
  ctx.beginPath();
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2 - Math.PI / 6;
    const vx = Math.cos(a) * r;
    const vy = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(vx, vy);
    else ctx.lineTo(vx, vy);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Bold golden question emblem
  ctx.fillStyle = '#fef08a';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = Math.max(1.2, r * 0.14);
  ctx.font = `900 ${Math.max(10, r * 1.25)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeText('?', 0, r * 0.06);
  ctx.fillText('?', 0, r * 0.06);
  ctx.restore();
}

function drawSeekerPulse(ctx, proj, p) {
  const sp = proj.projectWorld(p.x, p.y, p.z);
  const gp = proj.projectWorld(p.x, p.y - 1.0, p.z);
  if (!sp || sp.z > 240) return;
  const r = Math.max(5, sp.scale * 1.45);

  if (gp) {
    ctx.fillStyle = 'rgba(34, 211, 238, 0.42)';
    ctx.beginPath();
    ctx.ellipse(gp.x, gp.y, r * 1.5, r * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.save();
  ctx.translate(sp.x, sp.y);
  // Outer pulsing electric ring
  ctx.strokeStyle = '#cffafe';
  ctx.lineWidth = Math.max(2, r * 0.24);
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 1.45, r * 0.65, p.spin, 0, Math.PI * 2);
  ctx.stroke();

  // Glowing cyan energy core
  const grad = ctx.createRadialGradient(-r * 0.2, -r * 0.2, r * 0.1, 0, 0, r);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.45, '#22d3ee');
  grad.addColorStop(1, '#0284c7');
  ctx.fillStyle = grad;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = Math.max(1.4, r * 0.12);
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.92, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawHoneySlick(ctx, proj, hz) {
  const sp = proj.projectWorld(hz.x, hz.y, hz.z);
  if (!sp || sp.z > 220) return;
  const rx = Math.max(6, sp.scale * hz.radius * 0.88);
  const ry = Math.max(2.5, rx * 0.36);

  ctx.save();
  ctx.translate(sp.x, sp.y);
  // High-contrast warning rim so players see it before hitting!
  ctx.fillStyle = '#fef08a';
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = Math.max(1.5, rx * 0.08);
  ctx.beginPath();
  ctx.ellipse(0, 0, rx * 1.12, ry * 1.16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Glossy amber honey core
  ctx.fillStyle = '#d97706';
  ctx.beginPath();
  ctx.ellipse(0, 0, rx * 0.92, ry * 0.92, 0, 0, Math.PI * 2);
  ctx.fill();

  // Specular highlight
  ctx.fillStyle = 'rgba(255, 251, 235, 0.72)';
  ctx.beginPath();
  ctx.ellipse(-rx * 0.25, -ry * 0.22, rx * 0.34, ry * 0.25, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawShockwave(ctx, proj, sw) {
  const sp = proj.projectWorld(sw.x, sw.y, sw.z);
  if (!sp || sp.z > 260) return;
  const alpha = Math.max(0, sw.life / sw.maxLife);
  const rx = sp.scale * sw.radius;
  const ry = rx * 0.35;
  ctx.save();
  ctx.strokeStyle = sw.color;
  ctx.globalAlpha = alpha * 0.85;
  ctx.lineWidth = Math.max(2.5, sp.scale * 0.45);
  ctx.beginPath();
  ctx.ellipse(sp.x, sp.y, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawBollard(ctx, proj, b) {
  if (b.knocked) return;
  const sp = proj.projectWorld(b.x, b.y, b.z);
  if (!sp || sp.z > 220) return;
  const s = sp.scale;
  const w = Math.max(3, s * 0.7);
  const h = Math.max(6, s * 2.2);
  ctx.save();
  ctx.translate(sp.x, sp.y);
  ctx.fillStyle = '#f59e0b';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = Math.max(1, s * 0.1);
  ctx.fillRect(-w * 0.5, -h, w, h);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-w * 0.5, -h * 0.68, w, h * 0.25);
  ctx.strokeRect(-w * 0.5, -h, w, h);
  ctx.restore();
}

function drawKart(ctx, proj, kart, cam, time) {
  const ground = proj.projectWorld(kart.x, kart.y, kart.z);
  const sp = proj.projectWorld(kart.x, kart.y + kart.drift.hopHeight, kart.z);
  if (!sp || sp.z > 260) return;

  const s = sp.scale;
  if (s < 1.2) return;

  // Relative yaw so drifting & 360-degree spin-outs visually rotate the entire kart!
  let relYaw = kart.visualYaw - cam.yaw;
  while (relYaw > Math.PI) relYaw -= Math.PI * 2;
  while (relYaw < -Math.PI) relYaw += Math.PI * 2;
  const turnSin = Math.sin(relYaw);
  const turnCos = Math.cos(relYaw);
  const facingAway = turnCos >= 0;

  // Grounded contact shadow
  if (ground) {
    ctx.fillStyle = 'rgba(10, 15, 28, 0.46)';
    ctx.beginPath();
    ctx.ellipse(ground.x, ground.y + s * 0.15, s * 2.35, s * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.save();
  ctx.translate(sp.x, sp.y);

  // Subtle chassis lean into turns
  const lean = kart.drift.active ? kart.drift.dir * 0.08 : kart.steerAngle * 0.06;
  ctx.rotate(lean);

  const w = s * 2.05;
  const h = s * 1.45;
  const shiftX = turnSin * s * 1.15;

  // 4 chunky dark rubber tires (positioned dynamically by relative yaw)
  const drawWheel = (wx, wy, ww, wh) => {
    ctx.fillStyle = '#141821';
    ctx.strokeStyle = '#020617';
    ctx.lineWidth = Math.max(1.2, s * 0.1);
    ctx.beginPath();
    ctx.roundRect(wx - ww * 0.5, wy - wh * 0.5, ww, wh, Math.max(1.5, s * 0.18));
    ctx.fill();
    ctx.stroke();
    // Metallic rim highlight
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(wx - ww * 0.22, wy - wh * 0.25, ww * 0.44, wh * 0.5);
  };

  // Front wheels (slightly higher/narrower)
  drawWheel(-w * 0.72 + shiftX * 0.85, -h * 0.72, s * 0.72, s * 0.86);
  drawWheel(w * 0.72 + shiftX * 0.85, -h * 0.72, s * 0.72, s * 0.86);
  // Rear fat slick wheels
  drawWheel(-w * 0.9 - shiftX * 0.45, -h * 0.34, s * 0.92, s * 1.02);
  drawWheel(w * 0.9 - shiftX * 0.45, -h * 0.34, s * 0.92, s * 1.02);

  // Main sculpted kart chassis shell
  ctx.fillStyle = kart.colors.body;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = Math.max(1.5, s * 0.14);
  ctx.beginPath();
  ctx.moveTo(-w * 0.88, -h * 0.14);
  ctx.lineTo(-w * 0.76 + shiftX * 0.4, -h * 0.95);
  ctx.lineTo(w * 0.76 + shiftX * 0.4, -h * 0.95);
  ctx.lineTo(w * 0.88, -h * 0.14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Lower side-pod trim
  ctx.fillStyle = kart.colors.trim;
  ctx.fillRect(-w * 0.84, -h * 0.34, w * 1.68, h * 0.26);

  // Contrasting twin racing stripe
  ctx.fillStyle = kart.colors.accent;
  ctx.fillRect(-w * 0.22 + shiftX * 0.2, -h * 0.92, w * 0.16, h * 0.76);
  ctx.fillRect(w * 0.06 + shiftX * 0.2, -h * 0.92, w * 0.16, h * 0.76);

  // Driver torso + glossy helmet
  ctx.fillStyle = kart.colors.trim;
  ctx.beginPath();
  ctx.roundRect(-s * 0.75 + shiftX * 0.18, -h * 1.48, s * 1.5, s * 0.82, s * 0.3);
  ctx.fill();
  ctx.stroke();

  const helmX = shiftX * 0.15;
  const helmY = -h * 1.78;
  const helmR = s * 0.78;
  ctx.fillStyle = kart.colors.helmet;
  ctx.beginPath();
  ctx.arc(helmX, helmY, helmR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Visor (shows prominently when kart spins around to face camera or turns sideways!)
  if (!facingAway || Math.abs(turnSin) > 0.35) {
    const visorOffset = facingAway ? Math.sign(turnSin) * helmR * 0.45 : -turnSin * helmR * 0.42;
    ctx.fillStyle = kart.colors.visor;
    ctx.beginPath();
    ctx.ellipse(helmX + visorOffset, helmY + helmR * 0.05, helmR * 0.56, helmR * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Glossy helmet highlight
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.beginPath();
  ctx.ellipse(helmX - helmR * 0.28, helmY - helmR * 0.32, helmR * 0.26, helmR * 0.16, -0.5, 0, Math.PI * 2);
  ctx.fill();

  // Rear wing spoiler + racing number + twin chrome exhaust pipes (when viewed from rear/side)
  if (facingAway) {
    const wingY = -h * 1.06;
    ctx.fillStyle = kart.colors.body;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = Math.max(1.3, s * 0.12);
    ctx.beginPath();
    ctx.roundRect(-w * 0.82 - shiftX * 0.25, wingY - h * 0.22, w * 1.64, h * 0.36, Math.max(2, s * 0.14));
    ctx.fill();
    ctx.stroke();

    // Crisp racing number on rear wing
    if (s > 7) {
      ctx.fillStyle = kart.colors.accent;
      ctx.font = `900 ${Math.max(8, s * 0.55)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(kart.number, -shiftX * 0.25, wingY - h * 0.03);
    }

    // Twin chrome exhausts + blazing boost flame cones!
    for (const pipeSide of [-0.52, 0.52]) {
      const px = pipeSide * w - shiftX * 0.3;
      const py = -h * 0.55;
      ctx.fillStyle = '#cbd5e1';
      ctx.strokeStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(px, py, s * 0.26, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (kart.boost.intensity > 0.15) {
        const flameLen = s * (1.5 + kart.boost.intensity * 2.4 + Math.sin(time * 40 + pipeSide * 10) * 0.35);
        const outerColor =
          kart.boost.source === 'comet'
            ? '#e879f9'
            : kart.boost.source === 'drift'
              ? '#38bdf8'
              : '#fb923c';
        ctx.fillStyle = outerColor;
        ctx.beginPath();
        ctx.moveTo(px - s * 0.34, py);
        ctx.lineTo(px + s * 0.34, py);
        ctx.lineTo(px, py + flameLen);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#fef9c3';
        ctx.beginPath();
        ctx.moveTo(px - s * 0.18, py);
        ctx.lineTo(px + s * 0.18, py);
        ctx.lineTo(px, py + flameLen * 0.62);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  // Active drift spark glow + crisp electric spark rays right behind rear tires!
  if (kart.drift.active && kart.drift.tier > 0) {
    const tierInfo = getDriftTierInfo(kart.drift.tier);
    const glowR = s * (0.46 + kart.drift.tier * 0.16);
    for (const side of [-0.96, 0.96]) {
      const sx = side * w;
      const sy = -h * 0.18;
      const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, glowR);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.5, tierInfo.color);
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sx, sy, glowR, 0, Math.PI * 2);
      ctx.fill();

      // Sharp radiating electric spark spikes fanning outward
      ctx.strokeStyle = tierInfo.color;
      ctx.lineWidth = Math.max(2, s * 0.14);
      ctx.lineCap = 'round';
      for (let ray = 0; ray < 5; ray += 1) {
        const a = (side > 0 ? 0.2 : Math.PI - 0.2) + (ray - 2) * 0.32 + Math.sin(time * 32 + ray) * 0.1;
        const len = s * (0.65 + kart.drift.tier * 0.32 + (ray % 2) * 0.25);
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + Math.cos(a) * len, sy + Math.sin(a) * len * 0.7);
        ctx.stroke();
      }
    }
  }

  // Aegis Bubble protective hex shield aura
  if (kart.shieldTimer > 0) {
    ctx.strokeStyle = '#34d399';
    ctx.fillStyle = 'rgba(52, 211, 153, 0.22)';
    ctx.lineWidth = Math.max(2, s * 0.18);
    ctx.beginPath();
    ctx.arc(0, -h * 0.95, s * 2.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Exact single-rotation 360-degree spin-out ring & orbiting dizzy stars!
  if (kart.spinTimer > 0) {
    const spinProg = 1 - kart.spinTimer / kart.spinDuration;
    // Double golden spin motion swirl around chassis
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = Math.max(3, s * 0.26);
    ctx.beginPath();
    ctx.ellipse(0, -h * 0.35, s * (2.8 + spinProg * 0.7), s * 1.0, 0, spinProg * 4, spinProg * 4 + Math.PI * 1.55);
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(2, s * 0.16);
    ctx.beginPath();
    ctx.ellipse(0, -h * 0.65, s * (2.3 + spinProg * 0.5), s * 0.78, 0, spinProg * 4 + Math.PI, spinProg * 4 + Math.PI * 2.4);
    ctx.stroke();

    // 3 bright golden dizzy stars orbiting above the helmet
    for (let st = 0; st < 3; st += 1) {
      const a = spinProg * Math.PI * 6 + (st * Math.PI * 2) / 3;
      const sx = Math.cos(a) * s * 1.65;
      const sy = -h * 2.65 + Math.sin(a) * s * 0.42;
      drawStar(ctx, sx, sy, Math.max(4, s * 0.55), '#fef08a', '#0f172a');
    }
  }

  // Compact racer badge above nearby rival karts
  if (!kart.isPlayer && sp.z > 8 && sp.z < 125 && s > 6) {
    const badgeY = -h * 2.85;
    ctx.font = `800 ${Math.max(10, Math.min(14, s * 0.52))}px system-ui, sans-serif`;
    const label = `${kart.place} ${kart.name.toUpperCase()}`;
    const tw = ctx.measureText(label).width + 12;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.beginPath();
    ctx.roundRect(-tw * 0.5, badgeY - 10, tw, 19, 6);
    ctx.fill();
    ctx.strokeStyle = kart.colors.body;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 0, badgeY);
  }

  ctx.restore();
}

function drawStar(ctx, x, y, r, fill, stroke) {
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const rad = i % 2 === 0 ? r : r * 0.46;
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const vx = x + Math.cos(a) * rad;
    const vy = y + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(vx, vy);
    else ctx.lineTo(vx, vy);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.2;
  ctx.stroke();
}

function drawParticles(ctx, proj, particles) {
  for (const p of particles) {
    const sp = proj.projectWorld(p.x, p.y, p.z);
    if (!sp || sp.z > 200) continue;
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    if (p.kind === 'spark') {
      // Needle-sharp glowing drift spark streak!
      const tail = proj.projectWorld(p.x - p.vx * 0.045, p.y - p.vy * 0.045, p.z - p.vz * 0.045);
      if (tail) {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(2.2, sp.scale * 0.16 * p.size);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(sp.x, sp.y);
        ctx.lineTo(tail.x, tail.y);
        ctx.stroke();
      }
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, Math.max(1.6, sp.scale * 0.11 * p.size), 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'flame') {
      // Sleek luminous boost jet diamond/plume instead of flat circles
      const r = Math.max(2.2, sp.scale * p.size * 0.18 * (0.35 + alpha * 0.65));
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.ellipse(sp.x, sp.y, r * 0.72, r * 1.35, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef9c3';
      ctx.beginPath();
      ctx.ellipse(sp.x, sp.y, r * 0.36, r * 0.7, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const r = Math.max(2.0, sp.scale * p.size * 0.2 * (0.4 + alpha * 0.6));
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawBoostSpeedLines(ctx, width, height, intensity, time) {
  if (intensity < 0.14) return;
  const cx = width * 0.5;
  const cy = height * 0.48;
  ctx.save();
  ctx.strokeStyle = `rgba(254, 249, 195, ${0.42 * intensity})`;
  ctx.lineWidth = 2.4;
  for (let i = 0; i < 22; i += 1) {
    const a = (i / 22) * Math.PI * 2 + Math.sin(time * 9 + i) * 0.03;
    const r0 = Math.min(width, height) * (0.36 + ((i * 19 + Math.floor(time * 24)) % 10) * 0.014);
    const r1 = Math.max(width, height) * 0.76;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.stroke();
  }
  ctx.restore();
}

export function renderWorld(ctx, world, width, height) {
  const { track, shortcuts, karts, itemSystem, particles, skidMarks, cam, time, mode, countdown } = world;

  ctx.save();
  if (cam.shake > 0.01) {
    const mag = cam.shake * 7;
    ctx.translate(Math.sin(time * 65) * mag, Math.cos(time * 52) * mag * 0.7);
  }

  // 1. Sky, sun, clouds, mountains & horizon sea
  drawSkyAndBackdrop(ctx, track, cam, width, height, time);

  const proj = makeProjector(cam, width, height);

  // 2. Ground layer: terrain, shortcuts, track kerbs/asphalt, start/finish strip, grid boxes, boost pads, skid marks
  drawTrackAndShortcuts(ctx, proj, track, shortcuts, skidMarks, time);

  // 3. Road-level Honey Slicks & Shockwaves
  for (const hz of itemSystem.hazards) {
    drawHoneySlick(ctx, proj, hz);
  }
  for (const sw of itemSystem.shockwaves) {
    drawShockwave(ctx, proj, sw);
  }

  // 4. Depth-sorted 3D object queue (props, gantry, bollards, item pods, projectiles, karts, particles)
  const queue = [];

  // Start/finish gantry
  const gantryPt = track.samples[0];
  const gantryCam = proj.toCam(gantryPt.x, gantryPt.y + 4, gantryPt.z);
  if (gantryCam.z > Z_NEAR && gantryCam.z < MAX_DRAW_DIST) {
    queue.push({ depth: gantryCam.z, draw: () => drawStartFinishGantry(ctx, proj, track, countdown, mode, time) });
  }

  // Scenic props
  for (const prop of track.props) {
    const c = proj.toCam(prop.x, prop.y, prop.z);
    if (c.z > Z_NEAR && c.z < MAX_DRAW_DIST) {
      queue.push({ depth: c.z, draw: () => drawScenicProp(ctx, proj, prop, time) });
    }
  }

  // Shortcut breakaway bollards
  for (const sc of shortcuts) {
    for (const b of sc.bollards) {
      if (b.knocked) continue;
      const c = proj.toCam(b.x, b.y, b.z);
      if (c.z > Z_NEAR && c.z < 220) {
        queue.push({ depth: c.z, draw: () => drawBollard(ctx, proj, b) });
      }
    }
  }

  // Floating item pods
  for (const pod of itemSystem.pods) {
    if (!pod.active) continue;
    const c = proj.toCam(pod.x, pod.y, pod.z);
    if (c.z > Z_NEAR && c.z < 240) {
      queue.push({ depth: c.z, draw: () => drawItemPod(ctx, proj, pod) });
    }
  }

  // Seeker Pulse projectiles
  for (const p of itemSystem.projectiles) {
    const c = proj.toCam(p.x, p.y, p.z);
    if (c.z > Z_NEAR && c.z < 240) {
      queue.push({ depth: c.z, draw: () => drawSeekerPulse(ctx, proj, p) });
    }
  }

  // All 6 karts
  for (const kart of karts) {
    const c = proj.toCam(kart.x, kart.y, kart.z);
    if (c.z > Z_NEAR && c.z < 260) {
      queue.push({ depth: c.z, draw: () => drawKart(ctx, proj, kart, cam, time) });
    }
  }

  queue.sort((a, b) => b.depth - a.depth);
  for (const item of queue) item.draw();

  // 5. Particles (sparks, exhaust flames, pulse trails)
  drawParticles(ctx, proj, particles);

  // 6. Screen-edge boost speed lines
  const player = karts.find((k) => k.isPlayer);
  if (player) {
    drawBoostSpeedLines(ctx, width, height, player.boost.intensity, time);
  }

  ctx.restore();
}
