# Organic motion results

The decisive change in Port of Clouds was **letting the flukes turn through level and point down**. The original right tip swept 44 pixels vertically. Even at its lowest angle it stayed 34 pixels above its moving joint. A first travelling-bend prototype still had that defect. Counting how far the tip moved had missed what the viewer saw.

See [the editable studies and reproduction steps](../../showcase/organic/README.md), [the authoring guide](../agent-guide.md#organic-motion) and [the starting proposal](organic-motion.md). The original Port of Clouds artwork stays local.

## How to review the whale

Open `review.html` from the benchmark run. A is the original and B is the directed version. The shared clock uses 72 exposures of 80 ms on a 320 × 180 canvas, or 5.76 seconds at 12.5 fps. GIFs enlarge both versions equally. The comparison uses two copies side by side. The adapter verifies every original RGBA frame and hold after adding tracking points. It also checks every compiled tail pixel after placement and rejects ink lost at the canvas edge.

1. At normal speed, watch the painted stripe lead out of the body. The revised tail starts curving close to the back. The far tip changes direction before the near tip. The first downstroke is stronger than the second.
2. At quarter speed, watch both tips slide below the fork on the downstroke and stay down as the stalk starts to lift. They are both below the joint on zero-based frames **18–32 and 54–67**. The viewer labels those **19–33 and 55–68**.
3. Step from frame 72 to 1. Both views advance together. The joint moves 1.41 pixels relative to the body and the right tip 5.83, inside the respective observed step maxima of 4.47 and 10.20. The tip continues through the boundary. It does not pause there.
4. Compare `upward.gif`, `deep.gif`, `directed.gif` and `spring.gif`. The first stays up. The second folds so tightly that the lobes resemble wings. The directed pass delays the roll and reduces the fold. The spring softens the beat further but loses some separation at recovery. The directed version is my visual choice. Its broadside read can still resemble a bird at the deepest turn.

### Measured motion

Subtract the body translation at each displayed occurrence. The original five measurements use the upper contour point called `fork`. For pitch, use `joint`, the actual common lobe attachment, a different landmark. Positive Y goes down. The interval is the range of tip Y minus joint Y in pixels.

| Pass | Base | Early | Middle | Fork | Right tip | Left pitch | Right pitch |
| --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| Original | 0 | 2 | 10 | 32 | 44 | −41 to −20 | −48 to −34 |
| Rotate as one | 4 | 13 | 20 | 31 | 48 | −39 to −22 | −48 to −33 |
| Travelling stalk | 1 | 9 | 19 | 31 | 33 | −33 to −29 | −43 to −38 |
| Flexible tips, still up | 1 | 9 | 19 | 31 | 43 | −35 to −27 | −48 to −32 |
| Deep fold | 1 | 9 | 19 | 39 | 108 | −32 to +35 | −39 to +34 |
| **Directed** | **1** | **9** | **19** | **39** | **96** | **−33 to +28** | **−37 to +28** |
| With spring | 1 | 9 | 19 | 39 | 91 | −34 to +30 | −36 to +27 |

Both tips cross the joint level four times. The left is below it in 36 frames and the right in 31. The first low extreme arrives at 960 ms at the early bend, 1040 at the middle, 1440 at the fork, 1680 at the right tip and 1760 at the left. All 36 paired right-tip Y samples repeated across the old half cycles. None repeat exactly in this pass. At 12 fps the delivery grid misses occurrences 24 and 49, so use the original 80 ms timing for review.

The rest drawing also changed. The left and right lobe spans were shortened to 85% and 78% horizontally and 93% vertically. This leaves room at the edge-on transition. The previously hidden stalk cap was tucked under the fork, and the near lobe paints over it. These are intentional art edits. The test isolates the tail layer, so the torso, village, background and old wake keep their timing. The original wake is still independent, and the body could transmit weight more convincingly. A next art pass should lead with a small torso compression, then trigger the wake from the new recovery beat.

### Cost and editability

A separate reuse control removed carrier translation from the old tail and baked only that layer. Exactly **36 symbols serve 72 frames**, using 471,121 symbol cells, 481,738 compact symbol bytes and 1,884,484 drawing work units. That optimization leaves the motion identical. The directed stroke needs 697,831 compact symbol bytes. Varying the second stroke deliberately trades reuse for motion.

| Measure | Original | Directed |
| --- | ---: | ---: |
| Drawing operations in the whole piece | 16,801 | 11,185 |
| Tail operations | 5,688 | 72 |
| Whole-piece drawing work charged by the renderer | 25,535,459 | 23,923,687 |
| Compact tracked recipe bytes | 1,483,545 | 1,700,155 |
| Tail authoring section | 3,959 bytes of JavaScript | 6,112 bytes of compact stroke JSON |

The untracked original is 1,473,270 compact bytes. The tail's old expanded operations alone occupy 486,089 compact bytes. The new editable pose source including palette is 7,440 bytes. The drive and three station tracks take 362 compact bytes. A timing change edits those numbers. Painting a stripe once updates both strokes. The JavaScript adapter only migrates this particular artwork and compares it with the old scene. The generated pose JSON no longer needs a custom animation program.

This saves 98.7% of tail operations, 33.4% overall and 6.3% of renderer drawing work. The compiled file grows **14.6%**. All 72 tail cels are distinct, using 682,099 cropped symbol cells. Generating the stroke also charges 1,789,538 raster work units for 15 stations and 386 bound vertices. This is separate from rendering, and the old generator's own work is unknown. No end-to-end speedup or smaller authoring file is claimed. The win is direct control, fewer repeated operations and much more headroom below 20,000.

## What changed and why

1. **Measure first (C1).** The old motion review already understands contacts and gait. Ordinary frame points needed translation removal, gaps, actual holds, extrema and signed offsets along one ordered path. Each lobe gets its own chain. Time is indexed by occurrence even when a drawing repeats.
2. **Block the silhouette and drive together (A1, B1).** Bones provide joints, stack paths describe jointed solids and cloth responds to pins and forces. For a painted swimmer, rotate sampled rest chords by a shared, delayed pressure curve. This keeps their lengths and gives the artist control of the power stroke and recovery. A rigid pass and a simultaneous bend are useful controls.
3. **Bind details and branch (A2, A3).** Paint vertices, stripes, spots and markers use the same nearest rest segment and offset. An optional filled profile clips paint to the skin. Children inherit the solved parent tip and add their own swing. Pose expansion reuses cropped symbol stamps, markers and the existing exporters. Add enough vertices along a long edge. This is a vertex binding model, with no arbitrary bitmap deformation or 3D surface rotation.
4. **Add response where useful (B2, B3).** Keep the existing passive rig tail for gravity and contacts. The active stroke borrows its fixed-step and convergence limits. It drives angular targets with configurable inertia, stiffness, damping and falloff. A pin holds and blends an individual beat over the ongoing free solution. On the eel the tip reaches its first high extreme at 1680 ms with a keyed delay, 1760 with a stiff spring and 1920 with a loose one.
5. **Review the transitions (C2, C3).** Use isolated masks for area and coverage. The review flags concentrated bends, small internal turns, abrupt steps, seam jumps and uncovered points. Turn lag pairs the closest like extrema and can be ambiguous on repeating beats. Rigid arms and deliberate squash need human judgment. The shared browser player, CLI and MCP use the same sample clock. The diagnostics give no overall naturalness grade.
6. **Assemble, then bake only if needed (D1–D3).** The existing scene player already supports separately timed assets. Phase offsets and nested points now let a moving carrier hold a house with a 24-frame pennant, 36-frame smoke and 72-frame beacon. The join repeats at 5760 ms. The example would repeat 1,818 primitive or stamp operations if every layer were copied over all 72 frames. The bake uses 360 stamps, 41 symbols, 5,968 symbol cells and 286,956 drawing work units against a conservative 439,056 estimate. Moving one chimney point shifts both smoke cycles. Every exposure is checked against the live renderer. Keep the source scene for edits. The bake preserves the placement layers and points, and flattens each asset internally.

## Related experiments and checks

The same occurrence clock supports optional footfall starts, a horizontal travel estimate and export-grid omissions. The split recorder and example planner moved the first glass burst from (33,46) at 200 ms to (42,47) at 240 ms after a single pane edit. All nine original splits were retained, including two on frame 13. Edge clipping is reported and the planner remains an example. The portable studies also include activity-driven smoke, seeded spacing and an optional Paper2D socket wrapper.

The six-subject reel checks the design beyond the whale. Automated cases cover connectivity, holes, clipped paint, branch independence, seams, nonconvergence, cue timing, budgets, nested placement order, hidden parents and the offline scene player. The browser and Node produced the same SHA-256 over 72 consecutive raw tail frames, `854c117a49b3fdf4ba47c6ce786e4a6ce3cdbfc490ca4b9f9b3989c5c8beea5e`. Independent GIF decoding confirmed the frame holds. These checks establish reproducibility. The preference for one stroke remains a visual assessment, with no blind viewer study.
