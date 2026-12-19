# Top three · Motion MD

Package `top-three` 0.1.0 · Canvas 1080 × 1920 at 30 fps · 15 s · silent. All motion in this package is original.

## Purpose

A countdown list that builds to the best item, then asks the audience to respond. For rankings, recommendations and "my top 3" posts.

## Design

Design source: [DESIGN.md](DESIGN.md). Use its colour roles (`bg`, `fg`, `accent`, `card`), Inter 500/800 and the safe zone. Video adaptation: the rank numerals use the Numeral size, items the Headline size.

## Brand and material

Replace five text slots and four colours (see `inputs.schema.json`). No footage or audio is required.

## Story and timing

| Time (s) | Scene | Keep |
|---|---|---|
| 0–2.7 | Title, visible from frame 0, rises 70 px; exits up at 2.4 | Text on the first frame (it is the cover) |
| 2.6–11.6 | Cards #3, #2, #1, 3 s apart: card lifts 120 px with a −3° tilt that straightens (0.5 s, back.out); the numeral pops from 40%; the item text follows 0.35 s later; one progress dot lights per card | Number first, then item: the reveal order is the template |
| 11.9–15 | Call to action scales in and holds to the end | The final 2.6 s hold |
| 0–15 | Diagonal stripes drift slowly | — |

## Invariants

Title on the first frame, countdown order (3 → 2 → 1), equal 3 s spacing, number-before-item reveal, safe zone, final hold.

## Replaceable inputs

title 44, item1–3 44 each, cta 48 characters. For longer items, raise the 3 s step for all three cards together and update `data-duration`.

## Review

At phone size: each item readable twice before it exits, the numeral never covers the item, dots light in order, nothing outside the safe zone, call to action still on the last frame.
