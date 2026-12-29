# Change 0020: The near ground, drawn

- Milestone: 1, part 1c
- Needs: change 15 for the pages, change 12 for the pass of light, and change 18 for who is drawn at a date. It comes into `main` in small pieces
- Needs the owner: the look is chosen, ink and colour. The owner's eye says whether the stills are right
- Gates it moves: 3, 8, 14, 17 and 22, in what they ask of a picture close to the ground

## Why

On 28 December 2026 the owner chose ink and colour for everything close to the ground: the real city, building by building, as an illustration. On the same day the owner asked for all of New York, in one zoom from the whole Earth down to a wall. Change 15 puts the city onto pages. This one draws them, at the one angle from which the ground is seen.

## Build

In `kit`, `engine/brain`, `engine/plan`, `engine/load`, `engine/run`, `engine/stages/ground`, `engine/shared` and `engine/draw`.

- **Buildings.** A worker makes the faces of all buildings of a page, and keeps what the one angle never sees for the shadows alone. The chip draws each face as four corners. Who is there at a date, and where, it finds out from the table of the page.
- **Walls and roofs.** Every sort of wall and of roof that the kit names has a look of its own: windows with their depth, courses, blades, panes, tiles and felt. Where a window is smaller than a pixel, its mean is drawn, so that nothing flickers. A flat roof has on it what is usual in its region, inside a low rim that the chip paints ([D-0218](../decisions/0218-what-stands-on-a-flat-roof.md)).
- **Walls close by.** From where a pixel is smaller than 7 cm, frames, sills, hoods and single bricks stand out of a wall, with their shadows. So do shops with their goods, signs and blinds, iron stairs, and what stands on a level roof. Each pixel works that out, so nothing is loaded ([D-0173](../decisions/0173-a-wall-close-by.md)).
- **Cover as lines.** Parks, streets and water come as lines on the pages of what stands on the ground. The chip draws them flat, layer over layer, into a picture of the ground as the eye sees it. The land then takes its colour from there. So a kerb is sharp at every width.
- **Bridges.** Each has a deck at its true height, with its towers and whatever holds it. Cables and rails are drawn as rods that face the eye. At night its road is lit, and lamps hang along its cables where a recipe says so ([D-0209](../decisions/0209-a-bridge-is-told-by-its-deck.md)).
- **Heights.** The brain names the tiles with heights of a picture, and the land is drawn as a net over them. Two tiles that meet have no gap between them.
- **Shadows of the lamp.** Everything close to the ground is drawn once more as the brightest lamp sees it. The pass of light asks that picture how much of the lamp a place sees. The chip lays its pixels over what the eye sees, so they are as fine as they can be ([D-0176](../decisions/0176-the-lamp-shows-what-the-eye-sees.md)).
- **Paint.** The pass of light lays one paint on the whole ground, from the globe down to a wall: the grain of a wash, and long strokes on water. It lies on the ground, and keeps its size in the picture ([D-0175](../decisions/0175-one-paint-for-every-scale.md)). A line of ink runs along every shore.
- **Ink.** One pass finds the lines in the picture that all stages have filled: where one thing ends before another, and where two sides meet. It comes after the light and before the finish.
- **Night.** Windows are lit by chance, and lamps shine once the brightest lamp of the sky is down. Each street lamp and each car lays its own light on the ground, and walls and trees have some of it ([D-0178](../decisions/0178-each-lamp-lays-its-own-light.md)).
- **Themes.** One of five draws the Earth, and each is a row of numbers for the same program ([D-0174](../decisions/0174-a-theme-is-a-row-of-numbers.md)).
- **The lean.** On the way in the eye leans back from straight above to 45 degrees, and what is in the middle of the picture stays there ([D-0101](../decisions/0101-how-the-eye-leans-and-which-way-is-up.md)). After a drag has let go of a town, the view keeps how high the place under the eye lies ([D-0205](../decisions/0205-a-view-keeps-how-high-its-place-lies.md)).
- **The way from above.** The ground close by rises out of the picture from above, between a width of 12 and of 6 km ([D-0204](../decisions/0204-the-ground-rises-out-of-the-picture.md)). Its streets and parks come out after its houses, from 8 to 4 km ([D-0208](../decisions/0208-the-streets-come-out-after-the-houses.md)). Along its rim it goes over into that picture at every width ([D-0206](../decisions/0206-a-ground-goes-over-into-its-ball.md)).
- **Wide views.** Where a house is under three pixels, a page holds blocks with the mean height and colour of their houses, and the towers that still stand out.

## Tests

- A picture on the software chip shows each building of a small town where the oracle says that it stands, on three dates: before it is built, while it stands, and after it is gone.
- The cover under any point of a picture is that of the recipe: the highest layer that is there at the date.
- The heights that the net shows lie as near to the true ones as their level promises, and no hole shows between two tiles.
- A place lies in shade where a ray to the lamp meets a building, and in light where none does, but for the places within two pixels of an edge.
- A line of ink lies where the depth jumps, and nowhere on an even wall, also where that wall runs away from the eye.
- The same view gives the same picture twice, and a view that pans by whole pixels moves the pattern of the ground along with it.
- Photographs: a small town by day, at dusk, and from three widths.

## Done when

- A made-up town of one of the tiny worlds is drawn from its pages by the engine as it runs in a page, with all of the above.
- The real city is drawn from its pages, and the owner has seen the stills.
- The tests above hold, and the one command is green.
- The rig has a view of a town, and the steps for the two measure laptops are written down.

## Do not

- Do not draw anything of our own world by name. A city is data.
- Do not let a picture wait for a page, for a shader or for the chip. What is not here yet is left out, and comes in softly.
- Do not add a second angle, or a way to turn the ground by hand.

## Read first

[design.md](../design.md): "One surface, from orbit to a street", "The middle of the zoom" and "Lives long and short". Decision notes [D-0070](../decisions/0070-the-picture-that-every-stage-fills.md), [D-0103](../decisions/0103-what-the-one-angle-never-sees.md), [D-0105](../decisions/0105-buildings-on-pages.md), [D-0131](../decisions/0131-who-is-drawn-and-when.md) and [D-0132](../decisions/0132-the-chip-finds-who-is-there.md).
