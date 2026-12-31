# 0.28.0

**Draw pixel art in a short Node script and get game files from one call.** `pixelbolt/draw` gives a script shaded shapes, tapered strokes, outlines, glows, sixteen named palettes and an animation clock, then writes a PNG, a GIF, an APNG or a sprite sheet with its atlas and single frames.

Run `npx -y pixelbolt@0.28.0 --help` with Node.js 20 or newer to see an example, and `npx -y pixelbolt@0.28.0 help draw png` for a drawing you can run (also `gif`, `sheet`, `walk` and `game`). A drawing script needs Pixelbolt beside it: `npm install --prefix . --no-save pixelbolt@0.28.0` in its folder.

- **A drawing launcher** exports a preset clip or runs a script in one command. After `npm install` it is `node node_modules/pixelbolt/bin/draw.mjs`, in a checkout `node bin/draw.mjs`. `--find walking fox` looks a clip up, `fox.gif --preset fox walk` exports it, and `--fit`, `--transparent`, `--recolor`, `--flip-x`, `--once`, `--loop`, `--ping-pong` and `--ms` change it.
- **An offline drawing skill:** `pixelbolt skill install --draw` copies the engine, its presets and that launcher into one folder that needs no npm and no network. `--preload` renders the shipped clips once, so later scripts start faster.
- **Draw with a preset:** `stamp` puts a fox, a coin or an explosion into your own drawing, on its own clock, and returns where it landed, so props can follow it.
- **APNG** keeps partial transparency and exact times where a GIF can't.
- **Shorter replies for agents:** `--brief` for `render`, `pack`, `gif` and `presets`, and `mcp --brief` for a smaller tool list. `presets --find "fox run" --brief` names the clip with its size, frames and time.
- A preset renders with a frame count, and an effect preset in another colour theme, in one call.
- `pack` keeps the exact colours of every GIF frame that fits its own table, and says when a GIF loses transparency or timing. A glow over a GIF background could leave the GIF out of the folder; now it is written.
- **`--force` no longer deletes a picture it was given.** Packing an earlier export's own `frames/` folder over that export, after some frames were taken out, could delete the rest, and `render --from-png` could delete its PNG. Both are refused now, and nothing changes.

### Upgrading from 0.27.0

Every shipped preset but `campfire` renders as in 0.27.0. These can change:

- **The `campfire` preset is a new picture:** a larger, brighter fire with side flames, in the same size, frames and time. A source or recipe you saved from an earlier version stays as it is.
- `pack` numbers eleven frames or more `walk-00`, `walk-01`, where 0.27.0 wrote `walk-0`, `walk-1`. A game that names those frames follows the new names once the animation is packed again; `--force` over the old folder removes the old files and lists them.
- GIFs of more than 256 colours in all have other bytes, and some are larger. The sheet and the frames are the same.
- `--force` now also refuses an export that would delete a PNG it reads, or write over one that `pack` left out.

Update the Pixelbolt pin on build manifests when upgrading.

Known issues:
- In `pixelbolt/draw`, a figure drawn with `mirror` loses its right half when it leaves the canvas on the left, and an outline or bands vanish in the frame in which the shape itself has just left. Draw on a wider canvas; a mirrored figure can also leave on the right.
- `pack` can leave out or join animations without a note: subfolders beside a numbered sequence, a single `jump_00.png` beside `walk_00.png` and `walk_01.png`, names in Japanese, and names like `walk (1).png`. Give each animation a folder of its own, named in Latin letters, and number its files `00.png`, `01.png`; check the names in the reply.
- `pack` refuses a single picture of 256 colours or fewer that is over 1024 pixels a side or 262,144 pixels in all (512×512 fits).
- `pack` makes a sheet and an atlas from a set of single tiles, but no Godot file. Stills named with a trailing number (`grass_0`, `grass_1`) are read as an animation.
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
- Hand-drawn recipes have no `shine`, and a liquid one-shot that is cut off is not warned about.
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
