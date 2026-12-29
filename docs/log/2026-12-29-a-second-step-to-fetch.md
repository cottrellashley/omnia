# A fetch that stands still gets a second step

29 December 2026.

[Git gives up on a fetch that stands still](2026-12-29-a-fetch-that-stands-still.md) did not catch every case. Two shares since then did nothing but fetch the repository for 20 minutes, until GitHub stopped them: one on `main` at 13:07 UTC, and one of the pull request about [the search for towns](2026-12-29-find-a-town-by-its-name.md) at 13:56. Both had the new settings. In both, Git wrote nothing after it had begun.

Now the step that fetches has 2 minutes, where most take 10 seconds. If it has not ended by then, a second step fetches again, and the share goes on. All three machines of both workflows do so, and `tests/verify/shares.test.ts` holds it.

That a step which runs out of its time counts as failed, and that the next one runs then, is how GitHub describes it. It was not seen here, because a connection that stands still cannot be made on GitHub.
