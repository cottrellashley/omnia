# A chip that slows itself down to save power

29 December 2026.

The owner's MacBook Pro lost its 120 pictures a second now and then where nothing in the picture had become dearer. An Apple chip with little to do slows itself down, until a picture takes it nearly as long as that picture stands. Omnia took such a chip for one that is too slow. Four things change that.

**A picture may take the chip as long as it stands.** That is 8.33 ms at 120 a second, and it was 6.75 ([D-0215](../decisions/0215-a-few-pixels-before-the-pictures.md)). If pictures come late on a chip that is nearly full, pixels give way first.

**The pictures at rest no longer count for the pace,** and neither does the first one of a move. The chip is at its slowest there.

**The first picture of a move takes the glow over from the one that stood.** It was worked out whole before, which took the chip about 16 ms instead of 5 ([D-0167](../decisions/0167-a-glow-in-parts.md)).

**Pictures that pile up on the chip cost a few pixels.** Without this, the last of a pile at 5 km over New York was seen 44 ms after it was drawn. Now it is 18.5.

A whole ride on that Mac had 120 pictures a second for 97 to 100% of every leg, and no gap over 18.1 ms. It was 90% on the way in to New York and 86% on the way back out. The pictures had all their pixels, but for a stretch from 4 km to 50 m on the way in and from 10 to 1,000 km on the way out, where they had 80%.

**The first picture of a first visit comes after 1.2 s on that Mac, and it was 1.7.** The ball in it knows only the looks of sea, land, ice and a star, and the plain one. A chip builds that in half the time. The others follow behind the pictures ([D-0166](../decisions/0166-the-first-picture-waits-for-a-globe-alone.md)).

**The code of the page is asked for in one go, and kept** ([D-0020](../decisions/0020-where-the-pages-are-published.md)). A browser heard of the 11 files one after the other, and fetched all of them again at every visit. In a trial on a machine in the cloud, over a line of 15 Mbit/s with a round trip of 60 ms, the workers of the engine were there after 0.4 s in place of 0.75, and a second visit fetched only the page itself. What the rig measures with is still fetched anew each time.

**The ride can do two things more** ([slowest.md](../slowest.md)). It goes over a slow line where it is asked to, and it says which functions keep the engine's own thread busy, on whichever leg is asked for. And its table of passes no longer believes a time that an older picture left behind.

**Each cell of a swarm is counted once for a picture.** Far out among the galaxies the plan of a picture takes 2.8 ms instead of 3.1, on a machine in the cloud.

No measure laptop has run any of it.
