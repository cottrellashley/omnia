# D-0126: Small worlds are points that light nothing

- Date: 29 December 2026
- Status: accepted, but for the numbers, which are proposals until a laptop has measured them
- Decided by: the agent that builds Deep space
- Raised by: the page of hand-overs. From 1.4 light-years across down to the planets a zoom had nothing in it for about two seconds. Rocks, worlds of ice and a great cloud of comets go round the Sun there, and no picture could show them

## Decision

**A crowd that lies round one thing stays a point of light until all of its swarm melts away together.** It stands for a great many small worlds with dark space between them. Such a swarm has `each.is: crowd` and lies in a `disc` or a `ball`, as the rocks between Mars and Jupiter do. A crowd in a web keeps its soft glow, because the galaxies that it stands for give one.

**It goes as slowly as it came.** While a picture gets half as wide, a crowd in the middle gets four times as bright, because it is twice as near. Once half of its light is left it gets four times as faint instead. So the outer comets are still there while the inner ones come. Crowds in a web go 16 times as fast ([D-0124](0124-a-web-goes-out-quietly.md)). The comets did so too at first. Each of their three swarms filled the picture and was gone within half a doubling.

**It leaves no glow.** What is too faint to be seen star by star is drawn as the glow of a galaxy. Between two rocks there is none.

**It has no say in how bright a picture is.** An eye gets used to the stars. So the sky behind stays as it is while a belt comes and goes.

**All of it is laid out.** A swarm with fewer than three of every thousand points in a picture is not looked for ([D-0121](0121-how-deep-space-is-drawn.md)). These are few beside the stars behind them, and yet they are what the picture is about.

**What lies far outside a thing belongs to a thing of its own.** A thing rules how fast time runs from 45 times its own reach on. If the comets belonged to the Solar System, that would reach 2,000 times as far, and time would crawl at ten days a second from 70 light-years across. So they belong to the Oort cloud, and the Solar System lies in the middle of that. It has a pace of its own. Today that is 1,000 years a second. At that pace one sees the comets go round, and nothing goes by too fast to follow.

**The gas of a galaxy keeps its billows.** How a cloud is torn goes by its own seed, and by its own arms or its own edge. It used to go by its place in the list and by the widest swarm beside it. So all billows jumped each time a swarm of stars melted away.

## Why

**The numbers are from surveys.** NASA counts more than a million rocks wider than a kilometre between Mars and Jupiter. Petit and others counted the larger worlds beyond Neptune in 2011, and found some 8,000 of them from 40 to 47 times as far from the Sun as the Earth is. Nesvorný and others worked out in 2025 that the inner comets lie in two arms, some 15,000 times as far across as the Earth is from the Sun. The pull of the galaxy has drawn them out into that shape.

**A true picture would be black.** From one rock to the next it is more than a million kilometres, and no eye would see any of them. Every map of the Solar System draws them all the same, or nobody would know that they are there.

## What it gives up

- The belts and the comets are far brighter and far fuller than in truth. Their recipe says so in its first lines.
- No rock and no comet can be chosen, or be flown to.

## What it changes

- [D-0121](0121-how-deep-space-is-drawn.md), "How bright a picture is", "What a member looks like" and "Gas and dust".
- [time-and-scale.md](../time-and-scale.md), the Solar System of today, and the pace of the Oort cloud.
- `content/cosmos/small-worlds.yaml` is new. The Solar System has the Oort cloud for its parent.
- `engine/plan/crowds.ts` is new and holds the rule. `engine/brain/strewn.ts` follows it, and in `engine/stages/space` what the chip is told of the members and of the glow.

## How it is tested

For gates 3, 4 and 9.

- `tests/content/small-worlds.test.ts`: the belts lie where the surveys found them, and all go round as Kepler says. At every width from 2 light-years down to three times the way from the Earth to the Sun a picture shows between 100 and 25,000 of them, most of them faint. Further out and further in there are none. None gets more than four times as bright or as faint from one width to half of it. The stars behind and the brightness of the picture are the same with and without them.
- `tests/gpu/space.chip.test.ts`: the chip lays out such a disc as the slow oracle says.
- `tests/draw/matters.test.ts`: they leave no glow, and a cloud keeps its billows whatever comes and goes beside it.
