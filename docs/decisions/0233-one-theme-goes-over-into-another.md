# D-0233: One theme goes over into another within half a second

- Date: 29 December 2026
- Status: accepted. It takes the place of one sentence of [D-0174](0174-a-theme-is-a-row-of-numbers.md), that a change of theme shows in the next picture. The owner asked the agents to choose, and may still say otherwise. The half second is a proposal
- Decided by: the agent that watches how each scale and each moment joins the next
- Raised by: the owner's wish that everything goes over smoothly, and in theme as well (R63). A change of theme was the last hard cut that a visitor could make without leaving the place or the date

## Decision

**Another theme comes in over half a second,** softly at both ends. Meanwhile a picture is painted in some of both. The place, the date, what is chosen and every shape stay the same, as [D-0174](0174-a-theme-is-a-row-of-numbers.md) asks. A picture at rest is always painted in one theme (R52).

**What lies between two themes is a row of numbers too.** Each number is the mean of theirs, by how much each theme counts. A colour that something is drawn to counts by how far it is drawn there. So a palette that comes in keeps its hue from the first picture on.

**The survey has no such row.** While it comes or goes, the ground is as far from a drawing as the survey counts. That is the way on which every picture from space becomes a drawing ([D-0070](0070-the-picture-that-every-stage-fills.md)).

**A new wish sets out from what is on the screen,** even where that is still on its way. So nothing jumps for somebody who runs through the whole list.

**Nothing of a theme shows before all of it can be drawn.** A palette and edges out of focus have programs of their own, and those are built when a picture asks for them for the first time. Until then the old theme stays.

**Whoever has asked for less movement gets the other theme in the next picture.** So does a page that opens.

## Why

**A cut says that something else is there.** A visitor who goes from ink to the survey wants to see how the one lies on the other: which line is which edge. On the way over that can be seen.

**It costs no new program.** The one program that draws every theme reads one row of numbers, and it does not know that the row lies between two.

**Before this, a palette came late.** Its program is built only once somebody asks for it. The other numbers of the theme changed at once and the palette some pictures after them, so one wish made two jumps.

## What it gives up

- For half a second about 30 pictures are drawn, where there was one. Nothing is fetched or built for them.
- From space all themes are the same picture, and those pictures are drawn there as well.
- Halfway between two themes a colour can be one that neither of them has. It is there for a tenth of a second.

## What it changes

[look.md](../look.md): "Themes". [design.md](../design.md): "The look". [limits.md](../limits.md): "A change of theme". [handovers.md](../handovers.md): "The themes". In the code: `kit/looks/themes.ts` mixes the rows, `engine/shared/theme.ts` hands them to the passes, and `engine/run/painting.ts` says how much of each theme a picture has.

## How it is tested

- `tests/run/painting.test.ts` holds what must always be so. No picture jumps, however often and however fast somebody asks for another theme. The change ends within half a second, and it waits for what is still being built.
- `tests/run/run.test.ts` runs it through the engine: the view stays as it is, and only the last picture is told of as settled.
- `tests/draw/themes.chip.test.ts` draws the ground on the way from each theme to the next. The first picture is the old one to the last pixel, and no quarter of the way takes more than half of the change.
- `tests/kit/themes.test.ts` holds that a row between two others lies between them, and that a hue comes in whole.
