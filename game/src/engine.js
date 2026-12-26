/* Main game engine: state machine, input, physics, AI, quests, camera, shot scenes, loop. */
(function (global) {
  'use strict';

  const EV = global.EV = global.EV || {};

  function parseParams() {
    const out = { shot: null, seed: 42 };
    const qs = new URLSearchParams(global.location.search || '');
    const shot = qs.get('shot');
    if (shot === 'cover' || shot === 'vehicle' || shot === 'map' || shot === 'quest') out.shot = shot;
    const s = parseInt(qs.get('seed'), 10);
    if (!Number.isNaN(s) && s > 0) out.seed = s;
    return out;
  }

  function startEmbervale() {
    const params = parseParams();
    const wd = EV.world;
    const rw = EV.renderWorld;
    const re = EV.renderEntities;
    const canvas = document.getElementById('world-canvas');
    const ctx = canvas.getContext('2d');

    const audio = EV.audio.createAudio();
    const terrainCanvas = rw.createTerrainBackdrop();
    const worldProps = EV.props.buildWorldProps(params.seed);
    const hud = EV.hud.createHud(terrainCanvas);

    const propBuf = [];
    const detailBuf = [];
    const keys = {};

    let state = null;
    let route = [];
    let viewW = 1280;
    let viewH = 720;
    let lastTs = 0;
    let frozen = false;

    function makeInitialState() {
      return {
        mode: 'title', // title | play | finale
        shotMode: false,
        atlasOpen: false,
        helpOpen: false,
        time: 0,
        elapsed: 0,
        dayTime: 0.72, // start in rich golden hour!
        dusk: 0.22,
        distance: 0,
        questIndex: 0,
        beacons: {},
        beaconCount: 0,
        discovered: { hearthbrook: true },
        waypoint: null,
        player: { x: 2110, y: 2170, vx: 0, vy: 0, angle: 0, moving: false, lanternOn: true },
        buggy: { x: 2370, y: 2170, vx: 0, vy: 0, angle: 0, speed: 0, boosting: false, hasDriver: false },
        driving: false,
        activeX: 2110,
        activeY: 2170,
        activeAngle: 0,
        speedKmh: 0,
        stamina: 1,
        boost: 1,
        cam: { x: 2420, y: 2130, zoom: 0.9, minX: 0, minY: 0, maxX: 1280, maxY: 720 },
        shards: wd.SHARD_DEFS.map(function (s) {
          return { id: s.id, x: s.x, y: s.y, name: s.name, collected: false };
        }),
        shardCount: 0,
        wisps: [],
        npcs: wd.NPCS.map(function (n, idx) {
          return {
            id: n.id, name: n.name, role: n.role, line: n.line,
            homeX: n.homeX, homeY: n.homeY, x: n.homeX, y: n.homeY,
            cloak: n.cloak, hat: n.hat, radius: n.radius,
            angle: idx * 1.4, speed: 0.45 + (idx % 3) * 0.14,
          };
        }),
        dialogue: null, // { npc, text, timer }
        toast: null,    // { kicker, title, sub, timer }
        particles: [],
        tracks: [],
        trackTimer: 0,
        stepTimer: 0,
        fireworkTimer: 0,
      };
    }

    function pushToast(kicker, title, sub, dur) {
      state.toast = { kicker: kicker, title: title, sub: sub, timer: dur || 4.0 };
    }

    function spawnBurst(x, y, count, colors, speedMin, speedMax, life, size) {
      for (let i = 0; i < count; i++) {
        const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
        const sp = speedMin + Math.random() * (speedMax - speedMin);
        state.particles.push({
          x: x, y: y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          color: colors[i % colors.length],
          life: life * (0.65 + Math.random() * 0.5),
          maxLife: life,
          size: size * (0.7 + Math.random() * 0.8),
        });
      }
    }

    function getActiveTarget() {
      if (state.waypoint) {
        return { x: state.waypoint.x, y: state.waypoint.y, label: 'Custom Waypoint', custom: true };
      }
      const q = wd.QUESTS[Math.min(state.questIndex, wd.QUESTS.length - 1)];
      return q ? q.target : null;
    }

    function refreshRoute() {
      const target = getActiveTarget();
      if (!target) {
        route = [];
        return;
      }
      route = wd.computeRoute(state.activeX, state.activeY, target.x, target.y);
    }

    function collectShard(s) {
      s.collected = true;
      state.shardCount += 1;
      state.wisps.push({ x: s.x, y: s.y, phase: state.wisps.length * 1.3 });
      spawnBurst(s.x, s.y, 18, ['#8ef6ff', '#ffffff', '#39c6ff'], 30, 140, 0.75, 5);
      pushToast('EMBER SHARD', 'Shard Collected (' + state.shardCount + '/12)', s.name + ' wisp now follows your lantern.', 2.6);
      audio.playShard();
    }

    function kindleBeacon(lm) {
      if (state.beacons[lm.id]) return;
      state.beacons[lm.id] = true;
      state.beaconCount += 1;
      spawnBurst(lm.x, lm.y, 44, ['#ffe57a', '#ff9d2e', '#ff5b36', '#ffffff'], 45, 230, 1.3, 8);
      audio.playBeacon();
      if (lm.id === 'saffron_windmill') {
        state.questIndex = Math.max(state.questIndex, 4);
        pushToast('BEACON KINDLED (1/3)', 'Saffron Windmill Lit!', 'Follow the golden route north-east to Cinderpeak Observatory.', 4.5);
      } else if (lm.id === 'cinderpeak_obs') {
        state.questIndex = Math.max(state.questIndex, 5);
        pushToast('BEACON KINDLED (2/3)', 'Observatory Beacon Lit!', 'Head south-east along the ridge to Suncrest Lighthouse.', 4.5);
      } else if (lm.id === 'suncrest_lighthouse') {
        state.questIndex = Math.max(state.questIndex, 6);
        pushToast('BEACON KINDLED (3/3)', 'Lighthouse Beacon Lit!', 'Gather 6+ Ember Shards and return to Hearthbrook Square!', 4.5);
      }
      refreshRoute();
    }

    function findInteractable() {
      if (state.driving) {
        return { kind: 'exit', text: '[E] Exit Sunbuggy' };
      }
      const px = state.player.x;
      const py = state.player.y;
      if (Math.hypot(px - state.buggy.x, py - state.buggy.y) < 88) {
        return { kind: 'buggy', text: '[E] Drive Sunbuggy' };
      }
      for (let i = 0; i < wd.LANDMARKS.length; i++) {
        const lm = wd.LANDMARKS[i];
        if (lm.beacon && !state.beacons[lm.id] && Math.hypot(px - lm.x, py - lm.y) < 118) {
          return { kind: 'beacon', landmark: lm, text: '[E] Kindle ' + lm.short + ' Beacon' };
        }
      }
      for (let i = 0; i < state.npcs.length; i++) {
        const n = state.npcs[i];
        if (Math.hypot(px - n.x, py - n.y) < 78) {
          return { kind: 'npc', npc: n, text: '[E] Talk to ' + n.name };
        }
      }
      return null;
    }

    function performInteract() {
      if (state.mode !== 'play' || state.atlasOpen || state.helpOpen) return;
      const target = findInteractable();
      if (!target) return;
      audio.unlock();
      if (target.kind === 'buggy') {
        state.driving = true;
        state.buggy.hasDriver = true;
        if (state.questIndex < 2) state.questIndex = 2;
        pushToast('SUNBUGGY', 'Behind the Wheel', 'Hold Shift to ignite Turbo Boost across the valley roads.', 2.8);
        audio.playBoost();
        refreshRoute();
      } else if (target.kind === 'exit') {
        state.driving = false;
        state.buggy.hasDriver = false;
        state.buggy.boosting = false;
        state.player.x = state.buggy.x + Math.cos(state.buggy.angle + Math.PI / 2) * 58;
        state.player.y = state.buggy.y + Math.sin(state.buggy.angle + Math.PI / 2) * 58;
        audio.playClick();
      } else if (target.kind === 'beacon') {
        kindleBeacon(target.landmark);
      } else if (target.kind === 'npc') {
        state.dialogue = { npc: target.npc, text: target.npc.line, timer: 5.5 };
        audio.playClick();
        if (target.npc.id === 'talia' && state.questIndex === 0) {
          state.questIndex = 1;
          pushToast('QUEST STARTED', 'Board the Sunbuggy', 'Step over to the brass Sunbuggy and press E.', 3.2);
          refreshRoute();
        }
      }
    }

    function startGame() {
      audio.unlock();
      audio.setMuted(false);
      state.mode = 'play';
      hud.showTitle(false, false);
      pushToast('WELCOME TO EMBERVALE', 'Light the Valley Beacons', 'Speak with Keeper Talia or hop into the Sunbuggy.', 3.8);
      refreshRoute();
    }

    function restartGame() {
      worldProps.crates.forEach(function (c) { c.broken = false; });
      state = makeInitialState();
      state.mode = 'play';
      hud.showTitle(false, false);
      hud.showAtlas(false);
      hud.showHelp(false);
      hud.showFinale(false);
      refreshRoute();
    }

    function resize() {
      const dpr = Math.min(2, global.devicePixelRatio || 1);
      viewW = Math.max(640, global.innerWidth || 1280);
      viewH = Math.max(480, global.innerHeight || 720);
      canvas.width = Math.round(viewW * dpr);
      canvas.height = Math.round(viewH * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function updateNpcAndWildlife(dt) {
      for (let i = 0; i < state.npcs.length; i++) {
        const n = state.npcs[i];
        n.angle += dt * n.speed;
        n.x = n.homeX + Math.cos(n.angle) * n.radius * 0.48;
        n.y = n.homeY + Math.sin(n.angle * 0.85) * n.radius * 0.36;
      }

      const px = state.activeX, py = state.activeY;
      for (let i = 0; i < worldProps.wildlife.length; i++) {
        const w = worldProps.wildlife[i];
        if (w.kind === 'bird') {
          w.x += w.vx * dt;
          w.y += w.vy * dt;
          if (w.x > wd.W + 80) w.x = -80;
          if (w.y < -80) w.y = wd.H + 80;
          if (w.y > wd.H + 80) w.y = -80;
        } else if (w.kind === 'butterfly') {
          w.phase += dt * 1.4;
          w.x = w.homeX + Math.sin(w.phase * 1.3) * 28;
          w.y = w.homeY + Math.cos(w.phase * 1.9) * 18;
        } else if (w.kind === 'deer') {
          const d = Math.hypot(w.x - px, w.y - py);
          if (d < 190) {
            const away = Math.atan2(w.y - py, w.x - px);
            w.dir = away;
            w.vx = Math.cos(away) * 155;
            w.vy = Math.sin(away) * 155;
            w.flee = 1.6;
          } else if (w.flee > 0) {
            w.flee -= dt;
          } else {
            w.timer -= dt;
            if (w.timer <= 0) {
              w.timer = 1.8 + Math.random() * 2.5;
              const back = Math.atan2(w.homeY - w.y, w.homeX - w.x);
              w.dir = Math.hypot(w.x - w.homeX, w.y - w.homeY) > 160 ? back : (Math.random() * 6.28);
              w.vx = Math.cos(w.dir) * 26;
              w.vy = Math.sin(w.dir) * 26;
            }
          }
          const nx = wd.clamp(w.x + w.vx * dt, 120, wd.W - 120);
          const ny = wd.clamp(w.y + w.vy * dt, 120, wd.H - 120);
          if (!wd.isWaterBlocked(nx, ny)) {
            w.x = nx;
            w.y = ny;
          }
        } else if (w.kind === 'rabbit') {
          w.timer -= dt;
          if (w.timer <= 0) {
            w.timer = 1.2 + Math.random() * 1.8;
            w.dir = Math.random() * 6.28;
            w.vx = Math.cos(w.dir) * 22;
            w.vy = Math.sin(w.dir) * 22;
          }
          const nx = wd.clamp(w.x + w.vx * dt, 120, wd.W - 120);
          const ny = wd.clamp(w.y + w.vy * dt, 120, wd.H - 120);
          if (!wd.isWaterBlocked(nx, ny)) {
            w.x = nx;
            w.y = ny;
          }
        }
      }

      for (let i = 0; i < worldProps.clouds.length; i++) {
        const c = worldProps.clouds[i];
        c.x += c.speed * dt;
        if (c.x - c.rx > wd.W) c.x = -c.rx;
      }
    }

    function updatePlayerAndBuggy(dt) {
      let ix = 0, iy = 0;
      if (keys.KeyW || keys.ArrowUp) iy -= 1;
      if (keys.KeyS || keys.ArrowDown) iy += 1;
      if (keys.KeyA || keys.ArrowLeft) ix -= 1;
      if (keys.KeyD || keys.ArrowRight) ix += 1;
      const shift = !!(keys.ShiftLeft || keys.ShiftRight);

      if (!state.driving) {
        const len = Math.hypot(ix, iy);
        const sprinting = shift && len > 0 && state.stamina > 0.05;
        const speed = sprinting ? 310 : 205;
        if (sprinting) state.stamina = Math.max(0, state.stamina - dt * 0.34);
        else state.stamina = Math.min(1, state.stamina + dt * 0.24);
        state.boost = Math.min(1, state.boost + dt * 0.22);

        if (len > 0) {
          const vx = (ix / len) * speed;
          const vy = (iy / len) * speed;
          const nx = wd.clamp(state.player.x + vx * dt, 70, wd.W - 70);
          const ny = wd.clamp(state.player.y + vy * dt, 70, wd.H - 70);
          if (!wd.isWaterBlocked(nx, ny)) {
            state.distance += Math.hypot(nx - state.player.x, ny - state.player.y);
            state.player.x = nx;
            state.player.y = ny;
          }
          state.player.angle = Math.atan2(vy, vx);
          state.player.moving = true;
          state.speedKmh = speed * 0.14;
          state.stepTimer -= dt;
          if (state.stepTimer <= 0) {
            state.stepTimer = sprinting ? 0.22 : 0.32;
            audio.playStep();
          }
        } else {
          state.player.moving = false;
          state.speedKmh = 0;
        }
        state.activeX = state.player.x;
        state.activeY = state.player.y;
        state.activeAngle = state.player.angle;
      } else {
        const v = state.buggy;
        const inputLen = Math.hypot(ix, iy);
        const onRoad = wd.getRoadDist(v.x, v.y) < wd.ROAD_HALF_W + 24;
        const boosting = shift && inputLen > 0 && state.boost > 0.04;
        v.boosting = boosting;
        if (boosting) state.boost = Math.max(0, state.boost - dt * 0.42);
        else state.boost = Math.min(1, state.boost + dt * 0.2);

        const maxSpd = (onRoad ? 520 : 400) * (boosting ? 1.48 : 1);
        if (inputLen > 0) {
          const targetAng = Math.atan2(iy, ix);
          let diff = targetAng - v.angle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          v.angle += diff * Math.min(1, dt * 7.5);
          v.speed = wd.lerp(v.speed, maxSpd, Math.min(1, dt * (boosting ? 6.5 : 4.2)));
        } else {
          v.speed *= Math.pow(0.08, dt);
          if (v.speed < 8) v.speed = 0;
        }
        v.vx = Math.cos(v.angle) * v.speed;
        v.vy = Math.sin(v.angle) * v.speed;
        const nx = wd.clamp(v.x + v.vx * dt, 90, wd.W - 90);
        const ny = wd.clamp(v.y + v.vy * dt, 90, wd.H - 90);
        if (!wd.isWaterBlocked(nx, ny)) {
          state.distance += Math.hypot(nx - v.x, ny - v.y);
          v.x = nx;
          v.y = ny;
        } else {
          v.speed *= 0.35;
        }
        state.player.x = v.x;
        state.player.y = v.y;
        state.activeX = v.x;
        state.activeY = v.y;
        state.activeAngle = v.angle;
        state.speedKmh = v.speed * 0.145;

        // Boost pads
        for (let i = 0; i < wd.BOOST_PADS.length; i++) {
          const bp = wd.BOOST_PADS[i];
          if (Math.hypot(v.x - bp.x, v.y - bp.y) < 48) {
            v.speed = Math.max(v.speed, 760);
            state.boost = Math.min(1, state.boost + 0.35);
            v.boosting = true;
            if (Math.random() < 0.25) audio.playBoost();
          }
        }

        // Dust & tire tracks
        state.trackTimer -= dt;
        if (v.speed > 70 && state.trackTimer <= 0) {
          state.trackTimer = 0.055;
          const rx = Math.cos(v.angle) * -28;
          const ry = Math.sin(v.angle) * -28;
          const px = -Math.sin(v.angle) * 18;
          const py = Math.cos(v.angle) * 18;
          state.tracks.push({ x: v.x + rx + px, y: v.y + ry + py, angle: v.angle, life: 1 });
          state.tracks.push({ x: v.x + rx - px, y: v.y + ry - py, angle: v.angle, life: 1 });
          if (state.tracks.length > 160) state.tracks.splice(0, 2);
          state.particles.push({
            x: v.x + rx, y: v.y + ry,
            vx: -v.vx * 0.12 + (Math.random() - 0.5) * 40,
            vy: -v.vy * 0.12 + (Math.random() - 0.5) * 40,
            color: boosting ? '#ffae42' : (onRoad ? '#e6cfa3' : '#c8b282'),
            life: 0.48, maxLife: 0.48, size: boosting ? 9 : 7,
          });
        }
      }

      // Smash crates on contact
      for (let i = 0; i < worldProps.crates.length; i++) {
        const c = worldProps.crates[i];
        if (c.broken) continue;
        if (Math.hypot(state.activeX - c.x, state.activeY - c.y) < (state.driving ? 52 : 28)) {
          c.broken = true;
          state.boost = Math.min(1, state.boost + 0.18);
          spawnBurst(c.x, c.y, 16, ['#c98744', '#7a4b20', '#ffe07d'], 40, 170, 0.7, 6);
          audio.playCrate();
        }
      }

      // Collect Ember Shards
      for (let i = 0; i < state.shards.length; i++) {
        const s = state.shards[i];
        if (!s.collected && Math.hypot(state.activeX - s.x, state.activeY - s.y) < (state.driving ? 58 : 42)) {
          collectShard(s);
        }
      }

      // Trailing wisp companions
      for (let i = 0; i < state.wisps.length; i++) {
        const w = state.wisps[i];
        const a = state.time * 2.1 + w.phase;
        const tx = state.activeX + Math.cos(a) * (40 + (i % 3) * 14);
        const ty = state.activeY - 12 + Math.sin(a * 1.1) * 28;
        w.x = wd.lerp(w.x, tx, Math.min(1, dt * 4.5));
        w.y = wd.lerp(w.y, ty, Math.min(1, dt * 4.5));
      }

      // Discover landmarks & auto-advance bridge quest
      for (let i = 0; i < wd.LANDMARKS.length; i++) {
        const lm = wd.LANDMARKS[i];
        if (Math.hypot(state.activeX - lm.x, state.activeY - lm.y) < lm.radius * 0.85) {
          if (!state.discovered[lm.id]) {
            state.discovered[lm.id] = true;
            pushToast('DISCOVERY', lm.name, 'Added to your Cartographer’s Atlas.', 2.8);
          }
        }
      }
      if (state.questIndex === 2 && state.activeX > 3230) {
        state.questIndex = 3;
        pushToast('RIVER CROSSED!', 'Welcome to Amber Wheatlands', 'Follow the golden chevrons east to Saffron Windmill.', 3.4);
        refreshRoute();
      }
      if (state.questIndex === 6 && state.beaconCount >= 3 && state.shardCount >= 6 &&
          Math.hypot(state.activeX - 2220, state.activeY - 2140) < 220) {
        state.questIndex = 7;
        state.mode = 'finale';
        hud.showFinale(true, state);
        audio.playBeacon();
      }
      if (state.questIndex === 7 || state.mode === 'finale') {
        state.fireworkTimer -= dt;
        if (state.fireworkTimer <= 0) {
          state.fireworkTimer = 0.65;
          const fx = 2220 + (Math.random() - 0.5) * 420;
          const fy = 2040 + (Math.random() - 0.5) * 260;
          spawnBurst(fx, fy, 32, ['#ffd95c', '#ff6e42', '#52ecff', '#ff7fb8', '#ffffff'], 45, 220, 1.15, 7);
          audio.playFirework();
        }
      }
    }

    function updateCamera(dt) {
      const look = state.driving ? Math.min(185, state.buggy.speed * 0.28) : 48;
      const targetX = state.activeX + Math.cos(state.activeAngle) * look;
      const targetY = state.activeY + Math.sin(state.activeAngle) * look * 0.65;
      const targetZoom = state.driving ? wd.clamp(0.95 - state.speedKmh * 0.0018, 0.72, 0.94) : 0.94;
      state.cam.x = wd.lerp(state.cam.x, targetX, Math.min(1, dt * 4.8));
      state.cam.y = wd.lerp(state.cam.y, targetY, Math.min(1, dt * 4.8));
      state.cam.zoom = wd.lerp(state.cam.zoom, targetZoom, Math.min(1, dt * 3.5));

      const halfW = viewW / (2 * state.cam.zoom);
      const halfH = viewH / (2 * state.cam.zoom);
      state.cam.x = wd.clamp(state.cam.x, halfW, wd.W - halfW);
      state.cam.y = wd.clamp(state.cam.y, halfH, wd.H - halfH);
      state.cam.minX = state.cam.x - halfW;
      state.cam.maxX = state.cam.x + halfW;
      state.cam.minY = state.cam.y - halfH;
      state.cam.maxY = state.cam.y + halfH;
    }

    function render() {
      const cam = state.cam;
      ctx.save();
      ctx.fillStyle = '#0f232c';
      ctx.fillRect(0, 0, viewW, viewH);

      // Camera transform
      ctx.translate(viewW / 2, viewH / 2);
      ctx.scale(cam.zoom, cam.zoom);
      ctx.translate(-cam.x, -cam.y);

      // 1. Pre-baked rich biome terrain
      ctx.drawImage(terrainCanvas, 0, 0, wd.W, wd.H);

      // 2. Animated river & ocean surf foam
      rw.drawWaterAndCoast(ctx, cam, state.time);
      rw.drawLilyPads(ctx, worldProps, cam);

      // 3. Textured ground micro-details
      rw.drawGroundDetails(ctx, worldProps, cam, detailBuf);

      // 4. Roads, plaza, bridges, ford, dock
      rw.drawRoads(ctx);
      re.drawBoostPads(ctx, state.time);
      rw.drawHearthbrookPlaza(ctx, state.time);
      rw.drawWillowspanBridge(ctx, state.time);
      rw.drawSouthFord(ctx);
      rw.drawHarborDock(ctx, state.time);

      // 5. Golden chevron route along roads & tire tracks
      re.drawRouteChevrons(ctx, route, state.time);
      re.drawTireTracks(ctx, state.tracks);

      // 6. Crates, fences, stalls, buildings, special landmarks
      re.drawCrates(ctx, worldProps.crates, cam);
      rw.drawFences(ctx, worldProps, cam);
      for (let i = 0; i < worldProps.stalls.length; i++) {
        const st = worldProps.stalls[i];
        if (st.x < cam.maxX + 80 && st.x + st.w > cam.minX - 80 && st.y < cam.maxY + 80 && st.y + st.h > cam.minY - 80) {
          rw.drawStall(ctx, st);
        }
      }
      for (let i = 0; i < worldProps.buildings.length; i++) {
        const b = worldProps.buildings[i];
        if (b.x < cam.maxX + 90 && b.x + b.w > cam.minX - 90 && b.y < cam.maxY + 120 && b.y + b.h > cam.minY - 90) {
          rw.drawBuilding(ctx, b, state.dusk, state.time);
        }
      }
      rw.drawSpecialLandmarks(ctx, state, state.time);

      // 7. World collectibles & low props under entities
      re.drawShards(ctx, state.shards, state.time, cam);
      worldProps.queryGrid(worldProps.props, cam.minX - 90, cam.minY - 90, cam.maxX + 90, cam.maxY + 90, propBuf);
      propBuf.sort(function (a, b) { return a.y - b.y; });
      for (let i = 0; i < propBuf.length; i++) {
        const pr = propBuf[i];
        if (pr.kind === 'bush' || pr.kind === 'rock' || pr.kind === 'hay' || pr.kind === 'shell') {
          rw.drawProp(ctx, pr, state.dusk, state.time);
        }
      }

      // 8b. Lamps, NPCs, Sunbuggy, hero (always crisp above low ground clutter)
      rw.drawLamps(ctx, worldProps, cam, state.dusk, state.time);
      for (let i = 0; i < state.npcs.length; i++) re.drawNpc(ctx, state.npcs[i], state.time, cam);
      re.drawSunbuggy(ctx, state.buggy, state.dusk, state.time);
      if (!state.driving) re.drawHero(ctx, state.player, state.wisps, state.dusk, state.time);

      // 8c. Tall canopy props (trees & snow boulders)
      for (let i = 0; i < propBuf.length; i++) {
        const pr = propBuf[i];
        if (pr.kind !== 'bush' && pr.kind !== 'rock' && pr.kind !== 'hay' && pr.kind !== 'shell') {
          rw.drawProp(ctx, pr, state.dusk, state.time);
        }
      }

      // 9. Wildlife, clouds, particles, fireflies, landmark pills
      re.drawWildlife(ctx, worldProps.wildlife, state.time, cam);
      re.drawClouds(ctx, worldProps.clouds, cam);
      re.drawParticles(ctx, state.particles);
      re.drawFireflies(ctx, state.time, cam, state.dusk);

      // 10. Quest destination light pillar & landmark name pills
      const target = getActiveTarget();
      if (target) re.drawQuestPillar(ctx, target, state.time);
      rw.drawLandmarkLabels(ctx, cam, state);

      // Active NPC dialogue bubble (offset right if near windmill center pill)
      if (state.dialogue && state.dialogue.timer > 0) {
        const nearMill = Math.hypot(state.dialogue.npc.x - 4240, state.dialogue.npc.y - 2320) < 260;
        re.drawDialogueBubble(ctx, state.dialogue.npc, state.dialogue.text, nearMill ? 78 : 0);
      }
      ctx.restore();

      // Screen-space atmospheric grade, vignette, and off-screen objective arrow
      re.drawAtmosphereGrade(ctx, viewW, viewH, state.dusk, state.time);
      if (!state.atlasOpen && target) {
        re.drawEdgeArrow(ctx, target, state.activeX, state.activeY, viewW, viewH, cam);
      }

      const biome = wd.getBiome(state.activeX, state.activeY);
      const biomeInfo = wd.BIOME_COLORS[biome] || wd.BIOME_COLORS.meadow;
      const nearestLm = wd.getNearestLandmark(state.activeX, state.activeY);
      const inter = state.shotMode ? null : findInteractable();
      hud.update(state, target, route, biomeInfo, nearestLm, inter ? inter.text : null, audio.isMuted());
    }

    function composeShot(kind) {
      frozen = true;
      state = makeInitialState();
      state.mode = 'play';
      state.shotMode = true;
      state.time = 12.4;

      if (kind === 'cover') {
        // Golden hour Hearthbrook Square showing foreground hero beside Sunbuggy, NPCs, fountain, bridge & pillar!
        state.dayTime = 0.72;
        state.dusk = 0.24;
        state.questIndex = 2; // "Cross Willowspan Bridge"
        state.shardCount = 2;
        state.shards[0].collected = true;
        state.shards[1].collected = true;
        state.buggy.x = 2410;
        state.buggy.y = 2140;
        state.buggy.angle = 0;
        state.buggy.hasDriver = false;
        state.player.x = 2430;
        state.player.y = 2224;
        state.player.angle = 0.28;
        state.player.lanternOn = true;
        state.activeX = state.player.x;
        state.activeY = state.player.y;
        state.wisps = [
          { x: 2376, y: 2196, phase: 0.4 },
          { x: 2484, y: 2188, phase: 2.1 },
        ];
        const talia = state.npcs.find(function (n) { return n.id === 'talia'; });
        if (talia) {
          talia.x = 2074;
          talia.y = 2104;
        }
        // Frame Hearthbrook Square + foreground Hero & Sunbuggy + Willowspan Bridge & Azure River together!
        state.cam.x = 2565;
        state.cam.y = 2075;
        state.cam.zoom = 0.86;
        hud.showTitle(true, true);
        route = wd.computeRoute(state.buggy.x, state.buggy.y, 3160, 2140);
      } else if (kind === 'vehicle') {
        // High-speed boost crossing Willowspan Bridge into golden wheatlands
        state.dayTime = 0.64;
        state.dusk = 0.14;
        state.questIndex = 3;
        state.driving = true;
        state.shardCount = 3;
        state.shards[0].collected = true;
        state.shards[1].collected = true;
        state.shards[2].collected = true;
        state.buggy.x = 3095;
        state.buggy.y = 2140;
        state.buggy.angle = 0.02;
        state.buggy.speed = 640;
        state.buggy.boosting = true;
        state.buggy.hasDriver = true;
        state.player.x = state.buggy.x;
        state.player.y = state.buggy.y;
        state.activeX = state.buggy.x;
        state.activeY = state.buggy.y;
        state.activeAngle = 0.02;
        state.speedKmh = 94;
        state.boost = 0.78;
        state.cam.x = 3370;
        state.cam.y = 2140;
        state.cam.zoom = 0.78;
        // Seed deterministic dust puffs & tire tracks trailing behind the Sunbuggy
        for (let i = 1; i <= 12; i++) {
          state.tracks.push({ x: 3095 - i * 16, y: 2122, angle: 0, life: 1 - i * 0.07 });
          state.tracks.push({ x: 3095 - i * 16, y: 2158, angle: 0, life: 1 - i * 0.07 });
        }
        const dustRng = wd.createRng(params.seed + 19);
        const dustCols = ['#ffae38', '#ffe378', '#e6cfa3'];
        for (let i = 0; i < 24; i++) {
          const dist = 16 + dustRng() * 145;
          const spread = (dustRng() - 0.5) * 44;
          const life = 0.42 + dustRng() * 0.42;
          state.particles.push({
            x: 3040 - dist,
            y: 2140 + spread,
            vx: -40 - dustRng() * 40,
            vy: (dustRng() - 0.5) * 20,
            color: dustCols[i % dustCols.length],
            life: life,
            maxLife: 0.9,
            size: 6 + dustRng() * 8,
          });
        }
        hud.showTitle(false, false);
        route = wd.computeRoute(state.buggy.x, state.buggy.y, 4240, 2320);
      } else if (kind === 'map') {
        state.dayTime = 0.72;
        state.dusk = 0.22;
        state.questIndex = 4;
        state.beacons = { saffron_windmill: true };
        state.beaconCount = 1;
        state.shards[0].collected = true;
        state.shards[1].collected = true;
        state.shards[2].collected = true;
        state.shards[5].collected = true;
        state.shardCount = 4;
        state.discovered = { hearthbrook: true, willowspan: true, saffron_windmill: true, timber_mill: true };
        state.buggy.x = 4150;
        state.buggy.y = 2350;
        state.activeX = 4240;
        state.activeY = 2320;
        state.waypoint = { x: 5160, y: 3610 };
        state.atlasOpen = true;
        state.cam.x = 4240;
        state.cam.y = 2320;
        state.cam.zoom = 0.9;
        hud.showTitle(false, false);
        hud.showAtlas(true);
        route = wd.computeRoute(4240, 2320, 5620, 1080);
      } else if (kind === 'quest') {
        // Saffron Windmill beacon just kindled!
        state.dayTime = 0.78;
        state.dusk = 0.34;
        state.questIndex = 4;
        state.beacons = { saffron_windmill: true };
        state.beaconCount = 1;
        state.shards[0].collected = true;
        state.shards[1].collected = true;
        state.shards[5].collected = true;
        state.shardCount = 3;
        state.discovered = { hearthbrook: true, willowspan: true, saffron_windmill: true };
        state.player.x = 4168;
        state.player.y = 2355;
        state.player.angle = -0.35;
        state.activeX = state.player.x;
        state.activeY = state.player.y;
        state.buggy.x = 4035;
        state.buggy.y = 2295;
        state.buggy.angle = 0.2;
        state.wisps = [
          { x: 4134, y: 2322, phase: 0.2 },
          { x: 4195, y: 2318, phase: 2.0 },
          { x: 4164, y: 2394, phase: 4.1 },
        ];
        const bria = state.npcs.find(function (n) { return n.id === 'bria'; });
        if (bria) {
          bria.x = 4385;
          bria.y = 2400;
          state.dialogue = { npc: bria, text: 'The sails catch the gold! Next beacon burns high atop Cinderpeak Observatory.', timer: 99 };
        }
        pushToast('BEACON KINDLED (1/3)', 'Saffron Windmill Lit!', 'Follow the golden chevrons north-east to Cinderpeak Observatory.', 99);
        // Seed deterministic mid-burst multi-ring firework/confetti explosion around Saffron Windmill
        const fwRng = wd.createRng(params.seed + 77);
        const fwPalette = ['#ffe57a', '#ffbe33', '#4be8ff', '#2ce8b8', '#ff5b36', '#ff8c38', '#ffffff'];
        const fwCx = 4240;
        const fwCy = 2320;
        // Inner & outer radial firework streaks
        for (let i = 0; i < 36; i++) {
          const ang = (Math.PI * 2 * i) / 36 + (fwRng() - 0.5) * 0.14;
          const rad = 78 + fwRng() * 145;
          const len = 28 + fwRng() * 28;
          state.particles.push({
            x: fwCx + Math.cos(ang) * rad,
            y: fwCy + Math.sin(ang) * rad,
            vx: Math.cos(ang) * 140,
            vy: Math.sin(ang) * 140,
            angle: ang,
            len: len,
            shape: 'streak',
            color: fwPalette[i % fwPalette.length],
            life: 0.92 + fwRng() * 0.38,
            maxLife: 1.3,
            size: 5 + fwRng() * 3.5,
          });
        }
        // Bright glowing star sparks across the outer ring
        for (let i = 0; i < 32; i++) {
          const ang = (Math.PI * 2 * i) / 32 + 0.09 + (fwRng() - 0.5) * 0.22;
          const rad = 115 + fwRng() * 165;
          state.particles.push({
            x: fwCx + Math.cos(ang) * rad,
            y: fwCy + Math.sin(ang) * rad,
            vx: Math.cos(ang) * 90,
            vy: Math.sin(ang) * 90,
            angle: fwRng() * Math.PI,
            shape: 'star',
            color: fwPalette[(i + 2) % fwPalette.length],
            life: 0.96 + fwRng() * 0.34,
            maxLife: 1.3,
            size: 8 + fwRng() * 5.5,
          });
        }
        // Crisp tumbling confetti ribbons
        for (let i = 0; i < 42; i++) {
          const ang = fwRng() * Math.PI * 2;
          const rad = 82 + fwRng() * 198;
          state.particles.push({
            x: fwCx + Math.cos(ang) * rad,
            y: fwCy + Math.sin(ang) * rad,
            vx: Math.cos(ang) * 70,
            vy: Math.sin(ang) * 70,
            angle: fwRng() * Math.PI,
            shape: 'confetti',
            color: fwPalette[(i + 4) % (fwPalette.length - 1)],
            life: 0.95 + fwRng() * 0.35,
            maxLife: 1.3,
            size: 6.5 + fwRng() * 3.5,
          });
        }
        state.cam.x = 4240;
        state.cam.y = 2270;
        state.cam.zoom = 0.92;
        hud.showTitle(false, false);
        route = wd.computeRoute(4240, 2320, 5620, 1080);
      }

      const halfW = viewW / (2 * state.cam.zoom);
      const halfH = viewH / (2 * state.cam.zoom);
      state.cam.minX = state.cam.x - halfW;
      state.cam.maxX = state.cam.x + halfW;
      state.cam.minY = state.cam.y - halfH;
      state.cam.maxY = state.cam.y + halfH;
      render();
      global.__shotReady = true;
    }

    function step(ts) {
      if (frozen) return;
      const dt = Math.min(0.05, lastTs ? (ts - lastTs) / 1000 : 0.016);
      lastTs = ts;
      state.time += dt;

      if (state.mode === 'play' && !state.atlasOpen && !state.helpOpen) {
        state.elapsed += dt;
        state.dayTime = (state.dayTime + dt * 0.0022) % 1;
        state.dusk = wd.clamp(Math.sin((state.dayTime - 0.15) * Math.PI * 2) * -0.45 + 0.35, 0, 0.72);
        updatePlayerAndBuggy(dt);
        if (Math.floor(state.time * 4) !== Math.floor((state.time - dt) * 4)) refreshRoute();
      } else if (state.mode === 'title') {
        state.cam.x = 2460 + Math.sin(state.time * 0.2) * 35;
        state.cam.y = 2110 + Math.cos(state.time * 0.18) * 18;
      }

      updateNpcAndWildlife(dt);
      if (state.mode === 'play') updateCamera(dt);
      else {
        const hw = viewW / (2 * state.cam.zoom);
        const hh = viewH / (2 * state.cam.zoom);
        state.cam.minX = state.cam.x - hw;
        state.cam.maxX = state.cam.x + hw;
        state.cam.minY = state.cam.y - hh;
        state.cam.maxY = state.cam.y + hh;
      }

      // Decay particles, tracks, dialogue, toast
      for (let i = state.particles.length - 1; i >= 0; i--) {
        const pt = state.particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vx *= Math.pow(0.25, dt);
        pt.vy *= Math.pow(0.25, dt);
        pt.life -= dt;
        if (pt.life <= 0) state.particles.splice(i, 1);
      }
      for (let i = state.tracks.length - 1; i >= 0; i--) {
        state.tracks[i].life -= dt * 0.16;
        if (state.tracks[i].life <= 0) state.tracks.splice(i, 1);
      }
      if (state.dialogue && state.dialogue.timer > 0) {
        state.dialogue.timer -= dt;
        if (state.dialogue.timer <= 0) state.dialogue = null;
      }
      if (state.toast && state.toast.timer > 0) {
        state.toast.timer -= dt;
        if (state.toast.timer <= 0) state.toast = null;
      }

      audio.update(dt, state.mode === 'play' && state.driving, Math.min(1, state.speedKmh / 100));
      render();
      global.requestAnimationFrame(step);
    }

    // Event bindings
    function toggleAtlas() {
      if (state.mode !== 'play' && state.mode !== 'finale') return;
      state.atlasOpen = !state.atlasOpen;
      hud.showAtlas(state.atlasOpen);
      audio.playClick();
    }

    function toggleHelp() {
      state.helpOpen = !state.helpOpen;
      hud.showHelp(state.helpOpen);
      audio.playClick();
    }

    global.addEventListener('resize', function () {
      resize();
      if (frozen) render();
    });
    global.addEventListener('keydown', function (e) {
      keys[e.code] = true;
      if (e.code === 'Enter' && state.mode === 'title') {
        startGame();
        return;
      }
      if (e.code === 'KeyE') performInteract();
      if (e.code === 'KeyF') { state.player.lanternOn = !state.player.lanternOn; audio.playClick(); }
      if (e.code === 'KeyM') toggleAtlas();
      if (e.code === 'KeyN') { audio.toggle(); }
      if (e.code === 'KeyH') toggleHelp();
      if (e.code === 'KeyR' && state.mode !== 'title') restartGame();
      if (e.code === 'Escape') {
        if (state.atlasOpen) toggleAtlas();
        else if (state.helpOpen) toggleHelp();
      }
    });
    global.addEventListener('keyup', function (e) { keys[e.code] = false; });

    document.getElementById('btn-play').addEventListener('click', startGame);
    document.getElementById('btn-map').addEventListener('click', toggleAtlas);
    document.getElementById('minimap-wrap').addEventListener('click', toggleAtlas);
    document.getElementById('btn-close-atlas').addEventListener('click', toggleAtlas);
    document.getElementById('btn-clear-pin').addEventListener('click', function () {
      state.waypoint = null;
      refreshRoute();
      audio.playClick();
    });
    document.getElementById('btn-lantern').addEventListener('click', function () {
      state.player.lanternOn = !state.player.lanternOn;
      audio.playClick();
    });
    document.getElementById('btn-audio').addEventListener('click', function () { audio.toggle(); });
    document.getElementById('btn-help').addEventListener('click', toggleHelp);
    document.getElementById('btn-close-help').addEventListener('click', toggleHelp);
    document.getElementById('btn-restart-help').addEventListener('click', restartGame);
    document.getElementById('btn-play-again').addEventListener('click', restartGame);
    document.getElementById('btn-keep-exploring').addEventListener('click', function () {
      state.mode = 'play';
      hud.showFinale(false);
    });
    document.getElementById('interact-chip').addEventListener('click', performInteract);
    document.getElementById('atlas-canvas').addEventListener('click', function (e) {
      const pt = hud.atlasToWorld(e.clientX, e.clientY);
      if (state.waypoint && Math.hypot(pt.x - state.waypoint.x, pt.y - state.waypoint.y) < 180) {
        state.waypoint = null;
      } else {
        state.waypoint = pt;
      }
      refreshRoute();
      audio.playClick();
      if (frozen) render();
    });
    canvas.addEventListener('click', function () {
      if (state.mode === 'title') startGame();
      else performInteract();
    });

    // Boot
    resize();
    state = makeInitialState();
    refreshRoute();
    if (params.shot) {
      composeShot(params.shot);
    } else {
      hud.showTitle(true, false);
      render();
      global.requestAnimationFrame(step);
    }
  }

  EV.engine = { startEmbervale: startEmbervale };
  global.addEventListener('DOMContentLoaded', startEmbervale);
})(window);
