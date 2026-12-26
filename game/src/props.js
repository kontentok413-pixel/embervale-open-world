/* Deterministic seeded prop, building, foliage, lamp, crate, and wildlife generation. */
(function (global) {
  'use strict';

  const EV = global.EV = global.EV || {};
  const GRID_CELL = 512;

  function makeGrid(w, h) {
    const cols = Math.ceil(w / GRID_CELL);
    const rows = Math.ceil(h / GRID_CELL);
    const cells = new Array(cols * rows);
    for (let i = 0; i < cells.length; i++) cells[i] = [];
    return { cols: cols, rows: rows, cells: cells };
  }

  function insertGrid(grid, item) {
    const cx = Math.max(0, Math.min(grid.cols - 1, Math.floor(item.x / GRID_CELL)));
    const cy = Math.max(0, Math.min(grid.rows - 1, Math.floor(item.y / GRID_CELL)));
    grid.cells[cy * grid.cols + cx].push(item);
  }

  function queryGrid(grid, minX, minY, maxX, maxY, out) {
    out.length = 0;
    const x0 = Math.max(0, Math.floor(minX / GRID_CELL));
    const y0 = Math.max(0, Math.floor(minY / GRID_CELL));
    const x1 = Math.min(grid.cols - 1, Math.floor(maxX / GRID_CELL));
    const y1 = Math.min(grid.rows - 1, Math.floor(maxY / GRID_CELL));
    for (let cy = y0; cy <= y1; cy++) {
      const row = cy * grid.cols;
      for (let cx = x0; cx <= x1; cx++) {
        const bucket = grid.cells[row + cx];
        for (let i = 0; i < bucket.length; i++) out.push(bucket[i]);
      }
    }
    return out;
  }

  function buildWorldProps(seed) {
    const wd = EV.world;
    const rng = wd.createRng(seed || 42);
    const props = makeGrid(wd.W, wd.H);
    const groundDetails = makeGrid(wd.W, wd.H);
    const buildings = [];
    const stalls = [];
    const lamps = [];
    const fences = [];
    const crates = [];
    const clouds = [];
    const wildlife = [];
    const lilyPads = [];
    const trees = [];

    function nearAnyLandmark(x, y, pad) {
      for (let i = 0; i < wd.LANDMARKS.length; i++) {
        const lm = wd.LANDMARKS[i];
        if (Math.hypot(x - lm.x, y - lm.y) < lm.radius + pad) return lm;
      }
      return null;
    }

    // Hand-composed Hearthbrook Square cottages, stalls, fences, and lanterns
    const townX = 2220;
    const townY = 2140;
    buildings.push(
      { x: townX - 245, y: townY - 210, w: 158, h: 98, roof: '#b54636', roofDark: '#7d2a20', wall: '#efe2c7', chimney: true, kind: 'cottage' },
      { x: townX + 68, y: townY - 222, w: 164, h: 102, roof: '#2d5c78', roofDark: '#1c3d52', wall: '#ece0c8', chimney: true, kind: 'hall' },
      { x: townX - 258, y: townY + 126, w: 146, h: 92, roof: '#c46c2b', roofDark: '#854316', wall: '#f0e1c4', chimney: true, kind: 'bakery' },
      { x: townX + 86, y: townY + 132, w: 154, h: 92, roof: '#5a6e42', roofDark: '#394828', wall: '#eadec2', chimney: false, kind: 'inn' },
      { x: townX - 420, y: townY - 40, w: 112, h: 86, roof: '#9a4f38', roofDark: '#693221', wall: '#ece0c8', chimney: true, kind: 'cottage' }
    );
    // Wheatlands farmstead near Saffron Windmill
    buildings.push(
      { x: 4010, y: 2070, w: 148, h: 92, roof: '#a84732', roofDark: '#702a1d', wall: '#f0e3c6', chimney: true, kind: 'barn' },
      { x: 4415, y: 2430, w: 128, h: 82, roof: '#8f6030', roofDark: '#5d3b1b', wall: '#ecdcc0', chimney: true, kind: 'granary' }
    );
    // Coastal keeper house near Lighthouse
    buildings.push(
      { x: 5930, y: 2945, w: 120, h: 78, roof: '#2b6a82', roofDark: '#1b4757', wall: '#f4ece0', chimney: true, kind: 'keeper' }
    );

    // Market stalls framing Hearthbrook Square
    stalls.push(
      { x: townX - 118, y: townY + 114, w: 68, h: 40, stripeA: '#d93e3e', stripeB: '#fff3de', angle: 0 },
      { x: townX + 54, y: townY + 114, w: 68, h: 40, stripeA: '#1d8c8a', stripeB: '#fff3de', angle: 0 },
      { x: townX - 160, y: townY - 94, w: 60, h: 36, stripeA: '#e08e24', stripeB: '#fff4da', angle: 0 },
      { x: townX + 100, y: townY - 94, w: 60, h: 36, stripeA: '#5f52b8', stripeB: '#f5eeff', angle: 0 }
    );

    // Decorative wooden fences around yards and wheatlands
    fences.push(
      { x1: townX - 315, y1: townY - 118, x2: townX - 190, y2: townY - 118 },
      { x1: townX + 240, y1: townY - 118, x2: townX + 350, y2: townY - 118 },
      { x1: townX - 315, y1: townY + 230, x2: townX - 110, y2: townY + 230 },
      { x1: 3550, y1: 2050, x2: 3940, y2: 2085 },
      { x1: 3560, y1: 2310, x2: 3980, y2: 2365 },
      { x1: 4380, y1: 2150, x2: 4720, y2: 2195 },
      { x1: 4460, y1: 2560, x2: 4780, y2: 2610 }
    );

    // Square + road lanterns
    const squareLamps = [
      [townX - 110, townY - 110], [townX + 110, townY - 110],
      [townX - 110, townY + 110], [townX + 110, townY + 110],
      [2520, 2078], [2680, 2078], [2840, 2078],
      [2520, 2202], [2680, 2202], [2840, 2202],
      [4140, 2245], [4345, 2245], [4155, 2410], [4340, 2410],
      [5540, 1020], [5700, 1020], [6085, 2975], [6235, 2975],
    ];
    for (let i = 0; i < squareLamps.length; i++) {
      lamps.push({ x: squareLamps[i][0], y: squareLamps[i][1] });
    }
    // Sparse roadside lamps along major routes
    for (let r = 0; r < wd.ROADS.length; r++) {
      const pts = wd.ROADS[r].pts;
      for (let i = 0; i < pts.length - 1; i++) {
        const ax = pts[i][0], ay = pts[i][1];
        const bx = pts[i + 1][0], by = pts[i + 1][1];
        const len = Math.hypot(bx - ax, by - ay);
        const nx = -(by - ay) / (len || 1);
        const ny = (bx - ax) / (len || 1);
        const count = Math.floor(len / 340);
        for (let k = 1; k < count; k++) {
          const t = k / count;
          const side = (k + i) % 2 === 0 ? 1 : -1;
          const lx = ax + (bx - ax) * t + nx * side * 66;
          const ly = ay + (by - ay) * t + ny * side * 66;
          if (!wd.isWaterBlocked(lx, ly)) lamps.push({ x: lx, y: ly });
        }
      }
    }

    // Smashable wooden crates near roads and clearings
    const crateSpots = [
      [2590, 2195], [2620, 2198], [2605, 2170],
      [3480, 2100], [3505, 2108],
      [3990, 2240], [4018, 2248], [4350, 2230],
      [4820, 1790], [4846, 1776],
      [5120, 2550], [5148, 2566],
      [3650, 3115], [3678, 3120],
      [2340, 1820], [2368, 1812],
      [5980, 2760], [6005, 2774],
    ];
    for (let i = 0; i < crateSpots.length; i++) {
      crates.push({ id: 'c' + i, x: crateSpots[i][0], y: crateSpots[i][1], broken: false, angle: (rng() - 0.5) * 0.45 });
    }

    // Rich trees, bushes, rocks, hay bales, snow boulders, palms
    for (let i = 0; i < 1250; i++) {
      const x = 80 + rng() * (wd.W - 160);
      const y = 80 + rng() * (wd.H - 160);
      const biome = wd.getBiome(x, y);
      if (biome === 'ocean' || biome === 'river') continue;
      if (wd.getRoadDist(x, y) < wd.ROAD_HALF_W + 44) continue;
      if (nearAnyLandmark(x, y, -38)) continue;
      let hitBldg = false;
      for (let b = 0; b < buildings.length; b++) {
        const bd = buildings[b];
        if (x > bd.x - 42 && x < bd.x + bd.w + 42 && y > bd.y - 42 && y < bd.y + bd.h + 42) {
          hitBldg = true;
          break;
        }
      }
      if (hitBldg) continue;

      if (biome === 'forest') {
        const kind = rng() < 0.78 ? 'pine' : 'oak';
        const t = { kind: kind, x: x, y: y, r: 30 + rng() * 26, tint: rng(), sway: rng() * 6.28 };
        insertGrid(props, t);
        trees.push(t);
      } else if (biome === 'meadow') {
        const roll = rng();
        if (roll < 0.55) {
          const t = { kind: rng() < 0.3 ? 'pine' : 'oak', x: x, y: y, r: 28 + rng() * 24, tint: rng(), sway: rng() * 6.28 };
          insertGrid(props, t);
          trees.push(t);
        } else if (roll < 0.8) {
          insertGrid(props, { kind: 'bush', x: x, y: y, r: 14 + rng() * 12, tint: rng() });
        } else {
          insertGrid(props, { kind: 'rock', x: x, y: y, r: 14 + rng() * 16, angle: rng() * 6.28, tint: rng() });
        }
      } else if (biome === 'wheat') {
        const roll = rng();
        if (roll < 0.25) {
          insertGrid(props, { kind: 'hay', x: x, y: y, r: 18 + rng() * 8, angle: rng() * 3.14 });
        } else if (roll < 0.55) {
          const t = { kind: 'cypress', x: x, y: y, r: 22 + rng() * 16, tint: rng(), sway: rng() * 6.28 };
          insertGrid(props, t);
          trees.push(t);
        } else if (roll < 0.76) {
          insertGrid(props, { kind: 'oak', x: x, y: y, r: 26 + rng() * 18, tint: rng(), sway: rng() * 6.28 });
        } else {
          insertGrid(props, { kind: 'rock', x: x, y: y, r: 12 + rng() * 14, angle: rng() * 6.28, tint: rng() });
        }
      } else if (biome === 'highlands') {
        const roll = rng();
        if (roll < 0.56) {
          insertGrid(props, { kind: 'cliff_rock', x: x, y: y, r: 24 + rng() * 34, angle: rng() * 6.28, snow: rng() > 0.35, tint: rng() });
        } else {
          const t = { kind: 'pine_snow', x: x, y: y, r: 24 + rng() * 20, tint: rng(), sway: rng() * 6.28 };
          insertGrid(props, t);
          trees.push(t);
        }
      } else if (biome === 'coast') {
        const sea = wd.getCoastSignedDist(x, y);
        if (sea > 40) {
          const roll = rng();
          if (roll < 0.48) {
            insertGrid(props, { kind: 'palm', x: x, y: y, r: 28 + rng() * 18, tint: rng(), sway: rng() * 6.28 });
          } else if (roll < 0.78) {
            insertGrid(props, { kind: 'rock', x: x, y: y, r: 13 + rng() * 14, angle: rng() * 6.28, tint: rng() });
          } else {
            insertGrid(props, { kind: 'shell', x: x, y: y, r: 7 + rng() * 6, angle: rng() * 6.28, tint: rng() });
          }
        }
      }
    }

    // Extra scenic trees framing Hearthbrook Square & Willowspan Bridge
    const framedTrees = [
      { kind: 'oak', x: 1965, y: 1910, r: 44, tint: 0.25 },
      { kind: 'oak', x: 2515, y: 1915, r: 42, tint: 0.65 },
      { kind: 'oak', x: 2565, y: 2355, r: 45, tint: 0.42 },
      { kind: 'pine', x: 1855, y: 2345, r: 40, tint: 0.15 },
      { kind: 'oak', x: 2945, y: 1945, r: 42, tint: 0.72 },
      { kind: 'oak', x: 3245, y: 1955, r: 38, tint: 0.55 },
      { kind: 'oak', x: 2935, y: 2335, r: 44, tint: 0.35 },
      { kind: 'cypress', x: 3440, y: 2010, r: 30, tint: 0.3 },
      { kind: 'cypress', x: 3680, y: 2380, r: 32, tint: 0.7 },
      { kind: 'hay', x: 3880, y: 2145, r: 24, angle: 0.3 },
      { kind: 'hay', x: 3925, y: 2168, r: 21, angle: 1.1 },
      { kind: 'hay', x: 4385, y: 2215, r: 24, angle: 0.6 },
      { kind: 'hay', x: 4445, y: 2245, r: 22, angle: 1.9 },
      { kind: 'palm', x: 5980, y: 3150, r: 38, tint: 0.2 },
      { kind: 'palm', x: 6320, y: 3080, r: 40, tint: 0.7 },
    ];
    for (let i = 0; i < framedTrees.length; i++) {
      const f = framedTrees[i];
      f.sway = rng() * 6.28;
      insertGrid(props, f);
    }

    // Dense micro ground texture details (grass tufts, wildflowers, pebbles, wheat stalks)
    for (let i = 0; i < 4800; i++) {
      const x = rng() * wd.W;
      const y = rng() * wd.H;
      const biome = wd.getBiome(x, y);
      if (biome === 'ocean' || biome === 'river') continue;
      if (wd.getRoadDist(x, y) < wd.ROAD_HALF_W + 10) continue;
      const kindRoll = rng();
      let kind = 'tuft';
      let color = '#2f8236';
      if (biome === 'meadow') {
        if (kindRoll < 0.42) {
          kind = 'flower';
          const pal = ['#fff5b8', '#ff9db2', '#ffd352', '#c8efff', '#ffffff'];
          color = pal[Math.floor(rng() * pal.length)];
        } else {
          kind = 'tuft';
          color = rng() < 0.5 ? '#2b7b37' : '#6ed059';
        }
      } else if (biome === 'forest') {
        kind = kindRoll < 0.35 ? 'fern' : 'tuft';
        color = kindRoll < 0.5 ? '#144936' : '#358e62';
      } else if (biome === 'wheat') {
        kind = kindRoll < 0.72 ? 'wheat' : 'flower';
        color = kindRoll < 0.72 ? (rng() < 0.5 ? '#f5cf53' : '#c98a19') : '#ff9f43';
      } else if (biome === 'highlands') {
        kind = kindRoll < 0.65 ? 'pebble' : 'snow_patch';
        color = kindRoll < 0.65 ? '#485261' : '#e9f2fa';
      } else if (biome === 'coast') {
        kind = kindRoll < 0.5 ? 'pebble' : 'tuft';
        color = kindRoll < 0.5 ? '#d0a75b' : '#53a35a';
      }
      insertGrid(groundDetails, { x: x, y: y, kind: kind, color: color, s: 0.7 + rng() * 0.9, a: rng() * 6.28 });
    }

    // River lily pads
    for (let i = 0; i < 85; i++) {
      const y = 700 + rng() * 3100;
      const rv = wd.getRiverDist(3100, y);
      const lx = rv.x + (rng() - 0.5) * 115;
      if (Math.abs(y - 2140) < 95 || Math.abs(y - 3160) < 85) continue;
      lilyPads.push({ x: lx, y: y, r: 9 + rng() * 11, a: rng() * 6.28, flower: rng() < 0.28 });
    }

    // Drifting soft cloud shadows across the valley
    for (let i = 0; i < 18; i++) {
      clouds.push({
        x: rng() * wd.W,
        y: rng() * wd.H,
        rx: 220 + rng() * 210,
        ry: 110 + rng() * 120,
        speed: 10 + rng() * 12,
      });
    }

    // Wildlife: deer, rabbits, birds, butterflies
    const deerSpots = [
      [1720, 1980], [2620, 1890], [1340, 1290], [3580, 1860], [3920, 2650], [4920, 1960],
    ];
    for (let i = 0; i < deerSpots.length; i++) {
      wildlife.push({
        kind: 'deer', x: deerSpots[i][0], y: deerSpots[i][1],
        homeX: deerSpots[i][0], homeY: deerSpots[i][1],
        vx: 0, vy: 0, dir: rng() * 6.28, timer: 1 + rng() * 3, flee: 0,
      });
    }
    const rabbitSpots = [
      [2040, 2005], [2445, 2245], [2860, 2255], [4080, 2255], [4355, 2415], [1640, 1520],
    ];
    for (let i = 0; i < rabbitSpots.length; i++) {
      wildlife.push({
        kind: 'rabbit', x: rabbitSpots[i][0], y: rabbitSpots[i][1],
        homeX: rabbitSpots[i][0], homeY: rabbitSpots[i][1],
        vx: 0, vy: 0, dir: rng() * 6.28, timer: 0.5 + rng() * 2, hop: rng() * 6.28,
      });
    }
    for (let i = 0; i < 16; i++) {
      wildlife.push({
        kind: 'bird', x: rng() * wd.W, y: rng() * wd.H,
        vx: 45 + rng() * 45, vy: (rng() - 0.5) * 32,
        flap: rng() * 6.28, alt: 42 + rng() * 34,
      });
    }
    const butterflySpots = [
      [2140, 2195], [2290, 2090], [2380, 2040], [3320, 2095], [4190, 2295], [4285, 2365],
    ];
    for (let i = 0; i < 18; i++) {
      const sp = i < butterflySpots.length ? butterflySpots[i] : [1400 + rng() * 4500, 1100 + rng() * 2300];
      wildlife.push({
        kind: 'butterfly', x: sp[0], y: sp[1],
        homeX: sp[0], homeY: sp[1], phase: rng() * 6.28,
        color: i % 3 === 0 ? '#ffd84f' : i % 3 === 1 ? '#ff89ba' : '#7ae8ff',
      });
    }

    return {
      props: props,
      groundDetails: groundDetails,
      buildings: buildings,
      stalls: stalls,
      lamps: lamps,
      fences: fences,
      crates: crates,
      clouds: clouds,
      wildlife: wildlife,
      lilyPads: lilyPads,
      trees: trees,
      queryGrid: queryGrid,
    };
  }

  EV.props = {
    GRID_CELL: GRID_CELL,
    buildWorldProps: buildWorldProps,
    queryGrid: queryGrid,
  };
})(window);
