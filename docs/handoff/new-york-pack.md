# All of New York, in a pack

For whoever goes on with this and has only the repository. Written on 29 December 2026. [new-york.md](new-york.md) tells of the way down to New York as a whole, and this page of the pack alone.

## What it is

The page shows a square of New York 13 km wide, which lies in `content/new-york`. All five boroughs with every date since 1624 are too large for the repository and for a build. So their pages are made beforehand and lie in a **pack**: one file on a release of this repository. A build fetches the pack that fits, and where none fits it says `NO PACK.` and shows the 13 km. [D-0157](../decisions/0157-a-whole-city-comes-in-a-pack.md) says why, and [CONTRIBUTING.md](../../CONTRIBUTING.md), "A whole city in a pack", says how one is made.

## What works

- The cook makes the pack out of the recipe: 1.2 million solids of today, 0.4 million of those that are gone, their trees, and people, carts, cars and ships of every date. The last count was 43,089 pages in 463 MB. Our whole universe was cooked and proved with it.
- A build takes a pack in, checks it, and falls back by itself. `tests/cook/packs.test.ts` holds that.
- The pack that was made last has the key `86cef1ff9fcc6638`. It stands in [town.pack](../../content/new-york/town.pack), and `tests/content/packs.test.ts` fails when a change needs another one. Its message says what to do.

## What is not done

