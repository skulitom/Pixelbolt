# Pixelbolt

For a short Node example and a list of palettes and brushes, run `node bin/pixelbolt.js help craft Brushes`. For one PNG, see `node bin/pixelbolt.js help craft Still`. For one GIF, see `node bin/pixelbolt.js help craft GIF`. For a sprite sheet or animation, start with `node bin/pixelbolt.js help craft Sketch` for a runnable sprite and export. For tapered strokes see `help craft "Drawing in Node"`. Find presets with `node bin/pixelbolt.js presets --find flame --brief`. For a match use `node bin/pixelbolt.js render --preset campfire --look --gif --brief --out fire` with the requested preset and a fresh folder. Check the result against the brief.

For other artwork paths see [the pixel art skill](skills/pixelbolt-pixel-art/SKILL.md). For editable recipes see [the quick start](docs/agent-quick-start.md), then [the authoring guide](docs/agent-guide.md) and [schema.json](schema.json) as needed. [llms.txt](llms.txt) indexes the public documentation; [README.md](README.md) includes CLI and MCP setup. The instructions below apply when **contributing to the toolkit**.

This is an agent-first pixel art toolkit. Keep the core and runtime free of dependencies. Use standard Node.js APIs for the CLI, PNG/APNG encoding, ZIP and the local server. No build step is required.

## Map

Every module opens with a comment saying what it does and what must stay true. Before changing one, read that comment and its entry in [docs/modules.md](docs/modules.md), which has the longer notes: what it draws, what pins its output and what to run afterwards. Keep this map to a few words a module; a new module gets a place here, its design in its opening comment and its notes in `docs/modules.md`.

