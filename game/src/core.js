// Shared namespace, deterministic PRNG, geometry helpers, and URL query parsing.
(function createCoreModule(global) {
  'use strict';

  const Embervale = global.Embervale = global.Embervale || {};

  function createSeededRng(seed) {
    let state = (seed >>> 0) || 1;
    return function nextRandom() {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function clamp(value, min, max) {
    return value < min ? min : value > max ? max : value;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function smoothstep(edge0, edge1, x) {
    const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function dist(ax, ay, bx, by) {
    return Math.hypot(bx - ax, by - ay);
  }

  function wrapAngle(angle) {
    let a = angle;
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  function lerpAngle(a, b, t) {
    return a + wrapAngle(b - a) * t;
  }

  function valueNoise2D(x, y, seed) {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const xf = x - xi;
    const yf = y - yi;
    const hash = (ix, iy) => {
      let h = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041);
      h = (h ^ (h >>> 13)) >>> 0;
      h = Math.imul(h, 1274126177) >>> 0;
      return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
    };
    const u = xf * xf * (3 - 2 * xf);
    const v = yf * yf * (3 - 2 * yf);
    const a = hash(xi, yi);
    const b = hash(xi + 1, yi);
    const c = hash(xi, yi + 1);
    const d = hash(xi + 1, yi + 1);
    return lerp(lerp(a, b, u), lerp(c, d, u), v);
  }

  function samplePolyline(points, subdivisions) {
    const result = [];
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[Math.max(0, i - 1)];
      const p1 = points[i];
      const p2 = points[i + 1];
      const p3 = points[Math.min(points.length - 1, i + 2)];
      for (let s = 0; s < subdivisions; s++) {
        const t = s / subdivisions;
        const t2 = t * t;
        const t3 = t2 * t;
        const x = 0.5 * (
          (2 * p1[0]) +
          (-p0[0] + p2[0]) * t +
          (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
          (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3
        );
        const y = 0.5 * (
          (2 * p1[1]) +
          (-p0[1] + p2[1]) * t +
          (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
          (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3
        );
        result.push([x, y]);
      }
    }
    result.push(points[points.length - 1]);
    return result;
  }

  function distanceToSegment(px, py, ax, ay, bx, by) {
    const dx = bx - ax;
    const dy = by - ay;
    const lenSq = dx * dx + dy * dy;
    const t = lenSq === 0 ? 0 : clamp(((px - ax) * dx + (py - ay) * dy) / lenSq, 0, 1);
    const cx = ax + dx * t;
    const cy = ay + dy * t;
    return { distance: Math.hypot(px - cx, py - cy), cx, cy, t };
  }

  function distanceToPolyline(px, py, polyline) {
    let best = Infinity;
    let bestX = px;
    let bestY = py;
    for (let i = 0; i < polyline.length - 1; i++) {
      const hit = distanceToSegment(
        px, py,
        polyline[i][0], polyline[i][1],
        polyline[i + 1][0], polyline[i + 1][1]
      );
      if (hit.distance < best) {
        best = hit.distance;
        bestX = hit.cx;
        bestY = hit.cy;
      }
    }
    return { distance: best, x: bestX, y: bestY };
  }

  function parseLaunchOptions() {
    const params = new URLSearchParams(global.location ? global.location.search : '');
    const shot = params.get('shot') || '';
    const seedVal = parseInt(params.get('seed') || '42', 10);
    return {
      shot,
      seed: Number.isFinite(seedVal) ? seedVal : 42,
    };
  }

  function hexToRgb(hex) {
    const clean = hex.replace('#', '');
    const num = parseInt(clean, 16);
    return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
  }

  function mixColor(a, b, t) {
    const f = clamp(t, 0, 1);
    return [
      Math.round(lerp(a[0], b[0], f)),
      Math.round(lerp(a[1], b[1], f)),
      Math.round(lerp(a[2], b[2], f)),
    ];
  }

  Embervale.core = {
    createSeededRng,
    clamp,
    lerp,
    smoothstep,
    dist,
    wrapAngle,
    lerpAngle,
    valueNoise2D,
    samplePolyline,
    distanceToSegment,
    distanceToPolyline,
    parseLaunchOptions,
    hexToRgb,
    mixColor,
  };
})(window);
