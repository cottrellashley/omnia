# D-0284. When the way in opens

- Date: 29 December 2026
- Status: accepted for implementation
- Decided by: the owner for the journey, the engine team for the contract
- Raised by: [R89 and R90](../requirements.md)

## Decision

Let a release give a navigation rule. In [the sky](../../content/cosmos/release.yaml), `whole until` names the Milky Way. Use the chosen date of its start. Until then a visitor sees the whole as it grows, with time, the two angles and [magnification within the whole](0296-zoom-within-the-whole.md) to explore. Each branch directly under the root must also have reached its own start. Keep the destination of the journey aside when travelling back across that date. Turning time forward can restore it. An author may also name kinds of body under `distant bodies`. These bodies may give light, move and have names. A visitor cannot fly to them. Apply the same stop at the central body of a system on a zoom and on opening a saved width, including when the page for that body arrives later. Leave releases without this rule alone.

Keep the sizes of the whole as an ordinary growth curve. A calculation run ahead of time can supply its dates and radii. The reader looks up neighbouring dates in order by halving the search interval. No frame has to calculate a cosmology.

## Why

Visibility and permission to travel answer different questions. A billion lights need no corresponding set of local worlds. A dated rule lets a new recipe change the start without changing a camera or shader. This changes the destination part of [D-0127](0127-stars-one-can-fly-to.md) and limits [automatic travel home](0245-a-zoom-in-from-the-whole-leads-home.md) to the time when the way is open.

## What it gives up

An old request to fly directly to an individual star can no longer make that visit. The first release gives up travelling into very early matter until it has a destination of its own. The temporary choice held during a visit is distinct from the visible View.

## What it changes

The [design](../design.md#how-a-person-moves), [vision](../vision.md), release reader, checks on recipes, growth reader, visitor controls and [sky recipes](../../content/cosmos/universe.yaml). See the [calculation](../log/2026-12-29-one-universe.md).

## How it is tested

For [gates 1 and 2](../gates.md), check direct entry, travel backwards and forwards, and zoom attempts in the [visit](../../tests/run/navigation.test.ts). Use the [sky release](../../tests/content/navigation.test.ts) to check every stellar lamp and the later opening of a second galaxy. Check [independent ages](../../tests/content/expansion.test.ts), [large tables](../../tests/contract/growth.test.ts) and [the ruler](../../tests/brain/whole.test.ts). These are focused checks within the gates.
