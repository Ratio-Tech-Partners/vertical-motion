# Before / after · Motion MD

Package `before-after` 0.1.0 · Canvas 1080 × 1920 at 30 fps · 10 s · silent. All motion in this package is original.

## Purpose

A one-number transformation: show where it started, wipe to the result, ask for the follow. For results posts, case studies, savings and fitness progress.

## Design

Design source: [DESIGN.md](DESIGN.md). Use its colour roles (`bg`, `fg`, `accent`, `muted`), Inter 500/800 and the safe zone. Video adaptation: values use the Numeral size; on the accent panel, text uses `bg` for contrast.

## Brand and material

Replace six text slots and four colours (see `inputs.schema.json`). Numbers must be real: don't invent results.

## Story and timing

| Time (s) | Scene | Keep |
|---|---|---|
| 0–0.5 | Headline, visible from frame 0, rises in and stays for the whole film | Text on the first frame (it is the cover) |
| 0–3.0 | "Before" panel, visible from frame 0, settles from 94% to full size (anchored left, so it never leaves the safe zone); its value slowly grows from 85% | The 3 s dwell on the starting number |
| 3.0–3.45 | A `fg`-coloured wipe grows across the panel | The wipe direction (left to right) |
| 3.45–3.9 | The panel swaps to "after" under the wipe; the wipe exits right | The swap happens while covered |
| 3.6–4.2 | The result pops (back.out); the arrow drops in at 4.1 | — |
| 7.2–10 | Call to action rises in and holds to the end | The final 2.3 s hold |

## Invariants

Headline and starting number on the first frame; one number in, one number out; the covered swap; safe zone; final hold.

## Replaceable inputs

headline 52, labels 22, values 8, cta 44 characters. Values are set at 168 px: keep them to about 6 characters ("12 min", "$62", "4.6%").

## Review

At phone size: both numbers readable for at least 2 s, the swap never shows both panels at once, the arrow doesn't overlap the call to action, `bg` on `accent` contrast at 4.5:1 or more.
