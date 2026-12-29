# Smoother on the way in to New York

28 December 2026.

Two whole rides on the owner's MacBook Pro showed two things on the way in from space to a wall.

**From 11 km down there were 60 pictures a second, though the chip had room for 120.** The town comes out of the ground between 12 and 6 km, and that is hard for a third of a second. The engine took it for a wrong step and waited for 4 s, and by then the way was over. Now it tries again after half a second, where 120 a second had held before and the pictures have only become harder ([D-0092](../decisions/0092-as-sharp-and-as-smooth-as-the-screen.md)).

**A third of the pictures counted as coarse.** The same ride was played through on a machine in the cloud, with the real pages and an imitated line. Nearly all that was missing lay at the rim, and left the picture within 150 ms. Nobody asks for that, on purpose. But some finer ground did come late, because it was asked for after everything round the picture. Now it is asked for before that ([D-0066](../decisions/0066-the-order-of-loading.md)). Over a line of 100 Mbit/s and 40 ms, 74 pieces of ground come late on the whole way in, and it was 121. Over one of 30 Mbit/s and 60 ms it is 134, and it was 221. Over one of 300 Mbit/s nothing changes: it is about 50 either way, and nearly all of them right after the start.

Then the large join of that day was measured on the same machine, and that showed two more.

**From 11 to 6 km a picture took 9 ms of the chip.** The globe was worked out a second time under all of the ground, also where nobody sees it, and streets were painted far past the edge of the picture. Now both are done only where they show: 6.6 ms at 6 km, and 7.1 at 11 ([D-0169](../decisions/0169-the-ball-under-the-ground.md)). No pixel of any picture changed.

**On the way back out Omnia fell to 30 pictures a second, with a sixth of the pixels, and stayed there.** The chip was not too slow. On its way out of New York nobody is left in the streets, and the step that looks for people ran without any work. A chip may write no time down for such a step, so the time of an older picture still stood there. The engine believed it, and thought that a picture took three seconds. Now that step does not run where there is nobody, and no time is believed that an older picture left behind (`engine/gpu/timers.ts`).

**Bare sea showed for a moment where there is land.** That was so on a globe whose picture from above had not come yet, though the coarser land under it was there. Now that land shows.

**The first visit of all is shorter.** Before the first picture 10 shaders are built, and it was 15. Building them takes 1.06 s, and took 1.76. A link into New York waits only for the shaders that its own picture is drawn with ([D-0166](../decisions/0166-the-first-picture-waits-for-a-globe-alone.md)).

No measure laptop has run any of it.
