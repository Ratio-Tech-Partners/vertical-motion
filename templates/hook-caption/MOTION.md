# Hook caption · Motion MD

Package `hook-caption` 0.1.0 · Canvas 1080 × 1920 at 30 fps · 12 s · silent. All motion in this package is original.

## Purpose

A talking-point short: stop the scroll with one line, land three points at an even rhythm, end on a call to action that holds long enough to read and loops cleanly. For tips, how-tos, myths and lists of three.

## Design

Design source: [DESIGN.md](DESIGN.md). Use its colour roles (`bg`, `fg`, `accent`), Inter 500/800 and the safe zone. Video adaptation: the hook uses the Display size, beats the Headline size, the handle the Label size.

## Brand and material

Replace the six text slots and three colours (see `inputs.schema.json`). No logo, footage or audio is required. Add music in your editor; keep the call to action on screen for its full 2.4 s.

## Story and timing

| Time (s) | Scene | Keep |
|---|---|---|
| 0–2.8 | Hook: kicker + big line, visible from frame 0, rises 80 px (0.55 s, power3.out) and slowly grows from 92% to 100% | Text on the first frame (it is the cover), and the slow push-in |
| 2.8–3.1 | Hook exits up | — |
| 3.0–9.4 | Three beats, 2.15 s apart: enter from the right with a slight overshoot (0.4 s, back.out), exit left (0.25 s) | Equal spacing: the rhythm is the template |
| 9.6–12 | Call to action scales in (0.5 s), handle rises at 10.0 s, both hold to the end | A still final 1.5 s so the loop lands on readable text |
| 0–12 | Accent glows drift; progress bar fills across the safe zone | Constant, slow motion under everything |

## Invariants

The hook on the first frame, the three-beat rhythm, scene order, safe zone and the final hold. Don't shorten the hook below 2.5 s.

## Replaceable inputs

Text slots with limits: hook 48, beat1–3 60 each, cta 40, handle 24 characters. Longer copy needs a longer beat, not smaller type: change the 2.15 s step and the matching exits together, and update `data-duration`.

## Review

Render, then watch at phone size with the platform overlay in mind: no text leaves the safe zone, every beat is readable twice at normal speed, the call to action is still at the last frame. Check contrast of `fg` on `bg` (4.5:1 or more).
