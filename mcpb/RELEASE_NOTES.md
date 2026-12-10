# 0.24.0

Turn an image model's pixel art into true pixels, build a project's icons, SVGs and editable Aseprite drawings from the same manifest as its sheets, and write one frame straight to a PNG.

- **Pixel art from an image model:** `pixelbolt import <image.png> --pixelize --out <recipe.json>` (MCP `pixel_import` with `pixelize: true`) imports pixel art that is not at its own size, such as a sheet from an image model or an enlarged export. It finds the pixel grid (whole or not: 3.5 and 5.25 screen pixels to an art pixel are common), takes one colour per art pixel, gathers the thousands of near-equal colours into at most `--colors` (16), makes alpha fully on or off, and cuts the sprites apart into equal frames that keep their heights against each other. The reply's `notes` say what it found. `--colors` also takes the colours a game already has, `--align ground` or `--align center` stands every sprite on one line or centres it, and `--names` names the frames. A plain import stays lossless. See `help guide "Enlarged or generated pixel art"`.
- **Project builds:** a manifest makes three more kinds of file: `ico` (one PNG per size, each a whole 1–16× enlargement of a square frame, or another entry's frame for a size drawn on its own), `svg` (one frame as crisp rectangles) and `aseprite` (an editable drawing with the recipe's layers, frame durations, animation tags and palette). A sheet takes `filename`, `godot: true` (also a Godot 4 SpriteFrames `.tres`), `order` and `background`; sheets and stills draw one part of a recipe with `layers`, `keepColors` or `omitColors`; an entry's `palette` and `metadata` set colours, an anchor, points and animations; a scene can be an entry. `pixelbolt build --adopt` records unrecorded PNG, GIF, ICO and rectangle SVG outputs whose pixels and playback match what the build would write, and keeps their bytes; `pixelbolt build --check` judges such files as `build` does. The manifest's schema ships as `pixelbolt.build.schema.json`. [Build guide](https://github.com/skulitom/Pixelbolt/blob/main/docs/game-integration.md#build-every-asset-from-a-manifest)
- **One frame as a PNG:** `pixelbolt still <recipe.json> --out <new.png> [--frame name] [--scale 1-16]` writes one frame straight to a PNG: the bytes `render` writes to `frames/<frame>.png`, the first frame unless `--frame` names one, at the recipe's `sheet.scale` unless `--scale` sets it.
- **Speed and memory:** compiling fluids, powder, rigid bodies, effects, sprite stacks and tiles, rendering, and exporting PNG, APNG, GIF, Tiled and Godot files take less time or memory; the benchmark now covers every compiler, editing and export operation and cold CLI and MCP calls. Falling-sand recipes and clips allow 210 million cell steps (up from 200 million), FX compiles up to 88,000 particle drawing operations, and the MCP video allowance for body matches and powder clips grows to 550 million distinct-frame pixels.
- **Fixes:** a rigid-body match or falling-sand clip written as video frames says which of its frames each video frame shows (`matchFrames` or `clipFrames` in `sequence.json`); the Aseprite extension's fluid baker fills pinholes where colour bands meet; build errors name the manifest field that was written.

Changed since 0.23.0, check before upgrading:
- Every shipped example's golden hash is what 0.23.0 had (a `pixelize` set is added), so no recipe, preset or scene draws differently.
- The command line's reply to `build` and `build --check` gives `skipped` as a count, not a list of paths, and lists at most 20 names in `written`, `removed`, `adopted`, `kept`, `rendered` and `orphaned`, with the whole number in `<key>Count`. A CI step that reads `skipped` as a list breaks.
- An atlas JSON's `frameTags` carry each animation's `loop` (and `import` reads it), and the `player.js` a render or bundle writes has changed, so re-exported atlases and players show as changed in version control; PNG, GIF and still bytes don't change.
- A manifest without a `pixelbolt` pin fails `build --check` with `version` until one `pixelbolt build` on 0.24.0 rewrites the lock and each sheet's atlas JSON. A manifest pinned to 0.23.0 is refused until its pin moves; moving only the pin keeps its outputs and lock.
- A build's `still` output renders the recipe at its own `sheet.scale` and then enlarges the one frame, so a big atlas no longer stops it; a recipe that validates only below its own `sheet.scale` is refused there, where `pixelbolt still --scale` checks it at scale 1.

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
