# Organic motion studies

![Eel, fish and kelp above a tentacle, forked ribbon and fox tail](subjects.gif)

Run from the repository root with Node. Choose a new destination for each run. Both scripts refuse an existing folder. The small examples work without private artwork, the editor or additional packages.

## Six strokes and an assembly

```sh
node showcase/organic/build.mjs organic-study
node bin/pixelbolt.js compile organic-study/ribbon.poses.json --out organic-study/edited.json
node bin/pixelbolt.js inspect organic-study/edited.json --motion sway --track '{"chain":["root","first","middle","split","gold"],"relative":"root"}' --out organic-study/ribbon.png
```

Edit `ribbon.poses.json`, save a second recipe and use the first with `--reference`. The [authoring guide](../../docs/agent-guide.md#organic-motion) describes all fields. The studies share one pressure curve and use different profiles, delays, paint, branches and springs. The example builder is a convenience for making many variant inputs. The exported pose files work on their own.

- `subjects.gif` is the reel above. Each subject has its own pose source and GIF.
- `fan.poses.json` and `fan.gif` show how an upward rest drawing can bend all the way down. Inspect `["base","neck","joint","left"]`, then replace the last point with `"right"`. At indices 12 and 30 the tips meet edge-on. Compare indices 3 and 21 for the full reversal. Change the parent's final `headings` to vary both blades together.
- `controls.gif` shows rigid rotation, simultaneous bending and a travelling bend above a stiff spring, a loose one and an angle held across the seam. `controls.html` compares the travelling and rigid versions on one clock.
- `cloudship.scene.json` and `cloudship.json` are a moving carrier, house, smoke, beacon and cloth before and after a finite bake. Change `assets.house.frames[0].points.chimney` once to move every smoke cycle. `measurements.json` records work, reuse, ranges and findings. `night.scene.json` adds seeded stars with a seven-pixel exclusion radius. The same stars appear on either side of a crop boundary.
- `reaction-36.source.json` and `reaction-45.source.json` contain the editable simulation, particles and bindings. Their `.scene.json` counterparts contain ordinary resolved placements. Compare the GIFs, then move the pane again in the source and rebuild. `compileBodies(source,{recordBreaks:true})` returns up to 255 successful splits from one non-looping effect. Call `recordedBreaks()` after stepping `bodiesFrames` with the same option for a sparse stream.
- `hut.scene.json` uses `fieldRoutes` to drive smoke from 120 ticks of burning fuel. `puffs.json` holds 14 requests. `smoke.gif` replays just those requests. `hut.gif` shows the plume vented above the roof. Change `burn-enter` to `ignite` to distinguish a new ignition from moving fuel.
- `glade.scene.json` writes six bushes and stones across two existing layers. Compare `glade-objects.json` with the result of editing the seed or protecting the first row. The original trees, shadows and water remain in place.
- Run `pixelbolt sequence organic-study/reaction-36.source.json --fps 12 --events --out pane-frames`. Inspect the two events at 520 ms in `events.json`. Their source time and the next available video sample differ.

## Private benchmark

If the local Port of Clouds folder is present, run this command from the repository root.

```sh
node showcase/organic/port.mjs output/port-of-clouds whale-study
```

Open `whale-study/stroke-review.html` locally for the previous split on the left and the whole stroke on the right. Pause at indices 16 and 53, counting from zero, to see the stalk turn down before the flukes diverge. The whole path descends on 10–24 and 46–60. `stroke-comparison.gif` shows the same pair. `review.html` and `comparison.gif` compare the original with the whole stroke. The GIFs preserve the 80 ms holds. `passage.gif` is the selected version at 1280 × 720. `costs.json` compares eight passes and `traces.json` holds occurrence samples.

The adapter reads the original JSON and the specific literal outlines in `paint.mjs` as data. It checks the benchmark frame and operation counts and the tracked original's RGBA frames. Use `tail.poses.json` to work directly on the new stroke. `revised.json` contains the full piece. The original folder remains untouched. The private artwork is excluded from this repository.

## Paper2D sockets

Use `pixelbolt render organic-study/edited.json --out ribbon-export --paper2d` for the compiled ribbon. Follow [the editor instructions](../../docs/game-integration.md#paper2d-editor-delivery) with `--sockets` in a new folder. The importer ships in that folder. The old `paper2d_sockets.py` entry now delegates to the bundled importer.

Read [the results and limitations](../../docs/reports/organic-motion-results.md) before choosing a stroke or using the work counts as a performance estimate.
