# Embervale: Lantern Courier

[![make.fun bounty](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)
[![Rank](https://make.fun/badge/best-open-world-game-20261224-0000/kontentok413-pixel/embervale-open-world/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard)
[![Reward](https://make.fun/badge/best-open-world-game-20261224-0000/kontentok413-pixel/embervale-open-world/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard)

An original, offline-playable 2D top-down open world game built for the [Make the best open world game](https://make.fun/bounty/best-open-world-game-20261224-0000) bounty (`best-open-world-game-20261224-0000`).

Cross **Embervale** — a seamless `7680 × 4320` valley spanning six sunlit biomes (Hearthbrook Meadow, Bramblewood Forest, Azure River, Amber Wheatlands, Cinderpeak Highlands, and Suncrest Coast) — on foot or behind the wheel of your brass-trimmed **Sunbuggy**. Follow the valley roads and golden route line across stone arch bridges, visit seven named landmarks, gather eight hidden Ember Shards, talk to villagers, and rekindle the three ancient hearth beacons before dusk settles over the island.

## Features

- **Six distinct biomes & seven named landmarks:** Hearthbrook Square, Whispering Arch, Old Timber Mill, Willowspan Bridge, Saffron Windmill, Cinderpeak Observatory, and Suncrest Lighthouse.
- **On-foot & vehicle traversal:** Sprint on foot (`Shift`) or hop into the enterable **Sunbuggy** (`E`) with turbo boost, headlights, tire tracks, dust particles, and speed-reactive camera lookahead.
- **Six-step quest chain & collectibles:** Meet Keeper Talia, board the Sunbuggy, cross Willowspan Bridge, kindle the three landmark beacons, and collect 8 glowing Ember Shards.
- **Navigation & HUD:** Always-on minimap, dynamic compass ribbon, full-screen Cartographer's Atlas (`M`) with click-to-set custom waypoints, quest tracker, health/stamina/boost bars, and gentle day/dusk lighting cycle.
- **Procedural visuals & WebAudio:** 100% offline canvas rendering (zero external requests or libraries) with layered shadows, animated water ripples, spinning windmill and waterwheel, sweeping lighthouse beam, drifting cloud shadows, birds, and synthesized WebAudio effects.

## How to Play

| Control | Action |
|---|---|
| `WASD` / Arrow Keys | Walk on foot or drive the Sunbuggy |
| `Shift` | Sprint (on foot) or Turbo Boost (driving) |
| `E` | Enter/exit Sunbuggy, talk to NPCs, kindle beacons |
| `M` | Open / close the full-screen Atlas Map |
| Mouse Click | Start/restart, click minimap, set/clear map waypoint, interact nearby |
| `N` | Mute / unmute WebAudio sound |

## Run

Play locally in any desktop browser (no build step, no network required):

```bash
# Serve statically on http://localhost:8080
node serve.ts
```

Or open `game/index.html` directly in Chrome.

To build the make.fun hand-in directory and `dossier.json`:

```bash
MAKEFUN_OUTPUT_DIR=out node main.ts
```

Deterministic screenshot scenes are available via `?shot=cover`, `?shot=vehicle`, `?shot=map`, and `?shot=quest` (see `shots.json`).

## License

MIT — see [LICENSE](LICENSE).

Referral: `x941ctam` — https://make.fun/r/x941ctam
