# ENTROPY — A World Without Us

Alder City is empty. Pick a street, a stadium, a bridge or a furnished room and watch the same place change from Day 0 to Year 5,000. Travel backward to see the changes reverse.

## Open the simulation

Open **index.html** in current desktop Chrome or Edge. You can download the [project ZIP](https://github.com/tbenitz/entropy-world/archive/refs/heads/main.zip), extract it and double-click the file. All runtime code and meshes are embedded in that one file. There are no external asset requests, API keys, sign-in screens or install steps.

For GitHub Pages, the entry point is at the root of `main`. Use the root folder as the branch publishing source. A static host can serve just the HTML file.

## A first trip

1. Open the location menu next to the title and choose **Juniper living room**. Let the camera settle.
2. Set **Destination** to Year 200 and **Duration** to 1 minute. In **Settings → Travel**, enable **Keep viewpoint fixed**. Switch off daylight cycling to study the room in constant light.
3. Press **Travel**. Watch the windows, roof layers, furniture, ground cover and living trees. Use **R** to retrace a journey in progress. At the destination, select Day 0 to restore the house.
4. Press **B** and compare the two dates with **Reveal**. Drag the divider. Press **P** for a clean PNG.
5. For a continuous two-way trip, set **Loop** to **ping** before starting. For a hands-off tour, open **Camera → Exhibition**.

The gold dot marks the current date. The hollow diamond marks the target. The ruler uses unequal intervals so that the first month and first year remain accessible. Drag it or click a tick label for instant travel. Use Destination for precise entry in days, weeks, months, years, decades, centuries or millennia. The calendar uses 365-day years and twelve equal months.

At 1×, a journey takes the selected number of seconds. Other rates multiply playback speed. Changing the target in transit starts a new interval at the current simulated date. Natural playback advances linearly. Cinematic playback distributes more viewing time around local structural events and early growth. Daylight and season cycles summarize long spans.

## Controls

| Input | Action |
| --- | --- |
| Drag, arrow keys | Look around |
| WASD, Shift | Move, move faster |
| Q / E in Drone | Descend / rise |
| C | Switch between walking and free flight |
| E in Walk | Open or close a nearby door |
| Click a visible part | Inspect it, or operate a nearby door |
| Wheel | Change the lens field of view |
| L | Locations, 20 landmarks, interior views and bookmarks |
| Home / Backspace | Grand Avenue / previous viewpoint |
| Space / R / X | Play or pause / reverse / stop at this date |
| B / P | Compare dates / export a photograph |
| M / F / H | Ambient sound / fullscreen / hide or restore the interface |
| Escape / ? | Exit a panel, comparison or tour / controls |

On a touchscreen, drag on the left to move and on the right to look. Tap the location pin and camera icons to change views. Audio is opt-in. **Settings → Display** accepts local music and controls weather, light, quality, resolution and photo size.

## Performance and saves

The renderer tries WebGPU first and falls back to WebGL 2. Append `?gl` to the page URL to request WebGL 2 directly. The initial preset is **Chromebook Balanced** with adaptive resolution. Use **Chromebook Eco** for a smaller draw distance, fewer distant trees and lower shadow resolution. A 4K export requires enough GPU memory. Comparison renders two views.

The browser stores the seed, settings, date, camera, open doors, marks and checkpoints in IndexedDB. Manual saves also write a private filesystem copy when OPFS is available. Browser storage can be restricted on local files and is separate for each site. Use **Settings → Saves → Export world** for a portable JSON file. Reloading a save reconstructs the histories from its seed and parameters. Exported world files include a building event ledger for inspection. A simulation change saves the previous world in the Branch slot and recomputes the city at the current date. Save a named city slot before another branch if you need to retain the earlier one.

## What is modeled

- The default seed, 1729, uses a 16 × 16 grid of 112 m regions. Its 1,266 buildings use 150 parametric plans. Nearby buildings resolve into individually placed assemblies. Streets, parks, the river, the rail corridor and fixed landmarks retain their coordinates as time changes.
- Nine GLBs contain 142 named meshes generated with [Bob](https://github.com/Bndrwe/bob) 1.3.1. They include wall layers, roof assemblies, structure, doors, furniture, mechanical parts, bridge and rail pieces, stadium seating, vehicle parts and animal anatomy. The fleet has 64 configurations across 16 categories, sharing body geometry and attachments.
- A seeded schedule models glazing, leaks, surface loss, load paths, roofing, storeys and foundations. Components follow reversible falls and rebounds. Climate, exposure and construction affect timing. Vegetation grows from persistent sites, including habitats opened by damage. Regional electricity expires in the first days, with longer backup lighting at the hospital.
- The renderer uses Three.js node materials, procedural surface masks, directional shadows, atmospheric perspective, animated cloud layers, water shading, rain, snow, instancing and camera-dependent region detail. A browser worker prepares the city, with a synchronous fallback. Web Audio generates changing ambience locally.

### Scope and limitations

This is an interactive procedural interpretation. The dates are illustrative estimates. The city uses shared architectural kits and vehicle configurations. Interior detail concentrates on homes and selected ground floors, plus an underground garage. Upper floors, outlying areas and special facilities have simplified geometry. Walk mode handles principal walls, doors and floors. Drone mode can pass through geometry.

Aging and failure use analytical schedules and sampled trajectories. They do not solve full rigid-body contact or structural mechanics. Flooding, habitat selection, deer, foxes, rabbits and bird flocks are simplified. An individual animal's live movements, wind, rainfall particles and audio are ambient effects outside the reversible structural record. Distant detail can switch as the camera moves. The renderer lacks full volumetric transport, screen-space reflections, cascaded shadows and a cinematic post-processing pipeline. The visuals are stylized, and device performance varies.

## Rebuild and verify

Only development requires Node and npm. The committed HTML is ready to open.

```sh
npm ci
npm test
npm run build
```

To regenerate the GLBs from their named parts, place Bob 1.3.1 on the development PATH, run `bob spec`, then use the following commands.

```sh
npm run models
sh tools/study.sh study.png
npm test
npm run build
```

The study script assembles and renders the house for geometry review. The build bundles Three.js and a map worker with esbuild, compresses the GLBs and writes the standalone HTML. The Three.js MIT notice is included in the page.

The Node tests check clock behavior, reversibility, seeded climate differences, plan coverage, geometry references and support ordering. The additional browser smoke test uses Python Playwright and Chromium with controlled animation-frame timestamps. For an existing Chromium binary, set `CHROMIUM` to its path.

```sh
python3 tests/smoke.py
TEST_GPU=1 python3 tests/smoke.py
```

The browser test exercises travel, a mid-journey reversal, a changed destination, local save and restore, date comparison, interior navigation, bookmarks and a climate branch. Its timing is for correctness checks. Measure live frame rate on the target device in **Settings → Display**.
