# What does a contribution change?

For a district, a surface that changes over time or an event at a place, start with [world modules](world-modules.md).

**People exploring Omnia should experience one extraordinary world. People building Omnia should be able to work on one small part of it.**

Start with a question. Can the contribution make a claim using a kind of fact Omnia already understands? If so, let the author supply those facts. When a change alters what the world does, check it with the people responsible for the experience. A one-line change to the Moon’s orbit deserves more scrutiny than a thousand dated places.

| What someone brings | What the visitor gets | How to accept it today |
|---|---|---|
| Height observations for a region or a date | More precise relief through the existing view | Follow the [coverage guide](earth-detail.md). Review rights, planetary coordinates, vertical reference, date and missing samples. Compare overlapping tiles and both adjacent dates. Changes to how the engine interprets the measurements need a separate review. |
| A family history, a campaign, two accounts of a disputed border | An optional View and readings inside Pages, using the existing clock, globe and controls | Open a [versioned JSON file](geography.md) in the current tab. Anyone can do this without Git, an account or a build. Download the file to keep it. |
| A collection for everyone to discover | A stable link, trusted attribution and an entry in the public Library | Review evidence, rights, omissions, contested claims and privacy. Today the small built-in catalogue is [in the site](../../apps/omnia/history/collections.ts) and publication takes a content pull request. A private import confers no public status. |
| A lesson, figure or scripted journey | A way into an idea, with optional visits to the world | Text in a geography file is plain text. New interactive [Pages](pages.md) code is reviewed. A script can already drive public actions from an independent caller. Installing a life cannot start a script. |
| A better model, survey, material or set of dated physical facts | The world itself changes even with every optional View off | Contribute source material and a recipe in a pull request. Check sources, stable ids, coordinate frames, lifetimes, sizes and the joins with neighbouring scales. Cook it and review the pictures. |
| A new physical effect, a new drawing method or a new kind of interaction | Shared behaviour, potentially for every subject | A focused implementation pull request, with a decision if the contract changes. Show the limits, a second use, a fallback and the tests. Keep subject names in content. |

## Two examples of the boundary

**Benjamin Franklin.** In Pages, open Benjamin Franklin and download the dated places. Open the resulting file in History on another copy of Omnia. The file contains names, dates, positions, accounts and sources. The app supplies navigation, book layout, projection and marks. A new file can tell another life tomorrow. It cannot choose a shader, intercept input, write a camera sequence or label its source a verified fact. Use an explicit track only where an author wants an estimate. The same distinction matters for animal observations and sightings of a ship.

**The collision that formed the Moon.** Begin with [the impact and its uncertainty](../../content/cosmos/birth.yaml) and [the changing Earth and Moon](../../content/cosmos/solar-system.yaml). Preserve the event id, the common clock, continuity of mass and position where modelled, and the paths into and out of the event. A change to a fact that existing recipes express can stay in content. A new debris simulation may need a specialist solver and a new way to draw its result. [D-0029](../decisions/0029-the-laws-are-authored-once.md) places sequential work in the cook. Sample the result by date and scale. Decide what survives at a distance, so a visitor at the scale of the Solar System pays for that distant picture alone. The reserved clip entry in [the contract](../../contract/parts.ts) is still empty.

For the latter change, test before, during and after impact. Jump into the middle cold, rewind into it and approach from both sides of the relevant scale. Compare the chosen body, date, frame, silhouettes, visibility and the fallback when fine data arrives late. Run the [birth](../../tests/content/birth.test.ts), [Moon](../../tests/content/moon-and-days.test.ts) and [event](../../tests/content/happenings.test.ts) tests and the repository checks. Have the owner judge the join in motion. No new collision simulation ships with the geography work.

## If the catalogue grows

This is the proposed publication path. The site currently bundles two small examples alongside the original collection and keeps one local file at a time.

1. Accept **data** against a named, bounded format. Reject unsupported versions before installation. Give authors a preview and diagnostics. An editor checks evidence, inclusion, rights, sensitivity and the dates and places a claim covers. Keep conflicting accounts separately attributable. For living people make sharing explicit and support corrections and withdrawal.
2. Give each approved publisher and collection a stable namespace. Pin links to immutable revisions with attribution and a content digest. Store a small searchable catalogue with geographic extent, time range, subject ids, scale range and format. A topic with no place belongs in the subject index too.
3. Fetch only the requested collection or the parts matching the current View. For large collections, cook compact dated geometry separately from prose. Index by space, scale and interval. A crossing segment belongs to every tile it crosses. Include the previous track knot at a time boundary. Test shared edges, entry halfway through and duplicate suppression. With a cold cache, keep drawing the world.
4. Validate and install a revision atomically. A bad revision leaves the previous one intact. Unsubscribe by dropping the reference, cached content and local search entries. Permit an editorial rollback without changing the engine. Promotion of a claim to the default physical world still takes a separate review.
5. Add another format only when examples prove the present one loses meaningful information. A school timetable and a collision do not need a common scripting language. Share the clock, selection, coordinates, budgets and tests. Keep the implementation specialised.

A practical acceptance test for the next collection is **zero renderer changes, zero site changes for a local file, zero new work on the world’s default drawing path**. A change to shared behaviour has to show why its cost belongs there.

[How to make a geography file](geography.md) · [The vision](../why-omnia.md) · [Working agreements](../../AGENTS.md)
