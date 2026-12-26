/* Offline synthesized WebAudio sound effects and gentle ambient loop. */
(function (global) {
  'use strict';

  const EV = global.EV = global.EV || {};

  function createAudio() {
    let ctx = null;
    let master = null;
    let engineOsc = null;
    let engineGain = null;
    let enabled = false;
    let muted = true;
    let musicTimer = 0;
    let noteIndex = 0;
    const scale = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 392.0, 329.63];

    function unlock() {
      if (ctx) {
        if (ctx.state === 'suspended') ctx.resume().catch(function () {});
        return;
      }
      const AC = global.AudioContext || global.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.24;
      master.connect(ctx.destination);

      // Gentle Sunbuggy engine synth
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 54;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 180;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engineOsc.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(master);
      engineOsc.start();
      enabled = true;
    }

    function setMuted(nextMuted) {
      muted = !!nextMuted;
      if (!muted) unlock();
      if (master && ctx) master.gain.setTargetAtTime(muted ? 0 : 0.24, ctx.currentTime, 0.04);
      return muted;
    }

    function toggle() {
      return setMuted(!muted);
    }

    function playTone(freq, dur, type, vol, slideTo) {
      if (!enabled || muted || !ctx || !master) return;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, t);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol || 0.2, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(g);
      g.connect(master);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    }

    function playShard() {
      playTone(587.3, 0.22, 'triangle', 0.22, 880);
      setTimeout(function () { playTone(880, 0.28, 'sine', 0.18, 1174.6); }, 65);
    }

    function playBeacon() {
      [261.63, 329.63, 392.0, 523.25].forEach(function (f, i) {
        setTimeout(function () { playTone(f, 0.85, 'triangle', 0.18, f * 1.008); }, i * 85);
      });
    }

    function playCrate() {
      playTone(130, 0.13, 'square', 0.22, 52);
      playTone(220, 0.08, 'triangle', 0.14, 90);
    }

    function playBoost() {
      playTone(180, 0.28, 'sawtooth', 0.11, 460);
    }

    function playClick() {
      playTone(520, 0.06, 'sine', 0.1, 660);
    }

    function playStep() {
      playTone(95 + Math.random() * 20, 0.045, 'triangle', 0.06, 65);
    }

    function playFirework() {
      playTone(210 + Math.random() * 180, 0.22, 'sine', 0.09, 640);
      setTimeout(function () { playTone(120 + Math.random() * 90, 0.3, 'triangle', 0.12, 48); }, 180);
    }

    function update(dt, driving, speedNorm) {
      if (!enabled || !ctx) return;
      if (engineGain && engineOsc) {
        const targetGain = (!muted && driving) ? (0.04 + speedNorm * 0.09) : 0;
        engineGain.gain.setTargetAtTime(targetGain, ctx.currentTime, 0.05);
        engineOsc.frequency.setTargetAtTime(48 + speedNorm * 82, ctx.currentTime, 0.06);
      }
      if (!muted) {
        musicTimer -= dt;
        if (musicTimer <= 0) {
          musicTimer = 1.15;
          playTone(scale[noteIndex % scale.length], 0.9, 'sine', 0.032);
          noteIndex += 1;
        }
      }
    }

    return {
      unlock: unlock,
      setMuted: setMuted,
      toggle: toggle,
      isMuted: function () { return muted; },
      playShard: playShard,
      playBeacon: playBeacon,
      playCrate: playCrate,
      playBoost: playBoost,
      playClick: playClick,
      playStep: playStep,
      playFirework: playFirework,
      update: update,
    };
  }

  EV.audio = { createAudio: createAudio };
})(window);
