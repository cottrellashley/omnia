# D-0223: The picture zooms toward a thing, and does not swing aside

- Date: 29 December 2026
- Status: accepted. The numbers are proposals. It changes the first rule of [D-0041](0041-the-middle-of-the-picture.md), where the turn of [D-0024](0024-what-shows-on-the-way-in.md) begins, and how far out a flight of [D-0091](0091-how-moving-feels.md) goes
- Decided by: the agent on how moving feels
- Raised by: the agent that watches the joins. On the way from our galaxy to the Sun the whole picture swung aside, between 92,000 and 26,000 light-years ([handovers.md](../handovers.md))

## Decision

**The middle of the picture goes from what lies round a thing to the thing between a width of 8 times and of 1 times the distance between the two.** It goes by the width itself, and not by its doublings. At a width of *w* of those distances, the share *s* = (8 − *w*) / 7 of the range is behind it, and 3*s*² − 2*s*³ of the way is done.

**The top of the picture still starts to turn with it.** So a turn goes over eight doublings. It is done where it was.

**A flight goes out twice as far as it did.** It goes over from the one thing to the other where the picture is wholly about what lies round both, and that is at 8 times the distance now.

## Why

- **The picture swung.** The middle went over between 4 times and 1 times the distance, by doublings. It slid by up to 0.40 of the width of the picture for each doubling. The zoom itself moves a point on the edge by no more than 0.35. So for a moment everything went the same way, and no place in the picture stood still.
- **A zoom toward one place is a slide that goes evenly by the width.** That is what a hand on a map does. By the new rule the picture slides by 0.15 of its width for each doubling at the most. The place that seems to stand still is then never more than 0.22 widths from the middle.
- **A flight cannot go over any closer.** While time runs fast, what stands still in a picture goes by what is chosen ([D-0190](0190-one-hour-and-one-day-at-speed.md)). Flights that went over at 4 times the distance, with the middle not wholly back, jumped there by up to 20 pixels.

In a film of the way from 423,000 to 12,700 light-years with the Sun chosen, four pictures to a doubling, the largest step from one picture to the next was 14.8 before and is 8.4 now. The film was drawn on the software chip.

## What it gives up

- A picture that is about to go in is not quite in the middle of what it shows. With the Sun chosen, the middle of our galaxy lies 0.03 widths aside in a picture 160,000 light-years wide, and 0.15 widths in one 100,000 light-years wide.
- A view that a link holds between 8 times and 1 times such a distance shows another part of space than it did.
- A flight shows more on its way than it has to. From the Earth to Mars it goes out until the way of Jupiter round the Sun is in the picture. It takes a 16th of a second longer.

## What it changes

`docs/limits.md`: "The way in to a thing from what lies round it". `docs/design.md`: "How a person moves" and "The view". The three notes above, one line each. `engine/brain/widths.ts`, and the oracle in `tests/oracles/picture.ts`.

## How it is tested

- `tests/brain/widths.test.ts` holds how fast the picture slides on the way in, for things on one way and for some that lie in each other.
- The oracle of the middle works it out by itself, and every test of the brain that compares pictures holds the engine to it.
- `tests/brain/flight.test.ts` holds that no flight jumps where it goes over.
