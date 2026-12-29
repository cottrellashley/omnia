# D-0020: Where the pages are published

- Date: 28 December 2026
- Status: accepted for the pages of milestones 0 and 1. The hosts for the block, and for the site that visitors open, stay open ([open-questions.md](../open-questions.md), N5)
- Decided by: the agent that built change 0005
- Raised by: change 0005, which has to put the rig at a public link

## Decision

**Vercel publishes the pages of this repository, from `main`.** Each merge into `main` builds them with `npm run build`, and puts them at one link that anybody can open: https://omnia-zeta-six.vercel.app/rig/. The address of the site itself sends a visitor on to the rig for now. The plain page lies beside it at https://omnia-zeta-six.vercel.app/omnia/, with the worlds that it can open, which the build cooks ([D-0054](0054-the-engine-is-joined.md)). There is one project there, named `omnia`. What is set in it and not in the repository is this: the public link opens for anybody and the copies for pull requests do not, a build is told the commit that it builds, and the host adds no toolbar of its own to a page.

**`vercel.json` says how the pages are built and served.** The tests build the same pages and serve them on this machine by the same file, so what is tested is what is published.

| In `vercel.json` | Why |
|---|---|
| Two headers that keep our pages apart from every other page: `Cross-Origin-Opener-Policy` and `Cross-Origin-Embedder-Policy` | Only then does a browser give a page a fine clock. In Chrome it counts in steps of 0.005 ms in place of 0.1 ms |
| No page is kept by a browser or on the way, and neither is the code of the rig: `Cache-Control: no-store` | Nobody measures with an old copy of the page. Each first picture of the rig fetches its files again, as a first visit does |
| A browser may keep the code of the other pages for a year, which lies under `/assets/` | A file bears the hash of what is in it in its name, and the page that names it is never kept. So a visitor who comes back has the newest code, and fetches only what has changed |
| A browser may keep the pages of a world for a year, and need not ask again | A page bears the hash of what is in it as its name, so what is kept is never out of date. A visitor who comes back, or goes the same way again, has them at once |
| No comments on GitHub | Its checks say the same |
| Each address that needs a stroke at its end is named, and the host is not told to add one everywhere | A page of a world has no ending, and the host would send whoever asks for it on to another address |

**The page of Omnia names all the code that it opens with,** its two workers as well, so that a browser asks for all of it at once. Without that it hears of each file from the one before, and each time a round trip goes by. The build finds the files.

**It also asks for the pages of the world that the first picture rests on,** which are 29 files of 332 KB for our own universe. Each of them names the next ones, so without that the engine asks for one after the other. The build works the list out from the first view, with the brain itself (`tools/prove/opening.ts`). It is the same list for a window of any size. Where a link leads to another view, or the address names another world, the page asks for none of them.

The rig is built on its own, into `/rig/assets/`, and shares no file with the pages whose code is kept.

**A pull request gets a copy of the pages of its own,** which only members of the project can open. The public link shows `main` alone.

**The pages are looked at where they are published.** After each merge into `main` the workflow `published` waits until the link in [measurements/README.md](../measurements/README.md) gives the engine that was just merged. Then it opens the pages there as anybody can, moves about in both tiny worlds, opens the world that comes first, and runs the rig to its end on a software chip. It turns red where the pages do not come within five minutes, or the rig does not come to its end.

**The page carries the commit it was built from.** The file of numbers names it, so it is known which engine ran.

**A run goes on when a newer version comes out.** Each merge into `main` puts new files in the place of the old ones, and may come in the middle of a run. So the page holds all the code that a run needs from the moment it is opened, and asks the host for none of it. Only a page in a frame, such as the one of a first picture, comes from the host when its turn comes. The rig then compares the commit of that page with its own, and takes no number from another version.

## Why

- The owner works with git worktrees, GitHub and Vercel, and wants nothing beside them.
- GitHub Pages cannot send headers of our own, so the clock would be a coarse one. The owner would also have to switch it on by hand.
- A link that never changes is easier for the owner than one for each version.
- The workflow asks the link itself, and waits for no word from the host. So a publication that fails is seen too, and the proof is had at the very link that the owner opens.

## What it gives up

- **The code of the rig is fetched anew at every visit.** That is right for a page that measures.
- **A browser that knows no `prefetch`, such as Safari, still hears of the workers one step later.** Everything works there, and the first visit is as slow as it was.
- **A second ride over the same way loads less than the first.** `npm run ride` opens each ride with a clean profile, so it counts all of it.
- **A run that meets a newer version loses its first pictures.** The page says so in plain words, and the other numbers stay.
- **The host is not tried for large files.** The hosting test does that, before milestone 2.
- **The proof at the link comes after the merge.** Before it, the one command runs the same pages on this machine. A failure at the link is mended by the next pull request.
- **The link carries the name of the host.** The project has no address of its own yet.

## What it changes

`docs/plan.md`: "The tools", a row for `tools/build` in the table of folders, and "Milestone 0". `CONTRIBUTING.md`: `npm run build`. `docs/measurements/README.md`: the link. In the code: `tools/build`, `vercel.json` and `.github/workflows/published.yml`.

## How it is tested

- `tests/omnia/site.chip.test.ts` also sees that the page asks for all its code before any of it runs, and that a second visit fetches none. It sees too that the page asks for what its world opens with, and for none of that behind a link.
- `tests/prove/opening.test.ts`: with those pages alone the first picture is whole, and without any one of them it is not.
- `tests/rig/site.test.ts` holds how the pages are served and named. A rule of `vercel.json` that the test cannot read is refused, and never passed over.
- `tests/omnia/site.chip.test.ts` opens the plain page as it is built, in both tiny worlds, and without the name of a world.
- `tests/cook/offered.test.ts` cooks every world of the block, before a pull request can go in. It also builds a site from worlds of which one is missing, one is at fault, and one has another name than its folder.
- `tests/rig/rig.chip.test.ts` opens the built pages and sees the two headers, the fine clock, that no code is kept, and the way on from the first address.
- It also takes the files of the rig away from the host once a run has begun. The run has to come to its end, ask for none of them, and refuse the first pictures of a newer version.
- The same tests run at the public link, in the workflow `published`.
