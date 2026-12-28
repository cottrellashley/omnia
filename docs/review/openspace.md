# Omnia held against two papers on OpenSpace

28 December 2026. The owner asked whether Omnia uses the method of two papers, and what it should take from them. Both were read in full, from the owner's own copies, and held against the design, the changes 9, 10, 12 and 13, and the oracles.

- **DSG**: Axelsson and others, [Dynamic Scene Graph](https://immvis.appvis.se/content/publications/2017_axelsson_costa_dynamicscenegraph.pdf), EuroVis 2017.
- **GB**: Bladin and others, [Globe Browsing](https://immvis.appvis.se/content/publications/2017_bladin_axelsson_globebrowsing.pdf), IEEE VIS 2017.

> **Read this first.** On the same day, after this page was written, the owner chose depth for space and OpenSpace as the main reference. So what this page says of a parallel view holds near a ground alone, and questions 3 and 32 have new answers. [D-0090](../decisions/0090-space-is-seen-in-perspective.md) and [D-0094](../decisions/0094-openspace-is-the-main-reference.md) say how it is now.

This page is advice, as all of this folder is. What was taken stands in decision notes [D-0080](../decisions/0080-how-a-place-is-added-up.md) and [D-0081](../decisions/0081-what-stands-in-front-and-behind.md).

## The answer

Omnia had the central idea already, and reached it without these papers: a tree of things, each counting from its own middle, and a frame that changes under the visitor while the picture stays. Three things in the papers are better than what the design said, and are taken. Comparing the two showed one gap that would have hidden a moon behind its planet, and one limit of the contract. The rest is solved here in another way, or has no use in a parallel view.

## What the papers say

| Claim | At the source |
|---|---|
| A flight of 1.65 billion km from the Earth to Titan, with four changes of the node that the camera counts from | Yes. DSG, section 4.2 and Figure 6: the Earth, the middle of the Earth and its moon, the middle of the Solar System, the middle of Saturn's system, Titan |
| No artifact is seen at a change | The authors say so in section 5. They give no measurement of it |
| Every node has a sphere of influence, and the camera belongs to the deepest one that it is in | Yes. DSG, section 4.2 |
| Places are added up along the shortest way between two nodes | Yes. DSG, section 4.1. The authors call it the core of the method |
| What the visitor selects is kept apart from the node that gives the numbers | Not in the papers. There the camera has one node, the closest. Keeping them apart is Omnia's own rule, and was in the design already |
| Levels of ground go over into each other smoothly | Yes. GB, section 4.4.3: each pixel mixes three levels, by how far the camera is |
| Pictures of a globe that change with time | Yes, as one set of tiles for each time step. GB, section 4.4.4, says that large steps in time cause a delay |

## What they do better, and is taken

| What | What Omnia does now |
|---|---|
| **Add places up along the shortest way.** The design had the nested middles, and did not say how two things in different branches are held against each other | It is a rule. From the root, the moon of the first tiny world would have been 2,270 km off. D-0080 |
| **Change how a tile reaches the chip, at one level for every globe.** The design said nothing, and a globe worked out in 32-bit numbers is 12 pixels off at our finest level | A rule of the same sort, with bent tiles in place of flat ones, because our mark is ten times stricter. D-0080 |
| **Mix the levels of ground.** The design did so for strokes alone | Colour and light are mixed as well. In a parallel view one share does it for the whole picture. D-0080 |

## What would break here

| What | Why | What follows |
|---|---|---|
| **Something stands in the way** | Their camera is at a place, and flies past a planet to reach its moon. Our eye is nowhere, so the planet stays in front and fills the picture | What stands in front goes clear on the way in. D-0081, and question 32 for the owner |
| **The stars behind a planet** | Through a lens they are there by themselves. In a parallel view the column behind a planet holds no star at all | They are a backdrop, drawn by directions. D-0081, and question 3 for the owner |
| **A thing that goes from one parent to another** | DSG, section 4.3, moves a spacecraft from the Earth to Jupiter and on to Pluto. In the contract a thing has one parent and one place for its whole life ([D-0017](../decisions/0017-places-up-and-tiles.md)) | Nothing yet. A probe, a moon that is caught and a stone that falls each need it. It has to be settled before version 1 of the contract is frozen, and [contract-gaps.md](../contract-gaps.md) lists it, with a mend proposed |

## Where Omnia goes further

- **Loading.** In GB, Figure 8, a view over Mars takes from under one second to about eight to be complete, by the set of data. The proposed limit here is a true picture within 1 s of a jump, for 95% of them.
- **Waiting for a shader.** In GB, Figure 7, a picture takes about 22 ms each time a layer is turned on, because its shader is built then. Gate 9 forbids that.
- **Time.** DSG names data that spans long times and large spaces as work for later. That is what most of Omnia's design is about.
- **The poles.** GB cuts a globe by longitude and latitude, where tiles crowd at the poles. Omnia cuts it by a cube.
- **Into matter.** Neither paper goes below the ground. DSG says that the method should serve for molecules, and does not show it.

## What does not apply

- **No near and far plane.** DSG needs its own way to hold depth, because a lens squeezes far things together. In a parallel view depth is even. Only its aim is kept: nothing is cut off for being far.
- **Two eyes, domes and walls of screens.**
- **Choosing the level tile by tile, by distance.** In a parallel view one level serves the picture.
- **What cannot be drawn without a lens.** DSG, Figure 6, shows Titan with Saturn behind it, both whole. That is question 3.
