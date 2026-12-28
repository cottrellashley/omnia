# D-0027: Each thing has a flow of time of its own

- Date: 28 December 2026
- Status: accepted, for version 0 of the contract. The numbers are proposals
- Decided by: the owner, that each thing has its own flow (R41). The agent that builds the brain, how it is written down and reckoned
- Raised by: "within each node we STILL have time flow and scale of their own so at the START of the universe time flows VERY slow since inflation happens in a fraction of a second, then it sppeds up". [D-0091](0091-how-moving-feels.md) took it into the design, and no recipe could say it

## Decision

### What a recipe says

**A thing may give its flow: a short list of dates, with a pace at each.**

```yaml
flow:
  - { pace: 0.000000001 seconds }
  - { after: 300000000 years, pace: 300000000 years }
```

- Each step gives its `date`, or how long `after` the start of the thing it comes. The first may give neither, and then lies at the start.
- **Between two steps the pace changes evenly with the date.** So in each second of watching it grows by the same share of itself, and two steps are enough for any number of powers of ten. Before the first step and after the last, the pace stays as it is there.
- The pace is always more than nothing. The steps stand in order of date, within the life of the thing, and each counts for something. A recipe that breaks one of these is refused, in plain words.
- **It is direction, and no fact.** It says how the thing is best watched, so it needs no evidence.

### Whose flow counts

**It is the flow of the narrowest thing on the way to the chosen one that the picture has begun to go into.** The thing has to be there at the date, and to have a flow. So over a planet the flow of the planet counts, with its whole system in the picture that of the system, and so on up to the whole universe.

- A picture begins to go into a ball, or into anything that says how far it reaches, where it is 45 of its radii wide. That is where every other rule of the way in begins too.
- Where no recipe says how large a town is ([D-0143](0143-how-a-thing-grows.md)), its flow counts once the picture lies wholly in what the town lies in.
- Where no thing on the way has a flow, the whole release passes in a minute.

### What a view says

**The pace of a view is one that somebody set, or a word: `flow`, or `flow back`.** A pace that was set stays until it is set anew, whatever comes into the picture. By the word, time runs as fast as the flow says. Each notice tells how fast that is at the moment, so a page can always show it.

The flow changes how fast the date runs, and nothing else. One date holds for everything. Neither the date, nor the width, nor what is chosen is ever moved by it.

**A run by the flow is reckoned from the date at which it began,** and not picture by picture. So it comes to the same date at 30, 60 and 120 pictures a second. Where something else is chosen, or the width changes, a run begins anew at the date that stands. Backward it goes the same way through the same dates.

**The cook hands the flow of a thing on to what holds it,** as part of its outside. So it is known before anybody is near.

## Why

At one pace the whole line cannot be watched. Take the one that crosses it in a minute. The first 300 million years are then over in 1.3 s, and in the first picture 3.8 million years have gone by. With the two steps above, the same 300 million years take 57.5 s, and a second of watching begins as a billionth of a second.

**Why evenly with the date.** Then the date runs away from a slow step just as a zoom runs away from a width: through equal powers of ten in equal times. The author names two paces and is done.

**Why one thing with steps, and no thing for each age.** The owner's picture has the universe at one time as one node, and at another time as another. Here it is one thing with several steps, and the ages are the lives of what lies in it. It looks the same. And what is chosen is never lost as the date moves on from one age to the next.

**Why the narrowest.** The hours of a collision pass slowly for whoever stands at the planet. For somebody who looks at the whole galaxy they are nothing.

## What it gives up

- Where one flow takes over from another, the pace jumps. In the first tiny world it does so 120 times over between the system and its planet. [Change 14](../changes/0014-depth-and-flights.md) lets every new pace come in over a second.
- A flow can hide something: an author who lets a dull age pass fast lets what others put there pass as fast. The page says the pace, and a person can always set their own.
- A date is a whole number of nanoseconds, and inflation was over long before the first of them had passed. So a run still begins after it. What is missing is a view that stands on a tick of a finer clock ([contract-gaps.md](../contract-gaps.md)).

## What it changes

`docs/design.md`: "How a person moves", "The view" and "The line of time". `docs/contract-gaps.md`: the gap is closed. `docs/glossary.md`. [D-0053](0053-one-door.md): what a run holds. In the code: `contract/time/flow.ts` and `flowing.ts` are new, `Thing`, `Outside` and `View` hold more, `engine/brain/flow.ts` is new, and `engine/brain/clock.ts` came from `engine/run`. The plain page lets time run by itself until somebody sets a pace. Both tiny worlds have flows.

## How it is tested

- `tests/contract/time/flow.test.ts` holds the sums against a slow way, over 25 powers of ten, on and back, in one run and in two.
- `tests/oracles/flow.ts` says whose flow counts and where a run comes to. `tests/brain/flow.test.ts` holds the brain against it in both tiny worlds: a run goes on as it would in one long step, never goes backward, and comes back to where it began, over whatever starts or ends on the way.
- `tests/run/visit.test.ts` plays sessions in which the choice, the width and the pace change while time runs.
- The bad examples in `tests/contract/bad` hold each thing that is refused.
- It belongs to gates 1, 10 and 12.
