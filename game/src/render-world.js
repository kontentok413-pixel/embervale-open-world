/* World renderer: cached rich biome terrain, water, roads, bridges, buildings, and landmarks. */
(function (global) {
  'use strict';

  const EV = global.EV = global.EV || {};

  function hexToRgb(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  // Bake a richly shaded biome backdrop once (960x540 = 8px world resolution) for crisp smooth transitions
  function createTerrainBackdrop() {
    const wd = EV.world;
    const tw = 960;
    const th = 540;
    const canvas = document.createElement('canvas');
    canvas.width = tw;
    canvas.height = th;
    const ctx = canvas.getContext('2d');
    const img = ctx.createImageData(tw, th);
    const d = img.data;

    const pal = {
      forest: [hexToRgb('#164f3b'), hexToRgb('#247052')],
      meadow: [hexToRgb('#3f9640'), hexToRgb('#67c252')],
      river: [hexToRgb('#1882cc'), hexToRgb('#3eb5f0')],
      wheat: [hexToRgb('#d7991f'), hexToRgb('#f4c842')],
      highlands: [hexToRgb('#545e6e'), hexToRgb('#808b9d')],
      coast: [hexToRgb('#e2ba64'), hexToRgb('#f5dc99')],
      ocean: [hexToRgb('#0a6584'), hexToRgb('#1ca9bf')],
    };
    const snowRgb = hexToRgb('#eaf3fb');
    const bankRgb = hexToRgb('#c8a968');
    const foamRgb = hexToRgb('#d9f9ff');

    for (let py = 0; py < th; py++) {
      const wy = (py + 0.5) * (wd.H / th);
      for (let px = 0; px < tw; px++) {
        const wx = (px + 0.5) * (wd.W / tw);
        const idx = (py * tw + px) * 4;
        const n1 = wd.fbmNoise(wx * 0.0028, wy * 0.0028);
        const n2 = wd.valueNoise(wx * 0.014, wy * 0.014);
        const sea = wd.getCoastSignedDist(wx, wy);
        const rv = wd.getRiverDist(wx, wy);
        const riverEdge = wd.RIVER_HALF_W + (wd.valueNoise(wx * 0.006, wy * 0.006) - 0.5) * 28;
        let r, g, b;

        if (sea < -30) {
          const depth = wd.clamp((-sea - 30) / 340, 0, 1);
          const wave = Math.sin(wx * 0.018 + wy * 0.016 + n1 * 4) * 0.5 + 0.5;
          r = wd.lerp(pal.ocean[1][0], pal.ocean[0][0], depth) + wave * 8;
          g = wd.lerp(pal.ocean[1][1], pal.ocean[0][1], depth) + wave * 12;
          b = wd.lerp(pal.ocean[1][2], pal.ocean[0][2], depth) + wave * 14;
          if (sea > -68) {
            const ft = 1 - wd.clamp((-sea - 30) / 38, 0, 1);
            r = wd.lerp(r, foamRgb[0], ft * 0.7);
            g = wd.lerp(g, foamRgb[1], ft * 0.7);
            b = wd.lerp(b, foamRgb[2], ft * 0.7);
          }
        } else if (rv.dist < riverEdge + 26 && sea > -20) {
          if (rv.dist < riverEdge) {
            const depth = 1 - wd.clamp(rv.dist / riverEdge, 0, 1);
            r = wd.lerp(pal.river[1][0], pal.river[0][0], depth * 0.75);
            g = wd.lerp(pal.river[1][1], pal.river[0][1], depth * 0.65);
            b = wd.lerp(pal.river[1][2], pal.river[0][2], depth * 0.5);
          } else {
            const bt = wd.clamp((rv.dist - riverEdge) / 26, 0, 1);
            r = wd.lerp(bankRgb[0], pal.meadow[0][0], bt * 0.6);
            g = wd.lerp(bankRgb[1], pal.meadow[0][1], bt * 0.6);
            b = wd.lerp(bankRgb[2], pal.meadow[0][2], bt * 0.6);
          }
        } else {
          const biome = wd.getBiome(wx, wy);
          const pair = pal[biome] || pal.meadow;
          const mix = wd.clamp(n1 * 0.72 + n2 * 0.28, 0, 1);
          r = wd.lerp(pair[0][0], pair[1][0], mix);
          g = wd.lerp(pair[0][1], pair[1][1], mix);
          b = wd.lerp(pair[0][2], pair[1][2], mix);

          // Furrowed wheat row stripes across Amber Wheatlands
          if (biome === 'wheat') {
            const furrow = Math.sin(wy * 0.14 + Math.sin(wx * 0.015) * 0.8) * 0.5 + 0.5;
            r = r - 12 + furrow * 24;
            g = g - 14 + furrow * 22;
            b = b - 4 + furrow * 8;
          } else if (biome === 'highlands') {
            const ridge = Math.hypot((wx - 5620) * 0.85, (wy - 1080) * 1.15);
            const snowAmt = wd.clamp((540 - ridge + n1 * 180) / 260, 0, 0.85);
            r = wd.lerp(r, snowRgb[0], snowAmt);
            g = wd.lerp(g, snowRgb[1], snowAmt);
            b = wd.lerp(b, snowRgb[2], snowAmt);
          } else if (biome === 'meadow' && sea < 260) {
            const st = 1 - wd.clamp((sea - 185) / 75, 0, 1);
            r = wd.lerp(r, pal.coast[0][0], st * 0.4);
            g = wd.lerp(g, pal.coast[0][1], st * 0.4);
            b = wd.lerp(b, pal.coast[0][2], st * 0.4);
          }
        }

        // Subtle grain for painted richness
        const gr = (wd.hash2D(px, py) - 0.5) * 12;
        d[idx] = wd.clamp(r + gr, 0, 255);
        d[idx + 1] = wd.clamp(g + gr, 0, 255);
        d[idx + 2] = wd.clamp(b + gr, 0, 255);
        d[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return canvas;
  }

  function tracePolyline(ctx, pts, scaleX, scaleY) {
    if (!pts.length) return;
    ctx.beginPath();
    ctx.moveTo(pts[0].x * scaleX, pts[0].y * scaleY);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i].x * scaleX, pts[i].y * scaleY);
    }
  }

  function drawWaterAndCoast(ctx, cam, time) {
    const wd = EV.world;
    // Animated river sparkles and flow streaks
    ctx.save();
    ctx.lineCap = 'round';
    if (cam.maxX > 2700 && cam.minX < 3980) {
      for (let i = 0; i < wd.RIVER_POINTS.length - 1; i++) {
        const a = wd.RIVER_POINTS[i];
        const b = wd.RIVER_POINTS[i + 1];
        if (Math.max(a.y, b.y) < cam.minY - 120 || Math.min(a.y, b.y) > cam.maxY + 120) continue;
        // Soft inner flow channel
        ctx.strokeStyle = 'rgba(130, 228, 255, 0.22)';
        ctx.lineWidth = 44;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();

        // Moving white-blue current dashes
        ctx.strokeStyle = 'rgba(224, 249, 255, 0.42)';
        ctx.lineWidth = 4;
        ctx.setLineDash([28, 48]);
        ctx.lineDashOffset = -time * 58;
        ctx.beginPath();
        ctx.moveTo(a.x - 22, a.y);
        ctx.lineTo(b.x - 22, b.y);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(210, 246, 255, 0.34)';
        ctx.lineDashOffset = -time * 42 + 26;
        ctx.beginPath();
        ctx.moveTo(a.x + 28, a.y);
        ctx.lineTo(b.x + 28, b.y);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      // Sparkling glints
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      for (let y = Math.floor(cam.minY / 90) * 90; y < cam.maxY + 90; y += 90) {
        if (y < 0 || y > wd.H) continue;
        const rv = wd.getRiverDist(3100, y);
        const phase = Math.sin(time * 3.4 + y * 0.08);
        if (phase > 0.25) {
          const sx = rv.x + Math.sin(y * 0.041) * 46;
          const sr = 2.5 + phase * 3.5;
          ctx.beginPath();
          ctx.arc(sx, y, sr, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Animated Suncrest shoreline surf foam
    if (cam.maxX > 3300 && cam.maxY > 2350) {
      for (let band = 0; band < 2; band++) {
        const shift = Math.sin(time * 1.8 + band * 1.9) * 14 + band * 26;
        ctx.strokeStyle = band === 0 ? 'rgba(240, 253, 255, 0.72)' : 'rgba(182, 242, 250, 0.38)';
        ctx.lineWidth = band === 0 ? 11 : 7;
        ctx.beginPath();
        let started = false;
        for (let x = Math.max(3300, Math.floor(cam.minX / 80) * 80); x <= Math.min(wd.W + 80, cam.maxX + 80); x += 80) {
          const cy = wd.coastYAtX(x) + 32 + shift;
          if (!started) {
            ctx.moveTo(x, cy);
            started = true;
          } else {
            ctx.lineTo(x, cy);
          }
        }
        if (started) ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawRoads(ctx) {
    const wd = EV.world;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const passes = [
      { w: wd.ROAD_HALF_W * 2 + 18, color: 'rgba(66, 52, 34, 0.38)' },
      { w: wd.ROAD_HALF_W * 2 + 6, color: '#9f8760' },
      { w: wd.ROAD_HALF_W * 2 - 4, color: '#d8be8f' },
      { w: wd.ROAD_HALF_W * 2 - 22, color: '#e6d2a9' },
    ];
    for (let p = 0; p < passes.length; p++) {
      ctx.strokeStyle = passes[p].color;
      ctx.lineWidth = passes[p].w;
      for (let r = 0; r < wd.ROADS.length; r++) {
        const pts = wd.ROADS[r].pts;
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
        ctx.stroke();
      }
    }
    // Center cobblestone seam hint
    ctx.strokeStyle = 'rgba(130, 106, 70, 0.25)';
    ctx.lineWidth = 3;
    ctx.setLineDash([18, 22]);
    for (let r = 0; r < wd.ROADS.length; r++) {
      const pts = wd.ROADS[r].pts;
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.restore();
  }

  function drawGroundDetails(ctx, worldProps, cam, detailBuf) {
    worldProps.queryGrid(worldProps.groundDetails, cam.minX - 24, cam.minY - 24, cam.maxX + 24, cam.maxY + 24, detailBuf);
    for (let i = 0; i < detailBuf.length; i++) {
      const d = detailBuf[i];
      if (d.kind === 'tuft') {
        ctx.strokeStyle = d.color;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(d.x - 4 * d.s, d.y + 2);
        ctx.lineTo(d.x - 6 * d.s, d.y - 6 * d.s);
        ctx.moveTo(d.x, d.y + 2);
        ctx.lineTo(d.x + 1, d.y - 8 * d.s);
        ctx.moveTo(d.x + 4 * d.s, d.y + 2);
        ctx.lineTo(d.x + 7 * d.s, d.y - 5 * d.s);
        ctx.stroke();
      } else if (d.kind === 'flower') {
        ctx.fillStyle = d.color;
        for (let k = 0; k < 3; k++) {
          const ox = Math.cos(d.a + k * 2.1) * 5 * d.s;
          const oy = Math.sin(d.a + k * 2.1) * 4 * d.s;
          ctx.beginPath();
          ctx.arc(d.x + ox, d.y + oy, 3.1 * d.s, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#f3a62c';
        ctx.beginPath();
        ctx.arc(d.x, d.y, 1.8 * d.s, 0, Math.PI * 2);
        ctx.fill();
      } else if (d.kind === 'wheat') {
        ctx.strokeStyle = d.color;
        ctx.lineWidth = 2.4;
        for (let k = -1; k <= 1; k++) {
          ctx.beginPath();
          ctx.moveTo(d.x + k * 5, d.y + 6);
          ctx.quadraticCurveTo(d.x + k * 5 + 3, d.y - 2, d.x + k * 5 + 6, d.y - 8 * d.s);
          ctx.stroke();
        }
      } else if (d.kind === 'fern') {
        ctx.fillStyle = d.color;
        ctx.beginPath();
        ctx.ellipse(d.x, d.y, 8 * d.s, 4 * d.s, d.a, 0, Math.PI * 2);
        ctx.fill();
      } else if (d.kind === 'snow_patch') {
        ctx.fillStyle = 'rgba(235, 245, 255, 0.72)';
        ctx.beginPath();
        ctx.ellipse(d.x, d.y, 13 * d.s, 7 * d.s, d.a, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = d.color;
        ctx.beginPath();
        ctx.arc(d.x, d.y, 3.2 * d.s, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawLilyPads(ctx, worldProps, cam) {
    for (let i = 0; i < worldProps.lilyPads.length; i++) {
      const lp = worldProps.lilyPads[i];
      if (lp.x < cam.minX - 24 || lp.x > cam.maxX + 24 || lp.y < cam.minY - 24 || lp.y > cam.maxY + 24) continue;
      ctx.save();
      ctx.translate(lp.x, lp.y);
      ctx.rotate(lp.a);
      ctx.fillStyle = '#2d9e59';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, lp.r, 0.25, Math.PI * 2 - 0.25);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#1f703f';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      if (lp.flower) {
        ctx.fillStyle = '#ffd6e6';
        ctx.beginPath();
        ctx.arc(lp.r * 0.2, 0, 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffe05a';
        ctx.beginPath();
        ctx.arc(lp.r * 0.2, 0, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawHearthbrookPlaza(ctx, time) {
    const cx = 2220, cy = 2140;
    ctx.save();
    // Outer stone curb & inlaid plaza circle
    ctx.fillStyle = 'rgba(40, 34, 24, 0.28)';
    ctx.beginPath();
    ctx.arc(cx + 8, cy + 10, 212, 0, Math.PI * 2);
    ctx.fill();

    const grad = ctx.createRadialGradient(cx, cy, 40, cx, cy, 208);
    grad.addColorStop(0, '#efe1c1');
    grad.addColorStop(0.75, '#d5bf96');
    grad.addColorStop(1, '#aa926a');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, 208, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#8b734f';
    ctx.lineWidth = 5;
    ctx.stroke();

    // Concentric flagstone rings and radial joints
    ctx.strokeStyle = 'rgba(112, 92, 62, 0.36)';
    ctx.lineWidth = 2;
    [98, 148, 186].forEach(function (r) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    });
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 64, cy + Math.sin(a) * 64);
      ctx.lineTo(cx + Math.cos(a) * 204, cy + Math.sin(a) * 204);
      ctx.stroke();
    }

    // Tiered stone fountain with animated sparkling water
    ctx.fillStyle = 'rgba(18, 28, 36, 0.36)';
    ctx.beginPath();
    ctx.arc(cx + 12, cy + 14, 62, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#9aa0a6';
    ctx.beginPath();
    ctx.arc(cx, cy, 60, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#dce0e3';
    ctx.lineWidth = 4;
    ctx.stroke();

    const wgrad = ctx.createRadialGradient(cx - 10, cy - 10, 6, cx, cy, 48);
    wgrad.addColorStop(0, '#72e6ff');
    wgrad.addColorStop(0.6, '#1c9cd9');
    wgrad.addColorStop(1, '#125c8f');
    ctx.fillStyle = wgrad;
    ctx.beginPath();
    ctx.arc(cx, cy, 49, 0, Math.PI * 2);
    ctx.fill();

    // Water ripples
    for (let i = 0; i < 3; i++) {
      const rp = ((time * 0.7 + i * 0.33) % 1);
      ctx.strokeStyle = 'rgba(225, 251, 255, ' + (1 - rp) * 0.7 + ')';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, 12 + rp * 34, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Center bronze lantern pedestal
    ctx.fillStyle = '#b9bcc0';
    ctx.beginPath();
    ctx.arc(cx, cy, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffbe44';
    ctx.beginPath();
    ctx.arc(cx, cy, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff9d6';
    ctx.beginPath();
    ctx.arc(cx, cy, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawBuilding(ctx, b, duskAmt, time) {
    const wallH = 26;
    ctx.save();
    // Long golden-hour cast shadow
    ctx.fillStyle = 'rgba(18, 25, 36, 0.36)';
    ctx.beginPath();
    ctx.moveTo(b.x + b.w, b.y + 8);
    ctx.lineTo(b.x + b.w + 48, b.y + 34);
    ctx.lineTo(b.x + b.w + 48, b.y + b.h + wallH + 22);
    ctx.lineTo(b.x + 28, b.y + b.h + wallH + 22);
    ctx.lineTo(b.x, b.y + b.h + wallH);
    ctx.closePath();
    ctx.fill();

    // Visible timber-framed south wall
    ctx.fillStyle = b.wall;
    ctx.fillRect(b.x, b.y + b.h - 4, b.w, wallH);
    ctx.fillStyle = 'rgba(92, 66, 40, 0.22)';
    ctx.fillRect(b.x, b.y + b.h + wallH - 10, b.w, 6);

    // Timber posts along wall
    ctx.fillStyle = '#6c492e';
    ctx.fillRect(b.x + 2, b.y + b.h - 4, 6, wallH);
    ctx.fillRect(b.x + b.w - 8, b.y + b.h - 4, 6, wallH);

    // Front wooden door
    const dx = b.x + b.w * 0.5 - 11;
    ctx.fillStyle = '#5c381f';
    ctx.fillRect(dx, b.y + b.h + 2, 22, wallH - 6);
    ctx.fillStyle = '#f2c75c';
    ctx.beginPath();
    ctx.arc(dx + 17, b.y + b.h + 14, 2, 0, Math.PI * 2);
    ctx.fill();

    // Glowing cottage windows
    const winGlow = 0.5 + duskAmt * 0.5;
    const winPositions = [b.x + 22, b.x + b.w - 44];
    for (let i = 0; i < winPositions.length; i++) {
      const wx = winPositions[i];
      const wy = b.y + b.h + 3;
      ctx.fillStyle = '#4c3423';
      ctx.fillRect(wx - 2, wy - 2, 24, 15);
      ctx.fillStyle = 'rgba(255, 206, 98, ' + winGlow + ')';
      ctx.fillRect(wx, wy, 20, 11);
      ctx.strokeStyle = '#6b4728';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(wx + 10, wy);
      ctx.lineTo(wx + 10, wy + 11);
      ctx.stroke();
    }

    // Two-slope pitched roof (lit north slope, shaded south slope)
    const midY = b.y + b.h * 0.46;
    ctx.fillStyle = b.roof;
    ctx.beginPath();
    ctx.moveTo(b.x - 8, b.y + 4);
    ctx.lineTo(b.x + b.w + 8, b.y + 4);
    ctx.lineTo(b.x + b.w + 8, midY);
    ctx.lineTo(b.x - 8, midY);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = b.roofDark;
    ctx.beginPath();
    ctx.moveTo(b.x - 8, midY);
    ctx.lineTo(b.x + b.w + 8, midY);
    ctx.lineTo(b.x + b.w + 8, b.y + b.h);
    ctx.lineTo(b.x - 8, b.y + b.h);
    ctx.closePath();
    ctx.fill();

    // Shingle lines
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.22)';
    ctx.lineWidth = 1.5;
    for (let sx = b.x + 8; sx < b.x + b.w; sx += 16) {
      ctx.beginPath();
      ctx.moveTo(sx, b.y + 4);
      ctx.lineTo(sx, b.y + b.h);
      ctx.stroke();
    }
    // Roof ridge beam
    ctx.strokeStyle = '#f2d9b2';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(b.x - 8, midY);
    ctx.lineTo(b.x + b.w + 8, midY);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(30, 18, 12, 0.45)';
    ctx.lineWidth = 2;
    ctx.strokeRect(b.x - 8, b.y + 4, b.w + 16, b.h - 4);

    // Brick chimney + drifting smoke puffs
    if (b.chimney) {
      const cx = b.x + b.w * 0.76;
      const cy = b.y + 18;
      ctx.fillStyle = '#6f5b52';
      ctx.fillRect(cx, cy, 18, 22);
      ctx.fillStyle = '#40342f';
      ctx.fillRect(cx + 3, cy + 3, 12, 10);
      for (let s = 0; s < 3; s++) {
        const sp = ((time * 0.4 + s * 0.33 + b.x * 0.001) % 1);
        ctx.fillStyle = 'rgba(242, 240, 235, ' + (1 - sp) * 0.45 + ')';
        ctx.beginPath();
        ctx.arc(cx + 9 + sp * 28, cy - sp * 42, 6 + sp * 12, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawStall(ctx, s) {
    ctx.save();
    ctx.fillStyle = 'rgba(18, 24, 30, 0.3)';
    ctx.fillRect(s.x + 8, s.y + 10, s.w, s.h);
    // Counter base
    ctx.fillStyle = '#754d2b';
    ctx.fillRect(s.x + 4, s.y + s.h - 6, s.w - 8, 12);
    // Striped canvas awning
    const stripes = 6;
    const sw = s.w / stripes;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? s.stripeA : s.stripeB;
      ctx.fillRect(s.x + i * sw, s.y, sw + 0.5, s.h);
    }
    ctx.strokeStyle = 'rgba(40, 26, 16, 0.55)';
    ctx.lineWidth = 2;
    ctx.strokeRect(s.x, s.y, s.w, s.h);
    ctx.restore();
  }

  function drawFences(ctx, worldProps, cam) {
    ctx.save();
    for (let i = 0; i < worldProps.fences.length; i++) {
      const f = worldProps.fences[i];
      if (Math.max(f.x1, f.x2) < cam.minX - 20 || Math.min(f.x1, f.x2) > cam.maxX + 20) continue;
      if (Math.max(f.y1, f.y2) < cam.minY - 20 || Math.min(f.y1, f.y2) > cam.maxY + 20) continue;
      ctx.strokeStyle = 'rgba(20, 26, 20, 0.25)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(f.x1 + 6, f.y1 + 8);
      ctx.lineTo(f.x2 + 6, f.y2 + 8);
      ctx.stroke();

      ctx.strokeStyle = '#7c532d';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(f.x1, f.y1);
      ctx.lineTo(f.x2, f.y2);
      ctx.stroke();
      ctx.strokeStyle = '#a67442';
      ctx.lineWidth = 2;
      ctx.stroke();

      const len = Math.hypot(f.x2 - f.x1, f.y2 - f.y1);
      const count = Math.max(2, Math.floor(len / 34));
      ctx.fillStyle = '#5c3c1e';
      for (let k = 0; k <= count; k++) {
        const t = k / count;
        ctx.fillRect(f.x1 + (f.x2 - f.x1) * t - 3, f.y1 + (f.y2 - f.y1) * t - 6, 6, 12);
      }
    }
    ctx.restore();
  }

  function drawWillowspanBridge(ctx, time) {
    const x = 3080, y = 2140;
    const w = 420, h = 128;
    ctx.save();
    // Cast shadow onto river water
    ctx.fillStyle = 'rgba(8, 30, 52, 0.44)';
    ctx.fillRect(x - w / 2 + 12, y - h / 2 + 24, w, h + 6);

    // Arch cutwater buttresses sticking into the current
    ctx.fillStyle = '#7e8388';
    [-110, 0, 110].forEach(function (ox) {
      ctx.beginPath();
      ctx.moveTo(x + ox - 20, y - h / 2);
      ctx.lineTo(x + ox, y - h / 2 - 22);
      ctx.lineTo(x + ox + 20, y - h / 2);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x + ox - 20, y + h / 2);
      ctx.lineTo(x + ox, y + h / 2 + 22);
      ctx.lineTo(x + ox + 20, y + h / 2);
      ctx.closePath();
      ctx.fill();
    });

    // Main stone bridge deck
    ctx.fillStyle = '#cbb997';
    ctx.fillRect(x - w / 2, y - h / 2, w, h);

    // Plank / stone slab stripes
    ctx.strokeStyle = 'rgba(104, 88, 66, 0.38)';
    ctx.lineWidth = 2;
    for (let sx = x - w / 2 + 18; sx < x + w / 2; sx += 22) {
      ctx.beginPath();
      ctx.moveTo(sx, y - h / 2 + 14);
      ctx.lineTo(sx, y + h / 2 - 14);
      ctx.stroke();
    }

    // Thick stone parapets
    ctx.fillStyle = '#8b8f94';
    ctx.fillRect(x - w / 2, y - h / 2, w, 16);
    ctx.fillRect(x - w / 2, y + h / 2 - 16, w, 16);
    ctx.fillStyle = '#c9cdd0';
    ctx.fillRect(x - w / 2, y - h / 2, w, 5);
    ctx.fillRect(x - w / 2, y + h / 2 - 16, w, 5);

    // Glowing brass lanterns mounted along both rails
    [-168, -56, 56, 168].forEach(function (ox) {
      [y - h / 2 + 8, y + h / 2 - 8].forEach(function (ly) {
        const g = ctx.createRadialGradient(x + ox, ly, 2, x + ox, ly, 28);
        g.addColorStop(0, 'rgba(255, 224, 128, 0.85)');
        g.addColorStop(1, 'rgba(255, 174, 52, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x + ox, ly, 28 + Math.sin(time * 4 + ox) * 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#3c3228';
        ctx.beginPath();
        ctx.arc(x + ox, ly, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffe590';
        ctx.beginPath();
        ctx.arc(x + ox, ly, 3.6, 0, Math.PI * 2);
        ctx.fill();
      });
    });
    ctx.restore();
  }

  function drawSouthFord(ctx) {
    const x = 3180, y = 3160;
    ctx.save();
    ctx.fillStyle = 'rgba(10, 38, 60, 0.35)';
    ctx.fillRect(x - 160, y - 40, 320, 88);
    // Timber slats crossing shallow ford
    ctx.fillStyle = '#996c3d';
    ctx.fillRect(x - 165, y - 44, 330, 88);
    ctx.strokeStyle = '#5e3d1e';
    ctx.lineWidth = 2.5;
    for (let sx = x - 155; sx < x + 165; sx += 16) {
      ctx.beginPath();
      ctx.moveTo(sx, y - 44);
      ctx.lineTo(sx, y + 44);
      ctx.stroke();
    }
    ctx.fillStyle = '#6a4724';
    ctx.fillRect(x - 165, y - 46, 330, 8);
    ctx.fillRect(x - 165, y + 38, 330, 8);
    ctx.restore();
  }

  function drawHarborDock(ctx, time) {
    const x = 5160, y = 3610;
    ctx.save();
    ctx.fillStyle = 'rgba(7, 36, 48, 0.36)';
    ctx.fillRect(x - 42, y - 10, 96, 224);
    ctx.fillStyle = '#8e6238';
    ctx.fillRect(x - 48, y - 20, 96, 220);
    ctx.strokeStyle = '#5b3b1e';
    ctx.lineWidth = 2;
    for (let py = y - 10; py < y + 200; py += 14) {
      ctx.beginPath();
      ctx.moveTo(x - 48, py);
      ctx.lineTo(x + 48, py);
      ctx.stroke();
    }
    // Moored sailboat bobbing gently
    const bx = x + 98;
    const by = y + 132 + Math.sin(time * 2.1) * 5;
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(0.14 + Math.sin(time * 1.4) * 0.04);
    ctx.fillStyle = 'rgba(6, 35, 48, 0.36)';
    ctx.beginPath();
    ctx.ellipse(8, 12, 24, 52, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#a84f34';
    ctx.beginPath();
    ctx.moveTo(0, -52);
    ctx.quadraticCurveTo(26, -12, 20, 42);
    ctx.lineTo(-20, 42);
    ctx.quadraticCurveTo(-26, -12, 0, -52);
    ctx.fill();
    ctx.fillStyle = '#e5cfa4';
    ctx.beginPath();
    ctx.ellipse(0, 0, 15, 36, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff9ee';
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.quadraticCurveTo(34, 6, 4, 24);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.restore();
  }

  function drawSpecialLandmarks(ctx, state, time) {
    // 1. Whispering Arch (NW Forest)
    {
      const x = 1050, y = 1120;
      ctx.save();
      ctx.fillStyle = 'rgba(12, 24, 18, 0.42)';
      ctx.beginPath();
      ctx.ellipse(x + 12, y + 16, 108, 66, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2d4b3f';
      ctx.beginPath();
      ctx.arc(x, y, 92, 0, Math.PI * 2);
      ctx.fill();
      // Standing rune stones ring
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const sx = x + Math.cos(a) * 66;
        const sy = y + Math.sin(a) * 66;
        ctx.fillStyle = '#6f7c80';
        ctx.beginPath();
        ctx.arc(sx, sy, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#66f0ff';
        ctx.beginPath();
        ctx.arc(sx, sy, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      // Stone arch crest
      ctx.strokeStyle = '#9aa8a6';
      ctx.lineWidth = 24;
      ctx.beginPath();
      ctx.arc(x, y + 10, 56, Math.PI * 1.08, Math.PI * 1.92);
      ctx.stroke();
      ctx.strokeStyle = '#5ee8ff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y + 10, 56, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
      ctx.restore();
    }

    // 2. Whispering Waterfall (Northern river cliff)
    {
      const x = 2980, y = 560;
      ctx.save();
      ctx.fillStyle = '#5e656f';
      ctx.beginPath();
      ctx.ellipse(x, y - 56, 148, 42, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#404854';
      ctx.fillRect(x - 125, y - 56, 250, 38);
      // Crashing water curtain
      const fg = ctx.createLinearGradient(x, y - 40, x, y + 48);
      fg.addColorStop(0, '#c8f8ff');
      fg.addColorStop(0.55, '#42c4ff');
      fg.addColorStop(1, '#e8fbff');
      ctx.fillStyle = fg;
      ctx.fillRect(x - 76, y - 44, 152, 82);
      // Animated mist foam puffs
      for (let i = 0; i < 6; i++) {
        const mx = x - 68 + i * 26 + Math.sin(time * 3 + i) * 6;
        const mr = 18 + Math.sin(time * 4 + i * 1.3) * 5;
        ctx.fillStyle = 'rgba(235, 252, 255, 0.72)';
        ctx.beginPath();
        ctx.arc(mx, y + 36, mr, 0, Math.PI * 2);
        ctx.fill();
      }
      // Faint rainbow arc over mist
      ctx.strokeStyle = 'rgba(255, 190, 95, 0.32)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(x, y + 38, 92, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
      ctx.restore();
    }

    // 3. Old Timber Mill + rotating waterwheel
    {
      const x = 2830, y = 1340;
      drawBuilding(ctx, { x: x - 64, y: y - 44, w: 128, h: 82, roof: '#8f4c30', roofDark: '#5b2f1c', wall: '#e4d2b4', chimney: true }, state.dusk, time);
      ctx.save();
      ctx.translate(x + 92, y + 6);
      ctx.fillStyle = 'rgba(8, 32, 48, 0.35)';
      ctx.fillRect(-10, -34, 24, 74);
      ctx.fillStyle = '#5c3b1e';
      ctx.fillRect(-10, -38, 20, 76);
      for (let i = 0; i < 6; i++) {
        const py = ((time * 32 + i * 13) % 72) - 36;
        ctx.fillStyle = '#a87442';
        ctx.fillRect(-14, py - 3, 28, 6);
      }
      ctx.restore();
      // Stacked timber logs
      ctx.fillStyle = '#6f4826';
      for (let i = 0; i < 3; i++) {
        ctx.fillRect(x - 102, y + 48 + i * 10, 44, 8);
      }
    }

    // 4. Saffron Windmill (rotating cloth sails + beacon brazier)
    {
      const x = 4240, y = 2320;
      const lit = !!state.beacons.saffron_windmill;
      ctx.save();
      // Long golden-hour shadow
      ctx.fillStyle = 'rgba(30, 26, 16, 0.36)';
      ctx.beginPath();
      ctx.ellipse(x + 36, y + 42, 66, 48, 0.3, 0, Math.PI * 2);
      ctx.fill();
      // Cobble ring pad
      ctx.fillStyle = '#d8c296';
      ctx.beginPath();
      ctx.arc(x, y, 74, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#997a47';
      ctx.lineWidth = 4;
      ctx.stroke();

      // Tower base
      ctx.fillStyle = '#f2e6cf';
      ctx.beginPath();
      ctx.arc(x, y, 42, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#b9592f';
      ctx.beginPath();
      ctx.arc(x, y, 28, 0, Math.PI * 2);
      ctx.fill();

      // Rotating sails (high-contrast outline & shadow against golden wheat)
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(time * 0.9);
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        // Sail cast shadow
        ctx.fillStyle = 'rgba(22, 16, 10, 0.34)';
        ctx.fillRect(9, 22, 30, 82);
        // Dark timber spar
        ctx.fillStyle = '#3b2310';
        ctx.strokeStyle = '#1d1007';
        ctx.lineWidth = 2;
        ctx.fillRect(-5, 0, 10, 110);
        ctx.strokeRect(-5, 0, 10, 110);
        // Crisp parchment sail cloth
        ctx.fillStyle = '#fff6e0';
        ctx.fillRect(5, 18, 28, 82);
        // Accent trim stripe along outer edge
        ctx.fillStyle = '#b9592f';
        ctx.fillRect(26, 18, 7, 82);
        // Bold dark sail outline & cross-ribs
        ctx.strokeStyle = '#2d1a0b';
        ctx.lineWidth = 3.4;
        ctx.strokeRect(5, 18, 28, 82);
        ctx.strokeStyle = '#4d2e14';
        ctx.lineWidth = 2.4;
        for (let ry = 34; ry < 95; ry += 16) {
          ctx.beginPath();
          ctx.moveTo(5, ry);
          ctx.lineTo(33, ry);
          ctx.stroke();
        }
      }
      ctx.restore();

      // Beacon flame core
      if (lit) {
        const g = ctx.createRadialGradient(x, y, 6, x, y, 102);
        g.addColorStop(0, 'rgba(255, 248, 184, 0.95)');
        g.addColorStop(0.35, 'rgba(255, 170, 42, 0.6)');
        g.addColorStop(1, 'rgba(255, 120, 18, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, 102, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = lit ? '#ffdf6b' : '#5e656f';
      ctx.beginPath();
      ctx.arc(x, y, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = lit ? '#fffef0' : '#85909d';
      ctx.beginPath();
      ctx.arc(x, y, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 5. Cinderpeak Observatory (copper dome + brass telescope)
    {
      const x = 5620, y = 1080;
      const lit = !!state.beacons.cinderpeak_obs;
      ctx.save();
      ctx.fillStyle = 'rgba(18, 24, 34, 0.42)';
      ctx.beginPath();
      ctx.ellipse(x + 30, y + 34, 92, 72, 0.2, 0, Math.PI * 2);
      ctx.fill();
      // Terraced snow-dusted stone platform
      ctx.fillStyle = '#d4e0ec';
      ctx.beginPath();
      ctx.arc(x, y, 98, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#758296';
      ctx.beginPath();
      ctx.arc(x, y, 78, 0, Math.PI * 2);
      ctx.fill();
      // Copper dome with highlight
      const dg = ctx.createRadialGradient(x - 18, y - 18, 8, x, y, 56);
      dg.addColorStop(0, '#7de0c8');
      dg.addColorStop(0.55, '#2b8a78');
      dg.addColorStop(1, '#1a4f46');
      ctx.fillStyle = dg;
      ctx.beginPath();
      ctx.arc(x, y, 56, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#d8b468';
      ctx.lineWidth = 4;
      ctx.stroke();
      // Telescope barrel
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-0.6 + Math.sin(time * 0.25) * 0.14);
      ctx.fillStyle = '#d5a849';
      ctx.fillRect(10, -9, 68, 18);
      ctx.fillStyle = '#fff0b8';
      ctx.fillRect(72, -11, 8, 22);
      ctx.restore();
      if (lit) {
        const bg = ctx.createRadialGradient(x, y, 8, x, y, 108);
        bg.addColorStop(0, 'rgba(255, 228, 130, 0.95)');
        bg.addColorStop(0.4, 'rgba(255, 118, 42, 0.55)');
        bg.addColorStop(1, 'rgba(255, 100, 22, 0)');
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.arc(x, y, 108, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = lit ? '#ffdd72' : '#4a5666';
      ctx.beginPath();
      ctx.arc(x, y, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 6. Suncrest Lighthouse (sweeping beam + red/white tower)
    {
      const x = 6160, y = 3040;
      const lit = !!state.beacons.suncrest_lighthouse;
      ctx.save();
      // Rotating light beam sweeping the ocean
      const beamAlpha = lit ? 0.42 : 0.18 + state.dusk * 0.2;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(time * 0.55);
      const beamGrad = ctx.createLinearGradient(0, 0, 420, 0);
      beamGrad.addColorStop(0, 'rgba(255, 236, 140, ' + beamAlpha + ')');
      beamGrad.addColorStop(1, 'rgba(255, 236, 140, 0)');
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(420, -110);
      ctx.lineTo(420, 110);
      ctx.lineTo(0, 10);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = 'rgba(18, 28, 36, 0.4)';
      ctx.beginPath();
      ctx.ellipse(x + 28, y + 32, 62, 48, 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e5dcc6';
      ctx.beginPath();
      ctx.arc(x, y, 56, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#d13d34';
      ctx.beginPath();
      ctx.arc(x, y, 42, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff9f0';
      ctx.beginPath();
      ctx.arc(x, y, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#d13d34';
      ctx.beginPath();
      ctx.arc(x, y, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = lit ? '#fff2a2' : '#ffd872';
      ctx.beginPath();
      ctx.arc(x, y, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawProp(ctx, p, duskAmt, time) {
    const sway = p.sway ? Math.sin(time * 1.4 + p.sway) * 2.2 : 0;
    ctx.save();
    if (p.kind === 'oak' || p.kind === 'cypress') {
      const r = p.r;
      // Long offset golden-hour shadow
      ctx.fillStyle = 'rgba(15, 24, 22, 0.32)';
      ctx.beginPath();
      ctx.ellipse(p.x + r * 0.56, p.y + r * 0.42, r * 0.96, r * 0.72, 0.25, 0, Math.PI * 2);
      ctx.fill();
      // Multi-layered lush canopy
      const dark = p.kind === 'cypress' ? '#1e5232' : '#1f642f';
      const mid = p.kind === 'cypress' ? '#2e753e' : (p.tint > 0.55 ? '#3da33e' : '#318a39');
      const hi = p.kind === 'cypress' ? '#58ab49' : (p.tint > 0.7 ? '#9be053' : '#6ed14c');
      ctx.fillStyle = dark;
      ctx.beginPath();
      ctx.arc(p.x + sway, p.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = mid;
      for (let i = 0; i < 4; i++) {
        const a = i * 1.57 + p.tint * 3;
        ctx.beginPath();
        ctx.arc(p.x + sway + Math.cos(a) * r * 0.34, p.y + Math.sin(a) * r * 0.3, r * 0.58, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = hi;
      ctx.beginPath();
      ctx.arc(p.x + sway - r * 0.24, p.y - r * 0.24, r * 0.45, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'pine' || p.kind === 'pine_snow') {
      const r = p.r;
      ctx.fillStyle = 'rgba(10, 22, 22, 0.34)';
      ctx.beginPath();
      ctx.ellipse(p.x + r * 0.55, p.y + r * 0.44, r * 0.88, r * 0.62, 0.2, 0, Math.PI * 2);
      ctx.fill();
      const tiers = p.kind === 'pine_snow'
        ? ['#23444b', '#346368', '#d7ebf5']
        : ['#0f3e32', '#176149', '#2f966a'];
      for (let t = 0; t < 3; t++) {
        const tr = r * (1 - t * 0.26);
        const spikes = 7;
        ctx.fillStyle = tiers[t];
        ctx.beginPath();
        for (let k = 0; k < spikes * 2; k++) {
          const a = (k / (spikes * 2)) * Math.PI * 2 + p.tint + t * 0.4;
          const rad = k % 2 === 0 ? tr : tr * 0.6;
          const px = p.x + sway * (t * 0.5 + 0.4) + Math.cos(a) * rad;
          const py = p.y - t * 3 + Math.sin(a) * rad;
          if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
      }
    } else if (p.kind === 'palm') {
      ctx.fillStyle = 'rgba(28, 34, 24, 0.28)';
      ctx.beginPath();
      ctx.ellipse(p.x + 20, p.y + 18, p.r * 0.88, p.r * 0.6, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#8b653c';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y + 6);
      ctx.lineTo(p.x + sway, p.y - 4);
      ctx.stroke();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + p.tint;
        ctx.save();
        ctx.translate(p.x + sway, p.y - 4);
        ctx.rotate(a);
        ctx.fillStyle = i % 2 === 0 ? '#2f9b53' : '#4cc25b';
        ctx.beginPath();
        ctx.ellipse(p.r * 0.52, 0, p.r * 0.56, p.r * 0.19, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    } else if (p.kind === 'bush') {
      ctx.fillStyle = 'rgba(12, 24, 16, 0.28)';
      ctx.beginPath();
      ctx.ellipse(p.x + 6, p.y + 7, p.r, p.r * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#256c35';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4cb34d';
      ctx.beginPath();
      ctx.arc(p.x - p.r * 0.25, p.y - p.r * 0.25, p.r * 0.62, 0, Math.PI * 2);
      ctx.fill();
      if (p.tint > 0.5) {
        ctx.fillStyle = '#ff6b78';
        ctx.beginPath();
        ctx.arc(p.x + 4, p.y - 2, 2.5, 0, Math.PI * 2);
        ctx.arc(p.x - 5, p.y + 3, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (p.kind === 'hay') {
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle || 0);
      ctx.fillStyle = 'rgba(42, 30, 12, 0.3)';
      ctx.fillRect(-p.r + 6, -p.r * 0.6 + 8, p.r * 2, p.r * 1.2);
      ctx.fillStyle = '#e3b23b';
      ctx.fillRect(-p.r, -p.r * 0.6, p.r * 2, p.r * 1.2);
      ctx.fillStyle = '#f6d468';
      ctx.fillRect(-p.r, -p.r * 0.6, p.r * 2, p.r * 0.45);
      ctx.strokeStyle = '#9e6d1c';
      ctx.lineWidth = 2.4;
      ctx.strokeRect(-p.r, -p.r * 0.6, p.r * 2, p.r * 1.2);
      ctx.beginPath();
      ctx.moveTo(-p.r * 0.45, -p.r * 0.6);
      ctx.lineTo(-p.r * 0.45, p.r * 0.6);
      ctx.moveTo(p.r * 0.45, -p.r * 0.6);
      ctx.lineTo(p.r * 0.45, p.r * 0.6);
      ctx.stroke();
    } else if (p.kind === 'rock' || p.kind === 'cliff_rock') {
      ctx.fillStyle = 'rgba(18, 22, 28, 0.32)';
      ctx.beginPath();
      ctx.ellipse(p.x + p.r * 0.34, p.y + p.r * 0.3, p.r, p.r * 0.72, p.angle, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = p.kind === 'cliff_rock' ? '#586272' : '#7d838a';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.r, p.r * 0.75, p.angle, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = p.kind === 'cliff_rock' && p.snow ? '#e5eff7' : '#a4acb4';
      ctx.beginPath();
      ctx.ellipse(p.x - p.r * 0.2, p.y - p.r * 0.2, p.r * 0.62, p.r * 0.42, p.angle, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'shell') {
      ctx.fillStyle = '#fff0d8';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawLamps(ctx, worldProps, cam, duskAmt, time) {
    const glowScale = 0.55 + duskAmt * 0.65;
    for (let i = 0; i < worldProps.lamps.length; i++) {
      const l = worldProps.lamps[i];
      if (l.x < cam.minX - 64 || l.x > cam.maxX + 64 || l.y < cam.minY - 64 || l.y > cam.maxY + 64) continue;
      const rad = 42 * glowScale + Math.sin(time * 3.8 + l.x * 0.05) * 3;
      const g = ctx.createRadialGradient(l.x, l.y - 6, 2, l.x, l.y - 6, rad);
      g.addColorStop(0, 'rgba(255, 224, 128, ' + (0.48 + duskAmt * 0.36) + ')');
      g.addColorStop(1, 'rgba(255, 168, 42, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(l.x, l.y - 6, rad, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3a322a';
      ctx.beginPath();
      ctx.arc(l.x, l.y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffe588';
      ctx.beginPath();
      ctx.arc(l.x, l.y - 6, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawLandmarkLabels(ctx, cam, state) {
    const wd = EV.world;
    ctx.save();
    ctx.font = '700 13px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < wd.LANDMARKS.length; i++) {
      const lm = wd.LANDMARKS[i];
      const lx = lm.x;
      const ly = lm.y + lm.labelOffset;
      if (lx < cam.minX - 120 || lx > cam.maxX + 120 || ly < cam.minY - 60 || ly > cam.maxY + 60) continue;
      const tw = ctx.measureText(lm.name).width;
      const pw = tw + 26;
      const ph = 24;
      ctx.fillStyle = 'rgba(13, 21, 28, 0.86)';
      ctx.strokeStyle = lm.beacon && state.beacons[lm.id] ? '#ffd262' : 'rgba(235, 194, 102, 0.6)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(lx - pw / 2, ly - ph / 2, pw, ph, 12);
      ctx.fill();
      ctx.stroke();

      // Indicator dot
      ctx.fillStyle = lm.beacon ? (state.beacons[lm.id] ? '#ffb830' : '#ff6f3d') : '#49d8ff';
      ctx.beginPath();
      ctx.arc(lx - pw / 2 + 11, ly, 4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#fff5dc';
      ctx.fillText(lm.name, lx + 5, ly + 0.5);
    }
    ctx.restore();
  }

  EV.renderWorld = {
    createTerrainBackdrop: createTerrainBackdrop,
    drawWaterAndCoast: drawWaterAndCoast,
    drawRoads: drawRoads,
    drawGroundDetails: drawGroundDetails,
    drawLilyPads: drawLilyPads,
    drawHearthbrookPlaza: drawHearthbrookPlaza,
    drawBuilding: drawBuilding,
    drawStall: drawStall,
    drawFences: drawFences,
    drawWillowspanBridge: drawWillowspanBridge,
    drawSouthFord: drawSouthFord,
    drawHarborDock: drawHarborDock,
    drawSpecialLandmarks: drawSpecialLandmarks,
    drawProp: drawProp,
    drawLamps: drawLamps,
    drawLandmarkLabels: drawLandmarkLabels,
    tracePolyline: tracePolyline,
  };
})(window);
