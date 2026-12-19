<h1 align="center">vertical-motion</h1>

<p align="center"><strong>Editable 9:16 motion templates for Reels, TikTok and Shorts.</strong><br>
For OpenMotion, HyperFrames and any coding agent. Every text stays clear of the platform buttons.</p>

<p align="center">
  <a href="https://github.com/Ratio-Tech-Partners/vertical-motion/actions/workflows/ci.yml"><img src="https://github.com/Ratio-Tech-Partners/vertical-motion/actions/workflows/ci.yml/badge.svg" alt="CI: lint and render"></a>
  <img src="https://img.shields.io/badge/format-Motion%20Package%200.2-2ea043" alt="Motion Package 0.2">
  <img src="https://img.shields.io/badge/license-Apache--2.0-2ea043" alt="Apache-2.0">
</p>

<p align="center"><a href="https://vertical-motion.zi1cc5.easypanel.host"><b>See the templates playing live →</b></a></p>

Claude Motion is Team and Enterprise only. OpenMotion is the open-source answer, but nearly all of its 345 templates are landscape, and only 9 ship an editable project. vertical-motion is the missing vertical shelf: **real, editable projects** in OpenMotion's own formats, rendered and linted in CI on every commit.

| Template | Length | What it's for |
|---|---|---|
| `hook-caption` | 12 s | One hook line, three evenly timed points, a call to action that holds for the loop |
| `top-three` | 15 s | Countdown #3 → #2 → #1, number first then item, then "comment below" |
| `before-after` | 10 s | One number before, a covered wipe, the result, a call to action |

## Use it

**With a coding agent (Claude Code, Codex, OpenCode, OpenMotion):** point it at a template folder and ask for your version. Each folder has `MOTION.md` (story, timing, what to keep) and `inputs.schema.json` (slots and limits), so the agent knows what it may change.

**From the command line:**

```bash
git clone https://github.com/Ratio-Tech-Partners/vertical-motion && cd vertical-motion
npm ci
cp templates/hook-caption/presets/fitness.json my.json   # edit the text and colours
node tools/apply.mjs hook-caption my.json out/my-video    # validates limits, writes an editable project
npx hyperframes render out/my-video -o my-video.mp4
```

`apply` refuses copy that's too long for its slot, so nothing overflows. To fit more words, change the timing in the project, not the font size (see each `MOTION.md`).

> **Coming soon:** an npm package, 20 templates and a Pro pack. Until then, clone the repository as above.

## Website and Studio

`site/` is the project website: the landing page plays every template live in the browser, and the Studio at `/dashboard` (unlocked with `DASHBOARD_PIN`) fills a template from a form, previews it, and downloads an editable project as a ZIP. Run it with `DASHBOARD_PIN=… npm run site`, or `docker build -t vertical-motion-site .`.

## What every template guarantees

- **Safe zone:** all text inside an 840 × 1190 box at (72, 230), clear of TikTok, Reels and Shorts overlays.
- **Readable:** nothing smaller than 40 px; a final hold of at least 2 s so the loop lands on readable text.
- **Offline:** GSAP and Inter are bundled; no network requests when rendering.
- **Proven:** CI runs the HyperFrames 0.9.7 linter and renders every template and preset to a 1080 × 1920 MP4.
- **Portable:** each folder is a Motion Package 0.2 with a hashed file inventory (`node tools/check.mjs`).

## Contribute a template

Copy a template folder, change the composition, write its `MOTION.md` and two presets, then `node tools/lock.mjs <name> && npm test`. The checker explains anything that's off. See [SPEC.md](SPEC.md) for the full contract.

Licences: templates and tools Apache-2.0; GSAP under its standard no-charge licence; Inter under the SIL OFL 1.1. Not affiliated with Anthropic, OpenMotion or HeyGen.

© Ratio Tech Partners
