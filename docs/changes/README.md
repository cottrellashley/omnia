# The changes

A change is one small piece of work that leaves the one command green. This folder holds a page for each of the first fourteen. Changes 1 to 7 are milestone 0, and changes 8 to 14 are part 1a of milestone 1. Change 14 was written after the owner's words on how moving is to feel (R37), and comes before change 13. [../status.md](../status.md) says which is next.

| No. | Change | Milestone | Needs the owner |
|---|---|---|---|
| [0001](0001-repository-and-checks.md) | The repository and its checks | 0 | No |
| [0002](0002-exact-time.md) | Exact time | 0 | No |
| [0003](0003-contract-and-oracles.md) | The contract at version 0, the oracles, and two tiny worlds | 0 | No |
| [0004](0004-chip-layer.md) | The chip layer in its worker | 0 | No |
| [0005](0005-the-rig.md) | The rig and its ten trials | 0 | No. The runs on the laptops are for change 6 |
| [0006](0006-the-look-moving.md) | The look, on paper and moving | 0 | Yes: to run both laptops and to judge the look |
| [0007](0007-photographs.md) | The photographs | 0 | No |
| [0008](0008-the-cook.md) | The cook, the directory and the proof of cover | 1a | No |
| [0009](0009-the-brain.md) | The brain | 1a | No |
| [0010](0010-the-loader.md) | The loader and its faults | 1a | No |
| [0011](0011-actions-and-page.md) | The actions, the first notices and a plain page | 1a | No |
| [0012](0012-surface-far.md) | The Surface stage at its far levels | 1a | No |
| [0013](0013-system-and-first-crossings.md) | The System stage and the first crossings | 1a | Only for the exit of the part: to run both laptops |
| [0014](0014-depth-and-flights.md) | Depth in space, the glide and flights | 1a | No |
| [0015](0015-the-near-ground.md) | The near ground, in the cook | 1b | No |
| [0016](0016-into-matter.md) | Into matter: from a surface through its material down to the last diagrams | 1b | To look at the first pictures |
| [0017](0017-deep-space.md) | Deep space: stars, a cloud, and the top of the ruler | 1c, beside 1a | To look at the stills |
| [0018](0018-lives.md) | Lives that come and go | 1c | No |
| [0019](0019-what-a-recipe-could-not-say.md) | What a recipe could not say | 1a to 1c, gap by gap | No |
| [0020](0020-the-near-ground-drawn.md) | The near ground, drawn | 1c, piece by piece | To look at the stills |
| [0021](0021-the-block-through-time.md) | The block through time | 1 and 2, piece by piece | To look at the ages of the Earth |
| [0022](0022-bring-in-what-is-open.md) | Bring in what is open. To be done before anything new | 1 | Only to upload the pack of New York |

## How a change is done

1. Read the page of the change, and the sections of the design it names.
2. Read [../open-questions.md](../open-questions.md). If the change rests on an answer marked "ask before" this change, ask the owner first.
3. Work on a branch named `change/NNNN-short-name`.
4. Write the tests with the code. A decision is tested against its oracle, or against properties that must always hold.
5. If the change alters the contract, a limit or a pass mark, write a decision note and update the documents in the same change.
6. Run the one command. It must be green.
7. Open a pull request. Its text says what the change proves, which gates it moves, which photographs it altered and why, and what is left for the owner.
8. Add a page to [../log/](../log/README.md), and mend what [../status.md](../status.md) says, in the same pull request.

## When a change is done

- Every item under "Done when" on its page holds, or the pull request says plainly which does not and why.
- The one command is green on a clean copy of the repository.
- No number is claimed as measured unless a file in `docs/measurements` holds it.
- Nothing was built that the page lists under "Do not".

## After change 13

The agent that finishes change 13 writes the pages for part 1b, from [../plan.md](../plan.md), [../contract-gaps.md](../contract-gaps.md) and what was learned, and begins on them at once. Each later part is planned the same way: its changes are written down when the part before it is built, and not earlier. Only the exit of a part waits for the laptops. If a number comes back bad, what it blames is mended before more is built on that ([D-0052](../decisions/0052-the-build-goes-on.md)).
