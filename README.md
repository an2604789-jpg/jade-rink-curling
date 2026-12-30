# JADE RINK: Last Freeze

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/an2604789-jpg/jade-rink-curling/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/an2604789-jpg/jade-rink-curling/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

An original overhead curling game set in a century-old celadon snow courtyard rink on the eve of its final winter bonspiel. Built offline for [make.fun — Make the best curling game](https://make.fun/bounty/best-curling-game-20261228-2125).

## Highlights
- **Living Celadon Ice (`livingIce.js`)**: Sweeping clears surface frost into persistent polished jade tracks that accelerate and straighten later shots across the end; heavy take-out impacts fracture the glaze into glowing kintsugi stress cracks that catch and deflect passing stones.
- **Authentic Curling Physics & Rules (`physics.js`, `rules.js`)**: 120 Hz sub-stepped granite dynamics with late-breaking Scratch-Guide curl, dual live prediction lines (natural vs. full-sweep), gear-effect collisions, 5-Rock Free Guard Zone enforcement, Hog/Back/Sideboard rules, hammer & blank-end retention, and a brass micrometer caliper measurement on close ends.
- **4-Chapter Story Bonspiel (`campaign.js`, `skipAI.js`)**: Face four distinct rival skips—Old Master Shen, Lin Yao, Victor Thorne, and Lady Su—with on-ice skip calls and between-chapter Brazier decisions (*Spirit of Curling*) that physically alter your running band or the ice glaze. Also includes Free Match (4/6 ends), 2-Player Local, and 6 Tactical Scenarios.
- **Procedural Web Audio (`audio.js`)**: Dynamic granite rumble (*The Roar*), broom frost sweep, stone impact clack, ice fracture crackle, and brass end bell—zero external network requests.

## Play Locally
```bash
node serve.ts
# open http://127.0.0.1:8080
```

## Build Dossier
```bash
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Controls
- **Mouse**: Drag Skip's broom on the ice to aim · Click/drag Weight Gauge (`GUARD`–`PEEL`) · Right-click to toggle CW/CCW curl · Click `DELIVER` to throw · Hold left mouse button to sweep
- **Keyboard**: `W/S` or `↑/↓` aim · `Q/E` toggle turn · `1–5` weight presets · `[` / `]` adjust sweep release gate by `0.25 m` · `Enter` deliver / continue · Hold `Space` sweep (`A/D` or `←/→` directional carve) · `C` / `Z` cycle camera (`AUTO` / `FULL` / `HOUSE`) · `Tab` cycle `TRACK` counterfactual (on End 6 Stone 16) / ice contours / standard aim · `H` toggle HUD · `M` audio mute · `R` restart
- **Slider Focus**: When `#weight-slider` is focused, `Arrow` / `Home` / `End` / `PageUp` / `PageDown` adjust weight and `Tab` moves focus normally; `Enter` / `Space` blur the slider and deliver or sweep; `R` restarts immediately.
