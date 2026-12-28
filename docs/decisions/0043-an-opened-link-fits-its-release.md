# D-0043: An opened link is held against its release

- Date: 28 December 2026
- Status: accepted, for version 0 of the contract. [D-0047](0047-a-drag-and-the-place-under-the-eye.md) took the date of a ride out of a view, and so out of the table below. One part is assumed until the owner confirms it: question 28 in [open-questions.md](../open-questions.md). [D-0032](0032-the-directory-cover-and-the-record.md) settles the first two points under "What it gives up"
- Decided by: the agent that searches for faults
- Raised by: a search for faults in the merged plan, before the loader and the page were built. A link was read for its form alone, and whatever had the form of a view went on to the brain

## Decision

**A view that comes from outside is held against the release before it is shown.** That goes for a link, and for every action that opens a view. The views in recipes are held against the same rules, by the same code. So the first view of a release always opens.

| What is wrong | What shows it |
|---|---|
| A width off the ruler. That of a click which is still left over counts too | The root of the release, at once |
| A date before the start of the release, or after its present | The root of the release, at once |
| A thing that is not in the release: the chosen one, or the one that a click has kept in detail | The directory, which has no page for it |
| A place where there is no ground, or on a plate that no map of that ground has | The outsides of the things on the way to it |

**The root of a release holds its start,** beside its present. That is the instant at which the root of the tree starts.

**A link that is wrong opens the first view, and the page says in plain words what was wrong with it** (assumed: question 28). An action that gives such a view changes nothing, and is answered with the same words. No view is put right in silence.

**A link that was made in another release is not wrong for that.** It opens in the release at hand, as question 6 says. From then on the view names this release, because its pages are looked up there.

**The same view is always written as the same link.** A view holds each layer and each mark once, in the order of their names. A recipe or a link may give them in any order. One that is given twice is refused.

## Why

- Fifteen links were made with something wrong or odd in each, and all fifteen were read with nothing said. One asked for a thing that no recipe describes, one for a width of 1e300 metres, and one for a plate that no map has. After the one with the last day that a number can hold, the code stopped with "This date is too far from day 0 to be exact".
- Every cook makes a new release. Links to a thing or a plate that has gone since will be common, and not only a slip of somebody who types one.
- The start of a release stood only in the recipe of the root of its tree, and in no page. So a date before the Bang could not be told from a sound one.
- Two views that differed only in the order of their layers had two links, and did not count as equal.

## What it gives up

- **A layer that no map has is not found out yet,** nor a mark on a thing that is not in the release. Both show nothing. A view keeps its layers when another body is chosen, so a layer is wrong only where no map of the whole release has it, and no page lists them all. Change 0008 writes the pages, and settles whether the root or the index of names lists them.
- **No page holds the outside of the root of the tree yet,** because nothing holds that thing. This check needs it: without it, a view of the root itself looks like one of a thing that is not in the release. Change 0008 settles where it lies.
- The loader has to tell an answer that there is no such page from a dead line. Change 0010 builds it.
- An old link to the very first instant opens the first view, once a later release starts later. In milestone 2, what a release has corrected or removed gets a rule of its own, which comes before this one (gate 21).
- A link counts its date from day 0 of the release that it was made in. So day 0 has to stay where it is from one release to the next, and nothing checks that yet.

## What it changes

`contract/opened.ts` is new, and the check of recipes in `contract/fit/views.ts` uses it. `contract/release.ts` gains the start. `contract/view.ts` puts layers and marks in order. `docs/design.md`: "The view" and "What a release is". `docs/changes/0011-actions-and-page.md`. `docs/open-questions.md`: question 28. `docs/glossary.md`.

## How it is tested

- `tests/contract/opened.test.ts` opens views at the very ends of the ruler and of the time of both tiny worlds, and one step past them. Each sort of wrong view gets its words, and every view that a recipe gives opens as it is.
- `tests/contract/bad` holds the same slips in recipes.
- 10,000 random views go to a link and back unchanged, with the words of the link in two orders.
- Change 0011 opens wrong links in the page.
