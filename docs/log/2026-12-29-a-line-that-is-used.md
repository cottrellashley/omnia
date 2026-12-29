# A line that is used

29 December 2026.

On the public page the way in to New York was blurred, though the line was free. Two things change that.

**The loader no longer takes a late page for a full line** ([D-0216](../decisions/0216-a-host-that-answers-unevenly.md)). The public host takes another time for each file: 130 ms in the middle, and up to 631. The loader held each against the fastest, and asked for ever less. In a model of the way in, over a line of 100 Mbit/s with such a host, 264 files came where 1,420 were wanted, and 75% of the ground was half a level too coarse. Now it is 2%.

**The houses of a city are asked for a second ahead** ([D-0224](../decisions/0224-what-stands-on-a-ground-comes-early.md)). They all come out within half a second, and nothing stands in for a house that is late. Over a line of 30 Mbit/s a picture between 15 and 1 km lacked 50 pages of them in the model. Now it lacks 11.

These are numbers of a model, with the real brain and the real loader in it. The ride over the public page comes next ([slowest.md](../slowest.md)).
