# Moving, flights and time

State of 29 December 2026, 06:45 UTC. For whoever goes on with this work and has nothing but the repository. It covers everything that moves the view: the wheel, a drag, a click, a flight, a search, and time that runs. It also covers the way from the Big Bang to now, and from the whole universe down to the satellite view of New York. What is drawn there has pages of its own.

## What the owner wants here

- From the planets up, no difference from [Cosmoscope](https://www.cosmoscope.space): smooth, fast, in and out, with time at any speed (R37). It is studied for how it behaves. None of its code, models or pictures may come in.
- OpenSpace is the one engine to learn from (R39, R42). [D-0094](../decisions/0094-openspace-is-the-main-reference.md) names its file for each part of ours.
- Time never stops for a flight (R43).
- The page never tells of two halves. There is one view, one clock and one zoom (R49).
- Agents choose for themselves, write down what they chose, and do not ask (R62).

[requirements.md](../requirements.md) has the owner's words.

## What works

All of it is in `main`. It was looked at on the owner's Mac, on the public page, but for the last two rows and the wheel that works over the title and the line of time. Those were seen on the software chip only. Nothing of this part lies on another branch, or only on somebody's machine.

| What | The rule | The code, in `engine/brain` | The tests, in `tests/brain` |
|---|---|---|---|
| The wheel, a drag, a pick, and how all of it glides | [D-0091](../decisions/0091-how-moving-feels.md), [D-0047](../decisions/0047-a-drag-and-the-place-under-the-eye.md), [D-0217](../decisions/0217-the-wheel-goes-where-the-pointer-is.md) | `moves.ts`, `pointer.ts`, `hand.ts`, `glide.ts`, `near.ts` | `glide`, `landing`, `step-in` |
| Depth in space, and none on the ground | [D-0090](../decisions/0090-space-is-seen-in-perspective.md) | `perspective.ts`, `stand.ts`, `showing.ts` | `perspective`, `plan` |
| Flights, with time running | [D-0091](../decisions/0091-how-moving-feels.md), [D-0223](../decisions/0223-the-middle-glides-over.md) | `flight.ts`, `straight.ts`, `straight-to.ts`, `arrival.ts` | `flight`, `straight` |
| Time that starts, stops, changes its pace, and runs too fast to show | [D-0190](../decisions/0190-one-hour-and-one-day-at-speed.md), [D-0230](../decisions/0230-today-runs-at-its-own-pace.md) to [D-0234](../decisions/0234-a-picked-date-shows-daylight.md) | `time.ts`, `clock.ts`, `changing.ts`, `stopping.ts`, `racing.ts`, `rounds.ts`, `flow.ts` | `clock`, `runs`, `changing`, `stopping`, `racing` |
| Names over the picture, places that open by themselves, and the search | [D-0041](../decisions/0041-the-middle-of-the-picture.md), [D-0096](../decisions/0096-what-stands-round-the-picture.md), [D-0268](../decisions/0268-towns-can-be-looked-for.md) | `called.ts`, `places.ts`, `find.ts` | `called`, `places`, `find` |
| A zoom in from the whole universe ends over New York | [D-0245](../decisions/0245-a-zoom-in-from-the-whole-leads-home.md) | `homeAt` in `moves.ts` | `landing`, and `tests/content/the-way-in.test.ts` |
| The sky behind a globe stays as bright while days go by | [D-0252](../decisions/0252-the-sky-stays-as-bright-while-days-go-by.md) | `litShare` in `points.ts` | `tests/content/even-sky.test.ts` |

`engine/run/going.ts` strings these together: what a hand asks for goes in, and one view for each picture comes out. The page itself is `apps/omnia`. `page.ts` joins its parts, `hand.ts` hears the mouse and the fingers, and `ages.ts` and `foot.ts` are the line of time.

**How to think of a view.** It holds what it is about, a pin on that, one pair of angles or two, a width, and a date ([`contract/view.ts`](../../contract/view.ts)). The `stars` pair says how the eye stands to the stars. The `ground` pair says over which place it stands. With the ground pair the eye goes round with a globe, and with the stars pair alone the globe turns under the eye. Below a width of 45 radii the ground is in front, and above that the stars are.

Nothing here has a clock or a memory. A glide, a run of time and a flight are plain functions of the view, the date and the share of the way that is over.

## What is unfinished

1. **A planet seen whole should turn under the eye while time runs.** It is designed and not built. The next part has the design.
2. Small things, the most visible first:
   - A flight to the Earth by a click ends over its lit side, and not over New York.
   - From a moon to its planet, and between two moons that are close, a flight still goes out and in, and so backward at first.
   - A third body may stand in the way of a flight. The eye goes through it as through a body that goes clear.
   - Over the whole Solar System the name in the middle is "The Earth", not "The Sun".
   - The name of a mark that lies behind the head of the page is drawn under the words there.
   - The Sun from close by is a plain blur.
   - During a flight the title names what is being left until the flight goes over to the other thing.
   - Fog lies round the young Earth between 100 and 10 million km (`engine/brain/exposure.ts`).
   - In a low window words lie on each other. At 640 by 400 pixels the width beside the ruler covers the scale, and the name of a moment covers the buttons of the zoom.
3. Nothing here has been timed on the two measure laptops, so every number is a proposal.

## The next piece: a planet that turns under the eye

**The fault.** Go to Jupiter, 260,000 km wide, and let time run at an hour a second. The planet stands still and goes dark, while the stars, the Sun and the moons whirl round it once in ten seconds. In a run, `goTo` in `time.ts` names a ground pair and pins the place under the eye (D-0047). That is right for a town and wrong for a whole planet.

**The goal.** The stars and the light stand still, and the globe turns under the eye, at any pace at which that can be followed. OpenSpace holds the ground only within 5 radii (`FollowAnchorNodeRotationDistance` in `src/navigation/orbitalnavigator/orbitalnavigator.cpp`). Our views of whole planets are 4.2 to 4.5 radii away, so here the eye should go with the ground only from nearer.

**How.** A view with no ground pair shows this already. So a run has to drop the pair where nothing holds it.

- **Held as now:** a thing chosen on the ground, and home, which is the place that the first view leads to (`homeAt`), where the middle of the picture lies in it. Not every town, because thousands of them are on their way.
- **How far the eye goes with the ground** is a share `f = 1 - w * (1 - H)`. `w` is 0 up to a width of 2 radii, 1 from 3 radii on, and goes over softly between them (`softly`). `H` says how far D-0190 holds the hour of the day at this pace (`heldAt` in `rounds.ts`).
- **At `f = 1`** nothing changes. **Below it** the run writes no ground pair and pins the body. The longitude of the `stars` pair then grows by `f` times the degrees by which the ground has turned between the two dates, with every whole turn counted.
- **Only a run does this.** A date that is picked at rest keeps its place. So `goTo` needs the paces of the run (`roundsByOf` in `clock.ts`). `runTo`, `flownAhead`, `viewAfter` in `changing.ts` and `runToRest` have them. `near.ts`, `withPlate` and the jump to a date do not.
- **Flights** name pairs themselves (`isWithGround` and `withGround` in `straight.ts`). They should go round only with a ground that is held.

**Build the smallest version first.** Take `f` by the width alone while `H` is 0 for every pace of the run, and `f = 1` as soon as it is more. The light then needs no change. The globe halts at once when somebody goes over from about a day a second to a faster pace, and that is all that is rough.

**Then make that soft.** `toldOver` in `rounds.ts` chooses the way round for the light by how far the lamp has gone over the ground since each pace came in. That supposes an eye that stands over the ground. It has to count against the eye instead: `360 * (eastward * lasts + byTurn * the integral of (1 - f))`. `softly(x)` has the integral `x³ - x⁴/2`, so this is exact. To tell the light by `settling` alone, without that history, was worked out and does not do. Near the far side it swings by 130 degrees in four pictures, and `changing.test.ts` allows 18 in one.

**What changes with it.** The oracles `dated`, `takenUp` and `ran` in `tests/oracles/moves.ts`, and the tests `runs`, `changing`, `stopping`, `landing`, `racing`, `flight`, `straight`, `early` and `tests/run/going.test.ts`. New tests: a globe seen whole keeps the same light and the same stars; nothing jumps as time starts, speeds up or stops, or from 3 to 2 radii; New York stays under the eye. A note of its own changes D-0047 and D-0190, and [limits.md](../limits.md) gets a row.

## How to look at it and check it

| Do | To |
|---|---|
| `npm ci`, then once `npm run build` | Get the tools, and cook the worlds into `dist/worlds` in some minutes |
| `node tools/verify/quick.ts` | Run every check that takes no test and draws nothing, in a quarter of a minute |
| `npm test -- tests/brain/straight.test.ts` | Run one file of tests. Nothing is said until its end when the output goes into a file |
| `npm run verify brain`, and `npm run verify` | Run one share, or everything. GitHub does all of it for a pull request |
| `node tools/film/play.ts tools/film/plans/home.json --software` | Do on the page what a hand does, and keep pictures: here, turn the wheel in from the whole universe to New York. `from-the-bang.json` beside it lets time run from the Big Bang to now, which takes a minute. `tools/film/steps.ts` says what a plan can hold. It draws the code as it is written, so nothing has to be built |
| `npm run film -- --software --from 2.2e7 --to 1` | Open each view of a zoom by its link, and hear where two pictures do not go over evenly. With `--runs 10` time runs instead |

**On a real chip** leave `--software` away. Chrome then opens a window in front of all others. So never do that on the owner's Mac unless the owner has just asked for it: "stop interupting my full screen, kepp it in backgroud" (29 December 2026). The public page is https://omnia-zeta-six.vercel.app/omnia/. It follows `main` by some five minutes, and `<meta name="engine">` in it holds the commit. A page in a hidden tab does not go on.

**A link** looks like `?world=cosmos#release=cosmos&chosen=block:cosmos/jupiter&follows=body&stars=115.885,40.7226&width=2.6e8&date=9862,64800000000000&style=ink`. A date is a day, counted from 1 January 2000, and nanoseconds of that day. Now is day 9862, and the Big Bang is day -5035599077985. A link never holds a pace. The ids are the names of the records in `content/cosmos`, such as `universe`, `milky-way`, `solar-system`, `sun`, `earth`, `moon` and `saturn`, and New York is `block:new-york/town`.

## What was decided, and what was tried in vain

- **A flight goes straight wherever it can, else out and in.** Flights only by zooming out and in were built first. They serve any two things at any pace, but fly backward for half of the way, and do not feel like Cosmoscope.
- **Stopping the clock for a flight** is what OpenSpace does. The owner has ruled it out. Our way is worked out anew for each picture from where both things are at its date.
- **CosmoMap and WorldWide Telescope** have open licences too. The owner looked at them and wants only OpenSpace.
- **A pointer that has rested since the globe was far off points at nothing.** Else a zoom from the whole universe ends in the ocean, at whatever the pointer happened to lie on.
- **Home belongs to the release.** It is the place that its first view leads to, so no code knows of New York.
- **A step at the head of the page flies to a width.** To a thing that lies elsewhere it flies to the thing.
- **There is no date beyond the present.** Play at "Now" tells the life of what is in front from its beginning.
- **Apple's chip is not the software chip.** There `tanh` of 45 and more, `pow(0, 0)` and `atan2(0, 0)` are not numbers, and `sin` of a large number is wrong. The check `chips` looks for these.
- **A test of a change has to fail on the old code first.** And after a change of a limit, run `tests/oracles` as well.
- **`exactly(Infinity)` in the oracles never ends,** and `sizeAt` throws for a thing that has no reach.

## Following land

Send `{ follow: 'land' }` over a planet before moving its clock to follow the patch in the centre, or `{ follow: 'coordinates' }` to stay at its current longitude and latitude. The action leaves the selected time and scale alone. The resulting `view.pin.rides` names the plate when its outline has arrived. An ocean point can have no carrier. A place without a carrier keeps its coordinates.

[Deep time](../decisions/0283-follow-land.md) asks the engine for this once on selection and can take up a new place after a drag. Turning in space releases the ground point. The most recent choice, even one made after that turn, applies at the next descent. [Inspect the difference in the Alps](landscape.md#follow-the-land-back-in-time).

### Sharing a visit

The site includes `tracking=land` or `tracking=coordinates` in the address when the visitor chose a mode. An ocean point can have no plate even with land selected. Sharing that point saves the land choice so a later drag can find a plate. Older place links with a plate resume land tracking and older place links without a plate resume fixed coordinates.

When a rewind closes the way to a place, its choice travels inside [the waiting destination](../decisions/0289-sharing-a-waiting-destination.md). Save `shown.intent` with the visible view and pass the pair back to `open`. The mode in that intent belongs to the place, even when the visible universe has no ground.

A client can send `{ open: view, tracking: 'land' }` or `{ open: view, tracking: 'coordinates' }` to restore the choice before the first movement. Pass `tracking` alongside `view` at engine startup for the same effect. Use `requestedTracking(shown.tracking)` to turn a lookup status back into a choice. A scripted `{ open: view }` alone keeps its original behaviour.

### Waiting for a plate

[Earth continuity](../decisions/0285-earth-continuity.md) extends the explicit request through aimed zoom, pan and the ground-to-stars join. Read `Shown.tracking` when following explicitly or restoring a place link. A pending request leaves the clock at its source date. Wait for the action's completion and inspect the status. Land follows a resolved carrier, coordinates keep a fixed point, and unavailable keeps coordinates when a carrier cannot be found. A newer action can supersede a pending seek. The old answer cannot move the visitor later. Ordinary views without an explicit request retain the normal space controls.
