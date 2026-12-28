# D-0073: Clouds from a map of a real sky, and a light that holds still while days fly by

- Date: 28 December 2026
- Status: accepted. How the Earth looks from space is for the owner's eye
- Decided by: the agent that built change 0012
- Raised by: the owner's words that a planet from space should feel no different from Cosmoscope (R37 in [requirements](../requirements.md)), and a ride over the public page that found a grey smudge on the Atlantic and snow over Canada in June

## Decision

**The clouds of clear air come from a map.** It is the weather of one real day, on the six sides of a cube with 1,024 x 1,024 pixels each, about 10 km a pixel on the Earth. It is one file of 713 KB, and says only how much a cloud hides. Finer than that the clouds break up by rule.

**The sky follows from the date.** Every three days another weather lies over the body. It is the same map, turned by another share of a circle and for every second pair the other way up, so no two lie alike. One goes as the next one comes, from its thin edges inward. Winds carry the parts of each apart: toward the west along the equator, and toward the east in the middle latitudes. So a date has the same sky at every visit.

**No picture waits for the map.** It is fetched once a picture has clouds in it. Until it is there the sky is clear, and then the clouds come in over 0.7 s.

**When days fly by, nothing in the light comes and goes.** How often the Sun goes round over a place, and how often its years go round, follow from the turning of the body, from its way round and from the pace.

| So many in a second | What the ground shows |
|---|---|
| Up to 2 days | The Sun as it stands, with its night |
| 2 to 3 days | One goes over into the other |
| From 3 days on | The mean of a day, the same all round a circle of latitude, with a night only where it lasts all day |
| 2 to 3 years, and more | Summer and winter go over into their mean in the same way |
| 2 to 3 weathers, which is 6 to 9 days, and more | The clouds go over into a thin and even veil |

**Three things in the light of a globe are new.** The edge of night is soft where there is air, because clouds and hills stand in each other's light. The shine on water has a small bright heart and a wide faint ring. And on the way to the ground the natural picture goes over into the inked one by the roots of their light, so that the change is even to the eye.

**On ground that nobody has mapped, snow lies by height and latitude together.** In flat land it begins near the poles, and only the highest hills have it further south.

**The public page opens in the afternoon.** It shows the Americas on 21 September 2026 at 19:27, with the Sun at the left and evening over the Atlantic. Before, the Sun stood right behind the eye. That makes a globe look flat, and puts the shine on the sea into its middle, where it looked like a smudge.

## Why

**Rules alone did not look like weather.** The clouds before were noise, bent by a few storms. They were soft blots of one size, while real ones have fronts, bands and heaps, and are ordered by the winds of the whole Earth. A map has all of that for the cost of one reading.

**One weather is enough.** A map for each day would take 260 MB a year, and nobody can say where the clouds lay before satellites. What is shown is a typical sky, and the same for every date in the past.

**A globe at a week a second must not flash.** A place goes from day to night and back seven times in that second. The rule is that a change over more than a quarter of the picture is gone at 3 a second ([design](../design.md), "When time runs").

**It costs no more than the clouds before.** Those took 5 readings and wound the air round nine storms in every pixel. These take 1 to 3 readings for each weather that is there, and those are one or two. On the owner's MacBook Pro a picture with the clouds before took 1.6 to 2.9 ms ([D-0072](0072-a-globe-in-fewer-steps.md)). The new ones can be timed there once they are on the public page.

## What it gives up

- Every sky comes from one day of weather. Whoever looks for it finds the same storm again, turned.
- The clouds of a date are not those of that day, also where satellites saw them. The page has to say so once it tells what is known of a thing.
- 713 KB more on the line for whoever sees a body with clear air. They come after the pages of the picture.
- Other bodies with such an air would show the weather of the Earth. The planets with thick clouds have looks of their own.
- While days fly by, a body throws no shadow on another one's day side.

## What it changes

`docs/design.md`, "When time runs"; `docs/look.md`, "In space"; `docs/sources.md`; `content/cosmos/release.yaml`. In the code: `kit/looks/sky.ts`, `sky.webp`, `clouds.wgsl` and `land.wgsl`; `engine/shared/sky.ts` and `light.wgsl`; `engine/brain/rhythm.ts`; `engine/draw`, `engine/run` and `engine/stages/surface`, which hand the sky on.

## How it is tested

- `tests/kit/looks/sky.test.ts`: a date has one sky, one weather goes over into the next without a jump, and from three weathers a second on only the mean is left.
- `tests/draw/sky.chip.test.ts`: clouds lie where the map has them. While days fly by the light is the same at every hour, and while years fly by it is the same in every season.
- `tests/brain/rhythm.test.ts`: how many days and years of a body go by in a second, for a planet and for a moon.
- `tests/run/late-looks.test.ts`: a picture is not told as whole before its clouds are there, and is drawn again as they come in.
- They stand for gates 12 and 18.
