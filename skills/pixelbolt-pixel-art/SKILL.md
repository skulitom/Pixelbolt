---
name: pixelbolt-pixel-art
description: Draw and animate pixel art, pack PNGs, export game assets or edit recipes. Pixelbolt can redraw a logo or icon as pixel art.
---

# Pixelbolt pixel art

Pixelbolt lives at the project root two directories above this skill's directory. Run its CLI with Node.js (20 or newer) as `node bin/pixelbolt.js <command>`, or use its MCP tools if configured.

In a copy of this file alone, as `npx skills add skulitom/Pixelbolt` installs it, use `npx -y pixelbolt@latest <command>` and https://raw.githubusercontent.com/skulitom/Pixelbolt/main/. That copy comes from Pixelbolt's main branch and may lead npm. Check `<command> --help`. Skip this paragraph where `bin/pixelbolt.js` is two directories above this file.

In the portable Pixelbolt Studio build, use `.\pixelbolt` or `./pixelbolt`.

## Original art with a shell

At 1× carve gaps in the silhouette, exaggerate the face, group shadows and reserve peak contrast for the focal point. Change the whole pose, lag cloth and ears, hold the hit. Check the last-to-first step.

Run `node draw.mjs` at the Pixelbolt checkout root or in a project with Pixelbolt installed. Get PNGs, sheet, atlas, Godot files and GIFs.

```js
import { sprite } from 'pixelbolt/draw'
const r = await sprite('game','hero',32,32,{idle:[120,100]},({ink,layer,oval,stamp},i,key)=>{
  ink('krh','22182e eb6353 ffdea0')
  layer(0,i,'k',()=>{ // dx,dy,outline (bands inside out) or null
    oval(['k','r','h'],16,15,9,7) // shadow,mid,light or one colour
    stamp(14,13,'kk.kk kk.kk')
  })
},{look:true,margin:1}) // allow a shared shift to clear the edges
console.log(r.notes??[])
```

`i` starts at 0. Use milliseconds, one number for a still or `{ms:[80,120],loop:false}` for one play. Also `dot(c,x,y)`, `box(c,x,y,w,h)`, `poly(c,...xy)`, `line(c,width,...xy)` (or widths per point), `mirror(15.5,drawLeft)` (axis between columns), `glow(c,x,y,radius,strength)`. GIF drops alpha below half. Try `dither:true` for glows.

Or save same-size PNGs (`run_00.png`, `run_01.png`, `run_02.png`) and use `pack <folder> --out game --brief --look` with `--timing '{"run":[80,60,120]}'` or `--fps 12`, optionally `--gif-scale 4`. Use fresh destinations. Review playback, redraw the three weakest parts and deliver script, files and warnings.

## Presets

`presets --find <word> --brief`, then `render --preset campfire --out game --look --gif --brief`. A preset is a first draft. Tune what differs from the request. A named preset as shipped needs one look.

`presets <name>` shows the source. `compile --preset <name> --out <recipe.json>` makes a recipe. Try `--recolor frost`, `--size 32x32` or `--frames 8` down to 8 frames (an even step when 8 divides a loop's frames).

## Recipes and MCP

`help quickstart` covers recipes, `help craft "Recipe starters"` examples and imports. Over MCP call `pixel_help` with `topic` and `name`, then send `project` once and reuse `revision`. Check `look.png` against the brief, fix the worst difference and look again, at least twice for a tuned preset and four drafts for a still.

1. `node bin/pixelbolt.js validate <recipe>`. Fix the first structural error or up to ten operation errors.
2. `node bin/pixelbolt.js inspect <recipe> --out <frames.png> --native --diagnostics`. `--region` zooms by itself for a small region of a few frames, otherwise use `--scale 4`.
3. `node bin/pixelbolt.js render <recipe> --out <directory> --look --expect '{"width":24,"height":24,"frames":6}'` with requested values. `node bin/pixelbolt.js gif <recipe> --out <new.gif>`. Read `check` and `notes`. Deliver recipe and files.

### A new animation

For a new recipe animation, including UI, status icons, pickups, props, weather and effects, read `help craft "New effects"`. This includes repurposed presets. Packed drawings, character poses, tiles, stills, moving details of a picture and presets that already cover the request are exempt.

1. After every draft run `node bin/pixelbolt.js inspect <recipe> --beside shipped --out <look.png>` or `pixel_inspect` with `beside: ["shipped"]`. Look at the rows together.
2. Follow any `weak` advice first.
3. Record the weakest part in one sentence and what a stranger would call the subject in three words. Fix that weakness and any mismatch next.
4. Make eight drafts or more, each with its own recipe and look image. The look counts those images. Until the eighth it names frames to enlarge. An earlier or unseen draft fails `--expect`.
5. Deliver only once the look has no `weak` line, the row holds up beside the others and the brief is met. Keep game overlays clear of unrequested scenery. Include those sentences and words and any remaining weakness.

`help craft` lists the checklists, including `Drawing tools` and `Drawing freely`.
