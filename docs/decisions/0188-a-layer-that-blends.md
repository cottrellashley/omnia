# D-0188: A layer of a map may blend from one key into the next

- Date: 28 December 2026
- Status: accepted
- Decided by: the thread that brings the ages of the Earth, under the owner's word that every agent acts as it sees fit
- Raised by: [change 0021](../changes/0021-the-block-through-time.md). The coasts of old are known at every ten million years, and nothing says which corner of one coast became which corner of the next

## Decision

**A layer has a fourth way to change: it blends.** The outlines of a key go over into those of the next one, however many each of the two has. An edge draws near to the one that is close to it at the next key. What has no edge near it comes or goes halfway between the two.

A recipe writes `change: blends`, and gives each key any outlines that it likes. A key without outlines is one on which nothing of the layer is there.

**The cook puts no keys between two of the recipe's.** A grid says how far each pixel lies from the nearest outline. The engine blends the grids of two keys already, as it does in a layer that grows, and the line where the blend comes to nought is the outline on the way.

- An edge that lies less than 16 pixels from where it lies next goes there evenly.
- Farther off a grid says no more than "far inside" or "far outside". So what a sea floods more than 16 pixels from its old coast turns to water at once, halfway between the two keys. On the coarsest tiles of the Earth that is 600 km.

**A tile may go straight from "whole" to "nothing", at every level in time.** All of it then turns at once.

## Why

In a layer that grows each point goes to its place in the next key. So every key needs the same outlines with the same corners. A sea that floods a continent has no such thing: an island becomes two, a bay becomes a lake, and a strait opens.

A layer that jumps shows each coast from its date on. The Earth goes through 10 to 50 million years in a second, so its coasts would leap up to five times in each.

It costs little. The seas over the lands of the last 540 million years have 56 keys on 48 pieces of crust. A layer that grows adds a key for each half pixel that an outline goes.

## What it gives up

What is shown between two keys is what neither of them says. For coasts of old that is honest, because nobody knows how the one became the other. Where the way matters, such as with the ice of the last 24,000 years, a layer has to grow.

The proof of cover no longer finds a page that is missing between two words of a layer that blends. It still does in one that grows ([D-0187](0187-what-grows-may-cover-a-tile-at-once.md)).

## What it changes

The word in `contract/change.ts`, which is new, and the keys and the proof in `cook/map/keys.ts` and `cook/cover/tiles.ts`. The engine asks whether a layer goes over from key to key, and no longer whether it grows. In [design.md](../design.md), "The ten kinds of asset" and "When time runs too fast to show".

A key in the middle of a time in which nothing of a layer changes is left out now, in a layer that grows as well.

## How it is tested

`tests/cook/keys.test.ts` asks for the keys of such a layer. `tests/cook/planted.test.ts` cooks an island that covers all of a face at one key and is two islands at the next. The proof finds nothing wrong, and it finds every cut that jumps instead. This is part of gate 3.
