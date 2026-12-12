# Organic motion in Pixelbolt

**Proposal · 12 December 2026 · Reviewed against `1c11810`**

See [the implementation results](organic-motion-results.md) for the working controls, before-and-after measurements and remaining limitations.

Start with a whale that changes direction. On the upstroke the base of the tail should already be lifting while the tips are still finishing the downstroke. The fork should flex, the stripes should stay on the skin, and the lighthouse should stay planted on the back. Judge that moment in motion before building a general solution.

Each row has three plans. Start by testing the idea with existing formats. Add controls and review features where the experiment exposes a gap. All twelve plans describe proposed work.

| Area | 1 · Establish the baseline | 2 · Add control | 3 · Handle the hard case |
| --- | --- | --- | --- |
| 2D spline deformation | [A1 · Bend a silhouette](#a1-bend-a-silhouette) | [A2 · Bind the paint](#a2-bind-the-paint) | [A3 · Flex a forked tail](#a3-flex-a-forked-tail) |
| Secondary motion | [B1 · Drive a stroke](#b1-drive-a-stroke) | [B2 · Tune the follow-through](#b2-tune-the-follow-through) | [B3 · Direct individual beats](#b3-direct-individual-beats) |
| Motion diagnostics | [C1 · Trace relative movement](#c1-trace-relative-movement) | [C2 · Locate a hinge or pop](#c2-locate-a-hinge-or-pop) | [C3 · Compare at playback speed](#c3-compare-at-playback-speed) |
| Reusable animation | [D1 · Assemble independent loops](#d1-assemble-independent-loops) | [D2 · Attach moving assemblies](#d2-attach-moving-assemblies) | [D3 · Bake within a budget](#d3-bake-within-a-budget) |

**First trial** — Run C1 on the original, draw A1, then animate B1. Compare the original and revised silhouettes at equal timing using the existing preview. If the motion still looks hinged, revise the poses before adding paint or a solver. D1 can proceed independently. Use a second subject in each row before settling on a public format.

## What the whale exposed

The *Port of Clouds* study used a 320 × 180 recipe with 72 frames at 80 ms each. One 36-frame tail stroke is 2.88 seconds. The body floats as a group. Both flukes share one rotation and vertical scale. Along the stalk, vertical displacement grows with the square of distance from the base. Both strokes repeat the same sampled local positions.

These are **drawing coordinates before the group's translation**, in pixels with positive Y down. They come from vertices on the upper contour and one fluke tip. They measure the drawing, not the animal's anatomical centreline.

| Frame | Base Y | Early bend Y | Middle Y | Fork Y | Right tip Y |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 80 | 85 | 83 | 55 | 15 |
| 7 | 80 | 86 | 85 | 51 | 10 |
| 13 | 80 | 87 | 90 | 62 | 27 |
| 19 | 80 | 87 | 93 | 77 | 48 |
| 25 | 80 | 86 | 91 | 81 | 52 |
| 31 | 80 | 85 | 86 | 70 | 36 |
| Range over all 72 frames | 0 | 2 | 10 | 32 | 44 |

The 44-pixel sweep rules out a lack of tip travel as the obvious cause. A fixed root also makes sense for an attachment. The useful question is where the bend happens and whether the tips keep moving when the base reverses. A rigid paddle can trace a large arc too.

The renderer counted **16,801 operations**, including **5,688** for the tail, against a 20,000-operation budget. That is an authoring and expansion cost. It does not establish a runtime speed problem. The study is local. For a reproducible test, use a small tracked drawing with the same timing and named points. Tests must run without the study files.

### A small control drawing

Use a 160 × 128 canvas. Draw a tapered stalk through `[16,76]`, `[38,81]`, `[58,84]`, `[76,78]` and `[90,62]` with widths of 16, 15, 12, 9 and 7 pixels. Add two flukes ending at `[54,34]` and `[130,26]`. Mark the base, each station, the fork and both tips. Give the body a separate reference point. These are suggested test coordinates, distinct from the measured contour above.

Keep three versions of the drawing. Translate the first as one piece, rotate the second rigidly around the base, then direct a travelling bend in the third. The first should have zero relative movement. The second should have tip travel but constant joint angles. Only the third should show a bend travelling between joints. Reuse this control across A, B and C.

## A · 2D spline deformation

### A1 Bend a silhouette

**Question.** Can a continuous bend keep a thick tail attached through a reversal?

1. Draw a cropped, unshaded tail with five points from root to fork, a width at each point and a fixed attachment to a small body patch. Keep the crop inside the 256-pixel pose limit. Place it back into the larger scene by its anchor.
2. In a study script, interpolate a smooth curve through the points. Sample at fixed intervals along its length, offset both edges across the tangent and round once at the pixel boundary. Emit ordinary polygons. Reuse [craft geometry](../../src/craft.js) and compare with the same points joined as rigid bones.
3. Draw straight, curled and S-shaped poses plus a reversal. Reject coincident points with the offending index. Mark self-intersections for review before filling them.

**Done when** the root does not wander, the body join stays filled and the silhouette has no gap or spike at either extreme. Repeat with a thin eel to expose rounding errors. Keep the simpler bone chain if it gives an equally good result.

### A2 Bind the paint

**Needs A1.** Make one drawing survive a change of curvature. Start with a stripe, an asymmetric patch, a one-pixel highlight and a named attachment.

1. Give each polygon vertex and marker a distance along the resting curve and a signed offset across it. Resolve ties in path order. Use the same sampled curve for both edges, details and points.
2. Prototype this as an optional pose part in [authoring](../../src/authoring.js). Keep the rest drawing editable. Compile the deformed result into ordinary, cropped palette symbols and stamps. Preserve pose and layer names for inspection.
3. Test an unbent rest pose, a mirror, a tight bend and a return to rest. Cover polygon paint first. Arbitrary bitmap warping can wait until there is a separate example that needs it.

**Done when** the rest pose reproduces the authored paint, no highlight escapes the silhouette, the patch stays on its original side and one stripe edit reaches every pose without editing generated frames.

### A3 Flex a forked tail

**Needs A2.** Allow the left and right lobes to turn and flex separately while sharing the fork.

1. Take the parent tip position and tangent as each child's local origin and orientation. Use [jointed stack paths](../../src/stack-paths.js) as a reference for attachment semantics. Keep 2D drawing order explicit.
2. Give each lobe its own bend keys. Define which surface owns the join and draw the exterior outline once. Reject cyclic references and bound total path samples before drawing.
3. Exercise unequal lobes, a near overlap and the two stroke reversals. Try a split ribbon with the same mechanism.

**Done when** either tip can lag while the other leads, there is no hole or doubled outline at the fork and a change to a child leaves its parent and sibling coordinates intact.

## B · Secondary motion

### B1 Drive a stroke

**Independent of A2 and A3.** Use the existing pose tools to separate the animal's active stroke from the motion that follows it.

1. Author a short chain with a fixed root position. Key the early links through lift, push, recovery and reversal. Hold the last link back briefly on the turn. Start with explicit poses and the existing [tail spring](../../src/motions.js) as separate comparisons.
2. Run the same keys through A1 when available. Keep canvas, tip reach, frame count and timing matched so the effect of geometry is visible.
3. Compare in silhouette with the body fixed, then with the float restored. Look at both reversals at normal speed and isolate the pair of frames where the fork changes direction.

**Done when** the base changes angle while the tip is still finishing the prior stroke, the motion reads at game size and the back remains steady beneath the lighthouse. Record which version read better and where. Keep the winning manual poses as a control.

### B2 Tune the follow-through

**Needs B1.** Extend the damped chain in `followTails` only if reproducing the manual timing requires repeated pose edits.

1. Let a keyed angle drive the start of a chain. Give the remaining links optional stiffness and damping controls with a root-to-tip falloff. Reuse the existing time units, fixed substeps, body avoidance and loop settling.
2. Keep the existing `follow` behaviour for old rigs. Define how a pinned joint passes its movement to children. Constrain the solver's work and report failure to settle against the specific chain.
3. Compare a stiff paddle, a compliant tail and a loose streamer under the same root motion. Vary one control at a time. Measure delay at the turn and residual motion after a stop.

**Done when** stronger damping reduces rebound in a step test, the loose tip trails the stiff tip, a held rest stays still and the loop closes in position and direction. Review existing fox and figure cases for regressions.

### B3 Direct individual beats

**Needs B2.** Keep deliberate acting possible when a spring supplies the in-betweens.

1. Key one stronger push and one slower recovery across the 72-frame loop. Add a local override for a tip or link with an explicit blend interval. Resolve the base keys, override and child response in a documented order.
2. Define how a held pose, a repeated pose name and a transition across the loop boundary behave. Address overrides by playback occurrence when two uses of the same pose need different motion.
3. Test a pinned tip releasing into a free swing, an even mechanical cycle and the whale's two different beats. Preserve intentional repetition. Avoid adding random variation.

**Done when** the edited beat reaches the keyed pose, the release has no one-frame jump, the other beat stays under author control and repeated compiles produce the same frames.

## C · Motion diagnostics

### C1 Trace relative movement

**Start here.** Trace ordinary frame points in a study script first. Once the comparison proves useful, extend the [motion arc view](../../src/motion.js) to follow an ordered selection of named frame points or pose markers.

1. Trace the body, root, middle, fork and both tips in playback order. Subtract the body position for the relative view. Label it as translation removal. A rotating reference would need a second point.
2. Return a compact row per point with travel range and times of extremes. Show the trails on one isolated silhouette. Use actual durations, respect direction and holds, and mark missing samples as gaps.
3. Test a rigid body translation, an articulated tail, unequal durations and a ping-pong animation. On the whale, compare the five Y ranges with the table above.

**Done when** a translated still has zero relative travel, changing the float leaves the relative curves unchanged and the review identifies the relevant frames without a long coordinate dump.

### C2 Locate a hinge or pop

**Needs C1.** Explain which pair of poses deserves a closer look.

1. Measure changes in direction between adjacent centreline segments, reversal delay between neighbours and velocity using elapsed time. For a looping animation include the final-to-first transition. Skip undefined directions on zero-length segments.
2. In an isolated part mask, measure visible area and check joint coverage. Label occluded or cropped samples. A whole opaque scene always fills the frame and cannot measure changes in the whale's area.
3. Seed three known faults in a test drawing — a rigid hinge, a one-frame width jump and a bad seam. Include a deliberately rigid arm, a held frame and an intentional squash as controls.

**Done when** each fault points to the affected link or layer and frame pair, with a small comparison image. Keep these findings advisory. A numeric score cannot establish whether a movement feels alive.

### C3 Compare at playback speed

**Uses C1 and C2 when available.** Put two revisions on one clock in [Studio](../../studio/) and expose the same selection to the CLI and MCP inspection paths.

1. Show A and B at native scale with the same crop, layer selection and background. Start at authored speed. Add quarter speed, onion skins and stepping through the seam.
2. Use elapsed milliseconds for equal-duration clips. For different lengths, label any normalized phase comparison explicitly. Preserve each revision's actual frame holds in real-time mode.
3. For an agent, return the two short loops, selected reversal frames and a concise difference report. Compare a single change at a time, first the curve, then the spring, then the paint.

**Done when** stepping from either view keeps both clocks aligned, a held pose stays visible for its authored duration and a reviewer can identify when the fork leads or follows the base. Record actual playback observations separately from still-frame checks.

## D · Reusable animation

### D1 Assemble independent loops

**Independent of A–C.** Establish the cost of authoring with existing [scene instances](../../src/scene.js), named points, symbols and stamps.

1. Split a small demonstration into a carrier, a static village, a 24-frame pennant, 36-frame smoke and a 72-frame beacon. Put the chimney and mast points on the carrier so each placement needs just one attachment.
2. Keep sources separate and share the same 80 ms tick. The pennant plays three times and the smoke twice over 5.76 seconds. Crop assets to their bounds and count the sum of all asset frame areas against the scene limit.
3. Compare this with one expanded recipe. Record source bytes, repeated artwork, operation count, charged drawing pixels and the edits needed to move one chimney. Keep scene and recipe budgets separate.

**Done when** one smoke edit changes both repeats, all loops return together and the chimney and mast stay attached. If the scene handles the intended use, ship the example and reserve D2 and D3 for demonstrated gaps.

### D2 Attach moving assemblies

**Needs D1.** Today's scene attachment target cannot itself be attached. Allow a carrier to own a village which owns a moving chimney which emits smoke.

1. Resolve parent dependencies in a bounded, deterministic order while preserving the original paint order. Reject cycles with the full reference path. Resolve a missing parent point by hiding the dependent branch for that sample.
2. Define how anchor, scale, lift and a local offset combine. Apply each transform once. Give instances an optional playback offset so two lanterns can share a clip without swinging in unison.
3. Test a parent listed after its child, an absent point, a mirrored source frame, a paused parent and two instances sharing one asset. Exercise nested attachments in preview and exported scene playback.

**Done when** moving one parent moves its descendants exactly once, changing one lantern's phase leaves its sibling alone and a bad graph fails before rendering.

### D3 Bake within a budget

**Needs D1. Add D2 cases once available.** Provide an explicit way to turn a composition into a normal editable recipe for consumers that require one.

1. Estimate output frame area, operations and drawing work before expansion. Use a bounded duration chosen by the author. Preserve time boundaries and report unsupported scene features before writing.
2. Intern identical cropped palette grids as symbols. Emit stamps for repeated drawings, preserve names and points, and keep component sources for later edits. Start with unlit integer placements. Do not silently flatten lighting or alter transparency.
3. Compare every sampled frame and duration with scene playback. For the whale's tail alone, test whether 36 cropped drawings can serve 72 placements. Count symbol bytes and drawing work alongside operations, since a large grid can be expensive even as one stamp.

**Done when** the test composition renders with fewer repeated operations, original pixels and timing survive, and a deliberately oversized request identifies the costly component without leaving partial files. Keep the current resource limits.

## Verification for implementation

| Changes | Evidence to collect |
| --- | --- |
| A and B | Pose geometry, figure and motion tests. Inspect changed golden frames, the joint at maximum bend and both reversals. Check the same inputs in Node and a browser. |
| C | Motion and inspection tests, CLI and MCP option agreement, compact replies and the Studio browser walk. Validate the planted faults and the intentional controls. |
| D | Scene attachment, timing, asset resolution and export tests. Compare playback and atlas frames with an independent reader. Exercise real engine readers when their formats are affected. |
| All public additions | Keep runtime validation, generated schemas, help and examples aligned. Preserve the dependency-free runtime, deterministic maths and bounded work. Follow the [project checks](../../AGENTS.md) and run the full suite for functional changes. |

The first decision is whether the hand-directed stroke reads better than the original at the same speed. If it does, use that drawing and timing as the target for automation. If it does not, the next experiment is another set of poses.
