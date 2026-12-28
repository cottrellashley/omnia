# D-0042: What counts for nothing in a recipe is refused

- Date: 28 December 2026
- Status: accepted, for version 0 of the contract. It adds to [D-0016](0016-how-a-recipe-is-written.md). [D-0023](0023-pages-and-grids-of-distances.md) settles what lies inside an outline that crosses itself
- Decided by: the agent that searches for faults
- Raised by: a search for faults in the merged contract. Thousands of broken recipes were tried on it. None of them stopped the check, but fourteen sorts of slip passed with nothing said

## Decision

**What a recipe gives counts for something at some date, or it is refused.** A fact that nobody could ever see is most often a date with a digit wrong. Each of these now gets a message on its own line.

| The slip | What became of it before |
|---|---|
| A name that was in use only before the thing was there, or after | Nobody would have seen the name |
| A phase of a ball, a key of a map, a line or a turn of a plate that comes after the life it belongs to, or that the next one has replaced before that life starts | It would never have been drawn |
| A map finer than its globe can be cut, or one whose smallest thing is wider than the globe | No count of levels would have fitted it |
| An effect that starts before the happening that causes it | The ground would have changed before its cause |
| A second descent of one thing | Only one of the two would have been read |
| One origin named twice in a descent | Its share would have counted twice |
| Two things that each came from the other, or a longer circle of them | A thing would have been its own origin |
| A line whose dates run back | A piece of it would have been drawn before the line had come that far |

**No two places in a row lie right across the globe from each other.** Every way between them is as short as every other, so there is no line to draw. That holds in an outline, in a line, and from one key to the next in a layer that grows. The message asks for a place between the two, or a key.

**A length of time has as many digits as its source gives,** up to 30 after the point, and it is rounded once. Nine was the most before, and the periods of orbits often have more.

**A slip in the YAML gets plain words too.** Ten common ones reached the author in the words of the package that reads the file, such as "Unexpected flow-map-end token in YAML stream".

**These are left alone, because they can be meant.**

- An effect of a thing that starts before the thing does. A canal cuts its bed before it opens.
- An origin that ended before what came from it began.
- A part that outlasts its happening. A crater is a trace.
- A place that stands twice in an outline.
- An outline that crosses itself. The kind that draws outlines has to say what is inside such a one.

## Why

- D-0016 refuses what is not known, so that no fact is lost in silence. A fact that never shows is lost in the same way.
- The person who writes a recipe has never seen the engine. The check is the one place that can tell them, because a cooked block with a phase missing looks like one that never had it.
- The middle of two places that lie right across from each other is the middle of the globe, and dividing by its length gives no number.

## What it gives up

- A recipe cannot keep a date outside the life of its thing for later use. A comment can.
- The check does more work for each record. It has not been timed on a large block.

## What it changes

`contract/`: the new checks are in `contract/fit/counts.ts` and `contract/fit/lives.ts`, and the plain words for YAML in `contract/recipes.ts`. `Calendar.years` takes a fraction. `docs/design.md`: "Things, happenings and templates".

## How it is tested

- `tests/contract/bad` holds an example of every slip in this note, with the messages that it must get and the lines that they must name.
- Both tiny worlds still pass, and pass again with any one happening taken out.
- `tests/contract/time/life.test.ts` holds lengths of time with ten digits and more, worked out apart from the code.
