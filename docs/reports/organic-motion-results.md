# Organic motion results

**A tip can cross its joint while the stalk keeps pointing up.** The original right tip swept 44 pixels and stayed at least 34 pixels above the joint. The next attempt passed a check for both tips crossing below the joint. Yet the last segment still rose by 3–12 pixels in every frame. The flukes appeared to split apart. The check measured the wrong part of the curve.

The final rest segment points about 59° up. Even the strongest turn in the previous pass added only 47° at the last station. The revised stroke targets the actual tangent at each station. Its end swings from −88° to +92°. Both lobes take their spread from that solved direction and fold together as the tip passes through horizontal. The new `continuationY` measurement checks the links on both sides of a joint in the same exposure. The private benchmark also checks the root, penultimate station, joint and both tips together.

See [the editable studies and reproduction steps](../../showcase/organic/README.md), [the authoring guide](../agent-guide.md#organic-motion) and [the starting proposal](organic-motion.md). The original Port of Clouds artwork stays local.

## How to review the whale

Open `stroke-review.html` to compare the previous split (A) with the whole stroke (B). For the original art against B open `review.html`. Both use 72 exposures of 80 ms on a 320 × 180 canvas, or 5.76 seconds at 12.5 fps. The adapter verifies every original RGBA frame and hold after adding tracking points. It also checks every compiled tail pixel after placement, rejects ink lost at the canvas edge and requires every marker on the two new passes to land on paint.

1. At normal speed, follow the bright rim out of the back. The bend travels into the end of the stalk. On the way through level the two lobes briefly overlap.
2. At quarter speed, compare the same instant on each side. On B the whole path descends on zero-based frames **10–24 and 46–60** (viewer **11–25 and 47–61**). That is 1.2 seconds on each beat. On A it never does. At index 16 the joint is 34 pixels below the root, and the tips extend another 30 and 32 pixels down.
3. Step from frame 72 to 1. Relative to the body the joint and right tip move one pixel each, the left tip two. The fastest left-tip step is about 25 pixels as the fan opens or closes. Check this quick turn at the authored timing.
4. Compare `split.gif`, `directed.gif` and `spring.gif`. The spring applies to the whole stroke and delays the first interval of full descent by two frames. The keyed version is the selected timing. The decision is a visual judgment.

### Measured motion

Subtract the body translation at each displayed occurrence. The original five measurements use the upper contour point called `fork`. For pitch, use `joint`, the actual common lobe attachment, a different landmark. Positive Y goes down. The interval is the range of tip Y minus joint Y in pixels.

| Pass | Base | Early | Middle | Fork | Right tip | Left pitch | Right pitch |
| --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| Original | 0 | 2 | 10 | 32 | 44 | −41 to −20 | −48 to −34 |
| Rotate as one | 4 | 13 | 20 | 31 | 48 | −39 to −22 | −48 to −33 |
| Travelling stalk | 1 | 9 | 19 | 31 | 33 | −33 to −29 | −43 to −38 |
| Flexible tips, still up | 1 | 9 | 19 | 31 | 43 | −35 to −27 | −48 to −32 |
| Deep fold | 1 | 9 | 19 | 39 | 108 | −32 to +35 | −39 to +34 |
| Previous split | 1 | 9 | 19 | 39 | 96 | −33 to +28 | −37 to +28 |
| **Directed** | **0** | **4** | **12** | **73** | **128** | **−38 to +38** | **−30 to +33** |
| With spring | 0 | 4 | 12 | 73 | 128 | −38 to +38 | −30 to +33 |

Both tips cross the joint level four times and are below it in the same 35 frames. The stricter test requires the joint below the preceding station, that station below the root, and both tips below the joint. It passes in 30 frames. The final segment goes from 11 pixels up to 12 down. Each low pose must also hold a nearly vertical stalk with the tips on opposite sides for three consecutive frames. The early bend first reaches its low extreme at 880 ms, the middle at 960, the contour at 1200 and the right tip at 1280. At 12 fps the delivery grid misses occurrences 24 and 49.

The rest drawing uses 70% of each lobe's horizontal span and 76% of its vertical span to leave room when both point back. The stalk cap tapers over the joint. The torso, village, background and independent wake keep their original timing. The fan is a 2D approximation. It preserves the length of each lobe along its spine and changes the angle between them.

### Cost and editability

Removing carrier translation from the old tail allows **36 symbols to serve 72 frames**, using 471,121 symbol cells, 481,738 compact symbol bytes and 1,884,484 drawing work units. The directed stroke uses 738,779 compact symbol bytes. The second beat varies deliberately.

| Measure | Original | Directed |
| --- | ---: | ---: |
| Drawing operations in the whole piece | 16,801 | 11,185 |
| Tail operations | 5,688 | 72 |
| Whole-piece drawing work charged by the renderer | 25,535,459 | 24,002,451 |
| Compact tracked recipe bytes | 1,483,545 | 1,743,582 |
| Tail authoring section | 3,959 bytes of JavaScript | 6,161 bytes of compact stroke JSON |

The untracked original is 1,473,270 compact bytes. The tail's old expanded operations alone occupy 486,089 compact bytes. The new editable pose source including palette is 7,489 bytes. The drive and three station tracks take 380 compact bytes. Painting a stripe once updates both strokes. The generated pose JSON works independently of the benchmark adapter.

This saves 98.7% of tail operations, 33.4% overall and 6.0% of renderer drawing work. The compiled file grows **17.5%**. All 72 tail cels are distinct, using 721,481 cropped symbol cells. Generating the stroke also charges 1,747,195 raster work units for 15 stations and 388 bound vertices. Generation and playback have separate costs. The old generator's work is unknown.

## What changed and why

1. **Measure first (C1).** The old motion review already understands contacts and gait. Ordinary frame points needed translation removal, gaps, actual holds, extrema and signed offsets along one ordered path. Each lobe gets its own chain. Time is indexed by occurrence even when a drawing repeats.
2. **Block the silhouette and drive together (A1, B1).** Bones provide joints, stack paths describe jointed solids and cloth responds to pins and forces. For a painted swimmer, rotate sampled rest chords by a shared, delayed pressure curve. This keeps their lengths and gives the artist control of the power stroke and recovery. A rigid pass and a simultaneous bend are useful controls.
3. **Bind details and branch (A2, A3).** Paint vertices, stripes, spots and markers use the same nearest rest segment and offset. An optional filled profile clips paint to the skin. Children inherit the solved parent tip and add their own swing. Pose expansion reuses cropped symbol stamps, markers and the existing exporters. Add enough vertices along a long edge. This is a vertex binding model, with no arbitrary bitmap deformation or 3D surface rotation.
4. **Add response where useful (B2, B3).** Keep the existing passive rig tail for gravity and contacts. The active stroke borrows its fixed-step and convergence limits. It drives angular targets with configurable inertia, stiffness, damping and falloff. A pin holds and blends an individual beat over the ongoing free solution. On the eel the tip reaches its first high extreme at 1680 ms with a keyed delay, 1760 with a stiff spring and 1920 with a loose one.
5. **Review the transitions (C2, C3).** Use isolated masks for area and coverage. The review flags concentrated bends, small internal turns, abrupt steps, seam jumps and uncovered points. Turn lag pairs the closest like extrema and can be ambiguous on repeating beats. Rigid arms and deliberate squash need human judgment. The shared browser player, CLI and MCP use the same sample clock. The diagnostics give no overall naturalness grade.
6. **Assemble, then bake only if needed (D1–D3).** The existing scene player already supports separately timed assets. Phase offsets and nested points now let a moving carrier hold a house with a 24-frame pennant, 36-frame smoke and 72-frame beacon. The join repeats at 5760 ms. The example would repeat 1,818 primitive or stamp operations if every layer were copied over all 72 frames. The bake uses 360 stamps, 41 symbols, 5,968 symbol cells and 286,956 drawing work units against a conservative 439,056 estimate. Moving one chimney point shifts both smoke cycles. Every exposure is checked against the live renderer. Keep the source scene for edits. The bake preserves the placement layers and points, and flattens each asset internally.

## Unreal research integration in Pixelbolt

The six paths are optional. [Scene authoring and playback](../agent-guide.md#scene-reactions-and-motion-delivery) documents the inputs. [Game integration](../game-integration.md#footsteps-in-a-canvas-game) covers the player and editor import. The examples use Pixelbolt simulations and ordinary recipes. The only part that needs Unreal is running the optional Paper2D script in its editor.

| Question | Supported path | What the checks show |
| --- | --- | --- |
| Does a burst follow an edit? | [Reactions](../../src/reactions.js) lower a split, filtered impact or spray birth into a finite placement. | Two events at 520 ms survive independently. The unmodified body output, sparse sampling and reverse scene queries agree. Hits use separate speed and pair filters. |
| Can a player use footfalls? | [Motion delivery](../../src/clip-track.js) and the [standalone player](../../src/clip-player.js) use source-bound occurrences. | Nine moving loops have zero fitted horizontal onset drift and one pixel of vertical pivot variation. The walking hero still travels two pixels over a held exposure. The player distinguishes a seek from an advance. |
| Which cues disappear in delivery? | [Event reports](../../src/bake-events.js) accompany numbered frames on request. | Thirty rate and timing combinations agree with integer reference sampling. A 4 ms flash disappears even at 60 fps. A 100 ms cue on a 141 ms clip at 12 fps arrives in the final flush. |
| Can a fire drive smoke? | [Field routes](../../src/field-routes.js) feed a second, finite gas pass. | 107 new burning cells in 120 steps yield 14 puffs. The control replay matches every live frame. The showcase moves the outlet up five cells to clear the flame. The water fixture gives 23 matching live and offline spray births. |
| Do sockets survive import? | [Paper2D importer](../../src/pixelbolt_paper2d.py) ships with opted-in bundles. | Unreal 5.8.4 wrote and reopened 113 sprites, 22 flipbooks and 213 sockets. Per process, 666 component samples covered three pixels-per-unit settings. A read-only comparison preserves artist edits. Occupied folders cannot be updated. |
| Do placements agree across regions? | [Scatter](../../src/scatter.js) resolves logical cells before isometric draw order. | 36 grid comparisons and 32 glade seeds agree. Seed 7 gives six additions. Existing trees, shadow cells, region boundaries and raised Tiled objects are covered. |

Dense feedback between simulations, automatic frame retiming and in-place editor reimport remain outside these features. Material inputs are aligned and saved in order. Lighting, texture compression on a target device and cooked builds require separate validation.

## Verification

The comparison with Pixelbolt `326dc255` found no output changes across 65 existing cases. The 137 pinned body, fluid, powder, effect, terrain and pose examples also matched. These comparisons cover ordinary inputs with the new options off.

All 2,212 tests and 81 Studio checks passed. In Edge, the exported hero player verified the motion, atlas and sheet bytes, then drew 32 nonempty samples across a 16-pixel stride. Advancing through the stride with a root starting at (32,55) gave two footfalls at (44,53) and (52,53). Seeking back to the beginning gave none.

Run `node scripts/verify-paper2d.mjs <UnrealEditor-Cmd.exe> --render` to create a disposable project, check saved assets in a second process and compare two offscreen renders in a third. On Windows with Unreal 5.8.4, the untrimmed 32 × 36 frame and the packed 64 × 72 frame matched all 5,760 unlit RGB pixels. Two earlier trials returned a Windows access violation on exit after writing valid results. The final run passed all three stages with clean exits after changes to test cleanup. A successful report alone is insufficient. These results cover one editor version and two views of one pose.

The split recorder and scene planner moved the first glass burst from (33,46) at 200 ms to (42,47) at 240 ms after a single pane edit. All nine original splits were retained, including two on frame 13.

The [portable fan](../../showcase/organic/models.mjs) reproduces the turn on a separate upturned drawing. Tests cover connected masks, marker coverage, reflection, pinning a sprung parent, mixed child conventions and out-of-phase reversals. Chrome and Node produced the same SHA-256 over 72 consecutive raw whale tail frames, `2fb62dbf314bf920d2432074d5e5cf54560aa38528cbabbf74c41ea09eef3e84`. Independent GIF decoding confirmed the holds. The comparison was reviewed at normal and quarter speed.
