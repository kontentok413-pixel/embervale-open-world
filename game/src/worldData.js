// Embervale valley world layout: biomes, river, bridges, roads, landmarks, buildings, NPCs, quests.
(function createWorldDataModule(global) {
  'use strict';

  const Embervale = global.Embervale;
  const { samplePolyline, distanceToPolyline, smoothstep, valueNoise2D, clamp, lerp, dist } = Embervale.core;

  const WORLD_WIDTH = 7680;
  const WORLD_HEIGHT = 4320;

  const BIOME_COLORS = {
    meadow: [132, 179, 92],
    forest: [62, 114, 70],
    wheat: [219, 184, 88],
    highlands: [148, 136, 122],
    coast: [232, 208, 152],
    water: [52, 149, 162],
    deepWater: [32, 108, 130],
    town: [193, 178, 148],
    cliff: [110, 99, 90],
  };

  const BIOME_LABELS = [
    { name: 'BRAMBLEWOOD', x: 1120, y: 690 },
    { name: 'HEARTHBROOK MEADOW', x: 1580, y: 2980 },
    { name: 'AZURE RIVER', x: 3040, y: 2740 },
    { name: 'AMBER WHEATLANDS', x: 4680, y: 3180 },
    { name: 'CINDERPEAK HIGHLANDS', x: 5860, y: 620 },
    { name: 'SUNCREST COAST', x: 6420, y: 3860 },
  ];

  // Winding north-to-south river curving east to meet the Suncrest Sea.
  const RIVER_CONTROL = [
    [3180, -240],
    [3060, 480],
    [3210, 1080],
    [3120, 1620],
    [3180, 2060],
    [3320, 2600],
    [3420, 3220],
    [3880, 3680],
    [4740, 3920],
    [5560, 4220],
  ];
  const riverPolyline = samplePolyline(RIVER_CONTROL, 16);

  // Two grand arched stone bridges crossing Azure River.
  const BRIDGES = [
    {
      id: 'willowspan',
      name: 'Willowspan Bridge',
      x: 3180,
      y: 2060,
      width: 390,
      height: 118,
      angle: 0,
    },
    {
      id: 'ferrybridge',
      name: 'South Ferry Bridge',
      x: 3420,
      y: 3220,
      width: 390,
      height: 106,
      angle: 0,
    },
  ];

  // Curved road network linking every named landmark.
  const ROAD_SEGMENTS = [
    {
      name: 'Main East-West Causeway',
      width: 92,
      points: samplePolyline([
        [1160, 1020],
        [1420, 1520],
        [1860, 2100],
        [2520, 2080],
        [3180, 2060],
        [3840, 2240],
        [4560, 2460],
        [5380, 2660],
        [6320, 3260],
      ], 14),
    },
    {
      name: 'North Mill Loop',
      width: 78,
      points: samplePolyline([
        [1860, 2100],
        [2320, 1600],
        [2940, 1180],
        [3420, 1160],
        [4140, 1120],
        [4960, 1260],
        [5640, 1060],
      ], 12),
    },
    {
      name: 'Highland Switchback',
      width: 78,
      points: samplePolyline([
        [4560, 2460],
        [4960, 1860],
        [5420, 1480],
        [5640, 1060],
      ], 10),
    },
    {
      name: 'Southern Harvest Lane',
      width: 74,
      points: samplePolyline([
        [1860, 2100],
        [2180, 2860],
        [2820, 3200],
        [3420, 3220],
        [4220, 3040],
        [4560, 2460],
      ], 12),
    },
    {
      name: 'Coastline Promontory Road',
      width: 74,
      points: samplePolyline([
        [5640, 1060],
        [6160, 1740],
        [6300, 2460],
        [6320, 3260],
      ], 12),
    },
  ];

  // Seven named landmarks with icons, beacon flags, and camera/label heights.
  const LANDMARKS = [
    { id: 'hearthbrook', name: 'Hearthbrook Square', x: 1860, y: 2100, kind: 'town', radius: 290, isBeacon: false },
    { id: 'whispering_arch', name: 'Whispering Arch', x: 1160, y: 1020, kind: 'arch', radius: 135, isBeacon: false },
    { id: 'timber_mill', name: 'Old Timber Mill', x: 2940, y: 1180, kind: 'mill', radius: 145, isBeacon: false },
    { id: 'willowspan', name: 'Willowspan Bridge', x: 3180, y: 2060, kind: 'bridge', radius: 195, isBeacon: false },
    { id: 'saffron_windmill', name: 'Saffron Windmill', x: 4560, y: 2460, kind: 'windmill', radius: 155, isBeacon: true },
    { id: 'cinderpeak', name: 'Cinderpeak Observatory', x: 5640, y: 1060, kind: 'observatory', radius: 165, isBeacon: true },
    { id: 'suncrest', name: 'Suncrest Lighthouse', x: 6320, y: 3260, kind: 'lighthouse', radius: 165, isBeacon: true },
  ];

  // Buildings in Hearthbrook and along landmarks (also used as solid colliders).
  const BUILDINGS = [
    { name: 'Guild Hall', x: 1580, y: 1870, w: 220, h: 120, roof: '#b95439', wall: '#efe2c7', chimney: true },
    { name: 'Lantern Workshop', x: 1970, y: 1840, w: 175, h: 108, roof: '#4e6f84', wall: '#f0e4cd', chimney: true },
    { name: 'Baker Cottage', x: 1540, y: 2290, w: 150, h: 100, roof: '#c47236', wall: '#eedec1', chimney: false },
    { name: 'Courier Garage', x: 2150, y: 2280, w: 180, h: 106, roof: '#7c5c3e', wall: '#e8d7b6', chimney: false },
    { name: 'Market Stall A', x: 1740, y: 2245, w: 86, h: 44, roof: '#d44c3c', wall: '#c7a474', stall: true },
    { name: 'Market Stall B', x: 1985, y: 2245, w: 86, h: 44, roof: '#2d8d91', wall: '#c7a474', stall: true },
    { name: 'Farm Barn', x: 4320, y: 2270, w: 185, h: 108, roof: '#a84432', wall: '#e5cfa6', chimney: false },
    { name: 'Grain Shed', x: 4790, y: 2640, w: 130, h: 86, roof: '#7e623c', wall: '#e6d3ad', chimney: false },
    { name: 'Timber Cabin', x: 2740, y: 1080, w: 145, h: 98, roof: '#5e7348', wall: '#d8be92', chimney: true },
    { name: 'Harbor Boathouse', x: 6040, y: 3130, w: 150, h: 92, roof: '#3c6e85', wall: '#ebe3cf', chimney: false },
    { name: 'Keeper Lodge', x: 5400, y: 920, w: 140, h: 92, roof: '#5e5b6e', wall: '#dcd4c6', chimney: true },
  ];

  // Friendly NPCs with short, original dialogue lines.
  const NPCS = [
    {
      id: 'talia',
      name: 'Keeper Talia',
      role: 'Courier Lead',
      x: 1910,
      y: 2055,
      cloak: '#c94f35',
      hair: '#3b2618',
      line: 'The valley lanterns dimmed before dawn! Take the Sunbuggy east across Willowspan Bridge and kindle the three beacons.',
    },
    {
      id: 'milo',
      name: 'Miller Milo',
      role: 'Bridge Warden',
      x: 2925,
      y: 1295,
      cloak: '#3f7688',
      hair: '#694726',
      line: 'Watch the river bend — the north road curves right up toward Cinderpeak if you fancy a scenic climb.',
    },
    {
      id: 'bria',
      name: 'Bria',
      role: 'Wheatland Tender',
      x: 4460,
      y: 2565,
      cloak: '#c9932c',
      hair: '#522f1a',
      line: 'Golden harvest! Relight Saffron Windmill and every rider crossing the valley will spot your flame.',
    },
    {
      id: 'orin',
      name: 'Orin',
      role: 'Lens Maker',
      x: 6180,
      y: 3320,
      cloak: '#2f6f68',
      hair: '#d5d2c9',
      line: 'The sea mist rolls in early. One spark in Suncrest Lighthouse will guide the whole valley home!',
    },
  ];

  // Eight collectible Ember Shards placed across scenic routes and off-road spots.
  const SHARDS = [
    { id: 's1', x: 1440, y: 1520, label: 'Forest Edge' },
    { id: 's2', x: 1160, y: 970, label: 'Whispering Arch' },
    { id: 's3', x: 2630, y: 2015, label: 'Bridge Approach' },
    { id: 's4', x: 3000, y: 1110, label: 'Timber Mill Wheel' },
    { id: 's5', x: 3780, y: 3120, label: 'South Crossing' },
    { id: 's6', x: 4860, y: 2360, label: 'Wheat Ridge' },
    { id: 's7', x: 5830, y: 1240, label: 'Observatory Terrace' },
    { id: 's8', x: 6530, y: 2960, label: 'Suncrest Cove' },
  ];

  // Six-step courier task chain.
  const QUEST_STEPS = [
    {
      id: 'meet_talia',
      title: 'Speak with Keeper Talia',
      desc: 'Meet Talia beside the fountain in Hearthbrook Square (E or click).',
      targetId: 'hearthbrook',
      targetX: 1910,
      targetY: 2055,
      completeText: 'Courier Manifest Received',
      completeSub: 'Your Sunbuggy waits just east of the fountain.',
    },
    {
      id: 'board_buggy',
      title: 'Board the Sunbuggy',
      desc: 'Walk up to the brass courier buggy and press E to drive.',
      targetId: 'hearthbrook',
      targetX: 2080,
      targetY: 2115,
      completeText: 'Sunbuggy Ready',
      completeSub: 'Follow the golden route east toward Willowspan Bridge.',
    },
    {
      id: 'cross_bridge',
      title: 'Cross Willowspan Bridge',
      desc: 'Drive east over the stone arch bridge spanning Azure River.',
      targetId: 'willowspan',
      targetX: 3340,
      targetY: 2060,
      completeText: 'River Crossed!',
      completeSub: 'Amber Wheatlands ahead — continue to Saffron Windmill.',
    },
    {
      id: 'kindle_windmill',
      title: 'Kindle Saffron Windmill',
      desc: 'Reach the spinning windmill beacon and press E to light it.',
      targetId: 'saffron_windmill',
      targetX: 4560,
      targetY: 2460,
      completeText: 'Saffron Beacon Kindled!',
      completeSub: 'Head north-east along the switchback to Cinderpeak.',
    },
    {
      id: 'kindle_observatory',
      title: 'Light Cinderpeak Observatory',
      desc: 'Climb the rocky highland road and ignite the hilltop dome beacon.',
      targetId: 'cinderpeak',
      targetX: 5640,
      targetY: 1060,
      completeText: 'Observatory Beacon Lit!',
      completeSub: 'Take the coastal road south to Suncrest Lighthouse.',
    },
    {
      id: 'kindle_lighthouse',
      title: 'Signal Suncrest Lighthouse',
      desc: 'Reach the headland lighthouse and light the final harbor beacon.',
      targetId: 'suncrest',
      targetX: 6320,
      targetY: 3260,
      completeText: 'Valley Illuminated!',
      completeSub: 'All three Embervale beacons shine bright again.',
    },
  ];

  // Return signed distance from water surface (>0 means dry land, <0 means water).
  function riverSignedDistance(x, y) {
    const info = distanceToPolyline(x, y, riverPolyline);
    const widthNoise = (valueNoise2D(x * 0.0022, y * 0.0022, 19) - 0.5) * 44;
    const halfWidth = 104 + widthNoise;
    return info.distance - halfWidth;
  }

  function coastSignedDistance(x, y) {
    // Open turquoise sea curving in along the south-east corner.
    const seaDx = (x - 7580) * 0.72;
    const seaDy = (y - 4380) * 1.18;
    const wobble = (valueNoise2D(x * 0.0014, y * 0.0014, 71) - 0.5) * 260;
    const cornerDist = Math.hypot(seaDx, seaDy) + wobble;
    return cornerDist - 1220;
  }

  function isOnBridge(x, y, margin) {
    const pad = margin || 0;
    for (let i = 0; i < BRIDGES.length; i++) {
      const b = BRIDGES[i];
      if (Math.abs(x - b.x) <= b.width * 0.5 + pad && Math.abs(y - b.y) <= b.height * 0.5 + pad) {
        return true;
      }
    }
    return false;
  }

  function isWaterAt(x, y) {
    if (isOnBridge(x, y, -4)) return false;
    return riverSignedDistance(x, y) < 0 || coastSignedDistance(x, y) < 0;
  }

  function getRoadDistance(x, y) {
    let best = Infinity;
    for (let i = 0; i < ROAD_SEGMENTS.length; i++) {
      const seg = ROAD_SEGMENTS[i];
      const hit = distanceToPolyline(x, y, seg.points);
      const edge = hit.distance - seg.width * 0.5;
      if (edge < best) best = edge;
    }
    return best;
  }

  function getBiomeWeights(x, y) {
    const n = (valueNoise2D(x * 0.0011, y * 0.0011, 13) - 0.5) * 420;
    const townDist = dist(x, y, 1860, 2100);
    const forest = smoothstep(2350, 1180, dist(x, y, 1120, 820) + n * 0.7);
    const wheat = smoothstep(1900, 900, dist(x, y, 4560, 2650) + n * 0.65) * smoothstep(3220, 3550, x);
    const highlands = smoothstep(1950, 980, dist(x, y, 5980, 940) + n * 0.55);
    const seaDist = coastSignedDistance(x, y);
    const coast = smoothstep(920, 80, seaDist + n * 0.4) * smoothstep(4200, 5200, x);
    const town = smoothstep(440, 210, townDist);
    return { forest, wheat, highlands, coast, town, seaDist };
  }

  function getPrimaryBiomeName(x, y) {
    if (isWaterAt(x, y)) return 'Azure Water';
    const w = getBiomeWeights(x, y);
    if (w.town > 0.5) return 'Hearthbrook';
    if (w.coast > 0.48) return 'Suncrest Coast';
    if (w.highlands > 0.48) return 'Cinderpeak';
    if (w.wheat > 0.45) return 'Wheatlands';
    if (w.forest > 0.45) return 'Bramblewood';
    return 'Meadow';
  }

  function sampleTerrainRgb(x, y) {
    const w = getBiomeWeights(x, y);
    const rDist = riverSignedDistance(x, y);
    const onBridge = isOnBridge(x, y, 0);
    const waterDist = Math.min(rDist, w.seaDist);

    if (!onBridge && waterDist < 0) {
      const depth = clamp(-waterDist / 160, 0, 1);
      return [
        Math.round(lerp(BIOME_COLORS.water[0], BIOME_COLORS.deepWater[0], depth)),
        Math.round(lerp(BIOME_COLORS.water[1], BIOME_COLORS.deepWater[1], depth)),
        Math.round(lerp(BIOME_COLORS.water[2], BIOME_COLORS.deepWater[2], depth)),
      ];
    }

    let r = BIOME_COLORS.meadow[0];
    let g = BIOME_COLORS.meadow[1];
    let b = BIOME_COLORS.meadow[2];

    r = lerp(r, BIOME_COLORS.forest[0], w.forest);
    g = lerp(g, BIOME_COLORS.forest[1], w.forest);
    b = lerp(b, BIOME_COLORS.forest[2], w.forest);

    r = lerp(r, BIOME_COLORS.wheat[0], w.wheat);
    g = lerp(g, BIOME_COLORS.wheat[1], w.wheat);
    b = lerp(b, BIOME_COLORS.wheat[2], w.wheat);

    r = lerp(r, BIOME_COLORS.highlands[0], w.highlands);
    g = lerp(g, BIOME_COLORS.highlands[1], w.highlands);
    b = lerp(b, BIOME_COLORS.highlands[2], w.highlands);

    r = lerp(r, BIOME_COLORS.coast[0], w.coast);
    g = lerp(g, BIOME_COLORS.coast[1], w.coast);
    b = lerp(b, BIOME_COLORS.coast[2], w.coast);

    // Sandy shoreline fringe near water.
    const shore = smoothstep(58, 4, waterDist);
    r = lerp(r, 224, shore * 0.68);
    g = lerp(g, 202, shore * 0.68);
    b = lerp(b, 148, shore * 0.68);

    // Town cobble square.
    r = lerp(r, BIOME_COLORS.town[0], w.town * 0.9);
    g = lerp(g, BIOME_COLORS.town[1], w.town * 0.9);
    b = lerp(b, BIOME_COLORS.town[2], w.town * 0.9);

    // Gentle mottled organic variation.
    const grain = (valueNoise2D(x * 0.008, y * 0.008, 97) - 0.5) * 18;
    return [
      Math.round(clamp(r + grain, 0, 255)),
      Math.round(clamp(g + grain, 0, 255)),
      Math.round(clamp(b + grain, 0, 255)),
    ];
  }

  function findNearestLandmark(x, y) {
    let best = LANDMARKS[0];
    let bestD = Infinity;
    for (let i = 0; i < LANDMARKS.length; i++) {
      const d = dist(x, y, LANDMARKS[i].x, LANDMARKS[i].y);
      if (d < bestD) {
        bestD = d;
        best = LANDMARKS[i];
      }
    }
    return { landmark: best, distance: bestD };
  }

  Embervale.worldData = {
    WORLD_WIDTH,
    WORLD_HEIGHT,
    BIOME_COLORS,
    BIOME_LABELS,
    riverPolyline,
    BRIDGES,
    ROAD_SEGMENTS,
    LANDMARKS,
    BUILDINGS,
    NPCS,
    SHARDS,
    QUEST_STEPS,
    riverSignedDistance,
    coastSignedDistance,
    isOnBridge,
    isWaterAt,
    getRoadDistance,
    getBiomeWeights,
    getPrimaryBiomeName,
    sampleTerrainRgb,
    findNearestLandmark,
  };
})(window);
