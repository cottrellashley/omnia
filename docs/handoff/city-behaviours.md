# Give a street a history with shared rules

[R104](../requirements.md) extends [the world module design](../decisions/0294-world-modules.md). A city folder gives the author a place to work. At runtime a view may need half a street on each side of a city boundary. Let the engine decide which pieces to read.

| Responsibility | Where it lives | A test for the boundary |
|---|---|---|
| Place and evidence | [City folders](../../tests/cook/cities/nyc/centre.module.json), shared asset files and dated events | Can we add a fourth city with just data and sources? |
| Reusable behaviour | [District survey](../../cook/modules/district.ts), [street rules](../../cook/modules/streets.ts) and [versioned kinds](../../cook/modules/kinds/district-2.ts) | Can both an ancient and a modern street use the rules without inheriting the same history? |
| Execution | [Clock](../../contract/time/calendar.ts), [cook](../../cook/command/recipes.ts), [view planner](../../engine/brain/plan.ts), [loading](../../engine/load/loader.ts) and drawing | Does the same view at the same date give the same result on a direct visit and after rewinding? |

The cook expands contributions into existing world records before release. The engine chooses visible detail, anticipates motion and schedules work against shared budgets. A city supplies no code, frame loop, clock, loader, cache, shader or zoom threshold. Add a shared rule when several places need a new way of combining existing records. A genuinely new physical primitive needs a separate engine design and proof.

## Try a change

Read [New York](../../tests/cook/cities/nyc/centre.module.json), [London](../../tests/cook/cities/london/centre.module.json) and [Rome](../../tests/cook/cities/rome/centre.module.json) together with [their styles](../../tests/cook/cities/houses.assets.json). Each example is invented. Its one plot and street test a rule. They are unrelated to the production New York pack.

* New York changes a footprint and replaces two storeys with five in 1950. Try 1949, 1950, then 1949 again.
* London has no building from 1940 until 1960. Walkers and lamps remain when left-side traffic ends in 2000.
* Rome has paving and pedestrians. It never acquires a motor era.

Use `district/1` for the existing illustrative chronology. Use [`district/2`](../../cook/modules/kinds/district-2.ts) for explicit history. The tests read the whole `cities` root so sibling assets can resolve. Module and part keys determine identity across folder moves. Plot keys catch duplicates within a district. They do not yet provide stable identities for linking a particular building through time.

* Give the survey a `start` and optionally an exclusive `until`. Each plot has ordered, non-overlapping `versions` with `from`, optional exclusive `until`, `outline`, optional `yards`, zero-based `style` and `storeys`. Gaps are empty. Dates use the existing calendar and its midpoint convention for years. The survey end closes open intervals.
* Coordinates in outlines and road paths are pairs of decimetres east and north of the centre. A street gives width in decimetres, a two-way flag and a path. The first of the ordered `surfaces` starts with the survey. Choose `track`, `paving` or `asphalt`. Asphalt also supplies pavement.
* Omit `walkers`, `lamps` or `traffic` to leave them out. Give each activity its own period. Traffic also needs `side` set to `left` or `right`. Walkers and lamps use streets at least six metres wide.
* One survey still has one fixed road network, one surface schedule and a single period per activity. It uses the existing generic people and vehicles. A missing source cannot justify an invented historical transition. Use a sourced time range for public work.

## Reproduce the checks

From the repository root run `npm test -- tests/cook/city-behaviours.test.ts` and `node tests/cook/city-plans.ts`. The second command writes JSON. It cooks the same small world with zero, one and three districts and plans 26 views each time. It checks the plans again with only object pages withheld, then restores the pages and repeats in reverse order. Widths refer to the view, not a fixed distance from a city centre.

At 250 m in 2026 the planner asks for one, two and one missing object pages respectively. At 50 km and globe scale it asks for none of these pages. A date change can select a different state in the same page. Directory, map and other dependencies still count. These are structural checks. They establish neither real network performance nor visual quality.

## Next engine test

The [distant control view](../measurements/README.md#what-a-street-view-asks-for) keeps eight dependencies but grows from 25,984 to 26,458 packed bytes. [The outside page](../../cook/outside/page.ts) groups direct children together. The planet’s list accounts for 335 of those 474 extra bytes. [Selection](../../engine/brain/round.ts) and [nearby places](../../engine/brain/places.ts) still see a shared collection. Splitting by city name would couple runtime cost to author boundaries.

Prototype a bounded geographic index with date ranges and coarse coverage. Descend only when a child can change the view. Keep visible ancestors while details arrive. Compare cold and warm plans for a fixed distant view as unrelated districts grow, including candidate counts and bytes. Then cross two adjacent dense districts, reverse time and jump directly to the same place. Check for missing or doubled objects, stale work, seams and lost selection. Preserve search independently from visible detail.

For real cities, reconcile the existing New York coverage and the London and Rome anchors before adding data. Resolve which source owns each feature at each date and scale. Reuse that same rule for a fossil site linked to an Evolution article. A topic can point to a dated view without forcing a visitor to load every place it mentions.
