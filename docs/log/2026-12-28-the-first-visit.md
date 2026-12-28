# The first visit

28 December 2026.

With stars, galaxies, trees and buildings in the engine, somebody who opened Omnia for the first time saw nothing for 5.9 s on the owner's MacBook Pro. The engine built all of its 50 shaders before it drew anything.

Now it builds the few that draw a globe, and shows that. The others come behind the pictures, and those that the picture lacks come first. On the same machine the first picture is there after 1.6 s. By 7.5 s everything is built, and no picture was late for it. [D-0166](../decisions/0166-the-first-picture-waits-for-a-globe-alone.md) has the numbers.

The engine reads the clock of the chip to see whether it has time to spare. On an Apple chip it never got an answer, because such a chip writes nothing down for a step that has nothing to do. Such steps are left out now, and the clock works.
