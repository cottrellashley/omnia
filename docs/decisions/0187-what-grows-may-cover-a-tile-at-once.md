# D-0187: Where time is coarse, what grows may cover a tile at once

- Date: 28 December 2026
- Status: accepted
- Decided by: the thread that brings the ages of the Earth, under the owner's word that every agent acts as it sees fit
- Raised by: [change 0021](../changes/0021-the-block-through-time.md). The proof of cover refused the ice that closes over the whole Earth

## Decision

A tile of a map says from which date on it shows what: a page, or one of two words, "whole" and "nothing". Where its layer grows, it goes over from one to the next.

At the finest level in time no tile ever goes from one word straight to the other. A page lies between them, because the cook puts in a key for each half pixel that an outline goes.

At a coarser level in time it may. Such a level leaves out dates on purpose. So an outline can go over a whole tile between two dates that the level keeps. All of that tile then changes at once, halfway between the two.

## Why

717 million years ago ice closed over the whole Earth from both poles within a few million years, and in the same map other ice comes and goes for a hundred million years. A coarser level in time lets go first of the keys that lie close together. So the level that keeps one key in eight has none on the way from open sea to ice. The recipe is right, and so is every tile that the cook makes of it. The proof had been written before any map did this, and called it a fault.

A coarser level is read only while each of its keys lasts no longer than about one picture. So nobody sees the step for longer than the picture in which it falls.

## What it gives up

The proof no longer finds a cook that forgets a page between two words at a coarser level in time. It still finds it at the finest level, from which the coarser ones are made by leaving keys out.

## What it changes

The proof, in `cook/cover/tiles.ts`. In [design.md](../design.md), "When time runs too fast to show", one sentence on coarser levels in time.

## How it is tested

`tests/cook/planted.test.ts` cooks an island that grows over a whole face of its globe within ten years and shrinks for six hundred. The proof finds nothing wrong. When the words of a coarser level are put into the finest one, it finds the fault. This is part of gate 3.
