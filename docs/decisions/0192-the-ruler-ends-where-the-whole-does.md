# D-0192: On each date the ruler ends where the whole does

- Date: 28 December 2026
- Status: accepted. The owner asked the agents to choose, and may still say otherwise. It answers question 22 the other way. No measure laptop has tried it
- Decided by: the agent that watches how each scale and each moment joins the next
- Raised by: a film of all of history, seen from the end of the ruler. It was black for its first 72 seconds

## Decision

**On each date the ruler ends where the whole of the release is as large in the picture as it is at the end of the ruler today.** The whole is the root of the tree. For us that is all that can be seen, and it grows with its age ([D-0143](0143-how-a-thing-grows.md)). Where a recipe gives the root no size by date, nothing here counts, and the ruler ends in the same place on every date.

**1. At the very start the whole swells.** Over the first 7th of all the doublings by which it ever grows, and over 7 of them at most, the end of the ruler stands still. In a picture as wide as that the whole comes out of a spark and grows, until it is as large as it will ever be there. From then on the end goes along with it.

The end does not begin to do so all at once, or the whole would stop dead in the picture. From one doubling before that date until one after it, it takes up the growth evenly: none of it at first, half of it in the middle, and all of it at last. So the whole slows down over about a second of our own flow. Where the whole swells by less than a doubling, this takes as many doublings before and after as it swells by.

**2. A view that shows most of the whole goes along too.** That is any view within 8 times of the end. It goes on showing as large a part of the whole as before, on every date.

**3. Every other view keeps its width in metres.** The date and the width still never pull on each other there. Where the whole was too small for such a view, it comes in to an 8th of the end. It has its old width again as soon as the whole is large enough. A zoom by hand makes it forget the old one.

**4. The ruler goes no further on that date.** A zoom, a click and a flight all stop at that end. A link that asks for more opens there. A page draws the ruler as long as it always is, and only the mark on it goes up as the whole grows.

**5. A flight ends where the whole is well seen by then.** If time runs meanwhile, its end grows with the whole, and nothing jumps when it arrives.

The date is no zoom. What a click left over counts as much as before, and so does what is still to go of a zoom.

## Why

**What the fixed ruler showed.** At the end of the ruler the picture is 127 billion light years wide. One second after the start the whole was 18 light years across, and after 380,000 years 88 million. So it was smaller than a pixel in nearly all the time in which the universe glowed, and history began with a black picture. The table tells what films of our own block show on the software chip, 320 x 200 pixels large, by the flow of time that its recipe gives.

| Seconds into history | Age of the universe by then | With a fixed ruler | Now |
|---|---|---|---|
| 0 to 4 | 8 × 10⁻³⁴ of a second | Black | A spark, which swells to a ball |
| 4 to 12 | 500,000 years | Black | The glow, blue, then white, then gold |
| 12 to 27 | 460 million years | Black | The glow goes out, gas gathers in threads, the first stars |
| 27 to 58 | Today | The web of galaxies grows from a point | The web of galaxies, as large as today |

**Why the whole does not grow in the picture after its first moments.** The numbers beside the ruler tell how wide the picture is, and they go up by 12 powers of ten. In the picture itself, everything in the universe moves apart alike, and what a person comes to see is what fills it: the glow, the gas, the stars and the web.

**Why it swells at first.** If the end went along from the first instant, history would open on a full picture. A beginning is to look like one. In 7 doublings the whole goes from a spark of a few pixels to the size that it keeps.

**Why 7 at most.** Our own universe grew by 180 doublings in all, 87 of them in inflation ([D-0142](0142-growth-by-doubling.md)). A 7th of those is 25. Something that swells by 25 doublings is smaller than a pixel for the first 16, so history would open on a black picture once more. Seven are 4 seconds of our own flow.

**Why 8 times.** Closer in than that, the picture shows less than a sixth of the whole across, and a person looks at something in it. A thing that is as large as it is in metres must not swell or shrink then.

These were left alone:

- **A flow that hurries through the dark.** It would hurry through the glow, which is the most striking thing of that age.
- **A width that is always a share of the whole.** Then the Earth would shrink in the picture as the universe grows.
- **A diagram of the ages in the black.** It says what was there, and shows nothing of it. The diagram round the edge of today's universe stays as it is planned.

## What it gives up

- Close to the end of the ruler, a date does change the width. The rule that the two never pull on each other holds everywhere else. So gate 2, which let no width be changed for the person, now names this as the one exception.
- A view that was held in at an 8th of the end is written into a link as wide as it is then. Whoever opens that link goes along with the whole from there.
- Something that is less than an 8th of the whole and grows at another pace than the whole can leave the picture or fill it. The date then does what it always did.

## What it changes

- `docs/design.md`: "How a person moves", "Ten sorts of crossing in scale", and "Into matter, and why the zoom never ends". `docs/gates.md`: gate 2. `docs/limits.md`: one row. `docs/open-questions.md`: question 22. `docs/plan.md`: what "any scale, at any date" means. `docs/vision.md` and `docs/glossary.md`, where they speak of the ruler.
- In the code: `engine/brain/whole.ts` says where the ruler ends and how wide a view is on a date. The moves, the flights, the steps at the head of the page and what is asked for ahead go by it, and a visit takes the old width along.

## How it is tested

- `tests/brain/whole.test.ts`, on both tiny worlds. The end agrees with an oracle that works in exact fractions. From its first moments on the whole is as large in the widest picture as today. Every view comes back to its width. As time runs, a width never goes on by more than the whole has grown.
- `tests/run/visit.test.ts` and `going.test.ts`: from the start of all time to now with the whole always in the picture, a zoom on the way, a stop at the end, and a flight to a whole that grows meanwhile.
- The tests of moves, clicks and flights hold their oracles against the same end.
- Gates 1 to 4.
