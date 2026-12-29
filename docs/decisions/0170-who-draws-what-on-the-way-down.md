# D-0170: Who draws what on the way down, and the three looks of a part

- Date: 28 December 2026
- Status: accepted as the plan of the lower half. The widths are proposals, tried on one real place in stills. [D-0193](0193-a-theme-ends-slowly-before-a-wall.md) has the drawing end over a longer way
- Decided by: the owner for the order, for one form at each scale and for the close looks (R48, R58 and R59). The agent that draws today's Earth set the widths
- Raised by: the owner's words "from satelite level view to plane eyes view to eagle's eye (The ones you shown me) view to CLOSE asset object view to material level view", and [D-0140](0140-ink-and-colour-on-the-ground.md)

## Decision

**Each range of widths has a form of its own, made for that range alone.** So a picture never needs more than its own form, and the one before or after it while they change over.

| Metres across the long side of the picture | What is seen | What draws it |
|---|---|---|
| More than 1,900 km | A globe as a camera sees it | The globe |
| 1,900 to 640 km | The globe lays itself flat and becomes a drawing, in one movement | The globe |
| 640 to 40 km, from a satellite | Coasts, rivers, main roads, woods, and towns as a wash. The eye leans back to the fixed tilt | The map |
| 40 to 5 km, from a plane | Streets, bridges, every tower and then every building as a plain block | The map, and blocks |
| 5 km to 150 m, as an eagle | Whole buildings with their windows, and all that stands on roofs and in streets | Buildings, trees and props |
| 150 to 10 m | One building with its frames, sills, stairs and bricks | The close form of its parts |
| 10 m to 80 cm | The wall itself, one brick beside the other | The close form of the material |
| 80 to 5 cm | One brick. The drawing goes back into natural light, and is gone at 18 cm. A sample comes in over the wall, and stands alone from about 7 cm on | The close form of the material, until the sample hides it |
| Less than 5 cm | The sample, which can be turned | The specimen ([D-0110](0110-what-a-thing-is-made-of.md)) |

**These widths count along the long side of a picture of 16 to 9,** because the pictures were made so. The width of a view counts along the shorter side, which is 9/16 of it.

**For the first change the widths of [D-0070](0070-the-picture-that-every-stage-fills.md) hold,** 1,911 to 637 km along the shorter side for the Earth. The pictures have it closer in, between 1,069 and 360 km. They show how each stage of the change looks, and not where it comes.

**The eye leans back only after that,** between 637 and 25 km along the shorter side. That is 0.1 to 0.004 radii, as `contract/tilt.ts` has it. So the picture in which the two halves meet is seen from straight above ([D-0030](0030-two-halves-that-meet.md)), one thing changes at a time, and the eye has leaned all the way before the first tower comes. In the pictures it leans together with the first change, over less than two doublings. That is too quick for a swing of 45 degrees.

**A part has three looks.** The number of parts is small and fixed, and the world is built out of them again and again. So each of them can be made to hold up very close.

1. **From above:** its size, its colour, its windows as a pattern, and whatever tells it from others.
2. **Close by:** its real shapes, down to about a millimetre.
3. **Its material:** what it is made of, as a wall that goes on for ever, and the specimen that lies in it.

**The three put everything in the same place.** A wall holds whole floors below its cornice, whole bays from side to side, and shops that are two bays wide. Iron stairs stand between two bays. The far look and the close one read these numbers from the same rule and the same chance. So a window that was one dark spot grows into its frame, and nothing moves.

**What takes over looks like what was there, only sharper.** Shrunk to the size of the coarser one, it has the same average colour, the same edges and the same shade. In the pictures of New York two neighbours were laid over each other, on the same piece of ground. Their averages differ by 9 of 255 steps or less, but for one place: between 18 and 9 km it is 12, because all the low houses come there and shade the streets.

**No part is without a way down.** Each names its material, and a plain way for each kind of material covers those that have none of their own. The check refuses a part that names none.

**The drawing lies between two natural ends.** The number `drawn` goes from 0 to 1 on the way in to the ground. It goes back to 0 on the last way into a wall, so a sample is seen in natural light like a globe.

**The ink of things grows with their size on the screen.** At 40 km across it has a fifth of its strength, at 3 km all of it, and it goes evenly by doublings in between. A thing that is three pixels wide would be nothing but lines. The ink of the ground, on coasts and beside roads, is always whole.

**From 130 m inward the lines find smaller steps.** A line begins at a jump in depth of 0.55 m, or of 5.5 pens where that is less. A step of 65 cm has its whole line at 60 m across, and one of 1.6 cm at 1.5 m. So first a sill and a cornice are drawn round, then a frame, and then each brick.

**Brick is the first material, and it is drawn.** Six real fronts in SoHo go from 2,150 m down to 45 cm in one style of drawing. Their outline and their height are facts, and their style, their colours and their windows are guesses by rule.

## Why

- **The owner's words:** "we'll ONLY render this at a VERY specific scale and we'll do the same for higher views... so we'll only EVERY be loading in small MB's", and "we are able to get VERY close to assets before we transition to material... and we can then BUILD a similar CLOSE material scale for EACH asset".
- **It keeps the bytes small.** A picture of lower Manhattan 2,150 m across takes 0.36 MB, and one 700 m across 0.08 MB. The parts and the materials are fetched once, for all places. In the trial they take about 0.5 MB.
- **A close form costs bytes only once.** A front in SoHo is told by 64 bytes, close by as from above. All else is the part.

## What it gives up

- Whoever makes a part makes it three times, and has to hold the three together.
- Two forms are drawn at once while they change over.
- A real building is close by what the rule makes of it, and not what stands there. Whoever knows the house sees that ([D-0171](0171-what-todays-earth-is-made-from.md)).

## What is still owed

- **Other materials close by:** stone, glass in a frame of steel, concrete, wood, plaster, sheet metal, asphalt, leaves, grass and water. Only brick is drawn.
- **Other parts close by:** roofs with tiles, and towers of glass. Trees, cars and people are drawn ([D-0137](0137-what-is-there-by-the-many-close-by.md)).
- **Towns that grow a little darker on the map** before their houses come, so that the step between 18 and 9 km goes away.
- The change from one form to the next, seen in the engine.

## What it changes

[look.md](../look.md): "The way down" and "A part has three looks". [design.md](../design.md): "One surface, from orbit to a street". [requirements.md](../requirements.md): R58 and R59.

## How it is tested

- A picture just before a change and one just after it are laid over each other. They agree in place and outline by the marks of gate 4, and in average colour by 10 of 255 steps or fewer. The pictures do so everywhere but between 18 and 9 km.
- For a wall, the middles of all windows from the far form and from the close one are the same numbers. How the engine draws the close one is in [D-0173](0173-a-wall-close-by.md).
- `tests/kit/drawn.chip.test.ts` holds how the ink of things grows.
