// Main simulation loop, physics, collision, camera, input, quests, and deterministic screenshot scenes.
(function createEngineModule(global) {
  'use strict';

  const Embervale = global.Embervale;
  const { clamp, lerp, lerpAngle, dist, parseLaunchOptions } = Embervale.core;
  const W = Embervale.worldData;
  const RW = Embervale.renderWorld;
  const RE = Embervale.renderEntities;

  const launch = parseLaunchOptions();
  const audio = Embervale.audio.createAudioEngine();
  const hud = Embervale.hud.createHudController();

  const canvas = document.getElementById('world-canvas');
  const ctx = canvas.getContext('2d');
  const titleOverlay = document.getElementById('title-overlay');
  const mapOverlay = document.getElementById('map-overlay');
  const victoryOverlay = document.getElementById('victory-overlay');
  const hudLayer = document.getElementById('hud-layer');

  const terrainCanvas = RW.createTerrainCache();
  const worldContent = Embervale.worldProps.buildWorldProps(launch.seed);

  let viewW = 1280;
  let viewH = 720;
  const keys = {};
  let simTime = 0;
  let lastFrame = 0;
  let animationHandle = 0;

  function makeInitialState() {
    return {
      phase: 'title', // title | play | victory
      mapOpen: false,
      questIndex: 0,
      litBeacons: {},
      collectedShards: {},
      customWaypoint: null,
      dialogue: null,
      banner: null,
      elapsedSeconds: 0,
      distanceTraveled: 0,
      timeOfDay: 0.37, // warm sunlit morning
      player: {
        x: 1995,
        y: 2115,
        vx: 0,
        vy: 0,
        angle: -0.06,
        stamina: 100,
        health: 100,
        sprinting: false,
        inVehicle: false,
      },
      buggy: {
        x: 2095,
        y: 2112,
        angle: -0.03,
        speed: 0,
        boost: 100,
      },
      cam: {
        x: 2040,
        y: 2100,
        zoom: 0.94,
      },
      particles: [],
      tracks: [],
    };
  }

  let state = makeInitialState();

  function resizeCanvas() {
    const dpr = Math.min(global.devicePixelRatio || 1, 2);
    viewW = global.innerWidth || 1280;
    viewH = global.innerHeight || 720;
    canvas.width = Math.round(viewW * dpr);
    canvas.height = Math.round(viewH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function showBanner(kicker, title, sub, duration) {
    state.banner = { kicker, title, sub, timer: duration || 3.4 };
  }

  function emitParticles(x, y, count, color, speed, size, life) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = speed * (0.35 + Math.random() * 0.85);
      state.particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        color,
        size: size * (0.65 + Math.random() * 0.65),
        life: life * (0.6 + Math.random() * 0.6),
        maxLife: life,
      });
    }
    if (state.particles.length > 260) {
      state.particles.splice(0, state.particles.length - 260);
    }
  }

  function getActiveTarget() {
    if (state.customWaypoint) {
      return {
        x: state.customWaypoint.x,
        y: state.customWaypoint.y,
        label: 'Custom Waypoint',
      };
    }
    const idx = Math.min(state.questIndex, W.QUEST_STEPS.length - 1);
    const step = W.QUEST_STEPS[idx];
    return {
      x: step.targetX,
      y: step.targetY,
      label: step.title,
    };
  }

  function computeRoutePoints(target) {
    const startX = state.player.inVehicle ? state.buggy.x : state.player.x;
    const startY = state.player.inVehicle ? state.buggy.y : state.player.y;
    const points = [[startX, startY]];

    // Route neatly across Willowspan Bridge when crossing between west and east riverbanks.
    const westSide = startX < 3180;
    const targetEast = target.x > 3300;
    const targetWest = target.x < 3060;
    if ((westSide && targetEast) || (!westSide && targetWest)) {
      const bridgeY = startY > 2720 || target.y > 2900 ? 3220 : 2060;
      const bridgeX = bridgeY === 3220 ? 3420 : 3180;
      if (Math.abs(startX - bridgeX) > 220) {
        points.push([bridgeX + (westSide ? -190 : 190), bridgeY]);
        points.push([bridgeX + (westSide ? 190 : -190), bridgeY]);
      }
    }
    points.push([target.x, target.y]);
    return points;
  }

  function isBlocked(x, y, radius) {
    if (x < 80 || x > W.WORLD_WIDTH - 80 || y < 80 || y > W.WORLD_HEIGHT - 80) return true;
    if (W.isWaterAt(x, y)) return true;

    for (let i = 0; i < W.BUILDINGS.length; i++) {
      const b = W.BUILDINGS[i];
      if (
        x > b.x - b.w * 0.5 - radius &&
        x < b.x + b.w * 0.5 + radius &&
        y > b.y - b.h * 0.5 - radius &&
        y < b.y + b.h * 0.5 + radius
      ) {
        return true;
      }
    }
    for (let i = 0; i < worldContent.colliders.length; i++) {
      const c = worldContent.colliders[i];
      if (dist(x, y, c.x, c.y) < c.r + radius) return true;
    }
    return false;
  }

  function moveWithSlide(entity, dx, dy, radius) {
    const startX = entity.x;
    const startY = entity.y;
    if (!isBlocked(entity.x + dx, entity.y, radius)) entity.x += dx;
    if (!isBlocked(entity.x, entity.y + dy, radius)) entity.y += dy;
    state.distanceTraveled += dist(startX, startY, entity.x, entity.y);
  }

  function findNearbyPrompt() {
    if (state.dialogue) return null;
    const ax = state.player.inVehicle ? state.buggy.x : state.player.x;
    const ay = state.player.inVehicle ? state.buggy.y : state.player.y;

    if (!state.player.inVehicle && dist(ax, ay, state.buggy.x, state.buggy.y) < 92) {
      return { kind: 'board', x: state.buggy.x, y: state.buggy.y, label: 'Drive Sunbuggy' };
    }

    // Check unlit beacon landmarks.
    for (let i = 0; i < W.LANDMARKS.length; i++) {
      const lm = W.LANDMARKS[i];
      if (!lm.isBeacon || state.litBeacons[lm.id]) continue;
      if (dist(ax, ay, lm.x, lm.y) < lm.radius + 35) {
        return { kind: 'beacon', landmark: lm, x: lm.x, y: lm.y, label: `Kindle ${lm.name}` };
      }
    }

    // Check NPCs.
    for (let i = 0; i < W.NPCS.length; i++) {
      const npc = W.NPCS[i];
      if (dist(ax, ay, npc.x, npc.y) < 96) {
        return { kind: 'npc', npc, x: npc.x, y: npc.y, label: `Talk to ${npc.name}` };
      }
    }
    return null;
  }

  function advanceQuest(stepId) {
    const step = W.QUEST_STEPS[state.questIndex];
    if (!step || step.id !== stepId) return;
    showBanner('TASK COMPLETE', step.completeText, step.completeSub, 3.8);
    audio.playTaskComplete();
    state.questIndex++;
    if (state.questIndex >= W.QUEST_STEPS.length) {
      audio.playVictoryFanfare();
      state.phase = 'victory';
      hud.showVictoryStats(state);
      victoryOverlay.classList.remove('hidden');
    }
  }

  function tryInteract() {
    if (state.phase !== 'play' || state.mapOpen) return;
    audio.ensureStarted();

    if (state.dialogue) {
      state.dialogue = null;
      return;
    }

    if (state.player.inVehicle) {
      // Allow lighting beacon or exiting vehicle.
      const prompt = findNearbyPrompt();
      if (prompt && prompt.kind === 'beacon') {
        igniteBeacon(prompt.landmark);
        return;
      }
      // Exit beside the buggy door.
      const ex = state.buggy.x - Math.sin(state.buggy.angle) * 52;
      const ey = state.buggy.y + Math.cos(state.buggy.angle) * 52;
      state.player.inVehicle = false;
      state.player.x = isBlocked(ex, ey, 14) ? state.buggy.x : ex;
      state.player.y = isBlocked(ex, ey, 14) ? state.buggy.y - 44 : ey;
      state.buggy.speed *= 0.25;
      audio.playDoorToggle(false);
      return;
    }

    const prompt = findNearbyPrompt();
    if (!prompt) return;

    if (prompt.kind === 'board') {
      state.player.inVehicle = true;
      audio.playDoorToggle(true);
      advanceQuest('board_buggy');
      return;
    }

    if (prompt.kind === 'npc') {
      state.dialogue = { speaker: prompt.npc.name, text: prompt.npc.line };
      audio.playDialogueChirp();
      if (prompt.npc.id === 'talia') {
        advanceQuest('meet_talia');
      }
      return;
    }

    if (prompt.kind === 'beacon') {
      igniteBeacon(prompt.landmark);
    }
  }

  function igniteBeacon(lm) {
    if (state.litBeacons[lm.id]) return;
    state.litBeacons[lm.id] = true;
    emitParticles(lm.x, lm.y, 44, '#ffd452', 190, 6.5, 1.35);
    emitParticles(lm.x, lm.y, 24, '#ff7d2e', 135, 5, 1.1);
    if (lm.id === 'saffron_windmill') advanceQuest('kindle_windmill');
    if (lm.id === 'cinderpeak') advanceQuest('kindle_observatory');
    if (lm.id === 'suncrest') advanceQuest('kindle_lighthouse');
  }

  function toggleMap() {
    if (state.phase !== 'play') return;
    state.mapOpen = !state.mapOpen;
    mapOverlay.classList.toggle('hidden', !state.mapOpen);
  }

  function startGame() {
    audio.ensureStarted();
    state.phase = 'play';
    titleOverlay.classList.add('hidden');
    hudLayer.classList.remove('hidden');
    showBanner('JOURNEY BEGUN', 'Embervale Awaits', 'Meet Keeper Talia in Hearthbrook Square.', 3.2);
  }

  function restartGame() {
    state = makeInitialState();
    state.phase = 'play';
    victoryOverlay.classList.add('hidden');
    mapOverlay.classList.add('hidden');
    titleOverlay.classList.add('hidden');
    hudLayer.classList.remove('hidden');
    showBanner('FRESH JOURNEY', 'Back in Hearthbrook', 'Follow the golden route to relight every beacon.', 3.0);
  }

  function getShadowVector() {
    const sunShift = (state.timeOfDay - 0.5) * 26;
    return { x: clamp(sunShift + 9, -14, 18), y: 10 };
  }

  function updateSimulation(dt) {
    simTime += dt;
    if (state.phase === 'title') {
      // Gentle living showcase pan behind the title screen.
      state.cam.x = 2030 + Math.sin(simTime * 0.22) * 140;
      state.cam.y = 2090 + Math.cos(simTime * 0.16) * 55;
      state.cam.zoom = 0.90;
      return;
    }

    if (state.phase === 'play' && !state.mapOpen) {
      state.elapsedSeconds += dt;
      state.timeOfDay = (state.timeOfDay + dt * 0.0042) % 1;
    }

    if (state.banner && state.banner.timer > 0) {
      state.banner.timer -= dt;
      if (state.banner.timer <= 0) state.banner = null;
    }

    let speedKmh = 0;

    if (state.phase === 'play' && !state.mapOpen && !state.dialogue) {
      let ix = 0;
      let iy = 0;
      if (keys.KeyW || keys.ArrowUp) iy -= 1;
      if (keys.KeyS || keys.ArrowDown) iy += 1;
      if (keys.KeyA || keys.ArrowLeft) ix -= 1;
      if (keys.KeyD || keys.ArrowRight) ix += 1;
      const shift = Boolean(keys.ShiftLeft || keys.ShiftRight);

      if (state.player.inVehicle) {
        const b = state.buggy;
        const mag = Math.hypot(ix, iy);
        const targetAngle = mag > 0 ? Math.atan2(iy, ix) : b.angle;
        const boosting = shift && mag > 0 && b.boost > 4;
        const onRoad = W.getRoadDistance(b.x, b.y) < 12;
        const maxSpeed = (onRoad ? 420 : 315) * (boosting ? 1.42 : 1.0);

        if (mag > 0) {
          b.angle = lerpAngle(b.angle, targetAngle, Math.min(1, dt * 6.5));
          b.speed = lerp(b.speed, maxSpeed, Math.min(1, dt * 3.8));
          if (boosting) {
            b.boost = Math.max(0, b.boost - dt * 34);
            emitParticles(
              b.x - Math.cos(b.angle) * 32,
              b.y - Math.sin(b.angle) * 32,
              2, '#ffcf48', 70, 5, 0.35
            );
          } else {
            b.boost = Math.min(100, b.boost + dt * 18);
          }
        } else {
          b.speed *= Math.pow(0.06, dt);
          b.boost = Math.min(100, b.boost + dt * 24);
        }

        const dx = Math.cos(b.angle) * b.speed * dt;
        const dy = Math.sin(b.angle) * b.speed * dt;
        const prevX = b.x;
        const prevY = b.y;
        moveWithSlide(b, dx, dy, 24);
        if (Math.hypot(b.x - prevX, b.y - prevY) < Math.abs(b.speed * dt) * 0.25) {
          b.speed *= 0.45;
        }
        state.player.x = b.x;
        state.player.y = b.y;
        speedKmh = Math.abs(b.speed) * 0.16;

        if (Math.abs(b.speed) > 85) {
          state.tracks.push({ x: b.x - Math.cos(b.angle) * 20, y: b.y - Math.sin(b.angle) * 20, life: 1 });
          if (Math.random() < 0.55) {
            emitParticles(
              b.x - Math.cos(b.angle) * 28 + (Math.random() - 0.5) * 14,
              b.y - Math.sin(b.angle) * 28 + (Math.random() - 0.5) * 14,
              1, '#e8d7b2', 35, 5.5, 0.5
            );
          }
        }
        audio.updateMovementSound(dt, true, clamp(Math.abs(b.speed) / 480, 0, 1), boosting);
      } else {
        const p = state.player;
        const mag = Math.hypot(ix, iy);
        const sprinting = shift && mag > 0 && p.stamina > 2;
        p.sprinting = sprinting;
        const maxSpeed = sprinting ? 235 : 155;

        if (mag > 0) {
          const nx = ix / mag;
          const ny = iy / mag;
          p.vx = lerp(p.vx, nx * maxSpeed, Math.min(1, dt * 11));
          p.vy = lerp(p.vy, ny * maxSpeed, Math.min(1, dt * 11));
          p.angle = lerpAngle(p.angle, Math.atan2(ny, nx), Math.min(1, dt * 12));
          if (sprinting) p.stamina = Math.max(0, p.stamina - dt * 26);
          else p.stamina = Math.min(100, p.stamina + dt * 16);
          if (Math.random() < 0.25) {
            emitParticles(p.x, p.y + 8, 1, '#e3d2ab', 22, 3.8, 0.35);
          }
        } else {
          p.vx *= Math.pow(0.002, dt);
          p.vy *= Math.pow(0.002, dt);
          p.stamina = Math.min(100, p.stamina + dt * 22);
        }

        moveWithSlide(p, p.vx * dt, p.vy * dt, 13);
        const sp = Math.hypot(p.vx, p.vy);
        speedKmh = sp * 0.08;
        audio.updateMovementSound(dt, false, clamp(sp / 240, 0, 1), sprinting);
      }

      // Auto-complete bridge crossing step once east of Willowspan Bridge.
      const ax = state.player.inVehicle ? state.buggy.x : state.player.x;
      const ay = state.player.inVehicle ? state.buggy.y : state.player.y;
      if (state.questIndex === 2 && ax > 3275 && Math.abs(ay - 2060) < 160) {
        advanceQuest('cross_bridge');
      }

      // Collect nearby Ember Shards with gentle pickup chime and sparkle burst.
      for (let i = 0; i < W.SHARDS.length; i++) {
        const sh = W.SHARDS[i];
        if (state.collectedShards[sh.id]) continue;
        if (dist(ax, ay, sh.x, sh.y) < 52) {
          state.collectedShards[sh.id] = true;
          emitParticles(sh.x, sh.y, 20, '#5ef0ff', 140, 4.8, 0.8);
          audio.playShardPickup();
          showBanner('SHARD COLLECTED', sh.label, `${Object.keys(state.collectedShards).length}/${W.SHARDS.length} Ember Shards gathered.`, 2.4);
        }
      }

      // Clear custom waypoint when reached.
      if (state.customWaypoint && dist(ax, ay, state.customWaypoint.x, state.customWaypoint.y) < 65) {
        state.customWaypoint = null;
      }

      // Camera frames the valley with speed-based lookahead and slight zoom-out when driving.
      const targetZoom = state.player.inVehicle ? 0.82 : 0.94;
      const lookX = state.player.inVehicle ? Math.cos(state.buggy.angle) * Math.min(125, state.buggy.speed * 0.28) : state.player.vx * 0.16;
      const lookY = state.player.inVehicle ? Math.sin(state.buggy.angle) * Math.min(90, state.buggy.speed * 0.22) : state.player.vy * 0.16;
      const targetCamX = clamp(ax + lookX, viewW * 0.5 / targetZoom, W.WORLD_WIDTH - viewW * 0.5 / targetZoom);
      const targetCamY = clamp(ay + lookY, viewH * 0.5 / targetZoom, W.WORLD_HEIGHT - viewH * 0.5 / targetZoom);
      state.cam.x = lerp(state.cam.x, targetCamX, Math.min(1, dt * 6));
      state.cam.y = lerp(state.cam.y, targetCamY, Math.min(1, dt * 6));
      state.cam.zoom = lerp(state.cam.zoom, targetZoom, Math.min(1, dt * 3.5));
    }

    // Update particles & tracks.
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.pow(0.18, dt);
      p.vy *= Math.pow(0.18, dt);
      p.life -= dt;
      if (p.life <= 0) state.particles.splice(i, 1);
    }
    for (let i = state.tracks.length - 1; i >= 0; i--) {
      state.tracks[i].life -= dt * 0.45;
      if (state.tracks[i].life <= 0) state.tracks.splice(i, 1);
    }

    const activeTarget = getActiveTarget();
    const routePoints = computeRoutePoints(activeTarget);
    hud.updateHud(state, terrainCanvas, routePoints, activeTarget, speedKmh);
  }

  function renderFrame() {
    ctx.clearRect(0, 0, viewW, viewH);
    const cam = state.cam;
    const shadowVec = getShadowVector();
    const daylight = state.timeOfDay > 0.85 || state.timeOfDay < 0.22 ? 0.35 : state.timeOfDay > 0.7 ? 0.65 : 1.0;

    ctx.save();
    ctx.translate(viewW * 0.5, viewH * 0.5);
    ctx.scale(cam.zoom, cam.zoom);
    ctx.translate(-cam.x, -cam.y);

    RW.drawTerrainBackdrop(ctx, terrainCanvas, cam, viewW, viewH);
    RW.drawRiverDetails(ctx, simTime);
    RW.drawRoadsAndPlaza(ctx);

    const activeTarget = getActiveTarget();
    const routePoints = computeRoutePoints(activeTarget);
    if (state.phase !== 'title') {
      RW.drawActiveRouteLine(ctx, routePoints, simTime);
    }

    RW.drawBridges(ctx, shadowVec);
    RE.drawParticlesAndTracks(ctx, state.particles, state.tracks);
    RW.drawBuildings(ctx, shadowVec);
    RW.drawLandmarks(ctx, state.litBeacons, simTime, shadowVec);
    RE.drawShards(ctx, state.collectedShards, simTime);
    RE.drawNpcs(ctx, state, shadowVec, simTime);
    RE.drawWorldProps(ctx, worldContent.props, cam, viewW, viewH, shadowVec, simTime);
    RE.drawSunbuggy(ctx, state.buggy, shadowVec, daylight, simTime);
    RE.drawPlayer(ctx, state.player, shadowVec, simTime);
    RE.drawBirdsAndClouds(ctx, cam, viewW, viewH, simTime);

    if (state.phase === 'play') {
      RW.drawLandmarkLabels(ctx, state, cam, viewW, viewH);
      const prompt = findNearbyPrompt();
      if (prompt) RE.drawWorldPrompt(ctx, prompt);
    }

    ctx.restore();
    RE.drawDaylightOverlay(ctx, viewW, viewH, state.timeOfDay);
  }

  function configureScreenshotScene(shot) {
    state = makeInitialState();
    state.phase = 'play';
    titleOverlay.classList.add('hidden');
    hudLayer.classList.remove('hidden');
    simTime = 4.2;

    if (shot === 'cover') {
      // Sunlit Hearthbrook Square: player beside Sunbuggy, fountain, cottages, golden route extending east toward Willowspan Bridge.
      state.timeOfDay = 0.42;
      state.questIndex = 2;
      state.player.x = 2032;
      state.player.y = 2110;
      state.player.angle = -0.04;
      state.buggy.x = 2118;
      state.buggy.y = 2112;
      state.buggy.angle = -0.02;
      state.cam.x = 2055;
      state.cam.y = 2095;
      state.cam.zoom = 0.82;
      state.collectedShards.s1 = true;
      state.banner = null;
    } else if (shot === 'vehicle') {
      // Driving the Sunbuggy east across Willowspan Bridge over Azure River toward Amber Wheatlands.
      state.timeOfDay = 0.56;
      state.questIndex = 3;
      state.player.inVehicle = true;
      state.buggy.x = 3218;
      state.buggy.y = 2060;
      state.buggy.angle = 0.04;
      state.buggy.speed = 415;
      state.buggy.boost = 78;
      state.cam.x = 3305;
      state.cam.y = 2060;
      state.cam.zoom = 0.78;
      state.collectedShards.s1 = true;
      state.collectedShards.s3 = true;
      for (let i = 0; i < 12; i++) {
        state.tracks.push({ x: 2990 + i * 18, y: 2050, life: 0.25 + i * 0.065 });
        state.tracks.push({ x: 2990 + i * 18, y: 2070, life: 0.25 + i * 0.065 });
      }
      // Trailing dust & golden boost embers.
      for (let i = 0; i < 12; i++) {
        state.particles.push({
          x: 3172 - i * 11,
          y: 2056 + Math.sin(i * 1.9) * 11,
          vx: 0, vy: 0,
          color: i % 3 === 0 ? '#ffd04d' : '#f2e4c4',
          size: 4 + (i % 4) * 2.2,
          life: 1 - i * 0.06,
          maxLife: 1,
        });
      }
    } else if (shot === 'map') {
      // Full-screen Cartographer's Atlas open with route, biomes, landmarks, shards, and custom waypoint.
      state.timeOfDay = 0.62;
      state.questIndex = 3;
      state.litBeacons.saffron_windmill = true;
      state.player.inVehicle = true;
      state.buggy.x = 3420;
      state.buggy.y = 2120;
      state.buggy.angle = 0.25;
      state.collectedShards.s1 = true;
      state.collectedShards.s3 = true;
      state.collectedShards.s5 = true;
      state.customWaypoint = { x: 5640, y: 1060 };
      state.mapOpen = true;
      mapOverlay.classList.remove('hidden');
      state.cam.x = 3420;
      state.cam.y = 2120;
      state.cam.zoom = 0.80;
    } else if (shot === 'quest') {
      // Golden-hour arrival at Saffron Windmill right as the beacon ignites with completion banner.
      state.timeOfDay = 0.74;
      state.questIndex = 4;
      state.litBeacons.saffron_windmill = true;
      state.player.inVehicle = false;
      state.player.x = 4480;
      state.player.y = 2536;
      state.player.angle = -0.58;
      state.buggy.x = 4340;
      state.buggy.y = 2576;
      state.buggy.angle = -0.25;
      state.cam.x = 4560;
      state.cam.y = 2475;
      state.cam.zoom = 0.84;
      state.collectedShards.s1 = true;
      state.collectedShards.s3 = true;
      state.collectedShards.s4 = true;
      // Radiant golden spark ring expanding from the lit windmill beacon.
      for (let i = 0; i < 36; i++) {
        const a = (i / 36) * Math.PI * 2;
        const r = 68 + (i % 4) * 28;
        state.particles.push({
          x: 4560 + Math.cos(a) * r,
          y: 2460 + Math.sin(a) * r,
          vx: 0, vy: 0,
          color: i % 3 === 0 ? '#fff2a6' : i % 2 === 0 ? '#ffbc38' : '#ff7b2a',
          size: 4.5 + (i % 3) * 2.5,
          life: 0.85,
          maxLife: 1,
        });
      }
      showBanner('TASK COMPLETE', 'Saffron Beacon Kindled!', 'Follow the golden route north-east to Cinderpeak Observatory.', 10);
    }

    const activeTarget = getActiveTarget();
    const routePoints = computeRoutePoints(activeTarget);
    const fakeSpeed = state.player.inVehicle ? Math.abs(state.buggy.speed) * 0.16 : 0;
    hud.updateHud(state, terrainCanvas, routePoints, activeTarget, fakeSpeed);
    renderFrame();
  }

  function bindEvents() {
    global.addEventListener('resize', resizeCanvas);
    global.addEventListener('keydown', (evt) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(evt.code)) {
        evt.preventDefault();
      }
      keys[evt.code] = true;

      if (state.phase === 'title' && (evt.code === 'Enter' || evt.code === 'Space')) {
        startGame();
        return;
      }
      if (state.phase === 'victory' && (evt.code === 'Enter' || evt.code === 'KeyR')) {
        restartGame();
        return;
      }
      if (evt.code === 'KeyE') tryInteract();
      if (evt.code === 'KeyM') toggleMap();
      if (evt.code === 'Escape' && state.mapOpen) toggleMap();
      if (evt.code === 'KeyN') hud.updateMuteButton(audio.toggleMute());
    });
    global.addEventListener('keyup', (evt) => {
      keys[evt.code] = false;
    });

    canvas.addEventListener('click', (evt) => {
      if (state.phase !== 'play' || state.mapOpen) return;
      const wx = state.cam.x + (evt.clientX - viewW * 0.5) / state.cam.zoom;
      const wy = state.cam.y + (evt.clientY - viewH * 0.5) / state.cam.zoom;
      const prompt = findNearbyPrompt();
      if (prompt && dist(wx, wy, prompt.x, prompt.y) < 110) {
        tryInteract();
      }
    });

    document.getElementById('btn-play').addEventListener('click', startGame);
    document.getElementById('btn-restart').addEventListener('click', restartGame);
    document.getElementById('btn-map').addEventListener('click', toggleMap);
    document.getElementById('btn-close-map').addEventListener('click', toggleMap);
    document.getElementById('minimap-button').addEventListener('click', toggleMap);
    document.getElementById('dialogue-close').addEventListener('click', () => {
      state.dialogue = null;
    });
    document.getElementById('btn-clear-wp').addEventListener('click', () => {
      state.customWaypoint = null;
    });
    document.getElementById('btn-mute').addEventListener('click', () => {
      audio.ensureStarted();
      hud.updateMuteButton(audio.toggleMute());
    });
    document.getElementById('fullmap-canvas').addEventListener('click', (evt) => {
      const pt = hud.canvasPointToWorld(evt);
      if (state.customWaypoint && dist(pt.x, pt.y, state.customWaypoint.x, state.customWaypoint.y) < 180) {
        state.customWaypoint = null;
      } else {
        state.customWaypoint = pt;
        audio.playDialogueChirp();
      }
    });
  }

  function frame(now) {
    const dt = lastFrame ? Math.min(0.05, (now - lastFrame) / 1000) : 0.016;
    lastFrame = now;
    if (!launch.shot) {
      updateSimulation(dt);
    }
    renderFrame();
    animationHandle = global.requestAnimationFrame(frame);
  }

  resizeCanvas();
  bindEvents();
  if (launch.shot) {
    configureScreenshotScene(launch.shot);
  } else {
    lastFrame = performance.now();
    animationHandle = global.requestAnimationFrame(frame);
  }

  Embervale.engine = {
    getState: () => state,
    startGame,
    restartGame,
    tryInteract,
    toggleMap,
    stopLoop: () => global.cancelAnimationFrame(animationHandle),
  };
})(window);
