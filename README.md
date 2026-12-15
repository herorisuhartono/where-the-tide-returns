# Where the Tide Returns • Survivor V5

First landfall is a self-contained, desktop-first WebGL 2 chapter. The project is independent of the existing games in the workspace. It uses TypeScript, Three.js r180 and Vite. The entire release is in `dist/index.html`. See [the play guide](BACA-DULU.txt) for controls, the starter route, local storage and troubleshooting. The How to play panel is in English.

## Local development

Use Node 22.12+ or 24 with npm. From the project root, run the following commands.

```sh
npm ci
npm test
npm run build
npm run preview
```

Open http://127.0.0.1:5280/ on the same computer. The production HTML includes all of its own assets. The build does not need Unity, the original terrain files, a backend or any paid service. Run `npm run dev` for hot reload. The development server and the preview server use separate browser storage.

## Verification

`npm test` runs deterministic simulations. `npm run test:route` runs a scripted, accelerated Chromium traversal through the development build. Set `SHOTS=1` for screenshots under `/tmp/footage`. The route test injects a development-only adapter to drive inputs and step the world clock. The production build contains no adapter. `npm run test:release` serves the actual bundle on an ephemeral loopback port and uses real keyboard and pointer events with an unmodified clock.

Run `npm run test:layout` to check the 14 UI views at five desktop resolutions. Set `PREVIOUS_BUILD` to a previous release HTML path when running `npm run test:release` to include a same-origin save migration test. Run `npm run test:icons` to verify all 25 atlas entries at 32 and 100 CSS pixels. All browser tests expect Chromium on Linux. The default executable is `/usr/bin/chromium`. Set `CHROMIUM` to override the executable. An optional local packaging check with the OpenGame CLI is `opengame check . --build --no-install --json`. No upload is part of building or testing.

## Project map

- `src/sim.ts` defines the persistent state, recipes, companion, boar, movement and canoe.
- `src/world.ts` defines the shoreline, terrain, elevation, tide, daylight and weather functions.
- `src/chart.ts`, `src/ui.ts` and `src/main.ts` handle proximity, chart, HUD, controls, saves and rendering cadence.
- `src/scene.ts`, `src/ground.ts`, `src/sky.ts`, `src/flora.ts`, `src/visible.ts`, `src/actors.ts`, `src/props.ts`, `src/hands.ts` and `src/details.ts` generate and render the world.
- `src/audio.ts` synthesizes the soundscape. `make_radio_signal.py` regenerates the original bundled signal.
- `src/world.ts` uses the procedural Coastal terrain. V5 characters and textures live under `src/cast/`.
- `src/island-items.webp` and `src/itemArt.ts` define inventory art. `src/uiIcons.ts` defines the Coastal HUD icons; the browser uses system fonts.
- The title screen credits Merva. Component licenses and character asset attributions are in `THIRD-PARTY-NOTICES.txt`.
- See [design and implementation plan](docs/superpowers/plans/2026-12-14-tide.md) and [test report](REPORT.md).

## Unity 6 URP source

See [Unity instructions and limitations](unity/README.md). The browser release in dist was tested. The Unity project contains the Web renderer port and an editor inspection scene generator. Its Editor and Web builds still require verification. Run `npm run unity:export` to regenerate the mesh catalog, spawn poses, game script and CSS together using Chromium, Vite and the adapter in bridge. The Vite adapter is sensitive to source changes in scene.ts and main.ts. The exporter checks both pose lengths and keyboard camera switching in the generated module with WebGL disabled.

The skinned characters use MakeHuman hm08, MPFB game weights and CC0 clothing and textures. See src/notices.txt and RIG.md.
