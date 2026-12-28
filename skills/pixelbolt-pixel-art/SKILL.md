---
name: pixelbolt-pixel-art
description: Create, animate, repair and export pixel art. Draw sprites, icons, tiles, scenes and game effects, pack PNG frames into sheets, atlases, GIFs and Godot files, or edit Pixelbolt recipes. Can import enlarged pixel art and can redraw a logo or icon as pixel art. Use other tools for vector output, photographs and image generation.
---

# Pixelbolt pixel art

Pixelbolt lives at the project root two directories above this skill's directory. Run its CLI with Node.js (20 or newer) as `node bin/pixelbolt.js <command>`, or use its MCP tools if configured.

In a copy of this file alone, as `npx skills add skulitom/Pixelbolt` installs it, run `npx -y pixelbolt@latest <command>` instead and read files under https://raw.githubusercontent.com/skulitom/Pixelbolt/main/. That copy comes from Pixelbolt's main branch and may lead npm. Check unfamiliar options with `<command> --help`. Skip this paragraph where `bin/pixelbolt.js` is two directories above this file.

In the portable Pixelbolt Studio build, use `.\pixelbolt` on Windows or `./pixelbolt` elsewhere.

## Original art with a shell

Draw in your own code. In a checkout or local npm install, `help craft "Drawing in Node"` gives a short script with stamps, outlined layers, shaded shapes, glow and export in one call. Otherwise use Pillow and pack as below. Start here for characters, props, icons, scenes and new effects. Use the preset or recipe paths below only when they fit.

- Design for 1×. Give the silhouette a distinctive asymmetry and leave gaps between limbs. Make the face or defining feature large enough to read. Group shadow and light into connected shapes under one light, darken far limbs, save the sharpest contrast for the focal point. In a scene, show someone doing something.
- Pose the whole body at contact, compression, push and flight. Let cloth and ears follow a beat late. Space poses unevenly, hold the hit, check the last-to-first step. For a transparent GIF use solid colour bands for glows. GIF rounds times to 10 ms with a 20 ms minimum.
- Save same-size native PNGs in a fresh folder (`run_00.png`, `run_01.png` for motion, unnumbered names for stills). Run `node bin/pixelbolt.js pack <folder> --out game --name hero --look` for the sheet, atlas, frames, Godot files and GIFs. Add `--timing '{"run":[80,60,110]}'` for three poses or `--fps 12`, and `--gif-scale 4` for a larger GIF.
- Compare the sheet and playback with the brief. For a finished piece redraw the three weakest parts and keep the better version. See `help craft "Drawing freely"` for technique. Deliver the script and packed files, noting timing and any export warnings.

## Ready-made effect

Find a match with `presets --find <word>`. Try `render --preset campfire --out game --look --gif --frames 8` for game files or `gif --preset campfire --out fire.gif --sheet check.png` for a GIF and review image. Look at the image. A preset is a first draft. Tune what differs from the request. A named preset as shipped needs one look.

Use `presets <name>` to read the source or `compile --preset <name> --out <recipe.json>` for a recipe. Preset render, compile and gif take `--recolor frost`, `--size 32x32` (crop or pad) and `--frames 8` down to 8 frames (an even step when 8 divides a loop's frames).

## Editable recipes and MCP

Read `help quickstart` for recipes, `help guide <word>` for fields. Over MCP use `pixel_help` with `topic` and `name`. Send `project` once, then the returned `revision`.

- Start with `examples/tiny-dungeon.json` or `examples/rpg-interface.json` for stills. For poses use `help craft "Characters"` and `examples/hero.poses.json`, `examples/knight.poses.json`, `examples/fox.poses.json` or `examples/slime-idle.poses.json`. Compile sources first.
- Use `import` for a PNG, `--pixelize` for enlarged art, `help guide cutout` for a supplied character. For maps and scenes see `examples/meadow.autotile.json`, `examples/iso-tiles.json`, `examples/iso-glade.scene.json` and `examples/forest-spirit-lit.scene.json`. For walks see `docs/animate-your-sprite.md`.
- Run `node bin/pixelbolt.js validate <recipe>`. Fix the first structural error or up to ten broken operations. Look at `node bin/pixelbolt.js inspect <recipe> --out <frames.png> --native --diagnostics`. `--region x,y,w,h` zooms by itself for a small region of a few frames, otherwise use `--scale 4`. Use `patch <recipe> --changes <changes.json> --out <new.json>` for edits.
- Run `node bin/pixelbolt.js render <recipe> --out <directory> --look --expect '{"width":24,"height":24,"frames":6}'` with the requested values. Add `--gif` or run `node bin/pixelbolt.js gif <recipe> --out <new.gif>`. Check `look.png` against the brief, fix the worst difference and look again, at least twice for a tuned preset and four drafts for a still. Read `check` and `notes`. Deliver the recipe, sheet, atlas and requested files. Always use fresh destinations.

### A new animation

For a new recipe animation, including UI, status icons, pickups, props, weather and effects, read `help craft "New effects"`. This includes repurposed presets. Packed drawings, character poses, tiles, stills, moving details of a picture and presets that already cover the request are exempt.

1. After every draft run `node bin/pixelbolt.js inspect <recipe> --beside shipped --out <look.png>` or `pixel_inspect` with `beside: ["shipped"]`. Look at the rows together.
2. Follow any `weak` advice first.
3. Record the weakest part in one sentence and what a stranger would call the subject in three words. Fix that weakness and any mismatch next.
4. Make eight drafts or more, each with its own recipe and look image. The look counts those images. Until the eighth it names frames to enlarge. An earlier or unseen draft fails `--expect`.
5. Deliver only once the look has no `weak` line, the row holds up beside the others and the brief is met. Keep game overlays clear of unrequested scenery. Include those sentences and words and any remaining weakness.

`help craft "<section>"`: one short checklist. Sections: `Rules`, `Drawing freely`, `Drawing in Node`, `Drawing by hand`, `Pixel faults`, `Characters`, `Organic motion`, `Colour variants`, `Effects`, `New effects`, `Effect parts`, `Tiles and scenes`, `Isometric`, `Lit sprites`, `Exports and delivery`, `MCP`, `Limits`.
