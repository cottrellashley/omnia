# Change 0007: The photographs

- Milestone: 0
- Needs: change 4
- Needs the owner: no
- Gates it moves: it is how every gate about a picture is held from now on

## Why

A picture has no oracle. It is held by comparing it with its last approved picture, so a change that alters a picture has to say so.

## Build

In `tests/photographs`.

- A list of views. Each entry is a view, a window, and a reason for being on the list.
- Each view is drawn settled, on the software chip, at phase zero of the beat, and compared with its last picture.
- Pictures are drawn small at every change: 320 x 180. They are drawn at full size on a measure laptop at the end of each part.
- A set of last pictures is kept for each stack, and pictures are compared only within a stack.
- A change that alters a picture replaces it on purpose, with one command, and its pull request shows the old and the new.
- The time the photographs take is printed by the one command. If it passes ten minutes, the list is split by a decision note.
- Try the screenshot comparison of the test tool already in use before writing a harness.

## Tests

- A planted shift of one pixel is caught.
- A planted change of one step in 8 bits over 1% of the picture is caught.
- Two runs with no change give no difference.

## Done when

- The lit ball of change 4 is the first view on the list.
- The one command runs the photographs and is green.

## Do not

- Do not compare a picture from the software chip with one from a laptop.
- Do not approve a changed picture without a line in the pull request that says why it changed.

## Read first

[plan.md](../plan.md): "Milestone 0", "How the work is done". [gates.md](../gates.md): "Where a gate runs".
