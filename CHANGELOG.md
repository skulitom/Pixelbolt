# Changelog

Releases before 0.9.0 are described on [GitHub Releases](https://github.com/skulitom/Pixelbolt/releases).

## Unreleased

- The browser playground, the fluid toy and the Character Studio load 0.28.0. A link that names an earlier version still opens on it.

## 0.28.0 (2027-01-01)

`node bin/draw.mjs` below is the drawing launcher in a checkout. After `npm install pixelbolt` it is `node node_modules/pixelbolt/bin/draw.mjs`. `pixelbolt skill install --draw` copies the same tool into a skill folder, where `node "<skill-folder>/run.mjs"` takes the same arguments.

- Preloading now saves the recipes for effect palettes. Use `--recolor` on an installed effect to change its colours without simulating it again.

- Use a preloaded clip for transparent exports and stamps. Installation prepares a second version only for presets with a backdrop to remove. Both versions retain the original colours of foreground details.

- Fit a preset inside a smaller grid with `--fit 32` or request an exact canvas with `--fit 32x24`. One scale applies to every pose, including its attachment points.

- A GIF or APNG script can take a preset as its clock. Draw the current pose with `p.stamp(x,y,p.frame)`. A list of delays sets the output count and the clip keeps its playback mode by default.

- Attach props to a moving subject with the bounds returned by `stamp`. Both text and RGBA images report the centre and edges they paint inside the canvas.

- Rotate a path around a fixed centre with `rotate(cx,cy,degrees)(...xy)`. The animation examples use canvas coordinates. Use `turn` for offsets from the pivot.

- Use `node bin/draw.mjs --help stamp` or the offline launcher to add motion and details to a preset. The example creates a floating pickup.

- The offline drawing kit includes the same clip examples as the checkout. The starter shows a complete preset command and the preset help lists the switches in three lines.

- Mirror a preset with `--flip-x` or `flipX: true` and keep attachment points aligned. Change an effect palette in the same drawing command with `--recolor`.

- Drawing searches flag opaque clips. Use `--transparent` or `preset(name, {transparent:true})` to leave out declared backgrounds while keeping the foreground colours. Full preset listings include `opaque` for clips with no transparency.

- Choose how a preset plays with `--once`, `--loop` or `--ping-pong`. Set delays with `--ms` and enlarge the GIF with `--scale`. Game PNGs and landmarks stay at their native resolution.

- Ask for a projectile by direction with `--find fireball right` or `--find ice projectile down-left`. The drawing launcher also accepts directions in place of these clip names.

- Find a playable clip or list choices with `node bin/draw.mjs --find walking fox`. Both offline drawing kits have the same search. The preloaded kit can search even if the original examples move.

- Save a single `.apng` from a script or a preset clip. It keeps native pixels, partial transparency, loop mode and millisecond timing.

- Look up one clip by subject and action, even with size, frame count or rate in the search. The brief reply gives its native size and timing.

- Export one preset clip from either drawing launcher. A native atlas retains anchors and points. A PNG picks a representative pose. For a shorter set of poses in the same time, add `--keyframes` and the count to a GIF or atlas command.

- Draw simple PNGs from shapes in one command. Run `node bin/draw.mjs --help glyph` for the arguments, also available through the offline drawing skill.

- Keep a silhouette solid with `seal(ink,draw)`. The outline fills trapped gaps. Use `cut` afterwards to open a window.

- Use `node bin/draw.mjs --help icon` for a short transparent PNG example and the brushes for cutouts and symmetry. The offline launcher understands `--help icon` too.

- In drawing scripts, `dot` can place several pixels of one colour at once. Give x,y pairs after the ink.

- The drawing launcher’s PNG example lists rounded corners and rims. Its GIF and sheet examples show the rotation helper.

- Add a lit frame around a group in a drawing script with `rim('gold',draw)`. Two outer bands follow the silhouette, leaving even a one-pixel mark visible.

- Brief preset search recognizes file names and motion words such as “running fox GIF”. It keeps a subject separate from its movement, so “frog walk” points to drawing help even when other characters have walk clips.

- `box` takes an optional corner radius. A single call draws a shaded rounded panel, pill or pocket, keeping its full lighting when partly off screen.

- Frame-sized PNG drawings can use the same lossless palette as sprite sheets when it produces a smaller file. Palette lookup now runs once per colour run and preserves all four channels, including RGB in fully transparent pixels.

- Rotate a path around a pivot in a [drawing script](docs/agent-craft.md#drawing-tools). Use `const at=turn(x,y,degrees)` and pass `...at(0,0,8,0)` to a line or `...at(8)` to the detail at its tip.

- [Run a drawing script](docs/agent-craft.md#local-drawing-scripts) from any folder. The checkout launcher and the offline drawing skill take a local JavaScript file that exports the drawing arguments as one array. Both give runnable examples for PNGs, GIFs and game sheets.

- [Draw by filename](docs/agent-craft.md#drawing-by-filename). The default import from `pixelbolt/draw` sends a PNG, GIF or `.atlas.json` path to the corresponding writer, tries to leave a one-pixel margin and reports adjustments or repeated poses. The named writers keep their defaults.

- Skip loading the preset compilers for a name search or a listing with verified measurements. Edited examples still get measured.

- `help draw` shows the eye and orb brushes. The GIF and sheet scripts include timed motion and stars. Call `printNotes(result)` for one line per adjustment and silence on a clean export.

- In a [drawing script](docs/agent-craft.md#drawing-tools), `tween(0,24)` moves by time even if poses have different durations. For a single play the move ends on the last pose. For a loop it ends at the wrap.

- In [drawing scripts](docs/agent-craft.md#drawing-tools) use `eye('blue',9,8,2,3)` for an iris with a reflection and `eye('blue',9,8,2,0)` to blink. Use `orb('ice',9,8,4)` for glass.

- Add `--brief` to `gif` and `gif-frames` to keep paths, playback, notes and warnings in a short reply. GIF exports skip preparing review pixels unless you ask for a contact sheet.

- Find a specific animation with `pixelbolt presets --find "fox run" --brief`. Read its exact clip name, frame count, playback and total milliseconds in one reply. The full catalog now includes every firing direction of the isometric cannon.

- Drawing scripts fill opaque rows at once and copy solid brush marks directly. Translucent paint, arcs and soft glows keep their per-pixel coverage.

- Use `layer(...orbit(2,1),'navy0',draw)` to float a drawing around an ellipse. Orbit follows the clip clock and starts again on each animation.

- Use `star('gold',12,12,8)` for a faceted star, or give four tips and zero inner radius for a thin glint.

- Shade dark and light fabrics with `coal` and `snow`. Their outer swatches `coal0` and `snow6` give solid black and white.

- Ask for `distinct:true` when drawing a GIF, sheet or sprite to flag repeated poses within each clip. Check the returned notes for frame numbers.

- For a jump or free-floating loop that overshoots the canvas, try [`contain:1`](docs/agent-craft.md#drawing-tools). If a shared fit fails, Pixelbolt can fit poses separately. Check the returned notes for changes to alignment.

- Start from a runnable drawing with `pixelbolt help draw png`. Choose `gif`, `sheet`, `walk` or `game` for animation. MCP `pixel_help` returns the same script with topic `draw` and the format as `name`.

- Plant feet against a scrolling ground with `step` and `travel` in drawing scripts. Add a timed bob with `wave`. Try [the eight-pose walk](docs/agent-craft.md#footsteps).

- [Draw in a rotated frame](docs/agent-craft.md#drawing-tools) with signed distances in `polar(x,y,distance,degrees)`. Negative values go backwards along the same line.

- The offline drawing skill now runs scripts with `node "<skill-folder>/run.mjs" draw.mjs`. Its examples export an array of drawing arguments or a function that receives the brushes. Older scripts that import the engine themselves still work with the folder argument. Try a tilted gold coin in the [one-file example](docs/agent-craft.md#still).

- Tilt a lit oval for a wing, leaf or lens with `oval('leaf',9,16,6,3,40)`. The last argument is a clockwise angle in degrees.

- For repeated [offline drawing](docs/agent-guide.md#skill-installation-options), add `--preload` to `skill install --draw`. It renders the shipped clips at installation so later scripts can read their native pixels and timing directly.

- For a [preset stamp](docs/agent-craft.md#drawing-with-a-preset), try `keyframes:1` for a highlight or `keyframes:4` for a short sequence of representative poses lasting the original time. The existing `frames` option still samples at even steps.

- Draw [curved strokes](docs/agent-craft.md#drawing-tools) with `curve` in `pixelbolt/draw`. Try `curve('gold',[5,1],3,11,6,1,15,8)` for a lit taper. One or two controls steer the bend.

- Use [palette names](docs/agent-craft.md#ink) directly on shapes and strokes in drawing scripts. Try `oval('gold',8,8,5)` for a lit disk, `gold0` for a dark edge or `gold6` for a highlight. Gold, copper and steel catch a narrow highlight on shaded brushes. Existing ink names and three-key ramps keep their meaning.

- Draw [just the game images](docs/agent-craft.md#brushes) with `sheet` from `pixelbolt/draw`. It writes a compact timed JSON atlas, a PNG sheet, native frame PNGs and GIFs. Each PNG uses an exact palette only when smaller. Use `sprite` for the full bundle with players and engine files.

- Try `fit:1` for a [drawing](docs/agent-craft.md#drawing-tools) that just misses a clear border. After trying a shift it can remove up to two one-pixel seams per axis. The same path must have a duplicate neighbour across every pose. The existing `margin` option still only translates.

- Get the drawing calls, animation clock and palette names in one short example with `help craft Brushes`. The offline drawing skill opens with the same drawing in its own form.

- Drawing a single PNG or GIF in Node now skips loading the game exporters, recipe renderer and compilers.

- Write [one GIF](docs/agent-craft.md#gif) directly from a drawing script, with the same timing, palette and transparency handling as a packed clip.

- `--force` no longer deletes a file the command was given. `pack` of an earlier export's own `frames/` folder over that export, after some frames were taken out, removed the rest as leftovers, and with them a picture drawn again at another size. `render --from-png` could remove its PNG the same way. Both are refused now, and nothing changes. `pack` also no longer writes over a PNG that it left out because the frames are in folders below it.

- Install the short offline drawing skill with `skill install --draw`. It brings this version of the engine and its presets in a separate `pixelbolt-draw/` folder.

- Name one to seven shades of a [drawing palette](docs/agent-craft.md#ink) with `ink('brh','gold')` or choose a few with dots. The palettes are also listed by `help craft Ink`.

- Draw a scrolling path using the foot contacts of a walking preset. The script gets signed travel for supported loops, final anchor and marker positions where available, and elapsed milliseconds as the fourth `sprite` callback argument.

- If a drawing cannot fit the requested margin, `notes` now names the poses, edges and pixel shortfalls. See [Drawing tools](docs/agent-craft.md#drawing-tools).

- [Draw with a preset](docs/agent-craft.md#drawing-with-a-preset) using `preset` from `pixelbolt/draw` and `stamp(x,y,image)`. Reuse a clip’s timing or sample it by the millisecond. Drawing calls now return a `notes` array even when empty.

- In `pixelbolt/draw`, use three ink keys like `'krh'` for shadow, midtone and light on shapes and lines. Named colours take priority. With no offset, `layer('k',draw)` is enough.

- Save one native PNG from a drawing with `still` from `pixelbolt/draw`. See `help craft Still` for an example.
- Node drawing now processes the painted area of each group and its outline. Small layers on large canvases and cropped shaded shapes take less work.
- Use `arc` for clean rings and highlights and `polar` to place orbiting details in `pixelbolt/draw`. Both take degrees clockwise from the right.
- `help craft Sketch` shows a small runnable example of drawing and exporting a blinking sprite. For the same example over MCP use `pixel_help` with topic `craft` and name `Sketch`.

- In `pixelbolt/draw`, `clip(fn)` confines paint to a shape and `cut(fn)` can carve a gap in it. Both operate on the current layer before its outline.

- `pixel_help {"brief":true}` returns a runnable recipe with a two-frame blink. The standalone skill explains how to install the drawing package next to the script.

- `line` in `pixelbolt/draw` now accepts [shadow, midtone, light] for shading a whole stroke, including bends and tapers. The four-pose [drawing example](docs/agent-craft.md#drawing-in-node) uses one shaded line and a face stamp.

- `mcp --brief` sends a smaller tool list with every top-level option. Use `pixel_help` with `{"tool":"pixel_render","name":"gif"}` for the GIF settings or leave off `name` for the full definition. Independently, `pixel_render` takes `brief: true` for a shorter reply and a smaller review image.

- `pixelbolt/draw` can leave a clear margin around a moving sprite. Pass `{margin:1}` to shift all frames together by the minimum needed. Read `notes` for the result. The exported README explains how to preserve faint colours on import into Godot 4 when the sheet has those pixels.

- `presets --brief` lists names by kind without measuring them. With `--find` it returns up to four matches. Use `brief: true` with the `presets` topic in MCP.
- `pixelbolt/draw` accepts a line width per point, multiple contour bands and a mirrored group. `ink('kr','22182e eb6353')` names stamp colours in order. The [skill](skills/pixelbolt-pixel-art/SKILL.md) now includes a runnable example. Read [Drawing tools](docs/agent-craft.md#drawing-tools) for the details.
- `pack --brief` and `render --brief` omit the routine project summary and file list while keeping the delivery paths, notes, warnings and checks. Use `pack --gif-dither` or `{dither: true}` in a drawing script to show a soft glow as a pattern of solid pixels in a transparent GIF. PNGs keep their partial alpha.
- [Drawing in Node](docs/agent-craft.md#drawing-in-node) shows how to use `pixelbolt/draw` to draw and export timed sprites in one script. Stamps, moving outlines, shaded shapes and glows work at native resolution. Both the script and `pack --look` can save a separate review sheet.
- A preset render now accepts a frame count and an effect colour theme, in the CLI and over MCP. The [campfire](showcase/fluid/campfire.gif) has a brighter core, flickering side flames and lit log ends. The 32×32 crop keeps the main flame in every pose. Recompiling this preset changes the art. Existing compiled recipes keep their pixels.
- The pixel art skill now gives the drawing, timing and packing steps on one page. An agent with a shell can go straight from its own script to game files. The longer craft checklists are available on demand.
- `pack` and `pixelbolt/draw` keep the colours of each GIF frame that fits its own table. Only overfull frames use close colours. Some GIFs are larger because more frames carry their own tables. The sheet and frame PNGs retain all colours.
- `pack` now reports changes to GIF transparency and timing. A glow over a GIF background that produces more than 256 colours gets a reduced palette after blending. Previously the GIF could be missing from the finished folder.
- The drawing guide (`help craft "Drawing freely"`) ends in one more pass over a finished picture: its three weakest parts are drawn again from nothing. People preferred three of four pictures after it, and none before. For characters it asks for posed silhouettes and drawn movement; three of four looked more professional that way.
- `pack` numbers eleven frames or more `walk-00`, `walk-01`, so they list in order. In 0.27.0 they were `walk-0`, `walk-1`: a game that names the frames of a packed animation of eleven or more follows the new names once it is packed again.

## 0.27.0 (2026-12-25)

- `pack` writes a GIF of frames with more than 256 colours too, in close colours shared by every frame, and says so. The sheet and frames keep every colour.
- `pixelbolt pack <folder>` turns finished PNG frames, drawn by any script or editor, into game files: sheet, atlas, single frames, Godot files and a GIF of each animation. The sheet and frames keep every visible pixel as it was; a GIF has no half-transparent pixels. Frames are grouped by name (`walk_00.png`, `walk_01.png`) or by folder, and `--timing` gives each its milliseconds. A long or richly coloured scene packs too, up to 16,777,216 pixels of frames.
- The skill, `help` and a preset search that finds nothing now send an agent that can run a script to draw characters, pictures, icons, tiles, scenes and new effects in its own code and pack the frames (`help craft "Drawing freely"`). In blind comparisons, art made this way was preferred to art made as recipes. Presets and simulations stay as quick, ready-made effects, and recipes for the MCP tools alone and for editable art.

### Characters in motion

- An idle can live: `dip` sinks the body onto its knees with the head a beat behind, `sway` swings the arms late, and `blink` draws another part for one frame. `act` adds a gesture after the breathing: up to sixteen poses, each with its own time, that turn, move or swap parts of the rest pose.
- In an idle, a staff, a broom or a halberd that stands on the ground stays there while the hand gives along it. It used to bob with the body and dip below the feet. An `act` may still lift it.
- A `walk` plants a cane, staff, broom or halberd that stands on the ground in the rest pose, in an arm left out of `rig.arms`: it lands with the opposite foot, stays put while the body passes over it and is lifted forward again, and the elbow follows. It used to bob with the hand and dip through the ground.
- An arm that carries something (a lantern, a bow, a shield) gives a little under each step of a `walk`, and the wrist keeps the thing nearly level. It used to ride the body as if glued on. An arm that ends in a bare hand stays as posed.
- `sway` on a walk, trot or run swings what is in `rig.tail` once a step, its far end trailing. Springs alone moved a cape by about three degrees in a steady walk.
- Walks and runs of every two-legged rig seen from the side now take equal steps. A far leg drawn a few pixels beside the near one, or a rest pose with the feet apart, used to give one long step and one short, a limp, with a deeper dip on one of them. Recompiled walks of such figures change; front views, `swapDepth` and rigs with more than two legs do not.
- A walk's body rises over the poses from its lowest to its highest. With long steps it popped up two pixels in one frame.
- Legs drawn with their knees pointing back keep them so in every motion template. A bird, a faun or a mech used to walk on knees that had flipped forward.
- `pixel_compile` with `metadata: true` also returns `motionPoses`, the poses a source's motion templates made, to change one by one. The CLI has them in `compile --expand`.

### Recipes and scenes

- New operation `reflect`: what stands above a waterline mirrored in the water below it, in palette colours, broken into strokes on ripples that grow towards the viewer; `phase` moves it in a loop without a seam, `line` follows a slanted hull, `own` mirrors one layer alone, `smear` draws lights out as on a wet street, and `streaks` brings each light down as its own stack of dashes, with dark road between.
- New operation `panel`: a symbol laid at any size as a 9-slice, so a frame, a button or a bar is drawn once, small. New still `rpg-interface` (panel, slots, buttons with their states, bars) to start an interface from.
- New still `tiny-dungeon`: heroes, monsters, things and tiles at 16×16, found by "16x16", "roguelike" and "dungeon", with advice for drawing that small. The preview of a render keeps the `columns` asked for, and a set of sprites and solid tiles is told how to pass `expect.transparent`.
- A frame's `tile` takes a `mask` (and `mode`): tiles drawn by hand join a Godot terrain and a Tiled Wang set, which only tiles drawn with `autotile` did.
- `shade` takes any outline (`points`), lays coloured light (`onto`, a key on the light's ramp) without greying what it falls on, and in a layer reaches the layers under it (`below`).
- An autotile's seam warnings end with the pixels that mend every broken edge at once. Fixing them join by join took several compiles and could go round in a circle at an inner corner.
- A scene that fills its canvas, and a frame that none of the recipe's animations plays, no longer warn of shapes cut by the edge. `clipping` still lists them, and `validate` names three of the places and counts the rest.
- The error that stops a drawing over its work budget says where it stopped and which operations took the most.
- The capital V of the built-in font comes to a point; in a word such as INVENTORY it read as a U.

### Effects

- The new effect shape `blast` draws a whole explosion in one layer: puffs that swell, fly outward, cool each at its own time from white through fire to smoke and are eaten away. Other colours make it magic or poison, and `cool: 0` a cloud of dust. `fire-explosion` is built on it; it was one flat ball that turned to a grey lump. Its smoke swells, rises and is lit as one cloud.
- Its puffs each cool at a rate of their own, so smoke and fire mix, and the smoke thins as one cloud instead of ending as separate lumps.
- An effect may have 32 shape layers (it was 16).
- A spell can be shown in its scene: `shine` in a particle effect takes `floor`, the sprite that is the ground, which gets a warm pool of light under whatever shines, and `far`, sprites too distant to be lit, such as a sky. The craft guide says how to stage a spell with a caster and a target beside the bare file for the game.
- `shine.light` in a particle effect lights a figure drawn in it by a spell's colour: `"shine": { "keys": { "W": 1 }, "reach": 34, "light": "L" }`. Each of the figure's own colours brightens and leans toward the light on the side it comes from, outlines stay dark, and wood, gold and skin keep their hue under a cold light. `--recolor` keeps a lit figure in its own colours under the new light.
- `--beside shipped` puts an effect beside the shipped one that shares a word of its name first. A healing burst round a hero was put beside two fires, for the hero's colours.
- A picture, a character, a scene that fills its canvas and a drawing that mostly keeps still are no longer sent to be compared with shipped effects. A breathing dragon used to be compared with a torch.

### Replies and help

- `pixel_inspect` takes `columns` (CLI `inspect --columns`), so each walk of a sheet can stand on a row of its own.
- `inspect --frame NAME` works like `--frames NAME`.
- `help guide`, `workflow` or `craft` with what is to be drawn (icon, portrait, bird, boss, building, vehicle, landscape and the like) opens with the section that says how and the presets to start from, where it gave an error or a paragraph on something else.
- `help` with a word that stands in one heading (`layers` in "Frames and layers") gives that section, and among paragraphs the one that explains the word comes first.
- The preview in a render reply lays a set of stills out in the recipe's own `sheet.columns`.
- `expect.loop` takes an answer per animation, `{"idle": true, "jump": false}`, as `expect.frames` does, and when one answer fits only some animations the fix shows how to ask for each.
- `expect.transparent` passes a set of solid tiles and animated sprites, and a GIF with a `background` over transparent sprites; the reply names them.
- The note on uneven movement says that breath, a spark or a weapon reaching out for a moment may stay as it is.

### Video frames

- `sequence` no longer drops poses from a clip timed to its video frames. Durations are whole milliseconds, so one pose a frame at 30 fps is written 33, 34, 33, and a pose due at 66.67 ms but written as 67 missed its frame: 20 poses of 60 were never shown. A video frame now shows the pose that is active at its start to the whole millisecond, so every pose is shown once however the times were rounded, at every rate. `validate --fps`, event files, contact tracks, scenes and scene GIFs read the clock the same way. Clips whose times fall between video frames can differ by a frame from before; at rates whose frames are whole milliseconds, such as 25 and 50 fps, nothing changes.
- A loop that runs a fraction of a millisecond past its last video frame, such as five frames in 167 ms at 30 fps, is written as those five frames and counts as closing. It used to get a sixth.

- The playground, the fluid toy and Character Studio load 0.26.0 by default. Links that name an earlier version still open on it.

## 0.26.0 (2026-12-18)

### Fixes and warnings

- A `build` entry's `aseprite` drawing (without a `layers` option) now looks like the render when the recipe's frames have `pixels` corrections. The renderer applies corrections last, at their exact colour, but the file kept them in the bottom Base layer under the named layers, so a correction on a layer's ink showed the ink: a red layer corrected to blue stayed red, and an erased pixel came back. A top Pixels layer now holds the render's pixel wherever the layers below would show another, and where that pixel is not opaque the layers below are erased there, so the file flattens to the render. Recipes without named layers or without `pixels` corrections write the same file as before.
- `compile` warns when a looping fluid effect's warm-up ends while its plume is still rising, so the loop grows and snaps back where it repeats. The warning names the `warmup` field, the rise in pixels per cycle and a warm-up to try, or what to lower when the source's work allows no longer one; `--metadata` keeps it under the effect's `warnings`. Recipes, frames and figures are unchanged, and no shipped preset warns.
- `import --pixelize --colors palette.json` refuses an `--out` or `--metadata` that names the palette file it read, even with `--force`, as it already did for the picture, the atlas and the cutout. It used to write over the palette.

## 0.25.0 (2026-12-14)

### Editing animation from a PNG

- Reopen a sprite sheet with an embedded recipe, change the duration of a frame by name and export a new editable PNG and GIF. The render reply reports the changed timings, whether the pixels stayed identical and whether the encoded GIF preserves the requested delays and loop. Keep the original simulation source to change how the frames are generated.
- `pixelbolt --help` gives a short overview with a timing edit. `pixelbolt help` retains the full reference. The same edit and verification are available through `pixel_render`.

### Motion and materials

- Inspect animated layer overlaps, trace motion and review changes in Studio. Bending strokes and fractional placement keep details visible between poses.
- Painted layers can generate normals and respond to light, contact, heat and moving water. Effects can react to simulation fields and terrain.
- Rendering has changed for some recipes. Review regenerated sheets and animations when updating a pinned build. The generated sword swing example now includes rotation metadata.

### New effects built from the shipped ones

- Nine effects a game needs every day join the presets and the studio's Effects lab: `dust-puff` (two puffs kicked out along the ground as a jump lands; 64 × 24, 12 frames), `lava-bubble` (a dome that swells on a surface, pops and throws drops; 48 × 40, 16 frames), `ice-shatter` (a block that cracks and bursts into shards that land; 64 × 64, 16 frames), `toxic-pool` (a bubbling pool with rising vapour; 64 × 48, a loop of 16 frames), `level-up` (a column of light, a ring and rising stars, with back and front animations to draw round the hero; 64 × 96, 20 frames), `stun-stars` (three stars circling a ring over a head; 48 × 32, a loop of 12), `ground-slam` (cracks that open, rocks that fly and land, and dust rolling out from a blow; 96 × 56, 15 frames), `rain-splash` (drops landing in a puddle with crowns and ripples; 64 × 32, a loop of 20) and `regen-aura` (a pulsing glow on the ground and rising plus signs; 48 × 58, a loop of 16). Each compiles in another element's colours with `--recolor`.
- `pixelbolt inspect <recipe.json> --beside shipped --out <look.png>` (MCP `beside: ["shipped"]`) draws a recipe above the two shipped effects nearest it in colour, canvas shape and how it plays, and `--beside dust-puff,ice-spells:impact` takes shipped presets by name, whole or one animation of a set: a new effect seen beside the shipped ones of its kind, in one image. Different animations compared this way are drawn at one scale: every frame of the first, in lines, above one row each of the others, spread evenly over what each plays, where a sheet of every frame at its own best scale drew a long effect on a large canvas far smaller than the short one it was put beside. The reply gives each one's `canvas`, `draws` (the pixels its fullest frame draws), `thickest` (the side of its largest filled square) and `loose` (the share of it that is bits of 6 pixels or fewer), says under `weak` when the first is plainly the small, thin or scattered one (half or less of what the least of the others draws, half or less as thick, or twice the loose bits), under `edges` where it draws along the canvas's top, left or right edge, and under `look` what to mark them for. Variants of one drawing are drawn whole, as before. An effect compiled for drawing round a character shows what plays, not its back and front halves as well, and `--native` no longer refuses `--beside`: it adds the first recipe's own cells at 1×.
- That comparison is drawn on a dark ground unless a `--background` is asked for, where the grey checker of other looks showed a dark effect as well as a light one: clouds of dark ink that read well on grey were the rows judges marked lowest on a dark panel. Each row also has `holds` (the side of the largest square it fills in half of its frames or more: `thickest` may be one frame) and `stands` (how far its strongest colours are from the dark ground's, of 255), and `weak` also says when the first holds 4 pixels or less and half or less of what the others hold, or stands under 96 from the ground (the shipped effects it is put beside stand 149 or more). A canvas too wide for five frames at scale 1, an overlay 320 across, is compared in rows of four or three; it was drawn as before, with no numbers and no `weak`.
- A `presets --find` that finds nothing replies with what every piece of a shipped effect draws and the preset it is in (`pieces`), in place of every preset by name, and with the command that looks at a draft beside the shipped effects, however the draft is made. Agents sent the names searched on by other words of their request; those who drew a recipe by hand or from a script never compiled a source, so never saw that command, and four of six did not look. A piece is found by its line as written (`presets --find "a glow on the ground that pulses"`).
- `help craft "New effects"` says that the look is for every draft however it is made, that a request's *tiny* or *faint* describes the thing and not the drawing, and how a light that pulses or wanders and many small things over a wide area are drawn.
- `render` and `inspect` say under `weak`, without being asked, what a recipe that plays one animation of 4 to 128 frames lacks as an effect whatever it is put beside: its fullest frame fills under 8% of a canvas up to 128 pixels a side, a fifth or more of what it draws is bits of 6 pixels or fewer, or nothing in it stands 96 levels off a dark scene. The line says how much larger each way clears it, to 12% of the canvas ("about 1.6 times as large each way, its largest piece 15 by 7 pixels or more where it is 9 by 4 now"), that no kind of thing is let off (sparks, beads of rain, a swarm and a spent casing, each left small as its subject is, were the four lowest-marked of nine new effects) and ends with the command that draws the recipe beside the shipped effects (over MCP, the `pixel_inspect` call). Seven of the nine Sonnet agents of one round delivered without ever looking at theirs beside a shipped effect: they wrote a recipe by hand, or with a script of their own, compiled no source, and so never saw the line that sends an effect there. The four requests for small things (sparks off a wall, beads of rain on glass, a swarm of bats, a spent casing) were the four marked lowest, 3.0 to 4.6 of 10 where the shipped rows averaged 6.6. Of 420 rows blind judges have marked, the 41 whose fullest frame filled under 8% of its canvas averaged 4.0 and the other 379 averaged 6.5.
- `presets --find` and `help craft "Effect parts"` say of three pieces that they are specks as shipped: `effects:sparks`, `effects:embers` and `effects:leaves` fill under 2% of their canvas, and agents sent to them for sparks copied hairlines. A search that finds no preset says that a new effect is drawn large in its canvas.
- `inspect --beside` gives each row's `fills` (its fullest frame as a share of its canvas), and its `weak` says what that frame fills, what judges made of frames like it, that nobody who sees the drawing has the request, and how much larger each way clears it. Agents who did look explained `weak` away where the request named the canvas or called the thing small ("the request fixes 32x32 and a small casing: it cannot be fixed here"), and one told only a number of pixels made its casing 1.4 times as large, was still short and stopped. A frame that fills 12% of its own canvas is no longer told to draw more for drawing less than the effects beside it (a casing 13 pixels long on the 32 by 32 its request named was held to effects on 64 by 64; past 12% the judges' marks stopped following the count), and the line for an effect lost on the dark ground says how far off the ground's colour clears it: an agent raised its colours until they stood 92 off, four short, and stopped.
- `weak` also says when an effect that fills its share of the canvas is still the dim one on a dark scene: something in it is 96 levels off the scene's colour, but in no frame is 4% of the canvas that far off. Each row of `inspect --beside` has `shows`, the most of its canvas that is so in one frame, and the line says how many pixels make 6% and how to get there (a lighter main colour, a lit side or a bright core, or a light rim round a body that is dark by nature). A few bright pixels clear `stands`: dark red drops with a highlight each stood 205 off and showed on 2% of their canvas, a dark grey key 220 and 3%, and blind judges called both muddy and marked them 4 and 5 of 10. Of 182 rows agents made on canvases up to 128 a side, the 34 that showed on under 4% averaged 4.0 and the other 148 averaged 6.3; of the 236 shipped animations that fill 8% of such a canvas, all but two show on 4% or more. Nine earlier drafts it is said of were each handed to two fresh agents to finish, one with the line and one without: three judges marked the results with it 5.6 against 5.2, above in six pairs of nine and below in none.
- Thickness is said under `weak` only of an effect with nothing 7 pixels thick, with what judges made of such rows (4.3 of 10 against 6.2) and what clears it: a filled body 8 pixels or more thick, a streak or a chain drawn as a ribbon that tapers. Held to half of theirs at any thickness, a key 8 pixels thick beside smoke 18 and 31 thick was told to fatten; its agent called that a poor fit for a prop, and what made its row the weakest, dark grey on a dark ground, went unsaid.
- In an `inspect` reply `weak` comes straight after the recipe's name, size and animations, before `cells` and `diagnostics`. Two agents in twelve who asked for `--diagnostics` never read as far as the verdict under it.
- Compiling an effect written by hand gives that command in the reply's `hint`, whole, with the two shipped effects it will draw; over MCP the hint names the `pixel_inspect` call. Agents asked for an effect no preset covered had not looked at theirs beside the shipped ones: three blind judges, shown each in a panel with three shipped effects, marked the agents' rows 5.8 out of 10 against 6.9 for the shipped rows, and called them the weakest row in four panels of six. Told to compare five times, most still did not; the comparison is now the look itself.
- `pixelbolt presets ice-spells:impact --out <source.json>` (MCP `pixel_help` topic `preset` with `name: "ice-spells:impact"`) gives one effect of a set as a source of its own, with only the symbols and colours it uses: 6 KB in place of 22.
- A `presets --find` reply carries `parts`: the piece of a shipped effect that draws what the words name (`shards`: the flying shards of `ice-spells:impact`; `rock chunks`: the tumbling rocks of `meteor`; `stars`: the outlined stars of `stun-stars`), with what to copy from it. `help craft "Effect parts"` lists all 49, and `help craft "New effects"` has the steps for building an effect from them, which the skill now points to. A search that finds no preset says so and points there too.
- A sprite emitter that only draws honours `start` and, in a one-shot, `end`: nothing is drawn before `start`, and an animation named as a symbol plays from its first frame there. So a shipped effect compiled to a recipe plays inside a new one from the frame it is due, pixel for pixel, and a still drawing shows for the frames before it breaks. The sprite was drawn from frame 0 whatever `start` said.
- A particle effect warns when it is all specks: nothing it draws more than 4 pixels thick and a quarter or more of it lines and dots one pixel wide, or a sixth or more of all it draws in loose bits of 6 pixels or fewer (forty chips of confetti after a flash). The effects the judges marked lowest were these, and none of the reviewed presets is. `specks: true` says the effect is small bits laid over art that has the body (rain across a scene, embers over a drawn fire), and a canvas 160 pixels or more on a side is not warned about.
- A gas one-shot that nothing feeds any more warns when its last frame still draws gas (`still draws 14 pixels on its last frame (frame 15), so the gas is cut off where the effect ends`), as a particle effect does; `residue: true` says the gas is meant to hang there. An agent's landing dust had been delivered cut off, with nothing to say so.
- `pixelbolt help fx sway`, a field asked for by its bare name, names the paths that hold it (`effects.emitters.sway`); a path may be written with spaces; and a word that one of `help guide`, `help workflow` and `help craft` lacks names the topic that has it.
- How a new animation is worked on is now five numbered rules in the skill ("A new animation"), for anything animated that no preset covers, an effect or not (a pickup, a status icon, a piece of UI that moves, a prop, weather): look at every draft beside shipped effects; do what a `weak` line says first; after each look write down one sentence, "The weakest part of my row is ...", and fix or replace that part; make eight drafts or more; deliver when yours is not the weakest row, or no part of it can be named that a stranger would point at. The replies say it on the way: `inspect --beside` gives it under `next`, before the rows (it was the last sentence of the `look` legend, which is now only what the image and the numbers are), and a plain `inspect` and `render` of a recipe that plays one animation name that look under `next` whatever the recipe shows; the hint of `compile`, the craft notes' "New effects", a `presets --find` that finds nothing, the quick start and the server's instructions say the same. Given these rules in their job, twenty Sonnet agents on twenty requests were marked 6.2 of 10 by blind judges where twenty given the tool's pages alone were marked 5.4, and above them on 17 of the 20 requests; with the pages alone, five of ten took no look beside shipped effects at what they did not call an effect ("that comparison targets particle effects"), made about four drafts, and delivered with the weakest part named in their own report.
- A look beside others now counts the drafts of a new animation, and its `weak` line stays until the eighth: `inspect <recipe> --beside shipped --out <look.png>` says which draft this is, that its numbers clear only the floor, which of its frames to look at enlarged before the next, as a command, and to write down what is weakest in it ("v3.json is draft 3 of the eight or more a new animation takes, and not yet one to deliver... Now look at how it ends enlarged (pixelbolt inspect v3.json --frames 12-15 --scale 6 --out v3.zoom.png), write down the part a stranger would point at first (one sentence a draft, handed over with it), and fix that in draft 4"): by turns its middle, its start, its end (the turn of a loop), the frames that change least and its fullest. The first look says once what blind judges made of twenty requests stopped at about four drafts (5.6 of 10), at about six (6.0) and taken past eight (6.4), and gives `next` in full; after it `next` is one sentence. A `render` says when the draft it exports was not looked at, or is short of the eighth: in `weak`, and, checked against what was asked for (`--expect`, MCP `expect`), as the first problem of its `check`, which then is not ok. The render of the eighth or a later draft says in the `notes` of its `check` how many drafts were looked at, and that the sentence written of each draft's weakest part is handed over with the animation; the skill's third rule and its delivery step ask for those sentences. Which animation is new is told by its frames: `src/preset-facts.json` now holds every frame of every preset by its shape (its opaque pixels cut to their box). A recipe whose every frame that draws something is one of them, as a preset recoloured, retimed, compiled with fewer frames (`--frames`) or on a larger canvas (`--size`) is, is no draft under any name: its look says so in `next`, and its render says nothing of drafts or of that look. One that keeps a quarter of a preset's frames or more (a preset cut by a smaller canvas, or changed in part) may be that preset changed for a request it covers, which takes two drafts and not eight: until three drafts of it that differ in more than colour have been looked at, its line says what each kind takes ("c1.json is draft 1 looked at beside others, of the eight or more a new animation takes before it is delivered (a shipped preset changed for a request it covers takes two)") and its check has nothing to add. Any other is a new animation's from its first look, and its line says once that a render checked against the request fails until the eighth: of 799 drafts of new animations in the trials none kept more than two shipped frames, and all fourteen recipes of agents tuning a preset kept every one. With the five rules in the skill alone, twenty Sonnet agents all took the look but made six drafts where those given the rules in their job made eleven: thirteen wrote that they knew the rule of eight and stopped "on judgment", eight of them because the last reply held no `weak` line or their numbers were above the shipped rows' ("no `weak` line appeared, and it fills 34% of the canvas against 16-17%"), and eleven named the weak part of what they delivered in their own report. Told the count in `weak` on every look, three of five went past eight where none of the five had; the two who did not delivered on a render whose check said ok ("the `weak` line stayed on regardless"), and those who did called the line long and the same every time, which is why it is short, sends each draft somewhere else, and has the check behind it. With the check, four of five reached eight, and three of those said what their later drafts were ("small tweaks just to raise the counter"; looks "run with output discarded"), where the agents given the rules in their job had handed in a sentence for every draft: so the sentences are handed over, and of the next five, three gave one for every draft, each naming a part the next draft answered. An agent tuning a preset under a name of its own, told at each look what each kind takes, called the line nagging, which is why a shipped drawing is now known and left alone; and while the first two looks of every animation said what each kind takes, or nothing, one agent in five delivered a new animation there: one had looked at one draft of its five beside others, one stopped at its second ("there was no `weak` line ... the render check only nudges"). The CLI counts by the look images themselves: each `--out` PNG carries what it showed (a `tEXt` chunk, `pixelbolt-look`), read from the folder of the image and of the recipe, so nothing else is written and a look written over the last one keeps count; the MCP server counts in its store. A draft is its canvas and the pixels it plays, so one looked at twice or saved under another name is one draft, and an animation keeps its count through its names (`key-pickup`, then `key_pickup_sheet` for the render: fourteen of twenty agents delivered from such a copy); a recipe that goes by a shipped preset's name is that preset and is not counted, nor is one that plays several animations; and without `--out` nothing is.
- The draft's line asks something else of each draft, and a look past the eighth goes on asking. With the four frames it sends to comes a question about one kind of fault a stranger sees at a glance: at the start, `does the thing start whole and inside the frame (nothing cut by an edge, no stub of it), on a shape that reads at once?`; at the end, bits left hanging, or a loop that jumps; of the frames that change least, a stick, a sliver or a lump; of the fullest, pieces that touch or blur into one another and a glow that reads as mud or bands. Beside the sentence it asks for three words, what someone who never read the request would call the row, and where those are not the request's subject the drafts that follow change the drawing (agents wrote "vines" of stink lines and "rain with comets" of hail). Rows that cleared every number had been marked down for those faults, which agents named in their own handover and delivered (a medal cut by the top edge, columns that blur); nine agents given the list and the three words in their job were marked 0.7 of 10 above nine given the same requests without. A look of frames that were looked at before says that it adds no draft. And before one is delivered, `next` has the request read once more beside the frames: everything it names is there, and nothing it did not name is drawn where the game's own art goes.
- A draft that is four pieces or more with none of them half of what it draws, in a quarter of its frames or more, is told so in that line: several small things with nothing to belong to (hail, code rain, stink lines, a skipping stone), which blind judges marked 4.6 of 10 where fifteen other new animations averaged 6.7, though each cleared every floor `weak` holds a draft to. The line names what gives such a row something to belong to, one of the things drawn near and large and kept in view through the whole action and what the request says they land on or come out of, and rules out a ground or a base the request does not name: agents told to draw the place the things happen as a solid body were marked a point higher by judges who did not have the request, and judges who had it took the plain row as often, for the pond, slab, mound or cloud drawn under an effect meant to lie over the game's own art. It is said and not enforced (in full by an animation's first look, in a line by the looks after it, and only of a drawing that is no shipped preset's in any part): a firework is such a drawing, and code rain is one by its request. The craft notes' "Many small things" says how each is drawn, and no longer sends every piece off with a tail. Given the tool alone, with nothing of this in their job, Opus agents' rows for those four requests were marked 5.7 of 10 where the build before had 4.3 (the same judges marked ten untouched rows 0.2 lower the second time), and over nine requests judges who had the request preferred the new row in 11 marks of 17; Sonnet agents' four rows were marked 5.2 against 4.8, no more than a row judged twice differs. A band drawn for a pond or a ground the request names was still held against three of those eighteen rows by a judge who had the request, and a haze or a strip put behind thin things to clear a line of `weak` against two. It rules out a line joining the pieces as it rules out a ground the request does not name, and pieces the request names that make one shape (four brackets round a target) are each drawn larger instead: an agent had joined a reticle's brackets with a ring to clear it.
- `pixelbolt help <command>` prints that command's options, as `<command> --help` does (it was an unknown topic), and `inspect --frames` takes positions: a whole number that names no frame is a position from 0 and `3-6` that run (`--frames 0,2,4`), since an effect's frames are named by their count. The craft notes say where a `shapes` emitter's symbols sit (their centre at its `at`; a `sprite` emitter's `at` is the corner).
- A `sector` shape layer draws a wedge of a disc: what lies clockwise from the first angle of `arc` to the second, out to `radius` and no nearer than `inner`. Either angle may be keyed, so `"arc": [[-90, 270], 270]` is a pie that closes clockwise from the top, a cooldown's wipe, cut to a square slot by `box`; `spin` turns it and `repeat` copies it round the centre (four blades of a fan, which loop on a quarter turn); `tail` dims it back from its leading edge (a radar's wake), `fade` and `soft` toward its end and its sides (a cone of light), and `width` keeps a wedge of a degree or two a bar that many pixels across (a clock's hand, a needle, spokes). The compile warns when a loop's `arc` and `spin` do not bring it back onto itself, and effects turned to eight directions turn and mirror it. Agents asked for a cooldown wipe, a vent fan and a searchlight had built each from stacked slashes, beams and sprites drawn frame by frame, and wrote that there was "no pie or sweep primitive" and "nothing rotates a part by N degrees a frame".
- `dials` joins the presets and the Effects lab: five animations on 48 × 48, each built on sectors, to copy from. `dials:cooldown` (a dark see-through pie wipes a slot clockwise behind a bright hand, then a flash, a ring and twinkles; 20 frames), `dials:gauge` (a needle swings over green, amber and red zones; a loop of 24), `dials:radar` (a sweep with a fading wake over a grid, blips flaring as it passes; 24), `dials:fan` (four blades in a round frame; 8) and `dials:spotlight` (a see-through cone that swings from a lamp, its pool of light following; 24). `presets --find` and `help craft "Effect parts"` name five pieces of it: a pie that wipes a square slot, a needle that swings on a dial, a radar sweep with a fading wake, fan blades that turn, a cone of light that swings.
- A draft on a canvas smaller than the shipped rows it is put beside is drawn larger than they are in that look: at the largest scale up to 8 at which its cells are no larger than theirs, so a draft 32 pixels a side above rows 64 a side at scale 3 is at scale 5. The `look` line says both scales and that it is used and judged at theirs. At the rows' scale such a draft's frames were a quarter the size of a row's cells: every agent given a small canvas looked at each draft a second time enlarged, or wrote that its frames were "too small to judge".
- `help craft "New effects"` has a line on contrast (each part two ramp steps from what it lies on and from a dark scene; a thing dark or see-through by nature keeps its colour, in flat levels, with no line round it that the request does not name) and one on things that turn, sweep, fill or point, which sends to the `sector` layer and the `dials` set.
- On twenty requests that no shipped preset covers, written blind after this build was frozen and pushed (a critical-hit number, a moon's reflection on a lake, a screen switching off, a lava lamp, balloons, a server's status lights, an acid burn and thirteen others), cold agents given the tool alone delivered rows that hold up beside the shipped ones by the measure fixed before the round: each agent's row was put in a panel with three shipped presets picked blind, and one Opus and two Sonnet judges who did not have the request marked every row. Twenty Sonnet agents' rows were the weakest of their panel by majority in 7 of 20 (13 of 20 on the build before these changes), marked 5.92 of 10 against 6.30 for the shipped rows and 0.62 above the same requests on the build before; twenty Opus agents' rows were the weakest in 6 of 20 (10 before), 5.80 against 6.08, 0.77 above. It is the first such round in which both models clear all three bars (weakest in no more than 7, no more than 0.5 under the shipped rows, 0.4 above the build before), Sonnet's 7 sitting on the limit itself; by the Opus judge alone the rows were still the weakest in 9 of 20 for each model. Two checkers who had the request compared each new row with the old: Sonnet's did what was asked 4.30 of 5 against 4.03, and Opus's 4.05 against 4.20, and in five of the ten pairs where the Opus checker preferred the old row the new one was drawn larger, thicker or lighter than asked (beads swollen into orbs, tiny LEDs drawn as glowing lamps, thin shimmer lines thickened into a band, five staff lines merged into one, a low dark hump made a tall light mound). Nine of the twenty Opus agents wrote that a line of `weak` (nothing 7 pixels thick, several small things, `holds`, how much of it shows on a dark scene) or the question at the start (nothing cut by an edge) fought a request for something thin, tiny, dim, made of many small pieces or crossing an edge, and most drew something the request did not ask for to clear it: a glow round a line, silk arcs between threads, pebbles overlapped into a tighter cluster than asked, a bright band 4 pixels thick, an impact body behind a stamp.

### Effects in another element's colours

- `pixelbolt compile --preset frost-nova --recolor poison --out <recipe.json>` (MCP `pixel_compile` with `recolor`, `gif --preset` with `--recolor`, a build entry's `compile.recolor`) compiles a particle, fluid, wave or crystal effect in a theme's colours and leaves every pixel, frame and light where it was: `fire`, `frost`, `water`, `lightning`, `earth`, `wind`, `poison`, `nature`, `holy`, `arcane`, `shadow`, `blood`, `spirit`, `rose` or `ash`, one colour's shades and tints (`7a3fd6`), or colours from dark to light. Each colour takes the theme's colour of its own brightness, greys stay grey, and what a source draws rather than generates (a torch's bracket, a portal's arch, a character from another file) keeps its colours; the reply's `recolored` names what changed, what was kept and which keys stayed grey, `"frost sprites"` or `"frost +holder"` recolours what is drawn too, and `"arcane greys"` gives smoke and other greys the theme's cast. Asked for a poison nova, an arcane meteor and a blue torch, agents had drawn each from nothing, small and flat, beside a shipped effect of the right shape.
- `--name poison-nova` on `compile` (a build entry's `compile.name`) names the compiled recipe and what the compiler had named for it, the animation and its frames, so the sheet, the atlas, each GIF and every frame file carry the name. Agents had renamed `frost-nova.png` and edited the atlas by hand.
- `pixelbolt presets --find` (MCP `pixel_help` topic `presets` with `find`) finds presets by what the words mean as well as by name: `shockwave` finds the nova, `comet` the meteor, `barrier` the shield, `thunder` the lightning, `candle` the torch, `bolt` the spell sets and their `projectile` animations. A colour or an element beside the thing (`"poison nova"`, `"blue torch"`) finds the thing and returns the call that compiles it in those colours; a colour alone says any effect compiles in it. Words match whole, or without a plural or `-ing` ending: `ash` no longer finds `splash`, `light` is not `lightning`, and `level up` no longer lists chimney smoke. `zone`, `aoe` and `hazard` find the spell sets' `area` animations and the healing circle.

### Files under the names asked for

- `pixelbolt render <recipe.json> --out <folder> --name hero_sheet` exports under that name instead of the recipe's: the sheet is `hero_sheet.png` and `hero_sheet.atlas.json` names it as its image. Frames and animations keep their names, so the code that plays them is the same whatever the file is called. Asked for `land_dust_sheet.png` with `land_dust_sheet.json` beside it, all 13 agents in two rounds of trials had renamed the rendered files by hand: nine edited the atlas's `image` to match, and four delivered an atlas naming a PNG that was no longer there.
- A colour option (`--background` on `inspect`, `gif`, `gif-frames` and `sequence`, and `background` over MCP) may leave out the `#` that a shell reads as a comment: six or eight hex digits that are no palette name are the colour. A recipe's own colours keep their `#`.

### Import fixes

- `import --pixelize` refuses a smooth sheet laid out in cells, as the guide says it does, where it read the cells as a pixel grid: a 1024-pixel sheet of soft, painted creatures, one to each 256-pixel cell, came back as one blob of 17 × 17 art pixels with exit 0, and every `--pitch` run on it said to leave pitch out and go back to that grid. A grid that only fits how the sprites are spaced, reading each as three or four art pixels with gutters of one, is no longer believed: the search goes on below it, and the refusal names the pitch it set aside. Enlarged pixel art is read as before.

### Playground fixes

- Returning to the playground resumes an interrupted render or file load. Switching a replay to the pinned engine updates the version in its address.
- Character Studio keeps the last usable character and its controls after a preset fails to compile. Choosing the corrected preset loads it again.
- The Character Studio turntable uses the displayed walk or stance for playback, stepping and its frame counter.
- The playground pauses individual stills and tiles and keeps them available for manual stepping. Named animations enable playback and GIF export again.
- Playground GIF downloads now point to Frame PNG for partial transparency. Download names omit a repeated project name when the shorter name is available.

### Poke the pixels: a live fluid toy

- The playground gains **Poke the pixels** (`playground/fluids/`): a campfire, honey, slime, a waterfall, a potion, a magic swirl and steam run live in the browser with the released engine's `createLiveFluid`. Drag to push the fluid with the pointer's speed; hold to pour a liquid or add heat and smoke to a gas; arrow keys and Space do the same from the keyboard. **Save GIF** saves the last four seconds at about 320 pixels on the long side, blended onto the stage colour. **Copy link** makes a link (#v, p and i, all in the fragment) that replays what was done on the same frames, so the person who opens it sees the same pixels; a two-minute busy session fits in about 7,000 characters, and a longer one is cut at a poke to fit. Touching the effect during a replay takes over, and a new link carries both. **Edit the recipe** opens the preset in the playground. The page has a 1200 × 630 link card, drawn by `scripts/fluid-toy-preview.mjs`, and the deploy script lists it in the sitemap and links it from the home page.
- The playground and the toy load 0.24.0 by default, and the playground lists 0.9.2's slash hit, fire explosion, lightning strike, healing circle and cel-shaded water effects. Links that name an earlier version still open on it.
- The playground's Examples menu goes back to "Choose an example…" when a share link or an opened file replaces the recipe. It kept naming the example it had replaced, so the page showed two recipes as current (the explosion generator, built from the same page, did it after a preset link).

### Character & Walk-Cycle Studio

- The playground gains a **Character & Walk-Cycle Studio** (`playground/characters/`): pick the four-direction knight, mage or ranger, the sword hero, the fox or the slime, recolour it from a palette theme or one colour at a time, and watch it stand and walk in each direction, or in all four at once with **4-Way**, at four speeds over four backgrounds; arrow keys turn it and Space pauses. **Save GIF**, **Sprite Sheet PNG** (with the editable recipe inside it), **Atlas JSON**, **Godot 4 .tres** and **Editable JSON** download the recoloured character; **Copy Share Link** keeps the character, animation, speed and colours in the link's fragment, and **Edit in Playground** opens the recoloured source in the playground. The playground links to it, and the deploy script lists it in the sitemap and on the home page. `node scripts/build-itch-characters.mjs` packs it as an offline HTML5 ZIP for itch.io that makes no request to a CDN.

## 0.24.0 (2026-12-11)

### Pixel art from an image model

- `pixelbolt import <image.png> --pixelize --out <recipe.json>` (MCP `pixel_import` with `pixelize: true`) imports pixel art that is not at its own size, such as a sheet from an image model or an enlarged export. It finds the pixel grid (whole or not: 3.5 and 5.25 screen pixels to an art pixel are common), takes one colour per art pixel, gathers the thousands of near-equal colours into at most `--colors` (16), makes alpha fully on or off, and cuts the sprites apart into equal frames that keep their heights against each other. The reply's `notes` say what it found. A picture with no pixel grid is refused; `--pitch` shrinks it to a size you choose, `--frames` sets how many sprites the sheet holds, and `--align ground` or `--align center` stands every sprite on one line or centres it in its frame. `--colors` also takes the colours a game already has (`--colors 1f5fa8,4aa3df,ffffff` or a palette file; MCP `colors` as a list) and every pixel takes the nearest of them, and `--names` (MCP `names`) names the frames in reading order, for `--frame` sheets too. Outlines stay whole: each sprite is read on the pixel grid it was drawn on, since a model draws the things on one sheet at slightly different pixel sizes and places, and a cell on a sprite's edge is read from its outer side, where an outline thinner than an art pixel is. A small palette now gives up a shade of a ramp before a small detail's hue: a green leaf on a red apple stays green at 16 colours. A plain import stays lossless. See `help guide "Enlarged or generated pixel art"`.

### Project builds: icons, SVGs, Aseprite drawings and adoption

- A manifest makes three more kinds of file: `ico` (one PNG per size, each a whole 1–16× enlargement of a square frame, or another entry's frame for a size drawn on its own), `svg` (one frame as crisp rectangles; `blink` hides the listed palette keys every other exposure) and `aseprite` (an editable drawing with the recipe's layers, frame durations, animation tags and palette; `swatches` sets the palette's order, and `layers` makes custom layers, any of which can be another entry as a hidden reference). A hand-edited `.aseprite` file is kept, even with `--force`, and passes `--check`. [Sheets, icons and editable drawings](docs/game-integration.md#sheets-icons-and-editable-drawings)
- A sheet takes `filename` (its PNG's name in the folder; the atlas and `.tres` share the stem), `godot: true` (also a Godot 4 SpriteFrames `.tres`), `order` (the named clips packed in playback order, holds included, up to 256 frames) and `background` (flattens the result onto an opaque colour or palette key). Sheets and stills take `layers` (named layers, or groups defined in the entry's `layerGroups`) and `keepColors` or `omitColors`, to draw one part of a recipe; a still also takes `background`.
- An entry's `palette` replaces palette keys' colours before drawing or compiling, inline or from a JSON file (`{"$ref": "colors.json"}`), and its `metadata` sets a default `anchor`, named `points` and `animations` (`pingpong` included) after compiling. The manifest's schema ships as `pixelbolt.build.schema.json` for an editor's `$schema`; build never follows that hint.
- A scene file or trusted module can be an entry, with a scene `bundle` folder and a `gif` whose `fps` sets the rate (above 0 and up to 240, fractions such as `"30000/1001"` allowed). 0.23.0 refused scenes in a manifest.
- `pixelbolt build --adopt` records unrecorded PNG, GIF, ICO and rectangle SVG outputs whose pixels and playback match what the build would write, and keeps their bytes. A picture that differs stays on disk, reported with its differing pixel count and first frame. Without the flag the refusal counts the matching ones. [Adopting existing art](docs/game-integration.md#adopting-existing-art)
- `pixelbolt build --check` judges an unrecorded file as `build` does: the build's own bytes, identical pixels that `--adopt` would keep, or a count of differing pixels from a first frame. It called every such file unrecorded.
- A build error names the manifest field that was written, once: a bad `blink` name on an `svg` was reported under `blink.omitColors`, a bad `background` on a sheet or still under `gif.background`, and a manifest's `scale` or `columns` as a command-line flag.
- Check before upgrading: the command line's reply to a build or `--check` gives `skipped` as a count, not a list of paths, and lists at most 20 names in `written`, `removed`, `adopted`, `kept`, `rendered` and `orphaned`, with the whole number in `<key>Count`, so a CI step that reads `skipped` as a list breaks. A manifest without a `pixelbolt` pin fails `--check` with `version` until one `pixelbolt build` on 0.24.0 rewrites the lock, along with each sheet's atlas JSON, whose `frameTags` now carry each animation's `loop`, and a `bundle` output's `player.js`; PNG, GIF and still bytes don't change. Outside a build, 0.24.0 changes the same kinds of file: a `render` folder's `<name>.atlas.json` and `player.js`, and a `scene --out` folder's `assets/N/atlas.json` and `player/scene-player.js`. A manifest pinned to 0.23.0 is refused until its pin moves.

### One frame as a PNG

- `pixelbolt still <recipe.json> --out <new.png> [--frame name] [--scale 1-16]` writes one frame straight to a PNG: the bytes `render` writes to `frames/<frame>.png`, the first frame unless `--frame` names one, at the recipe's `sheet.scale` unless `--scale` sets it.

### Performance

- Body matches collect first-frame overlap warnings in contact order, with one lookup per penetrating contact.

- Body matches and video frames reuse numeric contact-point keys for warm starts between ordinary body pairs.

- Falling sand skips thermal updates for unlit cells while their material and temperature rule out phase changes, ignition, heating, lifetime and emission events.

- Dense body piles store contact points and velocities in binary64 arrays during the repeated contact solves for recipes and video frames.

- Particle trails with both endpoints on the canvas emit their line directly. Clipped trails visit their visible pixels in travel order.

- Faceted sprite stacks sort short depth lists in place and write layered rows directly from their UTF-16 palette codes. Solid voxel boxes use the lighting table for each face.

- Live territory hit callbacks again receive the clipped polygon’s reference face and edge.

- Rendering a frame or layer reuses the list of allowed fields across its drawing operations.

- Posed figures reuse the per-frame buffers that shade outlines where parts overlap.

- Frame PNGs in a sprite bundle share their temporary scanline buffer and keep independent encoded bytes.
- Looking up a named source preset reads only files that can supply that name. Ambiguous names and suggestions still use the full listing.
- Terrain fill and edge noise reuse the seeded lattice points and smoothstep weights for each tile.
- Transparent GIF frames skip a second compression when every unchanged pixel already uses the transparent index. GIF export reuses full-width indexed rows when the output palette matches.
- Large FX frame reviews read their stored pixel spans directly for light, edges, residue and loop seams.
- FX shape cleanup reuses its 32-bit working grid across frames.
- Preset discovery reads up to eight plain recipes at once and returns them in directory sort order.
- Calibrate the advisory speed budget for each benchmark area using separate development and hosted Ubuntu timings.
- At native scale the atlas copies complete clamped pixel rows directly into its own image.
- Untrimmed pose sheets validate the visible stamp work without constructing keys for trimmed pictures.
- Read brightness directly when the normal map has no colour ramp.
- Limit the normal-map distance and height sweeps to the first and last drawn rows.
- Validate untrimmed normal maps without a second render.
- The MCP video allowance for rigid-body matches and powder clips grows from 500 million to 550 million distinct-frame pixels, enough for 265 different frames at 1080p.

- Two-bone reach looks up exact endpoints first when placing a pose on integer pixels.
- Video-sized rigid-body frames blend directly into an opaque background during sequence export.
- Fully visible native-size placements copy opaque colours directly while rendering scene frames.
- Fluid, rigid-body and powder compilation validates generated grid operations without painting a temporary image when the atlas uses whole frames. Trimmed sheets use their painted bounds.

- Particle effects reuse the colours for repeated whole-symbol tints while keeping each stamp independently editable. Particles clipped to the same rectangle share the crop during simulation. Each exported grid owns its rows. Spell shapes use the shared grid cropper and allocate outline masks only for looks with borders. Large particle effects keep fewer full-size images in memory during the animation review. Spell shapes now reuse working rows and skip rows their fields never reach.
- Powder compilation builds each palette row in one buffer, reducing memory use for long clips. Its air solver reuses the same neighbour counts across all fourteen pressure sweeps. Sleeping regions retain their air blockers and warmth between steps. Falling pieces skip blocks that have held no falling solid. The air lookup now stores one entry per row and column. Recipes and video clips now allow 210 million cell steps, up from 200 million.
- The preset catalog ships measured facts for the exact engine and example sources. Edited sources are measured on demand.
- Preset catalog workers collect short-lived objects sooner to reduce peak memory during a listing.
- The rigid-body solver uses the same contact fields for body pairs, walls and territory cells. Crowded crate collisions take less time to solve. Live worlds read the collision bounds and body indices in their original order. Rigid-body motion smears paint visible pixels directly. Long polygon sweeps fill each covered span on video frames.
- PNG and APNG encoders reuse the header for consecutive images of the same dimensions. Standalone APNG export reuses shared frame-control fields and can reuse the compressed bytes of a recent identical small frame. Bundles compress each frame once and use the same stream in every animation that plays it.
- Body video sequences place fine-resolution frames directly into transparent PNG canvases. Scaled frames and opaque backgrounds share one scanline buffer per sequence. Falling-sand clips compress consecutive identical pictures once. Large transparent powder frames write the PNG filter byte directly for repeated rows. For transparent body videos, MCP can draw the next frame while zlib compresses the previous one within an 18 MiB scanline budget.
- Terrain templates draw only the centre tiles that appear in the finished template. Autotile collision reads the edge depths after variants are drawn and validates the terrain fill without painting its speckle texture again.
- Normal passes read direction vectors from one table when choosing the lighting direction of each pixel.
- Masked waves skip phase and colour-band calculations outside the visible wave.
- Autotile seam checks reuse template coordinates for cells with the same neighbour mask. Untrimmed tile sets validate their generated frames without rasterizing them twice.
- Contact sheets blend stacked frames into one buffer per composite and copy tiled backdrops by row. Revision comparisons count adjacent pixels with the same colour change together.
- Tidewatch's exported game uses the original offline player's craft and autotile modules.
- Fluid, body and lighting effects build cropped palette rows in a reusable buffer, reducing peak memory for large animations. Live fluid previews also form each palette and coverage row in a single string.
- Stacked contact sheets measure candidate layouts before drawing the sheets that fit.
- Showcase and fluid-body tests reuse the same compiled examples for GIF, pixel and motion checks. Fluid tests check palette membership directly from the RGB bytes. Bottle, honey and current tests reuse frames and measurements across their assertions. Preset catalog tests reuse each independently matched fluid recipe and its rendered frames.
- Liquid pressure solves skip the empty ends of grid rows while preserving the order of every pressure update.
- Gas pressure sweeps reuse the updated left cell and read zero pressure directly from inactive cells. Rows with four neighbours throughout their interior skip repeated boundary checks. Each row keeps the original arithmetic order. Liquids scan for air exchange only where two regions can trade air.
- FX compiles up to 88,000 simulated particle drawing operations across its effects. A shared-limit refusal checks the suggested frame counts against the whole source.

- Consecutive canvas patches reuse correction positions. Regional edits reuse the pixels they generate, reducing time and memory for large grids, moves and recolors.
- Offline scene exports read their original player engine from a single archive. Repeated exports spend less time loading the player.
- Tiled exports reuse each frame's terrain classification for animation, tile weights and Wang sets. Repeated terrain masks reuse their Wang ID strings.
- Godot SpriteFrames exports write sanitized texture identifiers directly. Whole-number durations use their integer digits followed by a decimal point and zero.
- GIF export sizes its compression dictionary to the frame and palette. Small animations use less working memory. At native scale the encoder writes each palette index directly, reducing time for large frames. GIF frames now store one byte per palette index, reducing peak memory during export.
- Particle effects clip undissolved symbols by row. Spinning particles at a canvas edge use less time to compile.
- Pixel cleanup skips cells whose neighbours already settle the result. Particle effects spend less time checking solid areas and outline corners.
- Shaded sprite stacks cache flat voxel faces in one bit each and store vectors for curved faces.
- Sprite stacks reuse a scanline when drawing solid voxels. Stacks with glass, facets or moving parts allocate only the rows they use.
- Hex colours are decoded in one pass. Repeated stamps and grids in one frame or layer reuse their decoded palette colours. Particle bursts and moving sparks take less time to draw.
- The renderer writes opaque samples directly, including their blend provenance. Layered sprites take less time to draw. Large solid rectangles and ellipses fill contiguous rows, including when clipped at the canvas edge.
- PNG import builds editable rows directly from RGBA bytes. Its decoder copies unfiltered rows directly and returns the reconstructed RGBA buffer. Large stills use less time and memory to recover their palette and hidden colours. Contact sheets draw unscaled cells directly on the sheet and copy repeated frames from their first cell. Motion strips copy opaque pixels directly onto their background. Motion reviews draw one row of the magnified figure and its background for each source row.
- Crystal growth compiles palette rows directly from their pixel codes and shares empty rows across frames.
- The MCP coordinator starts without loading the tool worker’s compilers and exporters, reducing startup time and memory for stdio calls.
- CLI help and ordinary recipe validation start without loading the source compilers or reading the preset cache fingerprint.
- Rigid-body contacts project velocities directly onto each contact axis. Dense piles and matches visit nearby bodies in index order without sorting the candidate list for each body.
- The benchmark now measures every compiler, editing and export operations, cold CLI and MCP calls, and the five original work limits. Comparisons check complete results and report peak memory alongside time.

### Aseprite fixes

- The fluid baker fills pinholes where color bands meet. Explosion and Dust wave now match the JavaScript renderer in every frame.
- The dialog's line under the preset is short again ("Gas, loop, simulated live"). For Torch and Campfire it showed the Fluid lab's long note, which points to wall-torch and campfire-stones, presets the extension doesn't have.

### Fixes

- A rigid-body match or a falling-sand clip written as video frames now says which of its frames each video frame shows: `sequence.json` has `matchFrames` (or `clipFrames` for a clip), the frame counted from 0 for each video frame in order, so a sound or caption timed to a match frame finds its video frame when the frame rate skips or repeats some. The folder's `README.txt` no longer says such a sequence, or a scene's, holds "the timing of every pose", which only a recipe's has, and the command line's reply leaves the list out.

- The live powder guide (`help workflow "Live powder"`) now says a paint shows in `render()` only after the next `step()`, and that material that must show before the first step (frame 0) goes in the source's `scene`.

## 0.23.0 (2026-12-01)

### Project builds

- Run `pixelbolt build --init` in a folder of recipes and sources to create `pixelbolt.build.json`. Choose sheet, bundle, still PNG or GIF outputs in the manifest, then run `pixelbolt build`. It rebuilds changed outputs and records their hashes in `pixelbolt.build.lock.json`. Run `pixelbolt build --check` in CI to report stale or missing outputs without changing files. [Build guide](docs/game-integration.md#build-every-asset-from-a-manifest)

### MCP

- A cold preset listing that reaches the tool deadline returns the whole catalog with cached measurements and marks the remaining presets as unmeasured.

- An interrupted first revision save removes the empty store directories it created. Existing snapshots and folders are preserved, and the same recipe can be saved again.
- Cancelling a render while it writes its export removes the partial files before the next call. The same cleanup runs when a tool times out or its process exits unexpectedly.
- An MCP export that runs out of disk space during writing removes its incomplete folder. Rendering saves the recipe revision after all requested bundle files are on disk.
- MCP methods reject a malformed `params` value and tell the caller to send named fields or omit it.
- Clients that negotiate MCP 2025-03-26 can send batches and receive one array of replies. Notifications and cancelled requests are omitted.
- The MCP server identifies fractional request IDs and asks for a string or integer.
- A tool call that explicitly sends `arguments: null` gets an invalid-parameters reply. Omitting optional arguments still uses the defaults.
- Stopping a tool or losing its worker process leaves the MCP server running. Unexpected exits report their code or signal, and the next call starts a fresh worker.
- Cancelling a render during `saveAs` lets the copy transaction restore destinations and remove its temporary files before the next tool call.
- MCP initialization checks supplied client information and capabilities before settling the session. A client can correct an invalid field and retry.
- A broken MCP input stream now cancels queued work and closes its tool process before the server exits.
- `pixelbolt mcp` hands the pixel art skill to clients that support MCP's Skills extension (2026-07-28), so one server gives an agent the tools and the skill. Claude Code's public beta of MCP skills names it `/pixelbolt:pixelbolt-pixel-art` for a server named `pixelbolt`. The server now declares resources to every 2026-07-28 client, as the extension requires; 2025 clients see no change. `--no-skill` turns it off, and the plugins use that flag because they already carry the skill. Pass it beside a copy installed on its own too: the names differ, so both would be listed.

### Speed

- Frames and scenes that start from a background colour are filled about nine times faster, and a 1080p sequence of a small sprite on a background is made in about a third of the time. The tile view of a 1024 × 256 frame takes about 40% less. The pixels are the same.

### Fixes

- A tile set without named animations omits GIFs when rendered. The GIF and numbered-frame commands explain how to name an animation before exporting it.
- Importing Pixelbolt’s sheet and atlas for a set of stills preserves the absence of animation on the next export.
- Importing a Pixelbolt atlas now preserves its attachment points, tile properties, collision polygons and directional headings.
- A pivot outside the frame keeps its signed pixel coordinates when a Pixelbolt atlas is imported.
- Leaving a tab immediately after renaming a recipe keeps the new name with its saved draft, even before the preview updates.
- Studio stops playback when a recipe contains only stills or individual tiles. Its timeline still lets you select any frame.
- Studio opens its recipe and restores its draft before loading gallery thumbnails. Browser walk failures include the page state and recent request errors.
- Fluid and Effects labs enable controls when their source or preview is ready, report failed loads, and recover when a preset is selected again.
- A failed Powder lab load keeps restart, replay and export attached to the last usable grid. Its scene picker remains available after an initial failure.
- Scene playback and saving wait for the scene and its original source. A load error identifies the failed request and explains how to retry.
- Studio keeps the most recently chosen project when earlier file reads finish late. A rejected file is named in the error and the open recipe stays available.
- Fluid and Effects labs keep the previous preset usable when a replacement file lacks named effects. The error identifies the file and the field to correct.
- The browser architecture check follows Studio’s root-relative imports and literal dynamic imports, and detects bare Node built-ins as well as prefixed ones.
- Lint now reports Node-only globals in Studio, the playground and the browser runtime, while permitting both environments in browser QA.
- Godot addon verification resolves temporary projects to their physical paths so relative CLI discovery also works beneath a linked temporary folder.
- The Linux delivery check installs Tiled’s graphics libraries and starts the pinned reader before generating the example matrix.
- The option-reference check compares omitted and explicit preset options against the same cached measurements on busy runners.
- Unknown CLI options, missing values and extra input arguments now point to the relevant usage. Split paths are shown with a reminder to quote them.
- Missing CLI inputs now identify the file and working directory and explain how to supply an existing file, including for PNG imports.
- Malformed JSON in `patch --changes` and `overlay --changes` now identifies the edits file and the format each command accepts.
- A failed `patch --force` keeps the original recipe and diff, including when the recipe is also the input. Other CLI commands that write several named files use the same rollback.
- A failed forced sequence, scene or sprite bundle restores its previous files and manifest. Numbered frame data is still generated one frame at a time.
- MCP revision and export storage errors now identify the server’s `--out` setting and the writable directory it needs.
- The failure-safety check resolves the system’s temporary directory before comparing paths, including on systems that expose it through a link.
- If a build cannot save its lockfile, it restores the previous outputs and removes new outputs and kept recipes from that build.
- `init` creates missing parent folders. Blocked CLI outputs and skill installations now identify the destination and explain how to choose a writable folder.
- A failed standalone skill update keeps the previous instructions, guides and installation manifest together, including when explicitly forced.
- When optional MCP copies fail, newly created copy directories are removed. The verified export and its revision remain available in the error reply.
- `init` and `presets --out` refuse image filenames for source JSON and point to the image export command. Godot’s `.pixelbolt` extension remains supported.
- Asking for `--help` or `-h` on an unknown command returns a CLI error and a route to the correct usage.
- Missing shared JSON, an MCP image path or a numbered PNG folder now names the expected input and gives a recovery step.
- Preview rejects a file containing `null`, `false`, zero or an empty JSON string before starting Studio. Running preview without a file still opens a blank project.
- A build that cannot replace an output identifies the affected file and tells how to retry in a writable location.
- Closing an MCP connection after the last tool result lets the idle worker exit normally.
- CI checks the error reply and the complete output folder for 196 failure cases across every CLI command and MCP tool.
- Canvas heading lookups now reject animation names absent from the atlas, including names inherited from JavaScript objects.
- A short option such as `init -f` now names the supported spelling and gives an explicit path for a filename beginning with a dash.
- MCP checks every listed boolean option before running the tool and names the option when a client sends text.
- Scene GIF exports reject misspelled or unsupported options and list the accepted keys.
- MCP validates JSON option types at their declared paths, including array members and nested objects, before producing files or revisions.
- `pixel_render` now explains that `overwrite` requires `saveAs` destinations.
- A single scene image now rejects `--list-files` and explains how to request a bundle listing.
- MCP scene and simulation sequences now enforce the same option types as recipe sequences, including size, scale and offset coordinates.
- Inspect, patch, presets and compile now reject `--force` when only printing a result and show how to supply an output.
- The full, related and golden test runners cap concurrent test files at eight on large machines. This leaves memory for the CLI and MCP processes that each test can start.
- Sharing a sprite-stack source now gives the compile and share commands that put its baked recipe in a playground link.
- MCP discovery now accepts scene timestamps past 60,000 ms and documents the shared CLI and MCP default of 0 ms.
- MCP discovery describes every named tool option, including scene density, crop dimensions, patch values and delivery checks.
- The CLI now prints its package version with `pixelbolt version` or `pixelbolt --version`. Motion inspection help explains the default travel speed and the `--speed` override.
- Patch help names inspect for cleanup counts. Render help names the gif command for blending onto a background.
- Per-command help now limits overwrite, bundle-listing and sidecar notes to the commands that support those options.
- The authoring guide now lists shell switches, MCP fields, types and omission behavior together. The published tool schemas include defaults for inspection, GIFs, sequences, scene previews and the other tools that have fixed defaults.
- The bodies guide now counts hits per body per frame and explains how simultaneous landings appear in sequence figures.
- A rigid-body sequence now reports a cloth loop that fails to settle and bodies that could not break into the requested number of pieces. Its figures agree with the compiler.
- The fluid regression now checks particle positions after a smooth ramp deflects water into a closed or open edge.
- A new push to main supersedes its older Tests run. Pull requests, manual runs and release matrices each keep their own checks.
- Autotile schemas require the same even tile sizes as the compiler.
- The four wave showcase PNGs use the current lossless encoder again. CI checks every generated wave showcase file against its reviewed copy.
- Source-format errors identify the version field and the supported version.
- Coordinate errors identify which axis to correct.
- Published schemas reject reserved device names for output files.
- Schema field tests compile their controls before checking accepted and unknown fields.
- CI checks generated recipes and every source format against the published JSON Schemas, validates reference errors and verifies rendered, edited and exported pixels.
- Reference comparison now explains when the two recipes share no frame names and how to compare the corresponding pixels.
- The README and public documentation index now give the Gemini CLI command that installs the server and bundled skill.
- Trimming a tile set now preserves its still frames in the atlas and stops the export from inventing an animation. Explicitly named tile animations still export normally.
- Build initialization now discovers a normal source with an embedded colour recipe and uses its compiled name when choosing separate sheet destinations.
- Calling an unknown MCP tool now identifies the requested name and suggests a close match or the tool listing.
- Schema help now keeps individual JSON parts within 12 KB. Large lists of alternative shapes have an outline with a path to each complete shape.
- A CLI render with `expect.gifScale` now says when no GIF was written and gives the scale to use to check it. Other requested checks still run.
- The macOS Node test job has time to finish the full suite on a slow hosted runner.
- Motion review fills its sheet background in bulk, and onion skins reuse one RGBA buffer while compositing frames.
- Oversized fluid grids now explain how to export their pixels at a larger scale. Effects with more than 16 emitters explain how to split independent groups.
- The fluid guide now explains the per-substep lightning growth, repeating live voltage schedule, supply resistance with several targets and initial water temperature limit.
- A CLI render gives shell commands for patching and inspecting its delivery. Patch suggestions include the JSON list to save and the exported recipe to edit.
- The Fluid lab names the canvas edges reached by visible gas and suggests slider or emitter changes to leave a margin.
- Compiled matches and streamed match figures identify events scheduled after the last frame and explain how to make them run.
- Generated pose errors name the motion that created the pose even when another motion starts with the same words.
- CLI patch now writes a requested comparison PNG for timing-only and other edits with identical pixels. When the canvases cannot be compared, it explains how to save the recipe before writing either output.
- Every sprite sheet’s README shows the Phaser loader call and one frame from that export. The atlas guide now distinguishes the normalized anchor from its pixel coordinates.
- PNGs and APNG frames with runs of at least five identical rows can use PNG’s Up filter. Large scaled images use one compression pass and every RGBA byte is preserved.
- On filesystems without hard links, concurrent MCP saves publish each complete revision atomically. Existing revision IDs and snapshots remain readable.
- The grains guide shows how to copy the hourglass caps into a water preset while preserving the wood and water colours.
- Scene views and exports carry source compiler warnings with the name of the asset and its pass, including the saved bundle review.
- A scene asset error names its asset, pass and original input field. Multi-error replies keep every field.
- A scene export that cannot fit an aligned asset sheet identifies the asset, its pass and the grid change that fits.
- The schema, example and stack preset generators accept `--check` to report missing or stale files while preserving local edits.
- A clean example generation restores the reviewed four-way mage and ranger sources byte for byte.
- Generating examples restores the camp clearing scene, including its original layout and character references.
- Module notes link to the recipe, inspection and fluid functions that implement canvas limits, contact sheets, lighting and electricity.
- The physics model links its air, heat and grain descriptions to the modules that implement them.
- The live powder guide explains how to paint over an occupied cell and how to count the material that reached the board.
- The live powder guide gives the cell-centre coordinates for a one-cell brush.
- The fluid schema and guide explain how liquid emitters round each cell’s target fill to a whole particle.
- The liquid emitter reference explains how a submerged jet affects the water already there and where to put an outlet that feeds a pool.
- Live puff help explains why repeated liquid puffs can add zero particles and shows how to measure the actual change after a step.
- The live fluid guide explains when an emitter restarts and how to hold it off across later cycles.
- An empty liquid source now gives a working emitter setup for a live board fed entirely by puffs.
- Fluid sources past the combined frame limit now explain how to split independent lanes. The live guide shows how to compare them at the same coordinates.
- The gas guide and schema give wind acceleration units and measured starting values for a 64-cell board.
- The physics guide gives a reproducible slab example, explains how fracture sites repeat and shows how to read an empty break history.
- CLI preset listings reuse measured facts in a project’s existing `output` directory, including facts saved by MCP.
- Animation summaries retain every numbered group when the same name pattern has different frame counts or timing.
- `inspect --layers` selects foreground layers while keeping the complete `--under` backdrop, even when the two recipes share layer names.
- Stack inspection validates every frame name and composites the selected cells after sampling. It checks the combined pixel budget before allocating large composites.
- Inspection help distinguishes the selected preview frames from the whole-project diagnostics.
- A fluid shine field must be a field name in text. Other JSON values get the source path and accepted names.
- One-shot residue now counts visible effects drawn over a prop, including particles visible in a separately exported back or front animation.
- When a timed contact sheet exceeds its requested scale, `inspect --every` accounts for the scaled cell size before suggesting a new interval.
- The inspection guides explain how `maxCells` samples a timed sheet and how to use the suggested interval for a stack of previews.
- Importing a sprite strip past the PNG side limit now gives its dimensions and the column change that can bring it within the limit.
- The bodies guide gives the MCP work limit of 241 different frames at 1080p and the streaming command for longer matches.
- If an MCP preset listing stops, the error gives a direct preset lookup and the shell command for the full listing.
- Compiling a long powder clip checks its step and work limits before suggesting a sequence. The suggested command selects that clip at a rate its full duration can use.
- A stack's slices can be compiled when its baked headings would exceed a recipe's frame count or canvas budget. Slice output still validates the source's animation settings.
- An effect frame-count repair now keeps late emitter and shape timing valid. When one effect cannot be shortened enough on its own, the reply checks a set of counts together.
- Rigid-body work estimates now include the largest active growth power that can reach each body and its split copies.
- Compiling particle shine now draws one-shot lighting one frame at a time and limits the readings retained across a loop to 8 MiB.
- A malformed color in a linked palette now identifies its file and swatch without printing the file value. Recipe and scene palette overrides still take precedence.
- Preview now closes its listener and suggests an explicit port if every automatically assigned port is reserved by browsers.
- The shape regression checks each frame’s reported glow against its rendered pixels, including when both compiles return the same incorrect track.
- The full preset inventory test now covers an empty measurement cache and checks every advertised fact against the completed inventory, even on a busy runner.
- `pixel_render` with `listFiles: true` now includes optional GIFs, numbered sequence frames and the sequence metadata in its list of exported paths.
- Schema help now tells you when its suggested property path opens a further outline. The documentation check follows each CLI and MCP example to the final JSON.
- An MCP render check now includes the returned revision and the `changes` list in its suggested patch. You can send the size repair directly and render the corrected revision.
- The MCP patch examples now show where to read timing-only edits and when to expect a before/after PNG.
- MCP connection instructions and the craft guide now explain how to reuse a recipe revision in a scene manifest.
- Failed builds and `build --check` now send their complete JSON diagnostics to stderr. Successful builds keep their reports on stdout.
- Validating several files now sends the complete report to stderr when any recipe fails. It still reports every file in the supplied order.
- The build guide now explains how to read a stale output group. The documentation check runs its complete sample manifest and verifies which files change after a palette edit.
- The authoring and craft guides now supply the required output folder and frame rate when streaming a simulation to numbered frames.
- The README and game-integration guide show how to load Pixelbolt from CommonJS. The package check loads every public export synchronously on Node versions that support it.
- The sequence reference now identifies the options supported by scene shots and rigid-body exports.
- The cutout guide now tracks four visible pixels on its bundled character through every step of the walk.
- The pose expansion command in the public index now saves the editable source to the named file.
- The public index now gives the MCP call for the complete recipe JSON Schema and lists every source schema topic.
- The integration guide now identifies which material passes a scene actually exports for each asset.
- The top-down walk instructions now create the four-way actor source before inspecting its facings.
- The runtime stacking guide now explains why a ramp-lit slice stack can match a baked heading’s outline and have different tones.
- The effects guide shows how to align two slash layers so transparent pinholes stay closed as the effect fades.
- A build check that finds a hand-edited or unrecorded file tells you how to keep it or deliberately replace it on a subsequent build.
- Build errors found while rendering an invalid recipe identify its input and preserve the recipe field that needs correcting.
- The skill and craft guide now pass the scene file when exporting a bundle. Their examples check the previews, GIF, Godot parallax planes and Tiled map.
- The skill and authoring guide now use Lodekeeper’s shipped axle for their socket sweep. The CLI and MCP examples produce the same four-angle contact sheet.
- The colour and normal passes of a shipped scene can now be retrieved by their filenames with `pixel_compile` or `pixelbolt presets`. The lit forest-spirit scene renders identically through either route.
- The README now names the 16-location limit on clipping reports and shows where to find the omitted count.
- The patch references now explain where to find the affected pixels when a large edit or recolour returns a bounding box and colour counts. The public command index is exercised with a 64-pixel edit.
- Four CLI tests now resolve the temporary directory the same way as the child process. They failed on macOS when the system exposed that directory through a symlink.
- The quick start, craft notes and skill now explain how to fix the first structural validation error and how to read grouped errors from drawing operations.
- The frame-editing tutorial now points to the ten protected pixel corrections in the saved recipe and shows how to inspect their result on the complete frame.
- The four-direction knight tutorial now reviews and exports the pose file its preset command saved. The walkthrough checks all four walks in the Godot resource.
- The wave, fluid, rigid-body and crystal guides now give the MCP arguments that return the full JSON schema and explain how to get the shorter outline.
- Mirroring a walk now preserves its knee-lift measurement. The sprite-walk tutorial reviews both directions against the original rig and measures 34° on each side.
- The workflow's first scene tilemap now draws its water and shore cells. Its legend used a dot, which is reserved for an empty cell.
- The forced-export test now checks whether the filesystem can actually keep names differing only in case. It exercises that behavior on case-sensitive Linux, macOS and Windows directories and always checks that a user's `photo.PNG` survives export.
- CLI tests now check the reported file locations with temporary folders both inside and outside the checkout. Twelve tests expected absolute paths for files the CLI reports relative to its working directory.
- The cutout tutorial saves the right and left walk reviews in separate PNG files, so both strips are available for comparison.
- The quick start now shows the hero's template walk and the four-direction knight's rigid walk cycles with the review command each rig supports.
- Opening “Characters and motion review” in the authoring guide now returns the rig and gait-review instructions. They appeared under the preceding cutout section, leaving the requested topic empty.
- The README's figure walkthrough now opens the shipped hero rig. Its preview, editable poses, draft views and run review work from a fresh checkout.
- The Studio’s quick guide, its Frames dialog, Parts view and scene page, and the effects, fluid and powder labs say how to type the commands they show in the portable folder: `.\pixelbolt` on Windows, `./pixelbolt` on macOS and Linux. The quick guide gave only the source checkout’s command.
- A preset search for `torch` or `campfire` (`pixel_help` with `"topic": "presets"` and `find`, or `pixelbolt presets --find`) lists the small `torch` and `campfire` presets with lines that say what they lack and name `wall-torch` and `campfire-stones`. Their lines read only "Torch: gas." and "Campfire: gas.", and asked for a wall torch, three of four agent jobs compiled the 16 x 32 `torch`. Studio's Fluid lab shows the same notes.

## 0.22.0 (2026-11-27)

### Text in more scripts

- The `text` operation draws Cyrillic (Russian and Ukrainian), Japanese hiragana and katakana, every modern Korean Hangul syllable and 165 ideographs of game menus (numbers, directions, elements, and words such as 開始, 終了, 設定, 魔法, 回復, 宝箱). Hangul syllables and ideographs are drawn in a 9×9 cell that starts one row above `y`, always 9 wide; every one of the 11,172 syllables is a picture of its own. An ideograph outside the set is an error that names it. `hasGlyph(character)` tests whether the font draws a character. [Guide](docs/agent-guide.md#operations).

### Four-direction characters and a lit camp

- Two more four-direction presets beside `four-way-knight`, 24 × 24 each: `four-way-mage` stands and walks in four directions and has `cast-down`, and `four-way-ranger` adds `aim-right` and `aim-left`. Every pixel is a palette colour, and each left frame is its right frame mirrored pixel for pixel. Start from `pixelbolt presets four-way-mage --out mage.poses.json`; `presets --find four-way` lists all three.
- `examples/camp-clearing.scene.json` is a lit night camp made straight from sources: the knight walking, the mage casting and the ranger walking, each with a normal pass derived in place, a clearing from `meadow.autotile.json` and the `campfire.fluid.json` fire under flickering firelight with `lighting.dither`. `pixelbolt scene examples/camp-clearing.scene.json --image <camp.png>` draws it.

### Scenes from sources

- A scene asset, or its `recipe`, may be a source: a `.poses.json`, `.autotile.json`, `.fx.json`, `.fluid.json`, `.wave.json`, `.crystal.json`, `.powder.json` or `.bodies.json` file beside the scene, the same source inline, or a saved source revision over MCP. `scene`, `gif <scene>` and `pixel_scene` compile it first, reading its palette files beside it (inside the root over MCP). 0.21.0 stopped with `scene.assets.<name>: its recipe pass has invalid dimensions`, so each had to be compiled to a recipe first. Stacks were already compiled in place.
- A scene asset's `normal` takes a `pixelforge-normals` source, as a file or inline; without `recipe` it derives the pass from that asset's own colour recipe, so a changed sprite needs no separate normal compile: `"normal": {"format": "pixelforge-normals", "version": 1, "bevel": 2}`. Any normals source's `recipe` may name a source file, such as a `.poses.json`, which is compiled first (`compile hero.normals.json`, `render --normal hero.normals.json`, `pixel_compile`, `pixel_render` with `normal`). 0.21.0 refused it with `normals.recipe: expected a recipe, not a pixelforge-poses source`.
- `lighting.dither` (0 to 1) feathers each band of scene light into the next through `lighting.pattern` (`bayer4` by default, or `bayer2`, `bayer8`, `noise`, `value` or a matrix of ranks), using only the colours the hard bands use. The pattern belongs to the scene, so it holds still while the camera pans, and a placement at `scale` 4 dithers in its own 4 × 4 blocks. A scene without `dither` is lit as before.
- `scene --image` and `pixel_scene` give `colors`, how many colours the drawn frame has. A scene GIF with more than 256 colours in a frame is still refused, and the refusal now gives that frame's unlit count, what the lighting adds (its mode, bands and lights) and the translucent placements that blend there, with what to change: fewer `lighting.bands`, `lighting.dither` to soften the rings, fewer coloured lights or `lighting.mode: "ramp"`.

### Normal passes

- A normals source's `detail` takes `{"amount": 0.5, "ignore": ["k", "d"]}`: the listed palette keys (outlines, eyes, markings) lie flush on the rounded surface while lighter colours still stand out. A listed key that no frame draws gives a warning; a key the recipe lacks, a transparent key or a key listed twice is refused with its path. A number works as before.

### Fluids

- An emitter's `repeat` fires its `burst`, or its `start` to `end` window, every `repeat` frames, as copies of it at `start`, `start + repeat` and so on would. In a looping effect `repeat` must divide `frames`, and a repeating `rate` emitter needs `end`, with `end - start` less than `repeat`. A one-shot stays quiet before `start`. [Fluid emitters](docs/art-workflow.md#fluid-emitters-and-forces)

### Command line

- `pixelbolt validate a.json b.json …` checks several files in one call. The reply is `{"ok": …, "files": [...]}`, with an entry for each file that has its own `ok` and its summary or error, and the exit code is 1 when any file fails. `-` cannot be one of several files. One file is checked and replied to as before.

### Refused now

- `compile --animation` or `--slices` with `--draft-views` or `--expand` is refused; 0.21.0 ignored them (`compile --expand --slices` printed the expanded source). `inspect --motion` refuses `--every`, which 0.21.0 ignored. An `--offset` with an empty item, such as `4,`, is refused; 0.21.0 read it as `4,0`.
- `pixel_compile` refuses `slices` with `draftViews` or `sequence`, and `metadata` with `sequence`, which 0.21.0 ignored. `pixel_inspect`'s `beside` takes 1 to 8 revision ids; 0.21.0 also took an empty list and more than 8.
- A stack whose animations make frame names that differ only in case (`Walk` and `walk`) is refused. 0.21.0 compiled them.
- Over MCP, a file that a document references (a palette, a scene asset, a normal pass or its recipe) is refused past 16,777,216 bytes, the request limit. The CLI reads one of any size, as before.

### Fixes

- `pixelbolt gif - --out <new.gif>` takes a scene on stdin and writes the whole scene, as `gif <scene.json>` does. It read stdin as a recipe and stopped with `project.format: unknown field`.
- `gif` on a source file, such as a `.fluid.json`, says to compile it first and gives the command, and `inspect --reference` compiles a source file, such as a `.poses.json`, before comparing. Both stopped with `project.format: unknown field`.
- `inspect --beside -,-` is refused with "Only one input can use stdin" before anything is read, as are two inputs on stdin among `--under`, `--track`, `--pose-sheet` and `render --normal`. `--beside -,-` read stdin twice and failed with `stdin is not JSON`.
- A patch, or an `inspect --reference` comparison, of two large frames (2048 × 2045 with a renamed frame) draws as many before and after rows as fit one PNG and gives `omitted` for the rest. It failed with `image: the contact sheet would be 4102×4096 pixels`.
- `compile --frames` (MCP `frames`) that merges frames past 60,000 ms holds the merged frame at 60,000 ms and warns. It made a recipe that was refused with `project.frames[0].duration: expected an integer from 1 to 60000`.
- Three sources that stopped with `Cannot read properties of undefined` or a refusal now compile: a liquid with `heat` and a `strand` look layer, a thin polygon body drawn with `subpixels` above 1, and an iso stack with `cell` whose slices are one cell wide (1 × 2 or 2 × 1; it was refused with `stack.pivot: ground pivot must be inside the slice`).
- A change path with a bad escape inside quotes, such as `frames["bad\x"]`, is refused with `changes[0].set: invalid quoted key`. It failed with a bare JSON syntax error.
- MCP errors name the argument at fault where a Node error came back: `pixel_import` with a `data` or `path` that is not a string, and `pixel_inspect` with a `beside` that is not a list. `pixel_inspect` with `view: "motion"` or `"walks"` on a source revision that is not a pose source, or with a source revision as `reference` or in `beside`, says to pass the compiled recipe's revision; these stopped with `project.format: unknown field`.
- With `beside`, `pixel_inspect`'s MCP Apps preview shows the stacked comparison; it played the first recipe alone. The `pixel_scene` listing gives `scale` up to 16 (it said 8, though the server took more), and the `poseSheet` description shows × where it showed `Ã—`.
- The MCP server saves revisions where the output folder cannot make hard links, by copying the file. 0.21.0 failed the call with the link's error.

## 0.21.0 (2026-11-25)

### Four-direction cutout walks

- Scan every phase of an editable cutout with `inspect --view walks` or `pixel_inspect` using `view: "walks"`. The report gives native coordinates for concealed joint gaps, exposed boot shafts and possible transfers of ink to a foot. It also describes standing openings and which layer covers a crossing. [Blind trial and editable characters](evals/walk-review/results.md).

- Corrected detached rear boots and loose side-view heels in the Mage, Knight and Ranger walks and the knight preset. Restored missing shoulder and wrist pixels in the [Lamplighter and Watchmaker walks](showcase/lantern-walks/).
- Track selected standing pixels through a cutout walk with `inspect --motion … --track mask.json` or `pixel_inspect`. The review identifies unexpected owners and reports which layers cover the intended drawing at each step. Use `keepWith` in the cut manifest to assign an outline shared by equipment and a moving limb. [Guide](docs/agent-guide.md#when-a-boot-crosses-a-carried-prop).

- PNG cutouts accept `extendFeet` on a facing to keep short boots connected under a moving coat. The editable source preserves the supplied standing pixels. [PNG authoring guide](docs/agent-guide.md#cutout-walks-from-a-png).

- Pose sources accept `walkCycles` to animate drawn front, back and profile poses. Name the feet and optional arms, then compile eight steps per direction through the CLI or MCP. A side cycle can generate its mirror. [Authoring guide](docs/animate-your-sprite.md#four-direction-walks-from-drawn-parts) · [Three animated characters](showcase/four-way-walk/).

### Fixes

- A `loop: true` cloth made straight into video frames (`pixelbolt sequence`, or `sequence` on `pixel_compile`) now keeps cycling for as long as `--seconds` or `--loops` asks, as its compiled recipe does. It played once and held its last pose, so the shipped `flag` froze for the second half of a two-pass clip, and `--loops 2` was refused.

### Tile set previews

- A recoloured variant's copy on the test map no longer replaces the template of a variant named `as-<that variant>`, so the preview shows both. The exported tiles were never affected.

## 0.20.0 (2026-11-23)

- Agent Plugins 1.0.0 clients, such as Codex and GitHub Copilot CLI, can load the repository's new `plugin.json` and `mcp.json`; that server keeps its files in the plugin's data folder, and `pixel_render` replies with their absolute paths. The skill now lives in `skills/pixelbolt-pixel-art/`, the folder name the Agent Skills spec requires for its name.

### Sprite stacks: a solid drawn in slices, seen from every heading

- A stack shades its own faces: declare `ramps` (strings of palette keys, dark to light) and each face draws a key lighter toward the `light` and a key darker away from it. Boxes keep three clean tones; barrels, towers and pitched roofs shade as surfaces. A stack without `ramps` is drawn as before.
- `"projection": "iso", "cell": 1` draws a stack in the pixels of an isometric tile map: sixteen slice cells are a 32×16 tile, a cube is the `box` operation's block, and at headings 0, 90, 180 and 270 every cell corner is on a whole pixel, so pieces on neighbouring cells join with no gap or overlap.
- A stack has moving `parts` and `animations`. A part is a solid of its own that rides a socket and turns about its axis by any angle: a lid on a hinge, sails on a shaft, a gun on a swivel, a leg from a hip. An animation keys sockets and poses by frame, with easing and a duration for each frame, and is baked at every heading as `<name>-<heading>`, or `<name>-<direction>` with `directions`. Four moving starters: `iso-windmill`, `iso-chest`, `iso-cannon`, and `iso-villager`, who walks and idles in eight named directions.
- A game looks a stack up by heading. A compiled stack's recipe has `headings`: the frame at each heading, each animation's name there, and the way the stack's front faces on screen. The atlas carries it as `meta.headings`; `player.js` gains `nearestHeading`, `headingFrame`, `headingAnimation` and `headingToward`; the Godot `SpriteFrames` carries it as metadata, which the addon keeps and its new `headings.gd` reads. Any recipe may declare `headings`, so a character drawn facing eight ways is looked up the same way.
- A stack's slices export as a sheet for a game that stacks them itself: `pixelbolt compile car.stack.json --slices` (`pixel_compile` with `slices`). Side paint and a light fixed to the stack are drawn into the cells. `player.js` gains `drawStack`, which turns the slices to any heading (at a quarter turn the picture is the baked frame, pixel for pixel), and the Godot addon gains `sprite_stack.gd`, a node that does the same from the imported sheet.
- A scene on an iso ground exports isometric maps. `scene.tmx` is an isometric Tiled map: flat iso tilemaps are tile layers at their own columns and rows, and placements are objects placed in Tiled's isometric coordinates, with every layer offset so Tiled's grid lies on the ground. `tileset_iso.tres` is an isometric Godot TileSet whose tiles stand on their diamonds as the scene draws them.
- Six shaded starters at the map's pixel size: `iso-crate`, `iso-barrel`, `iso-pine`, `iso-cottage`, `iso-tower` and `iso-wall`, a length of battlement one tile long.
- A scene placement stands on a map cell with `"on": "<map>", "cell": [column, row]` in place of pixels. An iso map's `heights` raise its cells into terraces (`rise`, `solid`, `surface`), and whatever stands on a raised cell rises with it and keeps its place in the draw order. A placement on a cell moves with its map's `parallax`, and on a sorted map it is sorted with it. What stands on a cell of an iso map is drawn with that cell, and a placement wider than a cell in pieces, one for each cell under it: the ground never covers a building, and a cliff beside it covers only the part behind. `examples/iso-hamlet.scene.json` is a terraced hamlet placed entirely by cell.
- Tapered paths bend at named joints and carry attachments in the fingertip frame. Wing membranes follow two posed ribs and keep their veins painted on the surface. Use CLI `inspect --pose-sheet` or MCP `pixel_inspect.poseSheet` to compare named poses across fixed camera headings. [Rimefiend’s crystal index claw](showcase/rimefiend/README.md)

- Inspect a socket through a full revolution with the camera locked. Use `inspect --rotate spindle,0,0,90,180,270` or the MCP `pixel_inspect` tool for a contact sheet. In Studio, choose **Lock camera** and scrub the spindle on [Seamrunner](showcase/seamrunner/README.md).

- Stack surface reliefs lift curved ridges from the painted voxel hull and shade them from a palette ramp. [Surface relief authoring guide](docs/agent-guide.md#raised-surface-detail)
- Named stack contours link reusable rows of 3D points into painted, optionally mirrored surfaces. [Rimefiend’s profile study](showcase/rimefiend/README.md) shows the lips and eyelids through a half-turn.
- Stack facets and named, animated attachments keep machined edges, the reel and the tether aligned through a turn. Glass voxels and facets export with real partial alpha. [Lodekeeper animation and atlas](showcase/lodekeeper/faceted/README.md)

- A drag in the stack editor is one undoable stroke. The selected heading updates first and other headings bake between gestures. Named decals support mirrored placements, and a face eraser reveals earlier paint. Pin a wheel in Studio or run `pixelbolt inspect examples/copper-rally.stack.json --pin south,12,10,90` to compare five neighbouring angles.

- Sprite stacks render solid slices at 4× resolution by default and keep exact palette colours. Side paintings follow the visible surface around a turn. Studio can paint a face, set the brush depth and scrub headings. Isometric stacks share a ground anchor and sort with other scene actors. [Copper Rally turntable and pit lane](showcase/copper-rally/README.md) · [Authoring guide](docs/agent-guide.md#sprite-stacks)

### Air pockets that keep their air

- The last of a glugging bottle runs out instead of leaping back up to the bottle's roof. A pocket's air was lost in two ways. One that split off a piece just as that piece opened to the outside shared its air by the pieces' sizes, so all outdoors took nearly all of it; one that closed round open air and a small pocket kept only the small pocket's air. Either left the bottle at the hardest pull the gas law gives. Air now goes with the cells that hold it: a split shares it by the cells each piece keeps, and open air that a pocket closes round comes in with it.
- A film of liquid up to four cells thick between two pockets, or a pocket and the open air, lets air through until their pressures differ by no more than the film's own weight. Pocket air is soft, so a stretched pocket beside a fresh one threw the film between them up the bottle. A film at rest never holds more than that, so resting pockets (an upturned cup, air under a shelf) keep their air as before.
- A pocket draws air up through liquid that hangs under it, as bubbles. Air used to get into an upturned bottle only as one slow finger up its neck that stayed joined to the outside, so the bottle hollowed out under a cap of water hanging from its roof, and each time the finger let the stretched pocket's pull go, the soft air threw the cap back up: the level climbed by a third of the bottle in the middle of the pour. Now, where liquid is held under a pocket with air beneath it, air passes up to the pocket at the rate an opening that wide trades air for liquid, and `air.bubbles` shows it climbing from the opening. The water stays at the bottom with the air over it, and the level only falls. Nothing passes through liquid in free fall, or past evening the two pressures, so pockets at rest keep their air as before.
- The [glugging bottle](examples/glug.fluid.json) preset draws its pour all the way down. Where the water falls as a trickle a particle wide, thinner than the density draws, the glass filled with nothing falling into it; a `strand` layer in the water's colour draws it. Its glass is four pixels wider, since the bottle held more than the glass and ran it over, and its bubbles rise at 2.5, so they climb through the bottle instead of crowding in its neck. Every other fluid preset renders as before.

### Pixelbolt for Godot: an editor addon

- The Godot addon imports recipes as resources. Copy `addons/pixelbolt/` into a project (this release carries it as `pixelbolt-godot-0.20.0.zip`), enable **Pixelbolt**, and a `*.pixel.json` file (Godot 4.5 and later) or a `*.pixelbolt` file (4.3 and later) imports as `SpriteFrames` for an `AnimatedSprite2D`, or as a `TileSet` with **Import As → Pixelbolt TileSet**. Any source `pixelbolt compile` accepts is compiled first. It runs your own Pixelbolt CLI: nothing is bundled, and `npx` stays off unless you allow it. Tested headlessly on Windows and Linux with Godot 4.3 and 4.7.2. [The editor addon](docs/game-integration.md#the-editor-addon-recipes-as-spriteframes)

### Examples

- **Animate a sprite you already have** ([guide](docs/animate-your-sprite.md)): the `sprite-walk` example turns one 32 × 32 side-view PNG into a walk and an idle facing right and left, by a recipe whose rest pose is the PNG pixel for pixel. Its drawn parts hang on invisible carrier bones, since the motion templates move only a mass body and bone limbs. The guide gives every command, from `import` to the sheet, atlas and Godot `.tres`, and the two review workarounds a left walk and a renamed frame need today. The presets listing no longer calls a drawing hung along a hand bone from its start a prop "in hand": only one attached at the bone's end is held.

### Fixes

- A filled polygon is its outline plus every pixel centre inside it. The fill sat half a pixel up and left of its own outline, which left a pinhole one step inside every right edge sloping down-left (29 on a 45° triangle) and a stray pixel outside every left edge sloping the same way. A filled `polygon` drawn by 0.19.0 gains those pinholes and loses the strays; nothing else moves.
- A tile set's own preview map (`preview.rows`) is refused at compile when a row is wider than 256 tiles, the most a preview or a scene's tilemap holds. With tiles under 16 pixels such a row used to pass compile's checks and then fail the preview's render (which `pixel_compile` always draws) with an error naming `project.frames[0].ops[0].rows`, a path the source never wrote. The schema gives the limit.
- A falling-sand source on the `sandbox` base that names one of the starter materials (say `wood`) replaces it whole, as before; when the replacement breaks one of the starter table's own reactions, the error now names your material and that reaction ("powder.materials.wood: this replaces the starter table's wood whole, and the table's reaction of fire and wood (its ignite) then fails: wood does not burn ...") with the three ways out. It used to name `powder.reactions[1]`, an index into a list the source never wrote.

## 0.19.0 (2026-11-20)

- Recipes can draw filled or outlined polygons from editable vertices. A frame can move several layers together with named `groups` offsets. In inspection, `alpha-blend` identifies off-palette colours made by translucent paint or layer opacity, with `palette` reserved for directly drawn colours. The [Midnight Ramen recipe and animation](showcase/midnight-ramen/README.md) use all three features.
- A part drawn once in the project's `parts` (up to 2,048 `polygon`, `line` or `pixel` operations around a `pivot`) can be placed on any number of layers, mirrored about its pivot with `flipX` or `flipY`, and scaled per axis by a number or by a named track in `scaleTracks`, keyed in milliseconds with easing, with a layer `delay` so one part can follow another. The [Eclipse Moth](showcase/eclipse-moth/README.md) beats four wings from two drawings with one nine-key track.

- **The pixel art skill's description leads with effects.** With a 79-skill game-dev catalog installed beside it, Sonnet reached the skill on 11 of 16 effect prompts (explosions 0 of 4) and Haiku on 1 of 24, and the jobs that missed it wrote their own drawing script. The description now names fire, explosions, splashes, smoke, water, magic spells and sparks first, says they are simulated, and says to use it before writing a drawing script by hand.
- **`pixelbolt/terrain`'s `layeredTestMapRecipe(recipe, layers)` works without its options again.** 0.17.0 gave it a `rows` option and dropped the default for the options object, so a library call with two arguments threw `Cannot destructure property 'background' of 'undefined'`; the CLI and MCP server always passed one and were not affected.
- **Exports deflate four to five times faster.** Every PNG and animated PNG was compressed at zlib's level 9, and deflate took most of a big export: `render --out` of a recipe at the full 4,194,304-pixel frame total that barely compresses (16 frames of 1024 × 256 noise) took 11 s. They are now compressed at level 6, zlib's default, and the same render takes 2.4 s. Over the shipped examples deflate is 4.3 times faster and the PNGs 8% larger (15% for the noise); the pixels are the same, checked with Pillow and ffmpeg, but the files' bytes differ from earlier releases. `scripts/bench.mjs` has a budget case for that render (`export/bundle-full-total`).
- **A `[*]` patch that ends at a named item passes over the lists without it.** `{"insert": "frames[*].layers[target]"}` (and a `set` of the same path) stopped the whole patch with `frames[1].layers has no item named "target"` when one frame had layers but none of that name; such frames are passed over now, as a `remove` already did and the guide says. An insert through `[*]` that ended in a key (`frames[*].layers.top`) named a garbled path (`frames[0].layerstop[-]`); it gets the plain path's message.
- **`inspect --beside` fills a stack's gutters in one pass.** The gutter colour was set pixel by pixel, 16,777,216 calls for a full stack (about 140 ms); it is now written once and doubled, as the other sheet fills do (about 7 ms). The stack's bytes are the same.
- **`gif.scale` past 16 is refused at once.** 0.18.0 checked every GIF's pixel budget before the 1 to 16 range and counted down one scale at a time, so `pixel_render` with `gif: { scale: 1e20 }` ran to its 50 s limit (and the calls queued behind it waited), and a scale such as 99 was told "gif.scale 90 is the largest that fits", which the next call refused. Such scales get "expected a whole number from 1 to 16" again, and the CLI's `--gif-scale` takes 1 to 16, as `--scale` does.
- **A forced re-export removes the lit SpriteFrames it no longer writes.** With a normal pass the SpriteFrames draws through `<name>.canvas.tres`, so it was not known as the earlier export's: re-exporting the recipe as stills with `--force` left the old `<name>.tres`, still listing the old animations. It goes now, and is listed in `removed`; one Godot has saved over stays. The CanvasTexture and the normal maps stay when a later export drops the normal pass, since a file an editor saved may still draw through them.

## 0.18.0 (2026-11-18)

### Found by the review before this release

Four reviewers read what changed since 0.17.0, each told to prove a finding by running it: the effect compilers and the light, the core and the exports, the command line with the MCP server and the importer, and every text against the tool. No exported file had a wrong pixel, nothing wrote outside the workspace, and the server never stopped. What they found is fixed here, each with a test that fails on the code before.

- **`inspect --beside` refused stacks that fit.** A 100 × 4096 still beside four sheets of 16 cells, which 0.17.0 drew, was told to `compare at most 4 other recipes`, the four that were asked. A sheet whose one cell is taller than the height the stack's sheets share cannot be cut to it; it now keeps the least it can take and the others share what that leaves. Only stacks that were refused change; with `--every`, some hold at a smaller every for the same reason.
- **Stills on a trimmed sheet had no export budget.** Every frame is also written whole to `frames/` at the sheet's scale, a trimmed atlas stays small, and stills (and frames no animation plays) are in no animation's count: 40 stills of 128 × 128 at scale 16 made 167,772,160 pixels of frame PNGs, held in memory at once. Past 67,108,864 the export is refused with the largest scale that fits.
- **A fluid's light lies on the pixels a rigid body is drawn on.** `shine`'s `colors` and `dark` were laid on a body's solid cells, not its drawing, which is turned as a sprite is and, with `subpixels`, finer than the cells: a turned crate had the light's dark on empty pixels beside it and part of itself unlit. The light now reads the frame's own drawing of the bodies. A live runner also cuts its light into bands from the numbers a compiled frame keeps, where light that stood exactly on a threshold fell in the next band.
- **An effect's parts compiled alone keep the whole effect's warnings.** `compile --animation buff-back,buff-front` compiles only the parts, and lost what the whole effect is told: an edge it is cut off at, a one-shot's last frame, a loop that jumps or is thinned unevenly, and with `light: true` the parts' `light` point. 0.17.0 gave all of them, since it compiled everything first. The whole is reviewed again and nothing more is delivered.
- **A refusal no longer compiles the source dozens of times.** An effects refusal confirms the route it names by compiling the source again, and a count turned down on a layer's `frames` was not counted as a try: one refusal compiled a 256-frame source about 90 times, 39 s where MCP stops a call at 50. A refusal now compiles it again six times at most.
- **The one-shot warning names the right frame for a child emitter.** For one that spawns where its parent's particles land or while they live it said one frame later, and it named children that cannot reach the last frame.
- **`saveAs` knows a lit export's Godot CanvasTexture.** `pixel_render` judged `<name>.canvas.tres` as a SpriteFrames, so `overwrite` could replace a SpriteFrames file with a CanvasTexture and would not replace its own earlier copy, and a saved copy named textures that were not beside it. It is a kind of its own: it replaces only a CanvasTexture and names the saved sheet and normal map relative to itself, and a lit export's saved SpriteFrames draws through a CanvasTexture saved with it. Saved without one it draws the plain sheet, as before, and its `saved` entry now says what to save to keep it lit.
- **`render --normal` with `sheet.trim` was refused for an atlas that is never written.** The normal pass was packed by itself before being drawn on the colour sheet's cells, and a normal pass has a flat background, so every frame is full: `an atlas of 6144×6144` where both sheets are 384 × 384.
- **A scene placement of a long asset was refused for a `step` the scene never wrote.** The default step, the frame's size at the placement's scale, was held to the ±4096 of a written coordinate, which a 1024-wide asset passes at scale 5.
- **Replies that named a fix the next call refused.** `pixel_render` named the GIF scale one animation's GIF fits at (4) where every animation's GIFs together fit at 3. A grid import's note said `20 keeps them all` for 20 cells of 1024 × 256, where the frame total holds 16. `--frames is given twice` advised `--frames 4,6` to `compile`, `gif` and `import`, where it is a count. `inspect --max-cells` counted 45 cells of 1024 × 256 where the same sheet without it shows 60. A GIF whose side passes 65,535 pixels said `invalid dimensions`; it names the scale that fits.
- **`inspect --under` where it was dropped.** `--under` and `--guides` are drawn in the `--beside` recipes' cells too (two recipes with the same pixels looked different); `--stack` and `--under` are refused with `--motion`, where they were ignored unread; and `--out` never writes over the file either was read from, even with `--force`.
- **Help.** `pixelbolt help terrain fill` is the terrain's `fill` (it answered that the autotile schema has no `fill`, a property `help terrain` had just printed). Over MCP, a schema part that is a topic under another word is sent on by the topic and part it stands for (`topic "autotile"`, `name "terrain"`), which every client can send, since the tool's own list of topics does not name the aliases; and a `name` that is no text is refused by its path.
- **Smaller:** `compile --preset` of a tile set refuses `--frames`, `--size` and `--animation` as the same source by its file does (the `meadow` preset was thinned to 4 of its 188 tiles); `render --look` on a recipe named `look` no longer draws its contact sheet over the sprite sheet, `look.png`; `pixelbolt constructor` is an unknown command, not `names.find is not a function`; a bodies canvas drawn finer and a compiled powder grid are refused for the 256 pixels their simulations hold, not because "an animation is at most 256 a side"; the guide's presets paragraph names the powder and autotile sources; and the plugin evals' mock reply lists `frames/<frame name>.png` and no `folders`.

### Light that spreads from what shines

- **Light that spreads from what shines (`shine`).** A fluid effect's fire now lights what is round it. `shine` floods light from the hot gas through the picture on every frame, so it moves with the flame and has no shape of its own: solid obstacles drink it (lit on the near side, dark inside, shadowing what is behind them), decorations take it by how far they are, and it eases from frame to frame and closes with a loop. Its colours go on drawn obstacles (`colors`, and `dark` where no light reaches, so a thing drawn fully lit is seen by what the light leaves dark), on the gas's own smoke (`smoke`) and on the empty pixels for a wall behind the effect (`wall`). A see-through disc drawn round a flame keeps one shape and reads as an aura; this is the light the game Tetherbore uses for its tunnels, in the new `src/light.js`. The live runner draws it too.
- **Light for particle effects (`shine`).** A `pixelforge-fx` effect now has the light fluid effects got: `shine` floods light from the pixels the effect draws in its brightest colours (`keys`, each with its power; a layer, a particle, a trail, a sprite's own pixel or a tint to that colour all count) through the picture on every frame, so it moves with them and has no shape of its own. Its colours go on the sprites the effect draws (`colors`, and `dark` where no light reaches), on whatever else it draws that does not shine (`smoke`) and on the empty pixels for a wall behind it (`wall`). A sprite listed in `solid` is lit on the side the light comes from, dark further in, and shadows what is behind it. The light eases from frame to frame, a loop's runs on through its seam, and an effect with a back and a front keeps each side's light with it (a stand-in's stays in the whole effect: the game lights its own character). An effect without `shine` compiles exactly as before. The new `stone-portal` preset (72 × 88, 24 frames, a loop) shows it: a portal whose glow lights the inner faces of its stone arch and leaves the outer sides dark. `help workflow "Light in an effect"` has the guide.

### Effects drawn as finished assets

- **Five effects drawn as finished assets.** `wall-torch`, `chimney-smoke` and `campfire-stones` (64 × 96, 32 frames), `fireball-explosion` (96 × 96, 30 frames: a flash that swells into a ball of flame, throws sparks and burns out from its edge inward) and `cannon-smoke` (128 × 64, 44 frames: a muzzle flash, then a thick cloud of round puffs that billows out of the barrel, lifts and thins away). Each draws the thing its gas comes from in full, with see-through smoke, and the four with fire are lit by `shine`. An agent that finds a preset close to the request delivers it as it ships, and the small opaque `torch` (16 × 32) read as plain beside larger, layered effects; `torch`, `smoke-puff`, `explosion`, `fire-explosion` and `campfire` stay as they are, for small sprites and the Aseprite extension. The Fluid lab lists the five, and the workflow guide says how they are built.
- **Three finished one-shot effects: `frost-nova`, `teleport-in` and `coin-sparkle`.** A frost nova on open ground (144 × 96, 24 frames): a flash, a ring of frost that leaves a see-through sheet, small ice behind the front and a crown of tall ice where it stops, all melting away. A teleport-in (96 × 128, 23 frames): circles drawing in, a column of light that thickens, flashes on an `arrive` cue and bursts away. A coin sparkle (64 × 64, 14 frames): a star, a ring and twinkles. Each ends on an empty frame, whatever its seed, and is listed in the Effects lab. They are the three particle effects Pixelbolt's results lost on in the comparison with pixelfx; no judge has compared the new ones.
- **Three finished looping effects: `electric-arc`, `ice-crystal` and `forest-waterfall`.** An arc that crackles back and forth between two metal prongs and lights them as it strikes (96 × 72, 24 frames); a cluster of ice crystals with a slow pulse of cold light from its heart and sparkles twinkling across it (96 × 80, 32 frames); and a waterfall over a mossy rock ledge with streaks, foam, spray, a pool and a little mist (96 × 112, 24 frames). Each is a seamless loop at any seed and is listed in the Effects lab. The arc and the crystal use `shine`, so their light is seen on the prop and has no shape of its own. Like the frost nova, the teleport-in and the coin sparkle, they are effects Pixelbolt's results lost on in the comparison with pixelfx; no judge has compared the new ones.

### One-shots that end

- **The spell and water one-shots end on an empty frame.** Thirteen shipped effects could still draw on their last frame, so they cut off where a game ended them. The healing circle stood whole in its darkest colour (566 pixels), the fire explosion's smoke was cut off mid-shrink (255), the lightning strike's scorch stayed (95), the five water effects ended with drops in the air (33 to 124), and the meteor and the hero's teleport kept a few pixels; the slash hit and the lightning and poison areas of the spell library ended empty only at the seed they shipped with. Each now runs until its last particle is gone and ends empty at any seed. Most got the frames their longest life needs: the fire explosion 16 → 19, the healing circle 18 → 21, the hero's teleport 14 → 18, the geyser and the dome 16 → 18, and the whip, the ring, the curl, the meteor and the lightning strike one more. The healing circle's ring now dissolves through its dither and the scorch breaks up. Their earlier frames are unchanged or differ by a few pixels. Two things are left as they were: `swing-trail`, whose smear is tied frame for frame to the swing it follows, and the particle examples (`effects.fx.json`: sparks, dust, leaves, shards), whose compiled recipe is part of the frozen baseline and still ends with 3 to 17 pixels. A test holds every other Effects lab one-shot to an empty last frame at its own seed and at another, at both ends of the Strength control.
- **The compile warns when a one-shot effect is cut off.** A `pixelforge-fx` one-shot whose last frame still draws anything is cut off where a game ends it, and that was only a number in the metadata (`residue`). It is now a warning that names what can reach the last frame, by how the effect is written: an emitter by its last spawn and longest life (a particle born in frame t with a life of L is drawn through frame t + L − 1), a child by its parent, an emitter whose particles have no life, a layer whose `frames` run to the end. A sprite the effect draws (a prop, a stand-in) is not counted, in the warning or in `residue`. `residue: true` on an effect says its last frame is meant to stay (debris at rest, a mark on the ground) and stops the warning; `swing-trail` has it, and so do the four particle examples in `effects.fx.json`, whose pixels are frozen. An effect of yours that ends with pixels on screen will now warn when compiled.

### Frames up to 1024 pixels a side

- **Animation frames up to 1024 pixels a side and 262,144 pixels.** A full-screen 320 × 180, 480 × 270 or 640 × 360 overlay (rain, snow, fog, a vignette) is one recipe or one fx source, not pieces side by side with a seam: an animation frame, a scene asset and an imported frame may be up to 1024 pixels a side and 262,144 pixels (512 × 512 and 1024 × 256 fit too), and a PNG imported whole, with no `--frame` or `--atlas` (MCP `frame`, `atlas`), may be a still up to 4096 pixels a side and 4,194,304 in all, as a recipe's still may, a tall, narrow one too (100 × 4000: its grid is cut into tiles of at most 1024 rows). All of a recipe's frames still hold at most 4,194,304 pixels, and the error says how many of that size fit (72 of 320 × 180, 18 of 640 × 360). Grids, symbols, frame `pixels`, `paint`, patch `move` and `copy` reach across the bigger frame; a sheet keeps 8 columns up to 512-wide frames and fewer beyond, so it stays within 4096 pixels wide, and the Canvas player lowers its scale to keep its canvas within 8,192 pixels a side (preview.html fits narrow windows); for a 1920 × 1080 request on an animation, `check` offers the canvas nearest the current one at a whole `sheet.scale`, or 640 × 360 at `sheet.scale` 3 for the most detail. Pose, bodies, crystal, normals and compiled powder sources keep 256 a side, and fluid and wave sources 128. The normals compiler's refusal of a recipe over 256 now says that a bigger scene asset takes a normal pass drawn as a recipe of its own size.
- **Big frames get short replies, and a scale too big names one that fits.** A scale too big for a render's sheet or atlas, a GIF, an export's GIFs together or a scene GIF is refused with the largest scale that fits, where it gave a bare limit (a sheet past a PNG's 16,777,216 pixels said only `atlas exceeds 16,777,216 pixels; reduce scale or columns`). `compile --frames` (MCP `pixel_compile` `frames`) now works for an fx source authored at a screen size, whether or not its frames fit the total: its frame total and its 20,000 operations count only the frames kept, so a 640 × 360 frost nova of 24 frames compiles with `--frames 18`, and the refusal names the `frames` that fits. `inspect --diagnostics` past 8 frames keeps three rows, frames with findings first, then frames whose only finding is off-palette colours, then the most corners and strays, and lists their findings, still names every empty frame, and adds up the rest in `findingTotals`: by code, naming the frames when a code is in 8 or fewer, and off-palette colours by colour, up to 8 named with how many frames each is in and the rest counted, then the frames that have them when they are 8 or fewer (`"#ff00ff in 2 frames; in f33, f43"`); the CLI's `--full` lists everything. A 48-frame 320 × 180 rain with trails and splashes replies in about 2.5 KB. With `--beside`, the CLI shortens the inspected recipe's diagnostics the same way, where it printed every frame's, and leaves out `duplicate` findings (a frame the same as an earlier one) as a single inspect does. A one-shot animation's diagnostics row has no loop `boundary`, since it never plays its last frame into its first. `--native` (MCP `native`) on a sheet already at scale 1 replies `native: "same as sheet"`, with no `nativeSheet`, `nativeImage` or `.native.png`. `inspect --beside` shrinks sheets, tallest first, by lowering their scale or thinning their cells, only when the stack at the automatic scale would pass 8,000 pixels tall; a sheet whose one row is still too tall for its share is refused at `beside`, saying to compare fewer recipes or show a smaller region. With `--every`, a stack that cannot hold the cells is refused once, naming the sheet refused at the every asked and what it holds there, and one every the whole stack holds, climbing from the every asked: 64 × 64 × 48 beside 256 × 256 × 64, in frames of 100 ms, at `--every 10` gets `a256x256x64.json: 6400 ms at one cell per 10 ms is 640 cells, and a sheet holds at most 256; stacked with the others, choose every 31`. The every named holds, but a smaller one can hold too: whether an every holds does not rise steadily with it. A motion review may take a grid other than 4 columns and draw its arcs at a lower magnification to fit a trajectory it used to leave out, for frames of any size; nothing it showed before is dropped. Its reply has `sampling` (`total`, `shown`, `omitted`, `method`) only when cells were left out, and no longer `omitted: 0`.
- **Full-screen effects and mistyped calls say what to change.** With `--animation` (MCP `animation`), an fx source's frame total counts only the effects that animation plays, so one direction of a spell set authored at a screen size compiles. `gif` with `--size` and `--animation` (a recipe or `--preset`) still compiles every animation and places the window by all their drawing, and keeps only the one it plays when all the frames would pass the frame total on the new canvas (`gif --preset fire-spells --size 320x180 --animation impact`) or the preset is refused whole. `--frames` thins a loop at an even step only when it divides the loop's frames; otherwise the fx compile warns that the loop stutters and names counts that keep an even step (48, 32 or 24 for a 96-frame loop), never 3 or fewer for a loop of 24 frames or more, where it says to give the loop a multiple of the count. `compile --help` and MCP `pixel_compile`'s `frames` say so. A scene whose assets pass their 4,194,304 pixels names how many frames of the largest asset fit beside every other asset and pass (31 of 480 × 270 over a backdrop of that size, 15 when the overlay also has a normal pass), to make in its source rather than thin unevenly, and says what all of an asset's passes need (`snow needs 8,294,400 with its normal pass`). A scene GIF still plays at 25 fps unless `--fps` (MCP `fps`) is given, and when 25 holds some placement's frames (those its sequence cues play too) for uneven numbers of GIF frames, a note names a rate from 8 to 25 fps that holds each for a whole number (`fps 20` for 100 ms frames, which 25 shows for 120 and 80 ms by turns); with no such rate it says nothing. A patch that would take a frame's corrections past 262,144 is refused with operations that do the same (the frame's, its top layer's, or a new top layer's when the top one is offset, translucent, recoloured or sorted), and says which corrections still draw over them: the recipe's own (removable) and what each earlier change of the call adds, counted by who owns each entry, so a removed entry comes off its owner. A `grid` change's refusal of missing or malformed rows names the canvas's own bound, its height up to 1024 (`expected 1–16 equal-width rows` on a 16-tall canvas, where it said 1–256). More than 1,024 particles alive at once is refused with the peak and each emitter's share of it. An fx refusal names a route checked against the limit it reports where it can: a release share, the drawing-operations route and the counts past 256 frames are confirmed by compiling the source with them, while an effect's own frames and the loop frames named for the frame total do not yet allow for emitters that start past them (following one can end in a `start` refusal). A sprite's `release.share` is the largest that fits frame by frame, with its children (the emitters whose `from` leads to it) counted as part of it, and is named once the effect simulated with that share holds; where even a share of 0 does not fit, the reply names the frame in which the other emitters alone keep more than 1,024 alive and their counts there. A `frames` count is confirmed by simulating again and divides every loop it thins, and is named only when it keeps at least half of what fits and does not thin a loop of 24 frames or more to 3 or fewer; otherwise the reply names the frames to give the loop first (`or compile with frames 72 … once the loop has 144 frames` for a 146-frame 320 × 180 rain, `or give the loop 72 frames` for a 73-frame one), also where no count divides every loop because one loop's frames are prime (`frames 42 fits … once e0's loop has 84 frames and e1's 84` for loops of 59 and 60 frames). Past 256 frames it says how many must go and, once the source compiles at those counts, what fits together, keeping each effect past its emitters' starts (`so 96 must go, and the others alone make 304 (e1 256, e2 48), leaving e0 none: e0 16, e1 184 and e2 40 of their own frames fit together; then frames 8 fits` for three 480 × 270 loops whose bursts start at frames 0, 174 and 36); where they don't compile, it names the effects, their frames and how many must go, with no counts, and past the 80,000 operations a compile may simulate it names what each effect before took (`77,632 taken by the effects before it: e1 77,632`, at most four named) and that effect's frames as a route. A mistyped CLI option names the nearest one (`--frame` gets `--frames`), and `inspect`, `render` or `validate` given an fx, fluid or other source says to compile it first (a scene: `scene` or `gif`). `help` given a command's name (`help inspect`) says its options are in `pixelbolt inspect --help`.

### A scene in Godot plays its animations

- **A scene's `scene.tscn` plays its animated placements.** A placement that stands still and plays an animation of more than one frame (a 320 × 180 rain overlay, a torch) was baked into its plane as its first frame, while `scene.tmx` animated it. It is now in no plane: `scene.tscn` gives it a `Parallax2D` of its own where it comes in drawing order, with an `AnimatedSprite2D` per copy that plays the animation from the start on its asset's `sprite_frames.tres` (the hazed copy's for a hazed placement), and `alignment.json` lists it under `sprites`. Stills stay baked. A placement that moves, follows `sequence` cues or changes anchor between frames is still baked as it is at the start, and the export now warns about it. Copy `assets/` beside `scene.tscn` and `planes/`. `scripts/verify-godot.mjs` checks the sprite's place, every frame's pixels as the camera pans and its playback at the recipe's times in Godot 4.7.2.

### One call where there were several

- **A one-row strip without guessing a patch.** `render --columns <n>` (MCP `pixel_render` `columns`) lays the sheet out n frames across, 1 to the frame count, as the recipe's `sheet.columns` for that export (kept in the bundle's copy of the recipe and the revision MCP returns), so a single strip of 12 frames is `--columns 12`; a `check` whose sheet only needs other columns says to render again with that option. A patch `set` one field into a missing top-level `sheet`, `palette`, `symbols` or `animations` starts that object, so `{"set": "sheet.columns", "value": 12}` works on a recipe without a sheet (one level deep, never a list). `expect` with `rows` or `columns` at the top level says they go in `expect.sheet`, both together when both were given: `{"sheet": {"columns": 64, "rows": 1}}`.
- **`inspect` lays frames over one another (P-167).** `--stack body,body+plate+fin` (MCP `stack: [["body"], ["body", "plate", "fin"]]`) draws each group in one cell, the first at the bottom, as a game stacks separate frames; the cells take every other option as frames do. CLI `--under ground.json:tile` draws that frame of another recipe under every cell, repeated: a sprite on the ground it will lie on. Agents had been writing their own image scripts to see either.
- **`drawFrame` turns a frame (P-168).** The Canvas runtime's `drawFrame` takes `rotate` (radians, about the anchor), with `flipX` mirroring about the same point, and its notes say where to draw what turns so each art pixel stays a clean square: on a canvas at the screen's own resolution, with `scale` 3 or more.
- **`pixelbolt help terrain` (P-169).** `terrain` is read as the autotile topic's terrain part, and `tiles` and `tileset` as the autotile topic, in the CLI and by the MCP server's `pixel_help` (its `topic` list names `autotile` alone, so a client that checks arguments against the list sends that, with `name: "terrain"` for the part); `src/terrain.js` and `src/autotile.js` point there. Agents drawing ground tiles from another project had read the compiler's source to find the names of its fills.
- **`import --atlas` takes Aseprite-style atlases (P-159).** An atlas whose `frames` is an array with a `filename` each (Aseprite's "Array" export, and what effect tools that copy it write) or a hash keyed by names such as `torch 0.aseprite` was refused, because a recipe's frame names allow no spaces or dots. Such names now become portable, unique recipe names in order (`torch 0` and `torch 0.aseprite` are `torch-0` and `torch-0-2`; a name that was already valid keeps its spelling); per-frame durations are kept; `meta.frameTags` become animations (forward, reverse, pingpong and pingpong_reverse), so an atlas with tags that imported before now brings its animations, and one whose tags name frames it doesn't have is refused by the tag's path; and a `meta.pixelfx` block's `loop: false` and `pivot` become one-shot animations and the recipe's `anchor`. A grid import (`--frame`) says how many empty cells it left out, and `--frames N` (MCP `frames`) keeps the first N cells, empty ones included, for a one-shot effect's blank end frames. A sheet with more than 256 colours no longer lists its plain transparent pixels one by one, so its recipe is a fraction of the size; hidden colour under alpha zero is still kept.
- **A falling-sand clip goes straight to video frames, past 256 frames (P-110).** `pixelbolt sequence sand.powder.json --out frames --fps 30 --size vertical` (and MCP `pixel_compile` with `sequence`) now steps the grid as its frames are shown instead of compiling a recipe first, so a clip may have up to 18,000 `frames` (a recipe holds 256) on a grid up to 1024 pixels a side (a recipe's canvas is 256), within the same 20,000 steps and 200 million cell steps. The command line writes each frame as it is made. Every frame is the one the compiled recipe shows: a clip that fitted before gives byte-identical PNGs, with `loops`, `step`, `seconds` and `background` as before. `sequence.json` now says `"source": "powder"` with the clip's name, and `ended`: the step the grid reached, each material's cells and whether it had settled. A clip of more than 256 frames given to `compile` or `render` is told to use `sequence`. `powderFrames(source, clip)` from `pixelbolt/powder` is the same stepping for a program.
- **A render's reply names its frames folder, and `folders` is gone.** `render`, `scene`, `pixel_render` and `pixel_scene` list the frames as one `files` entry, `frames/<frame name>.png` (and, past 16 animations, `animations/<animation name>.png`), where agents had found the frames only by listing the folder. The `folders` field, which counted the files in each folder, is removed: the counts are in `frames` and `animations`. A client that read `folders.frames` reads `frames` instead.

### The MCP server

- **The MCP server speaks the 2026-07-28 handshake (P-136).** A client on the 2026-07-28 spec opens with `server/discover` and then sends stateless requests carrying its protocol version and capabilities in `_meta`, with no `initialize`; the server answered "Initialize the server first", so a client pinned to 2026-07-28 (the MCP TypeScript SDK v2's `{ pin: '2026-07-28' }`) saw no tools. `server/discover` now answers with the supported versions (2024-11-05 to 2026-07-28), the capabilities and the instructions, and `tools/list`, `tools/call` and the viewer's resources are served per request, the viewer only to a request whose capabilities ask for it; malformed `_meta` gets -32602 naming the fields, and an unknown version -32022 with the supported ones. Clients on the 2025 handshake get the same replies as before.
- **`pixel_render`'s `saveAs` never writes over a normal pass's files (P-171).** With `normal`, the files the normal pass was read from (a normals source's recipe file or shared palette, and the files behind a revision it names) were not among the inputs `saveAs` protects, so `overwrite: true` could replace the normal pass's own recipe. They are protected now, as the colour recipe's own files are and as the CLI's `render --normal` already did.

### Reported faults, fixed

- **A trimmed sheet's normal map lines up with its colour sheet (P-172).** With `sheet.trim`, `render --normal` (MCP `pixel_render` `normal`) packed the normal pass by its own pixels, so two frames with the same normals but different colours (a recolour, a hit flash) shared one cell in the normal sheet and the frames after them moved: the SpriteFrames and the atlas read the colour sheet's cells, so those frames took another frame's normals, and only the two sheets' sizes were compared. The normal sheet is now drawn on the colour sheet's own cells. Frames whose colour pictures are the same share one cell, so the export stops if their normals differ there, and names the two frames.
- **A frame palette that changes nothing says so (P-166).** A frame that continues another with `from` and sets a `palette` but draws nothing of its own is the same picture again: `from` carries exact colours, and a frame palette recolours only the frame's own drawing. A game's lit fuses and glinting relics were written that way and never showed. `validate`, `inspect`, `render` and their MCP tools now warn, naming the frame and how to recolour (stamp the symbol again, or `copy` from the frame with `remap`).
- **An autotile variant that names a longer palette key renders its test map again (P-170).** A variant palette such as `{ "a": "blue" }`, where `blue` is a palette key, compiled its tiles but stopped `autotile --preview` (and MCP's autotile compile) with `unknown palette character "b"` in 0.17.0: the test map's copy of the template wrote the whole key name in every cell. It now draws that colour from a spare key, as it does for a hex colour.

### Read in more languages

- **The README in Portuguese and Russian.** `README.pt-BR.md` (Português) and `README.ru.md` (Русский) summarize the English README like the other translations, and also name the crystal and falling-sand compilers, their `pixel_help` topics and the Powder lab. Every README's language line links all seven, llms.txt lists them, and the npm package ships them.

## 0.17.0 (2026-11-14)

### Bodies that turn keep their pixels in video

Reported from a published video: a monkey swinging on a rope was "extremely distorted". A body's picture was turned on the world's own pixel grid and the frame then enlarged, so at any angle off a quarter turn some of its pixels were dropped and others drawn twice, each a block ten video pixels wide: of the monkey's 70 pixels, up to 18 lost and 20 doubled in a frame.

- **A match's video frames draw its bodies at the video's pixels.** `pixelbolt sequence match.bodies.json --size vertical` (and MCP's `sequence`) now draws bodies and ropes at the size the frame is enlarged to: every pixel of a picture stays a whole square that turns and moves with the body, at its exact place and angle. No pixel is lost at any angle, a body under 6 pixels shows its turn, and `subpixels` is not needed for video. The territory, obstacles, cloth and heads-up display are the world's pixels as before. `sequence.json`'s `placement.drawn` says how many times finer the bodies are drawn. A sequence made from the compiled recipe is the sprite sheet's frames enlarged, as before.
- **`bodiesFrames(source, effect, { scale })`** does the same for a program that enlarges the frames itself: the image is `scale` times larger each way. Sprite sheets, GIFs and a `scale` of 1 are unchanged.
- **A ball's picture can roll.** A circle's `symbol` stays upright (a face keeps looking out); `rolls: true` turns it with the ball, for a cheese wheel or a boulder that read as sliding. At whole pixels its round outline stays exactly as drawn and what is inside goes round.
- **Where each named body is, every frame, on a long match.** `bodiesFrames(...).figures()` and a sequence's `sequence.json` carry `paths` (`[x, y, angle]` a frame, as a compiled effect's metadata does, with no 256-frame limit), the frame everything came to `rest`, and the warning for bodies that start overlapping. The command's reply says where each `ended`.
- A motion smear and a trail drawn at a video's pixels are sampled along their sweep as the source's own pixels are, each sample filled finer: sampled every half a video pixel, a sword's smear took half a second a frame.

### Found by the review before this release

- **An MCP call takes a shorter match as a sequence.** Bodies drawn at the video's pixels cost about twice what enlarging the sprite sheet's did, so a match the old limit let in was simulated for 50 seconds and then stopped. One call now draws a third as many pixels of a match (241 frames of a 72 by 128 board at 1080 by 1920); a longer one is refused at once, naming the command line, which has no limit. A frame is also drawn faster than it first was: each of the world's rows is enlarged once and copied down.
- **A trail at a video's size is laid as rows.** As a list of cells, a trail's disc drawn 256 times larger held hundreds of megabytes for as long as the server ran, and took seconds a frame.
- **A translucent body is the colour it is in the sheet.** Drawn larger, it was laid over the territory cell under it, where the sheet shows the ground through it.
- `bodiesFrames` refuses a frame taller than a still as it refuses one wider; `createBodiesSequence` with options that are no object says so; the autotile test map's recoloured copies stay inside the palette's 256 colours.

### Bodies that hung in the air

- **A tower past its balance keeps tipping.** A column standing a few pixels past its last support turns so slowly at first that its crates stayed under the sleep speed for 12 frames, fell asleep mid-tip and held the tower half a degree over, hanging there for good. A body that is still gaining speed, frame after frame, no longer falls asleep.
- **A body asleep on ice falls when the ice melts.** Only a hard obstacle that came or went woke a sleeper; soft ground (ice, a fluid's sand at rest) that goes from under one now wakes it too. Ground that arrives beside it still lets it sleep.
- **A weld or hinge to the world holds the body where it starts.** With no anchor on the world's end, the joint was fixed to the canvas corner (0, 0), so a cage of bars welded to the world tore apart on the first frame. A hinge or weld now takes the point under the body's own anchor; a distance, rope or spring to the world must name its point, and says so.
- **The bits of a weightless body can fall.** A shell built of `weightless` pieces holds its shape until it is hit, but the bits that broke off floated beside it. `breaks: { ..., "fall": true }` gives them weight.
- The bodies guide says what was met by building: a box is at most 64 pixels a side, a polygon's `at` is its centroid, `spinDrag` is 0.02 unless set, an event's frame already shows its effect, and a starting `spin` does nothing to a box that stands on the floor.

### What breaks a body goes through it

Reported from a video that could not be made: a heavy ball dropped down a shaft of five crate floors stopped on the first, in each of 124 setups.

- **A body breaks before its knock is solved.** It broke after, so a crate held on two ledges had already taken the whole of the ball's speed. What breaks a body now meets its pieces, and goes on through them as its weight allows.
- **Fresh pieces grip nothing.** The pieces of a body fit each other exactly, so with friction the ones left on the ledges locked as an arch and held the ball up for good (a solve run to convergence gave the same). A piece has no friction for its first 12 frames and takes it back over the next 8.
- **A knock passes through what can't break.** A ball that landed on a loose plank lying on the next crate passed no knock on, since the plank and the crate met at no speed. A body that can't break, pressed from one side, now knocks what it touches on the other with that weight behind it; a crate dropped on rubble breaks as it would on the floor under it.
- The ball of the shaft now breaks all five floors. `crate-smash` is thrown a little lower: the ball goes through the pane without losing its line, ploughs through the bottom row and the pyramid comes down on it.

### Falling sand: no left or right, and pools that level under what floats

- **A source drawn mirrored runs the mirrored way as often.** One lake between two dams gave way at its left dam first in 61 of 64 runs, whichever dam stood there. A resting liquid with nowhere lower to go moved only its row's way (left on even rows, right on odd), its look for somewhere lower stopped at the next cell of its own kind, and rows were read left to right and right to left by turns. A liquid now drifts toward its nearer bank, looks past its own kind, and each row is read one way or the other by a draw. On the reported lake the wooden wall lets the water through first 32 of 32 times both ways round; a block of water on a table runs off its two ends alike (158.6 cells left and 158.1 right over 512 seeds, where it was 110.8 and 212.0).
- **A pool levels under what floats on it.** Steady rain into a gorge piled the river in a V, 18 rows higher against the walls than in the middle: ash from a burning bridge floated on the river, and a resting liquid moved sideways only into empty cells, so water that ran down the walls and sank through the ash could go no further. What floats on a resting liquid (a lighter powder or liquid: ash, oil) is now as air to it. Under a row of ash the river rests level, where it rested 18 to 20 rows apart.
- Every falling-sand preset is redrawn, since every frame moves with the order rows are read in; each tells the story it told.

### Fluid fixes: rafts, pistons and arcs

- **A light body comes back up, and a raft carries its load.** A raft 0.4 as dense as water, pushed under by a crate, stayed on the tank floor after the crate rolled off, or hung mid-water under it. The level a body floats at was read as ending under any other solid in the column beside it, so the water above counted as a load on it. A crate standing on a wider raft read no level at all. And a body in a liquid met other bodies with its own mass alone, so a light raft held a load up with under half its lift. Stacked bodies now float where their weights and the water they displace say; a load too tall for its raft still tips it. `crate-splash` and `hot-stone` land a frame or a pixel differently.
- **Liquid an obstacle closes on is squeezed out, not removed.** A piston that came back against its chamber's end wall, a crusher that reached the floor, a gate shown in a channel and an obstacle that jumped onto a pool all deleted the liquid there. It now moves to the nearest open cell out of the gap, sideways or up, never through another solid. A pocket sealed on every side leaks past the obstacle that shuts it, in one frame: give a moving part a way out for what it squeezes, or stop it a pixel short, if that should not show. Smoke in such cells is still lost.
- **Plasma: a link whose midpoint falls in its own end's cell is left as it is.** It was parted and rejoined, which held the next link back a step from splitting. The four plasma presets' arcs take slightly different paths; `jacobs-ladder` has a new seed, since under its old one the arc now climbed lopsided.

### Reported faults, fixed

- **An effect's light track could hold one frame's glow in every frame.** Twice in CI, under Node 24, two compiles of one effect differed: in one, every frame's `glow` was the last frame's, with its place and colour right. Nothing in the code writes that; the engine's compiled code had shared one number between the objects of a loop. The track's entries are now built by the JSON parser, which cannot share them.
- **A symbol particle never draws below its `floor`.** Its middle pixel was kept on the floor, so a symbol three pixels tall hung a row under it, and a spinning casing came to rest a row lower upright than lying on its side. None of it goes below the floor now, in flight or at rest.
- **A pinhole where two bands meet is filled.** `cleanup.strays` (and a recipe's `cleanup` with `strays`) filled an empty pixel only where all eight neighbours had one colour, so a hole on the edge between two bands of one body stayed open: a liquid's depth bands flickered with transparent specks, and an outline drew a dark dot round a hole inside smoke. An empty pixel closed in by drawn ones now takes the colour most of them have, and so do the two cells of a hole that touch at a corner. Fourteen shipped effects change by a pixel or two in a few frames.
- **A liquid emitter's pulse is said as it is.** A liquid is never fuller than full, so at `rate` 1 a pulse only dips; the schema and the guide said strength "rises and falls". (Letting the high half speed the jet was tried: it changed the waterfall, potion and honey presets, so the behaviour stays.)
- **A path emitter's timing is said as it is.** The spawn centre moves at one speed along the path's whole length; it is on the first point at `start` and on the last at `end`, the frame after its last spawn. The schema and the guide said "timed as a layer's keys are", which read as a point a frame.
- **The autotile test map shows palette variants in their colours.** Every variant was drawn in the base palette, so a set with a blue variant showed a test map with no blue. A variant that only recolours is now drawn in its own palette (the frames of an animation stay one template).
- **A figure with no valid canvas width is refused in words** (it threw a RangeError where its bones have outlines), and so is a body instance or part named `constructor`, `toString` or `undefined` where its name is looked up (a TypeError).
- **The palette report names a key once.** A key holding a space that shares another's colour was listed under `same` and under `unused` too.
- **`[-]` after `[*]` in a patch path** gives the message it gives without `[*]`; it was read as an item named "undefined".
- **A scene sequence's hint to author the scene at the size that fills the frame** is offered up to a scene's own limits (1024 a side); it stopped at 256.
- **`powder.schema.json` describes a material's `above` and `below`**; the generator took the texts and dropped them.
- **`pixelbolt import --embedded` refuses `--frame` and `--padding`**, which it took and ignored. **`pixelbolt validate` on a source** says it is a source and how to check it, where it called its first field unknown. **`pixelbolt sequence` of a match takes `--loops 1`**, as its help lists.
- The playground: typing while a download is prepared no longer says "Waiting for edits…" over a download that goes on; `?engine=` works only on a loopback page (a published page shares its origin with its host's other sites); the page's own script policy is `'self'` (it loads nothing from jsDelivr itself, its worker does).
- **A territory `split` that leaves teams unequal shares is warned about.** 19 rows between two teams start one of them on 10, on a board that looks even; the compile's warnings and a match's `figures().warnings` now say so, with the cells each team starts on.
- The figure memory check in CI no longer holds a frame count that a deliberate change moves. The bodies guide says what catches people out: canvas and box limits, what `hits` counts, sleeping bodies that hang, loops with no gravity, and that a tiny change can flip a match.

### Found where an agent looks

Six more routes run cold (animated water tiles, an isometric storeroom, a wolf from the fox rig, a vase that shatters, a parallax background, and a contributor finding five places in the code from the repository's map). All delivered; the water run rewrote the Godot TileSet by hand to animate it.

- **Tile sets are presets.** `presets --find tile` (MCP `pixel_help` with `find`) lists `ground`, `meadow` and `shore` with what each is, and `compile --preset shore` compiles one. They were files the search never showed.
- **A shipped scene answers to its name** where a source is read: `presets iso-glade --out <new.scene.json>` saves the isometric glade, and says how to fetch the assets it names.
- **Animated tiles are said.** An autotile source whose `variants` differ only in palette or duration, with no `animation`, gets a warning that names the line to add. The water run had exactly that and exported three tiles scattered at random.
- An animated tile set's compile reply gives a `tilemap` legend that names the animation (`{"animation": "lava-{mask}"}`), where its list of frames drew stills in a scene; and its forty-six animations, alike but for the mask in their names, are one counted line (`"lava-{n}"`), as any four or more such are.
- A scene export keeps the modules of its replay page in `player/`, so the folder's top level is the scene and what an engine takes (`scene.tscn`, `scene.tmx`, `planes/`, `assets/`). Three runs called a dozen `.js` files among them noise.
- **An outline that surrounds nothing warns.** A frame's ops and each of its layers are buffers apart, so an outline among the ops of a frame drawn in layers drew nothing and said nothing.
- Diagnostics leave out `duplicate` findings unless `--full`: a pose a cycle passes twice is no finding to act on, and two runs called the list noise.
- The craft notes gain animated tiles and a parallax background (placements' `parallax` and `haze`, a keyed `camera`, and what `scene --out` writes for Godot).
- For contributors: `docs/modules.md` is a sentence a line, so a search returns the sentence that matched (an entry was one line of up to 3 KB, which a search tool dropped), and `AGENTS.md` says what to run after changing a file its table did not name.
- The check's `oneRow` note is gone again: one run wanted it and two called it noise.

### One call where there were several

Six more routes run cold by a first-time agent (a camp scene from three presets, a UI kit, a grass-and-sand tile set for Tiled, a barrel with a normal map for Godot, an imported PNG cut to five colours, a campfire). All six delivered; these are what they went round.

- **A scene as a GIF.** `pixelbolt gif <scene.json> --out <new.gif> [--scale 4] [--fps 25]` and MCP `pixel_scene` with `gif` write the whole scene as one looping GIF, through its duration once. The run that needed it wrote numbered frames and reached for ffmpeg, and the server's instructions now say a scene is how several animated things share a picture. Its notes name the placements whose loops the scene's duration cuts, with the duration that holds whole loops of them all, and the one-shot animations that restart where the GIF repeats.
- **`render --scale 4`** (MCP `pixel_render` with `scale`) enlarges every exported pixel: the recipe's `sheet.scale` for that export. "A PNG at 4x" took a patch and a second render, and two runs tried `--scale` first.
- **A sprite with its normal map.** `render <recipe> --normal <normal recipe or pixelforge-normals source> --out <dir>` (MCP `normal`) writes `<name>.normal.png`, `<name>.normal_y_up.png` and a Godot `<name>.canvas.tres` beside the sheet, and `<name>.tres` draws through it, so a `PointLight2D` shades the sprite with nothing to set up. Before, colour and normal came out together only from a scene export.
- **A cylinder's normals.** A `pixelforge-normals` source takes `"axis": "vertical"` (a barrel, a pillar, a trunk) or `"horizontal"` (a log): each row is a slice of one cylinder, leaning across the axis and never along it. A barrel came out as a dome and was patched by hand.
- **A two-terrain tile set drawn as your own map.** A `layers` set takes `preview.rows`, a layer's key in each cell, as a single-terrain set does; it was refused. Its compile reply carries the `tilemap` a scene needs, which had to be written by hand.
- A corner tile map exactly the size of its scene no longer reports the half cell its tiles reach past the map as "drawn pixels clipped at scene bounds".
- The craft notes gain **Lit sprites** (the route above, and which option says what a form is) and a note on UI pieces (9-slice margins, states as frames); the skill routes to both. A preset search that finds nothing says what presets are, where "try another word" drew four searches for a panel, a button, a heart and "ui".

### Cloth that waves, in a loop

- A `pixelforge-bodies` effect with `"loop": true` is cloth in a wind that repeats every `frames` frames. It is blown, undrawn, until a cycle ends where it began, so the last frame leads into the first, and its animation loops. The metadata's `loop` says how many frames that took and how far the seam is from closed; a cloth that never settles gets a warning that says what to change. A loop holds cloth pinned to points or to fixed bodies that stay still: a body that falls, a joint, a rope or a pin on keys plays once, and the error names which the effect has. Every effect was one-shot before, so a flag could not be a game's looping sprite.
- A cloth's `ripple` draws it swayed by a wave that travels from its held end to its free end, `ripple` pixels high there, with `waves` of them along the cloth. A simulated sheet that the wind pulls taut stays nearly flat, which is why the flag preset was a rectangle that barely moved; the ripple is what reads as cloth in a wind. It turns a whole number of times in a loop.
- A cloth can carry a design: `fill` takes a ramp for each character, `{"b": ["d", "b", "l"], "g": ["G", "g", "y"]}`, and the `mask` rows draw the cloth with those characters, so a stripe or a cross moves and shades with the folds. A second cloth laid over the first drifted from it.
- The `flag` preset waves in a 24-frame loop, pinned along its hoist. New preset `banner`: a tattered cloth with a gold stripe, hung from a rod, swaying in a loop on a transparent background; its `mask` cuts the ragged hem and draws the stripe.
- New preset `lantern`: a lantern on a chain from a beam, pushed by a gust, swings and settles. A chain (`"look": "chain"`) given an `outline` key is drawn link by link in its two keys by turns; with one key it was a faint dotted line.
- The rigid-body presets say what they show ("A lantern on a chain swings and settles: what hangs from a beam, such as a sign or a pendulum") before what they are made of; the listing gave only the count of their shapes, so a search by subject found nothing.
- What hangs and swings is easier to find: the server's instructions, the quick start and the craft notes say a lantern on a chain or a sign is a body on a rope or a hinge, and a preset search for a word of that kind (`chain`, `pendulum`, `hinge`, `cloth`) that no preset's name or description holds names the rigid-body presets.

### Smaller steps

- A patch path takes `[*]` in an `insert` too: `{"insert": "frames[*].ops[0]", "value": {…}}` draws a prop behind every frame of a compiled effect in one change. It was refused, and twelve frames took twelve changes.
- `pixelbolt presets <name> --out <new.json>` saves a preset's source alone, ready to edit and compile. Printed, the source sits inside the reply, and every cold run that changed a preset wrote a script to lift it out.
- A change written with a field a patch does not have (`{"op": "set", "path": …}`) is answered with the shape of a change.
- The craft notes say how to draw a figure in four directions seen from above, and that one frame as a picture is already in a render's `frames/` folder.
- `boolean`, which four modules each had a copy of, is one function in `authoring.js`.

### Look and refine before delivering

- The server's instructions, the quick start, the skill and the craft notes' Effects checklist ask the agent to look before it delivers: write down what the request names (the subject and where it is, how it moves, its size and colours), compare the frames with it, fix the worst difference and look again, at least twice for an effect or an animation. A preset is a first draft, delivered as it ships when it shows what was asked or the user named it; the skill said to deliver a preset as shipped first. In a benchmark of twelve effect requests, Sonnet delivered a first draft or a nearby preset in about nine turns and a blind judge preferred a rival whose guide has the agent look and fix three times; on four of those requests, a blind judge preferred what Sonnet made with the new text in three.
- **Library users get the check too.** `readExpect`, `checkDelivery` and `briefCheck` come from the package entry (`import { checkDelivery } from 'pixelbolt'`), so a tool that bundles Pixelbolt checks a render against what was asked, as `render --expect` and `pixel_render`'s `expect` do. The entry had no check, and the exports map refuses `pixelbolt/src/check.js`.

### The playground opens every source

- **Wave, crystal, falling-sand and rigid-body sources open in the playground** by link, by Open file and from a PNG that carries one, compiled in the page with the linked engine, and the editor keeps the source. Each compiler loads only when a source needs it, so links to older engines still open; a source on an engine older than its format (wave 0.9.2, bodies 0.12.0, crystal 0.13.0, falling sand 0.14.0) says which version it needs.
- **`pixelbolt share` links the source itself**, no longer the grids it compiles to, so long presets fit a link: hut-fire's went from 148,528 characters (over the 16,384 limit) to 644. Its reply drops `compiledFrom`.
- Links and PNGs of these four kinds open only where this change is: Pixelbolt 0.16.0's `import --embedded` and a playground deployed before it refuse them, as they refused these sources before.

## 0.16.0 (2026-11-12)

### The check knows the sprite sheet

- `expect.sheet` checks the sprite sheet the user named: its `width` and `height` in pixels, or its `columns` and `rows` (`{"rows": 1}` for a one-row strip). A grid wraps at 8 columns unless the recipe sets `sheet.columns`, so a sheet of 10 or 12 frames came out in two rows while every other check passed (5 of 8 such requests in one benchmark). The fix names the `sheet.columns` that makes the asked sheet with the fewest empty cells, carrying the frame-size fix's scale when both miss, and turns `sheet.trim` off for a trimmed atlas. When the default grid wraps into more rows and nothing asked about the sheet, `delivered.sheet` says so.

### MCP replies name this release

- A bodies match too long for one call, and a `pixel_compile` with `sequence` stopped at the time or memory limit, now name the command line of the server that refused it, `npx -y pixelbolt@<its version> sequence …`, not an unpinned `npx -y pixelbolt`, which fetched whatever npm's latest was. `createBodiesSequence` takes the command as an option; library callers keep the plain one.
- `pixel_help`'s description names the `powder` schema topic, which it served but never listed.

### Tiled plays every looping animation of a sprite

- A Tiled tileset of a sheet with no terrain (a sprite's `tileset.tsx` in a scene export) left out, without a word, any looping animation with a frame an earlier animation also used, though the second only had to start on a frame of its own: `walk` [a, b, c] then `idle` [c, d] animated `walk` alone, and `iso-tiles`' `water-late`, the water four frames out of step, played nowhere. Every looping animation now plays from its first frame, in whichever order they are listed, and that frame keeps its tile weight as a probability; where two start on one frame, or one doesn't loop, a tile set's own `.tsx` says which it left still, as a sheet with terrain does.

## 0.15.0 (2026-11-10)

### Found by the review before this release

- A patch summary's colour changes left out the frames that changed sixteen pixels or fewer: recolouring the knight's plume reported 15 of its 45 pixels.
- A scene image at a scale that passes what one PNG holds says which scale fits; it said "Invalid PNG dimensions". The scale runs from 1 to 16, as the option's own error said, not 8 as the help did.
- `inspect --beside` names the recipe that lacks the frame or animation asked for, and `--palette` says its counts are over every frame whatever the view shows.
- MCP `pixel_import` with a `path` names the recipe after the file, as the command line does.
- `compile` of a tile set with `--size` says what `autotile` says; a PNG given where a recipe is expected is told so.
- The command-line help names `inspect`'s `--layers` and `--reference`. The skill no longer says `sequence` takes a preset, and the craft notes no longer run `--motion` and `--view parts` together.

### Joints, ropes and cloth for rigid bodies

Contributed by alesisce in #124.

- A `pixelforge-bodies` effect takes `joints` (distance, rope, spring, hinge and weld, between two bodies or a body and the world, with anchors, angle limits and a `break` impulse), `ropes` (a chain of small hidden links between two anchors, drawn as a rope or a chain, that sags and can break) and `cloths` (a grid pinned to points, keys over time or bodies, with wind, gusts, collisions and tearing, drawn in palette shades). Existing sources compile to the same pixels: the seven earlier bodies goldens did not move.
- Five presets: `rope-bridge`, `wrecking-ball`, `ragdoll`, `flag` and `cape`.
- Found by a review before the release and fixed: a cloth pin with two or more `keys` crashed the compiler; a rope of many links hung stretched (73.7 pixels for 50 at 64 links, now 52), which a solver pass for each link of its longest chain cures; a `limit` on a weld, `stiffness` on a rope joint, a joint or rope with both ends on one body, a pin given two ways of being placed and a second pin on one particle were accepted and ignored, and are now refused by name.
- Changed on the way in: a rope's links are given the weight to hold what hangs from it unless the source sets `density`. With the default a ball two thousand times a link's weight stretched the rope and fell to the floor, so the wrecking ball stopped beside its pyramid; it now swings through it, as on a rigid joint. The presets were retuned and looked at (the bridge hangs clear of the ground, the ragdoll's still tail is cut, the flag is loose enough to ripple, the cape hangs from the shoulders), and the new modules read numbers with the shared helpers.

### Which keys colour what, labelled comparisons, a level from rows

- `inspect <recipe> --palette` (MCP `pixel_inspect` `palette: true`) lists each palette key with its colour, its pixels and the layers or pose parts it colours, a ramp's keys together dark to light: for the fox, `R r o y` on the chest, hips and head, `v w` on the tail tip and bib. Two agents asked for a colour variant rendered the sheet and guessed which keys were the fur.
- The rows of `inspect --beside` carry their names in the image, above each sheet.
- An MCP call with an option the tool lacks is told which one and what the tool's options are (`pixel_compile has no option "palette"; its options are source, preset, size, ...`); it said "Invalid tool arguments" and no more.
- The preset search's note says how a colour is changed (a patch of the palette, with `palette: true` on an inspection to see which keys colour what): an agent recolouring the hero over MCP found no guide and guessed the route.
- The craft notes have a checklist for rigid bodies, and it says what the engine does not do well. Two fresh agents asked for a bowling strike each took eight blind retries and delivered pins that slid along in a bunch. A search of 1,296 setups (ball size, weight, speed and bounce, grip, gravity, spacing, a wall behind or none) found none that ends with six pins lying in the picture, and a pin on its own falls as it should, so this is how a row behaves in a side view, not a fault to fix: thin standing pieces are shoved upright, lean and stand up again, and fall only against a wall. Stacks of blocks, as in `crate-topple`, fall as they should. The checklist says to plan a knock-down as a stack.
- `help workflow "Rigid bodies" "Shapes"` reaches a part through its section; it was refused.
- A schema topic of help (`schema`, `poses`, `scenes`, `autotile`, `fx`, `fluid`, `wave`, `crystal`, `powder`, `bodies`, `normals`) is an outline of 1 to 3 KB, not the whole schema of 12 to 142 KB: each property with its type and what it holds, and the size and contents of the large ones. `name` is a path of property names and returns that part as JSON (`help bodies effects.bodies`, every field a body takes, 12 KB), and `all` the whole. An agent asked for a bowling strike ran `help bodies` and got 45 KB it called useless.
- The quick start a shell reader gets is 1.4 KB shorter: the four starting points written as MCP calls, which the skill's table already gives, go to the MCP reader alone.
- Eighteen calls a fresh agent makes for help and routine work (the guides and schemas, a compile, a palette patch, an inspection, a render, a tile set) returned 853 KB in all before this series of changes and return 46 KB now; the largest single reply went from 233 KB to 11 KB. A test holds the five routine replies to a few kilobytes each.
- `import <sheet.png> --frame 24x24` (MCP `pixel_import` `frame`) cuts a sprite sheet into its frames by the size of one, for a sheet whose atlas is lost; the border round each frame is found. An agent handed only a PNG got one wide frame and guessed at `--atlas`.
- A source format's help outline names the presets written in it (`help wave`: interference, portal). An agent building a portal looked there for an example and found none.
- `presets --find sand` names the falling-sand presets beside the three liquids called sand: a search word that stands for a kind of preset lists that kind.
- A falling-sand source that gives a starter material only new colours is told that it replaced the table's material, with the fields to repeat; the craft note says the table's background is opaque and how to make a sprite's transparent.
- The craft notes have a section for colour variants (which keys colour what, a palette patch, one layer alone, the versions in one image), and the skill a row that points to it. Five cold runs were recolouring jobs, and each read the whole character-building checklist for one bullet of it.
- A test holds that no top-level function, constant or import in `src/`, `bin/`, `studio/` or `scripts/` is named only where it is defined. A scan found none today.
- A patch path takes `[*]`, every item of a list, in a `set` or `remove`: `{"set": "frames[*].layers[plume].palette", "value": {"s": "#6a2c91"}}` recolours the knight's plume in all 18 frames and leaves the shield's emblem, drawn with the same key. An agent asked for that copied the pose source and gave the shield keys of its own. The reply counts the places matched.
- The workflow shows where slope characters go in a map as a picture of the rows, with the rule in a sentence, in place of an escaped one-line example.
- A tile template draws a level of your own: `"preview": {"rows": [...]}` (`#` terrain, `.` nothing, the set's slope characters) is drawn by `--preview` in place of the test map, up to 4096 pixels a side, so a level strip needs no scene file. A fresh agent asked for one wrote a script to build the scene JSON.

### Help that answers with a page, not a book; five more cold runs

Five more kinds of work went to fresh agents: a platformer tile set with slopes, a jump and a run added to the knight, a title banner in the pixel font, three team colours of the hero, and a torch over MCP. All five delivered; these are what they tripped on.

- `help guide` and `help workflow` (MCP `pixel_help` with `topic`) no longer print the whole document, 66 KB and 234 KB: they print its opening and the list of its sections, about 1 KB. One agent called `help guide` and got all of it. `"all"` as the section still returns everything.
- A section over 12 KB that has parts prints its opening and the list of them, and a part is read by its heading as a section is: `help workflow "Fluid effects"` is 3 KB where it was 61 KB, and `help workflow whitewater` 2 KB. The fluid, particle, scene, rigid-body, autotile, falling-sand and motion-template sections of the workflow and the guide's Operations gained those part headings (their paragraphs' bold labels), with no sentence changed; no heading's reply is now over 10 KB, and the mean is 3.5 KB. `"Fluid effects all"` is a whole section.
- A word that starts no heading prints the paragraphs that mention it, cut to the table rows, list items and sentences that do: `help guide text` is the `text` operation's row and paragraph, `help workflow apex` the jump template's row. Three agents had searched the files for exactly that, and over MCP there was nothing to search.
- The guide's "Calling the tool" section, 24 KB with paragraphs of 5, 5 and 9 KB, is now ten sections (Calling the tool, Presets, Sources, scenes and imports, Exports, The check, GIFs, Video frames, Saved names, The inline viewer, Limits), and the rig paragraphs left its opening for a section of their own. Six sentences that no longer described the tool were rewritten: `render` writes GIFs, an enlarged GIF is noted, a reply carries motion boxes only for the animations a note cites.
- A motion that leaves the canvas says how far past which edge, what would make room and which of its settings to lower: "reach 4 px past the top of the 32x32 canvas ... for room, raise `height` by 4 and move the rest pose's `origin` and `rig.ground` down 4; or lower the motion's `apex` (the figure rises twice that) or `stretch`". It said "draw up to 31 pixels outside" (a count of pixels, read as a distance) and "change the motion's settings".
- A compiled tile set's `tilemap` in the reply is a tilemap to paste and give rows: `{"tile": [16, 16], "legend": {"#": {...}}}`. For a set with `slopes` it is the whole legend (a character per slope, the rules for the feet under them) with a sample map; before, it was the plain entry, which drew slopes with broken joins, and the agent compiled again for the metadata.
- A symbol with a miscounted row names the row and both widths in every source format and in a patch (`fluid.symbols.dipper[2]: all rows must be 24 characters wide, as row 0 is: row 2 has 25`), through the one check recipes use; fluid, fx, bodies and patch each said only "expected equal-width text rows".
- A tile set's compile reply no longer suggests saving metadata when it carries the `tilemap`: an agent read the hint as something it might have missed.
- A compile or GIF at a `size` larger than the drawing's canvas says where the empty margins are (`"margins": {"left": 8, "right": 8}` for the 16×32 torch at 32×32); an agent delivered the half-empty frame without knowing.
- [compass] A bodies match written as video frames with `seconds` says which of its frames fall between video frames; the note was hidden whenever a length was given.
- `inspect <recipe> --beside <b.json>,<c.json>` (MCP `pixel_inspect` `beside`, a list of revisions) draws the same view of up to eight more recipes under the first, in one image, and the reply's `stack` says where each starts. An agent asked for three team colours side by side wrote an image script to join the sheets.
- A patch that changes more than eight frames replies with one summary of them, not a list: a palette change to the 45-frame fox answered with 29 KB, the same eight colour changes written out for every frame, and now with 1.4 KB (how many frames, the pixels and box over all, the colour changes summed, the three frames that changed most). `inspect --reference` replies the same way.
- CI: every push to main since at least 9fcbd95 ended "cancelled", never passed. On the Intel Mac build (the suite on the translated runtime) one assertion in the preset listing test failed, the test's MCP server stayed open, the run hung and the job was cut at its 20 minutes with no failure shown. The assertion compared two listings that a slow machine measures in different calls (each call measures for 20 seconds), which is no fault; it now allows for that. Every MCP test session that was closed only on success is closed by a teardown, so a failed assertion ends as a failure.
- A scene's view may be up to 1024 pixels a side and 262,144 in all (it was 256×256), so a level of 24 tiles of 16 pixels, or one sixty tiles long, is one picture; the agent asked for a test level had to cut its map to 16 tiles. Assets stay at 256 a side, and a view past the limit is refused with what to do (a tilemap may be larger than the scene). At the largest scale, 8, the largest view is an image of 16,777,216 pixels, what the largest still is.

### Imported images, one spell of many, video frames: more cold runs

Three more kinds of work went to fresh agents on the current build, with the rig and MCP tasks again (4 commands and 4 calls, no failures in either).

- `compile --animation impact` (MCP `pixel_compile` `animation`) keeps only the animations named, with the frames they play. An agent asked for one spell's impact out of a preset of thirteen animations wrote a script to delete the other twelve from the source.
- A SpriteFrames whose frame times Godot holds as fractions is no longer a warning in every reply: the timing is within a ten-millionth, and the fact is in the export's README.txt. Three agents had read it as something to fix.
- `presets --find water splash` works without quotes.
- `import` names the recipe after its file (`coin.png` becomes `coin`), not `imported`, unless `--name` says otherwise.
- `patch --help` lists the changes a patch takes. The change format was only in the quick start.
- The skill has a row for video frames (`sequence`), says that `frames` in `expect` counts what each animation plays, and that a preset's colour is changed with a patch of its palette.

### Scenes, tile sets and the MCP route, run cold

Four kinds of work that had not been tried by a fresh agent (a character from a rig, a terrain tile set, a lit scene, and everything through the MCP server) were, on the build from before this work and on the current one. The rig took 5 commands where it had taken about 12; tiles, scenes and MCP took as many as before, and these come from what both said.

- A compiled tile set says how a map names its tiles: the reply's `tilemap` holds the cell size and the legend entry to paste into a tilemap (`{"frames": ["meadow-{mask}-a", ...], "weights": [4, 4, 4, 1], "autotile": "blob"}`). An agent laying a grass floor listed the set's 188 frames with a script to find that a tile is `meadow-255-a`.
- The craft notes carry a scene to start from (a tile floor, a fire, a lit character, a light), which a test draws as written, and say what makes a night: `scope: "all"` lights assets without a normal pass, `lit: false` leaves a fire its colours. Both agents had hunted through the scene schema, and neither got the ground to darken. The notes also carry a two-layer tile set to start from, for one material over another: every agent asked for snow over rock had delivered snow alone, with the rock as a background colour. A test compiles it as written, to its 16 tiles and a Godot TileSet with a terrain for each.
- The skill has a row each for tiles and for scenes, with the command that shows the result (`autotile ... --preview <map.png>`, `scene <scene.json> --image <view.png>`); the scene command was nowhere in it.
- `<command> --help` prints that command's usage and the notes about it (under 3 KB), not the whole 11 KB help, which the quick start sent an agent to for every command's options. `pixelbolt help` still prints all of it.
- `compile` and `autotile` say what they made, as MCP `pixel_compile` does: the size, the frame count and each animation by name. An agent placing a compiled campfire in a scene had run a script to learn its animation was called `campfire`.
- A GIF enlarged by the scale the call gave is no longer a failed check when `expect` names only the frame size: the reply notes that the GIFs are that many times the frames and how to have the size checked (`gifScale`) or undone. Two agents asked for a 4x GIF had been told their correct export failed.
- A still tile set's reply no longer describes a `default` animation of all its tiles.
- A render names its sheet and its atlas (`"sheet": "goblin.png", "atlas": "goblin.atlas.json"`) ahead of the list of files.
- The quick start an MCP client reads no longer repeats the tool list it has already loaded: its tools section is the order to work in and what the list leaves out, about 1 KB shorter.

### What six cold runs still tripped on

Three tasks were given to fresh agents on the checkout from before this work and on the current one. The campfire and the potion took fewer commands with no failed one (5 against 8 and two helper scripts; 8 against 12 with one failure); fixing a broken recipe did not get shorter, and both runs named why. These follow from what they reported.

- One validate names everything wrong it can find: a field a frame doesn't have is reported with the broken operations, and so is an animation that lists a missing frame. Before, the frame field stopped the check, and the missing frame only showed on the next run.
- An unknown operation that has another name says what that operation takes: `unknown operation "circle"; did you mean "ellipse"? It takes x, y, w, h (the box it fills, not a centre and radius), color and optionally filled.` An agent told only the name spent three commands finding the fields.
- A recipe put on a smaller canvas with `--size` no longer warns about clipping in every later validate, render and GIF: what the cut leaves outside is taken out of its grids, stamps and pixels, and the cut is reported once, where it is made. (A turned or scaled part that hangs over the edge still says so.)
- A patch's report writes a colour the palette no longer names as its hex (`"from": "#d9a566"`), where it wrote `"0"` and explained it in a `legend`.
- The quick start says that `from` copies a frame as it was finally drawn, its `pixels` corrections too.
- `render --look` writes `look.png` into the export folder: the frames enlarged as a contact sheet. Agents were judging the art from the sprite sheet, which is at game size (a 256 x 32 strip). `render --gif` writes a GIF of each animation into `gifs/` (`--gif-scale 4` enlarges them), as MCP `pixel_render`'s `gif` does, and the check covers them: two of three agents on the older build had typed `render --gif` and been turned away. The skill's loop is now validate, inspect, patch, and one render that shows and exports everything.
- A patch that recolours a palette key reports each frame in a line (`"transitions": [{"from": "#d9a566", "to": "#8a5a2c (c)", "pixels": 8}]`) where it listed every pixel, and the quick start shows the change: `{"set": "palette.c", "value": "#8a5a2c"}`.
- `hold`, `delay`, `time`, `ms` and `length` on a frame are answered with `did you mean "duration"?`, and the ellipse hint says how a centre and radius become its box.
- Every reply describes animations one way: `"animations": {"walk": {"frames": 8, "duration": 640, "loop": true, "fps": 12.5}}`, from validate, inspect, compile and render, in the shell and over MCP. Before, `animations` was a list of names in one reply, frame indexes in another and a folder's file count in a third, with the rates apart in `animationFps`, which read as a stray number. `frames` is always the count; MCP validate's lines of frame timing are `timing`, and a render's file counts are `folders`.
- A resize is said once, in words, when it cuts anything. The `resized` numbers (old size, where the window starts, the share cut) go with the metadata, not into every reply.
- A render's or a scene's `files` lists what to deliver. The preview page's scripts and README.txt are in the folder but not in the list (a lit scene listed 13 of them); `--list-files` (MCP `listFiles`) still lists every file.

### A quick start for each reader, and less to carry

- `pixelbolt help quickstart` gives a shell its commands (`validate`, `inspect`, `patch`, `render`, `gif`, `compile`, `scene`, `import`, with their options) where it gave the MCP tools and one line saying the commands were the same. MCP `pixel_help` still gives the tools. Patch changes and source formats are one section both read.
- The npm package and `pixelbolt skill install` leave out `examples/quality/`, the quality lab's files that no guide starts from: 16 fewer files and 300 KB less in each.
- The plugin evals' mock server answers with the real server's tool listing again (three tools had changed since it was captured), its reply shapes match, and a test keeps the listing current (`node scripts/eval-mock.mjs`).
- Fix: a studio that takes any free port (`preview` when 4747 is in use) no longer takes one a browser refuses to open. Windows with WSL or Hyper-V hands out free ports from 1024 up, in order, so about one start in three thousand landed on 6665 to 6669 or another refused port and the page would not load.
- The Emberfall demo is removed from the repository: `demo/` (5.8 MB, a quarter of the tracked files by size), its six scripts, its three npm scripts and the test of its game logic. It was retired on 23 October as no longer showing what Pixelbolt makes and kept as a workload, but its generator no longer ran and its stress script failed on the current engine. The test covered the game's own movement and spells, not the toolkit. It is in the history before this commit; the reports it produced stay under `docs/`.
- Inside: the studio's four pages share one module for their toast, downloads and play button (`studio/page.js`); the MCP server's three passes over saved atlases, `.tres` and `.tsx` files are one, as are its three file checks and the two places a scene's video frames were written; four more scripts nothing ran are removed. The studio walk passes 56 of 56 checks.
- Inside: the validators that eighteen modules each defined (`fail`, `isObject`, and the source formats' `number`, `integer`, `pair` and `range`) and the table of compilers kept in three places are each defined once. No output changes.

### Isometric art to start from

- `examples/iso-tiles.json` is an isometric tile set on a 32×16 diamond: grass in four variants, stepping stones, a pond with moving glints, a wall block and a step, a crate, pines and saplings, bushes, boulders and contact shadows, all 32×64 frames with the cell in the last 16 rows. `examples/iso-glade.scene.json` lays them out as a small island: the ground, shadows that darken it one ramp step, what stands on it sorted by depth, and a coin hovering over a paver. The set is listed as a preset (`presets --find iso`), and both ship with the skill.
- The craft notes have an `Isometric` section (`help craft "Isometric"`): the frame convention, proportions before detail, the three layers, where something in a cell stands and how to anchor it, and which legend options work in iso.
- A preset's listing names the frames no animation plays (`stills`), so a tile set reads as more than its two water loops.

### Fix: the Aseprite extension draws smoke at an open edge as Pixelbolt does

- The extension's Lua port lit smoke past an open canvas edge the old way, so after the bright-line fix it no longer matched Pixelbolt pixel for pixel: four of its 21 parity cases failed (the steam vent at its defaults, and the explosion, smoke puff and steam vent with changed settings). The port now reads the edge itself there, as `src/fluid.js` does, and all 21 cases match again.

### Replies that say each thing once

- A reply's `cells` (and `pixel_validate`'s `frames`) is a line per run of frames that last the same, with a run of numbered names as its ends: `"campfire-0 … campfire-23: 70 ms each"` where there were 24 `{frame, duration}` objects. Compiling the campfire preset over MCP replies with 650 characters, not 1,500; a 240-frame match saves about 9 KB a call. `pixel_validate` gives each animation's frame count, not the index of every frame it plays.
- Several errors are each said once: `errors` is a list of messages that start with their paths, and `error` counts them. Before, the combined message said them all and `errors` said them again with the path twice.
- The CLI prints every reply one way: an object or list that fits a line is on one line, longer lists of names wrap, and a path inside the working directory is written from it with forward slashes (`"recipe": "out/hero.json"`). `validate` and `render` no longer print one long line, and `patch`, `gif` and `compile` no longer print a line per number.
- A frames mismatch in a render's `check` gives the per-animation hint once, with the first animation, not on every one.
- A render's `check` carries the silhouette boxes (`motion`) only of the animations one of its notes is about. Beside a clean animation they were rows of numbers with nothing to say.
- `compile` suggests `--metadata` only for a rig or a tile set, whose metadata a motion review or a game engine reads. An effect's compile reply is one line.
- The skill says that `gif --sheet` writes a contact sheet to look at, and that a game's sprite sheet and atlas come from `render`.

### A smaller package

- The npm package ships the eight documents the tools and contributors read, not the whole `docs/` folder: 52 fewer files and about 400 KB less to download (reports, bug reports, tutorial images and publishing notes stay in the repository).

### Fewer frames in one option

- `compile --frames 8` and `gif --frames 8` (MCP `pixel_compile` `frames`) keep that many evenly spaced frames of each animation that has more, and each kept frame lasts as long as the frames it stands for, so the animation plays as long as before. A loop steps evenly round its seam; a one-shot keeps its first and last frame. The reply's `kept` says what each animation went from and to. Before, the way to an 8-frame smoke puff was a hand-built patch that removed eleven frames by name, with the arithmetic explained in the quick start, the preset listing and the server instructions.
### Removed: the Tesla coil preset

- `examples/tesla-coil.fluid.json` (preset `tesla-coil`) is gone, with its GIF and its Fluid lab entry: a thin arc on a small coil that the plasma globe and lightning show better. `compile --preset tesla-coil` now reports no such preset. Thirty-seven fluid presets remain, three of them electric.
- The steam vent no longer cleans corners (`cleanup.corners`), which the Aseprite extension's Lua port does not implement: with it, the extension could not be packaged from the shipped presets.

### Presets: drawn props and no dead tails

- The floating bodies in `water-wheel`, `crate-splash` and `sand-slide` are drawn as things: a paddle wheel of boards on spokes with a hub (it was a grey cross), a rubber duck, crates of planks with a brace, a rounded stone and a ball with a highlight. Each is a `symbol` on the body; the shapes that collide are the same, so the water moves as it did.
- Five one-shots ended in a long still: `crate-topple` runs 140 frames (was 190), `crate-smash` 152 (180), `plank-tip` 80 (110), `sand-slide` 56 (110) and `quarry-blast` 32 (60). Each still ends at rest, with the crates' `rest` frame in the metadata as before.

### Fix: no bright line where smoke leaves the picture

- A gas look's `light` and `shadow` layers read the smoke past an open canvas edge as empty, so smoke that reached the top or left edge got a bright line along it (a dark one along the bottom or right). They now read the edge itself there, so smoke that leaves the picture is lit only on its own rim. Against a closed edge (`walls`) it is lit as before. Of the shipped presets only the steam vent changes: one pixel on two frames, where a puff leaves the top.

### Fixes: rigid bodies thrown high, pictures on polygons, the rest frame

- A body thrown past an open edge that gravity pulls it back from comes back. Before, anything more than 16 pixels over an open top was gone for good, in mid-flight: a ball thrown up at 4 pixels a frame, which rises 53, never landed. A weightless body, and one past an edge gravity does not pull it back from, still leaves.
- A `symbol` on a lopsided polygon is drawn on the outline that collides. A polygon's centre is its centroid, and its picture was centred there instead of on the point its `points` are written around, so a 24-pixel triangle's picture hung 4 pixels below its outline and sank into the floor it stood on. Sources that padded their picture to make up for it should take the padding out.
- The metadata's `rest` is the frame everything rests from to the end. It kept the first frame everything was asleep, so a crate that slept on a shelf at frame 11 and fell when the shelf vanished at frame 50 was still reported at rest from 11.

### Clearer errors where first-time agents stalled

- Attaching a part to a point that isn't there named neither: "attachment must name a point on a part in this pose". The error now says which is missing and what exists. For a missing point: the part's own points and how to add one under `parts.<name>.points` (`[column, row]` in a grid's rows, `"end"` or `[along, across]` on a bone, `[x, y]` from a mass's centre). For a missing instance: the pose's instance names, and, when the name is a part definition, the instances that place it.
- A refused overwrite says that nothing was written and the file there is an earlier run's. An agent that missed the refusal opened the old sheet and took it for the new one; the craft notes now say to number drafts and read `ok` before opening an image.

### A second character to start from, and how to make a new one

- `examples/knight.poses.json` (preset `knight`, brief `examples/knight.brief.md`) is a stocky knight in plate on the hero's rig roles: idle, walk, attack and hurt at 32 × 32. Its shield hangs from an arm left out of `rig.arms`, so no template swings it and the shield stays where it is held; the far arm swings and strikes with the sword, and a plume follows as `rig.tail`. A first-time agent asked for a knight had recoloured the slim hero and got a thin column.
- The craft notes' Characters section says how to make another character: redesign in three blocks instead of recolouring, which way angles turn (0 right, 90 down, added to the parent's), that parts draw in list order far side first, how to carry something still, and how to keep thick limbs from merging.

### Fix: searching the presets for a character finds the rigs

- `presets --find character` (MCP `pixel_help` `find`) listed 27 liquids, because each of their lines says "not a character", and none of the rigs. It now lists the rigs: a poses preset's line starts "A character rig" or "A four-legged animal rig", and a liquid's disclaimer no longer counts as a match.
- A search that matches nothing (`--find wizard`) names the rigs to redraw for a character or creature and points to the craft notes' Characters section.

### A prop of moving parts: the hermit chest

- New example and preset `examples/hermit-chest.poses.json`: a hermit crab that wears a treasure chest, 21 frames at 40 × 32 in six animations (idle, peek, rise, walk-right, walk-left, hide). It is a `pixelforge-poses` source with no bones or rig: each pose lists the drawn parts it shows, so legs and claws appear, eyes and claws swap drawings and the lid lifts. The craft notes and the pixel art skill point to it for props and creatures built from parts.

### A shorter `inspect --diagnostics` reply

- `pixelbolt inspect` prints a row of its reply to a line (a cell, a frame's counts, an animation) instead of a line per field, and past 8 frames the diagnostics give `frameTotals`, the three frames with the most corners and strays, and `omitted`, instead of a row for every frame. The 35-frame hero's reply goes from 9,752 to 3,451 bytes with the same findings. `--diagnostics --full` lists every frame. MCP `pixel_inspect` sums long sheets the same way; `analyzeProject` is unchanged, and `briefDiagnostics` is exported for the short form. Grid rows still print one under another.

### Pose sheets without the spare rest frame

- A rigged `pixelforge-poses` source no longer compiles its rest pose (`rig.rest`) into a frame unless an animation plays it. Before, a rig with a four-frame idle exported a five-cell sheet, the fifth being the rest pose that no animation showed, and agents spent a detour removing it. The remaining frames, their pixels and the metadata are unchanged; frame indexes after the rest pose move down by one. To keep the rest pose as a frame, name it in an animation: `"animations": {"stand": {"frames": ["stand"]}}`. Sources without a rig keep every pose they write.

### Steam and fog without the specks

- The steam vent, boiling pot, ice cube, hot stone, dry ice and lightning pond presets draw their vapour in flat bands (a dim rim round a light body) instead of dithering it: thin vapour dithered into a field of loose specks. The steam vent also gets a shaded underside, a lit top and stray cleanup. Their pixels change; nothing in the engine does.
- Dry ice has no side walls, so fog that reaches the edge of the picture flows out of it instead of climbing the wall.
- The craft notes say to draw steam, fog and smoke in flat bands.

### Emitters that follow a moving obstacle

- A fluid emitter takes `follow`: the index of an obstacle, or the symbol one obstacle stamps. The emitter keeps its place beside that obstacle as the obstacle's `keys` move it, so a rocket's flame lifts off with the rocket, where before the flame stayed on the pad. A rate emitter is laid along the way between frames, so a fast obstacle leaves one trail, not a puff a frame; sparks, carriers and liquid emitters follow as well. Sources without `follow` compile to the same pixels as before.

### Breaking fix: atlas anchors that Phaser and PixiJS place

- An anchored frame's atlas entry wrote its anchor in pixels under `anchor`, which TexturePacker-style loaders read as a 0-1 origin (Phaser 3's JSONHash parser takes `anchor` before `pivot`, and PixiJS's spritesheet uses `anchor`), so a Phaser or PixiJS game put an anchored sprite far off screen. `anchor` is now the same 0-1 point as `pivot`, and the pixel point is `anchorPx`. Code that read `anchor` as pixels reads `anchorPx` instead. The runtime's `drawFrame` reads `anchorPx`, and still places atlases written before this change.

### Gemini CLI extension

- `gemini-extension.json` makes the repository a Gemini CLI extension: `gemini extensions install https://github.com/skulitom/Pixelbolt` adds the MCP server, which runs the release's own `bin/pixelbolt.js` with your Node.js (20 or later) in the folder Gemini CLI was opened in, so exports go to its `output/` folder, and the pixel art skill. The release's tag check now reads its version with the others.

### Fixes from a review of hidden state

- A fluid of sand with a fixed body that turns on the spot (`fixed: true` with a `spin` and no velocity) stopped the compile with `Cannot read properties of undefined (reading 'left')` on the first frame the body left a cell. Sand is not given a body's turning, so nothing had moved as the sand saw it, and the wake the left cells join had not been made. It is now made when the first cell is left.
- The studio asked before replacing an edited recipe with a sample only when the sample was chosen. What was typed while the sample loaded was replaced without a question; it is now asked about too.
- `replayStrokes` on a powder runner that had already run some frames applied no stroke at all after the first one behind it. It now passes over the strokes of frames the runner has run and carries on, so a replay can be run in parts.
- A powder grain that last moved exactly 65,535 frames before the floor under it was taken away hung in the air for one frame: the 16-bit frame stamp it kept read as the current frame's. The stamps are wiped when the frame count wraps.
- A rigid body resting against two faces (a ball in a corner) could be pushed along one of them on the substep after the obstacles were traced again: its kept push was found by the face's number, and the retrace had given that number to a face looking another way. A kept push is now used only on a face that looks the way the one it came from did. No shipped preset changes.
- `bodiesFrames(...).image(-1)` returned `null` before any frame had been drawn; it is refused like any other frame outside the match.
- A second `initialize` sent to the MCP server decided again whether the MCP Apps viewer was offered, after the tool list had been given. The first `initialize` now settles the session, and a repeat gets the same answer.
- For contributors: `node scripts/goldens.mjs` stopped with a `TypeError` when git could name the base commit but not write it out; it now reports the changed cases with a note that there are no before images. The studio walk checks the sample question.

### More fixes from the review of hidden state

- **Powers and sleeping bodies.** A power that moves or reshapes a sleeping body now wakes it and what rests on it. Before, a body warped while asleep hung where it landed and the stack it had held up stayed standing on nothing; a ball grown while asleep stayed sunk in the floor and its neighbour, and one that slept while grown hung 2 pixels over the floor after shrinking; a split's copies sat on their taker. A magnet wakes the sleeping bodies it pulls as it starts, and again as it stops.
- **`tireless` keeps a power.** A tireless body's kept energy was set once, when it was made, so its next bounce undid a `speed` power and a warped ball went on bouncing to the height it was first dropped from. It now keeps what the power gives it.
- **Tumbling pieces left hanging** (`pixelforge-powder`, `pieces: "tumble"`). Two pieces turning against each other could each be drawn a pixel into the other; neither could then be drawn where its body was, each waited for the other's cells to move, and their bodies fell on and came to rest while the cells stayed in the air. A piece left more than 8 pixels behind its body, or behind a body that has stopped, is now made again from its cells as they lie and goes on from there. No shipped preset changes.
- **A floating crate on a draining pool.** A light body asleep afloat (less of it under water than a row of its cells) stayed asleep as the liquid drained slowly, and ended a pixel and a half over the dry floor. A sleeping body now wakes when the level it floats at moves a pixel, or when the liquid that held it is gone.
- **`compile --size` with layers** (MCP `size`). A layer operation that hung over the old canvas showed in the new margins, a layer with its own `x` or `y` was cut in the wrong place and could vanish, a `replace` filled the margins, and clearing an overhang also cleared the background there. Each layer's operations now take the layer's own offset and clear what the old canvas cut, and the result is the window of the original pixel for pixel. A layer sorted by ground that draws past the canvas where the new one has a margin is refused, since it cannot clear.
- **Effect child particles counted once** (`pixelforge-fx`). A child emitter (`from`, with `when: death`, `floor` or `life`) reported more `spawned` particles than it drew: a loop also counted the children of the frame after its last, and an effect that plays once counted children that are never born. A loop that bears 3800 particles is no longer refused as "more than 4096 particles", and never-born children no longer count toward the 1024 alive at once. No compiled pixels change.
- **Playground.** A download or link clicked while edits were waiting to render was stopped by that render without a word; it now finishes first, from the text as it was when clicked. Cancelling a download or link no longer marks a valid render invalid. The reason a recipe is invalid stays on the page until it renders or the text changes (downloading the recipe hid it and left the page dimmed). Choosing an example or opening a file removes an old share link from the address, and a link that does not decode is never the one the address returns to.
- **A `saveAs` copy that cannot be written** (`pixel_render`). The reply was a system message naming a temporary file, and said nothing of the export folder and revision already made. It now names the entry by its key and path with the reason in a few words, says that no `saveAs` file was written or changed, and carries the `directory` and `revision`.
- **Tiled and Godot take the same tiles.** An animation that plays once, or whose frames another animation already uses, left its later frames in the `.tsx` as Wang tiles, so Tiled's Terrain Brush picked between stills of one animation that the Godot TileSet left out. Both now follow one rule (`tileAnimations`); a sheet with no terrain (a sprite's tileset in a scene) plays its looping animations as before. A Wang-set warning names its terrain whenever the tileset has more than one, whichever comes first.

### The smaller fixes from the review of hidden state

Command line:

- `-h` given as an option's value (`import art.png --name -h`, `inspect coin.json --animation -h`, `gif-frames frames --prefix -h`, `presets --find -h`) printed the whole help, exited 0 and did nothing. It is now that option's value. `<command> --help` or `-h` anywhere else among the arguments still shows the help.
- `compile <poses> --expand --preview p.png` exited 0 and wrote no preview. It is refused: `--expand` prints the poses and draws no image.
- Naming stdin (`-`) for two inputs failed with a bare "Unexpected end of JSON input" for several pairs (`overlay - --selections -`, `inspect - --guides -`, `scene - --image s.png --guides -`). Every pair is refused before anything is read, naming both inputs.
- An option given twice silently kept the last value: `gif coin.json --out a.gif --out b.gif` wrote only `b.gif`. It is refused by name, and for `--frames`, `--layers` and `--draft-views` the error writes the list as one value. A flag given twice is still taken.
- A command that writes several files could leave the first behind when a later one failed (`gif coin.json --out first.gif --sheet blocker/sheet.png`, with `blocker` a file), so the corrected call was refused with "Output already exists". Every output's path is checked before any is written, and if a write still fails the files and folders that call made are removed. Under `--force` a replaced file cannot be put back, so the error says which now hold the new bytes.
- A `pixelforge-bodies` source that links a shared palette (`"palette": {"$ref": "…"}`) compiled to a recipe with the colours written in. It keeps the link, as poses, autotile, fx, fluid, wave and crystal sources do.
- `gif-frames`: frames numbered across a thousand million (millisecond timestamps) were split into two sequences where the tenth digit began. Numbers of up to 15 digits are one sequence.

Validation and warnings:

- An operation a layer with `sort: "ground"` cannot take (an area operation, `text` without `ground`, a `ground` that is not a row) is listed with the other broken operations instead of alone: it used to hide every other error in its layer and in the layers and frames after it.
- Diagnostics no longer report a `palette` finding on a frame for colours it continues (`from`) or copies (`copy` with `from`) from a frame that recoloured them with a frame or layer palette; rendered frames list them as `inherited`. A colour nothing declares is still found, and no pixel changes.
- Errors and warnings about a part of a pose address it one way. A pose you wrote gives the part's index in your source (`poses.poses[1].parts[3].angle`); a pose a motion template made gives the motion, the pose and the part's name (`poses.motions.walk (walk-contact-a).parts (nearUpper)`). An error in a generated pose used to give an index into a list you never wrote, and an error in a rest pose that was not the first pose pointed at the first one.
- A tapered bone could draw one pixel a ramp step too dark where its outline steps: cleanup had turned that outline pixel into fill, but the inner-line pass still took it for outline and repainted it. The masks of bones and masses now follow every pixel cleanup changes. Shipped examples are unchanged; a figure with tapered horns or tail segments may differ by a pixel or two a frame.
- A crystal compile's last-frame warnings come from each crystal's own timeline (`start`, `grow`, then its glint) instead of from comparing the last two pictures. Growth cut off by the last frame always warns (`grow: 40` in 13 frames used to pass), with how many crystals, which entry is slowest and the frame count that finishes it. A crystal that is full grown no longer warns that it is "still growing" because its glint is playing: an effect that ends before a glint has played out says that. Metadata gains `grown` beside `settled`. No pixel changes.

Bodies:

- A blade whose strike has a `cut` was drawn over the bodies it touched for the whole run, also before its cut began and after it was over. It is drawn over them only in the frames it cuts.

Studio:

- Export assets stays off and labelled "Packing assets…" until its ZIP arrives, whatever recompiles meanwhile. A second click mid-export used to send a second export and leave the button reading "Packing assets…" for good.
- The recipe editor is read-only, and says it is loading, until the studio has started and put its recipe there: what was typed in that moment was kept by no draft and replaced by the start-up recipe. A start-up that fails still opens the editor and plays, and says once that drafts are not being kept.
- Powder lab: a replay link that is ready only after another scene has opened is no longer written into that scene's link field. It is still copied, and a toast says which scene it was for.

For contributors: `scripts/qa-studio.mjs` stops when its browser quits or crashes (it used to wait until the CI job's time limit), reads the quarry blast's frame count from the preset instead of a written number, and gains four checks for the studio fixes above. The live powder runner's limit of 4,096 waiting inputs is documented.

## 0.14.0 (2026-11-08)

### Fixes from a review before release

- **Falling sand, motion:**
  - A falling cell that lands without moving keeps its part of the grid awake. Before, a sand grain could stop for good partway down through water, and a drop landing slowly on a pool froze on the surface instead of drifting along it.
  - A resting liquid wakes when something changes up to 40 pixels along its row, as far as it looks for a way down, so digging a hole beside a still puddle makes it flow.
  - Pools of thick liquids (oil, lava) come to rest and stop costing time.
  - A tumbling piece thrown more than 16 pixels above the top comes back down; before, it vanished with every cell in it.
  - Cutting one piece into many (erasing a comb's bar) keeps to the 128 pieces that tumble; the rest drop as blocks, as new pieces past the cap already did.
- **Falling sand, limits and messages:**
  - The compile's work limit counts scripted inputs (a patterned paint or a burst over the whole grid every frame could run for hours from the command line) and `pieces: "tumble"`, weighed by how much of the grid is solids that fall. A source past it is refused at once, naming the input or setting to shrink.
  - A scripted input played after the last step any clip samples is warned about; it used to compile into a clip identical to one without it.
  - `live.recordedUntil` is the frame of the first input a recording left out once it holds 65,536, so a replay is known to be exact up to there.
  - The colour error says how many of the 89 colours the base uses and how many the source adds. The size error no longer suggests `pixelbolt sequence`, which fails the same way. A `rows` fill's `at` must be two whole numbers and its legend keys one character each. Painting `"empty"` points to `erase`. `sandboxSource()` gives a source that compiles.
  - The schema allows names up to 60 characters, as the compiler does, and no longer says `"empty"` is a material where it isn't one.
  - The preset listing says what each powder preset shows ("Rain on fire: wind, then rain on a campfire"), from the Powder lab's titles.
- **Powder lab:**
  - A damaged or unknown replay link opens the scene it names (or the sandbox), says what is wrong and keeps its address; it used to open the sandbox silently and erase the link.
  - A full recording is said to be full, and its link stops where the recording did, without claiming the pixels match.
  - A stroke's scripted input is shown on frame 0, with the frame it must come before to show in the scene's clip, so pasting it into the downloaded source changes the bake.
  - A link may ask for at most two hours of frames, the status estimates the time left, and **Stop replay** keeps the frame reached.
  - A GIF or recipe started just before switching scenes is named after the scene it shows, and the scene buttons wait while it is made.
  - A large Display scale no longer hides the left of the grid where it can't be scrolled to (the Fluid and Effects labs share the fix).
  - `test/studio-modules.test.js` checks that every module a studio page reaches is served, so a missing allowlist entry fails in Node, not only in the browser walk.
- **Scene export:**
  - A plane's share of the camera rounds half a pixel down, as Godot's pixel snapping does, so with the camera on whole pixels every plane of `scene.tscn` is where Pixelbolt draws it. Before, a plane whose share was exactly half a pixel landed a pixel apart. `docs/game-integration.md` says where Godot and Pixelbolt agree to the pixel.
  - Re-exporting a scene with `--force` removes the planes and hazed copies the earlier export wrote and this one doesn't.
  - MCP `pixel_scene` with `export: true` replies with the export's warnings too.
  - Haze amounts are kept to six decimals, so 0.3 and 0.1 + 0.2 share one hazed copy.
  - The game-integration guide says `tileset.tres` holds only unhazed sheets.

### Fixes since 0.13.0

- A bodies match written as video frames (`pixelbolt sequence`, `pixel_compile` with `sequence`) draws every frame, shown or not, so its bodies are where `compileBodies` draws them when the video samples below the match's rate, and an effect name of 60 characters works past frame 999.
- A Tiled map keeps tiles drawn above or to the left of the map: a rule offset a row up at the scene's origin stopped the scene export with a TypeError, and one a column left lost the tile. A tile set named with 56 to 64 characters draws its test map, so `pixel_compile` no longer fails on it.

### Falling sand

- A new source format, `pixelforge-powder` (`src/powder.js`, `powder.schema.json`, `pixel_help` topic `powder`, `pixelbolt/powder`): a falling-sand material grid where every pixel holds one material from a table: powders, liquids, gases, fire, fixed solids and solids that fall. It runs live in a game (`createLivePowder`: step it every frame, paint, erase, wall, heat, push and burst with the pointer, and render) and compiles with `pixel_compile` and `pixelbolt compile` into one-shot clips of palette grids sampled from one run. The same source and inputs draw the same pixels everywhere, and recorded strokes pack into a few bytes and replay exactly.
- `base: "sandbox"` starts from a starter table of sand, water, stone, wood, fire, smoke, steam, oil, lava, ice, ash, moss and wall with their reactions; a source adds or replaces materials and reactions.
- Motion that reads: falls speed up, fast landings splash and liquids surge and pour in arcs; pools level and come to rest; solids marked `falls` drop as rigid pieces when what holds them up burns away and float on denser liquids; smoke and flames are drawn as clouds by density; fast drops trail streaks, so rain reads as rain.
- Heat in whole degrees, conducted exactly, with latent heat, phase changes, burning, lives and a table of reactions between neighbours; a gas with `expand` billows when it is made.
- Moving air (`air.flow`) on a coarse grid: heat lifts it, it curls, a wind blows through, smoke rises in plumes and spills round overhangs, ash drifts, and a blast opens a crater and throws its spray.
- Tumbling pieces (`pieces: "tumble"`): a loose piece falls as a rigid body (through `src/bodies.js`) that turns, tips off ledges and stubs, floats, pushes aside what it lands in and comes to rest, every cell keeping its material, burning, life and heat; a hut on stilts topples into its pool when the stilts on one side burn. A material with `clings` (moss) holds on to the stone it grows on. The straight drop stays the default.
- Settled regions sleep, so a big quiet scene costs almost nothing; a busy 320 × 180 sandbox steps and draws in a few milliseconds (a speed budget case in `scripts/bench.mjs`).
- Presets `hut-fire`, `lava-falls`, `quarry-blast`, `rain-on-fire` and `stilt-hut` (`scripts/powder-presets.mjs`, `examples/*.powder.json`), with their GIFs in `showcase/powder/` (`node showcase/powder/build.mjs --check`) and golden hashes in `test/goldens/powder.json`.
- The studio has a **Powder lab** (`/powder.html`, linked from the studio and the Fluid lab): a falling-sand sandbox running the live grid in the browser. Pick any material of the starter table, or erase, wall, heat, cool, wind (push) or blast (burst), and drag on the grid; set the brush size and spray; pause, step a frame at a time and restart; open the presets, which play their own scripted inputs. Each stroke is shown as the `live.<input>(…)` call that makes it and as a source's scripted input. **Copy replay link** packs every stroke (`packStrokes`, deflated and base64url'd) with a digest of the pixels, so the link reopens the scene on the same frame with the same pixels, and says so (or that they differ, from another version); a long session is cut at a stroke to fit 16,384 characters. **Download GIF**, **Recipe JSON** and **Powder source** compile a preset's own clip in the browser beside the matching `pixelbolt compile`, `pixelbolt gif` and MCP `pixel_compile` calls. The studio walk paints with the mouse, uses every brush, opens a replay link in another tab and checks Node replays it to the same pixels, and checks every preset compiles in the browser to the same recipe as Node.

### Parallax and haze survive export to game engines

A scene's parallax planes and haze used to exist only in Pixelbolt's own renders: `scene.tmx` dropped parallax and drew hazed placements without their haze, and the Godot export had no parallax.

- **Tiled:** each layer of `scene.tmx` holds draws on one plane and carries the plane's `parallax` as Tiled's `parallaxx` and `parallaxy`, which a game reads as Pixelbolt does (a layer is drawn at its position less its factor times the camera's top-left). The map keeps Tiled's default parallax origin: Tiled 1.11 changed which way its editor counts one, so no other origin previews the same in every version. With a camera, the map is large enough to hold every tile object.
- **Haze baked in:** each asset gets a hazed copy of its sheet for each amount of haze its placements stand in (`assets/<n>/haze-<amount>/color.png`), with each colour faded as a whole, as the scene fades it. Each copy has its own Tiled tileset (same tiles and terrains, named `<id> haze <amount>`), which `scene.tmx` draws hazed placements from, and its own Godot `sprite_frames.tres`. `alignment.json` lists the copies under each asset's `haze`.
- **Planes as images:** a scene export writes each plane, a run of draws on one plane, as an image with its haze baked in (`planes/<k>.png`). `alignment.json` lists each plane with its `parallax` and scene position, so any engine can scroll it (in Phaser, a scroll factor).
- **Godot:** `scene.tscn`, a Godot 4.3+ scene with a top-left `Camera2D` at the camera's start, the background colour and one `Parallax2D` per plane, its scroll scale the plane's parallax, over a `Sprite2D` of the plane's image.
- `node scripts/verify-tiled.mjs` and `node scripts/verify-godot.mjs` check a three-plane scene: a sky at 0, hills at 0.5 standing 0.6 into the haze, and the ground at 1. Tiled must read each layer's parallax and draw the hills from their hazed tileset. Its layers, rendered by `tmxrasterizer` and scrolled by those factors, must draw what Pixelbolt draws with the camera at its start, halfway and its end. Godot must put every plane there too, and with `--render` it draws the same pixels in a window.

## 0.13.0 (2026-11-07)

### Fixes from a review before release

- **Breaking bodies:**
  - A symbol body that breaks no longer crashes a match drawn frame by frame (`pixelbolt sequence`, `pixel_compile` with `sequence`), which broke the crate-smash preset.
  - An effect's `most` now leaves room by default for every body with `breaks` to break into all its pieces, up to 4,096. Before, it stayed at 256, so late breaks were cut short or skipped without a word. A compile now warns when a break is cut short.
  - A fixed body that an event breaks is priced in the work estimate as the free pieces it becomes, so such a scene is refused up front instead of running past MCP's time limit.
  - A `break` event aimed at a hoop is refused, as `breaks` on a hoop already was.
  - The fluid schema no longer offers `breaks`, which fluids refuse.
- **Figures:**
  - A figure facing left (a walk or run with a negative `speed`) bends its knees and leans the way it faces; before, its knees bent backward.
  - A four-legged walk or run that leaves the ground more than once after the same feet (a quick gait, or 28 frames or more) no longer names two poses alike and fails to compile.
  - A `rig.tail` instance can't also be a leg or arm bone, the chest or the neck; before, its swing silently overwrote the leg or arm.
  - The poses schema refuses what the compiler refuses: `fore` without `hind`, `legs` with `fore`, and `chest` or `neck` without `fore`.
- **Draft views:**
  - A named point on a column a shear draft drops moves to the kept column beside it, so a blade's tip stays on the blade.
  - Names the built-in font can't draw are labelled with `?`, in the motion review's arcs key and in a draft sheet, instead of failing the call.
- **Crystals:**
  - A crystal that has stopped growing reuses its outline instead of tracing it again each frame, so a large field of crystals draws in seconds instead of minutes, with the same pixels. The work estimate now counts each frame's drawing as well as its painting.
  - A `light` too short to normalise is refused.
  - The snowflake schema allows only `count: 1`, which is all the compiler takes.
- **Package:**
  - `pixelbolt/crystal` is a package export, as `pixelbolt/wave` and `pixelbolt/bodies` are.
  - `pixelbolt share` shares crystal and bodies sources as the ordinary grids they compile to, as it does waves.

### Tails that follow through

- Motion templates move `rig.tail` with the body instead of one fixed sway. Each tail instance hangs from its attach point on a damped spring that holds its rest angle against gravity, and the attach point's own motion swings it: the starts and stops of the body, gravity as the body leans or turns, and the air the figure moves through. A link on another tail link hangs from that link's moving end, so it lags the one before it.
- In a walk or run the tail trails behind the body, further at a higher `speed`, and flutters with the bob. In a jump it is pulled down as the body rises, lifts as it falls, drops on landing and settles. An attack flings it back and it whips through past rest; a hurt flicks it with the recoil. An idle sways it gently from the root, and the links beyond follow. The hero's scarf and the fox's three-link tail do all of this; a chain bends as one curved piece rather than cracking like a whip, and a link swings at most about 50° from rest on the figure before its spring stiffens.
- Loops are run round until they repeat, so the first frame follows the last; one-shots start from the rest pose. Each drawing shows the tail halfway through the time it is shown, so a held strike shows its swing. The units are the figure's own, so a rig drawn twice as large moves the same and a long cape swings slower than a short scarf. A tail never swings into the figure: where it would lie on the body more than at rest, it eases back toward its rest angles, judged by the pose's own pixels.
- An idle's sway starts with the loop unless the tail's step across the loop's seam would then be its largest; then the sway is timed so the seam passes the motion review's loop check while the tail still moves at every step.
- Every template takes `follow` (0–2, default 1): how far the tail swings. 0 holds it as drawn; 2 swings it twice as far. It needs `rig.tail`.
- Every motion of the hero, the sword hero, the fox and the figure fixtures still passes the motion review. A figure's size is the longer side of its rest drawing, the tail left out, so a long low animal is as large as a tall one. Expanding the hero rig takes about 4 ms longer.

### Four-legged creatures

- The motion templates animate four-legged side-view animals. A rig names its front legs in `rig.fore` and its back legs in `rig.hind` (each the near chain, then the far one) instead of `legs`, with an optional `rig.chest`, a bone on the body mass that the fore legs hang from, and `rig.neck`, a bone the head hangs from. A fore leg's solved joint folds forward as its foot lifts (the wrist) and back under weight (the elbow); a hind leg's folds back (the hock).
- Gaits that plant all four feet without sliding: `walk` is a lateral sequence (near hind, near fore, far hind, far fore) with three feet down; the new `trot` template moves diagonal pairs; `run` is a rotary gallop with an extended and a gathered flight, its spine curling and stretching by `flex` degrees (default 10) while the body rocks onto its hind and then its fore feet and the neck turns back to steady the head. Key poses are named for the foot that lands (`contact-a`, `fore-a`, … `extended`, `gathered`).
- Idle, jump and hurt fit the body plan: the jump crouches with its back curled, rears up as the hind feet push off with the fore feet already reaching, tucks all four legs and lands front-down; hurt flinches back with the back curled instead of tipping over. `trot`, `flex`, `chest` and `neck` are refused on a biped, and `attack` on a rig without arms says so.
- The motion review measures all four feet (contacts, slide, ground, and each leg against its partner at the loop seam), reports the biped gait checks as `null` on four legs rather than passing them, and its arcs trace the four feet and ring only the foot that lands.
- A new example, `examples/fox.poses.json` (brief: `examples/fox.brief.md`): a red fox that idles, walks, trots, gallops, jumps and flinches, also a preset (`fox`). Its body joins with `socket` caps, so the fur has no lines through it. Biped figures are unchanged, pixel for pixel.

### Draft views for small parts

- `pixelbolt compile source.poses.json --draft-views boot:30,330,hand:45` (MCP: `pixel_compile` with `draftViews: {"boot": [30, 330]}`) drafts grid parts turned to those angles and prints each as `rows`, `anchor` and `points` to correct and paste into `parts.<name>.views`. `--preview drafts.png` (and the MCP reply's image) shows each draft beside the flat drawing, the turn the compiler draws today without a view, and any view already drawn there, with the anchor and named points marked. Nothing is compiled and the source is never written: a draft is drawn only after you paste it. Until now every view was drawn from nothing, and turning a 6 × 3 boot left holes and smears.
- Drafts follow pixel-art rules (`draftTurn` in `src/craft.js`). Quarter turns are exact. A long or thin part slides whole columns along the nearest clean slope (1:6 to 1:1), so straight runs become even staircases and every pixel keeps its colour; repeated columns are dropped to keep its length along the slope, a cross piece such as a guard tilts with it, gaps close in the outline colour and outline pixels left sticking out go. A compact part keeps its area and its outline ring, and a pixel none of its neighbours share (an eye) is drawn once. Only the part's own palette keys are used, and the anchor and points move with the pixels under them.
- The hero's hand-drawn boot views keyed 30 and 330 are exactly the drafts at 15 and 345, and the drafts at 30 and 330 are those drawings one repeated column shorter. Its hands keep their round shape, where the compiler's turn breaks them. `test/goldens/drafts.json` pins the drafts of the hero's and the courier's parts every 15°.
- `pictureSheet` in `src/core.js` lays small palette pictures side by side with labels in the built-in font, aligned on their anchors.
- The sheet is drawn only for `--preview` (and the MCP image), and one too large to draw, such as for a part anchored far from its pixels, never stops the drafts: they come back with `preview` (CLI) or `sheet` (MCP) saying why there is no image. An unfinished authored view at a drafted angle is named, with its path, in that draft's note and left off the sheet.

### For contributors: one goldens command and related tests

- Every pinned output hash outside the frozen pre-M0 baseline now lives in `test/goldens/<set>.json`, one set per test file (fluid, bodies, crystal, shapes, fx, spell library, idle squash, figures, terrain and wave), and each case is still defined in its test, checked with the `goldens()` helper from `scripts/goldens.mjs`. A test that stops reaching a pinned case fails instead of passing with less to compare.
- `npm run goldens` (`node scripts/goldens.mjs [set | set/case ...]`) runs only the golden tests, lists every case whose output changed and draws its frames before (the last commit, or `--base <ref>`) and after, side by side with the changed pixels marked, under `output/goldens/`. `--write` then updates the hashes, for a whole set or one case. It replaces hand-editing hashes in several test files after a full test run, and `scripts/check-figure-goldens.mjs --snapshot`.
- `npm run test:related -- src/motions.js` runs only the test files that import a file, directly or through other modules, from a static import graph; with no files it takes those changed since the last commit. `npm test` still runs everything before a push.

### Seeing motion and parts

- The motion review (`view: "motion"`, `pixelbolt inspect --motion`) draws the arcs under its playback cells: one cycle's path of each foot and hand and the top of the head over the first pose, magnified, near limbs solid and far ones dashed, ringed where each foot lands (that foot, its hand and the head), with a key in the image and `arcs` in the reply. Arms a quarter cycle late, a crouch into each contact and a marched knee, which the gait checks report as numbers, show in this one picture: a hand ringed mid-arc, a head ringed at the bottom of a long path, one foot's loop rising above its partner's. Without a rig each marker is traced; the panel is dropped, with the reason, before the image passes 4,194,304 pixels.
- A parts view (`view: "parts"`, `--view parts`) paints every pixel one flat colour for the layer that drew it last, with a legend of names beside the cells and `parts` (name, colour, pixels) in the reply; `grid` reads part keys back. A compiled pose names its layers after its parts, so a stray pixel or a tangle where limbs cross names its part without bisecting layers by hand. The renderer records owners only when asked (`renderProject(recipe, { owners: true })`); a pose's inner lines stay their part's, and the recipe format is unchanged. The studio's review menu has **Parts** too: the current frame in the same colours as `pixelbolt inspect --view parts --animation <name>`, with the legend and that call beside the artboard.
- `pixelbolt` stops quietly with exit code 0 when the reader of its output goes away (`compile --preset hero --expand | head -1` crashed with an unhandled EPIPE).

### Crystal growth

- A new source format, `pixelforge-crystal` (`src/crystal.js`, `crystal.schema.json`, `pixel_help` topic `crystal`), compiled by `pixel_compile` and `pixelbolt compile` into ordinary palette grids. Crystal growth used to be only the fluid's frost fingers; now crystals grow from seeds into clusters and come to rest.
- Faceted habits: `prism` (a six-sided prism with a pointed, flat or doubly terminated end: quartz, amethyst, ice spikes), `cube` (drawn by default as a clean 2:1 isometric cube) and `octahedron`. Each is a small solid turned by `angle` (snapped to clean pixel slopes), `tilt` and `turn`, and each face it shows takes one band of its look by how squarely it faces the effect's `light`, with an outline round each crystal. `count` grows a seeded cluster along a line of points (a ledge, the inside of a geode), with ranges drawn per crystal, `toward` a point and `spread`.
- Snowflakes: six arms from a hexagonal seed, side branches sprouting behind each tip and growing toward the next arm, each kept to its arm's wedge and stopping a pixel short of anything else, with `twigs` and a ribbed `plate`; mirrored across both axes, so the arms match.
- One-shot with clear beats: a crystal starts as one bright seed pixel, grows over `grow` frames on an easing, glints up its lit edge once grown, and holds still; a compile warns while anything still grows on the last frame. The metadata gives the frame each effect settles.
- Presets `geode`, `quartz-cluster`, `pyrite` and `snowflakes` (`scripts/crystal-presets.mjs`, `examples/*.crystal.json`) with their GIFs in `showcase/crystals/` (`node showcase/crystals/build.mjs --check`).

### Breaking bodies

- A free body with `breaks: { at, pieces, speed }` breaks when it is knocked hard enough: when something meets it at `at` pixels a frame or more, shared with what hits it by how easily each side gives there, so a box landing on a corner breaks as one landing flat does and a pebble barely knocks a heavy vase. It breaks into up to `pieces` convex pieces cut through its shape about where it was hit (a Voronoi fracture, smaller pieces near the hit), each a body of its own with the body's material, moving as its part moved and flung apart at `speed`. Each piece carries its part of the body's picture, so a crate breaks into pieces of crate and between them they hold every pixel of it; slivers too small to read are merged into their neighbours, and pieces never break again.
- The knock is read from the speed two bodies meet at, not from the pushes the solve passes along, so a ball that breaks the first crate in a row breaks the next ones only as the pieces hit them (measured by the pushes, the whole row broke in one frame).
- A `break` power for pickups, events and strikes breaks a body on cue into `count` pieces; an event may break a fixed body, whose pieces fall, and a strike of `break` with a `cut` makes a blade that breaks what it passes through. The metadata lists each body that broke under `broken`, and `copies` no longer counts pieces. Bodies in a fluid don't break yet, and say so.
- The crate-smash preset: a heavy iron ball thrown through a pane of glass into a pyramid of crates; the glass shatters and the crates burst into planks.

### Walks and runs that read, and a new hero

- The motion review checks the gait, where the rig's legs trade places (a walk or a run): `armSwing` (the hands' cycle within 45° of exactly opposite the feet's), `contactLegs` (each two-bone knee at most 30° more bent than at rest wherever both feet are down) and `kneeLift` (in a walk, a lifted thigh at most 45° from rest). The old hero's walk passed slide, ground, spread and seam; it fails all three. The measurements are in the review's `gait`.
- Walk and run arms follow the legs' own cycle, computed from where the feet are aimed, so a run's arms are furthest out through flight, where its legs are held apart, instead of a fixed cosine that lagged them by 30–60°.
- Walk and run templates: arms swing against the legs, the arm on the leading leg's side furthest back at each contact (they were a quarter cycle late, so an arm stuck out forward mid-step), and an elbow bends as its arm comes forward; a run keeps the elbows bent. The planted foot's travel is centred under the hip. The body rides its legs: each pose sinks only as far as its planted feet need, so the legs are nearly straight at contact, and `bob` is the dip just after each contact (and a run's rise through flight). The lifted foot leaves behind the hip, rises with the heel up, passes under the hip and reaches forward to land. Past twelve frames, a walk's up pose sits opposite down around passing.
- The jump tucks: in the air each foot is aimed from the hip, a share of the leg's length at rest, so the legs push off long, tuck up under the body at the apex with the knees forward and reach down to land (they used to hang straight from take-off to fall). The body leans into the crouch and the landing, and the arms swing back in the crouch, forward through the take-off and down ahead of the landing.
- Feet roll when they are drawn to: a grid foot on a leg's end with `views` shows its toe-up view as the heel lands and its toe-down view as it leaves the ground (and at a jump's take-off and rise), held up so it never dips below the sole. Planted feet keep their heels down and feet without views stay flat. The hero's boots have both views.
- A hand that would show while all of its arm is hidden, as a far hand did when its arm swung forward behind the chest, gets more elbow bend (or, failing that, less swing), judged from the pose's own pixels, in walks, runs and jumps.
- The attack template's `windup` and `strike` are angles in the body's frame, so an arm that hangs from another part (a chest standing on the hips) swings the same way. Rigs whose arms hang from the body are unchanged.
- A posed figure keeps one outline round its silhouette: where a bone or mass outline falls inside the figure (an arm across the chest, the near leg over the far one), it takes the ramp step below the part's base colour. `"innerLines": "outline"` keeps the old black lines.
- `examples/hero.poses.json` is a new character drawn from a brief (`examples/hero.brief.md`): a courier in a teal jacket with a red scarf the templates sway, grid hands and chunky boots on a jacket bone over a small mass at the hips. Its parts have new names (`hips` and `chest` instead of `torso`), its ankles stand on `rig.ground` 33 so the soles cover the shins' ends (the old hero had a stray pixel under each foot), and its jump rises 3 pixels a step to stay on the canvas. `hero-sword` and `hero-magic` follow it.

### Smaller frictions for agents

- The presets listing (`pixel_help` topic `presets`, `pixelbolt presets`, `pixelbolt help presets`) is a line per preset, keyed by its name: kind, size, frames (and in how many animations), loop or one-shot, colours and what it is for. 72 presets were 21 KB, read on every effect request; they are now 9 KB. `full: true` (`--full`) gives the listing as before, with each preset's file and every animation's frames. What a lab preset is for no longer repeats its loop or one-shot.
- A prop held in a hand turns with it only with a relative `angle`; the art workflow said an absolute `rotate` kept "a held item in the hand", so a sword stayed upright through a whole attack. The `rotate` paragraph, the skill's Characters section and the quick start now say so, and `examples/hero-sword.poses.json` is the hero holding a sword at `angle: -45` on the near forearm's end, with idle, walk and attack. A rig holding a grid part lists it in the presets listing ("with sword in hand").
- An expanded poses source cut down to fewer animations compiles: a `motionInfo` entry whose animation is gone is skipped with a warning that names it, instead of stopping the compile with `poses.motionInfo.idle: unknown or null field`. A key pose that is no longer in its animation is an error that names the pose.

### Rigid bodies: heavy loads and touching pictures

- A heavy body resting on much lighter ones no longer sinks into them. A body resting on top of one more than ten times lighter is solved as if it weighed ten times the lighter, so a plank 50 times as dense as the balls under it settles at once (it sank in, bounced out and hopped 6 pixels for ever), a box 100 times as dense as the box under it stays on top (it slid off), and a table holds a load 2,000 times as dense as its legs. Hits and shoves keep the true weights: a heavy ball thrown into a pile of light ones ploughs exactly as far as before.
- Bodies that touch are drawn side by side. A pixel two bodies' pictures both claim (a small ball's square picture reaches past its round shape) is drawn for the body whose shape covers it more deeply, not for whichever is drawn last, so in a pile of balls of different colours no ball is drawn over its neighbour's place: a radius-1.5 pile drew 2,738 pixels inside the wrong ball over 120 frames and now draws 24. Ring escape, spinning hoop and blade bloom change by a pixel here and there; their motion is the same.

### Blade bloom: strikes, cuts, pivots, smears and crowds

- `strikes` give a power to whatever a named body pushes, at the end of the frame, each body at most once every `rest` frames: a strike of `split` by a turning blade multiplies every ball it touches. With `cut` (pixels a frame) the body cuts instead of pushing: it passes through the free bodies it touches and what it strikes leaves the way behind it at that speed, a split's pieces fanned about it, so a blade cutting through a pile leaves its newest pieces in its wake instead of sweeping them along ahead of it. A sleeping body that is cut wakes, and a cutter is drawn over what it passes through.
- An effect's `most` lets splits grow it to 4,096 bodies (default 256); the work estimate charges the crowd they can make, and the metadata counts `strikes` and `copies`. Pairs come from a grid of 4-pixel cells, the same pairs in the same order as before, 1.3 to 1.9 times faster on piles of 800 to 1,600 balls.
- A `vanish` power takes a body away; an event may take a fixed one, so a ring bursts and what rested in it wakes and falls out.
- A fixed body turns about its own `pivot` (a blade about its hilt), its faces moving with the turn, so the tip pushes as hard as it moves. `smear` draws a body's shape swept over its last frames, under the bodies, in bands: a sword's swish.
- `fillEvery` steps a fill list with time instead of at each hit; a body that splits takes the frame's fill with its copies, so each generation of a crowd has its own colour.
- The blade-bloom preset: a sword turning in a ring cuts one ball into three, and every piece it touches after, until 900 fill the ring and each turn washes a new colour round behind the blade; then the ring vanishes and they burst out.

### Rigid bodies: a glitch audit

- Drawing: a body steps on at halfway the way it last moved and holds only against stepping back, so one moving about a pixel a frame steps evenly (it drew 0, 2, 0, 2) while one that rocks still holds still, at whole and fine pixels, place and angle. A thin hoop no longer misses a pixel at each diagonal, small hoops no longer tremble, a small box turned a quarter keeps its shape, a turned picture sits on its body's middle, and no trail shows beside a resting ball or across a warp.
- Physics: a contact's two points bounce together, so a box dropped flat lands flat; a moving fixed body wakes any sleeper it touches, and woken bodies meet what they touch that substep; a tireless body's energy counts its spin (tireless boxes climbed out of the canvas); a polygon past a segment's end is not inside it; faces end where the obstacle's material changes; an impact needs more than a substep of gravity, so a body resting with one substep sleeps.
- Territory: a warped team ball takes the cells it lands on, and a cell its own team's ball is inside never changes hands (a ball flew through solid ground); coincident circles part along the way they move apart, so split fans come out in order; a held-speed ball bounces at any approach instead of sliding along a wall; the speed power stays within the speed limit.
- Bodies in a fluid: buoyancy follows a body through its substeps and the liquid round a body moves with the grid, so a light plank on still water settles instead of rocking; moving obstacles wake and carry the bodies on them; a body in a gas has added mass, so a light crate no longer swings at the speed limit.

### Korean and Spanish READMEs

- `README.ko.md` (한국어) and `README.es.md` (Español) summarize the English README like the Chinese and Japanese ones: what Pixelbolt is for, trying it, the skill, plugin, Claude Desktop and MCP setups, the eight tools, a tiny animation, fluids and rigid bodies, and the export bundle. Every README's language line links all five, llms.txt lists them, and the npm package ships them.

### The rest of the review of 0.12.0

- A loop with bodies closes as the warm-up runs into frame 0. Its closing frames draw the liquid round the bodies where they are drawn (blended back to the warm-up's places), with the warm-up's wakes, and blend each cell's fields only where it is open both now and then, so no body leaves a hole of its shape; the last frame is then exactly the warm-up's last. Drawn round the duck and crate where the cycle left them, the water wheel's liquid changed 82 cells at the seam against at most 56 in a step, and now 31, the warm-up's own step into frame 0. The water wheel's recipe and GIF are regenerated; loops without bodies compile exactly as before.
- A looping spell whose looks hold paints its cycle once. Painting it notes each look's bands, the holds are settled round the loop, and the frames are drawn from those notes, where it used to paint the cycle a second time to draw it: the output is byte for byte the same, it takes the drawing's budget once (the reading no longer needs one of its own), and it compiles about as fast as without a hold (the fireball 111 ms to 66 ms, the shadow spells 226 to 162, the water spells 137 to 99). The budget message no longer mentions `hold: 0`. `compileEffects(source, { stats: true })` adds `work.painted`, the pixels its shape layers' painting visited.
- A loop reports its bodies over its cycle: `hits` are the cycle's (counted from the start, they grew with the warm-up), `escaped` lists the bodies that leave in it at their frame of the loop, and a named body's path has a place for every frame, null once it has left (it stopped growing, so a body gone in the warm-up had an empty path). A body that leaves the canvas in the warm-up, which the loop never shows, or in the cycle, which brings it back at frame 0, is warned about. In `compileBodies` too, a body that leaves keeps a null in its path for every later frame.
- The bodies work estimate counts the obstacle faces each moving body is tested against (as many as the densest patch its size holds: a checkerboard has a face on every pixel edge, and a territory's cells up to two a cell) and, every frame, the pixels its drawing visits (each body's reach drawn finer with `subpixels`, its trail and the fine canvas). Eight boxes kept moving over a checkerboard counted 2.7 million updates and ran for 10 seconds, and are now refused before simulating at 464 million; an 18,000-frame match of 256 boxes drawn 8 times finer counted 958 million of the 4,000 million allowed and ran for about an hour, and is refused at 76,751 million. Measured against time, the presets and these cases run at 18 to 85 ms a million (bodies that fall asleep, less), so a compile within the budget takes about half a minute at most and a match a few minutes. The message names the faces and `subpixels` among what to lower.
- `pixelbolt sequence` writes a bodies match a frame at a time, simulating, drawing and writing each frame before the next and holding only the one a repeated video frame shows, so a long match is no longer capped by memory: 2,200 frames at 1080×1920, refused before, write in 85 seconds at a peak of 255 MB, and 6,000 frames at about 300 MB (2,000 frames made whole first took 306 MB). Its files are byte for byte what MCP writes. MCP still makes a sequence whole, within its size and time limits, and its refusal names the command. An export that fails part-way removes the files it had written, unless `--force` replaced earlier ones.

### Studio labels

- The studio's examples list counts each example's frames from its render, so the particle-effects example reads 60 frames (it said 57 since it gained three) and a changed example can't leave its count stale.
- **Save JSON** names a pose source `<name>.poses.json`, as the file name above the editor, the CLI and `examples/` do; it saved as `<name>.pixel.json`. The Frames dialog's command names the file Save JSON gives, so it reads a saved pose or wave source too (it always said `<name>.pixel.json`).
- The motion review names the gait checks (Arm swing, Knees at contact, Knee lift) with their measure, where it showed `armSwing: pass (undefined)`.

### Faster contact sheets and patch previews

- Contact sheets (inspect, render and patch replies) and the patch preview's before/after image are drawn without a new view of the frame for every pixel, and a revision comparison counts its colour changes by number instead of by string. A patch preview that recolours a 2560 × 1440 still now takes about 0.3 s instead of 1.0 s, a dithered 1920 × 1080 still 0.18 s instead of 0.55 s, and the compiled waterfall's contact sheet 5 ms instead of 43 ms (`npm run bench -- --compare`, interleaved). Every report, sheet and export is byte for byte the same.

## 0.12.1 (2026-11-06)

### Fixes from a review of 0.12.0

- A crowd of bodies that seals a liquid into one-cell pockets no longer crashes `compileFluid` (the pressure solve stops on a direction it hardly bends, and a body is never handed a velocity that isn't a number).
- A moving hoop no longer fills memory: rings are kept about their centre, and the bodies' drawing caches are bounded.
- A long match is refused before it is simulated when it won't fit: a sequence holds 4,294,967,296 pixels of different frames (about 2,070 frames at 1080×1920), and over MCP about what a call draws in its time limit, naming the `pixelbolt sequence` command, which has none. Replies of `sequence` (MCP and CLI) carry a summary of the match's figures; every frame's figures stay in `sequence.json`.
- Sources the renderer would refuse are refused before simulating: frames whose pixels pass the 4,194,304 a recipe holds at whole pixels too, and a heads-up display that wouldn't fit when drawn finer. A warp or magnet `to` is checked against the height on the y axis, so a tall board warps into its lower half. The `subpixels` error names a value that fits both limits.
- A looping spell whose looks hold reads its cycle on a budget of its own: charged to the drawing's, it had half the room, and a loop that compiled before the hold could be refused. The budget message names `hold: 0`, which paints the cycle once.
- The live fluid runner draws its bodies with every step, so a page that renders every frame and one that renders once see the same pixels.
- With worker threads, a presets listing past its budget still measures the first preset, so every listing adds to the cache on a busy machine.
- The territory preset's frames last 34 ms, a whole video frame at 30 frames a second, so a sequence of it skips none; `bodies.schema.json` matches the runtime for pickup, heads-up and team fields; `bodies` is in the help topic lists.

### Fixes

- A CLI command that writes several files (`compile`, `autotile` and `import` with `--metadata` or `--preview`, `patch` with `--image`, `inspect`'s extra sheets) refuses two outputs that are one file on disk under different names (a hard link, a symbolic link, a short name), even with `--force`, and writes nothing. Before, `compile --force` wrote the recipe and then its metadata into that one file and replied `ok`.

## 0.12.0 (2026-11-05)

### Steadier spells and waves

- Shape looks hold their bands from frame to frame (`hold`, a share of the gap between thresholds, default 0.3). A pixel enters a new band as soon as the field crosses into it, but goes back to the band it just left only once the field has passed the threshold by that margin, so rippling beams, boiling bursts, noisy rings and lit rims no longer flip pixels back and forth every frame. A still field, and one that only rises or only falls, draws exactly as before; lit and shade bands hold too; and a loop's bands are settled round its seam, so every loop still closes exactly. Counting pixels drawn in the same colour a frame before and after but changed in between, the shipped effects flip over a third fewer: the fire projectile 7.8% of its pixels a frame to 2.7%, the fireball 7.2% to 3.0%, the lightning area 10.6% to 2.5%. `hold: 0` draws each frame on its own.
- Wave looks hold the same way (`look.hold`), so the interference and portal loops have no flipping pixels left (0.7% and 0.1% before); `hold: 0` keeps each frame a function of its time alone.
- `dissolve` lays its pattern where a particle stands as it starts to dissolve and moves it with the particle, so a rising ember fades out once instead of blinking as it crosses a pattern fixed to the canvas, while particles that stay put still thin out in step. Tidewatch's `fx` recipe and atlas are recompiled for it (only the poof changes).
- The lightning buff's ground ring crackles with boiling noise instead of strobing between two rings every other frame (26.7% of its pixels flipping a frame to 4.6%), and the water buff's swirl drifts round its ring in swelling drops instead of jumping a lump's width a frame (14.2% to 3.7%). `test/fx-steady.test.js` holds these bounds.

### Rigid bodies

- A new source format, `pixelforge-bodies` (`src/bodies.js`, `bodies.schema.json`, `pixel_help` topic `bodies`), simulates rigid bodies and bakes them into palette grids: circles (radius 0.5 is one pixel), boxes, convex polygons and fixed hoops with a gap, with gravity, walls and pixel obstacles. Bodies bounce (`bounce`), slide (`friction`), roll, stack, shove each other by `density`, and come to rest: a slow body falls asleep and holds exactly still, and a knock wakes it and every sleeping body resting against it. Sequential impulses in substeps with speculative contacts, so a pixel thrown at the speed limit never passes a one-pixel wall; pixel obstacles are traced into straight runs of edges, so a box slides along a floor of several symbols without catching on the seams.
- `fixed` bodies with `velocity` or `spin` move exactly so and push what they meet; `weightless` bodies float; `asleep` bodies hold still, even in the air, until hit; `tireless` is an open cheat that gives a ball back the energy each hit cost. A `fill` list changes colour at each hit, `trail` draws where a body was, `symbol` draws a sprite turned with it, and `ring` and `grid` lay out copies. A box, polygon or symbol is drawn turned to the whole degree (blocks under 6 pixels stay square), or with the source's `subpixels` smoothly, finer than the world's pixels.
- The metadata reports hits, the bodies that left the canvas and when, the frame from which everything rests, and the paths of named bodies.
- Bodies share a liquid: a `pixelforge-fluid` liquid effect takes `bodies` (physics model, section 13). Each is a moving solid in the solid layer that shoves the liquid aside, so it splashes into water and stirs sand. Water floats it by its density (buoyancy from its exact shape below the level beside it, so the lift grows smoothly), and drags it toward its flow, more the faster they part, sampled a cell past the one it touches so a body never pumps itself on its own wake; half the submerged liquid joins its mass. Sand at rest holds bodies up as ground and grips them, and sand that slides carries them. Presets crate splash and sand slide.
- Bodies go wherever a fluid does (physics model, section 13). A turning body stirs what it turns in: each of its cells moves at its velocity plus its turning, and a cell it leaves refills from the liquid beside it, so a spinning paddle drives a pool round with no hole of air behind it. What rests on a body weighs on it: the liquid or sand in the column over each upper face presses there, so sand poured on one end of a plank tips it. Resting sand is soft ground, stopping a body sinking without ever throwing it out. In a gas a body is pushed by the gas's pressure and dragged by its flow, so a blast throws crates, and `gravity` (which a gas takes only with bodies) pulls it. With `heat` a body keeps a `temperature`, so a red-hot stone boils the water it lands in. In a loop the bodies run through the warm-up and the closing frames blend them back to where the cycle starts, with a warning for a fixed body whose spin doesn't come round. The live runner steps them, a push moves them, and `bodies` reports where each is. Presets water wheel, hot stone and plank tip.
- Turned bodies keep their shape: `turnRows` in `src/craft.js` turns a box, polygon or symbol to the whole degree as a pixel artist turns a sprite. Its sides are turned to whole pixel steps, so they stay straight and even with opposite sides alike; a corner that would end in a lone pixel takes the pixel beside it; and each pixel copies one from the same ring of the picture (edge, the ring inside, further in), so an outline and a crate's frame stay closed lines, with the inside sampled through Scale2x so a thin line inside stays joined. Resampled exactly, a turned box grew a nub at each corner and bent sides; ranked by coverage it rounded into a blob. A test holds every whole degree for boxes from 6 to 24 pixels, planks, a stone and a crate: one piece, no pixel hanging by one side, no notches, opposite sides alike, about its size and centred, outline closed, and a degree's turn changing only about one ring of pixels.
- `subpixels` (2–8) on a bodies or fluid source draws the bodies that many times finer than the world's pixels: each body is its own picture, each of its pixels a square turned exactly with the body and placed to a fraction of a pixel, so a tumbling crate or a falling stone turns and moves smoothly and never changes shape, which no drawing at whole pixels manages for a small box. The obstacles, background and liquid are drawn in blocks that size, and the canvas grows by the factor within the recipe limits (256 a side, 4,194,304 pixels over the frames), which the error states. The body presets use it: crate splash, sand slide and plank tip 3, water wheel and hot stone 4, crate topple 2 (now 190 frames).
- A small pocket a body leaves in the deep, sealed off by the liquid and the bodies, is drawn as liquid while the liquid closes it: drawn empty it started a fresh surface, a pale block in the deep under a turning paddle. Pockets that touch no body (a bottle's air) are drawn as before, and every preset without bodies is unchanged. The water wheel also drops its speed look, whose noise dither speckled the stirred water from frame to frame.
- Territory, power-ups and long matches (physics model, section 13a; `src/territory.js`). An effect's `territory` is a grid of cells owned by teams: a body's `team` passes its own team's cells, meets the others' as walls and claims every one it hits, and the metadata counts each team's cells every frame. `speed` holds a body's speed along its heading (an open cheat, like `tireless`). `pickups` (taken by the first body to reach one) and `events` (given to a named body at a frame) grant `split`, `grow`, `speed`, `warp` and `magnet`. With a territory, `hud` draws the score over the board each frame: texts with `{team}`, `{team%}`, `{leader}`, `{news}` and `{frame}`, and share bars. A match longer than a recipe's 256 frames (up to 18000) goes straight to numbered video frames, never a recipe: `pixelbolt sequence` takes a bodies source, and MCP `pixel_compile` takes `sequence`. Preset territory: tide against ember.
- Drawing holds still: a body keeps its pixel until it has moved clearly past halfway to the next (and its drawn angle likewise), so one rocking about a boundary holds still instead of flickering, and a round hoop is one fixed ring whose gap turns, where its turning walls redrawn every frame trembled. Drawn finer (`subpixels`), a body keeps its fine pixel and its angle the same way, and its place is snapped so the picture's pixel edges fall between the fine pixels' centres: sampled on them, a crate resting a hundredth of a degree off square was drawn sheared (half of each side a fine pixel out), and a crate rocking on the water shimmered. A spinning body still turns evenly, drawn at its own angle every frame. In a liquid, a body's cells under the surface show the liquid wherever its drawing leaves them uncovered: drawn empty, they were holes under the floating ball that came and went as it bobbed, and 80 to 300 empty fine pixels round the water wheel's paddles in every frame. A surface the bodies stir is drawn without its narrow dents (a pixel deep and up to three across, filled from the bottom up so a V-shaped notch flattens into the trough around it): the ripples the water wheel's paddle sends up opened notches over it in 10 of its 40 frames, and now none; sand and a liquid with heat keep their rough surfaces. Measured over the presets, a body at rest now changes no pixel (the crate topple's crates changed 9.5 while still, the plank tip's plank flickered after it landed), crate splash's bodies stop changing at frame 77 instead of 101, and its shimmer while still drops from 43 pixels to 2. The physics is unchanged.
- Presets with GIFs (`showcase/bodies/build.mjs`): ring escape (a ball knocks a ring of blocks loose until it escapes), bouncing pixel, spinning hoop and crate topple.

### Steadier fluids

- Fluid looks hold their bands. Each pixel remembers the band it was drawn in on the frame before and keeps it until its field has clearly left it, so a field hovering at a threshold no longer flips pixels every frame: a fire's white core and dithered fringe, smoke and fog fringes, light and shade along a honey rope, a liquid's surface and the depth bands under it. A pixel settled inside its band changes once its field has stayed across a threshold for two frames, or at once when it is clearly past (a quarter of the band's width); one that has just changed goes back only once its field is clearly past again. Steady rises and fades are drawn at most a frame late, smoke thinned below its lowest threshold goes at once (a one-shot still ends empty), and the motion is as lively as before. Over the 28 presets without bodies or arcs, pixels in the fluid that change and change straight back fell by about half (167 to 79 a frame in all): campfire 19.7 to 8.2 pixels a frame, dry ice 17.2 to 8.5, waterfall 14.2 to 4.9, magic swirl 11.8 to 5.1, explosion 8.5 to 2.3, torch 8.3 to 2.8, hourglass 8.3 to 1.6, honey 6.9 to 2.6, glug 5.7 to 1.1. The electric presets' strobing is their pulsed supply and stays.
- A loop draws its warm-up too, unseen, so the memory runs into frame 0 as it runs through the cycle, and over the closing frames each pixel hands its memory back to the warm-up's, so the seam is as seamless as before. A live runner draws every step once, so its frames still match `compileFluid`'s, however the steps are batched; `render()` reads that frame.
- Sparks, whitewater and bubbles keep their drawn pixel the same way, so one swaying at a pixel's edge no longer steps back and forth, and a held one is never drawn over an obstacle or ice it has slid past.
- Every fluid preset's pixels change (GOLDEN, the live hashes, the fluid blast example and the fluid GIFs are regenerated); a test bounds the flicker of campfire, torch and honey and checks they still move.

### Added

- MCP Apps previews: a self-contained inline pixel art player for compatible hosts, with frame stepping, speed, animation and background controls, render delivery details and optional playground links. Preview data stays in result metadata; clients without the negotiated extension are unchanged.

### Sand and other grains

- A liquid's `granular` makes it sand, salt, sugar, gravel or dry snow: friction that grows with pressure in place of thickness and elasticity (Drucker–Prager after Zhu and Bridson, simplified; see the physics model, section 10a). A heap holds a slope up to its angle of repose at any height, where a yield stress holds one only up to a height: `repose` (degrees, 5–45, default 33) is that angle, and a settled bed whose gravity is tilted keeps it to within two degrees from 15 to 45. A face steeper than its repose avalanches down to it, a column slumps into a ramp at it, and a heap comes to a dead stop: grains that hold move as rigid pieces, at rest on what they press on, and a grain that barely moves on them sleeps.
- Grains land dead: the fall the pressure solve stops costs the motion across gravity Coulomb friction, and whatever a landing adds beyond the grain's weight is lost, so a stream builds a heap under itself where water splashes out flat (under the same stream, sand stands 7 pixels high over 16 where water spreads 5 high over 33).
- `cohesion` (0–8) makes grains damp: they hold as dry ones do that many pixels down, so damp sand stands steeper and keeps a sharper top. Grains take no `yield`, `heat` or `air` (each refused with the reason), and `tension` defaults to 0 for them. Every other liquid compiles exactly as before.
- Three presets with GIFs: [hourglass](examples/hourglass.fluid.json) (sand drains through the neck, the top caving into a crater as a heap builds below), [sand gate](examples/sand-gate.fluid.json) (a board lifts and a bin of sand slumps into a ramp and stops) and [sand plough](examples/sand-plough.fluid.json) (a blade pushes a layer of sand into a heap that spills over it). The Fluid lab lists them, with Steepest slope (repose) and Damp (cohesion) sliders for grains in place of Thickness and Firmness.

### Smoother for agents: fixes from hands-on trials

Agents made a chest, a potion, a knight, a torch, poison spells and a farm tileset with scenes from the docs alone, and logged where Pixelbolt slowed them down. These are the quick fixes.

- `expect.frames` takes a count per animation, `{"idle": 4, "walk": 8}`, where a name the recipe lacks is a mismatch. One count still applies to every animation, but a one-frame animation beside longer ones (a standing pose, a prop) is left out, with a note. When no animation plays the count but the animations' frames add up to it (the sheet's frames in all), the check gives one problem that says so and offers the per-animation form, instead of telling every animation to repeat names until it plays the total. A fix for too few frames asks for the missing poses and offers a repeated name only as a hold. When GIFs are a whole number of times the asked size, their fix also offers that `gifScale` (MCP `pixel_render` and `pixelbolt render`).
- An unknown field or operation names the one most likely meant and lists what is accepted: `width` on a `rect` says `did you mean "w"?`, `circle` says `"ellipse"`, and one-letter typos (`elipse`, `durration`) and other cases (`Rect`) are caught. A required number that is absent is called missing.
- A `pixelforge-fx` source reports every broken layer and emitter at once (up to ten, in `errors`), as recipes do, instead of one per compile. A child of a broken emitter gets no knock-on error.
- `pixelbolt compile` and `autotile` always list `warnings`, empty when there are none, and the hint says what the unsaved metadata is.
- `render`, `scene` and `sequence` refuse an `--out` named like a file (`scene.png`), which used to make a folder of that name, and say what to use instead (`--image`, or `pixelbolt gif`).
- `pixelbolt help <topic> [section]` prints what MCP `pixel_help` returns: the quick start, a guide or one of its sections (`pixelbolt help workflow "Particle effects"`), a schema, the example or the presets. The skill tells shell agents to read the long guides a section at a time; the workflow passes 160 KB. The topics and sections live in `src/help.js`, shared with MCP.
- In the scene schema, a placement's `repeat` and `step` and a tilemap's `tile` describe what they are (copies, spacing between them, the cell size) instead of a canvas position.

### Fixes

- The studio serves `territory.js`, so the Fluid and Effects labs load again, and a test follows every module the studio pages import.
- A recipe `tilemap` whose legend draws `symbol`s with `autotile: "corner"` is refused on an odd cell width or height and on an iso map, as corner templates and a scene's corner frames already were. With no error, an odd cell drew its tiles at half-pixel positions, and an iso map drew them on a grid corner tiles don't support. The agent guide says corner maps need an even, square cell.
- MCP `pixel_help` is no longer annotated read-only (`readOnlyHint` is now false), because its `presets` topic keeps what it measured in the export directory's `.presets` folder once that folder exists. Clients that run read-only tools without asking now ask for it as they do for the other tools. It still never creates the export directory and changes nothing outside its own `.presets` cache (`destructiveHint` stays false).

### Particles that come to rest

- An effect emitter with a `floor` or `ground` takes `rest: true`: a particle that lands stays where it lands, lying on its floor with its slide, `sway`, `spin` and `play: "loop"` stopped, so snow, leaves, petals and coins settle instead of shimmering sideways on the floor. With `bounce`, a particle bounces until a rebound can't lift it (slower than its gravity or half a pixel a frame), then rests; children it lands with still inherit the landing's velocity, and children it trails spawn where it lies. Without `rest` every effect draws as before.

### Faster start-up

- The presets listing (`pixel_help` topic `presets`, `pixelbolt presets`) measures presets in parallel worker threads, up to eight, so a cold listing of the shipped presets takes about a quarter of the time (about 6 s instead of 22 s for 71 presets on a many-core machine) (CI's 4-core runners use three). The listing is byte-identical, each worker keeps the MCP tool worker's memory limit, and a runtime that can't start workers measures them one by one as before.
- Every CLI command, MCP tool worker and page that loads the engine starts about 100 ms sooner: the seam check's tables of tile joins are built the first time a seam check runs, not whenever the engine loads (`pixelbolt help` 229 ms to 127 ms on the PC that measured it). Seam checks report exactly as before.

### Docs and skill text

- The README and `llms.txt` set up other MCP clients with `npx -y pixelbolt@latest mcp` (no clone), add Kimi Code, DeepSeek Harness and OpenCode configurations, and give the `npx skills add skulitom/Pixelbolt` line for the skill.
- The pixel art skill's paragraph for a copy of SKILL.md alone (as `npx skills add skulitom/Pixelbolt` installs it) runs only released code: when the CLI calls a command, option or field unknown, the skill says to check its spelling and where it goes (`npx -y pixelbolt@latest help` lists the commands and options, `schema` the recipe's fields) and to leave out one written where and as the skill or the GitHub docs give it, which is newer than the release, instead of running Pixelbolt from GitHub's main branch with `npx -y github:skulitom/Pixelbolt`. It also says to skip the paragraph where `bin/pixelbolt.js` is two directories above the skill (a checkout, the npm package, the Claude Code plugin and Pixelbolt Studio), and says only that copy comes from main.
- The desktop bundle's notes (docs/PUBLISHING.md) and the authoring guide say what `saveAs` with `overwrite` replaces for every file type it writes: a JSON file only if it is a recipe, atlas or sequence, a `.tres` only if it is the same kind of Godot resource (SpriteFrames or TileSet), and a `.tsx` only if it is a Tiled tileset. Before, they named only the JSON rule.

## 0.11.0 (2026-11-02)

### Fixes from a review before the release

Five reviewers read everything since 0.10.0 (liquids, heat and electricity, tile sets, effects, and what ships); what they confirmed is fixed here.

- A loop's air-pocket bubbles carry on across the seam: a loop simulates on until the `air.bubbles` still rising when its cycle ends have ended, and draws them again from frame 0, as it does other sparks. They used to pop out where the loop repeats, and frame 0 had almost none.
- A loop's bubbles that push the water (with `lift`, or any bubble when air pockets are on) live through its warm-up, as a boil's do. The dome they raise and the pockets they gather into are there from frame 0, and only those born in the recorded cycle are drawn. Made in the cycle only, the aquarium's dome was missing at frame 0 and the seam's blend lowered the water under bubbles still rising through it, so they hung in the air. A bell's pocket in a loop appeared late in the cycle and was blended away. Bubbles that push nothing loop as before.
- Bubbles keep moving through a loop's last warm-up frames instead of waiting there while the water flows on. The boiling pot's steam no longer builds up over the cycle only to be cut back at the seam.
- The aquarium and boiling-pot golden hashes and GIFs are updated on purpose; every other preset keeps its own. The aquarium compiles about a fifth slower.
- Frost stays where it grows under gravity: a finger's cells, which touch only at a corner where it grows at 45 degrees, settle as one piece with the frost and the cold surface they grew from, and a cell whose frost is gone no longer goes on taking frost in mid-air (with the liquid's usual gravity, the frost window's corner fingers broke off, heaped up on the sills and grew again where they had been).
- A smooth obstacle that vanishes on its keys, or leaves the canvas, in a liquid with `heat` no longer leaves its outline behind: the water it held falls, as it does without heat.
- A pool heated from below by an obstacle hotter than `heat.boil`, with `vapour` but neither `vapour.bubbles` nor `heat.evaporation`, is warned about: water that boils under the surface waits there, since heat moves by temperature, which holds at the boil, so the pool never steams.
- Only gas becomes thermal plasma: over a liquid, a plain obstacle hotter than `electric.ionize` was read as plasma inside its own pixels, reported in `peak.ionization`, and grew arcs as if it were grounded metal.
- Heat settings that would do nothing are refused with the field they need: `heat.condense` without `vapour`, and `heat.deposit` or `heat.branch` without `frost`. An ice look that draws `ionization` or `current` is refused with the right reason (plasma burns in the air, so draw it in the vapour's look).
- The work budget counts arc growth: each breakdown pick costs a pass over the canvas, so an electric effect with a high `growth` no longer runs several times longer than its estimate.
- A Godot TileSet keeps a tile whose animation comes back to its first frame (a hold, or a loop that ends on it). It used to drop the tile altogether while warning that it "became still tiles of its first frame". A frame that starts one animation and appears later in another also stays a tile.
- A forced export (`render --force`) over an earlier export of the same recipe removes the `name.tileset.tres`, `name.tsx`, `name.tres`, `name.css` and `player.js` that the earlier export wrote and this one doesn't, such as after `sheet.trim` is added to a tile set. They used to stay beside the new sheet, describing a grid it no longer has. Only files whose text is still what Pixelbolt wrote go, and `player.js` stays while another export shares the folder.
- The seam check compares a variant's terrain with the set's: where their tiles meet, an edge drawn in another place (another depth, jitter, round or seed) is a `Seam` warning, one per pair of templates. It used to trust both terrains and report nothing while the outline stepped at every join. Another fill or outline colour is still not a seam.
- A terrain's bands no longer look across the tile border into a neighbouring terrain cell, so its tiles stitch into exactly what the terrain draws. A side shallower than another side's bands, beside a wall with jitter, used to put a stray outline pixel at inner corners. The shipped terrains draw the same pixels.
- A terrain compiles at the smallest tile, 2 pixels: its edges' turns and speckle clumps default to at most the tile. It used to fail on a `size` the source never gave.
- A layered set of four layers with variants of a plain tile is refused at the layer's `variants`, since four layers already make the recipe's 256 frames. It used to fail on the generated recipe's frame count.
- Layer keys must differ in more than letter case, and a frame template that would make an invalid tile name (a digit key at its start) is refused at `autotile.frame`. Both used to fail on a generated frame name.
- Tiled files hold any instance name or asset id: tabs and line breaks are written as character references, and characters XML can't hold become U+FFFD. A name with a control character used to make `scene.tmx` unreadable in Tiled.
- The render check's motion notes no longer misfire on effects: a loop is judged by its whole silhouette and by its largest body, an uneven step or a jump at the loop must redraw half as much again as a usual step, and a tall body's lowest row may wobble a row for every 12 of its height. So sparks, embers and boiling outlines no longer earn lift, uneven or jump notes on loops their compiler keeps seamless (the poison, shadow and fire spell projectiles and buff, the torch), while a single hand-drawn body is judged as before.
- A trail layer spanning a looping effect reads its places round the cycle, so frame 0 smears back through the last frames and a closed path loops with no seam (it used to vanish at frame 0 and the compile warned of a jump).
- Measuring an aura's distance field counts against the shape layers' shared work budget, so an aura on every frame of a long animation, or many auras, are refused with the usual message instead of measuring for minutes in the CLI.
- A spinning particle's symbol is checked up front: its visible width plus height may be at most 360 pixels, so its 45° turns fit a recipe symbol (larger ones used to compile into a recipe the renderer refused, naming `project.symbols.<name>_r315`).
- `pixel_help`'s `guide` and `workflow` topics open with their sections and sizes, and `name` returns one section (`{ "topic": "workflow", "name": "Fluid effects" }`). The workflow passed 165 KB, more than many clients keep of one reply, and its fluid section, where this release's physics is documented, came last.
- The presets listing writes its cache only into an export directory that already exists, so `pixel_help`, a read-only call, no longer creates `output/.presets` in a fresh project.
- The presets listing's time budget counts only the measuring, not hashing the engine and reading the folder, so on a busy machine a listing still measures its first preset (a test of it failed under a full parallel run).
- The README and `llms.txt` describe the presets (`pixel_help` topics `presets` and `preset`, `pixel_compile`'s `preset`, `pixelbolt presets`, `compile --preset`), this release's fluid physics, and terrain, corner, transition, slope and Tiled tile sets.

### The fluid features meet

- Arcs reach water. A liquid with `heat` and `vapour` can have `electric` settings and electrodes: arcs burn in the air over it (the vapour's gas, whose flow lifts them), and the field is solved through the water, which conducts, and the ice, which hardly does. Water takes an arc as a grounded edge does (the foot stays where it struck; the water grows no streamers), plasma never enters it, and the current heats it as current² ÷ conductivity, so the water where an arc lands boils into steam with no setting of its own and the matter ledger holds. `vapour.look` draws `ionization` and `current`. Over a liquid `electric.iterations` defaults to 48, and a supplied electrode's potential is now held between its supplies' (an unconverged solve could drive it past them; no gas preset ever did).
- Heat works with keyed and smooth obstacles: a hot spoon lifted from honey carries a warm coat and clings as a cold one does, a heated piston boils the water it pushes into, and the meltwater of an ice cube on a smooth hot slope runs down it. The solid layer follows the obstacles' places and velocities with the ice in it, and the smooth outline is traced again as ice comes and goes.
- Bubbles gathering under a ceiling become an air pocket: two that touch but cannot merge, with eight square pixels of air between them, clear that many cells under the ceiling, the water gives way and rises elsewhere, and the pocket keeps their air while the bubbles that follow join it. A pocket that reaches open air vents: a cup held mouth down keeps its air until its top is opened, then water gulps up inside it.
- A body of liquid sealed in by solids and ice with no air at all keeps its volume: the pressure solve gives up what it cannot answer instead of running off to huge pressures (water caught between ice and a smooth slope).
- A new preset, [lightning into a pond](examples/lightning-pond.fluid.json): two strokes strike a pond and each boils a puff of steam where it lands.
- Frost grows as fern-like fingers instead of a ragged rim: a finger starts at seeded spots on a cold surface (most often in corners), grows straight at its tip, forks at 45 degrees into shorter branches a pixel apart (`heat.branch`, default 0.5) and stops short of other fingers, and frost grows only into air below freezing. The frosted-window preset is regenerated (its golden hash and GIF change on purpose).
- The boiling pot loops seamlessly: a loop draws the boil bubbles born in its recorded cycle and simulates on until they end, wrapping them to frame 0 as sparks are, so no bubble pops in or out where the loop repeats (its golden hash and GIF change on purpose; the metadata's `steps` counts the frames actually run).
- Mist stays out, written down in the physics model: open cold vapour already sinks and draws as fog, and condensing it into water makes every steam plume rain.
- Cross-feature tests: an arc into water that steams it and keeps the ledger, a heated piston and a smooth hot slope, honey on a heated lifted spoon, bubbles gathering into a pocket under a cup and a pocket venting, and an ice cube floating in a sealed jar with an air pocket while bubbles slide under it. Every other preset keeps its golden hash and GIF.

### Phase changes: ice, steam, dew, frost and dry-ice fog

- A liquid's `heat` gives every particle a temperature on the gas scale (0 the room's air, water freezing at −0.5 and boiling at 0.5) and lets it change phase. Heat comes from fills and emitters (`temperature`, and `frozen` fills for ice) and from obstacles with a `temperature` (a hot plate, a cold lid), and flows between neighbours, from obstacles and to the air. Melting and boiling hold the temperature while a latent heat is taken up, so ice never flickers. Ice needs a seed (ice or a cold solid, or well below freezing), so a pond chilled from above freezes in from its shore; ice joins the solid layer as `ICE`, so water, bubbles and air pockets meet it as a solid, and a piece with nothing under it settles, floating where water flanks it.
- With `vapour`, boiling (and, with `evaporation`, warm water) makes steam, a gas moved by the gas solver over the air with the water as moving walls; a boil inside the water makes bubbles (`vapour.bubbles`, the bubble sparks with `lift`) that carry their vapour up. Steam touching anything colder than `dew` beads as dew and drips back; with `frost`, vapour grows straight into ice on cold surfaces; with `sublimate`, ice turns straight into vapour.
- Matter is kept exactly: each frame's figures carry `water`, `ice`, `vapour`, `added` and `taken` in cells' worth.
- In a gas effect, an obstacle's `temperature` warms or chills the air touching it.
- Five new presets: [ice cube melting](examples/ice-melt.fluid.json), [pond freezing](examples/pond-freeze.fluid.json), [boiling pot](examples/boiling-pot.fluid.json) (a loop), [frosted window](examples/frost-window.fluid.json) and [dry-ice fog](examples/dry-ice.fluid.json).
- Opt-in: every source without `heat` (or, in a gas, without an obstacle `temperature`) compiles exactly as before, at the same speed within noise. Heat alone adds under a tenth to a liquid's compile time; vapour about doubles it.

### Plasma and electricity

- Gas effects can carry electricity (`src/electric.js`). An obstacle with a `voltage` (volts, or keys `[{ frame, voltage, over }]` that change it on cue) is an electrode, and `conductor: true` makes an obstacle metal that arcs run through. Each step solves the electric field over the gas and grows plasma by the dielectric breakdown model where the field exceeds `breakdown`, at `growth` cells a frame, forking like lightning or keeping to one path as `focus` says. Plasma rides the gas as a linked chain one pixel thin, so heat lifts and bends an arc without blurring it and its ends slide along the rods. Current keeps a channel lit (`sustain`, below half of which it goes out) and heats the gas (`heating` × current²), so a Jacob's ladder climbs on its own hot air; without current, plasma recombines (`recombine`) into an afterglow, and its trace guides the next strike for `memory` frames, so lightning restrikes down the same channel. An electrode's `resistance` sags its supply under load, so a long arc starves and one strike stops the other leaders, and `charge` stores charge for strike-and-recharge bursts. `electric.ground` holds canvas edges at 0 V, and `electric.ionize` makes hot gas plasma without electrodes. A decoration with a voltage may be unseen (`draw: "none"`), and a gas with electrodes needs no emitter.
- Look layers draw two new fields, `ionization` and `current`, and any layer may have a `halo` glow; the metadata's `peak` gains `ionization` and `current`.
- Four presets with GIFs: Jacob's ladder, lightning (a one-shot with a restrike), Tesla coil and plasma globe, each compiling in 0.4–0.9 s. An electric gas costs about two to three times plain gas per step. Gases and liquids without electricity are unchanged, golden hashes and GIFs included.
- Not yet: there is no magnetic force on arcs, and voltages do not alternate on their own (keys pulse them).

### Air pockets that keep their air

- A liquid's `air` setting keeps the air it seals off. Off by default: air the liquid seals off has no pressure, so an upturned cup floods at once. With `air: { stiffness: 40 }`, each region of air sealed off from the open canvas edges is a pocket that keeps its amount of air from step to step (pockets that meet add their air, one that splits shares it out) and pushes back by the gas law, in pixels of head: under *h* pixels of liquid a pocket keeps stiffness ÷ (stiffness + *h*) of its size. An upturned cup fifteen pixels down keeps about three quarters of its air at 40 and nearly all of it at 1000, and settles as still as water does without air; a sealed bottle glugs as it pours (without air it empties in about 25 frames; with it, more than half is still there at frame 40, in pours with holds of 7–15 frames between them, over six seeds).
- Each pocket's pressure is one more unknown in the liquid's conjugate-gradient solve, with the gas law linearised implicitly, so the system stays symmetric and any stiffness is stable at any `substeps`. (As a pressure fixed from the volume at the start of each step, a pocket rang at stiffness 200 with one substep and at 1000 with two.)
- A bubble is a pocket too small to show. A sealed gap of three to eleven cells with no pocket before it (air a splash or a pour traps) lets its air go once as bubbles that start in the liquid at its edge, and a pocket squeezed below three cells does the same; `air.bubbles` draws them (`colors`, `life`, `rise`, `wobble`, `lift`, `pop`), and without it that air leaves unseen. Gaps under three cells between jostling particles close as before. A bubble that rises into a pocket gives it its air.
- A new preset, [glugging bottle](examples/glug.fluid.json): a bottle upside down over a glass holds its water back until a big bubble pushes up its neck, and pours again.
- Liquids without `air` compile exactly as before. With it, compiling takes 4–25% longer.

### Sticky liquids move with what they touch, and stretch into strings

- A liquid moves with an obstacle it touches. Adhesion used to treat a moving obstacle as if it stood still: it held liquid where the obstacle had been, and each whole-pixel jump left the liquid a pixel behind, so a bar dipped 16 pixels into honey and lifted out kept a pixel or two of it, and a stirring stick dragged nothing. Now adhesion is measured from where the obstacle really is along its move (between its whole-pixel jumps), and away from it means away from where it is going, so a lifted spoon keeps a coat and draws the honey under it up after it. Water barely follows, and a cut (a key with no `over`) carries nothing.
- The cells a moving obstacle leaves stay liquid for 24 frames wherever liquid or solid closes them in, so liquid flows in behind it instead of leaving a hole a thick liquid takes many frames to close; air reaching them ends that. A trailing face holds still for a step against a cell it has already packed too full, so liquid running off a lifted spoon gathers under it instead of being packed against its pixels.
- A part-open face beside a moving smooth obstacle is dragged toward the obstacle's velocity, not toward rest, so a viscous liquid is dragged along a moving smooth obstacle as along a pixel one.
- Obstacles take their own `adhesion` (0–4), which replaces the effect's for liquid touching them: a sticky spoon beside a non-stick pan.
- A `strand` look field (liquids) draws liquid stretched thinner than the density can. A string one particle wide is spread over three pixels by the density's blur and vanished long before it broke; the strand field is 1 along a one-pixel path through cells that hold particles but too little density, where it joins two pieces of drawn liquid or hangs at least 3 pixels off one. Nubs, fringes and loose particles are left out, so a resting pool and a falling drop draw exactly as before.
- A new example, [honey dipper](examples/honey-dipper.fluid.json), lifts a sticky dipper out of a nearly non-stick jar: the honey is drawn up into a peak, a glossy string joins the dipper's tip to it, thins and snaps, and its end curls back into the peak.
- Every other example keeps its golden hash and GIF: none has a strand layer or an obstacle of its own adhesion, and dam-break's gate, the one moving obstacle in a liquid, lifts out of water with no adhesion and leaves no closed-in cells behind it.
- Not done yet: a residue look (a wet colour on obstacles where liquid has been, fading over frames) and sticky droplets that land on an obstacle and stay as a pixel that slides or drips.

### Slime and snow heaps

- A burst fill's pieces have their corners rounded off before they fly: twice over, a cell with four or fewer of its eight neighbours in its own piece is trimmed, its water going back to the piece as a gap's does, so the volume is kept and a piece of six cells or fewer stays whole. The straight cuts made every piece a sharp-edged shard, and an elastic liquid kept those corners all the way down: the slime-burst example's pieces landed as flat, notched slabs and now fly as blobs and settle as domes. The trimmed water crowds the pieces for the first frames, so they swell back as they fly.
- The roof-snow example firms its snow gradually over frames 24-34 (yield 3) instead of at frame 28, so the falling column slumps into a rounded drift about five rows high at the wall and stops, where it spread into a wedge about three rows high. Firming it sooner or all at once froze the column as a tower or a toppling arch.
- The slime-burst and roof-snow golden hashes and GIFs are updated.
- Still open: the slime example's rebound is a tall bullet with straight sides for three frames before it settles into a dome, and its second wobble is a single pixel. Its tension and yield don't change that shape; it comes from the elastic model.

### Bubbles that behave like air

- A liquid's spark with `rise` is a bubble that behaves like air. It rises `rise` pixels per frame through still water, against the liquid's gravity (keys included), on top of the flow that carries it, so it rises steadily, a current sweeps it along and a plunging stream drags it down first. Where it meets an obstacle or a closed edge it slides along it instead of ending: up a sloping ceiling, out from under a ledge within five pixels, or it waits there; bubbles waiting under the same ceiling that touch merge into one holding the air of both, up to three pixels across. A solid that moves onto it, such as a ledge coming down, pushes it aside. It ends where it reaches the air (bursting there with `pop`) or at the end of its life. `wobble` sways it from side to side, and `lift` (0–1) hands that share of its buoyancy to the water around it as a force, so a column of bubbles drives an upwelling: about a bubble a frame with `lift: 1` raises a dome a few pixels high on the surface over it.
- A whitewater layer with `rise` makes bubbles instead of spray: where the water moves fast (`speed`) or its speed changes sharply (`impact`) in the body of a pool, two pixels from air every way, it leaves a bubble at rest that the flow carries and that rises and ends at the surface. A plunging stream now drives air into the pool it lands in, and a falling stream itself makes none. `wobble`, `lift` and `pop` work as for sparks.
- A new preset, [aquarium](examples/aquarium.fluid.json), shows them: an air stone's column with `lift`, bubbles from a stone under a rock ledge running up its underside to the lip, and bubbles driven in where the filter's stream plunges.
- Sparks and whitewater without `rise` behave as before, so every other preset keeps its golden hash and GIF.

### Example setup: dam-break and roof-snow

- Liquid `keys` can change `drag`. Drag slows all motion alike and lets water level as it calms, so it ends a one-shot at rest where thickening (a `viscosity` key) holds whatever shape the liquid has.
- The dam-break example's gate lifts off the top over six frames from frame 4, so the water bursts out under it, instead of standing for fourteen frames and vanishing in one. Its slosh (about ninety frames to swing back in a tank this long and shallow) was stopped by thickening the water over frames 45-55, which froze it about seven rows higher at the far wall for the last twenty frames; drag now comes in over frames 16-24, while the wave crosses the tank, so the wave still runs up the far wall and the water settles within about a row of level by frame 50.
- The roof-snow example's snow starts lying on the roof, seven rows deep, and slides off from the first frame, instead of starting as a block in the air that drops onto the roof. The key that firms it moves to frame 28 to fit.
- honey-drop is unchanged: with the cleaner liquid edges its landed drop already flattens into the pool within a few frames.
- The dam-break and roof-snow golden hashes and GIFs are updated.

### Drops and spray

- A liquid's spray (whitewater, and emitter sparks with `follow: 0`) still in the air when its `life` runs out flies on, for up to its life again, until it falls back in, hits an obstacle or leaves the canvas, as the docs say spray ends. Before, a droplet thrown high simply vanished in mid-air: 7 of the splash example's 23 droplets did, and 10 of dam-break's 50. A loop simulates that much longer past its recorded cycle, so the droplets still wrap round to its first frames.
- The splash example throws its spray softer (1.3 and 1.2 times the impact instead of 1.8 and 1.6) and without trails: droplets arc a few pixels up as dots and fall back into the pool, where they climbed to the top of the canvas as one-pixel sticks.
- The drip example's drop swells round under the stalactite (a wider swelling emitter and `tension` 3) and falls as a bead about three pixels across, where it fell as a two-pixel-wide stick.
- The splash, drip, waterfall and dam-break golden hashes and GIFs are updated; the rest are unchanged.
- Still open: splash's ball flattens for a frame as it falls and sits on the pool as a hump for two frames before the crater opens, which more substeps or cohesion don't change.

### Cleaner liquid edges

- A liquid's outline is tidied before it is coloured. A gap one pixel wide with liquid on two sides and liquid or an obstacle on a third is filled, and a lone pixel standing on a straight edge (open air on three sides, liquid either side of its foot) is trimmed, so a resting surface no longer shows dents and pimples that come and go from frame to frame, and the highlight line no longer drops a pixel under each dent. A lone drop, a stream's tip and a two-pixel step stay. Honey and honey-drop had about 0.7 and 0.4 such bumps a frame and now have none; dam-break's fall from 0.43 to 0.09 and its dents from 0.39 to 0.16.
- A liquid's `depth` runs through every pixel its own layers draw, thin fast water drawn by a `speed` layer included, instead of starting a new surface under each such pixel.
- A liquid that touches an obstacle on the side toward the `light` (or away from it) is lit (or shaded) in full there, and obstacles further off take no part in the sample. Before, an obstacle counted as empty two pixels away, so a pool in a stepped bowl showed light and dark pixels by turns along the bowl as the sample landed on the bowl or on liquid; honey-drop's bowl now has an even rim. Gases are lit as before.
- The roof-snow example draws its house in front of the snow's outline (`draw` left at `over`), so the outline no longer covers the house's right-hand column once the drift settles against it.
- The ten liquid examples' golden hashes and GIFs are updated; gases are unchanged.
- Still open: honey's pool shows a dark pixel or two under the rope, where depth counts the rope above it, and whitewater still draws spray and foam as single pixels and dashes.

### Cohesive and elastic liquids come to rest

- Cohesion (`tension`) is a force on the grid before the pressure solve, as gravity is, instead of a velocity added to each particle after it. That velocity stayed on the particles and built up step after step, so a resting liquid kept a speed it never moved by (slime-burst read 0.16 px a frame and a still pool's peak speed 0.15, though no pixel changed), and with APIC a high-tension drop at rest trembled for good (about 12 changed pixels a frame at tension 3, now about 4). Half of the force is the density difference across each face, which the pressure balances exactly at rest; half is sampled at the particles and spread onto the faces as their velocities are, which keeps a small falling drop round: with the first half alone, the drip's drop fell as a pixel-wide streak.
- A yield-stress liquid stops rocking. The slime example rocked from side to side for good, 4-9 pixels changing every frame from frame 500 to 700 whatever the seed; now 0-2, and its particles settle to about 0.02 px a frame rms. Two causes. A particle's strain was turned with the flow by a straight step along the tangent, which grows it a little every step; a Cayley rotation now turns it and keeps its size. And the spreading that evens out the particles (crowded cells spread, sparse ones inside draw particles in) strained the liquid as well, storing springiness that had only mended the spacing; it now has a pressure solve of its own after the flow's, which moves the particles without straining them. That solve makes the yield-stress examples 18-25% slower to compile (cohesion's spreading onto the faces adds 2-11% to the other liquids), and the work budget counts it: the studio's slime course warms up live for at most 102 frames, not 132.
- The ten liquid examples' golden hashes and GIFs are updated; gases are unchanged. They look much as they did: slime-burst's heaps settle flatter and lumpier than before, the waterfall's foot splits into strands a little more, and splash throws a little more spray.
- Still open: how soon an elastic heap rests varies a lot with its seed (over twelve seeds the slime changes about 1 pixel a frame on average from frame 100 to 900, down from 6), and water standing in a box keeps rippling by a pixel or two for a while, with or without cohesion.

### Liquid fixes: settling, drops, sparks and carriers

- Liquid standing in a pipe or a long channel comes to rest (P-067). A liquid's pressure is now solved by conjugate gradients with a MIC(0) preconditioner, a third as many steps as `iterations` (each costs about three sweeps). The sweeps carried pressure only a few cells a step against their scan order, so in a pipe or U-tube the push that holds the liquid lagged the flow, and a lagging push pumps a slosh up: the studio's rocket mould never settled (50-65 changed pixels a frame from frame 200 on), and jelly in 4-wide pipes bobbed to the end of every run. It now rests within about 100 frames. Gases keep the sweeps. Slow levelling in narrow channels is the jelly's own yield and viscosity holding a head, and is unchanged.
- A smooth obstacle still never pulls on a liquid: a cell beside one that the solve leaves pulling is held at zero pressure and the solve runs again.
- The dam-break example thickens over frames 45-55 so it still ends at rest; with less numerical damping its water sloshed on to the last frame.
- De-Stray never erases a liquid's lone pixel: it is a drop whose water is there, so a small drop no longer vanishes for a frame (P-054). A gas's lone speck still goes.
- A liquid's spark riding the flow (the default `follow: 1`) that leaves the water flies on as a droplet, falling with the liquid's gravity unless it has its own, and ends where it falls back in, instead of hanging where it left the water (P-029).
- A gas carrier that hits a wall or a closed edge drops its smoke in the last open cell before it, not up to a whole step short (P-047).
- Patch `recolor` reads a palette key as the frame draws it, so a frame with its own palette can be recoloured; `scope: "frame"` restores dependents with palette keys where one draws the colour, so a later palette edit still reaches them.
- The playground's worker checks every engine and example address itself (P-023): a page's meta CSP doesn't reach a worker, and GitHub Pages sends no CSP header.
- Cohesion (`tension`), left as it was here, is reworked in the section above: the 0.16 px a frame a resting liquid seemed to keep under it was a speed the particles never moved by.

### Liquids fill small spaces

- A liquid's surface now reads only the cells water can be in. Each particle's weight goes to the cells around it that it could be in (not into an obstacle, off the canvas or across a corner where two obstacle pixels touch), and the 3 × 3 blur that turns particles into a surface skips obstacle pixels. Before, an obstacle beside a cell soaked up part of its water and counted as empty in its blur, so a full cell walled in on three sides read at 0.3–0.5 of full and was drawn empty with an outline: the points of a mould (a bat's wing tips, ears and scallops), a crack one pixel wide and the corners of a pool against a wall. A cell sealed off at a corner still stays dry, and nothing shows past a thin wall.
- De-Corner cleanup in a fluid leaves a pixel tucked against an obstacle alone, so it no longer carves a hole between a liquid's highlight and a wall. `cleanupIds` takes `walls(index)` for this.
- Water against walls and the canvas edge is drawn as it is: depth bands meet a wall level instead of dipping, a film on the floor shows where it is half a cell deep, and a heap's foot reaches the floor square where its corner cells are half full (the slime's contact shadow is one row instead of two). The ten liquid examples' golden hashes and GIFs are updated; gases are unchanged.

### Indexed and greyscale PNG import

- `pixelbolt import`, MCP `pixel_import` and `gif-frames` read every PNG colour type at up to 8 bits per channel: indexed (1, 2, 4 or 8 bits per pixel), greyscale (1, 2, 4 or 8 bits), greyscale with alpha, RGB and RGBA, with `tRNS` transparency, an alpha for each palette entry or one key colour. Pixels are exact: palette entries and their alpha are copied as stored, and greyscale below 8 bits takes the PNG specification's 8-bit values.
- Under `tRNS`, a fully transparent pixel imports as plain transparency, without a hidden-RGB correction for the colour of its palette entry or key; `provenance.encoding` names the colour type and bit depth, and `provenance.hiddenRGB` says when such colours were left out.
- 16-bit and interlaced PNGs are still refused, now each with its own reason, as are malformed palettes and `tRNS` chunks (a pixel past the palette, `tRNS` longer than `PLTE`, `tRNS` in a PNG with an alpha channel).
- Checked against Pillow and Godot (libpng) on 32 files from both Pillow and a hand-written encoder: every pixel matches Godot. Pillow and ffmpeg ignore a key colour in greyscale below 8 bits, which Pixelbolt and libpng apply.

### Slopes for side-view tile sets

- An autotile source's `slopes: { "frame": "ground-{slope}" }` gives a side-view blob or cardinal set slopes: `up` and `down` at 45°, and gentle slopes a cell up over two (`gentle-up-low`, `gentle-up-high`, `gentle-down-high`, `gentle-down-low`), cut from its own top edge and fill. Each column is the flat ground's top edge moved down the slope over the fill drawn in place, so slopes meet flat ground and the fill texture without a seam, for terrain descriptions and hand-drawn templates alike.
- A slope whose top edge runs into the cell under its low end has a foot tile (`<slope>-foot`) for that cell.
- With `collision`, each slope and foot is solid under the slope's line, the top edge's depth below it, one-way when the set is.
- `metadata.slopes` gives a scene legend (`#` terrain, a foot under each slope's low end, `/` `\` 45°, `u U` and `D d` gentle) and a map of both hills; the test map draws them below the set, and a scene with that legend draws the same pixels.
- `examples/ground.autotile.json` has slopes (151 tiles). Godot and Tiled get slopes as plain tiles with their polygons; both verifiers load a sloped set.

### Scenes as Tiled maps

- A scene export adds `scene.tmx`, a Tiled map of the scene at its start, unlit, in Pixelbolt's drawing order. A tilemap becomes a tile layer, painted with its asset's tiles and Wang sets, when Tiled's grid holds it (square cells of the map's grid, one frame per cell, 1× from a 1× sheet, not ground-sorted), offset half a cell for corner maps and by the difference for frames taller than their cells. Everything else becomes tile objects drawn in list order: placements and repeat copies at their frame and position at that time, sorted, iso and scaled maps. Shade placements are left out and haze is dropped, with warnings; lights, the camera and parallax stay in the scene.
- Every scene asset now gets `assets/<n>/tileset.tsx`: a sprite's frames as tiles, its looping animations animated. `alignment.json` names the map under `tiled`.
- `renderScene` takes `draws: true` and lists every frame it drew, in order, with its position, scale and camera shift.
- A layered map in a scene draws each corner tile once: another terrain's legend entry that finds the same `{corners}` tile at a point no longer draws it again over itself.
- `node scripts/verify-tiled.mjs` checks a scene with every kind of placement: Tiled reads its map, and `tmxrasterizer` draws the unlit scene exactly, but for one step where partly transparent pixels blend (45 of 6,912 pixels).

### Tiled tilesets

- A tile set's export adds `name.tsx`, a Tiled tileset over its sheet: the sheet as Tiled's grid (padding as margin, twice it as spacing), each terrain a Wang set for Tiled's Terrain Brush (blob sets mixed, cardinal sets edge, corner sets corner, one colour each; a layered set one corner set with a colour per terrain), each tile's Wang id its neighbour mask or corners. Tile weights become probabilities against the heaviest tile of their kind, collision polygons objects in each tile's collision group, `oneWay` a bool property, and a looping animation over tiles of one kind an animated tile (its later frames left out of the Wang sets).
- A scene export writes `assets/<n>/tileset.tsx` beside each tile-set asset's colour pass, named in `alignment.json` as the asset's `tiled`. MCP `saveAs` takes `tiled`, naming the saved sheet relative to the saved `.tsx`, and replaces only a Tiled tileset.
- The lone-cell tile of a blob or cardinal set (mask 0) and a corner set's empty tile are no Wang tiles: Tiled's brush paints sides and corners, which such a cell lacks.
- `node scripts/verify-tiled.mjs` checks the export in a real headless Tiled: Tiled's own reader, its terrain filler painting the Godot check's maps (it chose Pixelbolt's tile in all 2,600 cells in Tiled 1.12.2) and `tmxrasterizer` drawing every tile. Tiled re-saves the files unchanged but for its own `tiledversion`.
- A bundle can hold 10 support files, so the ZIP32 budget is animation count + frame count + 10 (at most 65,524 animations with one frame).

### Variants and collision for terrain transitions

- A layer of a layered autotile set takes `variants` of its plain tile, the one with it at all four corners, which fills big areas: another fill (`terrain` merged into the layer's) or decoration (`ops` drawn over the tile in tile pixels), weighed against the layer's `weight` for the plain tile. They come after the other tiles, named after the plain tile with `-<name>` (`shore-wwww-lily`), each kept in a template of its own (`template-water-lily`). Ops that change the tile's border are warned about.
- A layer takes `collision` (`true`, or `{ inset, oneWay }`): every tile is solid where that terrain shows, from where its edges start, less the corners of the terrains drawn over it from where theirs start. Solid water ends where the sand starts; two solid terrains give one shape where they touch.
- Scene and recipe tilemap legends may list a layered tile with its variants (`frames: ["shore-{corners}", "shore-{corners}-lily"]` with `weights`): at each point, the names the set has no tile for are left out, and a name that is no tile for any corners of the map's keys is an error.
- The layered test map adds a patch of each terrain between the bottom and the top, and draws every variant where a scene with those legends (seed 0) would.
- The Godot TileSet weighs a layered tile against the heaviest tile with its corners, so the plain tile and its variants share out Godot's random pick and every other tile keeps probability 1. A terrain's editor colour comes from its plain tile.
- `examples/shore.autotile.json` has two more fills per terrain and a rare lily pad, shell and daisies, and solid water: 90 tiles.

### Frame rates in replies and exports

- Where every frame of an animation lasts the same, the validate, inspect and render replies (MCP and CLI) and `pixel_compile`'s reply carry `animationFps` beside the animations: frames per second by animation name, to two decimals or three significant figures under 1 (a torch of 24 frames at 70 ms is `"animationFps": {"burn": 14.29}`), for the first 16 such animations. A tile set with no animations of its own has none. Inspect's `timing` names it as `fps`. An export's README.txt ends with a Timing section for every animation of two or more frames: its frame count and durations, its frame rate when they match, and whether it plays once. Godot, Unity, Aseprite and video editors ask for a rate, which an agent used to work out from milliseconds by hand.

### Renders note loops that lift, jump or repeat a frame

- The render `check` (MCP `pixel_render`, CLI `render`) reports `motion`: each animation's silhouette box and lowest row for every played frame, in play order.
- When the recipe names its animations, its `notes` point out loop motion that tends to look wrong: a solid body of which at least half the frames stand on one ground row while one leaves it by 2 rows or more, moves unevenly (one step of 3 px or more and at least twice the median) or jumps back at the loop, with the steps that barely move beside it (and, for a loop that only loops by default, how to make it play once, on its first such note), and identical neighbouring frames of equal duration. One-shots, recipes without animations and tile sets without animations of their own get none. The notes are advice, at most eight motion notes a check plus a count of the rest, and never change `check.ok`; on the shipped examples they stay quiet on 49 of 57 animated presets.

### Grounded squash and stretch for slimes and blobs

- Masses take `flat: true`: the top half of an ellipse, a dome with a flat base anchored at the middle of its base row, which squash and rotation keep in place.
- The idle template takes 2–16 frames (from five, poses are numbered `idle-0`…) and `squash` (0.05–0.5): the body stretches and squashes along a sine while its lowest drawn pixel stays on `rig.ground` in every frame. Not with `breath` or legs. Past four frames the key poses are the quarter phases, so the motion review's pose spread passes gentle loops.
- New example `examples/slime-idle.poses.json`: the quick start's slime, eight frames at 32 × 32.
- Idles and masses without the new fields compile byte-identically.

### Transitions between terrains

- An autotile source's `layers` stacks 2–4 terrains bottom first (water, sand, grass) into one corner set with a tile for every mix of them at a tile's four corners: 16, 81 or 256 tiles, named by the layers' keys at the corners (`{corners}`, so `shore-wsgw`). Each layer is drawn from its own terrain (merged over the set's), template rows or ops. A tile is the lowest terrain among its corners filling it and each higher one among them drawn over it, counting the cells of every terrain above it as its own, so sand runs on under grass and grass straight on water draws no sand. Each frame's `tile.corners` names its corners' terrains.
- New reviewed example `examples/shore.autotile.json`: water, sand meeting it with a line of foam, and the meadow's grass. The test map puts the top terrain's shapes over the bottom one and rings of the terrains between round its block.
- Scene and recipe tilemaps name a layered tile with `{corners}`, the characters of the four cells around a corner tile (past the map's edge, the nearest cell). A scene drawn from the compiled tiles and a recipe drawing one map per layer give the same pixels.
- The Godot TileSet makes a layered set one terrain set matching corners with a terrain per layer, so Godot's painter draws the transitions. The bottom terrain is an unset corner, so cells at the edge of the painted area keep their tiles, and each tile is there once per terrain as its centre (alternative tiles). Painted bottom-up, as the export's README says, Godot picks Pixelbolt's tile and centre in every cell; `scripts/verify-godot.mjs` paints a three-terrain set over five maps to prove it.
- A corner tile drawn by several legend entries at one point is drawn once when they would draw the same thing.

### Corner (dual-grid) tile sets

- Autotile sources take `mode: "corner"`: 16 tiles that sit where four map cells meet, each mask naming which of those cells are terrain (NW=1, NE=2, SW=4, SE=8). Every quarter of a corner tile is the inner quarter of one of the four cells, cut from the same template, so any terrain or template gives a corner set, and a corner map draws exactly the pixels a blob map of the same cells draws, from a third of the tiles. Variants are picked per tile. The empty tile (mask 0) is compiled once.
- Recipe and scene tilemap legends take `autotile: "corner"`: the tiles are drawn half a cell up and left of the cells, one more row and column than the map, each point once per legend entry among its cells. Corner maps need an even cell size and square layout.
- The Godot TileSet gives a corner set a terrain that matches corners (mode 1). Godot's painter puts the terrain where four painted cells meet and picks Pixelbolt's corner tile on every painted cell, the empty tile where a cell has no terrain point; without that tile Godot would erase the cell and its terrain. The export's README says that ground ends half a cell inside what is painted.
- `collision` on a corner set boxes each tile's terrain quarters, kept from their cells' open sides, so the shapes join into the blob boxes of the same map; two cells that touch only at a tile's middle give two polygons. A frame's `tile.collision` takes a list of up to 8 polygons, the atlas always holds a list, and the TileSet writes `polygon_0`, `polygon_1` and so on.
- The seam check, test map and `expect.transparent` handle corner sets, and the delivery check does not call the empty tile an accident. `scripts/verify-godot.mjs` loads a weighted corner set with collision on its own and in the scene's TileSet, with three sets painted on one layer.

### Presets over MCP and the command line

- `pixel_help` topic `presets` lists every shipped fluid, fx, wave and poses source and each looping plain recipe in `examples/` (the coin spin, the ember), read from the folder when asked: each with its name, file, size, frames, loop or one-shot, colours, animations and a line on what it is for, with the Fluid and Effects labs' titles where they have one. Topic `preset` with a `name` returns one preset's source, any file it names inlined, ready to edit.
- `pixel_compile` takes `{"preset": "<name>"}` in place of `source`, and the CLI `compile --preset <name> --out <new.json>`; both are byte-identical to compiling the preset's file. `pixelbolt presets [name]` prints the listing or one source.
- The quick start, the server instructions and the first sentence of the fluid and fx schemas say to start fire, smoke, explosions, splashes and spells from a preset, and to get fewer frames by keeping N evenly spaced frames with one `pixel_patch` call (the quick start has the call for 8 of the smoke puff's 19), never by lowering `frames`, which stops the effect before it ends. The quick start no longer lists the slime fluid among ready-made effects: it is a drop of liquid, not a character.
- The MCPB bundle ships every top-level example and the labs' preset lists, so the presets work in Claude Desktop too.
- Over MCP the listing measures each preset once: the facts are kept in the export directory's `.presets` folder, in one file for the engine's exact code (its version, `src/` and the labs' lists), under a hash of each preset's resolved source. A later listing reads them in about 50 ms instead of compiling every preset again (5-7 s here, 14-18 s on CI runners); a changed preset or engine is measured again, a damaged file is measured afresh, and a folder that can't be written costs only speed.

### Godot TileSets with weights, collision, plain tiles and several sets

- Autotile variants take `weight` (1–1000): the test map mixes variants by weight, and the Godot TileSet gives each tile its probability against the heaviest of its terrain. The meadow example's flowers now show a quarter as often as each plain fill.
- An autotile source's `collision` gives every tile a collision box on physics layer 0: `true` keeps it from each open side by that edge's depth, so a body stands on the drawn ground, `inset` sets the margins and `oneWay` makes one-way platforms. The ground example has collision.
- Recipe frames take `tile`: `terrain`, `weight`, a `collision` polygon in canvas pixels and `oneWay`, checked when rendered (points inside the canvas, in order, enclosing an area) and exported in the atlas in exported pixels. Any frame with `tile` makes the export write a TileSet.
- Frames that are not autotile tiles but draw something become plain tiles in the TileSet instead of being left out; empty frames are no tiles.
- Each terrain is a terrain set of its own, so two sets in one recipe (named apart with `tile.terrain`) export together, blob and cardinal alike, and a scene export writes `tileset.tres` holding every tile-set asset as its own atlas source, painted by one `TileMapLayer`. Godot's terrain painter picks Pixelbolt's tile with both sets on one layer.
- A tile set without animations of its own exports no SpriteFrames, APNGs, CSS or player (its only animation flipped through every tile), its preview shows the sheet, and its README says how to paint it in Godot. MCP `saveAs` `godot` points at `tileset` there.
- `expect.transparent` no longer fails every tile set: inner tiles, with the terrain on all four sides, are solid by design, so only tiles with an open side are judged.
- `scripts/verify-godot.mjs` also checks probabilities, collision polygons, plain tiles and a scene's two-set TileSet in a real Godot (4.7.2), which re-saves the exported TileSets unchanged apart from resource ids.

### Tilesets from a terrain description, with a test map and seam check

- An autotile source can draw its template from a `terrain` instead of typed rows: a `fill` that repeats every tile (a colour with seeded `speckle` clumps, or a `pattern`), an edge per side (`depth`, `jitter`, `bands` such as an outline and a rim light, `outside` colours such as a cast shadow, seeded `tufts`), and `round` and `inner` corners. A terrain is seamless by construction: its tiles, stitched into any map, are exactly the terrain drawn directly. Agents no longer have to hand-type a 2×3-tile template, which a cold test found they could not do reliably.
- `ops` draw over a template (rows or terrain) with the source's `symbols` and `ramps`: flowers, cracks, stones. A variant's `terrain` merges into the set's field by field, so `{ "fill": { "seed": 11 } }` varies the fill and keeps every edge; a variant's `ops` draw after the set's.
- Compiling checks every quarter join a map can make. `Seam` warnings name the template pixels where an outline or edge breaks and the pixel to copy to mend it; one `Texture` warning counts fill that does not repeat; a cardinal set says once that it cannot turn inner corners. On a terrain only what `ops` change is checked.
- Compiling also draws every tile over a test map that holds all 47 (`--preview <new.png>` on `pixelbolt autotile` and `compile`; a second image from MCP `pixel_compile`), on `preview.background` when given. Metadata counts seams.
- New reviewed examples: `examples/meadow.autotile.json` (grass over dirt from above, with fill and flower variants) and `examples/ground.autotile.json` (platformer ground from the side: grass cap, lit walls, roots).
- A template of the wrong size names every row of the wrong width. Tiles are limited to 84 pixels, the largest whose template fits a symbol; larger ones used to fail with a message about symbols.
- The art workflow explains how tiles are stitched from template quarters, why a template has to repeat every tile, and where detail may cross quarter lines.

### Loop review that measures real jumps

- The fx compile no longer guesses at loop seams. It draws the frame that should follow a loop's last (the next cycle's first) and warns only when the loop's first frame differs from it, counted as `seam.jump`. The old test, a last-to-first change larger than every other step, also fired on seamless loops whose biggest change fell at the seam by chance: at seeds 2, 3 and 7 it flagged eighteen fireball, projectile and buff loops that loop exactly.
- A bolt `reroll` spanning a loop wraps round its cycle, and a stream's `head` and `tail` keys, read at the end of each frame, wrap with it.
- Keys that only show in later frames are warned about by name: a stream's `head` or `tail` and a `reveal` on a layer spanning the loop, and an emitter spanning the loop whose `path`, `sweep`, `throttle`, keyed `rate` or ring `grow` doesn't end where it starts.
- The Effects lab presets compile with no warnings at seeds 2, 3 and 7.

### Effects round a character, cut-off review and see-through gas

- Layers and emitters take `depth`: `back`, `split` (a layer's rows above its centre, or the particles born above their spawn centre, go behind) or `front`, the default. An effect with anything behind also compiles `<effect>-back` and `<effect>-front`, with the same frames, timing, cues and anchor, for a game to draw under and over its character; the whole effect draws the back side under the front side, so the parts drawn together give exactly its pixels. A sprite emitter that only draws can be a stand-in (`depth: "between"`), drawn between the sides in the whole effect and in neither part. Child emitters take their parent particle's side.
- The holy and ice buffs in the spell library use it, with a plain stand-in figure in `buff`.
- The fx compile reviews each animation's `edges`: the canvas sides it draws on, with the most pixels a frame and the frames. It warns about a side, since whatever reaches past it is cut off, unless the effect lists it in its own `edges` (a bolt from the sky); turned copies turn the sides. The Effects lab shows the chosen effect's warnings under the preview, so a seed that throws a spark off the canvas says so.
- Examples that were cut off are fixed: the water geyser's and dome's ripples (the canvas is 4 pixels taller), the lightning strike's flash (96 × 104, centred), the fluid blast's shockwave, the slash, swing and shatter flashes and shards, and the poison impact's drops; the lightning bolts and hero effects list the sides they touch on purpose. Every Effects lab preset stays off its edges at seeds 2, 3 and 7 too.
- Poison gas is see-through: translucent colours lit on top, with no shade band or dither, drifting apart on turbulence and thinning as it swells. The effects guide explains when smoke and gas should be translucent rather than outlined.


### Fixes from a cold-agent test of the effect tools

- Emitters take `kick: [x, y]`, a velocity added to every launch whatever its angle, so outward shards on a ring laid on the ground can pop up as they fly out.
- Emitters take `ground`: a floor that many pixels below where each particle was born, so shards thrown up from a ring laid on the ground land back on their own patch of it. `bounce` and `when: "floor"` children work with it.
- Paths, on emitters and layers, are travelled at a steady speed along their length, so unevenly spaced points no longer make the spawn centre or a layer lurch. Keyed `drift` still gives each key an equal share of the window.
- `halo` reaches round: one pixel wide it is the four neighbours as before, wider it is a round glow instead of a diamond.
- A squashed spawn ring spreads particles evenly along its perimeter instead of crowding its narrow ends, and a full `even` ring on a rate emitter turns to a fresh angle each frame instead of repeating fixed spokes.
- The render check no longer notes the empty frames that end a one-shot, which the effects guide asks for; empty frames elsewhere are still noted.
- An fx source's symbol with an unknown palette character is reported at `fx.symbols.<name>[row]`, with the palette's keys, instead of at `project.symbols`.
- The effects guide explains matching a spawn ring's `grow` to a ring layer (the same `start`/`end` numbers as its `frames`, `ease: "out"`, and ending keyed `rate` at 0 rather than shortening the window), and which symbols spin well.

### Effects lab

- The studio has an **Effects lab** (`/effects.html`), like the Fluid lab: it compiles the seventeen self-contained `pixelforge-fx` presets (spell shapes, the spell library, cel water, particles) in the browser with the same compiler, plays any of a source's effects and turned copies, changes the chosen effect's strength, speed and seed, and downloads the GIF, sprite sheet, recipe or edited source beside the matching CLI and MCP calls. The studio walk checks that every preset compiles in the browser to the same recipe as Node.

### Emitter ease and fixes from a review of the new effect tools

- Emitters take `ease`, which moves `path`, ring `grow`, `sweep` and `throttle` over the window as a layer's ease moves its keys (default linear), so a trail given its head's `ease` keeps pace with it.
- A `stream` with drift keys or a path no longer always curves them; `curve: false` is accepted on any layer; a layer `path` takes up to 16 points, as an emitter's does.
- Every particle a moving emitter spawns on its first frame inherits the same speed, and a pause in its path inherits none.
- Symbols turned for `spin` are added to the recipe after every effect is read, so one effect can no longer name a turned symbol another happened to make.
- Inputs that silently did nothing are refused: `path`, `sweep`, `throttle` and ring `grow` on a burst (which spawns at one moment), and a keyed `rate` over a one-frame window. `sweep` now turns an outward ring's launches too.

### Sweeping emitters

- Emitters take `throttle`, 2–8 keys scaling the launch speed over the same window: a fountain weakens, a flamethrower dies out.
- Emitters take `sweep`, 2–8 keys in degrees added to the launch angle over the emitter's window from `start` to `end`: a flamethrower swings across, a fountain sways. Without it, angles are picked as before.

### Sparks that carry forward

- `inherit` also works on an emitter moving along a `path`: its particles get that share of the emitter's own velocity, so sparks thrown by a projectile carry forward instead of stopping where they were born.

### Spawn rings on the ground

- An emitter's `ring` takes `fill`: distances in its radius range are picked evenly by area, so `radius: [0, r]` fills a disc evenly instead of crowding its middle.
- An emitter's `ring` takes `grow`, 2–8 keys over its window that scale the radius, so sparks spawn on a shockwave's edge as it spreads (`[0.2, 1]`) or close in (`[1, 0]`).
- An emitter's `ring` takes `squash`, as a ring layer does: `[1, 0.4]` lays the spawn ring on the ground, so sparks rise from a magic circle's ellipse instead of a circle standing upright. Without it, rings spawn as before.

### Paths for layers

- A shape layer may take a `path` of 2–8 absolute points instead of `at` and keyed `drift`, as an emitter does, so a projectile's head and the emitters trailing it share one list of points. `curve: true` smooths it.

### Curved paths

- `curve: true` on an emitter with a path, or on a layer with keyed `drift`, runs three or more points through a smooth Catmull-Rom curve that still passes every point, so an arc has no corner at its middle. Without it, paths and drift stay straight between points.

### Tumbling particles

- Emitters take `spin`, degrees a frame (a number or `[min, max]`): each particle's symbol turns from a seeded start in 45° RotSprite steps, so shards, rocks and leaves tumble instead of sliding. The turned symbols are added to the recipe as `<symbol>_r<degrees>`. Without it, nothing changes.

### Halos

- A shape look takes `halo: { color, width, dither }`: a glow of one colour on the empty pixels within `width` steps of the look, beyond its outline, dithered when two or more pixels wide, so a bright orb or beam glows without a hard ring. Without it, nothing changes.

### Even trails from fast parents

- Children that spawn while a parent particle lives (`when: "life"`) spread a frame's spawns along the stretch the parent moved since the last frame, the last where it is now, so a fast projectile leaves an even trail instead of one clump per frame. One child a frame spawns where it did before.

### Boiling rings

- A `ring` layer takes `boil`: its breaks churn over the window, or every cycle for a ring spanning a loop, through two fields that take turns so the loop stays seamless. A looping shield bubble or portal rim no longer stands still. Without it, rings draw as before.

### Vortex, meteor and shield examples

- `examples/shield.fx.json`: a looping shield bubble whose ring churns (`boil`) inside a dithered glow (`halo`), with a highlight arc, glints spread evenly inside it (ring `fill`) and motes drifting round it (`attract.swirl`).
- `examples/meteor.fx.json`: a one-shot meteor whose head shares its `path` and window with its trail emitters, so smoke, a tail of cooling fire blobs and embers keep pace with it, then an impact with fiery debris, rock chips that tumble (`spin`) and rising smoke from a keyed `rate`.
- `examples/vortex.fx.json`: a seamless looping vortex that shows the newest effect tools together: motes that swirl in (`attract.swirl`), wisps that wander (`turbulence`) and cool as they fade (blob `power`), drawn in front of the motes (`front`).

### Cooling blobs

- A blob emitter takes `power`, a number or 2–8 keys over each particle's life that scale its disc's field: embers and sparks of molten metal cool through their look's bands, white to yellow to red, as they fade. Without it, drops draw as before.

### Keyed drift

- A shape layer's `drift` takes 2–8 offsets as keys spread over its window, so an orb arcs or a flame wanders instead of sliding in a straight line. Turned copies turn the keys; a plain drift moves as before.

### Keyed emission rates

- An emitter's `rate` takes 2–8 keys spread from `start` to `end`, such as `[4, 0]`: a spray that starts thick and tapers, or a fire that builds, from one emitter. A steady rate spawns exactly as before.

### Moving emitters

- An emitter may take a `path` of 2–16 points instead of `at`: its spawn centre moves through them over the emitter's window from `start` to `end`, timed as a layer's keys are over its frames, so a trail keeps pace with a layer that has the same window. A meteor sheds smoke as it falls and a spark traces a circle, without a parent particle to carry the emitter. Turned copies turn the path.

### Turbulence

- Emitters take `turbulence: { strength, scale }`: each particle is pushed by a smooth seeded field that stays put, so smoke and embers wander apart organically instead of swaying in step. The field never moves, so loops stay seamless. Without it, nothing changes.

### Swirling attraction

- An emitter's `attract` takes `swirl`: an acceleration across the line to its point, clockwise when positive, so particles spiral into a portal or circle a target. Mirrored turns swirl the other way. Without it, nothing changes.

### Looks in front of particles

- A shape look takes `front: true`: it draws in a second grid over the effect's symbol particles instead of under them, so smoke can roll over sparks. Without it, nothing changes.

### Effects that light a scene

- `light: true` on a `pixelforge-fx` effect writes its light track into its frames as a point named `light`. A scene light that follows `{ instance, point: "light" }` rides the effect's light, lights the normal-mapped sprites around it and goes dark on frames with nothing bright; atlases export the point for game code.

### Light tracks

- Every `pixelforge-fx` compile gives each animation a `light` track in its metadata: per frame, where the bright pixels are (`at`), how much light they make (`glow`, in full-white pixels) and their colour, or null. Game code can drive a point light from it; it is the first step toward effects that light a scene.

### Auras round rings and discs

- An `aura` may hug an ellipse instead of a sprite: `around: [rx, ry]` centred on `at`, its ring or with `disc: true` the whole disc. A ring of flame licking up from the ground no longer needs an invisible ring symbol to hug (the fire helper's workaround).

### Flowing noise

- Slash, beam, bolt, glyph, star, stream and trail layers take `flow: [x, y]`: their noise moves that many pixels over the window, or every cycle for a layer spanning a loop, through two fields that take turns so the loop stays seamless. Water runs along a stream instead of its texture standing still. Without `flow`, nothing changes.

### Keyed squash

- A shape layer's `squash` may be 2–8 `[x, y]` pairs, keys spread over its frames like its other fields: a ground pool can round out as it shrinks instead of thinning to a one-pixel sliver. A single pair draws as before.

### Highlight reach

- A look's `reach` (default 2, as before) sets how many pixels toward the light its `lit` and `shade` bands measure over: 1 keeps a small drop's highlight to a thin rim (small drops used to come out almost all highlight), 3–4 spreads light over a large body.

### Streams that fade

- A `stream` takes `fade`, dimming it toward the far end of its curve as a beam's does: a tail that cools along its length, with no bright one-pixel tip. Default 0, as before.

### Keyed noise and blob sizes

- A shape layer's `noise` takes keys like its other numeric fields, so one layer can stand solid and then shatter; before, that took two layers.
- A blob emitter's `size` (a number or `[min, max]` picked per particle) scales its radius keys: mixed puff sizes give smoke and gas a bumpy, billowing outline. Both default to the old behaviour, pixel for pixel.

### Effect reviews

- Every `pixelforge-fx` compile reviews its animations in the metadata: each loop's `seam` against its `largestStep`, and each one-shot's `residue`. A loop that jumps at its loop point is reported under `warnings` (CLI `compile`, MCP `pixel_compile`), naming the effect and the usual fixes. None of the shipped effects warns.

### A spell library

- `examples/<element>-spells.fx.json` for fire, ice, lightning, water, poison, holy and shadow: each a looping projectile turned to eight directions, an impact, an area effect and a looping buff, on one 64 × 64 canvas anchored at [32, 40], the point a game places every effect at. 28 effects, each reviewed frame by frame; `test/spell-library.test.js` pins their pixels, keeps every loop seamless and every one-shot ending empty, and checks each impact and area cues its hit. The pixel art skill and the workflow guide point to them.

### Shape fixes

- A look's outline is drawn only round pixels still there after `cleanup`: a stray it removed used to leave its outline behind as a small hollow dark diamond (422 such pixels in the water examples, one in the fire explosion).
- A `slash` spanning a looping effect stays whole: its tail used to chase the head away over the cycle, so the crescent vanished and popped back at the loop point.

### Fluids inside an effect

- A `pixelforge-fx` symbol's `recipe` may be a fluid or wave source as well as a recipe or pose source; its effects are its animations. Drawn by a sprite emitter, a simulated explosion plays frame for frame, pixel for pixel, under shape-layer flashes and shockwaves and particles, all in one recipe. `examples/fluid-blast.fx.json` puts `explosion.fluid.json` under a flash star, a breaking shockwave and embers.

### Effects in every direction

- `turn: { angles, about, mirror }` on a `pixelforge-fx` effect compiles a copy for each angle, named `<effect>-<angle>` (and `-mirror`), with its geometry turned instead of its pixels rotated: places, spawn offsets, launch angles, attract points, tilts, slash arcs, beam, bolt, stream and trail points, drift. Gravity, floors, sway and the looks' light stay put, so sparks still fall and highlights stay upper left; the copy at 0 is the effect as drawn, pixel for pixel. Layer noise turns with each copy, so a quarter turn is the drawn copy turned, pixel for pixel. `examples/fireball.fx.json` now flies in eight directions on a 56 × 56 canvas, anchored at the ball.
- The fireball reads as a comet: a smaller white-hot core inside yellow and orange bands, a round front with no scraps of flame ahead of it, and a tail that leaves the head orange and cools to red before breaking into wisps. Its head had been one big flat white disc that the tail's dark red met head-on.

### Bigger live fluids, finer steps and round fills

- A live fluid run is held to the work budget (about 400 million cell updates) only for its warm-up, since it steps one frame at a time. A 72 × 128 slime with 256 frames at 4 substeps used to be refused by `createLiveFluid` because compiling all 256 frames would go over; it now runs with a warm-up of up to 132 frames, at about 3 million cell updates a frame (that source's 24 iterations, with yield stress). The default warm-up, a whole cycle, is too long for it, and the error says how many frames fit.
- `substeps` goes up to 16 (it stopped at 4), for fast liquids that need finer steps. Time grows with it: the waterfall steps live in about 2 ms at 2 substeps, 7 ms at 8 and 17 ms at 16, and the work budget counts every step.
- A liquid `fill` can be an ellipse (`radius: [x, y]` with `at`), and an effect may list 64 fills (it stopped at 16). A jelly dome wider than it is tall is one fill, an ellipse cut by a box, where it took a stack of 2-row strips with steps down its sides.
- A fluid obstacle may hang off the canvas, or be moved partly or wholly off it by its keys, by up to its own size past an edge (it had to fit inside on every frame it showed): what hangs off is clipped, as the edge clips the fluid. A press's rod can reach down from above the board and a conveyor's load can slide in and out. The frames copy only the part on the canvas, so rendering clips nothing, and an obstacle that is off the canvas whenever it shows is pointed out under `warnings`.
- A live run's `render()` also returns `fluid`: one string per row, `#` where the look layers drew the fluid itself. An outline, a spark or a decoration drawn with the liquid's own key showed up in `keys` as liquid, so counting a pocket's slime by key counted them too.

### Fixes

- The CLI's inline `--expect` and `--guides` JSON works in Windows PowerShell 5.1, which strips the double quotes from arguments it passes to a program (`'{"width":32}'` arrives as `{width:32}`), so the pixel art skill's `render --expect` step works there. A value with no quotes left has its bare keys quoted back (neither option takes a string value); if it still isn't JSON, the error says to pass a .json file or use PowerShell 7, cmd or bash.
- The release's npm check asks the registry again on every try (`--prefer-online`), for up to five minutes. 0.10.0's check failed: npm was still processing the new version at the first tries, and the later ones could reuse a cached version list without it. The package itself was fine; a rerun passed.
- Godot SpriteFrames (`name.tres`, a scene's `sprite_frames.tres`, MCP `saveAs.godot`) give each frame's AtlasTexture an id Godot accepts. The id was `AtlasTexture_` and the frame name, and Godot takes only letters, digits and underscores, so Godot 4.7 logged "The scene unique ID must contain only letters, numbers, and underscores" for every frame with a hyphen in its name: every compiled effect and autotile set. The frames still loaded. Hyphens now become underscores, with a number when that id is taken (`hit-1` beside `hit_1`); names without hyphens keep their ids, so those files are unchanged. `node scripts/verify-godot.mjs` loads frames with hyphenated names and passes in Godot 4.7.2.

## 0.10.0 (2026-10-29)

### Effects on a sprite

- A `pixelforge-fx` symbol may be a frame of another recipe or pose source: `{ "recipe": "hero.poses.json", "frame": "idle-rest" }`. The CLI and MCP read the file (MCP: under the server root, or a saved revision); the frame becomes rows over its whole canvas, so the sprite keeps its coordinates, and its colours join the palette under their own keys or spare letters where the effect uses a key for another colour.
- An emitter with `sprite: { symbol, pixels }` spawns on that sprite's pixels (all of them, its edge, or the outline just outside it), its top-left corner at `at`. Without shapes, each particle is its own pixel in its own colour. `release` takes every pixel once, in the order of a `sweep` across the sprite, while what is left stays drawn: death dissolves and teleports. `tint` stages may now be one colour each, turning a whole particle that colour.
- An `aura` shape layer is a continuous glow hugging a sprite, reaching further upward, its edge licking up in flames as noise rises; spanning a looping effect, it loops without a jump. Random particles along an outline looked patchy; this does not.
- `examples/hero-magic.fx.json` puts a teleport and a looping spirit aura on the rigged hero, read from `hero.poses.json`.
- A symbol may be a whole animation (`{ recipe, animation }`): a sprite emitter or aura on it shows its frame *i* in the effect's frame *i*. A sprite emitter with `draw: true` and nothing to spawn only draws its sprite, so a character can sit under its effect.
- A `trail` shape layer is the smear behind a moving point. `follow: { recipe, animation, point }` takes the point from each frame of a pose animation (`blade.tip`, in-between poses included), and a `pivot` such as `blade.anchor` bends it round the hilt: a crescent whose outer edge is where the tip went. `examples/swing-trail.fx.json` puts one on the sword of `swing.poses.json`.

### Effects that loop, and examples that follow their own advice

- In a looping `pixelforge-fx` effect, a shape layer that spans every frame is a cycle: it moves at a steady pace (`ease` defaults to `linear`), is whole from frame 0 (`reveal` defaults to 0), and a `burst`'s noise boils outward by `boil` pixels every cycle without slowing. A looping fireball changed 158 pixels at the loop point against at most 59 between other frames; it now changes 49, inside the 29–60 of the others. One-shots and shorter windows in a loop draw exactly as before, so every earlier source keeps its pixels.
- `examples/fireball.fx.json` is a projectile in flight that loops seamlessly: a cycling burst, a beam tail with whole waves and looping embers.
- The fire explosion's smoke is blob particles with lit and shade bands that swallow the dying fire and fade by breaking into shrinking puffs, instead of dithered grey; its shockwave breaks into pieces instead of thinning to a one-pixel ellipse, and its fire cools from the outside without leaving a dark ring.
- The slash hit's and lightning strike's rings break up instead of ending as one-pixel outlines; the lightning bolt flickers out by frame 6 instead of lingering as a thin line. The healing circle's pillar has clean bands instead of dither speckle. The landing dust in `examples/effects.fx.json` is round, lit puffs that spread and shrink away instead of two flat slabs.

### A lighter skill

- The pixel art skill is 12 KB instead of 21 KB and starts from the quick start, which covers most tasks, instead of asking for the 50 KB authoring guide before the first recipe. The core loop, the art brief and work order, and the judgement rules for characters, tiles, scenes, effects and lighting stay; field-level details now link to the guide and workflow sections that already hold them.

### Smaller replies

- The CLI's `render` and `scene` name their folder once (`directory`) and list files relative to it, leaving out each frame and, past 16, each animation, as MCP `pixel_render` does; `--list-files` lists every file. A 13-frame sprite's reply went from 3.9 KB to 0.8 KB. `removed` paths are relative too.
- `compile`, `autotile` and `import` write their metadata only with `--metadata <new.json>`; without it the reply carries a hint instead of the metadata, which ran to 110 KB for one rigged figure (MCP `pixel_compile` already returned it only on request).
- Clipping lists the first 16 places instead of 64, and the CLI and MCP replies now pass on `clippingOmitted`.

### Every error in one reply

- Validation names every broken drawing operation at once instead of stopping at the first: the error's `path` and message start with the first, the message names the rest, and the CLI's and MCP's error replies list each in `errors` (up to ten). Frame fields, animations and the sheet still stop at once.
- A grid names every row whose width differs from row 0, with its width (`row 6 has 19, row 9 has 21`), and every unknown character with its row.

### Rigged figures that say what went wrong

- `examples/hero.poses.json` is a complete rigged side-view figure to start from: bone limbs, a mass torso, a grid head and boots, far limbs a ramp step darker, and the idle, walk, run, jump, attack and hurt templates, each passing its own motion checks. Its origin is where the feet meet the ground, so every frame's atlas anchor is a ground point, and its torso stands there by `at`. The skill, quick start, workflow guide, README and llms.txt point to it.
- Compiling poses warns when a pose draws outside the canvas: how many of its pixels are lost, the box its parts cover and its origin. A figure placed entirely off the canvas used to compile to empty frames with no word about it. The rest pose of a rig says once that the generated poses follow it.
- Warnings on poses that motion templates generate point at what the author wrote. A reach warning is said once per motion and leg, naming the poses (`poses.motions.walk (farShin).reach: … in 8 of 8 poses …`), and once per leg when the rest pose already ends away from `rig.ground` (`poses.rig.legs[1] (farShin): … this leg ends at row 64 …`). They were one line per generated pose at a path such as `poses.poses[13].parts[3]`, which no source has. An authored pose that replaces a generated one keeps its own index in errors and warnings; the metadata keeps one entry per pose.
- The render check fails a delivery with nothing visible (every checked frame fully transparent), with or without `expect`, and its fix points at the compile warnings and the source. It used to pass with `colors: 0` and a note.
- `poses.schema.json` says a part's `at` is an offset from the pose origin (or the attached point), not a canvas position, and what `origin` is.
- The plain humanoid figure fixture is 36 pixels tall instead of 32, so its jump apex keeps the top of its head (18 pixels were clipped); its figure golden is updated.

### Lit sprites in Godot

- A scene export's asset with a normal pass also gets `normal_y_up.png`, the pass with green flipped to +Y up as Godot and Unity read a normal map, and `canvas_texture.tres`, a Godot 4 `CanvasTexture` pairing `color.png` with it at nearest filtering. Its `sprite_frames.tres` draws through that CanvasTexture, so an `AnimatedSprite2D` given it is lit by Light2D nodes such as `PointLight2D` with no import settings to change. `alignment.json` names both (`canvasTexture`, `passes.normalYUp`); `normal.png` keeps its +Y down convention.
- `node scripts/verify-godot.mjs` checks the lit asset's frames draw through the CanvasTexture and its normal map is `normal.png` flipped. With `--render` it lights the sprite in a Godot window from four sides: in Godot 4.6.3 the half facing the light is brighter, and the unflipped `normal.png` lights it upside down.

### Godot TileSets for autotile sets

- A recipe whose frames are an autotile set also exports `name.tileset.tres`, a Godot 4 `TileSet` for `TileMapLayer`. It has one atlas source on the sheet's grid (padding and scale as margins and separation) and one terrain: blob sets match corners and sides, cardinal sets sides only, and each tile's peering bits are its neighbour mask. Painting the terrain in Godot picks the tile Pixelbolt's tilemap would. Frames of one mask are alternatives Godot picks between at random. An animation that loops over one mask's frames, laid side by side in a row of the sheet, becomes an animated tile with each frame's time.
- The export warns instead of guessing: a trimmed sheet gets no TileSet, a set missing masks is named, and an animation that wraps onto the next row of the sheet keeps its first frame and says to set `sheet.columns` to a multiple of the frame count. A bundle can now hold 9 support files, so 65,535 − 9 − frames animations fit (65,525 with one frame).
- The CLI's `render`, MCP `pixel_render` and the studio's **Export assets** ZIP include it, and `pixel_render`'s `saveAs` takes `tileset`. A saved TileSet names the saved sheet relative to itself, keeps its sheet inside the Godot project, and replaces only another TileSet with `overwrite`.
- `node scripts/verify-godot.mjs` now also loads a blob, a cardinal and an animated TileSet in headless Godot. It checks every tile's peering bits, region, pixels and frame times, then paints five maps with Godot's terrain painter: Godot 4.6.3 chooses Pixelbolt's tile in all 762 painted cells.

### CI: slow downloads and a slow browser

- The portable build tries a Node.js runtime download again after a dropped connection, a stall of 30 s, a connection slower than 256 KB/s over 15 s or a server error (four tries), and says how to supply the archive yourself if every try fails. CI keeps the downloaded runtimes in a cache keyed on the pinned version, and a runner without its own entry starts from another system's.
- The studio walk waits up to 30 s instead of 8 s for something to happen, and for each sample's drawing instead of a fixed 150 ms. A cold browser on a busy runner once took longer than 8 s to load the studio.

### Fixes

- A pose source without `ramps` of its own takes them from the shared palette file it links (`{"palette": {...}, "ramps": [...]}`), as a recipe does and as `poses.schema.json` says, in the CLI, MCP and studio. A bone or mass that names a ramp in a source with none now says to add `ramps` instead of "expected an integer from 0 to -1".
- An fx cue named like a member of every JavaScript object (`toString`, `constructor`, `hasOwnProperty`, `valueOf`) becomes a frame point and a metadata cue like any other name. It was dropped without a word, because the cue map seemed to have it already.

## 0.9.2 (2026-10-28)

### The pixel art skill on its own

- `pixelbolt skill install` (or `npx -y pixelbolt@latest skill install`, with nothing cloned) installs the pixel art skill for Claude Code with no MCP server: into `~/.claude/skills/pixelbolt-pixel-art/`, the current folder's `.claude/skills/` with `--project`, or any skills folder with `--dir`. It prints where it wrote.
- The installed `SKILL.md` runs every command through `npx -y pixelbolt@<the installing version>` instead of a checkout's `node bin/pixelbolt.js`, and the agent guides, the schemas, every example and the licence are copied beside it, so the files it names are there. It maps each MCP tool the skill mentions to its command. Links to other repository files point to GitHub at that version's tag. The skill shipped in the package and the Claude Code plugin is unchanged. Installed from a checkout, the reply warns that npx runs the released version of the same number.
- A `.pixelbolt-skill.json` manifest records each file's SHA-256. Installing again leaves an unchanged copy alone, updates an earlier version's untouched copy (or finishes an interrupted install or update, and puts back a file that was deleted), and refuses a copy you changed, a file of yours that a new version also ships, or a folder it didn't write, unless you pass `--force`. A manifest naming anything but plain paths inside the skill counts as none. Files are written beside their target and renamed into place, and a skill folder, or a folder inside it, that is a link is never written or removed through.

### Godot SpriteFrames and Aseprite frame tags

- Every export writes `name.tres`, a Godot 4 `SpriteFrames` resource, beside `name.png` and `name.atlas.json`: one `AtlasTexture` per frame cut from the sheet, and every recipe animation in recipe order with its frames in playback order and its loop. A trimmed frame's `margin` keeps it the full canvas size with its pixels in place. Godot plays a frame for duration ÷ speed seconds, so each animation's speed is 1000 ÷ the largest step that divides its frame times and the durations are whole numbers (240, 140 and 220 ms play at 50 FPS for 12, 7 and 11); when that step is under 9 ms the shortest frame sets the speed, at most the 120 FPS Godot's editor shows, and a warning names the animations whose fractional durations Godot keeps to a ten-millionth. The `.tres` names the sheet relative to itself, which Godot reads from the `.tres`'s folder, so the two work anywhere in a project together. The Godot docs said to slice a grid by hand; [game integration](docs/game-integration.md#godot-4) now covers the `.tres`, texture filtering, moving the sheet, and a Godot 4.6 playback issue ([godotengine/godot#123572](https://github.com/godotengine/godot/issues/123572)) that can skip a long frame right after a very short one.
- The atlas's `meta` gains Aseprite-style `frameTags` (`name`, `from`, `to`, `direction`) for every animation that plays one run of frames forward, backward or ping-pong; `from` and `to` index the atlas's frames. An animation that holds or skips frames has no tag, and `animations` still lists all of them. No existing field changes.
- The CLI's `render`, MCP `pixel_render` and the studio's **Export assets** ZIP include the `.tres`, and `pixel_render`'s `saveAs` takes `godot` (`"saveAs": { "sheet": "game/sprites/hero.png", "godot": "game/sprites/hero.tres" }`): a saved `.tres` names the saved sheet, or the export folder's, relative to itself; inside a Godot project (a folder with `project.godot`) its sheet must be in the project too; and `overwrite` replaces a `.tres` only if it is a SpriteFrames. Scene exports add `assets/<n>/sprite_frames.tres` over each asset's colour pass, named in `alignment.json` as `godot`.
- A bundle now has 8 support files, so a recipe fits 65,535 − 8 − frames animations (65,526 with one frame). Tidewatch's game atlases are regenerated with their frame tags.
- `node scripts/verify-godot.mjs` loads the forest spirit and a trimmed, scaled sheet with unequal durations into a headless Godot 4 and checks every frame's region, margin, size, pixels and time, and each animation's playback step by step against a replay of `AnimatedSprite2D`'s own code. Godot 4.6.3 passes.

### Spell shapes

- A `pixelforge-fx` effect can carry shape `layers` beside its emitters: a `ring` shockwave, a `slash` crescent, a `beam`, a `bolt` of lightning, a `glyph` magic circle, an impact `star` and a `burst` fireball, each one line of JSON. Every layer writes a brightness field inside its own window of frames, with any number written as 2–8 keys moving across the window; named `looks` cut the layers' fields into hard bands of palette colours, with optional ordered dither, then `cleanup` and a one-pixel `outline`. `power` erodes a shape as it falls, `squash` and `tilt` lay rings, magic circles and a pillar's foot on the ground or turn a slash onto a diagonal, and `cue` marks a layer's first frame for game code. The shapes compile to one grid per frame between `behind` particles and the rest, so sparks and embers still draw on top, and the result is an ordinary recipe. Sources with only layers need no `symbols` or `emitters`; effects without layers compile exactly as before. The `fx` schema and the art workflow describe every field, and `examples/` has four reviewed effects to start from: a slash hit, a fire explosion, a lightning strike and a healing circle.
- Shape painting visits only the canvas and counts what it visits: past 400,000,000 pixels in one compile, the layer that crosses the line is refused by its path, and an fx source whose effects make more frames than a recipe holds (256, or 4,194,304 pixels of frames) is refused before anything is simulated or drawn. A stream thousands of pixels across an 8 × 8 canvas used to keep `compile` busy for hours; it now takes under a second, and the shipped effects use under 0.1% of the budget. `tilt` and `squash` belong to rings, slashes, beams, glyphs, stars and bursts (a bolt or a stream refuses them rather than ignoring them), noise `scale` is a whole number of pixels, a glyph's `step` must be fewer than its `points`, and a beam whose `to` is its `at` draws its round cap instead of a filled square.

### Liquid shapes

- Shape looks take `lit` and `shade` bands with a `light` direction: each recolours the look's own pixels by how far its field falls two pixels toward the light (or away from it), so a body of water gets a highlight on one rim and a shadow side on the other, as the fluid looks do.
- A `stream` layer draws a tapered body along a smooth curve through 2–8 points, with `head` and `tail` keys for the part drawn, a `taper` along it and a travelling `sway`: geyser spikes, whips, spirals and wave curls.
- An emitter with `blob` draws its particles as soft discs summed into a look's field instead of symbols, so drops that touch merge into one body and split again, shrinking through `radius` keys over their lives.
- Every shape kind takes `noise` and `scale`, so a falling `power` breaks any shape into pieces and drops, and every layer takes a `floor` that cuts it off below a row (a dome, an arch). Effects that use none of these compile exactly as before. `examples/water.fx.json` has five reviewed water effects: a geyser, a whip, a ring breaking into drops, a popping dome and a curling wave.

### Wave effects

- A `pixelforge-wave` source bakes looping interference and portal or shield interiors. Its signed radial and directional waves add up before the palette thresholds, so opposite phases leave cancellation gaps, and the result is an ordinary recipe of palette grids. `pixelbolt compile`, MCP `pixel_compile` (schema in `pixel_help` topic `wave`), the studio and `compileWaves` from `pixelbolt/wave` build it. `examples/interference.wave.json` and `examples/portal.wave.json` are two reviewed presets, and [wave effects](docs/wave-effects.md) explains the controls.

### Large stills

- A recipe with a single frame may be up to 4096 pixels a side, within the 4,194,304 pixels every recipe's frames already shared, so a 1920 × 1080 or 2560 × 1440 backdrop or mural is one canvas at one screen pixel per art pixel. Rectangles, ellipses and dither or shade regions on such a canvas may be up to twice its side. Recipes with two or more frames, scenes and their assets, pose, effect, wave and fluid sources, and `import` keep the 256-pixel limit, and every existing recipe renders exactly as before.
- The render check offers a still at the asked size alongside a smaller canvas at a whole `sheet.scale`, and alone when no whole scale makes the size; a recipe with several frames gets the same advice as before. MCP `pixel_inspect` regions reach across a large still. The studio opens one fitted to its window (a **Fit** zoom, offered only for large stills, that scales it down smoothly) and leaves out the native-size preview, which a large still would push off the page; 1× and up show its pixels, and sprites keep their zoom.
- Every tool takes a still up to its full size. `pixel_render`'s preview and `inspect` draw a 4096-pixel still (a sheet may hold 4096 pixels of frames plus its 2-pixel gutters). A patch across a still too wide for before and after side by side draws before above after and says so in `imageNote`. `rewrite` keeps each match as one 64-bit number instead of an object, so a 2048 × 2048 rewrite takes a tenth of the time and memory for the same pixels. Frame pixel corrections may reach 4095 in the schema, and a normals source whose colour recipe is over 256 a side is refused up front by `normals.recipe`, since normal passes feed scene assets.

### Depth and perspective

- A scene's depth view shows what is drawn in front of what. MCP `pixel_scene` with `view: "depth"`, `pixelbolt scene <scene.json> --image depth.png --view depth --time 900` and the studio's **Depth** box tint each placement by when it is drawn, cool for far and warm for near, leave the ground (placements that lie straight on the background) grey, and draw each sorted placement's ground line with a tick at its placement point, so an anchor on the wrong row shows at once. The reply's `depth` lists the sorted placements far to near with the point each stands on, and `overlaps`, who covers whom by how many pixels; when nothing is sorted, a note says so. In the diorama study it reports the barrel covering the hero who walks behind it, and with sorting removed, the hero covering the barrel. `renderScene(scene, { depth: true })` and `sceneImage(view, { mode })` are the same in JavaScript.
- `guides` on `pixel_inspect`, `pixel_scene`, `inspect --guides` and `scene --image --guides` draw a horizon, rays from up to three vanishing points and an isometric diamond grid over the enlarged image, never into the art.
- A `pixelforge-normals` source takes `faces`, a map from the colour recipe's palette keys to normal directions, so the top, front and sides of a box, wall or building get flat planes instead of a cushion. Other pixels are rounded as before; metadata counts each faced key's pixels, and a key that draws nothing is a warning.
- Scene tilemaps take `sort: "ground"`: each tile joins the sorted placements, standing on the bottom row of its frame, so a row of walls covers a hero walking behind it and a hero in front covers the walls. A tree drawn as one frame taller than its tile stands on its trunk's row, so its canopy covers whoever walks behind it. The depth report lists a sorted tilemap as one item per row of tiles (`{name, ground, tiles}`), and the depth view runs that row's ground line under each tile. Unsorted tilemaps draw as before.
- A scene placement takes `lift`: it is drawn that many pixels above where it stands, and where it stands still orders it, so a hero jumping in front of a barrel stays in front of it. A height hovers; keys of height over time (`{time, height, ease}`, with cue names) make a jump. What is attached to a frame point rises with it; `attach` without a `point` now follows where a placement stands, so a contact shadow stays on the floor under a jump. Placements and the depth report show each lift, and the depth view draws dashes from the ground tick up to a lifted placement.
- A placement attached to a frame point stands on its target's ground line, straight below the point, and is lifted up to it. With `sort: "ground"`, a held sword now sorts with its hero, list order deciding which of the two is in front; before, it sorted by the hand's row, so a barrel the hero stood in front of covered the sword. Its `lift` in placements and the depth report is the point's height above that line, and a light following it without a point sits on that line. Nothing else moves: the diorama's three scenes render the same pixels, lights and depth report at every 50 ms.
- Scenes take `haze`, the colour far planes fade toward, and a placement or tilemap with `haze` from 0 to 1 stands that far into it. After lighting, each colour moves that much of the way to the haze colour as a whole colour, never per pixel, so each becomes exactly one colour and keeps its place among the others, as a far palette an artist mixes does. Haze `colors` keep hazed placements inside a fixed palette: each faded colour becomes the nearest of them. The reply lists each hazed placement with the colours its palette keys became, ready for an asset entry's `palette`.
- Scenes take a `camera`, the scene point at the view's top-left corner, fixed or keyed over time with cue names and easing, and placements and tilemaps take `parallax`, how much of the camera's movement each follows: 1 the scene, 0.5 a far plane, 0 fixed on screen, above 1 a foreground plane, or `[x, y]` per axis. Each plane rounds its share to whole pixels. Attached placements move with their target, lights with the scene or the plane of what they follow, and ground sorting still compares scene positions. Replies give the camera's position; clipping at the view's edges is no longer a warning when a camera is set. The studio's light dragging allows for the camera. Without a camera, scenes draw as before.
- A `box` operation draws an isometric box: a 2:1 top face whose edges run `w` and `d` pixels across, over a left and a right face `h` pixels tall, each with its own colour, and an optional `edge` highlight. Each pixel belongs to the face its centre lies in, so edges step exactly two pixels across per row and boxes on a 2:1 grid meet with no gap or overlap; `h: 0` is a floor diamond. In a sorted layer it stands on its bottom row.
- Tilemaps in scenes and the recipe `tilemap` operation take `layout: "iso"`: cells lie on a 2:1 diamond grid, draw back to front, and each frame or symbol stands on its diamond, so blocks taller than the tile rise above their cells. In a sorted scene, an iso tile stands just above its cell's centre, covering what stands behind it and drawn under whatever stands on top of it with `lift`.
- A scene placement or tilemap takes `shadow: true` and casts a shadow from every scene light that reaches it: its frame, a cutout standing on its ground line and turned to face the light, stops that light on the pixels it falls on, so the shadow takes the light's colour, reach, flicker and keys, overlapping shadows of one light are no darker, and ramp lighting keeps the palette. Shadows fall away from the light, longer the farther the caster stands and the nearer its top comes to the light's height, and only on what is drawn before the caster or its sorted group, so standing things never shadow each other. A lifted caster's shadow leaves its feet, a tilemap casts from each tile, and a light riding a placement casts no shadow of it. Renders report `shadows`: each caster's light, pixels, reach and direction.
- A scene light can be a sun: `{"sun": [1, 0.5]}` falls the same way everywhere, with no position, height, reach or falloff, so outdoor scenes are lit alike from one direction. `sun` is how far a shadow falls across the ground per pixel of height, so it sets both where the sun stands and how high, and placements with `shadow` cast parallel shadows that long; `[0, 0]` is overhead. A sun takes colour, strength, flicker and strength keys, lights normal passes from its direction, and is reported as `{sun, strength}`. The studio lists it as a sun with no marker; its Shadow X and Y sliders set `sun`, and saving writes it into the scene.
- The art workflow's brief asks for a projection and depth planes, and a new [depth and perspective](docs/art-workflow.md#depth-and-perspective) section lists projections with their normal faces, the tool for each depth cue, and how to review depth. The pixel-art skill and quick start point to it.
- A sorted tilemap at `scale` 2 or more stands on the first screen row of its bottom art row, as a placement does, so a tile and a placement on the same row tie and list order decides at any scale. A placement with `shadow` anchored on its top row (the default `[0, 0]`) warns that it casts nothing. Overlapping `repeat` copies of one placement don't cover each other in the depth report. `lift`, and a keyed light's `strength` and `radius`, stay in range when eased with `overshoot` (lift 0–256, strength at least 0, radius at least 1).

### Ground sorting in recipe layers

- A layer with `sort: "ground"` draws its operations far to near by the row each stands on, as scene placements with the same `sort` do: an operation's `ground`, or the lowest row it draws (a stamp's or grid's bottom after scale and rotation, a line's lower end). Trees, grass, rocks and figures in one sorted layer overlap correctly whatever order they are listed in; with a layer per kind, grass drawn after the trees covered the trees standing in front of it. Text needs `ground`, area operations such as `dither` and `fill` are refused in a sorted layer, and `ground` outside one is an error. Layers without `sort` draw as before.

### Studio viewing

- The studio's preview zooms with the scroll wheel at the pointer, pans by dragging, and has − and + buttons, a **Fit** zoom for any canvas, 3×, 6×, 24× and 32×, and keys: + and − zoom, 0 fits and F toggles full screen. **Full screen** fills the window with the preview (and the screen, where the browser allows it); Escape leaves it.
- On a desktop-sized window the studio fits one screen: the page no longer scrolls, the projects, preview and source columns each scroll on their own, and the preview and the recipe editor take the height there is. Narrow or short windows keep the stacked layout.
- Dropdown lists in the studio are dark. On Windows an open list drew the light option text on white, so the zoom and other choices could not be read.

### Exports at the names the user asked for

- MCP `pixel_render` takes `saveAs`, a map from `sheet`, `atlas`, `recipe`, `gif`, `apng` or any exported PNG, GIF or JSON file to a path inside the server root, and writes those files there as well as in the export folder; a GIF named there makes the GIFs. Every path is checked before anything is written (inside the root, links included; not in the revision store; not a hidden name, one starting with `.`, nor in the home folder's `AppData` or `Library`; not a palette or asset file the recipe references, also when it comes back as a revision; a name the file system can take; same file type; not named twice, letter case ignored on Windows and macOS). Each copy is staged in a temporary file first, and a call that fails puts back what it had replaced, so the destinations stay as they were; an existing file is replaced only with `"overwrite": true`, and a JSON file only if it is a recipe, atlas or sequence, so a workspace that is a whole home folder (the desktop bundle's default) can't have a settings file replaced (renamed over, so a hard link to it keeps the old bytes), a saved atlas names the saved sheet (and a sheet name that would read as another name in a URL is refused), and the reply's `saved` lists each copy. Agents left exports in `output/<name>-<id>/` and the user's named file never appeared (P-011).

### MCP: ping and cancellation during a call, and a smaller tool listing

- The MCP server answers `ping` while a tool call runs, and `notifications/cancelled` stops a call: a running one ends its worker (the next call starts a fresh one) and one still waiting is skipped. Neither gets a reply, as the MCP specification asks, and `initialize` can't be cancelled. Everything else is still answered one request at a time, in the order sent. The server used to read nothing while a call ran, so a ping waited up to the call's 50-second limit (clients may drop a server whose ping times out), and a client could not stop a call it no longer wanted. While more than 16 MiB or 256 requests wait, the server pauses reading until the queue shortens.
- The tool listing an agent reads on connect is 15,877 bytes instead of 23,264, roughly 2,000 fewer tokens per session. Tool and option descriptions are shorter, and `pixel_scene`'s `sequence` names `pixel_render`'s options instead of repeating them; the server still rejects an unknown option by name. `pixel_help`'s `guide` topic explains every option, and now also the sequence defaults the listing dropped. The listing was within 1.3 KB of its 24 KB cap, too little room for the next feature's options.

### CI fails only when something is broken

- The test suite and the studio walk no longer assert how long anything takes, so a slow or busy runner can't fail them. They hold the work instead: the renderer's drawing count for the hero and boss rigs, the size of their motion review images, and one redraw for every live edit in the studio. Two checks that guard against a hang (the fluid work budget, wildcard frame names) bound this process's own CPU time.
- The timings moved to `npm run bench -- --budgets`: the figure workflow's targets and a few loose limits, as eleven cases with a budget each. CI runs it as an advisory job; a case over its budget is a warning on the run, never a failure.
- The MCP time-limit test moves a mocked clock, so only the slow call meets the 0.3 s limit. On a real clock the call after it was held to 0.3 s too, and a busy Windows runner once took longer.
- The portable build tries a Node.js runtime download again after a dropped connection, a stall of 30 s or a server error (three tries), and CI keeps the downloaded runtimes in a cache keyed on the pinned version.

### Fixes

- `<command> --help` (and `-h`) prints the help, as the quick start and the standalone skill tell agents to; it used to answer `Unknown option: --help`. `skill install` finishes an install cut short while it was writing a file and clears the temporary file it left, names in `kept` an edited file from an earlier version that `--force` leaves alone (it was listed as overwritten), and lists in `overwrote` what `--force` replaced in a folder it didn't write.
- Scene lighting measures lengths with square roots of sums instead of `Math.hypot`, which engines may round differently, so a lit scene draws the same pixels in the studio's browser as in Node; every example renders as before. A test now keeps engine-dependent maths out of every source module.
- Palette files, scene assets and normals recipes that the MCP server reads, and `pixel_import` paths, must be inside its root once links are followed, not only by name. A symbolic link or Windows junction under the root could lead anywhere, so a `"palette": { "$ref": "link/file.json" }` or an asset read a file outside the folder the user chose. Links that stay inside the root, and a root that is itself a link, work as before (`saveAs` already checked links). A name that only starts with two dots, such as `..notes.json`, is no longer taken for one outside the root.

- A forced export (`render --force`) into a folder another sprite was exported to no longer deletes that sprite's frames and animations. It removed every PNG in `frames/` and `animations/` that it didn't write itself, so re-exporting `coin` beside `ember` deleted ember's frames and any PNG added there by hand. It now removes only the frames and animations its own earlier `<name>.atlas.json` lists, never one another atlas in the folder lists, and nothing when an atlas there can't be read.
- A pose whose two-bone `reach` target is out of range says so in the `warnings` of MCP `pixel_compile` and `pixel_inspect` and the CLI's `compile` and `inspect`. The warning was only in the compile metadata, so `pixel_compile` without `metadata: true`, `pixel_inspect` and `inspect` of a pose source, and `compile --metadata <file>` answered with no warnings and a clamped pose. `compilePoses` now also returns the warnings as text beside the recipe, as the other compilers do, and the studio's status line shows them.
- The MCP server reads an object or list argument sent as JSON text, such as a `project` recipe passed as a string, and its reply ends with a note that says so; text that isn't JSON of the declared type gets an error naming the argument and what to send instead. Agents that call a tool without loading its schema sometimes send the recipe as a string, and the bare `project: expected an object` cost them a turn each time; one went back to drawing in its own script (P-041). The plugin's eval mock no longer names a version (it said 0.9.0 in 0.9.1), and its tool list and source formats match the server again, wave effects and the `saveAs` wording included.
- A keyed fluid obstacle that moves more pixels a frame than it is thick pushes water and smoke ahead of it instead of passing through. Only the cells it landed on were cleared, not those it passed over, so a 1-pixel plunger at 5 pixels a frame left about a fifth of the water behind it. Obstacles that move no faster than they are thick behave as before; every example and preset renders unchanged.
- Animated PNGs give frames of 10 ms or less 11 ms, and the render warns which. Browsers play such short animation frames at 100 ms, so a 5 ms flash flickered ten times too slowly; the atlas, CSS and Canvas player keep the exact durations.
- A PNG carries an embedded recipe only up to 1 MiB, the most Pillow opens: `--embed-recipe` and `embedRecipe` refuse a larger one with an error naming the size, and the playground writes such a PNG without its recipe and says so. Up to 16 MiB used to be embedded, which made PNGs Pillow (and the Python tools built on it) could not open.
- An accent on the first line of rotated or vertically flipped `text` no longer moves the letters. The accent rows always moved the block up, even where the transform put them below or beside the letters, so CAFE and CAFÉ landed 2 × scale pixels apart; centred and right-aligned rotated text also measured the accents. Unrotated, unflipped text is unchanged.
- A GIF whose first frame is fully opaque keeps its later transparent pixels clear in Pillow too. Pillow decodes every later frame with or without alpha by whether the first frame names a transparent colour, so those pixels came out opaque black there (browsers and ffmpeg showed them clear); the first frame now names one whenever the animation has transparency.
- The MCP server answers a tool call whose arguments nest more than 128 levels deep with an error and keeps serving. A request of about 12 KB nested thousands deep used to overflow the stack while it was handed to the tool worker, and the server exited.
- Where letter case is ignored (by default on Windows and macOS), a `--force` export after renaming a frame, animation or recipe only in letter case (`Run` to `run`) writes the files under their new names. It used to write into the old `Run.png`, then delete it as a leftover, and report success with the frame missing; a shorter sequence also left the old spelling's extra frames behind.
- No CLI command writes over a file it reads, even with `--force`. `compile`, `autotile`, `overlay`, `import`, `inspect` and `gif` used to replace their own source or a shared palette when `--out` named it (`compile x.poses.json --out x.poses.json --force` left a compiled recipe and no source); `patch` may still save over the recipe it edits. Exports compare paths on disk, so a folder link, a short 8.3 name or a hard link to the recipe no longer gets past the check `render`, `scene` and `sequence` already had, and `--out` and `--metadata` that differ only in letter case are refused on macOS as on Windows.
- Tilemap variants without a `seed` are picked by a seeded hash of the cell, like the rest. Two variants used to come out as a checkerboard and four as a 4×4 repeat, the very tiling variants exist to hide. Maps with variants and no `seed` render differently from 0.9.1; maps with a `seed`, and legend entries that name one frame, are unchanged.
- The browser playground asks before a link opened in the same tab (pasted into the address bar, or reached with Back or Forward) or an opened file replaces edits nobody has kept, and declining puts the address back. While there are such edits, leaving or reloading the page asks too. A link used to replace them silently, and reloading reopened the link over them.
- The playground shows a link's, PNG's or example's recipe indented only up to 50,000 lines, and compact beyond. A 6 KB link whose recipe unpacked to 2.4 million indented lines froze the page for 20 seconds and each key for about 6; it now opens in about a third of a second.
- Each studio tab keeps its own draft. Loading a sample or choosing New, Open or Save JSON in one tab used to delete the draft of another tab's unsaved edits, and editing in a second tab replaced it. A reload finds the tab's draft again, and a new tab is offered the drafts of tabs that were closed or crashed, never those of tabs still open.
- The scene page's **Save scene settings** writes the scene as written, with only the light fields you changed. It used to write the scene with every asset and palette file read in: `forest-spirit-lit.scene.json`, under 500 bytes naming `forest-spirit.json` and its normal pass, came back as 17 KB of inline recipes under the same name, and the links to those files were gone. The studio serves the scene as written beside the resolved one, read-only.
- The scene page's Radius slider changes a keyed light's preview. Its keys had copied the light's radius when the scene loaded, so the slider changed nothing on screen while the saved scene, opened again, drew the new radius; now the keys that set no radius of their own follow the slider, and when every key sets one the slider is off.
- The studio's **Save JSON** keeps a recipe's link to a shared palette file. `pixelbolt preview` sent the studio the recipe with `"palette": { "$ref": "shared.json" }` already read in, so Save JSON wrote the file's colours inline and the link was gone. The editor now holds the recipe as written, and the page draws it with that one file, served read-only; a recipe that links any other file is not drawn, and the error says why. Pose sources keep their link too, and effect, fluid and autotile sources open as the recipe `pixelbolt compile` writes beside them, link included.
- The studio's **Save JSON** no longer deletes the draft or says the file was saved. The page cannot tell whether the browser kept the file or the user cancelled its save dialog, and in that case the draft was gone, the toast still said "Project JSON saved" and leaving the page no longer asked. The draft now stays until you edit again or replace the recipe, leaving still asks, and replacing a recipe just sent to Save JSON says the save may have been cancelled.

## 0.9.1 (2026-10-25)

### Releases wait for every test and keep publish rights away from third-party tools

- **Release** runs the whole Tests matrix on the tagged commit (Node 20, 22 and 24, Windows, macOS, the portable builds, the MCPB bundle) and publishes nothing unless all of it passes. It used to run the suite once, on Linux with Node 24.
- `npx @anthropic-ai/mcpb validate` and the other checks now run in a job that can only read. The job that attests and publishes the GitHub release rebuilds the bundle itself and refuses unless it matches the verified one byte for byte, so a compromised validation tool can stop a release but not change what is attested. The npm job runs only `npm publish`; trying the published package with `npx` moved to a job without rights. See the table in [Publishing](docs/PUBLISHING.md).

### MCP calls have time and memory limits

- Every MCP tool call runs in a worker thread. A call that takes longer than 50 seconds, or runs out of memory, is stopped and answered with an error naming the limit, and the server keeps serving; before, one call could hold the server for many minutes or crash it. `pixelbolt mcp --time-limit <seconds>` changes the time limit.
- Child particle emitters that multiply within one frame fail at the 1,024-particle limit as soon as they reach it. A four-level `when: "life"` chain used to build millions of particles first and crash the process out of memory.
- `*` and `?` frame patterns in `inspect` match in time proportional to the pattern and name. The regular expression they used could take minutes on a pattern of 18 characters.
- An MCP `sequence` may come to at most 512 MB, the studio's limit; `pixelbolt sequence` writes longer shots. One call used to write 18,000 4K frames, about 660 MB, without a question.
- `pixel_help` with an unknown topic names the topics instead of failing with a file path.

### Fixes: scene repeats, forced re-exports, exports over their own recipe

- A scene placement's `repeat` draws every copy again. Since 2026-10-07 only placements with `sort: "ground"` did; the others drew one copy and dropped the rest (the Listening Hollow's stride scene lost five ground tiles).
- `--force` over an earlier export of the same recipe or sequence no longer leaves its old files behind: a shorter `sequence` used to keep the longer one's later frames, which video editors and `gif-frames` then picked up, and a renamed frame or animation kept its old PNG. A forced export now removes them after writing and lists them as `removed`. It only does so when the folder holds that export's own `sequence.json` or `<name>.atlas.json`, and only for numbered frames of that name or PNGs in `frames/` and `animations/`; nothing else in the folder is touched.
- `render`, `scene` and `sequence` refuse to write over their own recipe or a palette or asset file it references, even with `--force`. `render hero.json --out . --force` used to replace `hero.json` with its inlined copy, losing a palette `$ref`.

### Five fluid presets for the newer features

- `examples/` gains five presets, each with a GIF in the README and a place in the Fluid lab: **snow off a roof** (wet snow slides off a smooth roof as one slab and settles in a drift), **dam break** (a plank dam that an obstacle key takes away at frame 14), **dust wave** (a falling stone throws carried dust both ways), **bursting slime** (a burst fill) and **honey let-go** (keys thin stiff honey so it drops off a smooth spoon, then thicken it so the bowl settles). The playground lists them from the next release.
- The Fluid lab's Thickness slider reaches 64, the compiler's limit for viscosity, so the honey let-go shows its own value.
- The stuck-fill warning no longer fires for a liquid with `adhesion`, which is meant to cling.

### Fluid obstacles that move on cue

- `keys` on a fluid obstacle move it (`x`, `y`, in a straight line `over` some frames) or take it away and bring it back (`show`) from a chosen frame: a dam that vanishes, a gate that lifts, a plunger, a paddle through smoke. While a key's `over` runs, the obstacle pushes the fluid ahead of it, since its faces carry its speed along the ramp, and fluid in the cells it now covers is shoved along to the first open cell, never through another solid. A key with no `over` is a cut: the obstacle is simply elsewhere and pushes nothing. Water held by a wall that vanishes at frame 15 stays put until then and floods after; a plunger moving 36 pixels carries the water's middle from x 18 to x 55 and keeps 1,277 of its 1,280 particles. Each frame stamps the obstacle at its place, and live runners move it too. Obstacles without keys are unchanged.

### Renders check themselves

- `pixel_render` and `pixelbolt render` report a `check` of what they wrote: each frame's pixel size, every animation's frames and loop, the colours used, transparency and the GIF size. Give them what the user asked for (`expect` over MCP, `--expect` on the CLI: `width`, `height`, `frames`, `colors`, `transparent`, `loop`, and over MCP `gifScale` for the GIFs) and `check.problems` names every file that misses it, with the patch or render call that fixes it; fully transparent frames are noted either way. Agents mostly exported their first try; this puts the check in the path. The tool descriptions, quick start and skill now say to work in that loop.

### Fluid figures per frame, to tune by numbers

- Each fluid effect's metadata now has `figures`, one list per figure with an entry per frame: `box` (the fluid's drawn pixels, sparks left out), `middle` (the middle of its density), `amount` (smoke, or cells' worth of water), `pieces` (separate pieces drawn), `speed` (top speed where drawn) and, for liquids, `particles`. Agents had to write scripts to measure a heap's height, a cloud's spread or how many pieces a splash broke into; one compile now says. Live runners give the same figures for the current frame with `live.measure()`. Recipes are unchanged.

### The caption example spells Pixelbolt

- `examples/caption.json`, the studio's Caption sample, types PIXELBOLT (PIX, PIXELB, PIXELBOLT) instead of the old name.

### Liquids that hold, then let go, on cue

- `keys` on a liquid change its `yield`, `viscosity`, `adhesion` or `gravity` from a chosen frame, at once or in a straight line `over` some frames, so the decisive moment lands where you want it. A heap held up by `yield: 4` stands 21 pixels high until `{ frame: 40, yield: 0.3 }`, then slumps to 12 pixels by frame 50; `{ frame: 30, adhesion: 0 }` drops a film that adhesion held under a ledge. Each setting follows the keys that name it, in frame order, and a key that starts during another's ramp carries on from where it had got to; a loop repeats them every cycle, a live runner follows them too, and whitewater without its own gravity follows the keyed gravity. Liquids without keys are unchanged.

### Thrown dust: gas carried on heavy carriers

- A gas emitter with `carry: { drag, release, gravity }` throws its smoke and heat on carriers, one per covered cell, launched with its velocity, vortex, outward expand and noise. Each carrier slows toward the air's velocity by `drag` a frame, hands `release` of what it holds to the air a frame, falls by its own `gravity`, and drops the rest where it meets an obstacle or a closed edge (so dust settles on a closed floor); what it holds is drawn with the smoke. A carrying emitter needs a positive density or temperature, and an orbiting one throws once a frame. A puff of gas can't be thrown through still air (the pressure solve halves its speed at once), but dust is grains: two bursts thrown sideways at 8 pixels a frame now roll out about 90 pixels across in six frames, against about 26 without `carry`. At most 8,192 carriers are in the air at once.

### Liquid bursts in mid-air

- A liquid fill with `burst: { speed, pieces }` breaks into seeded pieces with a one-pixel gap between them, each flying straight out from the fill's middle at its own speed (a number, or `[min, max]` picked per piece) plus the fill's `velocity`. An outward velocity on one connected blob is cancelled by the pressure solve, since a liquid can't expand; separate pieces moving as one each keep theirs. The gaps' water goes to the pieces (to the nearest kept piece when a piece is all gap), so every particle is kept, however small the fill. A ball of radius 8 bursting at 2.5 pixels a frame is in six or more pieces, three times as wide, eight frames later.

### Fluid decorations the simulation ignores

- A fluid obstacle with `solid: false` is a decoration: it is stamped over or under the fluid as `draw` says, but the fluid never meets it. A basketball net, a candle flame, a label or a background no longer has to be a solid the water slides along, or painted on after `render()`. A decoration can't use `draw: "none"` or `surface`.

### Fluid warnings for setups that make nothing or start stuck

- `compileFluid` returns `warnings` (and each effect's metadata lists its own) when an emitter lies inside obstacles or off the canvas on every frame it works, so it adds no fluid, and when a liquid fill starts against the underside of a pixel obstacle or a closed edge with open space below it, where the pressure holds it on. Each warning names the field and says what to change. `pixel_compile` adds them to its reply's `warnings`, `pixelbolt compile` prints them, and live runners list them in `live.warnings`. A fill resting on something, including another fill's water, or thrown away from what is above it, is not warned about; nor is an orbiting emitter that clears the obstacle between frames. No preset sets one off, and recipes are unchanged.

### Smooth obstacles: liquids slide down drawn slopes

- A fluid obstacle with `surface: "smooth"` meets the fluid along an outline traced through its pixel steps, so a drawn 45° roof acts as a straight slope instead of a staircase. Wet snow and slime with `slip` slide off a smooth roof where they stalled for good on the stepped one, and slime pressed against the underside of a smooth branch falls away instead of hanging from it. Faces along the outline are partly open to the pressure and viscosity solves, particles slide along the outline, and a smooth obstacle pushes on a liquid but never pulls it (`adhesion` still holds liquid on). Nothing passes through it, however fast, even where it is one pixel thick.
- The obstacle is drawn exactly as before. Pixel obstacles stay the default and behave exactly as before: every preset compiles to the same recipe.

### A playground in the browser

- `playground/` is a page for the project site where anyone can try Pixelbolt with nothing installed: pick one of 20 examples (ten fluids, particle effects, poses, a normal pass and a lit scene) or paste a recipe, see it render live, and download a PNG, a GIF (its size shown first) or an atlas. Renders run in a worker with a 20-second limit and a Cancel button.
- **Share links:** Copy link puts the compressed recipe in the link's fragment, which browsers never send to a server, with the engine version, so a link renders the same after later releases. Links are capped at 16,384 characters; larger recipes travel as files.
- **PNGs that reopen:** every PNG the playground exports carries its recipe in a `pixelbolt-recipe` text chunk; drop it back in to reopen it. `src/share.js` reads and writes both formats.
- The page is live at <https://skulitom.github.io/Pixelbolt/playground/>; `playground/DEPLOY.md` and `node scripts/deploy-playground.mjs` prepare each site change.

### Fluid lab sliders that hold every preset

- The Fluid lab's Firmness slider now reaches 16, the compiler's limit for `yield`, so it shows and restores the slime preset's own firmness instead of stopping at 8. The Fade slider moves in steps of 0.0025, so the explosion's 0.1375 shows exactly instead of snapping to 0.14. No preset changed.
- The lab's presets and sliders live in `studio/fluid-controls.js`, and a test checks that every shipped fluid preset fits its sliders exactly and comes back unchanged.

### Recipes to reopen and share

- Opt-in `pixelbolt share` prints a playground link, `render` and `scene` accept `--embed-recipe` to carry the resolved source inside PNGs, and `import --embedded` recovers it. MCP `pixel_render` accepts `share` and `embedRecipe`; a link over the limit reports an error without failing the render. Both formats carry the engine version; links keep the recipe in the URL fragment and open once the playground is live on the project site. With the options off, exports and replies are unchanged.

### GIFs at the size you drew

- GIFs now keep the frames' own size unless you ask for more: `pixelbolt gif`, MCP `pixel_render`'s `gif` and `animationGIF` default to scale 1. They used to enlarge to the largest whole multiple within 256 pixels, so a 32x32 animation came out 256x256 and agents handed that on when 32x32 was asked for. Pass `scale` (`--scale` on the CLI) to enlarge one for posting; the studio's **GIF** button still uses the current zoom.

### Older art out of sight

- The Emberfall and Tidewatch demos and the Listening Hollow study (with its lantern skink) no longer represent what Pixelbolt makes, so they are gone from the README, llms.txt, the guides, the skill and the portable build's START HERE. Their folders stay, marked as archived, because tests use them as fixtures.
- The studio no longer opens on the skink: the forest spirit is its first sample, and the "Light a scene" page shows the lit forest-spirit example (`examples/forest-spirit-lit.scene.json`) instead of the Hollow.
- The diorama's night scene takes their place in the README: torches and candles that flicker and a flash on the strike.

### Scene lights that move

- **`follow`:** a light rides a uniquely named placement, or with `point` a named point of its current frame (a torch flame, a blade tip), with `at` as the offset. It moves with trajectories, animations and attachments, and is off while the placement is hidden or its frame lacks the point.
- **`flicker`:** `{ amount, every, seed }` swings a light's strength by up to `amount` either way and its reach by up to half as much, along seeded noise that repeats once per scene duration, so looping scenes have no seam. On average it is as bright as a steady light.
- **`keys` and `strength`:** strength (0–8) and radius over time, at milliseconds or cue times such as `"strike+90"`, eased between keys. Above 1, ramp lighting lifts colours past their authored shade, so a flash on a hit reads.
- **`lit: false`** on a placement keeps its authored colours under lighting, for fires, lamps and glows.
- Renders, `pixel_scene` and the studio's scene viewer report where each light is at the current time; the viewer's markers follow moving lights, and dragging a following light moves its offset. Scenes without the new fields render exactly as before.

### Less for agents to read

- The MCP tool listing is about 20 KB instead of 133 KB (roughly 5,000 tokens instead of 36,000 on every connect): `pixel_validate`, `pixel_inspect`, `pixel_patch` and `pixel_render` describe `project` briefly instead of embedding the recipe's 30 KB JSON Schema four times. The server still checks every recipe and names the path of any mistake.
- `pixel_help` without a topic returns a 7 KB quick start ([docs/agent-quick-start.md](docs/agent-quick-start.md)): the recipe format with a complete example, the operations, the tools and working habits. It used to return the whole authoring guide, art workflow, schema and example, 142 KB or about 38,000 tokens. Those are now topics: `guide`, `workflow`, `schema` and `example`, beside the source format schemas.
- The examples use the same compact formatting as compiled files (anything that fits in 120 columns on one line, grids one row per line): 362 KB instead of 664 KB for the same data.

### Particle effects with structure

- **Spawn shapes:** a `ring` (radius or `[min, max]`, an optional `arc`) or a `line` instead of the `area` box, with `even: true` to space the particles spawned together evenly. On an `outward` ring, `angle` is measured from each particle's outward direction, so an even ring makes a shockwave and an arc a fan of sparks.
- **`face: true`** picks the sequence by direction of travel (2–16 sequences, the first facing right, turning clockwise), so sparks draw as streaks along their arc. **`tint`** lists colour stages over each life, so a spark cools from white to red without a symbol per colour.
- **Child emitters:** `from` names an earlier emitter, and `when` spawns from its particles where they end (`death`), first land (`floor`) or every frame they live (`life`: trails), with `inherit` for a share of the parent's velocity. Loops stay seamless: children are keyed by their parent and the warm-up covers the longest chain of lives. **`behind: true`** draws an emitter under the others.
- **Timing and cues:** `duration: { "from", "to", "ease" }` eases frame durations across an effect (`in` front-loads an impact). `cue` names a point at an emitter's spawn centre in every frame it spawns; frames carry it as a named point, atlases export it and the metadata lists it, so game code can shake or pause on the hit.
- Every existing source compiles to the same recipe as before: the new draws use their own salts, and the Tidewatch effects and the examples are unchanged.

### Torch preset

- The torch's flame no longer burns beside the handle under its metal cup. Its emitter was a radius-4 disc centred inside the cup, so its rim heated the empty pixels beside the narrower handle in every frame (76 pixels over the loop). It now sits 1.5 pixels higher with radius 3.5, which keeps about the same amount of flame and the tall tongues. Its golden and live hashes and README GIF are updated.

### Figures in motion

- Bone and mass parts rasterize from structure under palette ramp lighting, with clean thin strokes, socket joints and area-preserving squash. Grid parts keep authored views for detailed hands, heads and props.
- Relative joint angles, attachment dependency resolution, deterministic two-bone reach, angle/reach tweens, relit mirrors and joint metadata extend version-1 pose sources without changing existing recipes.
- Six motion templates generate editable key poses and in-betweens with foot targets, contacts, depth swaps and attack cues. `compile --expand` exposes them; authored poses override generated names.
- CLI/MCP motion inspection measures foot slide, ground error, pose spread and loop seams. The studio edits pose sources directly and adds Motion and Show contacts controls.
- Pinned figure hashes, performance fixtures, browser checks and independent PNG/GIF verification cover the workflow. Existing example pixels remain unchanged.
- Walk and run keep near limbs, and anything they hold, in front of the body for the whole cycle; `swapDepth: true` restores the exchange for front or back views. Before, a darker far arm and leg were drawn in front for half of every cycle.
- Relit mirrors are exact: bone ends, spines and points round halves away from zero, and the direction of −θ is the bit-exact reflection of θ. Before, 352 of 11,520 bone ends and 2,156 spines missed by a pixel.
- Templates sink a motion's poses together, by up to four pixels, when a bob or lean would lift a hip beyond its planted leg, so feet neither float nor slide. Attack follow-through swings 45° past the strike. Every template at its defaults now passes its own motion checks on a plain 32×32 humanoid.
- Motion review: contact A/B poses with joint angles also pass when a joint turns 20° or more (side-view contact poses can share most pixels), and a joint's loop seam may be as large as its paired limb's largest jump.
- Masses are cached like bones, and drawing structural parts has an 8,388,608-pixel budget per compile. A source that took 14 s now fails in about a quarter of a second with a path.

### Pose rendering performance

- Named part layers blend and consume the drawing budget only within their drawn bounds. Layers share one cleared scratch buffer per frame, so sparse rigs no longer scan and allocate a canvas for every part.
- Pose compilation builds timing metadata and validates stamp output without rendering every frame. Existing recipes, marker times, mirrors and trimmed atlas validation retain their behavior.
- `node scripts/bench-poses.mjs` records repeatable stamp-rig timings; `renderProject(recipe, { stats: true })` includes drawing work counters. The pre-change corpus is pinned by 861 RGBA frame hashes and pose metadata checks.

### Thick fluids

- **`viscosity`** (gases and liquids, 0–64 square pixels per frame): an implicit viscosity solve in stress form (after Batty and Bridson, 2008), with Jacobi-preconditioned conjugate gradients and a stress-free surface. It slows shearing and stretching, never motion as a whole, so a drop of honey falls exactly as fast as a drop of water, a stream stays one unbroken rope, and a heap spreads slowly instead of splashing. Walls and obstacles hold a viscous fluid; **`slip: true`** lets it slide along them. In a viscous liquid, the pressure solve runs again after the viscosity solve, so a heap does not slump a step at a time, and the particles' own jitter fades with the thickness (the FLIP share falls where the liquid is thick).
- **`yield`** (liquids, 0–16): a yield stress for mud, slime, dough and toothpaste, after Goktekin, Bargteil and O'Brien (2004). Each particle carries an elastic strain, turned with the flow and capped at the yield; the elastic stress is split as implicit elasticity is, so it is stable at any timestep. Below the yield a blob squashes where it lands and springs back, and a heap keeps its shape (a heap *h* pixels high holds when the yield is more than about gravity × *h* / 2); past it, the liquid flows.
- **`apic: true`** (liquids): affine particle-in-cell transfers, so the calm share of each particle's velocity keeps the turning and shearing of the flow around it. A spinning blob of syrup keeps about three times as much spin as with plain PIC.
- **`adhesion`** (liquids, 0–4): liquid touching a wall or obstacle stays on it unless pulled away faster than about `adhesion` ÷ 2 pixels per frame, so a film clings under a ledge or to a spoon.
- **`advection: "sharp"`** (gases): MacCormack advection with the limiter of Selle et al. (2008). A puff carried by the wind keeps more than twice as many dense pixels after 30 frames, with no new peaks, at up to twice the cost.
- **`drag`** is documented as resistance from the surroundings, which slows falling too; thickness is `viscosity`.
- **Two presets:** [honey](examples/honey.fluid.json), a glossy rope of honey from a dipper folding into a mound on a calm surface in a jar (viscosity, APIC, adhesion), and [slime](examples/slime.fluid.json), a blob that squashes flat, springs up tall, wobbles and settles into a dome that holds its shape (yield stress). Both have golden hashes and README GIFs. Their final look was chosen in blind A/B reviews of several variants each.
- **Fluid lab:** the two presets, and Thickness (viscosity) and Firmness (yield) sliders for liquids beside Liveliness (flip); the drag slider is now Resistance (drag).
- **Work budget:** a viscous or yield-stress effect counts about three times the cell updates per step, and sharp advection about thirty more per cell, so expensive sources are still refused before they run.
- Every new setting is off by default, so these settings leave existing sources as they were.

### Fluid fixes

- **Nothing passes through thin obstacles any more.** Sparks (and so whitewater spray) moved their whole step at once and were only checked where they landed, so anything faster than a pixel a frame could skip a wall one pixel thick; fast liquid particles could too. Both now walk every cell along their path and stop at the first solid one, which also stops them slipping between two pixels that touch only at their corners. This changes the waterfall (the water now leaves the lip in a free arc instead of creeping down the stepped cliff face around its corners), and the drip and potion slightly; their golden hashes, GIFs and the potion's live-session hash are updated.
- **Water no longer shows through a thin wall.** The blur that turns liquid particles into a surface also read what particles beside a wall had splatted into its cells, so a pool resting against a wall one pixel thick drew faint water down its far side at low look thresholds or with heavy dither. What lands in an obstacle cell now counts only for cells that hold water themselves, so it still shapes the water's own edge; every preset is unchanged apart from three shading pixels in honey and slime.
- **Liquid particles keep to the speed cap.** Cohesion was added after the cap, so at extreme settings a particle could reach 48 pixels a frame; the cap now comes last.
- **Docs:** sharp advection blurs less smoke away, so a one-shot gas needs more `dissipation` to end empty.
- **Depth bands under overhangs.** Liquid whose column starts right under a wall or obstacle took its depth from there, so water under an overhang showed a surface highlight deep in the pool (a pale block in the waterfall's basin). It now takes the depth of the nearest open water along the row; a drop hanging under a rock, with no open water beside it, keeps its own highlight.
- **Waterfall polished** for the corrected collisions, after blind reviews of a cliff-hugging curtain against an arc: the water now leaves the lip in one unbroken, foaming arc into the middle of the basin, and the spray rises where it actually lands instead of over calm water.

### Particle effects

- An emitter's vertical `sway` no longer draws a particle resting on its `floor` below it.

### Export fixes

- **GIF holes stay clear outside browsers.** A frame that is cleared after it is shown (because the next one is transparent where it is not) named no transparent index when it had no transparent pixels of its own, such as an opaque first frame. Browsers clear it anyway, but Pillow, and ffmpeg with a shared colour table, restore the background colour, so the next frame's holes showed opaque black. Such a frame now names the transparent index, or a spare entry of its own table; a frame that uses all 256 entries of its own table has none to spare, and the GIF's `notes` say so. The tests' own GIF decoder now reads disposal the strict way, which also caught this in two existing tests.
- **H.264 keeps every colour.** The `h264` command used 4:2:0, which stores colour once for each 2 × 2 pixels: at an odd scale or offset the colours of neighbouring sprite pixels mixed even in ffmpeg's own decoder, and at any scale once a player interpolates the colour (bicubic: up to 34% of sprite pixels off the palette). It is now lossless 4:4:4 (`-qp 0 -pix_fmt yuv444p`), exact to within 1 level and no larger for pixel art, and works on canvases of odd size. QuickTime, Safari and Windows' own players may not play 4:4:4, so on an even canvas `h264Compatible` keeps the previous 4:2:0 command, writing `<name>-yuv420.mp4`. `scripts/verify-exports.py` checks the new command with ffmpeg at an odd scale.
- **`drawFrame` snaps to whole pixels.** Fractional positions drew a frame between pixels, and Chromium blended its edges into semi-transparent pixels even with smoothing off. The bundled runtime now rounds the position first.

### Claude Code plugin

- **Install in one command:** `claude plugin install pixelbolt --marketplace skulitom/Pixelbolt` (Claude Code 2.1.292 or later) installs the MCP server and the pixel art skill. The plugin (`.claude-plugin/`) runs the checkout's own `bin/pixelbolt.js` with the user's Node.js 20 or later, in the project folder Claude Code has open, so there is nothing to download or build.
- **MCP:** every tool now has a `title` annotation, and `pixel_help` also declares `destructiveHint`, `idempotentHint` and `openWorldHint`. The server's `instructions` begin with when to use Pixelbolt and when not (photos, vector logos, full-resolution illustrations), and say it runs locally with no account and no API key. Tool names, inputs and outputs are unchanged.
- **Skill:** `skills/pixel-art` describes itself in the words a user would use, and says what to do when the plugin's tools are missing.
- **Evals:** `evals/` holds a `claude plugin eval` suite: three requests that should choose Pixelbolt and one (a vector logo) that must not, with every tool mocked from the real `tools/list`.

### Live fluids

- **`createLiveFluid(source, { effect, warmup })`** in `src/fluid.js`, exported from the package and from `pixelbolt/fluid`, runs one effect of a fluid source live, a frame at a time, for interactive pages:
  - `step(n)` advances it;
  - `push` stirs the flow with a soft disc, and `puff` adds or takes away smoke, heat or water;
  - `boost` scales a named emitter for some frames;
  - `render()` returns `{ rgba, keys }`, drawn with the effect's own look, sparks, whitewater and obstacles.
- It shares the compiler's simulation and makes the same checks as `compileFluid` before simulating, with the same error paths. Pointer inputs out of range are clamped rather than refused, and live runs don't stop at the particle or spark limits. The same calls give the same pixels in Node, Chromium, Firefox and WebKit, and golden hashes of two scripted sessions check that on every CI system. A 128 × 60 steam plume steps in about 7–9 ms on a desktop CPU.
- `compileFluid`'s output is unchanged: its golden hashes and the showcase GIFs are byte-identical.
- **Docs:** [live fluids](docs/art-workflow.md#live-fluids) in the art workflow guide, with a note in the authoring guide.

### Pixelbolt Studio

- The portable Studio no longer ships `AGENTS.md` or `llms.txt`. Both are written for contributors working in a checkout, and a user's coding agent in the Studio folder would read `AGENTS.md`'s maintainer rules as its own. The npm package still ships them, and README links to both on GitHub.

## 0.9.0 (2026-10-18)

### Fluid effects

- **A new source format, `pixelforge-fluid`** ([fluid.schema.json](fluid.schema.json)), compiled by `src/fluid.js` (`compileFluid`). It runs a small fluid simulation and bakes every frame into one palette `grid` operation plus `stamp`s for obstacles. The result is an ordinary recipe, so it inspects, patches, overlays and exports unchanged, and a colour outside the palette cannot appear. The grid has one cell per canvas pixel, up to 128 × 128.
- **Gases** (smoke, fire, steam, explosions, magic) use stable fluids on a staggered grid:
  - semi-Lagrangian advection and a fixed-iteration pressure solve;
  - vorticity confinement, and buoyancy from temperature;
  - dissipation, cooling, drag and wind.
- **Liquids** (splashes, waterfalls, drips, potions) use FLIP particles on the same grid and pressure solve, with gravity, cohesion (`tension`), fills, drains and closed walls.
- **Obstacles** come from symbols, drawn in front of the fluid, behind it, or not at all.
- **Emitters** are discs or boxes:
  - a `burst` once, or a `rate` until `end` that holds its cells at the given amounts;
  - `velocity` (an explicit `[0, 0]` holds water still), `vortex` and `expand` (gas expands through the pressure solve);
  - seeded `noise` and per-cell `flicker`, a `pulse` and an `orbit`.
- **Emitters:** `falloff` makes an emitter's amounts fall off from its centre toward its rim, so one emitter makes a round puff (the smoke puff now needs 5 emitters instead of 15). An orbit's `radius` may be `[x, y]` for an ellipse, so what it leaves behind stretches and squeezes as it turns. An orbiting rate emitter is laid along the path it covered since the last frame, so a fast orbit leaves a smooth trail instead of beads; this changes the output of orbiting emitters.
- **Sparks** are small particles carried by the flow and drawn over it: embers, debris, sparkles, spray that ends where it falls back into the water, and bubbles that burst at the surface in a ring and two droplets. Each has its own colours, `size` and an optional `trail`.
- **Whitewater** (`whitewater` on liquid effects): spray and foam thrown off the water by its own motion, where a particle at the surface changes speed sharply (`impact`: a drop landing) or moves fast (`speed`: a stream shedding drops). Droplets are sparks tipped away from the water; spray is drawn once it has left the water, and foam rides the flow. The splash now throws its crown this way instead of from emitters timed to the impact, and the waterfall froths with foam that rides its surface.
- **Look layers** map a field onto palette colours through rising thresholds and an ordered dither anchored to the canvas. The fields are `density`, `temperature`, `speed`, `depth` (from the liquid surface), and `light` and `shadow` (rims facing toward or away from a light). De-Stray and De-Corner cleanup and a one-pixel outline are optional.
- **Depth bands stay level:** below a liquid's first two rows, `depth` follows the shallowest surface within three pixels along the row, so a landing drop or a rising crest no longer pushes a dark column down through the bands beneath it.
- **Seamless loops:** forcing repeats every cycle. The simulation warms up for whole cycles and blends the fields (not the pixels) of its closing frames toward the frames before frame 0. Sparks that outlive the cycle wrap round. The inspector's loop-boundary check is quiet on every looping example.
- **Deterministic:** only `+ − × ÷` and square roots, `craft.js` trigonometry and seeded hashing, a fixed timestep and fixed iteration counts. Golden hashes check the ten presets on every CI system, and the browser produces the same recipes as Node.
- **Everywhere:**
  - `pixelbolt compile`, `preview` and `sequence` accept fluid sources;
  - MCP `pixel_compile` compiles them and `pixel_help` serves `topic: "fluid"`;
  - `compileFluid` is exported from the package and from `pixelbolt/fluid`.
- **Ten presets** in `examples/*.fluid.json`: campfire, smoke puff, explosion, steam vent, magic swirl, torch, splash, waterfall, drip and bubbling potion. Each compiles in well under a second (0.02–0.32 s on a laptop CPU). The README shows them as GIFs, built with `node showcase/fluid/build.mjs`.
- **Presets polished** after an independent art review: the splash drop falls with weight and its crater springs back, the drip speeds up as it falls, the waterfall runs as a shallow stream over the brink with a steady overflow, the potion's surface rocks, explosion debris leaves from the rim and its smoke thins away, steam puffs roll into rounded caps and fade before the top edge, and the magic swirl's eye no longer strobes.
- **Bounded:**
  - at most 32,768 liquid particles and 4,096 sparks alive at once;
  - flows no faster than 32 pixels per frame;
  - a work budget of about 400 million cell updates per source.

  Going over the particle, spark or work limit is an error naming the effect; the speed cap only clamps.
- **Fluid lab:** a studio page (`/fluid.html`) that compiles a preset in the browser, with sliders. It downloads the GIF, the sprite sheet, the recipe and the edited source, and shows the matching command-line and MCP calls.
- **Docs:** a "Fluid effects" section in [docs/art-workflow.md](docs/art-workflow.md#fluid-effects), with notes in the authoring guide, the pixel-art skill, the README and `llms.txt`.
