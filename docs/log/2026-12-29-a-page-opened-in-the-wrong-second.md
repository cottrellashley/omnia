# A page that is opened while the site is published starts by itself

29 December 2026.

The check of the public page was red once, for commit e85c9cb6. The new version went online at 10:50:32 UTC. The check opened the plain page six seconds later, and it had not started after a minute. Every page that was opened after that was right.

In that second a page may come from one version and its code from the other. The host then says that a file is not there, and that this may be kept for a year. It was asked for a file that does not exist, and it answered 404 with `public, max-age=31536000, immutable`. In Chrome 159 such a page stays dead when it is loaded again, even once the host has the file, because Chrome does not ask for it any more. The same holds for the workers. That was seen on the built page, behind a host that lacked its files for three seconds. The log of the red check does not say which file was missing, so that it was this is a conclusion, and not seen.

The page now listens from its first line on for code that does not come. It asks for each such file once more at the host itself, which also mends what the browser has kept. Then it opens again at the same link: after half a second, and three times more with longer waits. If the code never comes, the page stays and says that it has not started.

The map of the clouds was asked for again as well, but only from what the browser had kept. From the second time on the host itself is asked now.

`tests/omnia/site.chip.test.ts` opens the page behind a host that lacks each file once, and behind one that never has the code. Before the mend the page did not open behind such a host. A page that does not settle in that test now says in its message what stands on it.

[The handover page about `main` and the public page](../handoff/main-and-the-site.md) says what is left of this.
