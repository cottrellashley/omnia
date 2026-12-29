# D-0121: How deep space is drawn

- Date: 28 December 2026
- Status: accepted, but for the numbers, which are proposals until a laptop has measured them
- Decided by: the agent that builds Deep space
- Raised by: change 17. [D-0120](0120-swarms-and-clouds-by-rule.md) says where each star lies, and nothing drew any of them

## Decision

**The brain names the cells of a swarm that a picture can show, and the chip lays out their members, anew for each picture.** No star is loaded, held or sent, so no picture waits for one. A plan stays small: some thousand cells of 512 stars each, and no more for a galaxy of 10¹¹ than for a cluster.

### How bright a picture is

**There is one brightness for a picture.** A light of so many watts at so many metres has its place on one scale, whether it is a sun, a star, a galaxy or a glowing gas. An eye gets used to what it sees, and the picture does so too: it is as bright as it needs to be to show about 9,000 stars, or 40,000 points of a web ([D-0125](0125-few-bright-and-very-many-faint.md)).

- It follows from where the eye stands, how wide the picture is, and what lies in it or close beside it. What comes in from the side has its say before it shows. So nothing grows brighter with a jerk while a picture is turned.
- It goes by what fills the picture. What looks small has little say, and each galaxy holds back its own light ([D-0128](0128-a-galaxy-far-off-is-one-small-disc.md)).
- All swarms count together, but for the small worlds round a star ([D-0126](0126-small-worlds-are-points-that-light-nothing.md)). One that is hardly there at a date, hardly drawn at a width, or has all but melted away, has little say. So the brightness never jumps as one of them comes or goes ([D-0124](0124-a-web-goes-out-quietly.md)).
- Of a few, a third is shown. Points that are brighter than they need be count for more than one each. So a picture is not drawn too bright for the sake of a few more.
- A thing that fills the picture with its glow holds the brightness back, so its middle never burns out. The web behind it does not go out with that, and is drawn brighter than its own light.
- Where there is no swarm, the lamps of the picture set it.
- Some of what comes is ten thousand times brighter than all behind it, such as the disc round a young sun, or a galaxy before the web. So little of it would do to turn a picture dark at once. While only a part of it is there, the picture is therefore a mix of the one without it and the one with it. As large a share of the mix has a cloud as is there of it. A galaxy is in all of the mix once a tenth of its stars are there. So both come and go as evenly as their recipes say.

**Nothing comes at once.** A star fades in over a factor of two in its light, and so does what lies in a web.

### What there is room for

A picture lays out up to 524,288 members, 64 at a time. Where a view asks for more, the faintest are left out of all swarms alike, just so many that the others fit. What is hardly there gives way first. As a view moves, they go one by one.

**What hardly shows is not looked for.** Where a swarm has less than three of every thousand points in a picture, only its brightest are sought, and soon none. So no galaxies are laid out in the sky over a planet, and none of the walls between them in a view of one galaxy. The search goes from large cells to small ones. Once those that it has found fill the room by themselves, whoever comes after has to be brighter, just as in the end. So it is short, however many stars there are, and loses none that would be drawn.

**The sky goes out as a view flattens.** Close to a ground the eye draws back, until the picture is as flat as a map ([D-0090](0090-space-is-seen-in-perspective.md)). It looks along a narrow shaft then, with hardly a star in it. So the sky goes out between 0.8 and 0.3 of the full depth, and a flat picture has none. How bright a picture is goes by the full depth all the while.

**The sky behind a globe has a mark of its own** beside those of [D-0071](0071-the-speed-that-was-liked.md). In the small picture of that test, 320 x 180, the stars and the glow of a galaxy weigh twice as much as the globe itself. Most of that is the light of some 9,000 points, which is as much work in a small picture as in a large one. So beside 16 times as many pixels it should weigh far less. No laptop has timed it yet.

### Depth in a web

Looked at through its whole depth, a web is an even grey. So a picture shows only what lies about as deep as its middle: 0.8 of the distance between two empty places to each side, and a little more in a wide picture. The threads then stand out at every width.

### What a member looks like

| Look | How it is drawn once it is larger than a point |
|---|---|
| `galaxies` | A small disc with a bright middle, that leans its own way |
| `crowds` | A soft glow. It stands for a great many things that are too far off to be seen one by one, and melts away before those as they come near: half of its light is left where its radius is a 300th of the width |
| Any crowd that does not lie in a web | A point, until all of them melt away together ([D-0126](0126-small-worlds-are-points-that-light-nothing.md)) |
| Any other | A soft glow |

**Bodies are points too.** A sun or a planet that is too small to have a disc is a point with the light that it has at the eye, on the same scale as the stars behind it.

### Gas and dust

A cloud is drawn at half of the size of the picture, with up to 64 steps along each line of sight. Its rags are read from a small cube of billows that the chip makes once, before the first picture. They stay as they are, whatever stars or other gas come and go beside it. Its arms go round with the date. The sum of its light is the same from every side.

### What is laid over all

Glare round what is bright, and one curve that lifts what is faint and holds back what is bright. A thing with a surface hides all that lies behind it.

## Why

**On the chip, because the way there is the narrow part.** The places of 524,288 stars would be 17 MB for each picture. The names of their cells are some 100 KB.

**One brightness, because a zoom passes through 40 powers of ten in light.** Tuned by hand for each scale, each hand-over from one to the next would jump. A camera or an eye has the same trouble, and solves it in the same way.

**One idea comes from OpenSpace, and no code** ([D-0093](0093-what-is-taken-from-openspace.md), [D-0094](0094-openspace-is-the-main-reference.md)). A point has a bright core and a wide faint glare, and its size goes by the light that arrives. The file of the shader says so. OpenSpace draws the stars of a catalogue, and our galaxy from a prepared file of bricks. Neither goes with a rule, and those files are not free to use.

## What it gives up

- Two pictures of the same place at different widths differ in brightness. So how bright a star looks says nothing by itself.
- What lies far before or behind the middle of a web is not seen, although a telescope would show it.
- A star is not chosen by clicking on it. It has no name and no record.
- In fast time a galaxy sparkles, because its stars go past the eye of the pixel. A later part of change 17 lets the faint ones go first there.
- Dust dims and reddens the glow of its thing, and dims all that was drawn before that. It does not dim the stars that are seen one by one.
- No stars show at the edge of a globe that fills the picture.

## What it changes

- `engine/brain/cells.ts`, `strewn.ts`, `exposure.ts`, `points.ts` and `space.ts` are new. The plan has `strewn`, `points` and `exposure`.
- `engine/plan/space.ts` holds the numbers that the brain and the stage share.
- `engine/stages/space` is new, and `engine/draw/draw.ts` runs its passes.
- [limits.md](../limits.md), "What a picture of deep space holds".
- `tests/draw/cost.chip.test.ts` weighs a globe without its sky, as on the day of D-0071, and once with it.

## How it is tested

For gates 3, 4 and 9.

- `tests/oracles/strewn.ts` lays out a whole swarm member by member. `tests/brain/cells.test.ts` holds the cells of a plan against it, and `tests/gpu/space.chip.test.ts` each point that the chip lays out: its place within a tenth of a pixel, its light and its size, for a ball, a disc and a web.
- `tests/gpu/space.chip.test.ts`: a star between two pixels gives as much light as one on a pixel, a cloud gives as much from every side, a wall hides what is behind it, and the same plan draws the same picture twice.
- `tests/brain/space.test.ts`: the brightness is the same from every side, does not jump from one width to the next or from one date to the next, and no picture asks for more than there is room for.
