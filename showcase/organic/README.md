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
- `reaction-36.scene.json` and `reaction-45.scene.json` use the same split rules after moving one pane. Open their GIFs side by side. `reactions.mjs` shows the optional JS calls `compileBodies(source,{recordBreaks:true})` and a pure scene planner. The planner uses fresh events, 1/256 world-pixel positions, authored child anchors and finite one-shot cues. A rule without a body is the fallback. It reports possible edge clipping. The streaming recorder is available as `bodiesFrames(source, effect, {recordBreaks:true}).recordedBreaks()` after advancing. Recording accepts a single non-looping effect and at most 255 successful splits.
- `puffs.json` records 14 activity clusters from 120 ticks of the shipped burning hut. `smoke.gif` replays those inputs in an independent gas field. `sky.mjs` uses a rise in burning occupancy. Moving fuel can count. The two solvers never feed back into one another.

## Private benchmark

If the local Port of Clouds folder is present, run this command from the repository root.

```sh
node showcase/organic/port.mjs output/port-of-clouds whale-study
```

Open `whale-study/stroke-review.html` locally for the previous split on the left and the whole stroke on the right. Pause at indices 16 and 53, counting from zero, to see the stalk turn down before the flukes diverge. The whole path descends on 10–24 and 46–60. `stroke-comparison.gif` shows the same pair. `review.html` and `comparison.gif` compare the original with the whole stroke. The GIFs preserve the 80 ms holds. `passage.gif` is the selected version at 1280 × 720. `costs.json` compares eight passes and `traces.json` holds occurrence samples.

The adapter reads the original JSON and the specific literal outlines in `paint.mjs` as data. It checks the benchmark frame and operation counts and the tracked original's RGBA frames. Use `tail.poses.json` to work directly on the new stroke. `revised.json` contains the full piece. The original folder remains untouched. The private artwork is excluded from this repository.

## Paper2D sockets

This optional experiment uses an existing licensed Unreal Editor with Paper2D and Python enabled. Put [the guide importer](https://skulitom.github.io/Pixelbolt/guides/unreal-paper2d-sprite-sheets/pixelbolt_paper2d.py) beside [paper2d_sockets.py](paper2d_sockets.py). Render the compiled ribbon to an atlas, keep the colour PNG beside it and choose a fresh content folder. In the editor Python console, with the study folder on the Python path, call the wrapper with the actual paths.

```python
import paper2d_sockets
paper2d_sockets.main(["pb", "C:/study/ribbon.atlas.json", "/Game/Study/Ribbon"])
```

The wrapper checks the destination, anchor, frame rotation and name collisions. It calls the guide importer, then assigns local sockets from exported points on the complete canvas. A failed editor save can leave a partial import. Use a fresh folder after inspection. There is no update-in-place path. Reopening the 36-frame ribbon in Unreal 5.8.4 reproduced all 216 checked component-space positions. The check used a headless editor, with no materials or rendered appearance under test.

Read [the results and limitations](../../docs/reports/organic-motion-results.md) before choosing a stroke or using the work counts as a performance estimate.
