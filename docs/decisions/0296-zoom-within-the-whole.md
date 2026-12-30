# D-0296. Zoom within the whole

- Date: 30 December 2026
- Status: accepted for implementation
- Decided by: the engine team
- Raised by: [R105, R89, R90 and R100](../requirements.md)

## Decision

Before the release opens its first branch, let visitors magnify the one available subject. Use the part of [the ruler that follows expansion](0192-the-ruler-ends-where-the-whole-does.md), currently 1× through 8×. Send its widths in metres with the picture. A zoom, a gesture at a point and a flight to a width all use this range. Stop the target at either end so the next gesture can reverse immediately. The page marks doublings and also gives the actual width.

Keep a waiting local destination through inspection and reload. For a request already following expansion, carry the chosen fraction through changes of date. Stop any remaining magnification as the first branch opens. A fresh zoom can then follow [the way home](0245-a-zoom-in-from-the-whole-leads-home.md) as far as [the release permits](0284-when-the-way-in-opens.md). Entering a newly available group from a wide view chooses that group. Store no intermediate frame of that descent for a later reopening.

## Why

Every wheel event was being treated as a request to travel to another subject. Every refusal added two paragraphs. Simply allowing all travel would try to choose a destination before it opened. A shared rule for the route home also keeps a width flight from attempting that journey when only the first part of the route is open.

## What it gives up

The early zoom is centred on the whole. It reveals the existing model at a larger size. Travelling into early matter still needs a separate subject and supporting data. The page announces a repeated refusal once and retains at most two distinct recent messages in each of two groups, gesture failures and other notices.

## What it changes

[Design](../design.md#how-a-person-moves), [vision](../vision.md), the [picture notice](../../engine/act/notices.ts), the [open route](../../engine/brain/access.ts), [navigation](../../engine/run/navigation.ts) and the [ruler](../../apps/omnia/ruler.ts). This extends [D-0292](0292-the-sky-through-a-birth.md). The link format, growth curve, limits and branch dates are unchanged.

## How it is tested

Within [gates 1 and 2](../gates.md) replay [the wheel, stops, reloads and both openings](../../tests/content/sky-width.test.ts). Check [batched actions and closed targets](../../tests/run/navigation.test.ts), [the route home](../../tests/content/the-way-in.test.ts), the [ruler](../../tests/omnia/ruler.test.ts) and [warning announcements](../../tests/omnia/panel.test.ts).
