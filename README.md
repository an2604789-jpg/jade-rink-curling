# JADE RINK: Last Freeze

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/an2604789-jpg/jade-rink-curling/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/an2604789-jpg/jade-rink-curling/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

An original 3D multi-camera curling game powered by offline-vendored Three.js r170, set in a century-old winter Song celadon courtyard pavilion on the eve of its final bonspiel. Built completely offline for [make.fun — Make the best curling game](https://make.fun/bounty/best-curling-game-20261228-2125).

## Highlights
- **True 3D Multi-Camera Broadcast (`renderer.js`)**: Switch live between `AUTO` (Athlete Hack POV → dynamic chase cam with viewport guard → post-shot overhead recap), `ATHLETE` hack view, `OVERHEAD` full sheet (auto-hiding overhead trusses), and `HOUSE` tactical zoom, paired with an Olympic-style live `HOUSE CAM` PiP radar, PBR Ailsa Craig granite stones, brass micrometer caliper, and zero external network requests.
- **Living Celadon Ice (`livingIce.js`)**: Sweeping clears surface frost into persistent polished jade lanes that accelerate and straighten later shots across the end—letting you *ride your rival's track* and lift the broom at the exact moment to win; heavy double-takeout impacts fracture the glaze into glowing kintsugi stress cracks that catch and deflect passing stones. Older lanes fade cleanly over shots and can be toggled anytime (`T`).
- **Authentic Curling Physics & Rules (`physics.js`, `rules.js`, `skipAI.js`)**: Fixed 120 Hz granite dynamics with late-breaking Scratch-Guide curl, 3D dual live prediction ribbons (sweep vs. no-sweep / no-track counterfactual), limited sweep stamina, auto slow-motion collision focus, gear-effect collisions, 5-Rock Free Guard Zone enforcement, Hog/Back/Sideboard rules, hammer & blank-end retention, and unified AI rollout scoring.
- **Instant 3-Shot Challenge & 4-Chapter Story Bonspiel (`campaign.js`, `scenarios.js`)**: Launches straight into the End-6 *Last Freeze* 3-Shot Challenge (Double Takeout → Rival Track → Ride-Their-Track 1.8 cm Caliper Winner), plus a 4-chapter story campaign with Brazier decisions, Free Match (4/6 ends), 2-Player Local, and 6 Tactical Scenarios.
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
- **Mouse**: Drag on the 3D ice to aim · Click/drag Weight Gauge (`GUARD` / `DRAW` / `TAP` / `HIT` / `PEEL`) · Right-click to toggle CW/CCW curl · Click `DELIVER` to throw · Hold left mouse button to sweep
- **Keyboard**: `W/S` or `↑/↓` aim · `Q/E` toggle turn · `1–5` weight presets · `[` / `]` adjust sweep release gate by `0.25 m` · `Enter` deliver / continue · Hold `Space` sweep (`A/D` or `←/→` directional carve; hold on rival turn to fast-forward `4×`) · `F` / `Shift` hold `2.5×` speed-up (auto-slows on stone collision) · `V` / `C` / `Z` cycle camera (`AUTO` / `ATHLETE` / `OVERHEAD` / `HOUSE`) · `T` toggle old brush trails · `Tab` cycle `TRACK` counterfactual (End 6 Stone 16) / ice reader / standard aim · `H` toggle HUD · `M` audio mute · `R` restart
- **Slider Focus**: When `#weight-slider` is focused, `Arrow` / `Home` / `End` / `PageUp` / `PageDown` adjust weight and `Tab` moves focus normally; `Enter` / `Space` blur the slider and deliver or sweep; `R` restarts immediately.
