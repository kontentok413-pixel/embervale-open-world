/* Embervale world topology, biomes, roads, landmarks, NPCs, shards, and quests. */
(function (global) {
  'use strict';

  const EV = global.EV = global.EV || {};

  const WORLD_W = 7680;
  const WORLD_H = 4320;
  const ROAD_HALF_W = 46;
  const RIVER_HALF_W = 94;

  function createRng(seed) {
    let s = (seed >>> 0) || 1;
    return function next() {
      s = (s + 0x6D2B79F5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hash2D(ix, iy) {
    let h = Math.imul(ix, 374761393) + Math.imul(iy, 668265263);
    h = (h ^ (h >>> 13)) >>> 0;
    h = Math.imul(h, 1274126177) >>> 0;
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  function valueNoise(x, y) {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const xf = x - xi;
    const yf = y - yi;
    const u = xf * xf * (3 - 2 * xf);
    const v = yf * yf * (3 - 2 * yf);
    const a = hash2D(xi, yi);
    const b = hash2D(xi + 1, yi);
    const c = hash2D(xi, yi + 1);
    const d = hash2D(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }

  function fbmNoise(x, y) {
    return (
      valueNoise(x, y) * 0.62 +
      valueNoise(x * 2.07 + 13.1, y * 2.07 + 7.7) * 0.28 +
      valueNoise(x * 4.13 + 3.4, y * 4.13 + 19.2) * 0.10
    );
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function dist2(ax, ay, bx, by) {
    const dx = ax - bx;
    const dy = ay - by;
    return dx * dx + dy * dy;
  }

  function pointToSegmentDist(px, py, ax, ay, bx, by) {
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy || 1;
    const t = clamp(((px - ax) * dx + (py - ay) * dy) / len2, 0, 1);
    const cx = ax + dx * t;
    const cy = ay + dy * t;
    return { dist: Math.hypot(px - cx, py - cy), t: t, cx: cx, cy: cy };
  }

  // Azure River centerline running north to south into the SE ocean
  const RIVER_POINTS = [
    { x: 2940, y: -160 },
    { x: 2980, y: 520 },
    { x: 2945, y: 980 },
    { x: 3035, y: 1380 },
    { x: 3065, y: 1760 },
    { x: 3080, y: 2140 },
    { x: 3115, y: 2560 },
    { x: 3180, y: 3160 },
    { x: 3340, y: 3680 },
    { x: 3660, y: 4160 },
    { x: 3920, y: 4520 },
  ];

  // Suncrest Coastline separating land (above-left) from ocean (below-right)
  const COAST_POINTS = [
    { x: 3300, y: 4620 },
    { x: 3760, y: 4260 },
    { x: 4240, y: 3980 },
    { x: 4780, y: 3760 },
    { x: 5260, y: 3560 },
    { x: 5820, y: 3360 },
    { x: 6320, y: 3190 },
    { x: 6820, y: 2860 },
    { x: 7340, y: 2560 },
    { x: 7900, y: 2360 },
  ];

  const LANDMARKS = [
    { id: 'hearthbrook', name: 'Hearthbrook Square', short: 'Hearthbrook', x: 2220, y: 2140, radius: 290, biome: 'meadow', type: 'town', beacon: false, labelOffset: -90 },
    { id: 'whispering_arch', name: 'Whispering Arch', short: 'Whispering Arch', x: 1050, y: 1120, radius: 190, biome: 'forest', type: 'arch', beacon: false, labelOffset: -84 },
    { id: 'waterfall', name: 'Whispering Waterfall', short: 'Waterfall', x: 2980, y: 560, radius: 185, biome: 'river', type: 'waterfall', beacon: false, labelOffset: -88 },
    { id: 'timber_mill', name: 'Old Timber Mill', short: 'Timber Mill', x: 2830, y: 1340, radius: 185, biome: 'forest', type: 'mill', beacon: false, labelOffset: -86 },
    { id: 'willowspan', name: 'Willowspan Bridge', short: 'Willowspan', x: 3080, y: 2140, radius: 220, biome: 'river', type: 'bridge', beacon: false, labelOffset: -86 },
    { id: 'south_ford', name: 'Alder South Ford', short: 'South Ford', x: 3180, y: 3160, radius: 180, biome: 'river', type: 'ford', beacon: false, labelOffset: -72 },
    { id: 'saffron_windmill', name: 'Saffron Windmill', short: 'Saffron Mill', x: 4240, y: 2320, radius: 210, biome: 'wheat', type: 'windmill', beacon: true, beaconColor: '#ffae2b', labelOffset: -128 },
    { id: 'cinderpeak_obs', name: 'Cinderpeak Observatory', short: 'Observatory', x: 5620, y: 1080, radius: 230, biome: 'highlands', type: 'observatory', beacon: true, beaconColor: '#ff7d38', labelOffset: -108 },
    { id: 'suncrest_lighthouse', name: 'Suncrest Lighthouse', short: 'Lighthouse', x: 6160, y: 3040, radius: 220, biome: 'coast', type: 'lighthouse', beacon: true, beaconColor: '#ffd454', labelOffset: -104 },
    { id: 'harbor_dock', name: 'Suncrest Harbor', short: 'Harbor Dock', x: 5160, y: 3610, radius: 180, biome: 'coast', type: 'dock', beacon: false, labelOffset: -72 },
  ];

  // Road network graph connecting landmarks with multiple crossing choices
  const ROADS = [
    { id: 'arch_to_town', pts: [[1050, 1120], [1480, 1460], [1860, 1840], [2220, 2140]] },
    { id: 'town_to_bridge', pts: [[2220, 2140], [2540, 2140], [2860, 2140], [3080, 2140]] },
    { id: 'town_to_mill', pts: [[2220, 2140], [2290, 1790], [2500, 1500], [2830, 1340]] },
    { id: 'mill_to_waterfall', pts: [[2830, 1340], [2780, 960], [2900, 720], [2980, 560]] },
    { id: 'mill_to_obs', pts: [[2830, 1340], [3290, 1260], [3980, 1180], [4820, 1120], [5620, 1080]] },
    { id: 'town_to_ford', pts: [[2220, 2140], [2260, 2600], [2620, 3040], [3180, 3160]] },
    { id: 'bridge_to_windmill', pts: [[3080, 2140], [3440, 2160], [3860, 2240], [4240, 2320]] },
    { id: 'ford_to_windmill', pts: [[3180, 3160], [3640, 3140], [4040, 2790], [4240, 2320]] },
    { id: 'windmill_to_obs', pts: [[4240, 2320], [4620, 1960], [5160, 1500], [5620, 1080]] },
    { id: 'windmill_to_lighthouse', pts: [[4240, 2320], [4820, 2500], [5520, 2780], [6160, 3040]] },
    { id: 'obs_to_lighthouse', pts: [[5620, 1080], [6080, 1620], [6280, 2320], [6160, 3040]] },
    { id: 'ford_to_harbor', pts: [[3180, 3160], [3820, 3420], [4520, 3550], [5160, 3610]] },
    { id: 'harbor_to_lighthouse', pts: [[5160, 3610], [5640, 3320], [6160, 3040]] },
  ];

  // Key road graph nodes for golden route guidance
  const NAV_NODES = {
    hearthbrook: { x: 2220, y: 2140 },
    whispering_arch: { x: 1050, y: 1120 },
    timber_mill: { x: 2830, y: 1340 },
    waterfall: { x: 2980, y: 560 },
    willowspan: { x: 3080, y: 2140 },
    south_ford: { x: 3180, y: 3160 },
    saffron_windmill: { x: 4240, y: 2320 },
    cinderpeak_obs: { x: 5620, y: 1080 },
    suncrest_lighthouse: { x: 6160, y: 3040 },
    harbor_dock: { x: 5160, y: 3610 },
  };

  const NAV_EDGES = [
    ['whispering_arch', 'hearthbrook'],
    ['hearthbrook', 'willowspan'],
    ['hearthbrook', 'timber_mill'],
    ['timber_mill', 'waterfall'],
    ['timber_mill', 'cinderpeak_obs'],
    ['hearthbrook', 'south_ford'],
    ['willowspan', 'saffron_windmill'],
    ['south_ford', 'saffron_windmill'],
    ['saffron_windmill', 'cinderpeak_obs'],
    ['saffron_windmill', 'suncrest_lighthouse'],
    ['cinderpeak_obs', 'suncrest_lighthouse'],
    ['south_ford', 'harbor_dock'],
    ['harbor_dock', 'suncrest_lighthouse'],
  ];

  const NPCS = [
    { id: 'talia', name: 'Keeper Talia', role: 'Lantern Keeper', homeX: 2165, homeY: 2055, cloak: '#d94d42', hat: '#4f3526', radius: 42, line: 'Dusk gathers fast! Take the Sunbuggy across Willowspan Bridge and kindle the 3 beacons.' },
    { id: 'rowan', name: 'Rowan', role: 'Bridge Mason', homeX: 2070, homeY: 2210, cloak: '#357ec7', hat: '#574332', radius: 52, line: 'Our stone arches hold steady, or take the southern timber ford if you want a scenic detour.' },
    { id: 'bria', name: 'Miller Bria', role: 'Saffron Miller', homeX: 4168, homeY: 2388, cloak: '#e09124', hat: '#6b4423', radius: 48, line: 'The sails catch the gold! Next beacon burns high atop Cinderpeak Observatory.' },
    { id: 'orren', name: 'Watcher Orren', role: 'Star Scholar', homeX: 5535, homeY: 1140, cloak: '#6d58b8', hat: '#2c3556', radius: 44, line: 'From this copper dome I can see Suncrest Coast shimmer. Light the lighthouse tower next!' },
    { id: 'mira', name: 'Captain Mira', role: 'Harbor Pilot', homeX: 6070, homeY: 3090, cloak: '#1f9e9e', hat: '#2c3d4f', radius: 50, line: 'With the lighthouse beam sweeping the surf, every lantern ship finds home safely.' },
    { id: 'fenn', name: 'Sawyer Fenn', role: 'Millwright', homeX: 2770, homeY: 1390, cloak: '#568c3e', hat: '#4d3a28', radius: 46, line: 'Hear the waterwheel churn? Whispering Waterfall lies just north along the bend.' },
    { id: 'pip', name: 'Pip', role: 'Hearth Child', homeX: 2310, homeY: 2040, cloak: '#e66ea0', hat: '#5e3c2c', radius: 58, line: 'Ember Shards float near old arches, wheat rows, and sea cliffs. Watch them follow you!' },
  ];

  // 12 glowing Ember Shards scattered across all biomes
  const SHARD_DEFS = [
    { id: 'sh1', x: 2540, y: 2050, name: 'Meadow Verge' },
    { id: 'sh2', x: 1460, y: 1490, name: 'Bramble Path' },
    { id: 'sh3', x: 1090, y: 1030, name: 'Whispering Rune' },
    { id: 'sh4', x: 2905, y: 690, name: 'Waterfall Mist' },
    { id: 'sh5', x: 2720, y: 1270, name: 'Millpond Bank' },
    { id: 'sh6', x: 3440, y: 2230, name: 'East Bridgehead' },
    { id: 'sh7', x: 4540, y: 2150, name: 'Wheat Furrow' },
    { id: 'sh8', x: 3920, y: 2960, name: 'Ford Crossing' },
    { id: 'sh9', x: 5220, y: 1460, name: 'Basalt Ridge' },
    { id: 'sh10', x: 5860, y: 1010, name: 'Snowcap Crest' },
    { id: 'sh11', x: 5340, y: 3480, name: 'Tidepool Cove' },
    { id: 'sh12', x: 6360, y: 2920, name: 'Headland Reef' },
  ];

  // Road boost pads inviting high-speed lines
  const BOOST_PADS = [
    { x: 2730, y: 2140, angle: 0 },
    { x: 3560, y: 2180, angle: 0.14 },
    { x: 4720, y: 1875, angle: -0.71 },
    { x: 5160, y: 2635, angle: 0.38 },
    { x: 3780, y: 3060, angle: -0.52 },
    { x: 3980, y: 1180, angle: -0.08 },
    { x: 5760, y: 3250, angle: -0.52 },
  ];

  const QUESTS = [
    { id: 'meet_talia', title: 'Speak with Keeper Talia', desc: 'Talk to Talia by the fountain in Hearthbrook Square.', target: { x: 2165, y: 2055, label: 'Keeper Talia', landmarkId: 'hearthbrook' } },
    { id: 'board_buggy', title: 'Board the Sunbuggy', desc: 'Press E beside the brass Sunbuggy to take the wheel.', target: { x: 2370, y: 2170, label: 'Sunbuggy', landmarkId: 'hearthbrook' } },
    { id: 'cross_bridge', title: 'Cross Willowspan Bridge', desc: 'Drive east over Azure River (or detour via South Ford).', target: { x: 3160, y: 2140, label: 'Willowspan Bridge', landmarkId: 'willowspan' } },
    { id: 'kindle_windmill', title: 'Kindle Saffron Windmill', desc: 'Reach the spinning windmill in the wheatlands and press E.', target: { x: 4240, y: 2320, label: 'Saffron Windmill', landmarkId: 'saffron_windmill' } },
    { id: 'kindle_obs', title: 'Kindle Cinderpeak Observatory', desc: 'Climb the slate highlands to the copper dome beacon.', target: { x: 5620, y: 1080, label: 'Cinderpeak Observatory', landmarkId: 'cinderpeak_obs' } },
    { id: 'kindle_lighthouse', title: 'Kindle Suncrest Lighthouse', desc: 'Follow the coast road south-east to the tower beacon.', target: { x: 6160, y: 3040, label: 'Suncrest Lighthouse', landmarkId: 'suncrest_lighthouse' } },
    { id: 'gather_return', title: 'Return for the Festival', desc: 'Gather at least 6 Ember Shards and return to Hearthbrook Square.', target: { x: 2220, y: 2140, label: 'Hearthbrook Square', landmarkId: 'hearthbrook' } },
    { id: 'festival_finale', title: 'Festival of Lanterns!', desc: 'All beacons shine across Embervale. Enjoy the fireworks!', target: { x: 2220, y: 2140, label: 'Hearthbrook Square', landmarkId: 'hearthbrook' } },
  ];

  // Biome visual palettes (vivid saturated contrast)
  const BIOME_COLORS = {
    forest: { base: '#1a5a44', alt: '#216c51', accent: '#3d996e', name: 'Bramblewood Forest', short: 'Forest' },
    meadow: { base: '#46a147', alt: '#58b74f', accent: '#83d459', name: 'Hearthbrook Meadow', short: 'Meadow' },
    river: { base: '#1c8cd9', alt: '#3bb4f2', accent: '#d8f7ff', name: 'Azure River', short: 'River' },
    wheat: { base: '#dfa728', alt: '#f0c03d', accent: '#ffe17a', name: 'Amber Wheatlands', short: 'Wheatlands' },
    highlands: { base: '#5f6978', alt: '#788294', accent: '#e7eef5', name: 'Cinderpeak Highlands', short: 'Highlands' },
    coast: { base: '#e8c474', alt: '#f2d994', accent: '#20b6c7', name: 'Suncrest Coast', short: 'Coast' },
    ocean: { base: '#0f7391', alt: '#19a7bc', accent: '#dffbff', name: 'Suncrest Sea', short: 'Sea' },
  };

  function getRiverDist(x, y) {
    let best = Infinity;
    let bestPt = RIVER_POINTS[0];
    for (let i = 0; i < RIVER_POINTS.length - 1; i++) {
      const p0 = RIVER_POINTS[i];
      const p1 = RIVER_POINTS[i + 1];
      const res = pointToSegmentDist(x, y, p0.x, p0.y, p1.x, p1.y);
      if (res.dist < best) {
        best = res.dist;
        bestPt = { x: res.cx, y: res.cy };
      }
    }
    return { dist: best, x: bestPt.x, y: bestPt.y };
  }

  function coastYAtX(x) {
    if (x <= COAST_POINTS[0].x) return COAST_POINTS[0].y;
    for (let i = 0; i < COAST_POINTS.length - 1; i++) {
      const a = COAST_POINTS[i];
      const b = COAST_POINTS[i + 1];
      if (x <= b.x) {
        const t = (x - a.x) / (b.x - a.x || 1);
        return lerp(a.y, b.y, t);
      }
    }
    return COAST_POINTS[COAST_POINTS.length - 1].y;
  }

  function getCoastSignedDist(x, y) {
    // Negative = ocean, positive = inland
    const wobble = (fbmNoise(x * 0.0014, y * 0.0014) - 0.5) * 140;
    const cy = coastYAtX(x) + wobble;
    return cy - y;
  }

  function getRoadDist(x, y) {
    let best = Infinity;
    for (let r = 0; r < ROADS.length; r++) {
      const pts = ROADS[r].pts;
      for (let i = 0; i < pts.length - 1; i++) {
        const d = pointToSegmentDist(x, y, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]).dist;
        if (d < best) best = d;
      }
    }
    return best;
  }

  function isOnBridgeOrFord(x, y) {
    if (Math.abs(y - 2140) < 62 && Math.abs(x - 3080) < 215) return 'bridge';
    if (Math.abs(y - 3160) < 52 && Math.abs(x - 3180) < 165) return 'ford';
    return null;
  }

  function isOnHarborDock(x, y) {
    return x > 5095 && x < 5230 && y > 3560 && y < 3830;
  }

  function getBiome(x, y) {
    const sea = getCoastSignedDist(x, y);
    if (sea < -30) return 'ocean';
    if (sea < 185) return 'coast';

    const rv = getRiverDist(x, y);
    if (rv.dist < RIVER_HALF_W + (valueNoise(x * 0.006, y * 0.006) - 0.5) * 28) {
      return 'river';
    }

    const n = (fbmNoise(x * 0.0009, y * 0.0009) - 0.5) * 280;
    // Highlands occupy the northeast
    if (x + n * 0.8 > 4580 && y - n * 0.9 < 2080) return 'highlands';
    if (Math.hypot((x - 5620) * 0.85, (y - 1080) * 1.15) + n < 1080) return 'highlands';

    // Bramblewood Forest occupies northwest
    if (x < 2680 + n * 0.8 && y < 1760 + n * 0.65) return 'forest';
    if (x < 1180 + n * 0.9 && y < 2920 + n * 0.5) return 'forest';

    // Amber Wheatlands lie east of Azure River
    if (x > rv.x + 70 && y < 3440 + n * 0.4) return 'wheat';

    return 'meadow';
  }

  function isWaterBlocked(x, y) {
    if (isOnBridgeOrFord(x, y)) return false;
    if (isOnHarborDock(x, y)) return false;
    const sea = getCoastSignedDist(x, y);
    if (sea < -42) return true;
    const rv = getRiverDist(x, y);
    return rv.dist < RIVER_HALF_W - 14;
  }

  function getLandmarkById(id) {
    for (let i = 0; i < LANDMARKS.length; i++) {
      if (LANDMARKS[i].id === id) return LANDMARKS[i];
    }
    return null;
  }

  function getNearestLandmark(x, y) {
    let best = LANDMARKS[0];
    let bestD = Infinity;
    for (let i = 0; i < LANDMARKS.length; i++) {
      const lm = LANDMARKS[i];
      const d = dist2(x, y, lm.x, lm.y);
      if (d < bestD) {
        bestD = d;
        best = lm;
      }
    }
    return { landmark: best, dist: Math.sqrt(bestD) };
  }

  function findRoadEdge(aId, bId) {
    for (let i = 0; i < ROADS.length; i++) {
      const r = ROADS[i];
      const s = r.pts[0];
      const e = r.pts[r.pts.length - 1];
      const na = NAV_NODES[aId];
      const nb = NAV_NODES[bId];
      if (!na || !nb) continue;
      if (Math.hypot(s[0] - na.x, s[1] - na.y) < 40 && Math.hypot(e[0] - nb.x, e[1] - nb.y) < 40) {
        return r.pts.map(function (p) { return { x: p[0], y: p[1] }; });
      }
      if (Math.hypot(e[0] - na.x, e[1] - na.y) < 40 && Math.hypot(s[0] - nb.x, s[1] - nb.y) < 40) {
        return r.pts.slice().reverse().map(function (p) { return { x: p[0], y: p[1] }; });
      }
    }
    return null;
  }

  function nearestNavNode(x, y) {
    let bestId = 'hearthbrook';
    let bestD = Infinity;
    const keys = Object.keys(NAV_NODES);
    for (let i = 0; i < keys.length; i++) {
      const id = keys[i];
      const n = NAV_NODES[id];
      const d = dist2(x, y, n.x, n.y);
      if (d < bestD) {
        bestD = d;
        bestId = id;
      }
    }
    return bestId;
  }

  function computeRoute(ax, ay, bx, by) {
    const startId = nearestNavNode(ax, ay);
    const goalId = nearestNavNode(bx, by);
    if (startId === goalId || Math.hypot(bx - ax, by - ay) < 520) {
      return [{ x: ax, y: ay }, { x: bx, y: by }];
    }
    // Simple Dijkstra over road graph
    const adj = {};
    const keys = Object.keys(NAV_NODES);
    for (let i = 0; i < keys.length; i++) adj[keys[i]] = [];
    for (let i = 0; i < NAV_EDGES.length; i++) {
      const u = NAV_EDGES[i][0];
      const v = NAV_EDGES[i][1];
      const w = Math.hypot(NAV_NODES[u].x - NAV_NODES[v].x, NAV_NODES[u].y - NAV_NODES[v].y);
      adj[u].push({ to: v, w: w });
      adj[v].push({ to: u, w: w });
    }
    const dist = {};
    const prev = {};
    const seen = {};
    for (let i = 0; i < keys.length; i++) dist[keys[i]] = Infinity;
    dist[startId] = 0;
    while (true) {
      let cur = null;
      let curD = Infinity;
      for (let i = 0; i < keys.length; i++) {
        const k = keys[i];
        if (!seen[k] && dist[k] < curD) {
          curD = dist[k];
          cur = k;
        }
      }
      if (!cur || cur === goalId) break;
      seen[cur] = true;
      const list = adj[cur];
      for (let i = 0; i < list.length; i++) {
        const e = list[i];
        const alt = curD + e.w;
        if (alt < dist[e.to]) {
          dist[e.to] = alt;
          prev[e.to] = cur;
        }
      }
    }
    const chain = [];
    let p = goalId;
    while (p) {
      chain.push(p);
      if (p === startId) break;
      p = prev[p];
    }
    chain.reverse();
    const out = [{ x: ax, y: ay }];
    for (let i = 0; i < chain.length - 1; i++) {
      const seg = findRoadEdge(chain[i], chain[i + 1]);
      if (seg) {
        for (let j = 0; j < seg.length; j++) out.push(seg[j]);
      } else {
        out.push({ x: NAV_NODES[chain[i + 1]].x, y: NAV_NODES[chain[i + 1]].y });
      }
    }
    out.push({ x: bx, y: by });
    // Trim leading backtrack if player is already past the start node along the outgoing road
    while (out.length > 2) {
      const dx1 = out[1].x - out[0].x;
      const dy1 = out[1].y - out[0].y;
      const dx2 = out[2].x - out[1].x;
      const dy2 = out[2].y - out[1].y;
      if (dx1 * dx2 + dy1 * dy2 < 0 && Math.hypot(dx1, dy1) < 380) {
        out.splice(1, 1);
      } else {
        break;
      }
    }
    return out;
  }

  EV.world = {
    W: WORLD_W,
    H: WORLD_H,
    ROAD_HALF_W: ROAD_HALF_W,
    RIVER_HALF_W: RIVER_HALF_W,
    RIVER_POINTS: RIVER_POINTS,
    COAST_POINTS: COAST_POINTS,
    LANDMARKS: LANDMARKS,
    ROADS: ROADS,
    NPCS: NPCS,
    SHARD_DEFS: SHARD_DEFS,
    BOOST_PADS: BOOST_PADS,
    QUESTS: QUESTS,
    BIOME_COLORS: BIOME_COLORS,
    createRng: createRng,
    hash2D: hash2D,
    valueNoise: valueNoise,
    fbmNoise: fbmNoise,
    clamp: clamp,
    lerp: lerp,
    getRiverDist: getRiverDist,
    coastYAtX: coastYAtX,
    getCoastSignedDist: getCoastSignedDist,
    getRoadDist: getRoadDist,
    isOnBridgeOrFord: isOnBridgeOrFord,
    isOnHarborDock: isOnHarborDock,
    getBiome: getBiome,
    isWaterBlocked: isWaterBlocked,
    getLandmarkById: getLandmarkById,
    getNearestLandmark: getNearestLandmark,
    computeRoute: computeRoute,
  };
})(window);
