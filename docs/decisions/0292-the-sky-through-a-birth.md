# D-0292. The same sky through a birth

- Date: 30 December 2026
- Status: accepted for implementation
- Decided by: the engine team
- Raised by: [R100](../requirements.md)

## Decision

The destination can change while the camera keeps its scale. A request wider than the group it waits in keeps its own width, dated from the request by [the expanding ruler](0192-the-ruler-ends-where-the-whole-does.md). A closer visit takes the surrounding group's arrival width. Before the first branch opens, time and turning remain available. A view already following the expansion keeps its share of the ruler. A local request waits at the end of the ruler.

When the whole is in view, keep the direction in space across changes of local axes. A turn while waiting carries through. Zooming out to follow the expansion also updates the scale of the [waiting destination](0289-sharing-a-waiting-destination.md). A smaller adjustment to the surrounding group remains local to that group.

For one drag the time line, its position and its width belong to the instant the pointer went down. Display the latest life on release, including when time is paused.

## Why

From the Earth the step to the observable universe changes width and leaves the Earth selected. When the way to the Earth closed, navigation opened the galaxy at its arrival width. The clock took that width as a request for galactic time. During a drag, one pixel could then refer to a date on the opposite side of the opening. Moving by another pixel could reverse the change. Playback alone also took the unwanted step in.

## What it gives up

During a drag into another life the visitor must lift the pointer to use that life's time line. The expanding view can have different framings before the first branch. [D-0296](0296-zoom-within-the-whole.md) lets a visitor change that framing before the first branch opens. A hand that zooms all the way out while waiting keeps the wider framing on return.

## What it changes

[Navigation](../../engine/run/navigation.ts), [reopening](../../engine/run/reopen.ts), [motion](../../engine/run/visit.ts), [the time control](../../apps/omnia/foot.ts) and [the design](../design.md). The link format, authored dates, flow curves and picture limits stay the same.

## How it is tested

For [gates 1 and 2](../gates.md), [the real release](../../tests/content/sky-width.test.ts) crosses both births by a jump, playback and a shared link. Check the viewing axes, width relative to the ruler, clock and direction of time. [A drag](../../tests/omnia/foot.test.ts) crosses a change of life and a resize, then ends by release or cancellation. [Close destinations](../../tests/run/navigation.test.ts) still wait and reopen.
