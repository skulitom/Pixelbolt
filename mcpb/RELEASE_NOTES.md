# 0.25.0

**Edit a sprite sheet directly from its PNG.** Embed the recipe when you render, then pass that PNG to `pixelbolt render --from-png` or `pixel_render`. You can change one named frame's duration and export a new sheet and looping GIF. The reply tells you which timings changed, whether the pixels stayed identical and whether the GIF delays match the recipe.

Run `npx -y pixelbolt@0.25.0 --help` with Node.js 20 or newer to see an example. The full command reference is available through `pixelbolt help`.

- Compare an animation with similar shipped effects in one image using `inspect --beside shipped`. Nine new presets include ice shatter, rain splash and level up.
- Review layer visibility and motion in Studio. Fractional placement and bending strokes keep thin details visible between poses.
- Use surface normals, lighting and contact between painted layers to animate water, heat, erosion and reflections.

### Upgrading from 0.24.0

Review regenerated sprites if your project depends on exact pixels. Rendering and motion have changed for some recipes. Update the Pixelbolt pin on build manifests when upgrading. Keep the source for procedural effects if you want to change the simulation itself. An embedded PNG contains the editable compiled recipe.

Known issues:
- A slice sheet (`compile --slices`) leaves out moving parts, animations, facets and paths, and says so: those play from the baked frames.
- A stack on a map's grid (`cell`) is baked about 1.4 times wider than its slices stack at run time, so bake what stands on a map and stack what turns freely.
- On a canvas, a run-time stack turned between quarter turns has soft outer edges below scale 3. At quarter turns it is the baked frame pixel for pixel.
- A stack's sockets do not carry one another, a part cannot be hidden for a frame, and facets and paths take no shade from `ramps`. Studio plays parts and animations but does not edit them.
- An iso tilemap with `heights`, or one sorted among the placements, reaches Tiled as tile objects, not a tile layer. The isometric Godot TileSet has plain tiles and no terrains, and `scene.tscn` draws the scene from baked planes, not a `TileMapLayer`.
- A scene placement that moves is placed by pixels, not by cell.
- A forced re-export that drops the normal pass leaves `<name>.canvas.tres`, `<name>.normal.png` and `<name>.normal_y_up.png` in the folder: a TileSet or SpriteFrames saved in Godot may still use them, so delete them by hand if nothing does.
- In Godot's `scene.tscn`, a placement that moves, follows `sequence` cues or changes anchor between frames is drawn as it is at the scene's start; the export warns and names it.
- Pose, bodies, crystal, normals and falling-sand sources keep 256 pixels a side, and fluid and wave sources 128.
- Where an effect is too long for its frame total, following the reply's "once the loop has N frames" route can end in a particle limit.
- Light on a screen-sized effect is slow to compile: 640 × 360 over 256 frames takes about half a minute.
- Hand-drawn recipes have no `shine`, and a fluid one-shot that is cut off is not warned about.
- A one-row sheet wider than 16,384 pixels (`--columns` with 1024-wide frames) can't be imported again.
- The particle examples in `effects.fx.json` (sparks, dust, leaves, shards) still end with a few pixels on screen.
- Scenes with `breaks`, liquids with bodies stacked in them, the plasma presets' arcs and every falling-sand scene play out differently from 0.16.0: review before re-rendering a piece published from 0.16.0 or earlier.
- A pocket of liquid sealed on every side leaks past the obstacle that shuts it in one frame.
- A liquid emitter at `rate` 1 only dips under a `pulse`; it never passes its steady reach.
- A row of thin pieces standing on the floor (bowling pins) is shoved along by a ball rather than knocked flat; stacks of blocks fall as they should.
- A rope given a `density` far lighter than its load stretches; left without one, it holds.
- Cloth is moved by bodies and obstacles but does not push them, and is drawn at the world's pixels in video.
- `compile --size` keeps a drawing that touches one edge of its canvas on that edge, so the fox gets its margin below.
- Some command-line replies still name the MCP call that fixes a mismatch.
- Thin smoke in falling sand still reads as dark blobs, and compiled falling-sand recipes are large (0.2–2.5 MB).
- With Godot's pixel snapping, a camera between whole pixels can put a parallax plane a pixel from where Pixelbolt draws it.
- Tails of five or more short links can thrash, and a far elbow can snap between frames in walks of 32 or more frames.
- Left-facing jumps, attacks and hurts aren't mirrored.

The full list of changes is in `CHANGELOG.md`.

The bundle keeps its 0.8.0 name, `pixelbolt.mcpb` (checksum `pixelbolt.mcpb.sha256`). The `pixelforge` command still works as an alias.

`pixelbolt.mcpb` contains the local Node.js MCP server, its eight tools, schemas, authoring help and the shipped examples, so every preset compiles from the bundle. The server makes no network requests.

Download `pixelbolt.mcpb` and open it in Claude Desktop, or use Settings -> Extensions -> install from file. Choose a workspace for recipes and generated artwork, then ask the agent to call `pixel_help`. The bundle uses the client's Node.js runtime (20 or newer); it does not include Node.js.

Download `pixelbolt.mcpb.sha256` beside the bundle to check its SHA-256:

```sh
sha256sum --check pixelbolt.mcpb.sha256
gh attestation verify pixelbolt.mcpb --repo skulitom/Pixelbolt --signer-workflow skulitom/Pixelbolt/.github/workflows/release.yml
```

On PowerShell, `(Get-FileHash pixelbolt.mcpb -Algorithm SHA256).Hash` should match the hash in the checksum file.

The GitHub release makes the bundle available immediately. MCP Registry publication is a separate, manually dispatched step after testing; see [Publishing](https://github.com/skulitom/Pixelbolt/blob/main/docs/PUBLISHING.md).
