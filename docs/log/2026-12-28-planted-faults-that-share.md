# The planted faults share a copy, and the search for tiles is quicker

28 December 2026.

`tests/verify/planted-faults.test.ts` was the longest file of its share, at about 4 minutes on GitHub. Each of its 19 faults had a copy of the repository and a whole run of the one command. The faults that a check finds by reading now share one copy, and those in what is drawn run only the share that draws. On the machine that made this change it takes 34 seconds.

Whether a tile lies in the picture is worked out without making lists that are thrown away at once. The result is the same. On the same machine the whole order of loading took 17 to 20% less for it.
