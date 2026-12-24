// Props, foliage, player character, Sunbuggy vehicle, NPCs, Ember Shards, particles, birds, sky tint.
(function createRenderEntitiesModule(global) {
  'use strict';

  const Embervale = global.Embervale;
  const W = Embervale.worldData;

  function drawWorldProps(ctx, props, cam, viewW, viewH, shadowVec, time) {
    const pad = 90;
    const minX = cam.x - viewW * 0.5 / cam.zoom - pad;
    const maxX = cam.x + viewW * 0.5 / cam.zoom + pad;
    const minY = cam.y - viewH * 0.5 / cam.zoom - pad;
    const maxY = cam.y + viewH * 0.5 / cam.zoom + pad;

    for (let i = 0; i < props.length; i++) {
      const p = props[i];
      if (p.x < minX || p.x > maxX || p.y < minY || p.y > maxY) continue;

      if (p.type === 'flower') {
        ctx.fillStyle = p.shade < 0.35 ? '#fff0a4' : p.shade < 0.7 ? '#f7b2c4' : '#ffffff';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3.2, 0, Math.PI * 2);
        ctx.arc(p.x + 7, p.y + 4, 2.7, 0, Math.PI * 2);
        ctx.arc(p.x - 5, p.y + 6, 2.4, 0, Math.PI * 2);
        ctx.fill();
        continue;
      }

      if (p.type === 'lily') {
        ctx.save();
        ctx.translate(p.x, p.y + Math.sin(time * 1.8 + p.x) * 1.5);
        ctx.rotate(p.rot);
        ctx.fillStyle = '#4e9c5a';
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0.25, Math.PI * 2 - 0.25);
        ctx.lineTo(0, 0);
        ctx.fill();
        if (p.shade > 0.65) {
          ctx.fillStyle = '#ffe5ee';
          ctx.beginPath();
          ctx.arc(2, -1, 3, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
        continue;
      }

      if (p.type === 'wheat') {
        const sway = Math.sin(time * 2.1 + p.x * 0.02) * 3;
        ctx.strokeStyle = p.shade > 0.5 ? '#c79728' : '#d8ad38';
        ctx.lineWidth = 3;
        for (let k = -1; k <= 1; k++) {
          ctx.beginPath();
          ctx.moveTo(p.x + k * 7, p.y + 7);
          ctx.lineTo(p.x + k * 7 + sway, p.y - p.size * 0.6);
          ctx.stroke();
        }
        continue;
      }

      if (p.type === 'hay') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = 'rgba(30, 22, 10, 0.22)';
        ctx.fillRect(-p.size + 4, -p.size * 0.6 + 5, p.size * 2, p.size * 1.2);
        ctx.fillStyle = '#d6ac45';
        ctx.strokeStyle = '#997123';
        ctx.lineWidth = 2;
        ctx.fillRect(-p.size, -p.size * 0.6, p.size * 2, p.size * 1.2);
        ctx.strokeRect(-p.size, -p.size * 0.6, p.size * 2, p.size * 1.2);
        ctx.restore();
        continue;
      }

      if (p.type === 'rock') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.fillStyle = 'rgba(26, 22, 16, 0.28)';
        ctx.beginPath();
        ctx.ellipse(shadowVec.x * 0.9, shadowVec.y * 0.9, p.size * 1.05, p.size * 0.8, p.rot, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = p.shade > 0.5 ? '#8f887d' : '#787167';
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size, p.size * 0.78, p.rot, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 248, 232, 0.26)';
        ctx.beginPath();
        ctx.ellipse(-p.size * 0.24, -p.size * 0.22, p.size * 0.45, p.size * 0.3, p.rot, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        continue;
      }

      if (p.type === 'bush') {
        ctx.fillStyle = 'rgba(24, 30, 14, 0.22)';
        ctx.beginPath();
        ctx.arc(p.x + shadowVec.x * 0.5, p.y + shadowVec.y * 0.5, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = p.shade > 0.5 ? '#4c8044' : '#3d6f3b';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.arc(p.x + p.size * 0.55, p.y + 3, p.size * 0.72, 0, Math.PI * 2);
        ctx.fill();
        continue;
      }

      if (p.type === 'palm') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.fillStyle = 'rgba(30, 26, 16, 0.22)';
        ctx.beginPath();
        ctx.arc(shadowVec.x * 1.1, shadowVec.y * 1.1, p.size * 0.78, 0, Math.PI * 2);
        ctx.fill();
        ctx.rotate(Math.sin(time * 1.2 + p.x) * 0.05 + p.rot);
        for (let f = 0; f < 6; f++) {
          ctx.rotate(Math.PI / 3);
          ctx.fillStyle = f % 2 === 0 ? '#4d924b' : '#3e7f42';
          ctx.beginPath();
          ctx.ellipse(p.size * 0.56, 0, p.size * 0.58, p.size * 0.18, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#8b643b';
        ctx.beginPath();
        ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        continue;
      }

      if (p.type === 'pine') {
        ctx.fillStyle = 'rgba(18, 28, 16, 0.28)';
        ctx.beginPath();
        ctx.arc(p.x + shadowVec.x * 1.15, p.y + shadowVec.y * 1.15, p.size * 0.88, 0, Math.PI * 2);
        ctx.fill();

        const layers = [
          { r: p.size, c: '#235134' },
          { r: p.size * 0.74, c: '#2e6b43' },
          { r: p.size * 0.44, c: '#468a52' },
        ];
        for (let l = 0; l < layers.length; l++) {
          const lay = layers[l];
          ctx.fillStyle = lay.c;
          ctx.beginPath();
          ctx.arc(p.x - l * 1.8, p.y - l * 2.2, lay.r, 0, Math.PI * 2);
          ctx.fill();
        }
        continue;
      }

      if (p.type === 'oak') {
        ctx.fillStyle = 'rgba(20, 28, 14, 0.26)';
        ctx.beginPath();
        ctx.arc(p.x + shadowVec.x * 1.1, p.y + shadowVec.y * 1.1, p.size * 0.94, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = p.shade > 0.5 ? '#4c883c' : '#588f3b';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = p.shade > 0.5 ? '#6ba748' : '#79b24a';
        ctx.beginPath();
        ctx.arc(p.x - p.size * 0.24, p.y - p.size * 0.24, p.size * 0.65, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawShards(ctx, collectedShards, time) {
    for (let i = 0; i < W.SHARDS.length; i++) {
      const s = W.SHARDS[i];
      if (collectedShards[s.id]) continue;
      const bob = Math.sin(time * 3.8 + i * 1.4) * 5;
      ctx.save();
      ctx.translate(s.x, s.y + bob);

      const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 28);
      g.addColorStop(0, 'rgba(130, 245, 255, 0.9)');
      g.addColorStop(0.5, 'rgba(56, 200, 224, 0.35)');
      g.addColorStop(1, 'rgba(56, 200, 224, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 28, 0, Math.PI * 2);
      ctx.fill();

      ctx.rotate(Math.sin(time * 2 + i) * 0.2);
      ctx.fillStyle = '#4be5f5';
      ctx.strokeStyle = '#e7ffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -14);
      ctx.lineTo(10, 0);
      ctx.lineTo(0, 14);
      ctx.lineTo(-10, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawNpcs(ctx, state, shadowVec, time) {
    for (let i = 0; i < W.NPCS.length; i++) {
      const npc = W.NPCS[i];
      const bob = Math.sin(time * 2.5 + i * 1.7) * 1.2;
      ctx.save();
      ctx.translate(npc.x, npc.y + bob);

      ctx.fillStyle = 'rgba(24, 18, 12, 0.28)';
      ctx.beginPath();
      ctx.ellipse(shadowVec.x * 0.4, shadowVec.y * 0.4 + 4, 13, 9, 0, 0, Math.PI * 2);
      ctx.fill();

      // Cloak body.
      ctx.fillStyle = npc.cloak;
      ctx.strokeStyle = '#2b1e14';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Head.
      ctx.fillStyle = '#f2cfa8';
      ctx.beginPath();
      ctx.arc(0, -6, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = npc.hair;
      ctx.beginPath();
      ctx.arc(0, -9, 8.2, Math.PI, Math.PI * 2);
      ctx.fill();

      // Quest indicator for Keeper Talia on step 0.
      if (i === 0 && state.questIndex === 0) {
        ctx.fillStyle = '#ffcb36';
        ctx.strokeStyle = '#7c450c';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, -28 + Math.sin(time * 5) * 3, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#3b2104';
        ctx.font = '900 12px "Trebuchet MS", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('!', 0, -27.5 + Math.sin(time * 5) * 3);
      }

      ctx.restore();
    }
  }

  function drawSunbuggy(ctx, buggy, shadowVec, daylight, time) {
    ctx.save();
    ctx.translate(buggy.x, buggy.y);
    ctx.rotate(buggy.angle);

    const bounce = Math.abs(buggy.speed) > 25 ? Math.sin(time * 26) * 0.9 : 0;

    // Ground shadow.
    ctx.fillStyle = 'rgba(20, 16, 10, 0.34)';
    ctx.beginPath();
    ctx.roundRect(-34 + shadowVec.x * 0.55, -20 + shadowVec.y * 0.55, 68, 40, 10);
    ctx.fill();

    // Headlight cones (brighter at dusk/evening).
    const coneAlpha = 0.14 + (1 - daylight) * 0.34;
    const beam = ctx.createLinearGradient(28, 0, 185, 0);
    beam.addColorStop(0, `rgba(255, 240, 170, ${coneAlpha.toFixed(2)})`);
    beam.addColorStop(1, 'rgba(255, 240, 170, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(28, -14);
    ctx.lineTo(185, -48);
    ctx.lineTo(185, 48);
    ctx.lineTo(28, 14);
    ctx.closePath();
    ctx.fill();

    // Four knobby tires.
    ctx.fillStyle = '#24201c';
    const wheels = [
      [-20, -21],
      [18, -21],
      [-20, 12],
      [18, 12],
    ];
    for (let i = 0; i < wheels.length; i++) {
      ctx.beginPath();
      ctx.roundRect(wheels[i][0] - 8, wheels[i][1], 16, 9, 3);
      ctx.fill();
    }

    // Chassis body (crimson & warm brass trim).
    ctx.translate(0, bounce);
    ctx.fillStyle = '#c84b2a';
    ctx.strokeStyle = '#3a2214';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(-30, -17, 60, 34, 8);
    ctx.fill();
    ctx.stroke();

    // Brass hood stripe.
    ctx.fillStyle = '#f2be49';
    ctx.fillRect(6, -15, 19, 30);

    // Open cabin interior & windshield.
    ctx.fillStyle = '#3a2d21';
    ctx.beginPath();
    ctx.roundRect(-14, -12, 22, 24, 4);
    ctx.fill();
    ctx.fillStyle = 'rgba(182, 232, 242, 0.78)';
    ctx.fillRect(6, -12, 6, 24);

    // Spare rear wheel.
    ctx.fillStyle = '#2d2722';
    ctx.beginPath();
    ctx.roundRect(-35, -9, 7, 18, 3);
    ctx.fill();

    // Glowing roof courier lantern.
    ctx.fillStyle = '#ffe074';
    ctx.beginPath();
    ctx.arc(-5, 0, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 214, 90, 0.28)';
    ctx.beginPath();
    ctx.arc(-5, 0, 16, 0, Math.PI * 2);
    ctx.fill();

    // Headlight lamps.
    ctx.fillStyle = '#fff5c0';
    ctx.beginPath();
    ctx.arc(28, -11, 3.6, 0, Math.PI * 2);
    ctx.arc(28, 11, 3.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawPlayer(ctx, player, shadowVec, time) {
    if (player.inVehicle) return;
    ctx.save();
    ctx.translate(player.x, player.y);

    const moving = Math.hypot(player.vx, player.vy) > 16;
    const stride = moving ? Math.sin(time * (player.sprinting ? 17 : 12)) * 5 : 0;

    // Ground shadow.
    ctx.fillStyle = 'rgba(20, 16, 10, 0.30)';
    ctx.beginPath();
    ctx.ellipse(shadowVec.x * 0.45, shadowVec.y * 0.45 + 4, 14, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(player.angle);

    // Flowing crimson-gold scarf tail trailing behind facing direction.
    const wave = Math.sin(time * 9 + player.x * 0.04) * 3.5;
    ctx.fillStyle = '#e4582e';
    ctx.beginPath();
    ctx.moveTo(-6, -4);
    ctx.quadraticCurveTo(-18, wave, -26, wave * 0.6 + 2);
    ctx.lineTo(-24, wave * 0.6 + 7);
    ctx.quadraticCurveTo(-16, wave + 4, -6, 4);
    ctx.closePath();
    ctx.fill();

    // Boots.
    ctx.fillStyle = '#472f1a';
    ctx.beginPath();
    ctx.arc(stride, -7, 4.5, 0, Math.PI * 2);
    ctx.arc(-stride, 7, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // Explorer satchel.
    ctx.fillStyle = '#9c672e';
    ctx.beginPath();
    ctx.roundRect(-12, -8, 8, 16, 3);
    ctx.fill();

    // Cobalt courier tunic.
    ctx.fillStyle = '#256e9c';
    ctx.strokeStyle = '#1d242a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 10.5, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Head & sunlit hat brim.
    ctx.fillStyle = '#f2cca4';
    ctx.beginPath();
    ctx.arc(2, 0, 8.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d49d46';
    ctx.strokeStyle = '#6c4818';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(1, 0, 9.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e8c06e';
    ctx.beginPath();
    ctx.arc(1, 0, 5.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawParticlesAndTracks(ctx, particles, tracks) {
    // Tire skid marks / soft dust tracks.
    for (let i = 0; i < tracks.length; i++) {
      const tr = tracks[i];
      ctx.fillStyle = `rgba(116, 86, 48, ${(tr.life * 0.25).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(tr.x, tr.y, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life / p.maxLife));
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawBirdsAndClouds(ctx, cam, viewW, viewH, time) {
    ctx.save();
    // Soft drifting cloud shadows for scale and movement.
    for (let i = 0; i < 6; i++) {
      const cx = ((i * 1550 + time * 26) % (W.WORLD_WIDTH + 900)) - 450;
      const cy = ((i * 780 + Math.sin(time * 0.08 + i) * 140) % (W.WORLD_HEIGHT + 600)) - 300;
      if (Math.abs(cx - cam.x) > viewW || Math.abs(cy - cam.y) > viewH) continue;
      ctx.fillStyle = 'rgba(26, 36, 44, 0.065)';
      ctx.beginPath();
      ctx.ellipse(cx, cy, 240, 125, -0.18, 0, Math.PI * 2);
      ctx.fill();
    }

    // Small soaring valley birds.
    ctx.strokeStyle = 'rgba(38, 34, 28, 0.45)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 7; i++) {
      const bx = ((i * 1120 + time * 64) % (W.WORLD_WIDTH + 400)) - 200;
      const by = (i * 590 + Math.sin(time * 1.4 + i) * 60) % W.WORLD_HEIGHT;
      if (Math.abs(bx - cam.x) > viewW * 0.8 || Math.abs(by - cam.y) > viewH * 0.8) continue;
      const flap = Math.sin(time * 6 + i * 2) * 4;
      ctx.beginPath();
      ctx.moveTo(bx - 9, by + flap);
      ctx.quadraticCurveTo(bx - 4, by - 4, bx, by);
      ctx.quadraticCurveTo(bx + 4, by - 4, bx + 9, by + flap);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawWorldPrompt(ctx, prompt) {
    if (!prompt) return;
    ctx.save();
    ctx.font = '800 13px "Trebuchet MS", "Segoe UI", sans-serif';
    const text = `[E] ${prompt.label}`;
    const w = ctx.measureText(text).width + 24;
    const h = 30;
    const x = prompt.x;
    const y = prompt.y - 46;

    ctx.fillStyle = 'rgba(42, 30, 18, 0.90)';
    ctx.strokeStyle = '#ffd15c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x - w * 0.5, y - h * 0.5, w, h, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fff5dc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y + 0.5);
    ctx.restore();
  }

  function drawDaylightOverlay(ctx, viewW, viewH, timeOfDay) {
    // 0.0=midnight, 0.25=dawn, 0.45=morning, 0.58=noon, 0.78=golden hour, 0.92=dusk
    let r = 255;
    let g = 215;
    let b = 150;
    let a = 0;
    if (timeOfDay > 0.68 && timeOfDay <= 0.86) {
      // Warm golden hour sunset wash.
      const t = (timeOfDay - 0.68) / 0.18;
      r = 255;
      g = 152;
      b = 64;
      a = Math.sin(t * Math.PI) * 0.14;
    } else if (timeOfDay > 0.86 || timeOfDay < 0.22) {
      r = 30;
      g = 46;
      b = 88;
      a = 0.22;
    } else if (timeOfDay >= 0.22 && timeOfDay < 0.38) {
      const t = (timeOfDay - 0.22) / 0.16;
      r = 255;
      g = 198;
      b = 128;
      a = (1 - t) * 0.10;
    }

    if (a > 0.005) {
      ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${a.toFixed(3)})`;
      ctx.fillRect(0, 0, viewW, viewH);
    }

    // Subtle warm edge vignette to frame the vista.
    const vig = ctx.createRadialGradient(
      viewW * 0.5, viewH * 0.5, Math.min(viewW, viewH) * 0.34,
      viewW * 0.5, viewH * 0.5, Math.max(viewW, viewH) * 0.72
    );
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(1, 'rgba(28, 20, 12, 0.22)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, viewW, viewH);
  }

  Embervale.renderEntities = {
    createTerrainCache: Embervale.renderWorld.createTerrainCache,
    drawWorldProps,
    drawShards,
    drawNpcs,
    drawSunbuggy,
    drawPlayer,
    drawParticlesAndTracks,
    drawBirdsAndClouds,
    drawWorldPrompt,
    drawDaylightOverlay,
  };
})(window);
