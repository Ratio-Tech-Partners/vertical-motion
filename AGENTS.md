# Working on vertical-motion

Templates live in `templates/<name>/`, each a Motion Package 0.2 folder (see SPEC.md §4). Tools are zero-dependency Node scripts in `tools/`.

- Before anything: `npm ci && node tools/vendor.mjs` (copies the pinned GSAP and Inter into every template).
- After editing a template: `node tools/lock.mjs <name>`, then `npm test` and `npm run lint`.
- New files in a template must be added to its `motion-package.json` `files[]` by hand; `lock` only refreshes hashes.
- Composition rules: root `#main` 1080 × 1920 at 30 fps; one paused GSAP timeline registered as `window.__timelines.main`; text in `[data-slot]` elements inside `.safe`; colours as CSS variables on `#main`; local assets only; 40 px minimum font size.
- Keep the font family name "VM Inter": HyperFrames fetches Google Fonts for a family literally named "Inter", which breaks offline rendering.
- Renders need Chrome and ffmpeg; CI renders every template and preset and uploads MP4s and stills as artifacts.