1. **The release.** When this page was written, the owner had the files and had not uploaded them yet. The sha256 of that pack begins with 780a62ff. Look at the [releases](https://github.com/cottrellashley/omnia/releases) first. If there is none with the tag `new-york`, the steps are below. An agent may not be allowed to write releases, and then the owner does it by hand.
2. **A look at the public page after that.** The log of the build has to say `comes out of the pack`. Then look at 1700, 1800, 1900, 1950 and today, from 11 km down to a wall.
3. **The runways of Kennedy and LaGuardia, and the sand of Coney Island.** The pack that was given out has none. They are one more file of the recipe, for airports and beaches. It comes into the folder with the scripts of this page from the branch `claude/project-thread-gkcc4p`. Whoever makes the next pack copies it into the folder `ground` of the recipe, without its `.txt`. The key stays. On the day of this page such a pack lay ready in `ground/next-pack` of the shared folder, with its recipe. It can take the place of the first two files on the release at any time.
4. **Packs that GitHub cooks by itself.** The change is written and not merged: [packs-cooked-by-github.patch.txt](new-york/packs-cooked-by-github.patch.txt), against `main` of 28 December. It adds a workflow that cooks a missing pack from `recipes.tar.gz` of the release and puts it there. It needs the release first, and the owner's word, because it lets a workflow write to releases.

## How the release is made

Two files, on a release with the tag `new-york`:

- `<key>.tar.gz`, the pack, by `tar -czf <key>.tar.gz -C cooked/packs/<key> .`
- `recipes.tar.gz`, the whole recipe that it was cooked from. **It lies nowhere else once the shared folder of the first agents is gone.** So upload it even where the pack no longer fits: a new pack is cooked from it.

By hand: open the [page for a new release](https://github.com/cottrellashley/omnia/releases/new?tag=new-york&title=All+of+New+York), paste [the text with the terms and all credits](new-york/release-text.md), drop both files onto the field for attachments, wait until they are up, and press "Publish release". GitHub takes files of up to 2 GB there. The recipe is made from OpenStreetMap, so it stays under the Open Database License, and neither file may go into the repository. On the day of this page both files lay in `ground/release-new-york` of the shared folder of the project, with that text and the steps for the owner.

## How a new pack is cooked

```sh
mkdir -p /tmp/city && tar -xzf recipes.tar.gz -C /tmp/city
npm run pack -- content/cosmos /tmp/city
```

It needs 16 GB of memory, some swap, and 5 GB of disk. With four processors it takes 13 minutes where `cooked/steps` holds the houses from the last time, and about twice that where all are raised anew. Run nothing heavy beside it.

Then write the new key into `town.pack` in the change that needed it, and upload the pack before that change goes into `main`.

## What to know before you change something

- **What alters the key:** whatever makes one byte of a page of the sample come out otherwise. That is the sample in `town.pack`, `cook/ground`, `cook/lives`, the shapes of buildings and cover in `kit/templates`, and the looks and crowds that `content/new-york/ground.json` names.
- **What the key does not see:** how many faces the chip makes of a building. If a change makes more of them, a page of the pack may hold more than 8,192. The engine gives it more room, and the drawing tool of the tests refuses it. If a change makes fewer, the cook puts more on a page, and such a pack is too full for an older engine. [too-full.ts.txt](new-york/too-full.ts.txt) counts it.
- **The ground of the pack replaces that of `content/new-york`,** by the same id, `block:new-york/town`. The town, the brick and the landmarks come from the pack too. What only the world says of a thing stays.
- **A picture has room for 192 pages of stays.** So the largest things of a place lie on pages of their own ([D-0158](../decisions/0158-the-lists-of-what-stands-are-cut-level-by-level.md)). Without that, New York between 1664 and today looked empty from 3 km and more.

## Ways that were left

- To cook all of the city in the build of the page. A build has the files of the repository alone, and the recipe may not lie there. It has 45 minutes besides.
- To keep the recipe in memory while the pages are written. With the crowds it takes more than 12 GB. `tests/cook/packs-memory.test.ts` holds that it is let go of.
- To fit a pack to one state of the code. Nearly every merge would ask for a new one, so the key is made from the pages of a sample.

## Where the recipe came from

`tools/gather` turns open maps into a recipe for one square. For the whole city it was run square by square, and these scripts did the rest. They hold paths of the machine that they ran on, so read them as notes. **The recipe itself is the source from now on:** change it with a small script, as [mend_past.py.txt](new-york/mend_past.py.txt) does, and do not gather anew.

| Script | What it made |
|---|---|
| [crowns.py](new-york/crowns.py), [trees5.py](new-york/trees5.py) | The heights of all crowns, and a tree for each |
| [crowds5.py](new-york/crowds5.py), [boats5.py](new-york/boats5.py), [crowds_lives.py](new-york/crowds_lives.py) | Cars, lamps, people and boats of today, and the year in which each street gets them |
| [today.py](new-york/today.py) | The city of today alone, for trials |
| [setheights.py](new-york/setheights.py), [roofs-into.py](new-york/roofs-into.py) | The heights of the bare ground, and what stands on flat roofs |
| [last-recipe.py](new-york/last-recipe.py), [make8.py](new-york/make8.py) | The floor without the open sea, the bridges and landmarks, and the crowds of every date in the place of today's |
| [mend_past.py.txt](new-york/mend_past.py.txt) | No house of a later sort, none in the water, and the old roads of Manhattan. Their lines are from memory |

## How to look at a pack

`npm run pack` leaves the whole universe in `cooked/cosmos/pages`, with the pack in it. Two small programs worked from there. Take off the `.txt` and give them the way to the repository.

- [what-a-view-loads.ts.txt](new-york/what-a-view-loads.ts.txt) runs the brain of the engine for a place, a date and a width. It says how many pages come and writes the plan of the picture.
- [draw-one-view.ts.txt](new-york/draw-one-view.ts.txt) draws such a plan on the software chip. Give `720 0` as the last two, or it leans the eye a second time.

## Smaller things that are left

- Between 1880 and 1930 the blocks that stand for houses in wide pictures change too often (`cook/ground/clusters.ts`).
- In 1800 some trees of a wood stand in the Collect Pond, along its east shore. What would mend it: whatever grows by rule keeps out of the water of its own year. If a small script cuts the woods in the recipe so, the key stays the same.
- In 1700, from 11 km, the farmland of upper Manhattan and of Queens shows faint stripes where the streets come later.
- A wall of Rockefeller Center has a jagged seam, near 73.9794 W, 40.7595 N.
- In a view that starts from nothing the engine fetches up to twice the pages that it draws, because the lists of finer tiles come one after the other.
- To read the recipe and to lay out its crowds takes the cook two minutes each.

## The cook itself

The cook is the program in `cook/` that turns recipes into pages. [design.md](../design.md), "The directory" and "Lives long and short", says how, and the notes D-0150 to D-0159 in [docs/decisions](../decisions/README.md) say why each kind of page is cut as it is. Three things are good to know first.

- **Most faults that took the universe off the page were a page over its limit.** The cook refuses such a page and names it. The mend is to cut the page, by place or by date, and never to raise the limit. The limits are in [limits.md](../limits.md).
- **`cooked/steps` keeps what the long steps of an earlier cook gave,** above all the shapes of the houses. A step is done anew when what it was given has changed, or the code that does it. Delete the folder if you doubt it: the pages have to come out the same.
- **Where the time goes.** With the pack, our whole universe takes about five minutes on four processors when nothing is kept. The pictures and heights of the ground, the outsides of things and the tiles of maps take most of it. The proof takes half a minute.
