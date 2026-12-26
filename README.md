# Embervale: Lanterns of the Vale

[![make.fun bounty](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)
[![Rank](https://make.fun/badge/best-open-world-game-20261224-0000/kontentok413-pixel/embervale-open-world/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard)
[![Reward](https://make.fun/badge/best-open-world-game-20261224-0000/kontentok413-pixel/embervale-open-world/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard)

An original, offline-playable 2D top-down open world adventure built with pure HTML5 Canvas and zero external assets, fonts, or libraries for the [Make the best open world game](https://make.fun/bounty/best-open-world-game-20261224-0000) bounty (`best-open-world-game-20261224-0000`).

Explore **Embervale** — a seamless `7680 × 4320` valley of six richly contrasting biomes bathed in golden-hour light — on foot or behind the wheel of your brass-trimmed **Sunbuggy**. Follow glowing golden chevron routes across stone arch bridges or southern timber fords, meet named villagers, gather 12 Ember Shards that orbit you as living wisps, smash roadside crates, trigger boost pads, and rekindle three ancient beacons before dusk settles over the sea.

## Features

- **6 saturated biomes:** Hearthbrook Meadow, Bramblewood Forest, Azure River, Amber Wheatlands, Cinderpeak Highlands, and Suncrest Coast with animated ocean surf.
- **9 distinctive landmarks:** Hearthbrook Square (fountain, market stalls, cottages with walls & chimney smoke), Whispering Arch, Old Timber Mill (turning waterwheel), Willowspan Bridge, Saffron Windmill (rotating blades), Cinderpeak Observatory (copper dome & telescope), Suncrest Lighthouse (rotating light beam), plus Whispering Waterfall and Harbor Dock discovery spots.
- **On-foot & Sunbuggy traversal:** Big readable courier (~44 px) with swinging lantern and trailing shard wisps, plus the enterable brass/ember Sunbuggy (~96 px) with headlights, boost flame, tire tracks, dust plumes, boost pads, and speed-reactive camera zoom-out.
- **8-step quest chain & festival finale:** Meet Keeper Talia, board the Sunbuggy, cross Willowspan Bridge (or the South Ford), kindle 3 landmark beacons, gather Ember Shards, and return for a fireworks celebration with full run stats.
- **Always-visible navigation:** Golden road chevrons, tall destination light pillar, pulsing ground rings, off-screen directional arrow with distance, compass ribbon, live minimap, and full-screen Cartographer's Atlas (`M`) with click-to-set custom waypoints.
- **Living world & day cycle:** 6+ named wandering NPCs with dialogue bubbles, fleeing deer, hopping rabbits, soaring birds with ground shadows, butterflies, dusk fireflies, drifting cloud shadows, falling petals/leaves, smashable crates, and dawn → day → golden hour → dusk lighting.
- **Zero-dependency WebAudio:** Synthesized SFX (footsteps, engine hum, boost whoosh, shard chimes, beacon chords, crate bursts) and a gentle ambient music loop.

## Controls

| Control | Action |
|---|---|
| `WASD` / Arrow Keys | Move on foot or drive the Sunbuggy |
| `Shift` | Sprint on foot or Turbo Boost in the Sunbuggy |
| `E` | Enter/exit Sunbuggy, talk to NPCs, kindle beacons |
| `F` | Toggle courier lantern |
| `M` | Open / close the Cartographer's Atlas map |
| `N` | Mute / unmute WebAudio |
| `H` | Toggle help & controls overlay |
| `R` | Restart adventure |
| Mouse Click | Start game, click minimap to open Atlas, set/clear map waypoint, interact nearby |

## Run

Play locally with zero build step and zero network requests:

```bash
node serve.ts
# Then open http://localhost:8080 in desktop Chrome
```

You can also open `game/index.html` directly via `file://`.

## Hand-in & Screenshots

Build the output bundle and `dossier.json`:

```bash
MAKEFUN_OUTPUT_DIR=out node main.ts
```

Deterministic screenshot scenes (1280×720, clock frozen, `window.__shotReady = true`):

- `?shot=cover&seed=42` → `1-cover.jpg` (golden-hour Hearthbrook Square, title overlay, hero, Sunbuggy, NPCs, route chevrons, beacon pillar, HUD + minimap)
- `?shot=vehicle&seed=42` → `2-vehicle.jpg` (boosting east across Willowspan Bridge with river, meadow, wheatlands, dust, flames, speedometer)
- `?shot=map&seed=42` → `3-map.jpg` (full-screen Cartographer's Atlas with route to Cinderpeak Observatory, legend, counters)
- `?shot=quest&seed=42` → `4-quest.jpg` (Saffron Windmill beacon just kindled, fireworks burst, toast banner, NPC dialogue, wisps, parked Sunbuggy, next pillar)

## License

MIT — see [LICENSE](LICENSE).

Built for make.fun — join with referral code `x941ctam`: https://make.fun/r/x941ctam
