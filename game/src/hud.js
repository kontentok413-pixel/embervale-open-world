// HUD updates, compass ribbon, always-on minimap, and full-screen interactive Atlas map.
(function createHudModule(global) {
  'use strict';

  const Embervale = global.Embervale;
  const W = Embervale.worldData;
  const { clamp } = Embervale.core;

  function formatClock(timeOfDay) {
    const totalMinutes = Math.floor(((timeOfDay % 1) + 1) % 1 * 24 * 60);
    const h24 = Math.floor(totalMinutes / 60);
    const m = totalMinutes % 60;
    const suffix = h24 >= 12 ? 'PM' : 'AM';
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${suffix}`;
  }

  function createHudController() {
    const el = {
      hudLayer: document.getElementById('hud-layer'),
      questStepCount: document.getElementById('quest-step-count'),
      questTitle: document.getElementById('quest-title'),
      questDesc: document.getElementById('quest-desc'),
      questDistance: document.getElementById('quest-distance'),
      beaconProgress: document.getElementById('beacon-progress'),
      shardProgress: document.getElementById('shard-progress'),
      questPips: document.getElementById('quest-pips'),
      compassStrip: document.getElementById('compass-strip'),
      compassTarget: document.getElementById('compass-target'),
      clockDisplay: document.getElementById('clock-display'),
      bannerToast: document.getElementById('banner-toast'),
      bannerKicker: document.getElementById('banner-kicker'),
      bannerTitle: document.getElementById('banner-title'),
      bannerSub: document.getElementById('banner-sub'),
      dialogueBox: document.getElementById('dialogue-box'),
      dialogueSpeaker: document.getElementById('dialogue-speaker'),
      dialogueText: document.getElementById('dialogue-text'),
      modePill: document.getElementById('mode-pill'),
      speedReadout: document.getElementById('speed-readout'),
      landmarkReadout: document.getElementById('landmark-readout'),
      barHealth: document.getElementById('bar-health'),
      barEnergy: document.getElementById('bar-energy'),
      barEnergyLabel: document.getElementById('bar-energy-label'),
      minimapCanvas: document.getElementById('minimap-canvas'),
      fullmapCanvas: document.getElementById('fullmap-canvas'),
      atlasStats: document.getElementById('atlas-stats'),
      btnMute: document.getElementById('btn-mute'),
      victoryStats: document.getElementById('victory-stats'),
    };

    const miniCtx = el.minimapCanvas.getContext('2d');
    const fullCtx = el.fullmapCanvas.getContext('2d');

    function drawMapContent(ctx, width, height, terrainCanvas, state, routePoints, isFull) {
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(terrainCanvas, 0, 0, width, height);

      const sx = width / W.WORLD_WIDTH;
      const sy = height / W.WORLD_HEIGHT;

      // River ribbon.
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#3398a6';
      ctx.lineWidth = isFull ? 20 : 5.5;
      ctx.beginPath();
      for (let i = 0; i < W.riverPolyline.length; i++) {
        const px = W.riverPolyline[i][0] * sx;
        const py = W.riverPolyline[i][1] * sy;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      // Roads.
      ctx.strokeStyle = isFull ? '#ead8ac' : 'rgba(244, 228, 186, 0.85)';
      ctx.lineWidth = isFull ? 6.5 : 2.1;
      for (let r = 0; r < W.ROAD_SEGMENTS.length; r++) {
        const pts = W.ROAD_SEGMENTS[r].points;
        ctx.beginPath();
        for (let i = 0; i < pts.length; i++) {
          const px = pts[i][0] * sx;
          const py = pts[i][1] * sy;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }

      // Bridges.
      ctx.fillStyle = '#998b74';
      for (let i = 0; i < W.BRIDGES.length; i++) {
        const b = W.BRIDGES[i];
        ctx.fillRect(
          b.x * sx - (isFull ? 18 : 6),
          b.y * sy - (isFull ? 7 : 2.6),
          isFull ? 36 : 12,
          isFull ? 14 : 5.2
        );
      }

      // Active route polyline.
      if (routePoints && routePoints.length >= 2) {
        ctx.strokeStyle = '#472c08';
        ctx.lineWidth = isFull ? 7.5 : 3.6;
        ctx.setLineDash(isFull ? [14, 9] : [6, 4]);
        ctx.beginPath();
        for (let i = 0; i < routePoints.length; i++) {
          const px = routePoints[i][0] * sx;
          const py = routePoints[i][1] * sy;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();

        ctx.strokeStyle = '#ffd242';
        ctx.lineWidth = isFull ? 4.2 : 2.1;
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Biome labels & cartographic terrain glyphs on full atlas.
      if (isFull) {
        // Pine glyphs in Bramblewood Forest.
        ctx.fillStyle = 'rgba(28, 72, 38, 0.48)';
        const pines = [[110, 88], [148, 128], [218, 76], [260, 146], [190, 185], [304, 96]];
        for (let i = 0; i < pines.length; i++) {
          const tx = pines[i][0];
          const ty = pines[i][1];
          ctx.beginPath();
          ctx.moveTo(tx, ty - 11);
          ctx.lineTo(tx + 8, ty + 5);
          ctx.lineTo(tx - 8, ty + 5);
          ctx.closePath();
          ctx.fill();
        }
        // Mountain chevron peaks in Cinderpeak Highlands.
        ctx.strokeStyle = 'rgba(72, 60, 48, 0.44)';
        ctx.lineWidth = 2.4;
        const peaks = [[760, 96], [890, 74], [955, 118], [912, 198], [712, 142], [992, 168]];
        for (let i = 0; i < peaks.length; i++) {
          const mx = peaks[i][0];
          const my = peaks[i][1];
          ctx.beginPath();
          ctx.moveTo(mx - 14, my + 9);
          ctx.lineTo(mx, my - 9);
          ctx.lineTo(mx + 14, my + 9);
          ctx.stroke();
        }
        // Sea wave lines in Suncrest Coast ocean.
        ctx.strokeStyle = 'rgba(218, 248, 252, 0.36)';
        ctx.lineWidth = 2;
        const waves = [[895, 505], [965, 488], [935, 536], [1015, 522], [848, 540]];
        for (let i = 0; i < waves.length; i++) {
          const wvx = waves[i][0];
          const wvy = waves[i][1];
          ctx.beginPath();
          ctx.moveTo(wvx - 16, wvy);
          ctx.quadraticCurveTo(wvx - 8, wvy - 5, wvx, wvy);
          ctx.quadraticCurveTo(wvx + 8, wvy + 5, wvx + 16, wvy);
          ctx.stroke();
        }

        ctx.font = '800 13px "Trebuchet MS", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(42, 31, 18, 0.62)';
        for (let i = 0; i < W.BIOME_LABELS.length; i++) {
          const bl = W.BIOME_LABELS[i];
          ctx.fillText(bl.name, bl.x * sx, bl.y * sy);
        }
      }

      // Uncollected Ember Shards.
      for (let i = 0; i < W.SHARDS.length; i++) {
        const sh = W.SHARDS[i];
        if (state.collectedShards[sh.id]) continue;
        const px = sh.x * sx;
        const py = sh.y * sy;
        ctx.fillStyle = '#4be5f5';
        ctx.strokeStyle = '#124652';
        ctx.lineWidth = isFull ? 1.5 : 1;
        ctx.beginPath();
        const r = isFull ? 5.5 : 2.4;
        ctx.moveTo(px, py - r);
        ctx.lineTo(px + r * 0.85, py);
        ctx.lineTo(px, py + r);
        ctx.lineTo(px - r * 0.85, py);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Named Landmarks.
      for (let i = 0; i < W.LANDMARKS.length; i++) {
        const lm = W.LANDMARKS[i];
        const px = lm.x * sx;
        const py = lm.y * sy;
        const lit = lm.isBeacon && state.litBeacons[lm.id];
        ctx.fillStyle = lm.isBeacon ? (lit ? '#ffae2b' : '#7b8792') : '#fff6de';
        ctx.strokeStyle = '#332312';
        ctx.lineWidth = isFull ? 2 : 1.2;
        ctx.beginPath();
        ctx.arc(px, py, isFull ? (lm.isBeacon ? 8.5 : 6.5) : (lm.isBeacon ? 4 : 2.8), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        if (isFull) {
          ctx.font = '800 12px "Trebuchet MS", sans-serif';
          ctx.textAlign = 'center';
          const tw = ctx.measureText(lm.name).width;
          ctx.fillStyle = 'rgba(250, 243, 226, 0.90)';
          ctx.strokeStyle = '#9c722c';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.roundRect(px - tw * 0.5 - 7, py - 29, tw + 14, 18, 9);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#281d11';
          ctx.fillText(lm.name, px, py - 16);
        }
      }

      // Custom waypoint pin if set.
      if (state.customWaypoint) {
        const wx = state.customWaypoint.x * sx;
        const wy = state.customWaypoint.y * sy;
        ctx.fillStyle = '#d93c6a';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = isFull ? 2 : 1.2;
        ctx.beginPath();
        ctx.arc(wx, wy, isFull ? 7.5 : 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Sunbuggy position.
      if (!state.player.inVehicle) {
        const bx = state.buggy.x * sx;
        const by = state.buggy.y * sy;
        ctx.fillStyle = '#e85d2a';
        ctx.strokeStyle = '#fff5dc';
        ctx.lineWidth = isFull ? 2 : 1;
        ctx.fillRect(bx - (isFull ? 6 : 2.8), by - (isFull ? 4 : 2), isFull ? 12 : 5.6, isFull ? 8 : 4);
        ctx.strokeRect(bx - (isFull ? 6 : 2.8), by - (isFull ? 4 : 2), isFull ? 12 : 5.6, isFull ? 8 : 4);
      }

      // Player heading arrow.
      const ux = (state.player.inVehicle ? state.buggy.x : state.player.x) * sx;
      const uy = (state.player.inVehicle ? state.buggy.y : state.player.y) * sy;
      const heading = state.player.inVehicle ? state.buggy.angle : state.player.angle;
      ctx.save();
      ctx.translate(ux, uy);
      ctx.rotate(heading);
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#24180d';
      ctx.lineWidth = isFull ? 2.2 : 1.5;
      const sz = isFull ? 10 : 5.6;
      ctx.beginPath();
      ctx.moveTo(sz, 0);
      ctx.lineTo(-sz * 0.72, -sz * 0.65);
      ctx.lineTo(-sz * 0.35, 0);
      ctx.lineTo(-sz * 0.72, sz * 0.65);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Subtle parchment corner border on full atlas.
      if (isFull) {
        ctx.strokeStyle = 'rgba(130, 92, 34, 0.5)';
        ctx.lineWidth = 4;
        ctx.strokeRect(10, 10, width - 20, height - 20);
        // Simple compass rose in bottom-left corner.
        const rx = 58;
        const ry = height - 56;
        ctx.fillStyle = 'rgba(250, 243, 226, 0.90)';
        ctx.strokeStyle = '#8b6124';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(rx, ry, 28, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // South tip.
        ctx.fillStyle = '#968263';
        ctx.beginPath();
        ctx.moveTo(rx, ry + 18);
        ctx.lineTo(rx + 5, ry);
        ctx.lineTo(rx - 5, ry);
        ctx.closePath();
        ctx.fill();
        // North crimson needle.
        ctx.fillStyle = '#c84b2a';
        ctx.beginPath();
        ctx.moveTo(rx, ry - 18);
        ctx.lineTo(rx + 5.5, ry);
        ctx.lineTo(rx - 5.5, ry);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#2b1e10';
        ctx.font = '900 12px "Trebuchet MS", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('N', rx, ry - 34);
      }

      ctx.restore();
    }

    function updateCompass(state, target) {
      const actorX = state.player.inVehicle ? state.buggy.x : state.player.x;
      const actorY = state.player.inVehicle ? state.buggy.y : state.player.y;
      const heading = state.player.inVehicle ? state.buggy.angle : state.player.angle;
      const targetAngle = Math.atan2(target.y - actorY, target.x - actorX);
      const cardinals = [
        { label: 'E', angle: 0 },
        { label: 'SE', angle: Math.PI * 0.25 },
        { label: 'S', angle: Math.PI * 0.5 },
        { label: 'SW', angle: Math.PI * 0.75 },
        { label: 'W', angle: Math.PI },
        { label: 'NW', angle: -Math.PI * 0.75 },
        { label: 'N', angle: -Math.PI * 0.5 },
        { label: 'NE', angle: -Math.PI * 0.25 },
      ];

      let html = '';
      for (let i = 0; i < cardinals.length; i++) {
        let diff = cardinals[i].angle - heading;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        if (Math.abs(diff) > Math.PI * 0.55) continue;
        const pct = 50 + (diff / (Math.PI * 0.55)) * 46;
        html += `<span class="compass-tick" style="left:${pct.toFixed(1)}%">${cardinals[i].label}</span>`;
      }

      let tDiff = targetAngle - heading;
      while (tDiff > Math.PI) tDiff -= Math.PI * 2;
      while (tDiff < -Math.PI) tDiff += Math.PI * 2;
      const mPct = clamp(50 + (tDiff / (Math.PI * 0.55)) * 46, 6, 94);
      html += `<span class="compass-tick marker" style="left:${mPct.toFixed(1)}%">◆</span>`;

      el.compassStrip.innerHTML = html;
      el.compassTarget.textContent = target.label;
      el.clockDisplay.textContent = formatClock(state.timeOfDay);
    }

    function updateHud(state, terrainCanvas, routePoints, activeTarget, speedKmh) {
      const step = W.QUEST_STEPS[Math.min(state.questIndex, W.QUEST_STEPS.length - 1)];
      const actorX = state.player.inVehicle ? state.buggy.x : state.player.x;
      const actorY = state.player.inVehicle ? state.buggy.y : state.player.y;
      const distMeters = Math.round(Math.hypot(activeTarget.x - actorX, activeTarget.y - actorY) * 0.14);
      const litCount = Object.keys(state.litBeacons).filter((k) => state.litBeacons[k]).length;
      const shardCount = Object.keys(state.collectedShards).filter((k) => state.collectedShards[k]).length;

      el.questStepCount.textContent = `${Math.min(state.questIndex + 1, W.QUEST_STEPS.length)} / ${W.QUEST_STEPS.length}`;
      el.questTitle.textContent = state.questIndex >= W.QUEST_STEPS.length ? 'All Beacons Lit!' : step.title;
      el.questDesc.textContent = state.questIndex >= W.QUEST_STEPS.length
        ? 'Explore Embervale freely or restart from Hearthbrook.'
        : step.desc;
      el.questDistance.textContent = `${distMeters} m`;
      el.beaconProgress.textContent = `Beacons ${litCount}/3`;
      el.shardProgress.textContent = `Shards ${shardCount}/${W.SHARDS.length}`;
      el.atlasStats.textContent = `${litCount}/3 Beacons · ${shardCount}/${W.SHARDS.length} Shards`;

      let pips = '';
      for (let i = 0; i < W.QUEST_STEPS.length; i++) {
        const cls = i < state.questIndex ? 'done' : i === state.questIndex ? 'active' : '';
        pips += `<span class="quest-pip ${cls}"></span>`;
      }
      el.questPips.innerHTML = pips;

      // Status bars.
      const driving = state.player.inVehicle;
      el.modePill.textContent = driving ? 'SUNBUGGY' : 'ON FOOT';
      el.modePill.classList.toggle('driving', driving);
      el.speedReadout.textContent = `${Math.round(speedKmh)} km/h`;
      const near = W.findNearestLandmark(actorX, actorY);
      el.landmarkReadout.textContent = near.distance < 340 ? near.landmark.name : W.getPrimaryBiomeName(actorX, actorY);
      el.barHealth.style.width = `${clamp(state.player.health, 0, 100)}%`;
      if (driving) {
        el.barEnergyLabel.textContent = 'BOOST';
        el.barEnergy.className = 'bar-fill boost';
        el.barEnergy.style.width = `${clamp(state.buggy.boost, 0, 100)}%`;
      } else {
        el.barEnergyLabel.textContent = 'STAM';
        el.barEnergy.className = 'bar-fill stamina';
        el.barEnergy.style.width = `${clamp(state.player.stamina, 0, 100)}%`;
      }

      updateCompass(state, activeTarget);

      // Banner visibility.
      if (state.banner && state.banner.timer > 0) {
        el.bannerToast.classList.remove('hidden');
        el.bannerKicker.textContent = state.banner.kicker;
        el.bannerTitle.textContent = state.banner.title;
        el.bannerSub.textContent = state.banner.sub;
      } else {
        el.bannerToast.classList.add('hidden');
      }

      // Dialogue visibility.
      if (state.dialogue) {
        el.dialogueBox.classList.remove('hidden');
        el.dialogueSpeaker.textContent = state.dialogue.speaker;
        el.dialogueText.textContent = state.dialogue.text;
      } else {
        el.dialogueBox.classList.add('hidden');
      }

      // Render minimap and (if open) full Atlas map.
      drawMapContent(miniCtx, el.minimapCanvas.width, el.minimapCanvas.height, terrainCanvas, state, routePoints, false);
      if (state.mapOpen) {
        drawMapContent(fullCtx, el.fullmapCanvas.width, el.fullmapCanvas.height, terrainCanvas, state, routePoints, true);
      }
    }

    function updateMuteButton(isMuted) {
      el.btnMute.textContent = isMuted ? 'Audio: Off [N]' : 'Audio: On [N]';
    }

    function showVictoryStats(state) {
      const shardCount = Object.keys(state.collectedShards).filter((k) => state.collectedShards[k]).length;
      const mins = Math.floor(state.elapsedSeconds / 60);
      const secs = Math.floor(state.elapsedSeconds % 60);
      const km = (state.distanceTraveled * 0.00014).toFixed(1);
      el.victoryStats.innerHTML = `
        <div class="stat-tile"><div class="stat-value">${mins}:${String(secs).padStart(2, '0')}</div><div class="stat-label">Journey Time</div></div>
        <div class="stat-tile"><div class="stat-value">${shardCount}/${W.SHARDS.length}</div><div class="stat-label">Ember Shards</div></div>
        <div class="stat-tile"><div class="stat-value">${km} km</div><div class="stat-label">Distance</div></div>
      `;
    }

    function canvasPointToWorld(evt) {
      const rect = el.fullmapCanvas.getBoundingClientRect();
      const nx = clamp((evt.clientX - rect.left) / rect.width, 0, 1);
      const ny = clamp((evt.clientY - rect.top) / rect.height, 0, 1);
      return { x: nx * W.WORLD_WIDTH, y: ny * W.WORLD_HEIGHT };
    }

    return {
      el,
      updateHud,
      updateMuteButton,
      showVictoryStats,
      canvasPointToWorld,
    };
  }

  Embervale.hud = { createHudController };
})(window);
