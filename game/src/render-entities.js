/* Entity renderer: hero, wisps, NPCs, wildlife, Sunbuggy, crates, route, beacon pillar, VFX. */
(function (global) {
  'use strict';

  const EV = global.EV = global.EV || {};

  function drawBoostPads(ctx, time) {
    const pads = EV.world.BOOST_PADS;
    for (let i = 0; i < pads.length; i++) {
      const p = pads[i];
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.fillStyle = 'rgba(18, 28, 36, 0.72)';
      ctx.beginPath();
      ctx.roundRect(-42, -22, 84, 44, 10);
      ctx.fill();
      ctx.strokeStyle = '#ffbf40';
      ctx.lineWidth = 2.4;
      ctx.stroke();
      for (let k = -1; k <= 1; k++) {
        const pulse = 0.55 + 0.45 * Math.sin(time * 7 - k * 1.4);
        ctx.strokeStyle = 'rgba(255, 224, 96, ' + pulse + ')';
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(k * 20 - 8, -11);
        ctx.lineTo(k * 20 + 6, 0);
        ctx.lineTo(k * 20 - 8, 11);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawCrates(ctx, crates, cam) {
    for (let i = 0; i < crates.length; i++) {
      const c = crates[i];
      if (c.broken) continue;
      if (c.x < cam.minX - 30 || c.x > cam.maxX + 30 || c.y < cam.minY - 30 || c.y > cam.maxY + 30) continue;
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.angle);
      ctx.fillStyle = 'rgba(16, 20, 22, 0.34)';
      ctx.fillRect(-10, -8, 26, 26);
      ctx.fillStyle = '#b97b3e';
      ctx.fillRect(-13, -13, 26, 26);
      ctx.strokeStyle = '#603b1a';
      ctx.lineWidth = 2.4;
      ctx.strokeRect(-13, -13, 26, 26);
      ctx.beginPath();
      ctx.moveTo(-13, -13);
      ctx.lineTo(13, 13);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawShards(ctx, shards, time, cam) {
    for (let i = 0; i < shards.length; i++) {
      const s = shards[i];
      if (s.collected) continue;
      if (s.x < cam.minX - 50 || s.x > cam.maxX + 50 || s.y < cam.minY - 50 || s.y > cam.maxY + 50) continue;
      const bob = Math.sin(time * 3.8 + i) * 5;
      const g = ctx.createRadialGradient(s.x, s.y + bob, 2, s.x, s.y + bob, 34);
      g.addColorStop(0, 'rgba(130, 244, 255, 0.92)');
      g.addColorStop(0.5, 'rgba(56, 200, 255, 0.35)');
      g.addColorStop(1, 'rgba(56, 200, 255, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(s.x, s.y + bob, 34, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(s.x, s.y + bob);
      ctx.rotate(Math.sin(time * 2 + i) * 0.25);
      ctx.fillStyle = '#4be8ff';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -14);
      ctx.lineTo(9, 0);
      ctx.lineTo(0, 14);
      ctx.lineTo(-9, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawRouteChevrons(ctx, route, time) {
    if (!route || route.length < 2) return;
    ctx.save();
    const spacing = 68;
    const offset = (time * 88) % spacing;
    let carry = offset;
    for (let i = 0; i < route.length - 1; i++) {
      const a = route[i];
      const b = route[i + 1];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy);
      if (len < 1) continue;
      const ang = Math.atan2(dy, dx);
      // Soft glowing gold rail underneath
      ctx.strokeStyle = 'rgba(255, 202, 74, 0.3)';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();

      let d = carry;
      while (d < len) {
        const px = a.x + (dx / len) * d;
        const py = a.y + (dy / len) * d;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(ang);
        ctx.beginPath();
        ctx.moveTo(12, 0);
        ctx.lineTo(-9, -8);
        ctx.lineTo(-4, 0);
        ctx.lineTo(-9, 8);
        ctx.closePath();
        ctx.strokeStyle = '#2d1b04';
        ctx.lineWidth = 4.2;
        ctx.lineJoin = 'round';
        ctx.stroke();
        ctx.fillStyle = '#ffe066';
        ctx.fill();
        ctx.restore();
        d += spacing;
      }
      carry = d - len;
    }
    ctx.restore();
  }

  function drawQuestPillar(ctx, target, time, color) {
    if (!target) return;
    const x = target.x;
    const y = target.y;
    const pulse = (time * 0.85) % 1;
    const pulse2 = (pulse + 0.5) % 1;
    ctx.save();

    // Warm glowing ground pool at target base
    const baseG = ctx.createRadialGradient(x, y, 6, x, y, 68);
    baseG.addColorStop(0, 'rgba(255, 244, 178, 0.82)');
    baseG.addColorStop(0.45, 'rgba(255, 192, 54, 0.42)');
    baseG.addColorStop(1, 'rgba(255, 170, 32, 0)');
    ctx.fillStyle = baseG;
    ctx.beginPath();
    ctx.arc(x, y, 68, 0, Math.PI * 2);
    ctx.fill();

    // Dual staggered pulsing concentric rings with dark backing for contrast on bright stone
    [pulse, pulse2].forEach(function (p) {
      const r = 24 + p * 66;
      const a = Math.max(0, 1 - p);
      ctx.strokeStyle = 'rgba(58, 34, 4, ' + (a * 0.48) + ')';
      ctx.lineWidth = 7.5;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 224, 96, ' + (a * 0.95) + ')';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.stroke();
    });

    // Crisp inner target ring
    ctx.strokeStyle = '#3a2204';
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.arc(x, y, 30, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#ffdf66';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(x, y, 30, 0, Math.PI * 2);
    ctx.stroke();

    // Tall bright golden vertical light pillar reaching into the sky
    const colW = 58 + Math.sin(time * 3.2) * 5;
    const pillarH = 380;
    const pg = ctx.createLinearGradient(x, y, x, y - pillarH);
    pg.addColorStop(0, color || 'rgba(255, 226, 108, 0.88)');
    pg.addColorStop(0.35, 'rgba(255, 190, 56, 0.56)');
    pg.addColorStop(0.75, 'rgba(255, 170, 42, 0.24)');
    pg.addColorStop(1, 'rgba(255, 170, 42, 0)');
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.moveTo(x - colW * 0.56, y + 6);
    ctx.lineTo(x + colW * 0.56, y + 6);
    ctx.lineTo(x + colW * 0.34, y - pillarH);
    ctx.lineTo(x - colW * 0.34, y - pillarH);
    ctx.closePath();
    ctx.fill();

    // Bright ivory-gold inner core beam
    const coreG = ctx.createLinearGradient(x, y, x, y - pillarH * 0.92);
    coreG.addColorStop(0, 'rgba(255, 252, 224, 0.92)');
    coreG.addColorStop(0.45, 'rgba(255, 224, 118, 0.52)');
    coreG.addColorStop(1, 'rgba(255, 210, 88, 0)');
    ctx.fillStyle = coreG;
    ctx.beginPath();
    ctx.moveTo(x - 13, y + 4);
    ctx.lineTo(x + 13, y + 4);
    ctx.lineTo(x + 6, y - pillarH * 0.92);
    ctx.lineTo(x - 6, y - pillarH * 0.92);
    ctx.closePath();
    ctx.fill();

    // Subtle rising shimmer rim lines
    const rimG = ctx.createLinearGradient(x, y, x, y - pillarH * 0.78);
    rimG.addColorStop(0, 'rgba(255, 240, 150, 0.7)');
    rimG.addColorStop(1, 'rgba(255, 210, 88, 0)');
    ctx.strokeStyle = rimG;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - colW * 0.5, y);
    ctx.lineTo(x - colW * 0.34, y - pillarH * 0.78);
    ctx.moveTo(x + colW * 0.5, y);
    ctx.lineTo(x + colW * 0.34, y - pillarH * 0.78);
    ctx.stroke();

    // Floating quest diamond above target with halo
    const dy = y - 78 + Math.sin(time * 4) * 5;
    const dg = ctx.createRadialGradient(x, dy, 2, x, dy, 28);
    dg.addColorStop(0, 'rgba(255, 244, 168, 0.9)');
    dg.addColorStop(1, 'rgba(255, 190, 56, 0)');
    ctx.fillStyle = dg;
    ctx.beginPath();
    ctx.arc(x, dy, 28, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffe97a';
    ctx.strokeStyle = '#331e04';
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.moveTo(x, dy - 19);
    ctx.lineTo(x + 14, dy);
    ctx.lineTo(x, dy + 19);
    ctx.lineTo(x - 14, dy);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawTireTracks(ctx, tracks) {
    if (!tracks.length) return;
    ctx.save();
    for (let i = 0; i < tracks.length; i++) {
      const tr = tracks[i];
      ctx.fillStyle = 'rgba(72, 54, 34, ' + tr.life * 0.36 + ')';
      ctx.save();
      ctx.translate(tr.x, tr.y);
      ctx.rotate(tr.angle);
      ctx.fillRect(-5, -2.5, 10, 5);
      ctx.restore();
    }
    ctx.restore();
  }

  function drawSunbuggy(ctx, v, duskAmt, time) {
    ctx.save();
    ctx.translate(v.x, v.y);
    ctx.rotate(v.angle);

    // Warm headlight cones
    if (duskAmt > 0.15 || v.boosting || v.hasDriver) {
      const alpha = 0.18 + duskAmt * 0.32;
      const hg = ctx.createLinearGradient(34, 0, 260, 0);
      hg.addColorStop(0, 'rgba(255, 244, 178, ' + alpha + ')');
      hg.addColorStop(1, 'rgba(255, 232, 130, 0)');
      ctx.fillStyle = hg;
      ctx.beginPath();
      ctx.moveTo(34, -18);
      ctx.lineTo(260, -76);
      ctx.lineTo(260, 76);
      ctx.lineTo(34, 18);
      ctx.closePath();
      ctx.fill();
    }

    // Turbo boost flame jet
    if (v.boosting) {
      const fl = 42 + Math.sin(time * 42) * 14;
      const fg = ctx.createLinearGradient(-46, 0, -46 - fl, 0);
      fg.addColorStop(0, '#fff9d6');
      fg.addColorStop(0.35, '#ffbb33');
      fg.addColorStop(0.75, '#ff531a');
      fg.addColorStop(1, 'rgba(255, 40, 10, 0)');
      ctx.fillStyle = fg;
      [-11, 11].forEach(function (oy) {
        ctx.beginPath();
        ctx.moveTo(-45, oy - 7);
        ctx.lineTo(-46 - fl, oy);
        ctx.lineTo(-45, oy + 7);
        ctx.closePath();
        ctx.fill();
      });
    }

    // Long vehicle cast shadow
    ctx.fillStyle = 'rgba(14, 22, 28, 0.44)';
    ctx.beginPath();
    ctx.roundRect(-48, -24, 104, 58, 16);
    ctx.fill();

    // Chunky rubber tires (96px long overall vehicle)
    ctx.fillStyle = '#1f2329';
    [[-30, -26], [-30, 16], [20, -25], [20, 15]].forEach(function (w) {
      ctx.beginPath();
      ctx.roundRect(w[0], w[1], 24, 11, 4);
      ctx.fill();
      ctx.strokeStyle = '#585f6b';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    });

    // Brass chassis & ember body panels
    ctx.fillStyle = '#c8501f';
    ctx.strokeStyle = '#331c0d';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.roundRect(-44, -22, 92, 44, 12);
    ctx.fill();
    ctx.stroke();

    // Hood taper & brass racing stripe
    ctx.fillStyle = '#f28c2b';
    ctx.beginPath();
    ctx.roundRect(-18, -17, 58, 34, 9);
    ctx.fill();
    ctx.fillStyle = '#f4cb60';
    ctx.fillRect(-40, -5, 82, 10);

    // Exhaust pipes at rear
    ctx.fillStyle = '#c7a455';
    ctx.fillRect(-48, -15, 8, 7);
    ctx.fillRect(-48, 8, 8, 7);

    // Open cockpit & driver
    ctx.fillStyle = '#212b33';
    ctx.beginPath();
    ctx.roundRect(-24, -14, 30, 28, 6);
    ctx.fill();
    if (v.hasDriver) {
      ctx.fillStyle = '#178287';
      ctx.beginPath();
      ctx.arc(-8, 0, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2b2420';
      ctx.beginPath();
      ctx.arc(-8, 0, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#d4a652';
      ctx.beginPath();
      ctx.arc(-8, 0, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Glowing tinted windshield
    ctx.fillStyle = '#8ce3f5';
    ctx.strokeStyle = '#3c4b54';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(6, -15, 11, 30, 4);
    ctx.fill();
    ctx.stroke();

    // Brass headlights
    ctx.fillStyle = '#fff3b8';
    ctx.beginPath();
    ctx.arc(46, -13, 4.5, 0, Math.PI * 2);
    ctx.arc(46, 13, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawHero(ctx, p, wisps, duskAmt, time) {
    // Draw orbiting collected Ember Shard wisps first
    for (let i = 0; i < wisps.length; i++) {
      const w = wisps[i];
      const wg = ctx.createRadialGradient(w.x, w.y, 1, w.x, w.y, 18);
      wg.addColorStop(0, 'rgba(190, 252, 255, 0.95)');
      wg.addColorStop(0.5, 'rgba(58, 212, 255, 0.45)');
      wg.addColorStop(1, 'rgba(58, 212, 255, 0)');
      ctx.fillStyle = wg;
      ctx.beginPath();
      ctx.arc(w.x, w.y, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(w.x, w.y, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }

    const bob = p.moving ? Math.sin(time * 12) * 3 : Math.sin(time * 2.5) * 1;
    const x = p.x;
    const y = p.y;
    const scale = 1.5;

    ctx.save();
    // Lantern warm glow pool (stronger & warmer)
    if (p.lanternOn) {
      const lx = x + Math.cos(p.angle) * 20 * scale;
      const ly = y - 2 * scale + Math.sin(p.angle) * 10 * scale + bob * 0.5;
      const lrad = 114 + duskAmt * 66;
      const lg = ctx.createRadialGradient(lx, ly, 6, lx, ly, lrad);
      lg.addColorStop(0, 'rgba(255, 236, 148, ' + (0.78 + duskAmt * 0.2) + ')');
      lg.addColorStop(0.32, 'rgba(255, 186, 56, ' + (0.42 + duskAmt * 0.2) + ')');
      lg.addColorStop(0.68, 'rgba(255, 132, 28, 0.16)');
      lg.addColorStop(1, 'rgba(255, 120, 20, 0)');
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.arc(lx, ly, lrad, 0, Math.PI * 2);
      ctx.fill();
    }

    // Soft ground shadow (scaled 1.5x)
    ctx.fillStyle = 'rgba(14, 22, 24, 0.44)';
    ctx.beginPath();
    ctx.ellipse(x + 9, y + 26, 25, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(x, y + bob);
    ctx.scale(scale, scale);
    // Boots
    const step = p.moving ? Math.sin(time * 12) * 4 : 0;
    ctx.fillStyle = '#3b2b20';
    ctx.beginPath();
    ctx.arc(-6, 14 + step, 5, 0, Math.PI * 2);
    ctx.arc(6, 14 - step, 5, 0, Math.PI * 2);
    ctx.fill();

    // Deep teal courier cloak (~66px world silhouette at 1.5x)
    ctx.fillStyle = '#126e75';
    ctx.strokeStyle = '#0a2f33';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-16, 12);
    ctx.quadraticCurveTo(-15, -10, 0, -14);
    ctx.quadraticCurveTo(15, -10, 16, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Flowing gold scarf
    ctx.fillStyle = '#f5be48';
    ctx.beginPath();
    ctx.roundRect(-11, -12, 22, 7, 3);
    ctx.fill();

    // Head
    ctx.fillStyle = '#f5d2b0';
    ctx.beginPath();
    ctx.arc(0, -16, 9, 0, Math.PI * 2);
    ctx.fill();

    // Wide-brimmed traveler hat
    ctx.fillStyle = '#2d3b42';
    ctx.strokeStyle = '#12191d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, -21, 15, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#41555e';
    ctx.beginPath();
    ctx.arc(0, -24, 8, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f5be48';
    ctx.fillRect(-8, -22, 16, 2.8);

    // Held brass lantern
    if (p.lanternOn) {
      const lx = Math.cos(p.angle) * 20;
      const ly = Math.sin(p.angle) * 10 - 2;
      ctx.fillStyle = '#5c4120';
      ctx.fillRect(lx - 4, ly - 5, 8, 10);
      ctx.fillStyle = '#fff3b0';
      ctx.beginPath();
      ctx.arc(lx, ly, 4.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawNpc(ctx, n, time, cam) {
    const bob = Math.sin(time * 2.8 + n.homeX * 0.01) * 1.5;
    const scale = 1.5;
    ctx.save();
    ctx.fillStyle = 'rgba(14, 22, 26, 0.38)';
    ctx.beginPath();
    ctx.ellipse(n.x + 7, n.y + 23, 21, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(n.x, n.y + bob);
    ctx.scale(scale, scale);
    ctx.fillStyle = n.cloak;
    ctx.strokeStyle = '#1a1a1a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-13, 12);
    ctx.quadraticCurveTo(-12, -8, 0, -11);
    ctx.quadraticCurveTo(12, -8, 13, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f4d1ae';
    ctx.beginPath();
    ctx.arc(0, -13, 8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = n.hat;
    ctx.beginPath();
    ctx.ellipse(0, -18, 11, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Name tag pill (clamped/hidden near viewport edges so it never clips)
    if (cam) {
      const edgePad = 36 / (cam.zoom || 1);
      if (n.x < cam.minX + edgePad || n.x > cam.maxX - edgePad || n.y < cam.minY + edgePad || n.y > cam.maxY - edgePad) {
        return;
      }
    }
    ctx.save();
    ctx.font = '700 12px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const tw = ctx.measureText(n.name).width;
    const pw = tw + 16;
    const ph = 20;
    let px = n.x - pw / 2;
    let py = n.y - 62;
    if (cam) {
      const m = 12 / (cam.zoom || 1);
      px = Math.max(cam.minX + m, Math.min(cam.maxX - m - pw, px));
      py = Math.max(cam.minY + m, Math.min(cam.maxY - m - ph, py));
    }
    ctx.fillStyle = 'rgba(13, 21, 28, 0.86)';
    ctx.strokeStyle = 'rgba(242, 199, 94, 0.55)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(px, py, pw, ph, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffe9b2';
    ctx.fillText(n.name, px + pw / 2, py + ph / 2 + 0.5);
    ctx.restore();
  }

  function drawDialogueBubble(ctx, npc, text, offsetX) {
    if (!npc || !text) return;
    ctx.save();
    ctx.font = '600 12.5px "Trebuchet MS", sans-serif';
    const maxW = 248;
    const words = text.split(' ');
    const lines = [];
    let cur = '';
    for (let i = 0; i < words.length; i++) {
      const test = cur ? cur + ' ' + words[i] : words[i];
      if (ctx.measureText(test).width > maxW && cur) {
        lines.push(cur);
        cur = words[i];
      } else {
        cur = test;
      }
    }
    if (cur) lines.push(cur);
    const bw = maxW + 24;
    const bh = lines.length * 17 + 28;
    const bx = npc.x - bw / 2 + (offsetX || 0);
    const by = npc.y - 76 - bh;

    ctx.fillStyle = 'rgba(14, 23, 30, 0.94)';
    ctx.strokeStyle = '#f2c75e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 12);
    ctx.fill();
    ctx.stroke();

    // Tail triangle
    ctx.beginPath();
    ctx.moveTo(npc.x - 8, by + bh);
    ctx.lineTo(npc.x + 8, by + bh);
    ctx.lineTo(npc.x, by + bh + 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffd166';
    ctx.font = '800 10.5px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(npc.name.toUpperCase(), bx + 12, by + 15);
    ctx.fillStyle = '#f7f2e4';
    ctx.font = '600 12px "Trebuchet MS", sans-serif';
    for (let i = 0; i < lines.length; i++) {
      ctx.fillText(lines[i], bx + 12, by + 33 + i * 17);
    }
    ctx.restore();
  }

  function drawWildlife(ctx, wildlife, time, cam) {
    for (let i = 0; i < wildlife.length; i++) {
      const w = wildlife[i];
      if (w.x < cam.minX - 60 || w.x > cam.maxX + 60 || w.y < cam.minY - 60 || w.y > cam.maxY + 60) continue;
      ctx.save();
      if (w.kind === 'deer') {
        ctx.translate(w.x, w.y);
        ctx.rotate(w.dir);
        ctx.fillStyle = 'rgba(12, 20, 18, 0.3)';
        ctx.beginPath();
        ctx.ellipse(2, 6, 15, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#b5743c';
        ctx.beginPath();
        ctx.ellipse(0, 0, 14, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff0d6';
        ctx.beginPath();
        ctx.arc(-13, 0, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#9c5f2e';
        ctx.beginPath();
        ctx.arc(14, 0, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#603b1c';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(15, -4);
        ctx.lineTo(22, -10);
        ctx.moveTo(15, 4);
        ctx.lineTo(22, 10);
        ctx.stroke();
      } else if (w.kind === 'rabbit') {
        const hop = Math.abs(Math.sin(time * 7 + (w.hop || 0))) * 4;
        ctx.fillStyle = 'rgba(12, 20, 18, 0.25)';
        ctx.beginPath();
        ctx.ellipse(w.x + 2, w.y + 4, 6, 3.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f2ede4';
        ctx.beginPath();
        ctx.ellipse(w.x, w.y - hop, 6, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(w.x + 4, w.y - 4 - hop, 3, 0, Math.PI * 2);
        ctx.fill();
      } else if (w.kind === 'bird') {
        const ang = Math.atan2(w.vy, w.vx);
        const wing = Math.sin(time * 9 + w.flap) * 7;
        // Ground shadow
        ctx.fillStyle = 'rgba(12, 20, 26, 0.22)';
        ctx.beginPath();
        ctx.ellipse(w.x + 18, w.y + w.alt * 0.72, 10, 4, ang, 0, Math.PI * 2);
        ctx.fill();
        ctx.translate(w.x, w.y);
        ctx.rotate(ang);
        ctx.strokeStyle = '#25323c';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-10, -wing);
        ctx.quadraticCurveTo(-2, -10, 4, 0);
        ctx.quadraticCurveTo(-2, 10, -10, wing);
        ctx.stroke();
        ctx.fillStyle = '#eef4f8';
        ctx.beginPath();
        ctx.ellipse(0, 0, 7, 3, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (w.kind === 'butterfly') {
        const fl = Math.abs(Math.sin(time * 14 + w.phase));
        ctx.fillStyle = w.color;
        ctx.beginPath();
        ctx.ellipse(w.x - 3 * fl, w.y, 4 * fl + 1, 3, -0.3, 0, Math.PI * 2);
        ctx.ellipse(w.x + 3 * fl, w.y, 4 * fl + 1, 3, 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawClouds(ctx, clouds, cam) {
    ctx.save();
    ctx.fillStyle = 'rgba(18, 32, 46, 0.1)';
    for (let i = 0; i < clouds.length; i++) {
      const c = clouds[i];
      if (c.x + c.rx < cam.minX || c.x - c.rx > cam.maxX || c.y + c.ry < cam.minY || c.y - c.ry > cam.maxY) continue;
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, c.rx, c.ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawParticles(ctx, particles) {
    for (let i = 0; i < particles.length; i++) {
      const pt = particles[i];
      const a = Math.max(0, Math.min(1, pt.life / pt.maxLife));
      ctx.globalAlpha = a;
      if (pt.shape === 'streak') {
        const ang = pt.angle != null ? pt.angle : Math.atan2(pt.vy, pt.vx);
        const len = pt.len || (pt.size * 3.2);
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(ang);
        ctx.strokeStyle = 'rgba(20, 14, 8, 0.45)';
        ctx.lineWidth = pt.size + 2.8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-len, 0);
        ctx.lineTo(0, 0);
        ctx.stroke();
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = pt.size;
        ctx.beginPath();
        ctx.moveTo(-len, 0);
        ctx.lineTo(0, 0);
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(2.2, pt.size * 0.48), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (pt.shape === 'confetti') {
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.angle || 0);
        ctx.fillStyle = pt.color;
        ctx.strokeStyle = 'rgba(24, 16, 10, 0.55)';
        ctx.lineWidth = 1.6;
        const w = pt.size * 1.9;
        const h = pt.size * 0.85;
        ctx.fillRect(-w / 2, -h / 2, w, h);
        ctx.strokeRect(-w / 2, -h / 2, w, h);
        ctx.restore();
      } else if (pt.shape === 'star') {
        const r = pt.size * (0.65 + 0.35 * a);
        const g = ctx.createRadialGradient(pt.x, pt.y, 1, pt.x, pt.y, r * 2.1);
        g.addColorStop(0, pt.color);
        g.addColorStop(1, 'rgba(255, 220, 120, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, r * 2.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.angle || 0);
        ctx.fillStyle = pt.color;
        ctx.strokeStyle = 'rgba(28, 18, 8, 0.55)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        for (let k = 0; k < 8; k++) {
          const rad = k % 2 === 0 ? r * 1.35 : r * 0.48;
          const ka = (k * Math.PI) / 4;
          if (k === 0) ctx.moveTo(Math.cos(ka) * rad, Math.sin(ka) * rad);
          else ctx.lineTo(Math.cos(ka) * rad, Math.sin(ka) * rad);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else {
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size * (0.4 + 0.6 * a), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawFireflies(ctx, time, cam, duskAmt) {
    if (duskAmt < 0.18) return;
    ctx.save();
    const alpha = Math.min(0.9, (duskAmt - 0.18) * 1.4);
    for (let i = 0; i < 36; i++) {
      const fx = cam.minX + ((i * 211 + Math.sin(time * 0.7 + i) * 70) % Math.max(1, cam.maxX - cam.minX));
      const fy = cam.minY + ((i * 173 + Math.cos(time * 0.9 + i * 1.7) * 55) % Math.max(1, cam.maxY - cam.minY));
      const glow = 0.4 + 0.6 * Math.sin(time * 4 + i * 2.1);
      ctx.fillStyle = 'rgba(255, 240, 128, ' + (alpha * glow) + ')';
      ctx.beginPath();
      ctx.arc(fx, fy, 2.4 + glow * 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawEdgeArrow(ctx, target, playerX, playerY, viewW, viewH, cam) {
    if (!target) return;
    const sx = (target.x - cam.x) * cam.zoom + viewW / 2;
    const sy = (target.y - cam.y) * cam.zoom + viewH / 2;
    if (sx > 60 && sx < viewW - 60 && sy > 70 && sy < viewH - 80) return;

    const dx = sx - viewW / 2;
    const dy = sy - viewH / 2;
    const ang = Math.atan2(dy, dx);
    const padX = viewW / 2 - 76;
    const padY = viewH / 2 - 86;
    const scale = Math.min(Math.abs(padX / (dx || 0.001)), Math.abs(padY / (dy || 0.001)));
    const ax = Math.max(76, Math.min(viewW - 76, viewW / 2 + dx * scale));
    const maxBottom = ax > viewW - 300 ? viewH - 212 : viewH - 138;
    const ay = Math.max(96, Math.min(maxBottom, viewH / 2 + dy * scale));
    const meters = Math.round(Math.hypot(target.x - playerX, target.y - playerY) / 10);

    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(ang);
    ctx.fillStyle = 'rgba(13, 22, 29, 0.9)';
    ctx.strokeStyle = '#ffd15e';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(-14, -13);
    ctx.lineTo(-8, 0);
    ctx.lineTo(-14, 13);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.font = '700 11px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    const px = Math.max(38, Math.min(viewW - 38, ax));
    ctx.fillStyle = 'rgba(13, 22, 29, 0.88)';
    ctx.strokeStyle = 'rgba(255, 209, 94, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(px - 24, ay + 16, 48, 17, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffe292';
    ctx.fillText(meters + 'm', px, ay + 28);
    ctx.restore();
  }

  function drawAtmosphereGrade(ctx, viewW, viewH, duskAmt, time) {
    // Golden-hour warmth + twilight tint
    if (duskAmt < 0.45) {
      const golden = 1 - Math.abs(duskAmt - 0.16) / 0.35;
      if (golden > 0) {
        ctx.fillStyle = 'rgba(255, 170, 56, ' + (golden * 0.09) + ')';
        ctx.fillRect(0, 0, viewW, viewH);
      }
    } else {
      ctx.fillStyle = 'rgba(16, 26, 62, ' + ((duskAmt - 0.45) * 0.48) + ')';
      ctx.fillRect(0, 0, viewW, viewH);
    }

    // Subtle drifting sunlight haze corner
    const sx = viewW * 0.82 + Math.sin(time * 0.1) * 18;
    const sunG = ctx.createRadialGradient(sx, 0, 20, sx, 0, viewW * 0.65);
    sunG.addColorStop(0, 'rgba(255, 222, 138, ' + (0.14 * (1 - duskAmt * 0.7)) + ')');
    sunG.addColorStop(1, 'rgba(255, 200, 100, 0)');
    ctx.fillStyle = sunG;
    ctx.fillRect(0, 0, viewW, viewH);

    // Cinema vignette framing the center
    const vg = ctx.createRadialGradient(viewW / 2, viewH / 2, viewH * 0.38, viewW / 2, viewH / 2, viewW * 0.68);
    vg.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vg.addColorStop(1, 'rgba(6, 12, 18, 0.36)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, viewW, viewH);
  }

  EV.renderEntities = {
    drawBoostPads: drawBoostPads,
    drawCrates: drawCrates,
    drawShards: drawShards,
    drawRouteChevrons: drawRouteChevrons,
    drawQuestPillar: drawQuestPillar,
    drawTireTracks: drawTireTracks,
    drawSunbuggy: drawSunbuggy,
    drawHero: drawHero,
    drawNpc: drawNpc,
    drawDialogueBubble: drawDialogueBubble,
    drawWildlife: drawWildlife,
    drawClouds: drawClouds,
    drawParticles: drawParticles,
    drawFireflies: drawFireflies,
    drawEdgeArrow: drawEdgeArrow,
    drawAtmosphereGrade: drawAtmosphereGrade,
  };
})(window);
