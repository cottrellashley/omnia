# No land is worked out beside the picture

29 December 2026. For the net of the land ([D-0201](../decisions/0201-the-land-is-a-net.md)), and for `npm run film`.

**More than half of the land that the chip worked out lay beside the picture.** A picture has up to 64 tiles of the land. Each has 34,000 corners, and the chip raised every one of them from sixteen heights. A few centimetres of brick in New York came with nine whole tiles behind the wall.

**Now the brain says which squares of a tile the picture may show, and only those are drawn.** They are a box in rows and columns, with one square to spare on every side. It comes from what the brain works out anyway: which part of level ground a picture shows of each tile, with its hills. In the two tiny worlds 41 and 46 of 100 squares are left. The engine's own thread takes as long as before.

**A corner that lies on one of its page reads five heights in place of sixteen.** The curve comes through that height there, and leans as from one neighbour to the other, so both say the same. It is so for every corner until the net gets finer than the heights, which in New York is at a few hundred metres.

**No picture changed.** Seven views of New York from 6 km down to 25 cm were drawn before and after, 240 x 180 pixels each on the software chip. They are the same in every pixel.

**It is a small gain, and no laptop has measured it.** On the software chip a picture of 25 cm of brick, 240 x 180 pixels large, takes 5.9 s. The land was 0.4 of that. The wall itself takes 3.2, what covers the ground 0.9 to 1.4, and light, shadows and ink 0.8, 0.4 and 0.3. So what would help most there is what [the page on speed](../handoff/speed.md) names first: not to draw a wall that is covered by its sample. A chip that is quick with pixels spends a larger share of its time on corners than this one does.

**A film on a software chip no longer waits for leaves and waves.** They sway while a view stands, and asked for one picture after the other. The film drew each of them before it could go on to the next view. Now nothing sways in a film with `--software`.

How it is held: in `tests/brain/land.test.ts` every place that a picture shows stands on a square that is drawn, with half a square to spare. Less than half of all squares are drawn, and no more than twice as many as the picture has. The strips that the chip is told to draw hold just those squares, and what hangs down at the edges.
