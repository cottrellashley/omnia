# Change 0017: Deep space

- Milestone: 1, part 1c. It is built beside the changes of part 1a
- Needs: change 9 for the brain. Change 14 for depth, which stands on decision note 0090. Change 12 for light and tone, which its pictures go through. The reach by date of change 19 for the growth of our part of the universe
- Needs the owner: to look at the stills. The owner asks for a space that looks awesome and not childish, so it is drawn as nature looks through a good camera, and not in ink
- Gates it moves: 3 for the top of the ruler, and 4 for the first three crossings in scale

## Why

From a system up nothing has a surface. All that is seen are stars, gas, dust and galaxies, up to the edge of what can be seen at all. Without them the zoom leads from the planets into the dark. The owner wants this part to feel as it does in Cosmoscope: smooth, fast, and full of things to fly past.

## Build

In this order. Each piece comes into `main` by itself once it is green. The first two are in.

1. **How a recipe says it**, in `contract`: the kinds swarm and cloud ([D-0120](../decisions/0120-swarms-and-clouds-by-rule.md)).
2. **Where each member lies**, in `contract`: three numbers from 0 to 1 become a place, by the shape of the swarm. A swarm is cut into cells by how bright its members are and by where they lie. All members of a cell go round together. The cook hands the rule on, and counts swarms and clouds for how far a thing reaches, how bright it is and what there is to see of it.
3. **What a picture needs**, in `engine/brain`: which cells of each swarm can be seen from where the eye stands, where each of them lies at the date, and how much light the picture takes in, so that a picture shows about as many stars in the middle of a galaxy as at its edge.
4. **The laying out of the stars**, on the chip: for every picture anew, by the rule, from the cells that the plan names. Nothing of it is loaded, held or sent, so no picture ever waits for a star.
5. **The stage**, in `engine/stages`: stars as points of light in their true colours, galaxies as small discs that lean every way, the glow and the dust of a galaxy, and the light of all the stars that are too faint to be told apart.
6. **The top of the ruler**: our part of the universe at the size that it had at the date, and beyond it a labelled diagram, with a ring for each age.
7. **The tiny worlds**: stars, gas and dust in the galaxy of the first, and galaxies in its universe. In the second, a planet with rings.

## Tests

- Half of all members lie within the half that the recipe gives. Each halving of the light holds as many as D-0120 says. The same seed and date give the same places on every run.
- **The oracle lays out a whole small swarm, member by member, and looks at each one.** Every star that it sees in a picture is in a cell of the plan, at the same place within 0.1 pixel, at random dates, widths and angles.
- Through a zoom from the whole of our universe into a system, no star comes or goes at once: its light changes by no more than a stated share from one picture to the next.
- Ten times as many stars ask the chip for no more draws.
- Over the whole ruler and at every date, a picture is never empty.
- Photographs of a galaxy from outside, of the sky from inside it, of the web of galaxies, of rings, and of the top of the ruler.

## Done when

- In the first tiny world a person can zoom from the planets out through the stars and the galaxy to the edge of the visible universe and beyond, and back, at any date.
- What it costs the chip is counted, and stands in [limits.md](../limits.md) as a proposal.
- The one command is green.

## Do not

- Do not build the view, the flights or the glide. They are change 14.
- Do not send a star over the line. What a rule can make is made where it is needed.
- Do not put a number of our own galaxy into the engine. It stands in a recipe.
- Do not take the lists of stars that OpenSpace holds. They are not free to use. The true stars of the night sky come from another catalogue ([D-0250](../decisions/0250-lights-found-one-by-one.md)).

## Read first

[design.md](../design.md): "Four stages draw everything", "Crossings", "The kinds of asset". Decision notes [D-0120](../decisions/0120-swarms-and-clouds-by-rule.md), [D-0004](../decisions/0004-fast-time.md), [D-0024](../decisions/0024-what-shows-on-the-way-in.md) and [D-0080](../decisions/0080-how-a-place-is-added-up.md). [plan.md](../plan.md): "Part 1c".