- **Bending and assembly**. `source-fields.js` (pose readers), `spine.js` (rest coordinates), `stroke.js` (stroke template), `scene-bake.js` (editable timed assembly).
- **Layer review**. `depth.js` (order, masks and visibility), `studio/layer-review.js` (inspection and rule previews).
- **Motion review**. `trace.js` (measure points), `trail-view.js` (sheet), `contact-track.js` (planted feet), `review-player.js` (shared clock), `review-files.js` (offline comparison).
- **Scene authoring**. `scene-plan.js` resolves optional rules before playback. `reactions.js` places clips, `field-routes.js` reduces burn events and `scatter.js` fills eligible terrain cells.
- **Playback and delivery**. `clip-track.js` and `clip-player.js` handle occurrences, motion and marker snapshots. `bake-events.js` records omissions and cue dispatch. `pixelbolt_paper2d.py` is an optional editor importer. `scripts/verify-paper2d.mjs`, `verify-paper2d.py` and `render-paper2d.py` test it in a new temporary project.
- **Recipes to pixels** (browser-compatible, `src/`): `raster.js` (shared pixel primitives and canvas limits), `core.js` (public entry point re-exporting `recipe.js` for validation, rasterizing and atlas packing, and `inspect.js` for contact sheets, diagnostics and comparison), `ink.js` (painted rims and width review), `temporal.js` (fractional placement and motion review), `detail.js` (display placement of painted cells), `materials.js` (media and automatic normals), `material-motion.js` (contact and wakes), `material-physics.js` (heat transfer and impact), `material-support.js` (support and runoff), `finishes.js` (object finishes and states), `pixel-faults.js` (advisory pixel measurements), `reflect.js` (a scene mirrored in water), `craft.js` (dither, cleanup, rotation, easing, seeded hashing, trigonometry), `font.js` (the pixel font), `patch.js` (targeted edits), `resize.js` (another canvas size, fewer frames), `recolor.js` (a compiled effect in another theme's colours), `share.js` (share links, recipes inside PNGs).
- **Compilers**, each from a source format to an ordinary recipe (browser-compatible): `authoring.js` (poses, autotile templates, normal passes, draft views) with `pose-geometry.js`, `motions.js` (rigs and motion templates) and `motion.js` with `cutout-review.js`, `cutout-track.js`, `walk-scan.js` and `walk-edges.js` (motion review and pixel ownership); `fx.js` with `shapes.js` (particles and spell shapes); `fluid.js` with `fluid-grid.js`, `fluid-source.js`, `fluid-solvers.js`, `fluid-heat.js`, `fluid-bodies.js`, `fluid-render.js` and `electric.js` (gases, liquids, sand, phase changes, plasma); `light.js` (the light of what shines, for both); `bodies.js` with `territory.js`, `constraints.js` and `cloth.js` (rigid bodies, territory matches, joints and ropes, cloth); `powder.js` (falling sand); `wave.js`; `crystal.js`; `autotile.js`, `terrain.js` and `slopes.js` (tile sets); `stack.js` with `headings.js` (names and timing at each heading), `stack-facets.js` and `stack-paths.js` (sprite stacks, side paint, glass, attached faces, jointed paths, moving parts and animations at every heading); `scene.js` (scenes).
- **Exports**: `export.js` and `png.js` (bundles), `ico.js`, `svg.js`, `aseprite.js`, `gif.js`, `pack-clip.js` (timing and GIFs for drawn frames), `godot.js`, `tiled.js`, `sequence.js` with `frame-rate.js` (video frames and exact timing, never video), `scene-export.js` with `tar.js` (offline scene player), `runtime.js` (the Canvas player).
- **Node side**: `actions.js` with `validate.js` (shared CLI/MCP actions), `resolve.js` (palette files, scene assets), `revisions.js`, `import.js` with `pixelize.js` (enlarged or generated pixel art to true pixels, browser-compatible) and `cutout-import.js` (PNG to movable parts), `frame-folder.js`, `pack.js` (finished frames to game files) with `pack-colors.js` (GIF palettes), `draw.js` with `draw-frame.js` (drawing and framing in Node), `write-group.js` (grouped file replacement), `looks.js` (look images that count a new animation's drafts), `check.js` (the `check` in render replies), `help.js` (help topics), `presets.js` (the shipped examples as presets), `skill.js` (`skill install`), `build.js` with `build-options.js`, `build-views.js` and `build-compare.js` (`build`: manifest outputs and frame selection).
- **Interfaces**: `bin/pixelbolt.js` (CLI), `src/mcp-stdio.js` (MCP transport and supervision), `mcp.js` with `mcp-worker.js` (one tool call at a time in a worker), `mcp-discover.js` (the 2026-07-28 handshake) and `mcp-skills.js` (the pixel art skill), `src/server.js` and `studio/` (the local studio and its labs), `playground/` (the site's playground, not in the npm package), `packaging/` (portable builds).
- **Regression checks** (`scripts/`): `verify-docs.mjs` (documented calls), `verify-failures.mjs` (files and errors), `verify-options.mjs` (accepted types), `verify-option-reference.mjs` (option agreement), `verify-recipes.mjs` with `recipe-cases.mjs` and `check-recipe-schemas.py` (generated inputs and outputs), `verify-build.mjs` with `build-cases.mjs` and `read-build-images.py` (manifest deliveries), `verify-deliveries.mjs` with `read-build-browser.mjs` (example exports and independent readers), `qa-studio.mjs` with `qa-playground.mjs` (browser recovery).
- **Output comparisons**: `scripts/compare-output.mjs` (two checkouts), `output-cases.mjs` (inputs), `output-engine.mjs` (execution), `output-result.mjs` (literal differences), `output-trust.mjs` (controls).
- **Performance checks**: `scripts/bench.mjs` (interleaved measurements), `bench-sources.mjs` (compiler sizes), `bench-operations.mjs` (exports and editing), `bench-interfaces.mjs` with `bench-process-memory.mjs` (real CLI and MCP processes and their memory), `bench-work.mjs` (admission limits) and `bench-hash.mjs` (complete results).
- **Pixel grid checks** (`scripts/`): `verify-pixel-grid.mjs` (independent enlargement checks), `pixel-catalog.mjs` (example inputs), `qa-pixel-grid.mjs` (device-pixel checks).
- **Generated, never edited by hand**: the `*.schema.json` files (`node scripts/generate-schema.js`) and `examples/` (`node scripts/generate-examples.js`, plus the `scripts/*-presets.mjs` files that write the reviewed presets). Run `node scripts/generate-preset-facts.mjs` after changing engine code, package metadata or a preset to refresh `src/preset-facts.json`. These generators share `scripts/generated-files.mjs` for read-only `--check`.

## What holds output in place

Simulated and drawn output is pinned by golden hashes in `test/goldens/<set>.json`, one set per test file. `node scripts/goldens.mjs [set | set/case ...]` runs only those tests, lists every case whose output changed and draws its frames before and after under `output/goldens/`; look at them, then `--write` updates the hashes. Never update a hash you have not looked at, and never rewrite `test/fixtures/figures-baseline.json`, the frozen pre-M0 baseline.

| After changing | Run |
|---|---|
| `shapes.js`, `fx.js` | `node scripts/goldens.mjs shapes` (and `fx`, `spell-library`) |
| `fluid.js`, `fluid-*.js`, `electric.js` | `node scripts/goldens.mjs fluid`, then the GIFs: `showcase/fluid/build.mjs` |
| `light.js` | `node scripts/goldens.mjs fluid shapes` |
| `bodies.js`, `territory.js`, `constraints.js`, `cloth.js` | `node scripts/goldens.mjs bodies`, `showcase/bodies/build.mjs` |
| `powder.js` | `node scripts/goldens.mjs powder`, `showcase/powder/build.mjs` |
| `wave.js`, `crystal.js`, `terrain.js` | `node scripts/goldens.mjs wave` (`crystal`, `terrain`); `showcase/waves/build.mjs --check`, `showcase/crystals/build.mjs` |
| `craft.js` (`turnRows`, `draftTurn`), `motions.js`, `authoring.js` | `node scripts/goldens.mjs drafts figures idle-squash` |
| `stack.js` | `node scripts/goldens.mjs stack`, then scrub Copper Rally in Studio |
| `reflect.js` | `npm run test:related -- src/reflect.js`, and look at a scene with water at its own size |
| `headings.js` | `node scripts/goldens.mjs stack` |
| `pixelize.js` | `node scripts/goldens.mjs pixelize`, then a real image-model sheet by eye (see `docs/modules.md`) |
| `font.js` glyphs | a format change: regenerate examples and every golden set, and review |
| a `.tres`, a `.tscn`, the atlas, normal passes, autotile masks, scene planes | `node scripts/verify-godot.mjs` (a real headless Godot 4) |
| a `.tsx`, a `.tmx`, the atlas, autotile masks, scene drawing | `node scripts/verify-tiled.mjs` (a real headless Tiled) |
| `studio/` or playground loading, editing, playback or history | `node scripts/qa-studio.mjs` (an installed Edge or Chrome, headless) |
| MCP negotiation, request handling, queue or worker lifecycle | `node --test test/mcp-conformance.test.js test/mcp-protocol.test.js test/mcp-discover.test.js test/mcp-features.test.js` |
| an MCP tool's description or options, an operation, a help topic or a preset | `node scripts/eval-mock.mjs` (the plugin evals' copy of the listing, and the facts in their mock's instructions; a test compares them) |
| shell walkthroughs, quick-start examples or inline help commands | `node scripts/verify-docs.mjs` (append a document path to check one page) |
| CLI or MCP options, defaults and failure handling | `node scripts/verify-options.mjs`, `node scripts/verify-option-reference.mjs` and `node scripts/verify-failures.mjs` |
| schema, compiler or recipe validation | `node scripts/verify-recipes.mjs` with Python’s `jsonschema` installed for this check |
| `packaging/`, the portable build scripts | `node scripts/build-studio.mjs`, then `node scripts/verify-studio.mjs` on the built archive |
| build inputs, manifest options or output formats | `node scripts/verify-build.mjs --engines` (Pillow, Chrome or Edge, Godot and Tiled) |
| example exports, playback metadata or atlas re-import | `node scripts/verify-deliveries.mjs` (Python with Pillow and tinycss2, plus Godot and Tiled; see `docs/modules.md`) |
| binary exports (PNG, APNG, GIF, ZIP) | also check with an independent image decoder |
| any change claiming byte-identical output | `node scripts/compare-output.mjs --old ../baseline --report comparison.jsonl` with a clean baseline checkout and a new report path |
| anything else in `src/` or `bin/` (`check.js`, `patch.js`, `presets.js`, `help.js`, the CLI) | `npm run test:related -- <the files>`, then `npm test` |

## Rules

- **The same output on every JavaScript engine.** New randomness is seeded (craft's hashing), new maths is polynomial or `+ − × ÷` and `sqrt` with craft's trigonometry, never `Math.sin`, `Math.hypot` or the like, and steps, iterations and visiting orders are fixed.
- **One copy of a helper.** `fail`, `isObject`, `sameWidth` (rows of one width), `paletteOverride` (a frame, layer, pose or motion palette read as exact hex) and `optionColor` (a colour given as an option, which may come without the `#` a shell reads as a comment) come from `core.js`; `fields`, `number`, `integer`, `boolean`, `pair` and `range` (what the source formats read values with) from `authoring.js`; `COMPILERS` (what compiles each source format) from `presets.js`; the studio pages' `$`, `toast`, `download` and `playButton` from `studio/page.js`. Import them rather than writing another.
- **Replies are shaped in one place each**: `briefCells`, `briefDiagnostics`, `briefComparison` and `errorReply` in `core.js`, `briefCheck` in `check.js`, and the CLI's one printer (`print`) and option table (`OPTIONS`) in `bin/pixelbolt.js`. A reply says a thing once, and a field that is noise beside a clean result is left out.
- **Browser-compatible modules import no Node API.** The renderer never reads files: `resolve.js` does, on the Node side.
- **New fluid, powder or body physics follows [docs/physics-model.md](docs/physics-model.md)**: looks and satisfying motion first, then one set of units, one heat scale, one solid layer, one notion of air, one step order and a matter ledger, so features written apart still agree.
- **MCP tool code keeps no state between calls** other than files on disk; only `ping` and cancellations skip the queue.
- **`skills/pixelbolt-pixel-art/SKILL.md` stays a short router.** A checklist for one kind of job goes in a section of `docs/agent-craft.md`; when the skill cites a new guide, add it to `DOCS` in `src/skill.js`.
- **Draft recovery in the studio stays in the browser**, never a server endpoint. Studio buttons mirror a CLI or MCP call.
- **Packaging adds nothing to `package.json`'s dependencies or `files`**, and its scripts only print or serve: they never edit a user's configuration. `scripts/deploy-playground.mjs` prepares a site change and never pushes.

## Checks

Run `npm test` after functional changes; while working, `npm run test:related -- <files>` is the quicker loop, and `npm run goldens` shows which pinned outputs moved. A test that starts an MCP server closes it in a teardown (`t.after`), not on its last line: a server left open by a failed assertion hangs the whole run, and CI then shows a cancelled job instead of the failure. Tests and the studio walk never assert how long something takes, since a busy CI runner would fail them with nothing broken: hold the work instead (a count such as `renderProject`'s `stats`), and give a speed target a `budget` case in `scripts/bench.mjs`, which CI reports without failing. Keep the schema, authoring reference and runtime validation aligned. Keep what an agent reads on connect small: MCP tool schemas describe a recipe and each option briefly (the server validates them, and the guide topic explains every option), `pixel_help` returns the short quick start, and longer references are its topics, read a section or a part at a time (a long new section of a guide gets `### ` parts; a test holds every heading's reply under 12 KB); a test caps both. Binary export changes should also be checked with an independent image decoder. Do not replace the text-first workflow with a UI-only drawing tool.

Never silently overwrite source recipes or generated assets. MCP renders create unique folders. The preview server must stay on loopback with an explicit asset allowlist and no arbitrary file-writing endpoints.

## Commit and push workflow

The repository owner authorizes agents working on this project to commit completed changes and push directly to `main` by default. After reviewing the diff and passing the relevant checks (including `npm test` for functional changes), commit and push without asking for routine confirmation or opening a pull request. This is the standing workflow for this small project unless the user requests a different approach.

Before committing, inspect existing uncommitted changes and preserve them. Include changes from other agents when the user has authorized combining that work; otherwise leave unrelated work untouched. Fetch before pushing and integrate upstream changes without discarding local work. Never force-push, rewrite published history, reset away changes or delete branches as part of this authorization. Report the resulting commit and push status; if pushing fails, explain the concrete blocker.
