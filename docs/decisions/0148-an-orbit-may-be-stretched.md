# D-0148: An orbit may be stretched

- Date: 28 December 2026
- Status: accepted, for version 0 of the contract. It adds two fields to the orbit of [D-0017](0017-places-up-and-tiles.md) and [D-0147](0147-what-goes-round-by-keys.md)
- Decided by: the agent that builds change 0019
- Raised by: a gap in [contract-gaps.md](../contract-gaps.md). An orbit was a circle, gone round evenly. So there was no comet. Mercury stood up to 23.7 degrees from its true place, Mars up to 10.7, and Pluto up to 28.7

## Decision

**An orbit may say how far it is from a circle, and where it comes nearest.** It is then an ellipse, with the middle of the parent in one of the two points that this is drawn round.

```yaml
place:
  orbit:
    radius: 57909050000
    period: 87.9691 days
    eccentricity: 0.2056
    nearest: 77.46
    zero: 1999-11-19 18:54
    lean: { by: 7, toward: -41.67, against: axes }
```

- **`radius` is half of the long way across.** The thing comes nearer than that by the share that `eccentricity` gives, and goes as much further out. This one lies 46 million km out at the nearest and 70 million at the most.
- **`nearest` is the longitude on the orbit toward which it comes nearest**, and 0 if it is left out.
- **`zero` is the date on which it is there.** On a circle no place is nearest, so there it goes on being the date at longitude 0.
- **It goes fast where it is near, and slowly far out.** The line from the parent to it sweeps over equal areas in equal times. The period says how long all of it takes, so whatever counts in rounds stays as it was: a day from noon to noon is the mean one, and a view at speed goes by the period.
- **The place is found with sums, products and quotients alone**, by the rule of Newton. Every machine comes to the same.
- **Keys may change its radius and its period.** Its shape stays the same at every date.
- **What is refused.** An eccentricity of 1 or more, and a nearest place on a circle. The furthest place has to lie within the reach of the parent.

A table of the planets gives all of it. The longitude of the perihelion is `nearest`, and its date is `zero`. The inclination is the `by` of the lean, and the ascending node less 90 degrees is its `toward`.

## Why

**Two fields beside the circle, and not six numbers of an orbit.** Most recipes need neither of the two. The others stay in words that a reader who is no astronomer can follow.

**The zero lies at the nearest place.** People have dated it for every planet and every comet. The thing goes fastest there, so no other date tells its place as well.

These were left alone:

- **A way that never comes back**, such as that of a probe that leaves the Sun. It comes with a thing that is under way, which is a gap of its own.
- **An orbit whose nearest place goes round itself.** That of the Moon does so in 8.85 years. A fixed one would put the Moon further off than a circle does for two thirds of that time. So the Moon keeps its circle.

## What it gives up

- The nearest places of the planets creep round as well. That of the Earth goes once round among the stars in about 112,000 years. So for long ago such an orbit tells how stretched it was, and not toward which side.
- The hour of noon wanders over a year, by up to 8 minutes on the Earth for this reason. It does on the real Earth.

## What it changes

- `contract/places.ts` has the two fields. `contract/orbits.ts` says where a thing is on its orbit and how the whole of that lies round it. `contract/turns.ts` gives the least and the greatest distance.
- `engine/brain/fixed.ts` places things with it. `engine/brain/rounds.ts` and `engine/brain/things.ts` follow. The shader that draws the line of an orbit stays as it was: an ellipse is told by the same two ways from its middle as a circle is.
- `docs/design.md`: "Three frames". `docs/glossary.md`: the eccentricity. `docs/contract-gaps.md`: one row is shorter. `docs/plan.md`: part 1c lacks one record fewer.
- In the second tiny world the two suns go round on stretched orbits, and so does the dry planet.

## How it is tested

For gates 1 and 2, which rest on the same places.

- `tests/contract/orbits.test.ts` has an orbit by hand, with sides of 3, 4 and 5. In orbits drawn by lot, nearly round ones and those of comets, the ways to both points of the ellipse are as long as it is across, the line sweeps over equal areas in equal times, and each place agrees with the exact oracle to 12 digits.
- `tests/brain/leans.test.ts` holds the brain against the oracle in worlds where half of the orbits are stretched.
- `tests/contract/bad` holds each refusal.
