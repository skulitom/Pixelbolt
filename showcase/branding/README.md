# Icons, favicons and README art from one manifest

![An animated banner: a lightning-bolt app icon beside the words my-project](docs/banner.gif)

A project usually wants a favicon, app icons, a share image and something at the top of its README. This folder makes
all of them from three small recipes and one palette, with one command:

```sh
npx -y pixelbolt@0.23.0 build
```

[`pixelbolt.build.json`](pixelbolt.build.json) lists what each recipe makes. `pixelbolt build` renders only what
changed, writes only files whose bytes differ, and never replaces a file you changed by hand
([Build every asset from a manifest](../../docs/game-integration.md#build-every-asset-from-a-manifest)).

| Output | Size | Made from |
| --- | --- | --- |
| [public/favicon-32.png](public/favicon-32.png) | 32 × 32 | `app-icon.pixel.json`, frame `icon`, scale 1 |
| [public/icon-192.png](public/icon-192.png) | 192 × 192 | frame `icon`, scale 6 |
| [public/icon-512.png](public/icon-512.png) | 512 × 512 | frame `icon`, scale 16 |
| [public/maskable-192.png](public/maskable-192.png) | 192 × 192 | frame `maskable`, scale 6 |
| [public/maskable-512.png](public/maskable-512.png) | 512 × 512 | frame `maskable`, scale 16 |
| [public/share-card.png](public/share-card.png) | 1200 × 630 | `share-card.pixel.json`, scale 6 |
| [docs/banner.gif](docs/banner.gif) | 704 × 160 | `banner.pixel.json`, animation `shine`, scale 4 |

<p>
  <img src="public/icon-192.png" width="96" height="96" alt="The app icon: a yellow lightning bolt on a dark blue rounded tile">
  <img src="public/maskable-192.png" width="96" height="96" alt="The maskable icon: the same bolt on a full dark blue square">
</p>

![The share card: the icon, the title my-project and a tagline on a dark blue background](public/share-card.png)

## Why these sizes

A scale is a whole number from 1 to 16, so the sizes come from the canvas:

- The icon is 32 pixels square: scale 1 is the 32-pixel favicon, 6 gives 192 and 16 gives 512.
- The share card is 200 × 105 at scale 6, exactly 1200 × 630.
- The banner is 176 × 40 at scale 4.

Every pixel of the art stays a sharp square at each size.

The `maskable` frame is for platforms that crop app icons to a circle or another shape, such as Android. It fills
the whole square and keeps the bolt inside the centre circle with a radius of 40% of the icon's width, the maskable
safe zone ([web.dev](https://web.dev/articles/maskable-icon),
[Web Application Manifest](https://www.w3.org/TR/appmanifest/)).

## One command for each output

Without the manifest, each output comes from one command. Each writes the same bytes as `pixelbolt build`:

| Output | Command | The file it writes |
| --- | --- | --- |
| favicon-32.png | `npx -y pixelbolt@0.23.0 render app-icon.pixel.json --out icon-x1` | `icon-x1/frames/icon.png` |
| icon-192.png, maskable-192.png | `npx -y pixelbolt@0.23.0 render app-icon.pixel.json --out icon-x6 --scale 6` | `icon-x6/frames/icon.png`, `icon-x6/frames/maskable.png` |
| icon-512.png, maskable-512.png | `npx -y pixelbolt@0.23.0 render app-icon.pixel.json --out icon-x16 --scale 16` | `icon-x16/frames/icon.png`, `icon-x16/frames/maskable.png` |
| share-card.png | `npx -y pixelbolt@0.23.0 render share-card.pixel.json --out card --scale 6` | `card/frames/card.png` |
| banner.gif | `npx -y pixelbolt@0.23.0 gif banner.pixel.json --out banner.gif --scale 4` | `banner.gif` |

`render` writes a whole export folder (a sheet, an atlas, the recipe, a preview page and one PNG per frame); the
table names the frame PNG that is the output.

## Make it yours

1. Copy this folder (`showcase/branding` in the Pixelbolt repository) into your repository, for example as
   `branding/`.
2. Change the colours in [`palette.json`](palette.json). All three recipes use it, so one edit recolours every
   output. Each colour has a one-letter name, because the icon is drawn with those letters: `E` edge, `T` tile,
   `L` tile light, `D` tile dark, `Y` bolt, `W` bolt light, `O` bolt shade, `N` background, `B` band, `I` title,
   `S` tagline.
3. Change `my-project` and `Your tagline here` in the `text` operations of
   [`share-card.pixel.json`](share-card.pixel.json) and [`banner.pixel.json`](banner.pixel.json). The font is about
   6 pixels a letter at scale 1, so the title holds about 10 letters at scale 2. For a longer name, set the title's
   `scale` to 1 or shorten it; `npx -y pixelbolt@0.23.0 validate share-card.pixel.json` lists anything drawn past the
   canvas under `clipping`, which `build` does not report.
4. To draw another icon, edit the two symbols in [`app-icon.pixel.json`](app-icon.pixel.json): `tile` (28 × 28) and
   `bolt` (10 × 22), one letter a pixel and `.` for none. Each frame `stamp`s them at a position. The card and the
   banner hold the same two symbols and stamp them too (the card at scale 2), so paste an edited symbol into both.
5. Run `npx -y pixelbolt@0.23.0 build`, then commit the recipes, `pixelbolt.build.json`, the outputs and
   `pixelbolt.build.lock.json` (the record of what the build wrote).

To fail CI when an output is out of date, run `npx -y pixelbolt@0.23.0 build --check`. To pin the version the art
was made with, add `"pixelbolt": "0.23.0"` to `pixelbolt.build.json`.

## Use them

In your site's `<head>`:

```html
<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32.png">
<link rel="manifest" href="/site.webmanifest">
<meta property="og:image" content="https://example.com/share-card.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
```

`og:image:width` and `og:image:height` are the [Open Graph](https://ogp.me/) image size properties. In
`site.webmanifest`:

```json
{
  "name": "my-project",
  "icons": [
    { "src": "/icon-192.png", "sizes": "192x192", "type": "image/png" },
    { "src": "/icon-512.png", "sizes": "512x512", "type": "image/png" },
    { "src": "/maskable-192.png", "sizes": "192x192", "type": "image/png", "purpose": "maskable" },
    { "src": "/maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable" }
  ]
}
```

At the top of your README: `![my-project](docs/banner.gif)`.

For a GitHub repository's own social preview (Settings, Social preview), GitHub asks for a PNG, JPG or GIF under 1 MB
and recommends 1280 × 640 pixels
([GitHub Docs](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/customizing-your-repositorys-social-media-preview)).
A card canvas of 160 × 80 at scale 8 gives that size.
