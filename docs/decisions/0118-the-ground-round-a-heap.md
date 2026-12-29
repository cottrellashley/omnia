# D-0118: The ground round a heap is full of the same things

- Date: 29 December 2026
- Status: accepted. The widths are proposals, judged by eye on stills. No laptop has measured what it costs
- Decided by: the agent building change 0016
- Raised by: gravel lies on 123,854 roofs of New York, which is nearly all of them. Such a roof stayed one plain grey until the heap rose out of its middle at a width of about 30 cm

## Decision

**A recipe says how the surface looks round a sample that is no block.** The field is `surface`: its colour, how rough it is, and a look from the kit. The sample of gravel says that the roof round it is full of gravel, that of sand that the beach round it is full of sand, and that of turf that the lawn goes on.

**The whole surface takes on that look before the heap comes out of it.** The look comes in from 45 reaches of the sample on, and is all there at 28. For gravel that is from 2.1 m to 1.3 m. It begins in the middle and has come to the corners by then. As with a wall ([D-0117](0117-a-surface-gives-way-to-its-sample.md)), the light and the colour that are there already are only multiplied with it, and their mean is held. So a grey roof stays as grey as it was, and its shadows stay where they are.

**The heap then rises out of things that look like its own.** At first the surface lies over the top of the heap, by up to three tenths of a reach. So nothing glitters in the middle of a roof while a stone is finer than a pixel. From 16 to 8 reaches the surface comes down to its place, and the highest stones come out of it one by one. From 7 to 2.7 reaches it sinks, as it does round a block.

**The stones are a pattern, and no stone is real but those of the heap.** The kit has three such looks. `gravelly` lays stones of four sizes over each other, each with a rock, a shape and a shade of its own. `sandy` does the same with grains of quartz. `grassy` lays blades in seven layers, each bent another way. All follow from the place alone, repeat nowhere, and leave out what is finer than a pixel.

**What a material looks like from outside is what this field says,** where a sample has it. Before, a heap had the colour of the dusk round it.

**The surface of a lawn lies at the tips of its blades,** 2.4 cm over the ground. It was the ground between them, so a tuft stood out of the lawn from the start.

![Nine pictures on the way from a flat roof 2.8 m across into its gravel. Stones come in all over the roof, grow, and a small heap of them rises out of the middle as the rest sinks into a warm dusk](../pictures/from-a-roof-into-its-gravel.jpg)

*From a roof into its gravel, at widths of 2.8 m down to 10 cm. A plain roof stands in for the real one. Drawn on the software chip.*

## Why

- Of a hundred roofs in New York 98 have gravel on them. So this is the step that a visitor who comes down on a roof sees.
- On a screen that is 900 pixels high, a stone of 14 mm is four pixels wide once the picture is three metres wide. So a photograph would show it. A plain grey ground at one metre says that nothing is there.
- Real stones for all of the roof would be some ten thousand of them in the picture. The pattern costs the same however many there are.

## What it gives up

- Between 45 and 2.6 reaches the look is worked out for every pixel of the picture. No laptop has timed that.
- A stone that is drawn has no real height. Where somebody looks along the ground, the stones lie flat.
- The stones of the pattern and those of the heap are not the same ones. Where the heap comes out, a drawn stone goes and a real one takes its place.
- Earth looks as its block does ([D-0117](0117-a-surface-gives-way-to-its-sample.md)), so it has no crumbs of its own that lie about on the ground.

## What it changes

`contract/specimens.ts` (the field), `contract/specimen-page.ts` (`round`), `cook/specimen/page.ts` and `outside.ts`, `engine/plan/samples.ts` and `engine/brain/matter.ts` (how the look spreads round a heap, and how the surface covers it), `engine/stages/specimen`, `kit/looks/matter/beds.wgsl`, and the samples of gravel, sand and turf. It takes the place of what D-0117 said of heaps.

## How it is tested

- `tests/contract/bad/specimens.yaml`: a surface without a place, round a block, or that one could look through gets a clear answer.
- `tests/cook/materials.test.ts`: the page holds the look, and the directory tells its colour as that of the material.
- `tests/brain/matter.test.ts`: the look spreads from the middle outward, is never taken back, and has come to the corners before the surface sinks. The surface covers the heap at first, and lies in its place before it sinks.
- `tests/specimen/wall.chip.test.ts`: on the software chip all of a roof shows its stones and keeps its light, the heap cannot be told from the roof round it before it rises, and small steps of the zoom change little.
- They belong to gates 3 and 4.
