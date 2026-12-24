// Terrain cache, river & shoreline rendering, bridges, roads, buildings, and named landmarks.
(function createRenderWorldModule(global) {
  'use strict';

  const Embervale = global.Embervale;
  const W = Embervale.worldData;
  const { clamp } = Embervale.core;

  function createTerrainCache() {
    const cw = 384;
    const ch = 216;
    const canvas = document.createElement('canvas');
    canvas.width = cw;
    canvas.height = ch;
    const ctx = canvas.getContext('2d');
    const img = ctx.createImageData(cw, ch);
    const data = img.data;

    for (let py = 0; py < ch; py++) {
      const wy = ((py + 0.5) / ch) * W.WORLD_HEIGHT;
      for (let px = 0; px < cw; px++) {
        const wx = ((px + 0.5) / cw) * W.WORLD_WIDTH;
        const rgb = W.sampleTerrainRgb(wx, wy);
        const idx = (py * cw + px) * 4;
        data[idx] = rgb[0];
        data[idx + 1] = rgb[1];
        data[idx + 2] = rgb[2];
        data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return canvas;
  }

  function strokePolyline(ctx, points) {
    if (!points.length) return;
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) {
      ctx.lineTo(points[i][0], points[i][1]);
    }
    ctx.stroke();
  }

  function drawTerrainBackdrop(ctx, terrainCanvas, cam, viewW, viewH) {
    const sx = (cam.x - viewW * 0.5 / cam.zoom) / W.WORLD_WIDTH * terrainCanvas.width;
    const sy = (cam.y - viewH * 0.5 / cam.zoom) / W.WORLD_HEIGHT * terrainCanvas.height;
    const sw = (viewW / cam.zoom) / W.WORLD_WIDTH * terrainCanvas.width;
    const sh = (viewH / cam.zoom) / W.WORLD_HEIGHT * terrainCanvas.height;

    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(
      terrainCanvas,
      sx, sy, sw, sh,
      cam.x - viewW * 0.5 / cam.zoom,
      cam.y - viewH * 0.5 / cam.zoom,
      viewW / cam.zoom,
      viewH / cam.zoom
    );
    ctx.restore();
  }

  function drawRiverDetails(ctx, time) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Outer shoreline foam glow.
    ctx.strokeStyle = 'rgba(235, 249, 250, 0.34)';
    ctx.lineWidth = 212;
    strokePolyline(ctx, W.riverPolyline);

    // Rich turquoise river channel.
    ctx.strokeStyle = '#3196a3';
    ctx.lineWidth = 188;
    strokePolyline(ctx, W.riverPolyline);

    // Deeper central current ribbon.
    ctx.strokeStyle = '#237a8b';
    ctx.lineWidth = 112;
    strokePolyline(ctx, W.riverPolyline);

    // Animated glistening surface ripples.
    ctx.strokeStyle = 'rgba(218, 250, 252, 0.32)';
    ctx.lineWidth = 5;
    ctx.setLineDash([28, 76]);
    ctx.lineDashOffset = -time * 36;
    strokePolyline(ctx, W.riverPolyline);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
    ctx.lineWidth = 3;
    ctx.setLineDash([16, 94]);
    ctx.lineDashOffset = -time * 52 + 40;
    strokePolyline(ctx, W.riverPolyline);
    ctx.setLineDash([]);
    ctx.restore();
  }

  function drawRoadsAndPlaza(ctx) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Warm compacted earth road borders.
    for (let i = 0; i < W.ROAD_SEGMENTS.length; i++) {
      const seg = W.ROAD_SEGMENTS[i];
      ctx.strokeStyle = 'rgba(116, 86, 48, 0.55)';
      ctx.lineWidth = seg.width + 18;
      strokePolyline(ctx, seg.points);
    }
    // Main sunlit gravel surface.
    for (let i = 0; i < W.ROAD_SEGMENTS.length; i++) {
      const seg = W.ROAD_SEGMENTS[i];
      ctx.strokeStyle = '#dfca9b';
      ctx.lineWidth = seg.width;
      strokePolyline(ctx, seg.points);
    }
    // Inner wheel-track highlight.
    for (let i = 0; i < W.ROAD_SEGMENTS.length; i++) {
      const seg = W.ROAD_SEGMENTS[i];
      ctx.strokeStyle = 'rgba(248, 236, 206, 0.55)';
      ctx.lineWidth = seg.width * 0.42;
      strokePolyline(ctx, seg.points);
    }

    // Hearthbrook Square cobble plaza.
    const cx = 1860;
    const cy = 2100;
    ctx.fillStyle = '#d4c39e';
    ctx.beginPath();
    ctx.arc(cx, cy, 240, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#9c865d';
    ctx.lineWidth = 8;
    ctx.stroke();

    // Decorative radial cobble paving arcs & stone rings.
    ctx.strokeStyle = 'rgba(132, 108, 72, 0.34)';
    ctx.lineWidth = 2.5;
    for (let ring = 78; ring <= 212; ring += 38) {
      ctx.beginPath();
      ctx.arc(cx, cy, ring, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(132, 108, 72, 0.22)';
    ctx.lineWidth = 2;
    for (let a = 0; a < 12; a++) {
      const ang = (a / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * 52, cy + Math.sin(ang) * 52);
      ctx.lineTo(cx + Math.cos(ang) * 234, cy + Math.sin(ang) * 234);
      ctx.stroke();
    }

    // Warm plaza garden planters and glowing lantern posts.
    const lanterns = [
      [cx - 178, cy - 115],
      [cx + 178, cy - 115],
      [cx - 178, cy + 125],
      [cx + 178, cy + 125],
      [cx + 258, cy - 68],
      [cx + 258, cy + 68],
    ];
    for (let i = 0; i < lanterns.length; i++) {
      const lx = lanterns[i][0];
      const ly = lanterns[i][1];
      ctx.fillStyle = 'rgba(255, 212, 102, 0.25)';
      ctx.beginPath();
      ctx.arc(lx, ly, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4f4335';
      ctx.beginPath();
      ctx.arc(lx, ly, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd569';
      ctx.beginPath();
      ctx.arc(lx, ly, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Wooden farm fences flanking the Amber Wheatlands road east of Willowspan Bridge.
    ctx.strokeStyle = '#7f5b34';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(3520, 2048);
    ctx.lineTo(3950, 2170);
    ctx.moveTo(3515, 2212);
    ctx.lineTo(3915, 2328);
    ctx.stroke();
    ctx.fillStyle = '#5f4224';
    for (let f = 0; f <= 8; f++) {
      const t = f / 8;
      ctx.fillRect(3520 + 430 * t - 3, 2048 + 122 * t - 3, 6, 6);
      ctx.fillRect(3515 + 400 * t - 3, 2212 + 116 * t - 3, 6, 6);
    }

    ctx.restore();
  }

  function drawActiveRouteLine(ctx, routePoints, time) {
    if (!routePoints || routePoints.length < 2) return;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Dark casing so the golden route reads unmistakably on every biome.
    ctx.strokeStyle = 'rgba(58, 36, 8, 0.52)';
    ctx.lineWidth = 11;
    ctx.setLineDash([22, 18]);
    ctx.lineDashOffset = -time * 42;
    strokePolyline(ctx, routePoints);

    ctx.strokeStyle = '#ffd046';
    ctx.lineWidth = 6;
    ctx.setLineDash([22, 18]);
    ctx.lineDashOffset = -time * 42;
    strokePolyline(ctx, routePoints);
    ctx.setLineDash([]);
    ctx.restore();
  }

  function drawBridges(ctx, shadowVec) {
    for (let i = 0; i < W.BRIDGES.length; i++) {
      const b = W.BRIDGES[i];
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle);

      // Bridge shadow falling across river water.
      ctx.fillStyle = 'rgba(16, 48, 56, 0.42)';
      ctx.fillRect(-b.width * 0.5 + shadowVec.x * 1.4, -b.height * 0.5 + shadowVec.y * 1.4, b.width, b.height);

      // Stone abutments at both ends.
      ctx.fillStyle = '#9d9382';
      ctx.fillRect(-b.width * 0.5 - 16, -b.height * 0.5 - 10, 38, b.height + 20);
      ctx.fillRect(b.width * 0.5 - 22, -b.height * 0.5 - 10, 38, b.height + 20);

      // Cobble deck.
      const deckGrad = ctx.createLinearGradient(0, -b.height * 0.5, 0, b.height * 0.5);
      deckGrad.addColorStop(0, '#cfc2a7');
      deckGrad.addColorStop(0.5, '#e3d6b8');
      deckGrad.addColorStop(1, '#c3b597');
      ctx.fillStyle = deckGrad;
      ctx.fillRect(-b.width * 0.5, -b.height * 0.5, b.width, b.height);

      // Stone plank joints.
      ctx.strokeStyle = 'rgba(108, 92, 66, 0.35)';
      ctx.lineWidth = 2;
      for (let x = -b.width * 0.5 + 24; x < b.width * 0.5; x += 26) {
        ctx.beginPath();
        ctx.moveTo(x, -b.height * 0.5 + 10);
        ctx.lineTo(x, b.height * 0.5 - 10);
        ctx.stroke();
      }

      // Parapet walls & arched buttresses.
      ctx.fillStyle = '#8b8170';
      ctx.fillRect(-b.width * 0.5, -b.height * 0.5 - 9, b.width, 14);
      ctx.fillRect(-b.width * 0.5, b.height * 0.5 - 5, b.width, 14);

      // Warm bridge lantern posts.
      const posts = [-b.width * 0.38, 0, b.width * 0.38];
      for (let p = 0; p < posts.length; p++) {
        const px = posts[p];
        for (const py of [-b.height * 0.5 - 2, b.height * 0.5 + 2]) {
          ctx.fillStyle = '#4f463a';
          ctx.beginPath();
          ctx.arc(px, py, 7, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffcf5c';
          ctx.beginPath();
          ctx.arc(px, py, 3.6, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(255, 210, 96, 0.22)';
          ctx.beginPath();
          ctx.arc(px, py, 16, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();
    }
  }

  function drawBuildings(ctx, shadowVec) {
    for (let i = 0; i < W.BUILDINGS.length; i++) {
      const b = W.BUILDINGS[i];
      ctx.save();
      ctx.translate(b.x, b.y);

      // Soft directional drop shadow.
      ctx.fillStyle = 'rgba(30, 26, 18, 0.30)';
      ctx.fillRect(-b.w * 0.5 + shadowVec.x * 1.6, -b.h * 0.5 + shadowVec.y * 1.6, b.w, b.h);

      // Walls.
      ctx.fillStyle = b.wall;
      ctx.fillRect(-b.w * 0.5, -b.h * 0.5, b.w, b.h);

      if (b.stall) {
        // Striped market awning.
        const stripes = 5;
        const sw = b.w / stripes;
        for (let s = 0; s < stripes; s++) {
          ctx.fillStyle = s % 2 === 0 ? b.roof : '#f8f0dc';
          ctx.fillRect(-b.w * 0.5 + s * sw, -b.h * 0.5, sw + 0.5, b.h);
        }
        ctx.strokeStyle = '#684e30';
        ctx.lineWidth = 2;
        ctx.strokeRect(-b.w * 0.5, -b.h * 0.5, b.w, b.h);
      } else {
        // Pitched terracotta/slate roof with ridge highlight.
        const roofPad = 10;
        const rw = b.w + roofPad * 2;
        const rh = b.h + roofPad * 2;
        ctx.fillStyle = b.roof;
        ctx.beginPath();
        ctx.roundRect(-rw * 0.5, -rh * 0.5 - 6, rw, rh, 6);
        ctx.fill();

        // Sunlit top slope vs shaded lower slope.
        ctx.fillStyle = 'rgba(255, 244, 214, 0.16)';
        ctx.fillRect(-rw * 0.5 + 4, -rh * 0.5 - 4, rw - 8, rh * 0.45);
        ctx.fillStyle = 'rgba(28, 18, 10, 0.18)';
        ctx.fillRect(-rw * 0.5 + 4, -2, rw - 8, rh * 0.46);

        // Roof tile shingle ribbing for painterly depth.
        ctx.strokeStyle = 'rgba(34, 22, 12, 0.14)';
        ctx.lineWidth = 1.6;
        for (let sx = -rw * 0.5 + 18; sx < rw * 0.5 - 8; sx += 18) {
          ctx.beginPath();
          ctx.moveTo(sx, -rh * 0.5 - 4);
          ctx.lineTo(sx, rh * 0.5 - 8);
          ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(255, 244, 214, 0.12)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-rw * 0.5 + 6, -rh * 0.25 - 5);
        ctx.lineTo(rw * 0.5 - 6, -rh * 0.25 - 5);
        ctx.moveTo(-rw * 0.5 + 6, rh * 0.22 - 5);
        ctx.lineTo(rw * 0.5 - 6, rh * 0.22 - 5);
        ctx.stroke();

        // Ridge beam.
        ctx.strokeStyle = 'rgba(46, 31, 18, 0.45)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(-rw * 0.5 + 6, -6);
        ctx.lineTo(rw * 0.5 - 6, -6);
        ctx.stroke();

        // Roof edge outline.
        ctx.strokeStyle = 'rgba(42, 30, 18, 0.48)';
        ctx.lineWidth = 2;
        ctx.strokeRect(-rw * 0.5, -rh * 0.5 - 6, rw, rh);

        if (b.chimney) {
          ctx.fillStyle = '#7e7368';
          ctx.fillRect(b.w * 0.22, -b.h * 0.34, 18, 18);
          ctx.fillStyle = '#383029';
          ctx.fillRect(b.w * 0.22 + 4, -b.h * 0.34 + 4, 10, 10);
        }
      }

      ctx.restore();
    }
  }

  function drawBeaconGlow(ctx, x, y, lit, time, radius) {
    ctx.save();
    if (lit) {
      const pulse = 1 + Math.sin(time * 4.5) * 0.12;
      const g = ctx.createRadialGradient(x, y, 8, x, y, radius * pulse);
      g.addColorStop(0, 'rgba(255, 240, 160, 0.9)');
      g.addColorStop(0.35, 'rgba(255, 168, 48, 0.45)');
      g.addColorStop(1, 'rgba(255, 132, 32, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, radius * pulse, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const ring = 42 + Math.sin(time * 2.5) * 4;
      ctx.strokeStyle = 'rgba(255, 212, 92, 0.45)';
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.arc(x, y, ring, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  }

  function drawLandmarks(ctx, litBeacons, time, shadowVec) {
    // 1. Hearthbrook Fountain
    ctx.save();
    ctx.translate(1860, 2100);
    ctx.fillStyle = 'rgba(30, 24, 16, 0.28)';
    ctx.beginPath();
    ctx.arc(shadowVec.x, shadowVec.y, 48, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#aba291';
    ctx.beginPath();
    ctx.arc(0, 0, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#47a9ba';
    ctx.beginPath();
    ctx.arc(0, 0, 36, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(232, 252, 255, 0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 12 + ((time * 16) % 20), 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#c99132';
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 2. Whispering Arch (mossy monolith ring)
    ctx.save();
    ctx.translate(1160, 1020);
    ctx.strokeStyle = 'rgba(130, 232, 200, 0.35)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, 0, 62, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const rx = Math.cos(a) * 62;
      const ry = Math.sin(a) * 62;
      ctx.fillStyle = '#738176';
      ctx.beginPath();
      ctx.arc(rx, ry, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#8be8ce';
      ctx.beginPath();
      ctx.arc(rx, ry, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 3. Old Timber Mill waterwheel
    ctx.save();
    ctx.translate(2940, 1180);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.38)';
    ctx.beginPath();
    ctx.ellipse(98, 0, 26, 44, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(92, 0);
    ctx.rotate(time * 1.4);
    ctx.strokeStyle = '#6f4a28';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(0, 0, 34, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * 38, Math.sin(a) * 38);
      ctx.stroke();
    }
    ctx.restore();
    ctx.restore();

    // 4. Saffron Windmill (Beacon)
    const wmLit = Boolean(litBeacons.saffron_windmill);
    drawBeaconGlow(ctx, 4560, 2460, wmLit, time, 145);
    ctx.save();
    ctx.translate(4560, 2460);
    ctx.fillStyle = 'rgba(30, 24, 14, 0.34)';
    ctx.beginPath();
    ctx.arc(shadowVec.x * 1.8, shadowVec.y * 1.8, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ddd0b3';
    ctx.strokeStyle = '#8b6f47';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Spinning canvas sails.
    ctx.save();
    ctx.rotate(time * 0.9);
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI * 0.5);
      ctx.fillStyle = '#75502c';
      ctx.fillRect(0, -4, 96, 8);
      ctx.fillStyle = '#faf0d4';
      ctx.fillRect(22, 4, 68, 22);
      ctx.strokeStyle = '#a98552';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(22, 4, 68, 22);
    }
    ctx.restore();
    ctx.fillStyle = wmLit ? '#ffbe33' : '#6f6556';
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 5. Cinderpeak Observatory (Beacon)
    const obsLit = Boolean(litBeacons.cinderpeak);
    drawBeaconGlow(ctx, 5640, 1060, obsLit, time, 155);
    ctx.save();
    ctx.translate(5640, 1060);
    ctx.fillStyle = '#9a8f82';
    ctx.beginPath();
    ctx.arc(0, 0, 74, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(20, 16, 12, 0.34)';
    ctx.beginPath();
    ctx.arc(shadowVec.x * 1.9, shadowVec.y * 1.9, 58, 0, Math.PI * 2);
    ctx.fill();
    const domeGrad = ctx.createRadialGradient(-16, -16, 8, 0, 0, 58);
    domeGrad.addColorStop(0, '#9bd4c7');
    domeGrad.addColorStop(0.55, '#4b827c');
    domeGrad.addColorStop(1, '#2f4e52');
    ctx.fillStyle = domeGrad;
    ctx.beginPath();
    ctx.arc(0, 0, 56, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#c8973a';
    ctx.lineWidth = 4;
    ctx.stroke();
    // Rotating telescope slit.
    ctx.save();
    ctx.rotate(Math.sin(time * 0.35) * 0.5 + 0.6);
    ctx.fillStyle = '#243138';
    ctx.fillRect(0, -8, 52, 16);
    ctx.restore();
    ctx.fillStyle = obsLit ? '#ffca44' : '#7f786c';
    ctx.beginPath();
    ctx.arc(0, 0, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 6. Suncrest Lighthouse & Pier (Beacon)
    const lhLit = Boolean(litBeacons.suncrest);
    ctx.save();
    ctx.translate(6320, 3260);
    // Wooden pier extending into Suncrest sea.
    ctx.fillStyle = '#8b633c';
    ctx.fillRect(10, 42, 34, 132);
    ctx.strokeStyle = '#5c3f22';
    ctx.lineWidth = 2;
    for (let y = 50; y < 170; y += 14) {
      ctx.beginPath();
      ctx.moveTo(10, y);
      ctx.lineTo(44, y);
      ctx.stroke();
    }
    ctx.restore();

    drawBeaconGlow(ctx, 6320, 3260, lhLit, time, 175);
    ctx.save();
    ctx.translate(6320, 3260);
    // Sweeping lighthouse light beam when lit.
    if (lhLit) {
      ctx.save();
      ctx.rotate(time * 0.75);
      const beamGrad = ctx.createRadialGradient(0, 0, 12, 0, 0, 290);
      beamGrad.addColorStop(0, 'rgba(255, 240, 158, 0.58)');
      beamGrad.addColorStop(1, 'rgba(255, 230, 130, 0)');
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, 290, -0.26, 0.26);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = 'rgba(22, 20, 14, 0.34)';
    ctx.beginPath();
    ctx.arc(shadowVec.x * 2, shadowVec.y * 2, 46, 0, Math.PI * 2);
    ctx.fill();
    // Striped conical lighthouse rings seen from above.
    ctx.fillStyle = '#c84232';
    ctx.beginPath();
    ctx.arc(0, 0, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f8f0dc';
    ctx.beginPath();
    ctx.arc(0, 0, 33, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c84232';
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = lhLit ? '#fff08f' : '#94a7b0';
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawLandmarkLabels(ctx, state, cam, viewW, viewH) {
    ctx.save();
    ctx.font = '800 13px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const activeStep = W.QUEST_STEPS[state.questIndex];

    for (let i = 0; i < W.LANDMARKS.length; i++) {
      const lm = W.LANDMARKS[i];
      const d = Math.hypot(lm.x - cam.x, lm.y - cam.y);
      const isTarget = activeStep && activeStep.targetId === lm.id;
      if (d > 980 && !isTarget) continue;

      const label = lm.name;
      const lit = lm.isBeacon && state.litBeacons[lm.id];
      const tw = ctx.measureText(label).width;
      const pw = tw + 26;
      const ph = 26;
      const offsetY = lm.kind === 'town' ? -88 : lm.kind === 'bridge' ? -96 : -88;
      // Keep edge-clamped labels safely clear of top/bottom/corner HUD cards.
      const leftBound = cam.x - (viewW * 0.5 - 325) / cam.zoom;
      const rightBound = cam.x + (viewW * 0.5 - 115) / cam.zoom;
      const topBound = cam.y - (viewH * 0.5 - 92) / cam.zoom;
      const bottomBound = cam.y + (viewH * 0.5 - 185) / cam.zoom;
      const lx = clamp(lm.x, leftBound, rightBound);
      const ly = clamp(lm.y + offsetY, topBound, bottomBound);

      ctx.fillStyle = isTarget ? 'rgba(255, 241, 198, 0.94)' : 'rgba(250, 243, 226, 0.90)';
      ctx.strokeStyle = isTarget ? '#d9691f' : '#a97b2c';
      ctx.lineWidth = isTarget ? 2.6 : 1.8;
      ctx.beginPath();
      ctx.roundRect(lx - pw * 0.5, ly - ph * 0.5, pw, ph, 13);
      ctx.fill();
      ctx.stroke();

      // Status dot.
      ctx.fillStyle = lit ? '#ffaa22' : isTarget ? '#e85d26' : '#3a868d';
      ctx.beginPath();
      ctx.arc(lx - pw * 0.5 + 11, ly, 4.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#2a1f14';
      ctx.fillText(label, lx + 5, ly + 0.5);
    }
    ctx.restore();
  }

  Embervale.renderWorld = {
    createTerrainCache,
    drawTerrainBackdrop,
    drawRiverDetails,
    drawRoadsAndPlaza,
    drawActiveRouteLine,
    drawBridges,
    drawBuildings,
    drawLandmarks,
    drawLandmarkLabels,
  };
})(window);
