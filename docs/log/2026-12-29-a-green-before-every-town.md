# A green lies before every town

29 December 2026. For the fields by rule ([D-0257](../decisions/0257-fields-by-rule.md)), found in the pictures of a village that Paris grew over ([D-0265](../decisions/0265-a-town-grows-over-its-villages.md)).

**The last fields before a town were bare forest floor without a tree.** A field is laid only where its middle and all its corners lie on good ground. One that reached into a town was left out, so the ground showed that would be there without people. But nothing wild grows on a field, and the trees went by the field and not by whether it was laid. It was the same wherever a field reached into water or onto bare rock.

**A piece that reaches into a town is its green now.** What covers the ground of a village goes on there up to the first houses, and a little way in between them. A piece that reaches into water or onto bare rock stays wild, and has its trees again. The page of what covers the ground and the page of what stands on it ask the same function, `laidAs` in `kit/templates/typical/land/laid.ts`.

Three tests in `tests/kit/made/land.test.ts` hold it: no field reaches into a town and a green lies in its place, what is far from a town stays as it was, and trees stand where a field cannot be laid.

**Seen** on the software chip: the edge of Paris in 1690 and 1740, from 1.8 km and 900 m wide. No photograph shows a typical town, so none changed.
