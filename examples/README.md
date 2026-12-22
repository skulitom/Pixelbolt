# Examples

These files are starting points, not a library to pick from. For an effect, character or tile you have in mind, make a recipe of your own, even when nothing below looks like it:

```sh
# 1. Read how an effect is built (or "Characters", or "Tiles and scenes")
npx -y pixelbolt@latest help craft "New effects"
# 2. Find pieces to copy, by a word for one thing in it: dust, bolt, glow (character and tile work too)
npx -y pixelbolt@latest presets --find dust
# 3. Save a file that has one, change it (its "name" too), and compile it to a recipe
npx -y pixelbolt@latest presets dust-puff --out my-effect.fx.json
npx -y pixelbolt@latest compile my-effect.fx.json --out my-effect.json
# 4. Look at the draft above two shipped effects, then change it again, under new file names
npx -y pixelbolt@latest inspect my-effect.json --beside shipped --out look-1.png
# 5. Write the sprite sheet
npx -y pixelbolt@latest render my-effect.json --out my-effect
```

For a character or tile, leave out `--beside shipped`; a finished recipe such as `iso-tiles` needs no `compile`. In a clone, run `node bin/pixelbolt.js` from the top folder instead of `npx -y pixelbolt@latest`: files newer than the last release are only there.

## What is here

| Files | What they hold |
| --- | --- |
| `*.fx.json` | Particle effects and spell shapes, listed below |
| `*.fluid.json` | Simulated fire, smoke, liquids, ice, sand and lightning |
| `*.bodies.json` | Things that bounce, topple and break; ropes and cloth |
| `*.powder.json` | Falling-sand scenes: fire, lava, rain, a blast |
| `*.wave.json`, `*.crystal.json` | Looping wave patterns; crystals and snowflakes that grow |
| `*.poses.json`, `*.sculpt.json` | Characters, animals and props that move; large shaded creatures |
| `*.stack.json` | Props, buildings, vehicles and a villager, drawn from every side |
| `*.autotile.json`, `*.scene.json` | Terrain tile sets; scenes that place other files |
| The rest | Finished recipes (a coin, a windmill, isometric tiles, things to hold), a normal map source, art briefs, and the files of two guides (`fix-one-frame/`, `sprite-walk.png`). `quality/` is an archived study: don't start from it |

## The effects

Look here for a piece to copy, not for a finished match. One frame of each animation named below, at twice its size:

![Every *.fx.json effect with its name, one frame of each animation, in the same groups as the lists below: spell sets, hits and blasts, magic and status, water, lava and places, screen parts and particles](https://raw.githubusercontent.com/skulitom/Pixelbolt/main/docs/images/fx-examples.png)

Those marked *loop* repeat; the others play once. The grey figure in three of them is a stand-in: their `-back` and `-front` animations leave it out.

### Spell sets

| | `projectile` (*loop*, eight directions) | `impact` | `area`, on the ground | `buff`, round a character (*loop*) |
| --- | --- | --- | --- | --- |
| `fire-spells` | fireball | burst, then smoke | ring of tall flames | low ring of flames |
| `ice-spells` | ice shard | ice star, then splinters | ice spikes | small spikes, snowflakes |
| `lightning-spells` | crackling ball | star of small bolts | four strikes, one by one | short arcs over a ring |
| `water-spells` | long drop | splash opening to a ring | fountain in a pool | ring of water, bubbles |
| `poison-spells` | blob of slime | splat, then gas | pool under gas clouds | puddle, rising bubbles |
| `holy-spells` | gold star with a tail | flash, then a widening ring | rune circle, pillar of light | rune circle, halo |
| `shadow-spells` | dark orb, bright edge | ring whirling into smoke | tentacles from a dark pool | tentacles swaying |

### Hits and blasts

- `slash-hit`: a blue crescent slash with an orange burst at its end
- `swing-trail`: a small sword swung down, a blue smear behind its tip
- `ground-slam`: cracks along the ground, rocks thrown up, dust rolling out both ways
- `dust-puff`: two puffs of dust moving apart along the ground
- `fireball`: a fireball in eight directions (*loop*)
- `meteor`: a fireball falling aslant with a trail of smoke, then a ring where it lands
- `fire-explosion`: a fireball inside a flat shockwave, then smoke
- `fluid-blast`: a star flash, then a simulated fireball that cools to smoke
- `lightning-strike`: a forked bolt from above, a flash and a scorch mark
- `ice-shatter`: a block of ice that cracks and bursts into shards

### Magic and status

- `healing-circle`: a green rune circle that draws itself, then a pillar of light
- `level-up`: a gold column of light behind a character, then rising stars and arrows
- `teleport-in`: rings closing on a thin blue beam, which widens, flashes and bursts
- `frost-nova`: frost spreading over the ground, then a ring of ice spikes
- `regen-aura`: green plus signs rising from a glow on the ground (*loop*)
- `hero-magic`: a hero who breaks up into pixels (`teleport`) or stands in blue flame (`aura`, *loop*)
- `shield`: a blue bubble (*loop*)
- `stun-stars`: three gold stars circling on a flat ring, to put over a head (*loop*)
- `vortex`: an upright purple portal with sparks swirling round it (*loop*)

### Water, lava and places

- `forest-waterfall`: a waterfall between mossy rocks (*loop*)
- `water`: five water shapes: `geyser`, `whip`, `ring`, `dome` and a rolling `curl`
- `rain-splash`: raindrops landing in a puddle (*loop*)
- `toxic-pool`: a bubbling green pool with wisps of vapour (*loop*)
- `lava-bubble`: a lava bubble that swells, bursts and throws drops
- `electric-arc`: arcs jumping between two metal prongs (*loop*)
- `ice-crystal`: a cluster of ice crystals that brightens and dims (*loop*)
- `stone-portal`: a purple portal that lights its stone arch (*loop*)

### Screen parts and particles

- `dials`: a square `cooldown` that clears and flashes, and loops of a `gauge`, a `radar`, a `fan` and a `spotlight`
- `coin-sparkle`: a gold flash, a ring and twinkles that scatter
- `effects`: small `sparks`, `embers` (*loop*), `dust`, `leaves` and flying chips (`shatter`)
