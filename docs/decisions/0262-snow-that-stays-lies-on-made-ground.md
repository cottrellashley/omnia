# D-0262: Snow that no summer melts lies on made ground too

- Date: 29 December 2026
- Status: accepted. The owner asked the agents to choose, and may still say otherwise
- Decided by: the agent that builds change 0013
- Raised by: pictures of the way down to Mount Everest. The globe is white there on every day of the year, and the ground that came out of it had a green wood. At the North Pole open water came out of the white ice

## Decision

[D-0253](0253-ground-that-is-made-where-it-is-seen.md) makes ground by what the picture of the globe shows at the date: its shores, the depth of its seas, and old ice. That picture also tells for every place how low the lamp has to stand for snow to lie there, or ice on water ([D-0076](0076-the-ground-follows-the-date.md)).

**Where the lamp never stands high enough to melt the snow of a place, made ground is ice there.** On land it is the ice of an ice sheet, and on water it is pack ice, however deep the water is. The rule is the one by which the globe is drawn, with the lamp as high as it ever stands. So a world with old ice on it has more such places, and close to the equator less is needed.

**How high the lamp ever stands follows from the records of the globe alone:** from how far its axis leans against its way round the lamp. A moon takes the way of its planet. So the number is the same on every day of every year, and no season gives a page of the ground another name.

**The number stands only in the names of those pages that have such a place near them.** All other pages keep their names.

**How far a place lies from the line round such snow is told in pixels of the picture.** The number of a place hardly ever changes by more than 1 from one pixel to the next. So what is told is never more than the true way to the line, and the page of a piece without any line in it is sure of that.

[D-0278](0278-earth-change.md) keeps the permanent ice limit of a picture independent of any procedural bend. Where the whole piece stays warm, leave the snow parameter out of its identity.

**Nobody builds or farms on such ice.** The recipe says for every kind of ground on which surfaces it lies, and so it does for the ground of a field, a pasture and a town. People use those surfaces and no others. So a village that known ground puts within 50 km of a peak stands beside its glacier, and none stands on it.

## Why

- The climate and the known ground say one thing for 50 km at once, and a peak and its valley both lie in there. The picture of the globe has a pixel for each 5 km, and it was worked out with the height of the land.
- The other way was to take a place for colder the higher it lies. The heights of made ground are made up, and those of the globe are not at hand. So the wood would only have become a tundra with the wrong hills.
- What comes and goes in a year is not in the names of pages, because each would then be made anew every few weeks. It reaches the ground on another way ([D-0263](0263-winter-on-made-ground.md)).

## What it gives up

- A mountain has the low and broad hills of an ice sheet. No rock stands out of its snow, and no slope is steep.
- The line between the snow and the wood below it is smooth over a pixel of the globe, which is 5 km on the Earth. Below that it bends by chance, by up to 180 m.

## What it changes

- `contract/ground-by-date.ts` has the two numbers by which a cold world gets white sooner, and the rule for places close to the equator. The shader of the globe has the same ones. `contract/made.ts`: the picture over a piece of ground may say `snow`.
- `kit/templates/typical/pictured.ts` reads it. `engine/brain/season.ts` says how high a lamp ever stands, and `made-here.ts` puts it into the name.
- `kit/templates/typical/there.ts` says where people can use the ground. Until now that was wherever no water lay, and ice counted as dry land.
- [D-0253](0253-ground-that-is-made-where-it-is-seen.md), under "Decision" and "What it gives up".

## How it is tested

- `tests/kit/made/pictured.test.ts`: such snow lies where the number says so and nowhere else, on land and on water of every depth, in a cold age and close to the equator. A page says nothing of it where none is near. The numbers are those of the shader.
- `tests/brain/ground-by-date.test.ts`: the highest place of the lamp is the lean of the globe, for a planet and for its moon.
- `tests/run/made-under-a-picture.test.ts` goes from the view to the page: a mountain and a sea round a pole.
- `tests/content/typical-towns.test.ts` puts a town on a field, on a glacier, on pack ice and on a lake. It builds on the field alone.
