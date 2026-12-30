# Return to a destination through the early universe

[D-0289](../decisions/0289-sharing-a-waiting-destination.md) extends [D-0284](../decisions/0284-when-the-way-in-opens.md). A link with no waiting destination is unchanged.

## Try the journey

1. Open M87. Rewind just before its start. Virgo is open, M87 still waits. Rewind before the Milky Way and the whole is in view. Turn the sky.
2. Copy the link, open it in another tab and advance through those dates. Compare the two tabs at the same date. M87 should return at its requested width. The new sky direction should remain. Repeat with a point riding a plate.
3. While M87 waits, deliberately choose the Milky Way when available. M87 should no longer take over on its birth date.
4. Open the old address fragment `#release=cosmos&chosen=block:cosmos/sun&follows=body&stars=116,40&width=1e7&date=0,0&style=ink`. Expect the Solar System with an explanation. Sirius B leads to Sirius. A new direct choice of either star is still refused.

5. Reopen a saved place in the early universe with land tracking and no identified plate. If the outline cannot load, choose **Use fixed coordinates**, then **Now**. Check that the original longitude, latitude and width return. A late plate reply must leave them alone. The [offline test](../../tests/run/tracking-offline.test.ts) checks the notice and the cancellation.

## Use the control from a guide

Save a visit with `visitLink(shown.view, shown.intent)`. To open it later through the public control, use the same release and validate the result of the reader.

```ts
const request = readVisitLink(link);
if (request.value) {
  const { view, intent } = request.value;
  engine.act({ open: view, source: 'link', ...(intent && { intent }) });
}
```

Opening restores the saved instant. To follow a destination at the present date, ask for `{ fly: { to: id } }` once it is open. Changing time to resume a waiting visit uses the live date, including across a worker restart. The [page](../../apps/omnia/address.ts) keeps the style beside the link and retains the site's query parameters.

## What is covered

The [tracking checks](../../tests/run/tracking.test.ts) compare a resolved plate and fixed coordinates through a cold open, an immediate seek and another aimed zoom. A separate check with a delayed plate outline holds the seek until the source location is resolved. The [visit checks](../../tests/run/navigation.test.ts) exercise search, commands, a cold start, a missing page and an invalid hidden target. The [sky checks](../../tests/content/navigation.test.ts) use the released lifetimes, a ground pin and two stellar links. The [address checks](../../tests/omnia/address.test.ts) exercise the page's reader and writer with browser history supplied by the test. A link to the whole written before this change has no previous destination to recover.
