# D-0231: The closer a picture is, the slower time runs in it

- Date: 29 December 2026
- Status: accepted, for version 0 of the contract. It adds a field to the steps of a flow. The owner asked the agents to choose, and may still say otherwise. The numbers are proposals
- Decided by: the agent that watches how each scale and each moment joins the next
- Raised by: New York at the pace of the whole Earth. At two hours a second a car is through a street within a few thousandths of a second, so the streets were empty as soon as time ran

## Decision

**A step of a flow may say how time runs for whoever is close.**

```yaml
flow:
  - { date: 2020, pace: 10 years }
  - { date: "2026-01-01 17:00", pace: 2 hours, close: { within: 1000, pace: 15 seconds } }
```

- `within` is the widest picture that counts as close, in metres. In one as wide as that, the step has the pace that `close` gives.
- **In a narrower picture time runs as many times slower as that is narrower.** So whatever goes by takes as long to cross a narrow picture as a wide one.
- **It never runs slower than the clock on the wall,** unless the recipe itself gives a slower pace.
- Between twice that width and that width, the pace goes evenly from the one to the other: by as many times for each step of a zoom.
- A pace from close by is less than that of its step. Else the recipe is refused, in plain words.

**Everything else about a flow stays as it is** ([D-0027](0027-each-thing-has-a-flow-of-time.md)). Between two steps the pace changes evenly with the date, at each width by the paces that the two have there. The line of time goes by the paces from afar, so it does not change under a zoom.

**The Earth of today has it, and no place on it.** From a kilometre down, time runs so that a car takes seven to ten seconds to cross the picture. From 67 metres down it runs as the clock does. Before today the Earth has none. So in a street of 1900 the years go by as they do over the whole city.

## Why

**Two things are best watched at two paces.** The turning Earth needs hours in a second, and a street needs seconds. One pace between the two would show neither. The width of the picture says which of them somebody looks at.

**Why the thing says it, and not each street.** With a flow for New York, time would run slowly there and at two hours a second in the next town. And whoever comes down from the Earth has the Earth chosen all the way, so the flow of a town would not count.

**Why not from how fast something goes.** The engine could take the pace from whatever moves in a picture. But a ferry can be seen from 16 km off, and then no day would ever pass over the city. How a thing is best watched is direction, and a recipe says it ([D-0027](0027-each-thing-has-a-flow-of-time.md)).

**Why only today.** In a street of 1900 the houses that come and go are what there is to see.

## What it gives up

- On a zoom through the last two kilometres the pace falls by 480 times. Within one step of a zoom that is as quick as a brake. Nothing flips, because the light goes round far more slowly than once a second on both sides.
- From close by a day takes long. In a picture 1 km wide that is an hour and a half. Whoever wants to see one pass over a street sets a pace, which then counts.
- Two pictures of one date, one wide and one narrow, come to two dates after a second. One view has one date, so nobody ever sees both.

## What it changes

[design.md](../design.md): "How a person moves". [limits.md](../limits.md): "Time from close by". [time-and-scale.md](../time-and-scale.md): the table of paces. [glossary.md](../glossary.md). In the code: `contract/time/flow.ts`, `contract/fit/counts.ts` and `engine/brain/flow.ts`. In the recipes: the last step of the Earth, and one of a planet of the first tiny world.

## How it is tested

- `tests/oracles/flow.test.ts` holds the rule against numbers that are worked out by hand, and `tests/brain/flow.test.ts` the brain against the oracle, in thousands of views of both tiny worlds. A run by the flow comes to the same date in one step as in many, on and back.
- `tests/contract/bad/things.yaml` has a step that is no slower from close by.
- `tests/content/first-view.test.ts`: over New York on the day of the first view, each picture from 1 km to 67 m wide is crossed in the same time, and the clock on the wall holds below that.
