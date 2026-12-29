# Less to do for each picture

29 December 2026.

A ride over the whole way on the owner's MacBook Pro found three places where the pictures stood still or something was missing. All three had one cause.

**A browser is given one shader at a time** ([D-0166](../decisions/0166-the-first-picture-waits-for-a-globe-alone.md)). It reads shaders on the thread that also hands the pictures to the chip, and it reads all that it was given at once in one go. On the way in to New York the pictures stood for 34 to 49 ms, 30 m above the street, because six shaders for matter came there together. Right after the first picture of a first visit they stood for 75 ms, while eleven for deep space came together.

**What draws matter is built long before anybody comes to it.** It was begun 30 m above the street and took some five seconds, so a wall showed nothing of its inside from 0.5 m down to 0.5 mm.

**The pictures of a sample of matter are given back once nobody sees one** ([D-0168](../decisions/0168-room-by-need.md)). In a window of 3,024 x 1,720 they take 273 MiB on the chip, and they stayed there for good.

**The engine looks half as often for what to load, where nothing is missing** ([D-0160](../decisions/0160-the-order-of-loading-in-parts.md)). Close to a wall in New York that search took most of the time of the engine's own thread, for pages that it already had. On a machine in the cloud a picture there took 9.4 ms of that thread in the middle, and now takes 3.2. In a model of the way in to New York nothing comes later for it.

**The map of all clouds goes to the chip in strips** ([D-0073](../decisions/0073-clouds-of-a-real-sky.md)), 1 MiB of its 36 with each picture.

**The ride goes on through the wall, down to its atoms and back.**

**Over `--line` the ride now has a server of its own, which serves as the host of the public page does.** The line that it imitated before let the browser ask for six files at a time, where the real host takes any number at once. It also told the engine that each file had come after about a millisecond, so the engine took the line for full and asked for ever less. The public page suffered from neither ([D-0216](../decisions/0216-a-host-that-answers-unevenly.md)). On the way in to New York 238 files came, where the public page brings 1,352. All numbers over `--line` from before are void. In every ride the browser now also keeps what it was sent, as it does for a visitor. Before, a file that the page asked for ahead came twice.
