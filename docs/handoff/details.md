# Handoff: hunting for details

For whoever goes on looking through Omnia for what is wrong, missing or dull. As of 29 December 2026.

## What this work is

The owner asked for somebody who goes over Omnia the way a devoted fan goes over GTA 6: travel at all scales and dates, find what is wrong or dull, and get it mended. The owner's own first two finds were that the sea was not white in the ice ages, and that a zoom into that ice showed nothing worth seeing.

## What works

| What | Where |
|---|---|
| The sea freezes with the land in the ice ages, with floes at its edge | Pull request 205. `content/cosmos/frozen-sea.json`, `water_at_its_date` in `engine/stages/surface/dated.wgsl` |
| Great ice has blue crevasses from some 40 km down | Pull request 205. `kit/looks/ice.wgsl` |
| Snow has a soft shade in the ink theme | Pull request 211. `like_snow` in `kit/shaders/drawn.wgsl` |
| Giant planets have clouds close by | Pull request 211. `cloudy_grain` in `kit/looks/grains.wgsl` |
| The disc goes round the young Sun | Pull request 211. `round_the_middle` in `engine/stages/space/glow.wgsl` |
| Old coasts have bays and capes | [Its page in the log](../log/2026-12-29-old-coasts-have-bays-and-capes.md) |

## How to look

You need no graphics chip. The software chip draws a view in half a minute or so, and longer where many lands lie in it.

1. `npm run build` once. It cooks all worlds into `dist`, and takes long.
2. Write a list of views, such as `[["2.4 billion years ago", { "chosen": "block:cosmos/earth", "width": "8000000", "ground": "-30,20", "date": "-876582000000,43200000000000" }]]`. The words are those of a link of the page.
3. `node tools/film/shots.ts`, followed by the name of your list and that of an empty folder of your own, draws them, each in a file of its own and all on one sheet. With `--pages` it first builds the pages anew over the worlds in `dist`, which takes seconds. Use that after every change to a shader. A change to `content` needs a new cook.

Things to know:

- Give all words in each view. A word that is left out stays as the view before had it.
- `chosen` picks the body. Without it you look at whatever was chosen last.
- At a date long ago the hour of the day is by chance. If the place is dark, change the nanoseconds.
- `npm run film` draws a whole zoom, and says where a step stands out.

## Still to mend

Seen on the public page on a real chip unless it says otherwise. Whoever takes one looks first whether it still holds.

| Where | What is wrong | What is known |
|---|---|---|
| The whole Earth, 4.51 billion years ago | It was a cream ball, where a glowing one is meant | Pull request 199 is merged and changes it. Look again |
| Sea ice under 500 m, and ice at 10 cm | Floes ended, and the ice was an even grey | Pull requests 215 and 197 are merged. They give the ice a ground of its own, and a way down to its molecules. Look again |
| Everest, canyons, deserts and the Amazon close by | Blurred | Pull requests 208 and 215 are merged and draw such ground by rule. Look again |
| New York, 1664 to 2025 | Bare, and Central Park has no trees in its middle | The cooked city closes it. It waits for the upload by the owner |
| Greenland at 72° N | A straight seam in the data of the ice | Pull request 211 hides it close by in the ink theme. The data still has it |
| Ice in the ice ages, between land and sea | Look for a thin blue line between the ice on land and that at sea | Pull request 213 is merged and joins the two. Not looked at since |
| Old lands of 90 million years ago | Dry and brown in nearly every place, where forests are known | Not begun. `mild_land` in `kit/looks` picks the colour by latitude |
| The south-western cape of Portugal, 37.0° N and 8.95° W, today, from 20 km down to 9 km | A square of another tint lies on the land, some 1.4 km wide, with sharp edges to the left and above | Seen by the agent who draws the ground close by, and not mended. It is about one pixel of the finest picture of the Earth. A guess that nobody has checked: land beyond the last land pixel takes its colour from the land pixels beside it, and which those are changes at once from one pixel to the next. The picture is below |
| The impact that made the Moon | Not looked at yet | `content/cosmos/birth.yaml` |
| The Moon before 3.8 billion years ago | It has the face of today: look whether its dark plains show before they flowed | Not looked at from the near side |

![The cape from 20 km and from 9 km](../pictures/cape-with-a-square.jpg)

A round body runs out of digits at some 100 to 300 m across on the Earth, and 5 km on Jupiter. Finer things have to come from ground that is drawn by itself, and no longer from the looks of the ball.

## Decided, and tried without luck

- **Snow must not be darkened like paper.** That gave it hard edges. It has a light of its own now, and its colour should stay near 0.80, 0.855, 0.91.
- **Finer drifts on snow** gave coarse pixels between 40 and 200 m. Two octaves are enough.
- **Bays that cut into a coast** open seas along the seams between pieces of land. So capes only reach out.
- **More corners in the maps of the old lands** would fill the pages of the Earth, which are near their limits, and still be straight close by.
- **A failure of `tests/draw/by-spot.chip.test.ts`** comes when snow comes in too steeply. Soften the ramps in `like_snow`, and leave the mark of the test alone.
