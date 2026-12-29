# Three tests of the brain get their small worlds in seconds

29 December 2026.

One full check of `main` was red, for commit 150eb4c8, and the two after it were green. `tests/brain/lamps.test.ts` had not cooked its worlds within a minute. The machine was slower than usual by half. But the test took 49 seconds for that on a machine that did nothing else, so it stood near its limit from the start.

It cooked tiny world one twice, with all the maps of its planet as fine as they get, and looks only at the lamps of one town. Its maps are four times as coarse now, as in many other tests, and the second cook goes on from the first. On the machine of the agent that takes 6 seconds in place of 49.

`high-ground.test.ts` and `under.test.ts` had the same limit and cooked in the same way. They have coarser maps too. The first takes 10 seconds, and in the slow run it took 72.

What the tests ask for is the same as before. No limit was changed.
