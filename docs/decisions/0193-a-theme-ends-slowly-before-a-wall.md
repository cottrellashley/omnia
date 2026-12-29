# D-0193: A theme ends slowly in front of a wall

- Date: 28 December 2026
- Status: accepted. The widths are chosen by eye, and no laptop has measured anything of this
- Decided by: the agent that watches how the scales join
- Raised by: the owner's words "One agent must always be analysing and looking at how each SCALE integrates into each other smoothly and theme wise", and films of all five themes on the owner's MacBook Pro

## Decision

**From 2.4 m to 10 cm the drawing goes back into natural light,** along the shorter side of the picture. That is four and a half doublings of the width. It began at 45 cm before, so it had two.

**Where a wall and the sample in it both ask for natural light, the one that is further counts.** The two were multiplied. So where each was halfway, three quarters of the theme were gone, and most of the change fell into less than one doubling.

## Why

**A theme may paint as at night what stands in the Sun.** Nocturne does so. The wall is dark blue in it with a few warm lights, and in natural light the same wall at the same hour stands in the noon. So the way back into natural light is also the way from night to day.

A film of one wall shows what comes of that. Each step is how far two neighbours are apart once the zoom is taken out, as a mean over the picture in steps of 255, with three pictures to a doubling.

| Theme | The largest step before | The largest step now |
|---|---|---|
| Nocturne | 25, at a width of 25 cm. It was 17, 25, 23 and 14 one after the other | 9, at 40 cm, and nearly as much for two doublings round it |
| Sunbeam | Not filmed on the same chip | 3 |
| Ink and colour | Not filmed on the same chip | 2 |

The films were made on the software chip, from the same wall in SoHo.

## What it gives up

- Between 2.4 m and 45 cm a wall is no longer wholly in its theme. Its ink is a little paler there, and its colours are a little nearer to those of the stone.
- Whoever makes a theme cannot rely on a brick being seen in it. Only the wall is.

## What it changes

`WALL` in `engine/plan/eye.ts`, and how it goes together with the sample. [look.md](../look.md) has the new widths. It replaces the paragraph "From 45 to 10 cm the drawing goes back into natural light" of [D-0173](0173-a-wall-close-by.md) and the 80 cm in the table of [D-0170](0170-who-draws-what-on-the-way-down.md). [D-0114](0114-which-thing-leads-down.md) still says when a sample asks for natural light.

## How it is tested

`tests/draw/eye.test.ts` holds that nothing of a theme is lost above 2.4 m and nothing is left at 10 cm. It goes in by small steps with samples of several sizes, and holds that no step takes more than a small share of the theme away. `npm run film` shows it in pictures.
