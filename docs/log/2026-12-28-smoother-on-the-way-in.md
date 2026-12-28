# Smoother on the way in to New York

28 December 2026.

Two whole rides on the owner's MacBook Pro showed three things on the way in from space to a wall.

**From 11 km down there were 60 pictures a second, though the chip had room for 120.** The town comes out of the ground between 12 and 6 km, and that is hard for a third of a second. The engine took it for a wrong step and waited for 4 s, and by then the way was over. Now it tries again after half a second, where 120 a second had held before and the pictures have only become harder ([D-0092](../decisions/0092-as-sharp-and-as-smooth-as-the-screen.md)).

**The plan of a picture took longest from 11 to 2 km.** Most of that went into asking, for each page of buildings, whether the picture shows it. Now each page is asked about once, and the corners of the picture are worked out only for the few pages that have to be held against them. A plan of such a picture takes 1.4 to 2.4 ms on a machine in the cloud, and took 3.0 to 5.8.

**A third of the pictures counted as coarse.** The same ride was played through on a machine in the cloud, with the real pages and an imitated line. Nearly all that was missing lay at the rim, and left the picture within 150 ms. Nobody asks for that, on purpose. But some finer ground did come late, because it was asked for after everything round the picture. Now it is asked for before that ([D-0066](../decisions/0066-the-order-of-loading.md)). Over a line of 100 Mbit/s and 40 ms, 74 pieces of ground come late on the whole way in, and it was 121. Over one of 30 Mbit/s and 60 ms it is 134, and it was 221. Over one of 300 Mbit/s nothing changes: it is about 50 either way, and nearly all of them right after the start.

No measure laptop has run any of it.
