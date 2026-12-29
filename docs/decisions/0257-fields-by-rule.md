# D-0257: Fields, lanes and villages by rule

- Date: 29 December 2026
- Status: accepted, for version 0 of the contract
- Decided by: the agent that works out how the Earth looked before today
- Raised by: the owner, who wants to stop at any place on any date, zoom in, and find there what belongs there (R64). [D-0246](0246-known-ground-comes-before-the-climate.md) says how much of a cell a degree wide was field and how much was pasture. It never says which spot

## Decision

**1. The ground that the engine makes goes by known ground first.** Where somebody knows which kinds of ground lay at a place, they lie there, and the climate only says which plants stand on them. The name of a page of the ground changes on the dates of the known ground too.

**2. Fields are laid out by rule, over the ground that would lie there without people.** A net of squares lies over each side of the globe, 1.5 to 2.4 km wide. Each square has one place for a village, and the land nearer to it than to any other place is its own. How many of these places are lived in goes by how much of the land is used. Lanes run to the neighbours. They part the land into sectors, and each of those is cut in two, again and again, down to the size that a field has there and then.

**3. The nearest fields are farmed first, and those behind them are grazed.** Each field knows from which year to which it is one. So a page serves for all the years between two dates of the maps, and a field comes and goes while time runs.

**4. How people farm is data.** A recipe says for each part of the world and each age how large the fields are, what grows on them, and what lies between two of them (`contract/land.ts`). Without known ground such rules are refused, because nobody would say how much was farmed.

**5. The Earth has fourteen ways to farm,** from the first plots to fields for machines. The order of the fields of Europe and the sizes of today's fields follow sources. All other sizes, years and shares are examples, and the recipe says so.

**6. No field lies in water, on bare rock, in a desert, under the ice or in a town.** Nothing wild stands on a field, on a lane or in a village. On a pasture one tree of six is left. The last pieces before a town are its green, with the ground of a village, up to the first houses and a little way in between them. A piece that would reach into water or onto one of the other grounds is left to nature, with its trees.

**7. A village is a small town.** It gets its streets, houses, yards and trees by the rules that the real towns go by, in the plans that those have for places that reach less than 300 m. The maps say when it was founded and when it was left. That is worked out for all years at once, so it is the same day on every page, and a house stays as it is whatever the date that somebody comes from. A town keeps the streets that it began with. A village is laid out anew once its part of the world has other plans for villages, up to 120 years after that. Where a town grows over a village, the village gives way ([D-0265](0265-a-town-grows-over-its-villages.md)).

**8. On the way in, what people made comes out first.** Fields, streets and yards come out in the first third of the way from one level of tiles to the next, and the kinds of ground under them after that. It is the same on every tile of the Earth, lived in or not. Else the ground of the finer level would shine through fields that are half there.

**9. A field goes by the year.** Corn is young and green in spring, as its recipe says in summer, and gone once the leaves turn. Then a field lies in stubble or ploughed, or winter corn is just up, by a number that the field has by chance. Meadows, vines and hedges change with the woods. It all follows from what the engine says of the year at that place, so there is no calendar of the farmer. Where the years go by too fast to be followed, it stays summer.

**10. Strips and beds come again after sixteen.** Each has a number from 0 to 15, and its crop follows from that. The pattern of the ground begins again after 6,144 m, and so many rows lie on it whichever way they run. So a strip goes on in the same colour on the next page.

## Why

- One look for "field" with patches by chance looks like spots and not like land. Lanes, sectors and bounds are what one knows a countryside by.
- The number of fields of a page has to stay small from far away. A piece that is cut in two again and again is told whole on a coarse tile and in its parts on a finer one, so nothing moves on the way in.
- All of it is laid out in metres on a side of the cube round the globe. The pattern of the ground on the chip lies on the same axes, so the rows of corn never slide over their field.

## What it gives up

- **No field is a real one.** Each is marked as made up. Where a recipe describes the ground, as it does New York, nothing of this shows.
- The squares of North America follow the sides of the cube and not the compass. Toward the corners of a side they lean by up to 20 degrees.
- A lane ends at the water, and no bridge leads on.
- The lanes do not lead into the streets of a village. They end where its ground begins.

## What it changes

`contract/land.ts`, `contract/typical.ts`, `contract/made.ts` and `contract/fit`. `kit/templates/typical/land` lays it out, and `kit/looks/worked.wgsl` draws it. `content/cosmos/typical.yaml` has the rules of the Earth. [Sources](../sources.md).

## How it is tested

`tests/kit/made/land.test.ts` asks for one place at a time what it is used for, and holds the pages of the tiles against that: on both sides of an edge, on a coarse tile and a fine one, and for how much of the land is farmed and grazed. `tests/contract/land.test.ts` holds each fault of the rules. `tests/kit/worked.chip.test.ts` draws each of the 23 looks: from page to page, from 60 m down to a hand, from afar, and in spring, summer and winter. It belongs to gate 3.
