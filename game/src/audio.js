// WebAudio procedural sound synthesizer for Embervale (footsteps, engine hum, chimes, fanfares).
(function createAudioModule(global) {
  'use strict';

  const Embervale = global.Embervale;

  function createAudioEngine() {
    let ctx = null;
    let masterGain = null;
    let engineOsc = null;
    let engineSub = null;
    let engineGain = null;
    let muted = false;
    let initialized = false;
    let footstepTimer = 0;

    function ensureStarted() {
      if (initialized) {
        if (ctx && ctx.state === 'suspended') {
          ctx.resume().catch(() => {});
        }
        return true;
      }
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return false;
      try {
        ctx = new AudioCtx();
        masterGain = ctx.createGain();
        masterGain.gain.value = muted ? 0 : 0.34;
        masterGain.connect(ctx.destination);

        engineGain = ctx.createGain();
        engineGain.gain.value = 0;
        engineGain.connect(masterGain);

        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 260;
        filter.connect(engineGain);

        engineOsc = ctx.createOscillator();
        engineOsc.type = 'sawtooth';
        engineOsc.frequency.value = 54;
        engineOsc.connect(filter);
        engineOsc.start();

        engineSub = ctx.createOscillator();
        engineSub.type = 'triangle';
        engineSub.frequency.value = 27;
        engineSub.connect(filter);
        engineSub.start();

        initialized = true;
        return true;
      } catch {
        return false;
      }
    }

    function playTone(freq, duration, type, volume, slideTo) {
      if (muted || !ensureStarted()) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo) {
        osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume || 0.14, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    function updateMovementSound(dt, driving, speedRatio, sprinting) {
      if (!initialized || !engineGain) return;
      const now = ctx.currentTime;
      if (driving && !muted) {
        const baseFreq = 48 + speedRatio * 74;
        engineOsc.frequency.setTargetAtTime(baseFreq, now, 0.06);
        engineSub.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.06);
        engineGain.gain.setTargetAtTime(0.07 + speedRatio * 0.08, now, 0.08);
      } else {
        engineGain.gain.setTargetAtTime(0, now, 0.08);
      }

      if (!driving && speedRatio > 0.18 && !muted) {
        footstepTimer -= dt * (sprinting ? 1.55 : 1);
        if (footstepTimer <= 0) {
          footstepTimer = 0.34;
          const jitter = 110 + Math.random() * 45;
          playTone(jitter, 0.05, 'triangle', 0.045, 58);
        }
      } else {
        footstepTimer = 0.06;
      }
    }

    function playShardPickup() {
      playTone(660, 0.14, 'triangle', 0.16, 880);
      setTimeout(() => playTone(990, 0.22, 'sine', 0.14, 1320), 65);
    }

    function playDoorToggle(entering) {
      if (entering) {
        playTone(170, 0.12, 'triangle', 0.14, 240);
        setTimeout(() => playTone(90, 0.16, 'sawtooth', 0.08, 120), 60);
      } else {
        playTone(230, 0.12, 'triangle', 0.12, 135);
      }
    }

    function playDialogueChirp() {
      playTone(440, 0.08, 'sine', 0.1, 560);
      setTimeout(() => playTone(580, 0.11, 'triangle', 0.09, 640), 70);
    }

    function playTaskComplete() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, idx) => {
        setTimeout(() => playTone(n, 0.28, 'triangle', 0.14), idx * 95);
      });
    }

    function playVictoryFanfare() {
      const notes = [392.0, 523.25, 659.25, 783.99, 1046.5, 1318.5];
      notes.forEach((n, idx) => {
        setTimeout(() => playTone(n, 0.48, 'triangle', 0.16), idx * 120);
      });
    }

    function toggleMute() {
      muted = !muted;
      if (masterGain && ctx) {
        masterGain.gain.setTargetAtTime(muted ? 0 : 0.34, ctx.currentTime, 0.04);
      }
      return muted;
    }

    function isMuted() {
      return muted;
    }

    return {
      ensureStarted,
      updateMovementSound,
      playShardPickup,
      playDoorToggle,
      playDialogueChirp,
      playTaskComplete,
      playVictoryFanfare,
      toggleMute,
      isMuted,
    };
  }

  Embervale.audio = { createAudioEngine };
})(window);
