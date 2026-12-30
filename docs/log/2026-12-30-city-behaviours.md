# Compose a city from shared, dated rules

30 December 2026. [R104](../requirements.md), following [D-0294](../decisions/0294-world-modules.md).

The local experiment shares the survey, materials and street rules between two district formats. The second format accepts independent building histories, street surfaces, walkers, traffic and lamps. A district may end. Three fictional [city folders](../../tests/cook/cities/nyc/centre.module.json) exercise the same cook, contract and planner. No production places, gates, limits, photographs or runtime interfaces changed.

Both existing Chicago inputs expanded to the same recipe text as on the parent branch. [Unit tests](../../tests/cook/city-behaviours.test.ts) cover dates, identity and invalid input. [The separate planner check](../../tests/cook/city-plans.ts) compares 78 cases, including travel in reverse order. The distant control still pays for shared data. See [the handoff](../handoff/city-behaviours.md) for the next engine test and the limits of this evidence.
