# D-0152: What the index of cover says of the space round a thing

- Date: 28 December 2026
- Status: accepted
- Decided by: the agent on the build
- Changed by: [D-0090](0090-space-is-seen-in-perspective.md). Far things are drawn smaller, so the widths are larger than in the flat view
- Raised by: the review of the cook. A craft flew low round a globe, the globe filled 80% of the picture, and the index said "not made yet". Between two suns, one of them was 120 pixels across, and the index said "nothing"

## Decision

The index of cover has one answer for a thing, a date and a width. It does not know from which side a person looks. So each answer has to hold from every side.

1. **"Picture" means that something is in the picture from every side.** A mark is, from 2.165 times its distance up. That is the root of 4 and of the square of the perspective, because a thing is drawn furthest out where it lies a little nearer to the eye than the middle does. A ball is as soon as its near edge is, from 2.165 times the way to that edge up. Where the picture is by then more than 45 radii wide, the ball is a mark in it, and its middle counts. A ball also has to show its own edge, or have a map for that width. The edge of a ball beside the middle is surely seen from 1.284 radii and 0.828 times its distance up.
2. **What lies round a thing counts as well.** Where the chosen thing lies in space and is no ball, the ball that it goes round shows in its picture. So do the balls that lie beside it. A mark beside it does not count, because it would show nothing of what is chosen.
3. **"Nothing" means that nothing comes near.** No ball and no thing lies closer to the middle of the picture than 1.5 widths. A corner of a picture of 16 to 9 is 1.02 widths from the middle, and 1.5 is enough for a picture 2.8 times as long as it is high. What shines from further behind is the sky, and does not count.
4. **Between the two, the answer is "not made yet".** There it depends on the side whether anything shows.

Only the distance of each thing from what it lies in is used, and not on which side it stands. Of two things in one space, the one is as far from the other as both distances together at the most, and as their difference at the least.

## Why

- An orbit brings a thing to every side in time. An answer that went by its place would change many times on each round, and the index would grow with the count of rounds.
- A wrong "picture" is worse than a wrong "not made yet". The first leaves a person before an empty picture without a word.

## What it gives up

- Some pictures that do show something are called "not made yet": those for which it depends on the side, and those of two things that lie on the same side of what they lie in.
- The list of debts that both commands print may name the strip of widths between "nothing" and "picture". For the two suns of the second tiny world that is from 3.4 to 11.2 million km.
- The sums are those of full perspective, at every width. In a flat view something shows from a little further in, and the index does not say so.

## What it changes

`cook/cover/promises.ts`, `cook/cover/beside.ts`, and the text of [D-0032](0032-the-directory-cover-and-the-record.md) on the proof of cover. The form of a page is the same.

## How it is tested

- `tests/cook/promises.test.ts` holds the widths against sums done by hand: for the two suns, for a craft low and high over a globe, for a ball that grows, and for a ball beside a craft in the same space.
- `tests/cook/beside.test.ts` makes 400 worlds at random and looks at each from 12 random sides, dates and widths. Where the index says "picture", the oracle finds something in the picture. Where it says "nothing", the oracle finds all of it far off. It belongs to gate 3.
