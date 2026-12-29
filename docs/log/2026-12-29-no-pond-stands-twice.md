# No pond stands twice in a picture

29 December 2026. A piece of [change 0020](../changes/0020-the-near-ground-drawn.md), for R64.

**From high up, natural ground showed the same spot twice.** Its pattern came again after 6,144 m, and a wide picture takes in up to 14 km. So over New York in 23,000 BC the same melt lakes lay on the left and once more on the right.

**Whatever is wider than about 300 m comes again only after 98,304 m now.** Each page of a cover already told that wider place, and no look read it. Now the largest hills, ridges, dunes and floes of all fifteen grounds do. The small shapes still come again after 6,144 m. They lie among other wide ones there, so no eye finds them again.

**The water between ice floes keeps its colour.** On the way from 30 m to 15 m it turned lighter at once, by up to 17 of 255 steps, because the ice that the waves have ground came in from nothing. Now that ice makes the water paler before anybody sees its pieces. At the five places that were tried, no halving of the view changes the colour by more than 7 steps.

**The list has the true colours.** Until the shader of a look is built, its ground has one colour, from the list in `kit/looks/grounds.ts`. Some of these were off by up to 15 steps. Each is the mean of 64 places now, and the test allows 6 steps instead of 16.

**What was proved.** `tests/kit/wilds.chip.test.ts` holds each ground to two more rules. It goes on from page to page without a seam, also where the wide pattern closes. And two places that lie one square of the small pattern apart look unlike from high up: 1.00 stood for the same picture before, and now all stay below 0.6. New York in 23,000 BC was drawn again in the engine from 8,000 m down to 3,000 m, and each lake is there once.

**What it costs.** Between 8 and 62 beats more for each pixel, by the estimate in the note. So a whole picture takes up to 0.3 ms longer on the slower measure laptop. That is estimated, and nobody has measured it.

Decision note: [0228](../decisions/0228-natural-ground-is-laid-out-of-prints.md).
