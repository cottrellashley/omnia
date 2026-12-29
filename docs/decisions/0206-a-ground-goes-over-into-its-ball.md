# D-0206: A ground goes over into its ball along its rim

- Date: 28 December 2026
- Status: accepted. The two shares are proposals, and no laptop has measured them
- Decided by: the agent that builds change 0020
- Raised by: the first pictures of the whole way from the Earth into New York. Between a width of 12 and 4 km the 13 km of city lay on the satellite picture like a pale coin, with a line round it

## Decision

**Along its rim a ground takes on the look of its ball.** A ground is round. What covers it counts in full inside, and for nothing at its rim, and softly in between. That goes on along a fifth of the width of the view, and along no more than a quarter of the way from the rim to the middle. So from high up the change is wide, and close by the streets are whole almost to the last.

**It is taken off the share by which the cover counts anyway** ([D-0208](0208-the-streets-come-out-after-the-houses.md)). The look of the ball lies under the cover, and shows as far as that is gone. The slopes of the land are lit less and less as slopes, because the ball is lit as even ground there. No line of ink runs between the two.

**Hills and buildings keep their height up to the rim,** and buildings keep their colours. Whoever comes close to the last house of a town sees it whole.

**Where the rim lies is worked out on level ground,** as high as the middle of the picture. So a hill does not bend it.

**The ball is laid under its cover only where that shows.** That is until the cover counts in full, and in a picture that has some of the soft rim in it.

## Why

- A piece of ground ends where its recipe ends, and that is no place in the world. So nobody should see it.
- A soft rim of a fixed number of metres would be a hard line from high up, and a fog close by.
- In a made-up town on the software chip the ground differs from its ball by about 40 of 255 steps. Along the rim that falls to 0 with no jump, at a width of 3 km and of 600 m. Past the rim no pixel differs by more than 3 steps.

## What it gives up

- Streets and parks near the rim are paler than they are, or gone: along 1.6 km in a view that is 8 km wide, and along 60 m in one that is 300 m wide.
- The last houses stand on the colours of the ball. Past them lies open ground, where the true city goes on. Only a wider ground mends that.
- The ground of the ball is worked out once more under the cover wherever the rim is in the picture. It is worked out only where it shows ([D-0169](0169-the-ball-under-the-ground.md)). No measure laptop has timed it.
- Two grounds that only touch would show their ball between them. They have to lie over each other, or be told as one.

## What it changes

`rim` on the lands of a plan, `showsThrough` in `engine/plan/land.ts`, `kit/shaders/laid.wgsl`, and the stages Ground and Surface. In [design.md](../design.md), "One surface, from orbit to a street" says how a ground ends. [D-0201](0201-the-land-is-a-net.md) no longer says that the rim stands out.

## How it is tested

- `tests/brain/land.test.ts`: in both tiny worlds the rim lies where the recipe says, all the way round, and the ball shows through in those pictures alone that reach past it.
- `tests/draw/rising.chip.test.ts`: on the software chip, ring after ring along the rim differs less from the ball, and past it nothing does.
- It belongs to gates 4 and 14.
