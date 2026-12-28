# The checks are quicker

28 December 2026.

The tests in `tests/draw` share one browser and one page now. To build all that draws takes a software chip about 20 s, and thirteen files did so one by one. Together they took 460 s on a machine in the cloud, and take 190 now. The files that draw run in one process for this, and `tests/draw/kept.ts` hands the page on.

- The test of the brain's speed runs by itself, after the other tests. Beside three others it had failed on GitHub by a hair, though the brain was no slower than on `main`.
- The one command names the files of tests that took the longest.
- A pull request keeps its turn to merge for as long as its checks run ([D-0058](../decisions/0058-the-larger-one-goes-first.md)).
