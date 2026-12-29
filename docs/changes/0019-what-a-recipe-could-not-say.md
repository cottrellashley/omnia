# Change 0019: What a recipe could not say

- Milestone: 1, in all three of its parts. It comes into `main` gap by gap, beside the other changes
- Needs: change 3. A gap that a picture reads needs the brain of change 9 as well
- Needs the owner: no. The list of licences waits for the answer to N4 in [../open-questions.md](../open-questions.md)
- Gates it moves: 17 for the evidence. Every gate that a new field touches has to stay green

## Why

Everything in the block comes in through recipes. A gap in the contract is either something true that no recipe can say, or something impossible that passes in silence. [../contract-gaps.md](../contract-gaps.md) lists them, and by the end of milestone 1 each has to be closed, because the contract is then frozen.

The owner sees the block as a tree that changes over time, in which a new node can always be put between two others (R45). So the widest gap of all is that a thing has one parent, one place and one rank for its whole life.

## How each gap is closed

1. A new field may be left out. A recipe that was sound before reads as it did, unless it says something impossible.
2. A new refusal names the two facts that do not fit, and says what to write instead.
3. What a recipe says in a new way reaches the engine in the words that it knows already, wherever nothing is lost by that. A day from noon to noon, for example, becomes a turn against the stars as the recipe is read.
4. Each gap comes by itself: its decision note, its bad examples, its case in a tiny world, the oracle, and the cook and the brain where they read it. Its line then goes out of [../contract-gaps.md](../contract-gaps.md).

## Build

In this order. A form here is a plan. The decision note of each gap settles it.

| What a recipe can say | How |
|---|---|
| Which map of a body lies over which | `lies over: map` on every map of a body but the lowest |
| That a layer covers the whole globe | `shapes: everywhere` in a key |
| How a thing grows | `reach:` with dates and a size in metres at each. Between two of them it grows evenly, by doubling, with its age, or in steps |
| Where a thing lies as what holds it grows | `place: { share: [0.07, -0.02, 0.03] }`, in shares of the reach of its parent |
| A day as people count it | `turn: { day: 24 hours, noon: 2000-01-01 12:00 }`, in place of a period against the stars |
| What a lean is counted from | `lean: { by: 5.1, toward: 90, against: orbit }`, or `against: axes` |
| That a thing lies in the middle, or nowhere | `place: middle` or `place: none` |
| How sure one phase, one key or one outline is | `evidence` inside each of them |
| What changes about a thing from a date on | `later:`, a list with a date in each entry, and with a new parent, place, rank or material |
| An orbit that is no circle | `eccentricity` beside the radius, and `nearest`, the longitude toward which it comes nearest |
| A day or a month that was once shorter, and a moon that drifts off | `keys` in an orbit or a turn: a date in each, and a radius and a period, or a day |
| Something under way | A place that goes on with dates, from point to point |
| Whose an outline is, and that one comes or goes | A name of its thing, and a name of its own in a layer that grows |
| A happening over a region, and a line through space | An outline in `where`, and points in space in a line |
| A date that leans on another | So long after a thing or a happening starts or ends, or a tick of its clock |
| Time finer than a nanosecond | More digits after the nanoseconds of a date, and a length of time such as `10^-36 seconds` |
| That something was corrected, removed or withdrawn | A record of its own |
| What an author filled in | A record that names a template and its version |
| Rows of data | The kind "set of data" |
| The facts of a region on the date of their measuring, and the rules that work out its past from them, each with a version (R61) | A record for each. What a rule gives back is settled with the research on the data of the Earth |
| What the surfaces of a piece are made of | A material for each of them, in the record of the piece |

And these are refused: an outline that holds nothing or crosses itself, one that passes the half of its globe on its way to the next key, a `zero` that is in doubt by a good part of its period, an orbit inside what it goes round, a height below the middle of a ball, a town on a sun, a plate that never comes to where its outlines are drawn, a field with nothing after it, a happening while nothing was there for it to happen to, a ball for a happening, and a click that is left over from further off than a view can say.

## What others add to the contract

| Piece | Comes with |
|---|---|
| A record for each material, and for each specimen | The change for matter, 0016 |
| The kinds swarm and cloud | The change for deep space, 0017 |
| Ground, props, headings and the tilt | The change for the ground, 0015 |
| Many lives in one town, and the page of the children cut by date and place | The change for lives, 0018 |
| Depth in the view, and what is picked | The change for depth and flights |
| The pace of time of each thing | The main build |

Each of them brings the part that touches `contract/` as a small pull request of its own, and this change holds it against the rest.

## Tests

- Every new refusal has its bad example, with the message and the line.
- Every new form stands in a tiny world, or in a small world inside a test, and the oracle gives its answer in exact numbers.
- The brain agrees with the oracle on it, at random dates and widths.
- The world of 111 records that a stranger wrote from the pages alone is read again at the end, and what it could not say before it can say then.

## Done when

- Each line of [../contract-gaps.md](../contract-gaps.md) is closed, or put off by a decision note that says why it can wait.
- The one command is green.

## Do not

- Do not add a field that nothing reads and no test holds.
- Do not build a stage. What is new to draw is drawn by the change that owns the stage.

## Read first

[design.md](../design.md): "The picture, with six refinements", "Things, happenings and templates", "The engine knows kinds, and never things". Decision notes [D-0005](../decisions/0005-authors-layer.md), [D-0016](../decisions/0016-how-a-recipe-is-written.md), [D-0042](../decisions/0042-what-counts-for-nothing-is-refused.md) and [D-0049](../decisions/0049-what-lies-on-a-plate-goes-with-it.md).
