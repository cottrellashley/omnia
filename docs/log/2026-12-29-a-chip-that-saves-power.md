# A chip that slows itself down to save power

29 December 2026.

The owner's MacBook Pro lost its 120 pictures a second now and then where nothing in the picture had become dearer. An Apple chip with little to do slows itself down, until a picture takes it nearly as long as that picture stands. Omnia took such a chip for one that is too slow. Three things change that.

**A picture may take the chip as long as it stands.** That is 8.33 ms at 120 a second, and it was 6.75 ([D-0215](../decisions/0215-a-few-pixels-before-the-pictures.md)). If pictures come late on a chip that is nearly full, pixels give way first.

**The pictures at rest no longer count for the pace,** and neither does the first one of a move. The chip is at its slowest there.

**The first picture of a move takes the glow over from the one that stood.** It was worked out whole before, which took the chip about 16 ms instead of 5 ([D-0167](../decisions/0167-a-glow-in-parts.md)).

And two things beside it:

**Each cell of a swarm is counted once for a picture.** Far out among the galaxies the plan of a picture takes 2.8 ms instead of 3.1, on a machine in the cloud.

**The ride can say which functions keep the engine's own thread busy,** on whichever leg of the way is asked for ([slowest.md](../slowest.md)).

No measure laptop has run any of it.
