# vertical-motion — production specification

Status: v0.1 implemented in this repository (toolchain + 3 templates). The roadmap to 20 templates and a paid pack is in §9.

## 1. Problem

Anthropic's Claude Motion (code-written animation) is limited to Team and Enterprise plans. The open-source alternative, OpenMotion (20k+ stars, Apache-2.0), fills that gap, but its template library is built for landscape: of 345 templates, **2 are vertical (9:16)** and **9 ship an editable project** (count published 2026-11-23). Short-form creators, who need Reels, TikTok and Shorts, have almost nothing to start from.

vertical-motion is a library of editable 9:16 motion templates in OpenMotion's own formats, so they work in OpenMotion Studio, with any coding agent, and with the HyperFrames CLI that OpenMotion runs on.

## 2. Goals and non-goals

Goals
- G1. Every template is an **editable project** (not a reference video): one HyperFrames composition plus a Motion Package v0.2 manifest.
- G2. **Platform-safe by construction**: all text stays inside a safe zone clear of TikTok, Reels and Shorts overlays.
- G3. **Agent-friendly remixing**: named text slots with length limits and a one-command `apply` that fills them from a JSON preset, validated before writing.
- G4. **Proven by render**: CI lints with the pinned HyperFrames linter and renders every template and preset to MP4.
- G5. Fully offline: GSAP and fonts are vendored; no network requests at render time.

Non-goals (v0.1)
- Generated footage or AI avatars. These are motion-graphics templates; footage can be layered in by the user.
- Audio. Templates are silent; music is the creator's choice and licence.
- A marketplace or hosted renderer.

## 3. Formats (pinned)

- **Composition**: HyperFrames 0.9.7 (the version OpenMotion pins). Root element: `data-composition-id="main"`, `data-start="0"`, `data-duration` in seconds, `data-width="1080"`, `data-height="1920"`, `data-fps="30"`. One GSAP 3.15.0 timeline, created `paused: true`, registered as `window.__timelines.main`.
- **Package**: OpenMotion Motion Package spec 0.2 (draft). Mandatory: `motion-package.json`, `MOTION.md`, `DESIGN.md`, `LICENSE`. Every distributed file is listed in `files[]` with a SHA-256.
- **Inputs**: `inputs.schema.json` (JSON Schema 2020-12 subset: object of string properties with `maxLength`, `required`, and `pattern` for colours).

## 4. Template contract

Each template folder:

```
templates/<name>/
├── motion-package.json   manifest + hashed inventory
├── MOTION.md              story, timing table, invariants, replaceable inputs, review rules
├── DESIGN.md              tokens: colours, type scale, safe zone
├── LICENSE                Apache-2.0
├── NOTICE.md              GSAP standard licence, Inter (SIL OFL 1.1)
├── index.html             the composition
├── inputs.schema.json     slot names, limits, colour patterns
├── presets/*.json         at least two example fills
└── assets/                gsap.min.js, inter-*.woff2 (vendored by tools/vendor.mjs)
```

Composition rules (checked by `tools/check.mjs`):
1. Root attributes exactly as in §3; duration 6–30 s.
2. Every replaceable text element has `data-slot="<name>"` and lives inside the `.safe` container; every slot in the HTML is in `inputs.schema.json` and vice versa.
3. Colours come from CSS custom properties on `#main` (`--bg`, `--fg`, `--accent`), each declared in the schema with a hex `pattern`.
4. No `http://` or `https://` in any `src`, `href` or `url()`: assets are local.
5. `gsap.timeline({ paused: true })` and `window.__timelines` registration are present.
6. Text size floor: no `font-size` below 40 px (legible on a phone at feed size).

Safe zone (1080 × 1920): content box `left 72, right 168, top 230, bottom 500` px from the edges, i.e. an area of 840 × 1190 starting at (72, 230). This is the union of the overlay areas of TikTok, Instagram Reels and YouTube Shorts as of December 2026 (caption and action column on the right, captions and buttons at the bottom, header at the top), rounded outward. Re-verify per platform twice a year; the values live in one place, `tools/safe-zone.json`.

## 5. Tools (zero runtime dependencies)

- `node tools/vendor.mjs`: copies `gsap.min.js` and the Inter woff2 files from `node_modules` into every template's `assets/`, checking the files' expected SHA-256.
- `node tools/lock.mjs [template]`: rewrites `files[]` hashes; adds nothing silently (files not listed are an error).
- `node tools/check.mjs [template]`: manifest (spec 0.2 fields, kebab-case name, exact semver, roles, path portability, every listed file exists and matches its hash, no unlisted files), MOTION.md links DESIGN.md under a `## Design` heading, composition rules in §4, presets validate against the schema.
- `node tools/apply.mjs <template> <preset.json> <out-dir>`: validates the preset, copies the template, writes slot text (HTML-escaped) and colours, re-locks the copy, and refuses an existing destination. Output is a new editable project.
- `npm test`: unit tests for the tools plus `check` over every template.

## 6. CI (GitHub Actions)
1. `npm ci`, `node tools/vendor.mjs`, `npm test`.
2. `npx hyperframes lint` on every template and every applied preset (`HYPERFRAMES_TELEMETRY=0`; telemetry also disabled via CLI).
3. `npx hyperframes render -q draft` for every template and preset; upload MP4s as workflow artifacts; fail if the file is missing or empty. (Renders need Chrome and ffmpeg, which the runner provides.)

## 7. Templates v0.1

| Template | Length | Story | Slots |
|---|---|---|---|
| `hook-caption` | 12 s | Big hook line → three kinetic caption beats → call to action with handle | hook, beat1, beat2, beat3, cta, handle |
| `top-three` | 15 s | Title card → #3 → #2 → #1 countdown cards → call to action | title, item3, item2, item1, cta |
| `before-after` | 10 s | "Before" stat → wipe reveal → "After" stat → headline and call to action | headline, beforeLabel, beforeValue, afterLabel, afterValue, cta |

## 8. Licensing
- Repository and templates: Apache-2.0 (same as OpenMotion), so templates can be contributed upstream.
- GSAP 3.15.0: GSAP Standard "no charge" licence, redistributed as OpenMotion does; NOTICE links the licence.
- Inter: SIL Open Font License 1.1 via `@fontsource/inter`.

## 9. Roadmap and business
- v0.2: 10 templates (quote card, stat counter, tutorial steps, product drop, news flash, testimonial, poll, timeline). Contribute 2 upstream to OpenMotion's library as a credibility play.
- v0.3: 20 templates; a **Pro pack** (paid, same format, commercial support and brand-kit setup) sold separately; the free core stays Apache-2.0.
- Each release: refresh the safe zone, re-render previews, post the before/after renders as the launch content.
