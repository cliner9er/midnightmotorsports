# MIDNIGHT MOTORSPORT

An offline 3D driving game for a WebGL browser. This update extends the existing game, including its garage, event modes, map, settings, radio and browser saves.

## Launch

Extract the entire ZIP first. Python 3 and a WebGL capable browser are required.

- macOS: open `Launch-Mac.command`. If macOS prevents opening it, run `python3 launch.py` in Terminal from the extracted folder.
- Windows: open `Launch-Windows.bat`.
- Linux: run `python3 launch.py` from the extracted folder.

Keep the launcher terminal open while playing. Press Ctrl+C there to stop the server. The game opens at a local address and works without an internet connection.

## Controls

W / Up accelerates; S / Down brakes and reverses; A / D or Left / Right steers. Space applies the handbrake, Shift uses nitro, C cycles cameras, R resets to the nearest road, and Escape opens or closes the menu. Q / E shift in manual mode. M cycles radio stations. P enters photo mode and captures a PNG when already in photo mode; drag to orbit, scroll to zoom and use + / − to adjust exposure.

Standard gamepads use the left stick, triggers, A for handbrake and B for nitro. Keyboard bindings can be changed in Settings.

## Playing

- Start in free roam. Dealerships preview and sell vehicles; Garage selects owned cars and offers customization and an engine upgrade.
- The five Bronco trims have distinct wheel, tire, trim and performance presets. Garage controls remove the roof and doors.
- Play opens street, circuit, drag, off-road, time trial, drift and highway events. Custom races offer four AI difficulties, opponent counts, weather and time settings.
- AI drivers plan corner speeds and braking, use limited nitro, vary their lines, and react to nearby cars. Vehicle performance and surface grip affect their pace.
- Race rewards vary by place; off-road events pay an extra bonus. Progress includes daily challenges and first-time destination rewards. The map can set a GPS destination.
- Progress is stored in the browser's local storage. A different browser or local origin can have a separate save; clearing site data removes it.

## Scope

The Bronco is an original procedural design study informed by Ford's published specifications and styling references, not an official Ford CAD asset. The five trims share the underlying body geometry. Other cars use the existing licensed models and game presets. Prices and performance are game values.

The connected world, terrain, buildings and roads are procedural. Driving uses a simplified model for traction, braking, suspension and camera response. It does not simulate full tire deformation or rigid body damage. The AI follows planned paths and uses local avoidance; it does not simulate a complete traffic system. The build does not include multiplayer.

## Verification

Run `node --test tests/game.test.mjs` from this folder with Node.js installed. The tests cover the requested prices, surface and vehicle dynamics, AI lookahead, terrain and Bronco geometry and removable parts. Browser checks also exercised purchasing, garage toggles, driving, off-road events, an Expert drag race, results and progression.

## Files

- `game.js` — driving, races, interface and progression
- `driving.js` — shared vehicle dynamics and AI speed planning
- `world.js` — procedural region, roads and scenery
- `catalog.js`, `cars.js`, `bronco.js` — vehicle presets, models and customization
- `radio.js` — original locally synthesized radio
- `assets/` — licensed vehicle models
- `vendor/` — Three.js and loaders

## References and credits

Bronco design references: [Ford Bronco Big Bend](https://www.ford.com/suvs/bronco/models/big-bend/), [Ford Bronco Raptor](https://www.ford.com/suvs/bronco/models/raptor/) and [2026 Bronco technical specifications](https://www.fromtheroad.ford.com/content/dam/fordmediasite/us/en/library/2026/specs/2026_Ford_Bronco_Technical_Specifications.pdf). Vehicle names are descriptive and do not imply endorsement.

The following models are by **vinish.dev**, from the [source catalog](https://vinish.dev/free-3d-models/), under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/): Mid-Engine Sports Coupe, Track Day Coupe, Classic V8 Fastback, Hypercar, and Luxury Seven-Seat SUV. Models are scaled, recolored and supplemented with game accessories.

Three.js and its loaders are distributed under the MIT license. See `vendor/LICENSE`.
