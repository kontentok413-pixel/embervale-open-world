/* HUD controller: quest card, compass ribbon, speedometer, minimap, Atlas map, overlays. */
(function (global) {
  'use strict';

  const EV = global.EV = global.EV || {};

  function createHud(terrainCanvas) {
    const el = function (id) { return document.getElementById(id); };
    const ui = {
      questStep: el('quest-step-label'),
      questBiome: el('quest-biome-pill'),
      questTitle: el('quest-title'),
      questDesc: el('quest-desc'),
      questDist: el('quest-dist'),
      questBeacons: el('quest-beacons'),
      questShards: el('quest-shards'),
      questPips: el('quest-pips'),
      compassPanel: el('compass-panel'),
      compassMarks: el('compass-marks'),
      compassMarker: el('compass-marker'),
      compassTarget: el('compass-target'),
      compassClock: el('compass-clock'),
      speedDial: el('speed-dial'),
      speedVal: el('speed-val'),
      modeBadge: el('mode-badge'),
      locationName: el('location-name'),
      barLabelMain: el('bar-label-main'),
      barStamina: el('bar-stamina'),
      barBoost: el('bar-boost'),
      minimap: el('minimap-canvas'),
      minimapLabel: el('minimap-label'),
      atlasCanvas: el('atlas-canvas'),
      atlasCounters: el('atlas-counters'),
      atlasModal: el('atlas-modal'),
      helpModal: el('help-modal'),
      finaleModal: el('finale-modal'),
      titleBanner: el('title-banner'),
      toastBanner: el('toast-banner'),
      toastKicker: el('toast-kicker'),
      toastTitle: el('toast-title'),
      toastSub: el('toast-sub'),
      interactChip: el('interact-chip'),
      btnAudio: el('btn-audio'),
      btnLantern: el('btn-lantern'),
      statTime: el('stat-time'),
      statBeacons: el('stat-beacons'),
      statShards: el('stat-shards'),
      statDist: el('stat-dist'),
    };

    const miniCtx = ui.minimap.getContext('2d');
    const atlasCtx = ui.atlasCanvas.getContext('2d');
    const dialCtx = ui.speedDial.getContext('2d');

    // Pre-render static biome + road + bridge map layer once for crisp fast minimap/atlas
    const mapBase = document.createElement('canvas');
    mapBase.width = 1120;
    mapBase.height = 530;
    bakeMapLayer(mapBase, terrainCanvas);

    // Pre-build quest pips
    const pipCount = EV.world.QUESTS.length;
    ui.questPips.innerHTML = '';
    const pips = [];
    for (let i = 0; i < pipCount; i++) {
      const sp = document.createElement('span');
      sp.className = 'quest-pip';
      ui.questPips.appendChild(sp);
      pips.push(sp);
    }

    // Build compass ticks
    const cardinals = [
      { label: 'N', deg: -90 }, { label: 'NE', deg: -45 },
      { label: 'E', deg: 0 }, { label: 'SE', deg: 45 },
      { label: 'S', deg: 90 }, { label: 'SW', deg: 135 },
      { label: 'W', deg: 180 }, { label: 'NW', deg: -135 },
    ];
    ui.compassMarks.innerHTML = '';
    const tickEls = cardinals.map(function (c) {
      const s = document.createElement('span');
      s.className = 'cm-tick' + (c.label.length === 1 ? ' cardinal' : '');
      s.textContent = c.label;
      ui.compassMarks.appendChild(s);
      return { el: s, deg: c.deg };
    });

    function bakeMapLayer(canvas, terrain) {
      const wd = EV.world;
      const ctx = canvas.getContext('2d');
      const sx = canvas.width / wd.W;
      const sy = canvas.height / wd.H;
      ctx.drawImage(terrain, 0, 0, canvas.width, canvas.height);

      // Subtle dark vignette frame inside atlas for rich pop
      const g = ctx.createRadialGradient(canvas.width / 2, canvas.height / 2, 220, canvas.width / 2, canvas.height / 2, 660);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, 'rgba(8,14,20,0.28)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Subtle topographic grid lines
      ctx.strokeStyle = 'rgba(255, 245, 214, 0.08)';
      ctx.lineWidth = 1;
      for (let gx = 1280; gx < wd.W; gx += 1280) {
        ctx.beginPath();
        ctx.moveTo(gx * sx, 0);
        ctx.lineTo(gx * sx, canvas.height);
        ctx.stroke();
      }
      for (let gy = 1080; gy < wd.H; gy += 1080) {
        ctx.beginPath();
        ctx.moveTo(0, gy * sy);
        ctx.lineTo(canvas.width, gy * sy);
        ctx.stroke();
      }

      // Roads
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(42, 30, 16, 0.55)';
      ctx.lineWidth = 9;
      for (let r = 0; r < wd.ROADS.length; r++) {
        const pts = wd.ROADS[r].pts;
        ctx.beginPath();
        ctx.moveTo(pts[0][0] * sx, pts[0][1] * sy);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0] * sx, pts[i][1] * sy);
        ctx.stroke();
      }
      ctx.strokeStyle = '#ecd5a4';
      ctx.lineWidth = 5;
      for (let r = 0; r < wd.ROADS.length; r++) {
        const pts = wd.ROADS[r].pts;
        ctx.beginPath();
        ctx.moveTo(pts[0][0] * sx, pts[0][1] * sy);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0] * sx, pts[i][1] * sy);
        ctx.stroke();
      }

      // Bridge & ford ticks
      ctx.fillStyle = '#c8cace';
      ctx.strokeStyle = '#2c3035';
      ctx.lineWidth = 1.5;
      ctx.fillRect(3080 * sx - 12, 2140 * sy - 6, 24, 12);
      ctx.strokeRect(3080 * sx - 12, 2140 * sy - 6, 24, 12);
      ctx.fillStyle = '#b4804a';
      ctx.fillRect(3180 * sx - 11, 3160 * sy - 5, 22, 10);

      // Stylized highland mountain chevrons
      ctx.strokeStyle = 'rgba(236, 244, 255, 0.65)';
      ctx.lineWidth = 2.2;
      [[5050, 960], [5340, 740], [5920, 820], [6280, 1260], [4920, 1460]].forEach(function (m) {
        const mx = m[0] * sx, my = m[1] * sy;
        ctx.beginPath();
        ctx.moveTo(mx - 14, my + 8);
        ctx.lineTo(mx, my - 9);
        ctx.lineTo(mx + 14, my + 8);
        ctx.stroke();
      });
    }

    function drawSpeedDial(kmh, maxKmh, boosting) {
      const ctx = dialCtx;
      const cx = 42, cy = 42, r = 34;
      ctx.clearRect(0, 0, 84, 84);
      const start = Math.PI * 0.78;
      const end = Math.PI * 2.22;
      const frac = Math.max(0, Math.min(1, kmh / maxKmh));

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(cx, cy, r, start, end);
      ctx.stroke();

      const grad = ctx.createLinearGradient(0, 84, 84, 0);
      grad.addColorStop(0, '#36d69f');
      grad.addColorStop(0.6, '#f6c34d');
      grad.addColorStop(1, '#ff5c28');
      ctx.strokeStyle = boosting ? '#ff7d30' : grad;
      ctx.beginPath();
      ctx.arc(cx, cy, r, start, start + (end - start) * frac);
      ctx.stroke();
    }

    function drawMinimap(state, route) {
      const wd = EV.world;
      const w = ui.minimap.width;
      const h = ui.minimap.height;
      const sx = w / wd.W;
      const sy = h / wd.H;
      miniCtx.clearRect(0, 0, w, h);
      miniCtx.drawImage(mapBase, 0, 0, w, h);

      // Active route dashed gold
      if (route && route.length >= 2) {
        miniCtx.save();
        miniCtx.strokeStyle = '#1b1407';
        miniCtx.lineWidth = 4.5;
        miniCtx.beginPath();
        miniCtx.moveTo(route[0].x * sx, route[0].y * sy);
        for (let i = 1; i < route.length; i++) miniCtx.lineTo(route[i].x * sx, route[i].y * sy);
        miniCtx.stroke();
        miniCtx.strokeStyle = '#ffda66';
        miniCtx.lineWidth = 2.4;
        miniCtx.setLineDash([5, 4]);
        miniCtx.stroke();
        miniCtx.restore();
      }

      // Shards
      miniCtx.fillStyle = '#52ecff';
      for (let i = 0; i < state.shards.length; i++) {
        const s = state.shards[i];
        if (s.collected) continue;
        miniCtx.beginPath();
        miniCtx.arc(s.x * sx, s.y * sy, 2.2, 0, Math.PI * 2);
        miniCtx.fill();
      }

      // Landmarks / beacons
      for (let i = 0; i < wd.LANDMARKS.length; i++) {
        const lm = wd.LANDMARKS[i];
        const lx = lm.x * sx;
        const ly = lm.y * sy;
        miniCtx.fillStyle = lm.beacon ? (state.beacons[lm.id] ? '#ffb830' : '#ff6838') : '#ffffff';
        miniCtx.strokeStyle = '#142029';
        miniCtx.lineWidth = 1.4;
        miniCtx.beginPath();
        miniCtx.arc(lx, ly, lm.beacon ? 4.2 : 2.8, 0, Math.PI * 2);
        miniCtx.fill();
        miniCtx.stroke();
      }

      // Custom waypoint pin
      if (state.waypoint) {
        miniCtx.fillStyle = '#ff4f93';
        miniCtx.strokeStyle = '#ffffff';
        miniCtx.lineWidth = 1.4;
        miniCtx.beginPath();
        miniCtx.arc(state.waypoint.x * sx, state.waypoint.y * sy, 4, 0, Math.PI * 2);
        miniCtx.fill();
        miniCtx.stroke();
      }

      // Sunbuggy square icon
      miniCtx.fillStyle = '#f26c29';
      miniCtx.fillRect(state.buggy.x * sx - 3, state.buggy.y * sy - 3, 6, 6);

      // Player directional arrow
      const px = state.activeX * sx;
      const py = state.activeY * sy;
      miniCtx.save();
      miniCtx.translate(px, py);
      miniCtx.rotate(state.activeAngle);
      miniCtx.fillStyle = '#ffffff';
      miniCtx.strokeStyle = '#0e1b22';
      miniCtx.lineWidth = 1.8;
      miniCtx.beginPath();
      miniCtx.moveTo(6.5, 0);
      miniCtx.lineTo(-4.5, -4);
      miniCtx.lineTo(-2.5, 0);
      miniCtx.lineTo(-4.5, 4);
      miniCtx.closePath();
      miniCtx.fill();
      miniCtx.stroke();
      miniCtx.restore();
    }

    function drawAtlas(state, route) {
      const wd = EV.world;
      const ctx = atlasCtx;
      const w = ui.atlasCanvas.width;
      const h = ui.atlasCanvas.height;
      const sx = w / wd.W;
      const sy = h / wd.H;

      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(mapBase, 0, 0, w, h);

      // High-contrast biome labels positioned clear of landmark pills
      const biomeLabels = [
        { text: 'BRAMBLEWOOD FOREST', x: 1840, y: 470 },
        { text: 'HEARTHBROOK MEADOW', x: 1460, y: 3120 },
        { text: 'AZURE RIVER', x: 3120, y: 2630 },
        { text: 'AMBER WHEATLANDS', x: 4460, y: 2980 },
        { text: 'CINDERPEAK HIGHLANDS', x: 6650, y: 610 },
        { text: 'SUNCREST COAST', x: 6640, y: 3690 },
      ];
      ctx.save();
      ctx.font = '800 13px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = 0; i < biomeLabels.length; i++) {
        const bl = biomeLabels[i];
        const bx = bl.x * sx, by = bl.y * sy;
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(10, 18, 24, 0.85)';
        ctx.strokeText(bl.text, bx, by);
        ctx.fillStyle = '#f8f0d6';
        ctx.fillText(bl.text, bx, by);
      }
      ctx.restore();

      // Active route dashed gold with dark backing
      if (route && route.length >= 2) {
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = 'rgba(20, 15, 6, 0.82)';
        ctx.lineWidth = 9;
        ctx.beginPath();
        ctx.moveTo(route[0].x * sx, route[0].y * sy);
        for (let i = 1; i < route.length; i++) ctx.lineTo(route[i].x * sx, route[i].y * sy);
        ctx.stroke();

        ctx.strokeStyle = '#ffd454';
        ctx.lineWidth = 4.6;
        ctx.setLineDash([12, 8]);
        ctx.stroke();
        ctx.restore();
      }

      // Ember Shards
      for (let i = 0; i < state.shards.length; i++) {
        const s = state.shards[i];
        if (s.collected) continue;
        const x = s.x * sx, y = s.y * sy;
        ctx.fillStyle = '#4be8ff';
        ctx.strokeStyle = '#0d1f28';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x, y - 6.5);
        ctx.lineTo(x + 5, y);
        ctx.lineTo(x, y + 6.5);
        ctx.lineTo(x - 5, y);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Landmark icons & crisp dark-gold pill labels
      ctx.font = '700 12px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = 0; i < wd.LANDMARKS.length; i++) {
        const lm = wd.LANDMARKS[i];
        const x = lm.x * sx;
        const y = lm.y * sy;
        const lit = !!state.beacons[lm.id];

        if (lm.beacon) {
          ctx.fillStyle = lit ? 'rgba(255, 198, 52, 0.35)' : 'rgba(255, 110, 56, 0.25)';
          ctx.beginPath();
          ctx.arc(x, y, 16, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = lm.beacon ? (lit ? '#ffbf33' : '#6f8191') : '#eef6fa';
        ctx.strokeStyle = '#122029';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(x, y, lm.beacon ? 8.5 : 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Dark pill label offset to prevent neighboring node collisions
        const below = lm.id === 'willowspan' || lm.id === 'south_ford' || lm.id === 'harbor_dock';
        const ly = below ? y + 23 : y - 22;
        const labelText = lm.name;
        const tw = ctx.measureText(labelText).width;
        const pw = tw + 16;
        ctx.fillStyle = 'rgba(13, 22, 29, 0.92)';
        ctx.strokeStyle = lit ? '#ffd360' : 'rgba(236, 193, 98, 0.6)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(x - pw / 2, ly - 10, pw, 20, 10);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fff5dc';
        ctx.fillText(labelText, x, ly + 0.5);
      }

      // Custom waypoint pin
      if (state.waypoint) {
        const wx = state.waypoint.x * sx;
        const wy = state.waypoint.y * sy;
        ctx.fillStyle = '#ff4f93';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(wx, wy, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Sunbuggy marker
      const bx = state.buggy.x * sx, by = state.buggy.y * sy;
      ctx.fillStyle = '#f26c29';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(bx - 7, by - 5, 14, 10, 3);
      ctx.fill();
      ctx.stroke();

      // Player marker
      const px = state.activeX * sx, py = state.activeY * sy;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(state.activeAngle);
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#0e1d26';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(11, 0);
      ctx.lineTo(-7, -7);
      ctx.lineTo(-3.5, 0);
      ctx.lineTo(-7, 7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Ornate Compass Rose bottom-left
      const rx = 68, ry = h - 68;
      ctx.save();
      ctx.fillStyle = 'rgba(13, 22, 29, 0.86)';
      ctx.strokeStyle = 'rgba(238, 196, 98, 0.72)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(rx, ry, 40, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ef5543';
      ctx.beginPath();
      ctx.moveTo(rx, ry - 26);
      ctx.lineTo(rx - 7, ry);
      ctx.lineTo(rx + 7, ry);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f0ead8';
      ctx.beginPath();
      ctx.moveTo(rx, ry + 26);
      ctx.lineTo(rx - 7, ry);
      ctx.lineTo(rx + 7, ry);
      ctx.closePath();
      ctx.fill();
      ctx.font = '800 11px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffe08a';
      ctx.fillText('N', rx, ry - 30);
      ctx.restore();

      // Counters
      const beaconCount = state.beaconCount;
      const shardCount = state.shardCount;
      const discCount = Object.keys(state.discovered).length;
      ui.atlasCounters.textContent = 'Beacons ' + beaconCount + '/3  •  Shards ' + shardCount + '/12  •  Landmarks ' + discCount + '/' + wd.LANDMARKS.length;
    }

    function formatClock(dayTime) {
      // 0 = dawn 06:00, 0.5 = midday, 0.72 = golden hour 17:15, 0.92 = dusk 20:00
      const hoursFloat = 6 + dayTime * 15;
      const h = Math.floor(hoursFloat) % 24;
      const m = Math.floor((hoursFloat - Math.floor(hoursFloat)) * 60);
      return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
    }

    function formatElapsed(sec) {
      const m = Math.floor(sec / 60);
      const s = Math.floor(sec % 60);
      return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
    }

    function update(state, target, route, biomeInfo, nearestLm, interactText, audioMuted) {
      const wd = EV.world;
      const q = wd.QUESTS[Math.min(state.questIndex, wd.QUESTS.length - 1)];
      ui.questStep.textContent = 'TASK ' + Math.min(state.questIndex + 1, wd.QUESTS.length) + ' / ' + wd.QUESTS.length;
      ui.questBiome.textContent = biomeInfo.short;
      ui.questTitle.textContent = q.title;
      ui.questDesc.textContent = q.desc;
      const meters = target ? Math.round(Math.hypot(target.x - state.activeX, target.y - state.activeY) / 10) : 0;
      ui.questDist.textContent = meters + ' m';
      ui.questBeacons.textContent = 'Beacons ' + state.beaconCount + '/3';
      ui.questShards.textContent = 'Shards ' + state.shardCount + '/12';

      for (let i = 0; i < pips.length; i++) {
        pips[i].className = 'quest-pip' + (i < state.questIndex ? ' done' : (i === state.questIndex ? ' active' : ''));
      }

      // Compass ticks centered on east/target bearing
      const bearingDeg = target ? Math.atan2(target.y - state.activeY, target.x - state.activeX) * (180 / Math.PI) : 0;
      const centerDeg = state.driving ? state.buggy.angle * (180 / Math.PI) : bearingDeg;
      const tapeW = 280;
      for (let i = 0; i < tickEls.length; i++) {
        let diff = tickEls[i].deg - centerDeg;
        while (diff > 180) diff -= 360;
        while (diff < -180) diff += 360;
        const pct = 50 + (diff / 180) * 100;
        tickEls[i].el.style.left = (pct * tapeW / 100) + 'px';
        tickEls[i].el.style.opacity = Math.abs(diff) > 102 ? '0' : '1';
      }
      let mDiff = bearingDeg - centerDeg;
      while (mDiff > 180) mDiff -= 360;
      while (mDiff < -180) mDiff += 360;
      const mPct = wd.clamp(50 + (mDiff / 180) * 100, 5, 95);
      ui.compassMarker.style.left = mPct + '%';
      ui.compassTarget.textContent = target ? (target.label || q.title) : q.title;
      ui.compassClock.textContent = formatClock(state.dayTime);

      // Speed & bars
      const kmh = Math.round(state.speedKmh);
      ui.speedVal.textContent = kmh;
      drawSpeedDial(kmh, 110, state.buggy.boosting);
      ui.modeBadge.textContent = state.driving ? 'SUNBUGGY' : 'ON FOOT';
      ui.modeBadge.className = 'mode-badge ' + (state.driving ? 'buggy' : 'foot');
      ui.locationName.textContent = nearestLm.landmark.name;
      ui.minimapLabel.textContent = nearestLm.landmark.short.toUpperCase();
      ui.barLabelMain.textContent = 'STAM';
      ui.barStamina.style.width = Math.round(state.stamina * 100) + '%';
      ui.barBoost.style.width = Math.round(state.boost * 100) + '%';

      // Top buttons
      ui.btnAudio.innerHTML = 'Audio: ' + (audioMuted ? 'Off' : 'On') + ' <kbd>N</kbd>';
      ui.btnAudio.classList.toggle('active', !audioMuted);
      ui.btnLantern.classList.toggle('active', state.player.lanternOn);

      // Interact prompt
      if (interactText && state.mode === 'play' && !state.atlasOpen && !state.shotMode) {
        ui.interactChip.textContent = interactText;
        ui.interactChip.classList.remove('hidden');
      } else {
        ui.interactChip.classList.add('hidden');
      }

      // Toast banner
      if (state.toast && state.toast.timer > 0) {
        ui.toastKicker.textContent = state.toast.kicker;
        ui.toastTitle.textContent = state.toast.title;
        ui.toastSub.textContent = state.toast.sub;
        ui.toastBanner.classList.remove('hidden');
      } else {
        ui.toastBanner.classList.add('hidden');
      }

      drawMinimap(state, route);
      if (state.atlasOpen) drawAtlas(state, route);
    }

    function showTitle(show, coverShot) {
      ui.titleBanner.classList.toggle('hidden', !show);
      ui.titleBanner.classList.toggle('cover-shot', !!coverShot);
      if (ui.compassPanel) ui.compassPanel.classList.toggle('hidden', !!coverShot);
    }

    function showAtlas(open) {
      ui.atlasModal.classList.toggle('hidden', !open);
    }

    function showHelp(open) {
      ui.helpModal.classList.toggle('hidden', !open);
    }

    function showFinale(open, state) {
      ui.finaleModal.classList.toggle('hidden', !open);
      if (open && state) {
        ui.statTime.textContent = formatElapsed(state.elapsed);
        ui.statBeacons.textContent = state.beaconCount + '/3';
        ui.statShards.textContent = state.shardCount + '/12';
        ui.statDist.textContent = Math.round(state.distance / 10) + ' m';
      }
    }

    return {
      ui: ui,
      update: update,
      showTitle: showTitle,
      showAtlas: showAtlas,
      showHelp: showHelp,
      showFinale: showFinale,
      atlasToWorld: function (clientX, clientY) {
        const rect = ui.atlasCanvas.getBoundingClientRect();
        const nx = (clientX - rect.left) / (rect.width || 1);
        const ny = (clientY - rect.top) / (rect.height || 1);
        return {
          x: EV.world.clamp(nx * EV.world.W, 0, EV.world.W),
          y: EV.world.clamp(ny * EV.world.H, 0, EV.world.H),
        };
      },
    };
  }

  EV.hud = { createHud: createHud };
})(window);
