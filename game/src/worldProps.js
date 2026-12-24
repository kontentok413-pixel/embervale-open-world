// Deterministic prop scattering (trees, pines, boulders, wheat tufts, wildflowers, lily pads, palms).
(function createWorldPropsModule(global) {
  'use strict';

  const Embervale = global.Embervale;
  const { createSeededRng, dist } = Embervale.core;
  const W = Embervale.worldData;

  function buildWorldProps(seed) {
    const rng = createSeededRng(seed || 42);
    const props = [];
    const colliders = [];

    function tooCloseToBuilding(x, y, pad) {
      for (let i = 0; i < W.BUILDINGS.length; i++) {
        const b = W.BUILDINGS[i];
        if (
          x > b.x - b.w * 0.5 - pad &&
          x < b.x + b.w * 0.5 + pad &&
          y > b.y - b.h * 0.5 - pad &&
          y < b.y + b.h * 0.5 + pad
        ) {
          return true;
        }
      }
      return false;
    }

    function tooCloseToLandmark(x, y, extra) {
      for (let i = 0; i < W.LANDMARKS.length; i++) {
        const lm = W.LANDMARKS[i];
        if (dist(x, y, lm.x, lm.y) < lm.radius * 0.8 + extra) return true;
      }
      return false;
    }

    // Add solid landmark structure colliders (fountain, mill base, lighthouse base, observatory base).
    colliders.push({ x: 1860, y: 2100, r: 46, kind: 'fountain' });
    colliders.push({ x: 4560, y: 2460, r: 44, kind: 'windmill' });
    colliders.push({ x: 5640, y: 1060, r: 58, kind: 'observatory' });
    colliders.push({ x: 6320, y: 3260, r: 44, kind: 'lighthouse' });

    // Place trees, boulders, palms, hay bales, and bushes across the valley.
    for (let i = 0; i < 1600; i++) {
      const x = 140 + rng() * (W.WORLD_WIDTH - 280);
      const y = 140 + rng() * (W.WORLD_HEIGHT - 280);
      if (W.isWaterAt(x, y)) continue;
      if (W.isOnBridge(x, y, 70)) continue;
      if (W.getRoadDistance(x, y) < 62) continue;
      if (tooCloseToBuilding(x, y, 64)) continue;
      if (tooCloseToLandmark(x, y, 18)) continue;

      const w = W.getBiomeWeights(x, y);
      const riverDist = W.riverSignedDistance(x, y);
      if (riverDist < 42) continue;
      if (w.seaDist < 45) continue;

      const roll = rng();
      if (w.highlands > 0.45) {
        if (roll < 0.56) {
          const r = 18 + rng() * 20;
          props.push({ type: 'rock', x, y, size: r, shade: rng(), rot: rng() * Math.PI * 2 });
          colliders.push({ x, y, r: r * 0.72, kind: 'rock' });
        } else {
          props.push({ type: 'pine', x, y, size: 22 + rng() * 14, shade: rng(), rot: rng() * Math.PI * 2 });
        }
      } else if (w.coast > 0.45) {
        if (roll < 0.36) {
          props.push({ type: 'palm', x, y, size: 26 + rng() * 14, shade: rng(), rot: rng() * Math.PI * 2 });
        } else if (roll < 0.54) {
          const r = 14 + rng() * 12;
          props.push({ type: 'rock', x, y, size: r, shade: rng(), rot: rng() * Math.PI * 2 });
          colliders.push({ x, y, r: r * 0.68, kind: 'rock' });
        }
      } else if (w.forest > 0.38) {
        if (roll < 0.74) {
          const size = 28 + rng() * 18;
          props.push({ type: 'pine', x, y, size, shade: rng(), rot: rng() * Math.PI * 2 });
          colliders.push({ x, y, r: 10, kind: 'trunk' });
        } else {
          props.push({ type: 'oak', x, y, size: 26 + rng() * 14, shade: rng(), rot: rng() * Math.PI * 2 });
        }
      } else if (w.wheat > 0.45) {
        if (roll < 0.68) {
          props.push({ type: 'wheat', x, y, size: 18 + rng() * 10, shade: rng(), rot: rng() * 0.3 });
        } else if (roll < 0.82) {
          props.push({ type: 'hay', x, y, size: 15 + rng() * 6, shade: rng(), rot: rng() * Math.PI });
        } else {
          props.push({ type: 'oak', x, y, size: 24 + rng() * 10, shade: rng(), rot: rng() * Math.PI * 2 });
        }
      } else {
        if (roll < 0.36) {
          const size = 25 + rng() * 14;
          props.push({ type: 'oak', x, y, size, shade: rng(), rot: rng() * Math.PI * 2 });
          colliders.push({ x, y, r: 9, kind: 'trunk' });
        } else if (roll < 0.56) {
          props.push({ type: 'pine', x, y, size: 22 + rng() * 12, shade: rng(), rot: rng() * Math.PI * 2 });
        } else if (roll < 0.86) {
          props.push({ type: 'flower', x, y, size: 10 + rng() * 8, shade: rng(), rot: rng() * Math.PI * 2 });
        } else {
          props.push({ type: 'bush', x, y, size: 14 + rng() * 9, shade: rng(), rot: rng() * Math.PI * 2 });
        }
      }
    }

    // Add gentle lily pads in the river away from bridges.
    for (let i = 0; i < 110; i++) {
      const idx = Math.floor(rng() * (W.riverPolyline.length - 1));
      const p = W.riverPolyline[idx];
      const x = p[0] + (rng() - 0.5) * 140;
      const y = p[1] + (rng() - 0.5) * 140;
      if (W.riverSignedDistance(x, y) > -26 || W.isOnBridge(x, y, 45)) continue;
      props.push({ type: 'lily', x, y, size: 9 + rng() * 7, shade: rng(), rot: rng() * Math.PI * 2 });
    }

    // Decorative town trees framing Hearthbrook Square.
    const townTrees = [
      [1465, 2060, 'oak', 31],
      [1680, 1745, 'oak', 29],
      [2260, 1980, 'oak', 30],
      [1720, 2410, 'oak', 27],
      [2050, 2410, 'oak', 28],
      [2440, 2225, 'pine', 30],
      [2620, 1920, 'oak', 28],
      [2870, 2205, 'pine', 32],
      [3480, 1920, 'oak', 29],
      [3505, 2220, 'pine', 30],
    ];
    for (let i = 0; i < townTrees.length; i++) {
      const t = townTrees[i];
      props.push({ type: t[2], x: t[0], y: t[1], size: t[3], shade: 0.4 + (i % 3) * 0.2, rot: i * 1.1 });
    }

    return { props, colliders };
  }

  Embervale.worldProps = { buildWorldProps };
})(window);
