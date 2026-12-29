# Checks that have nothing to do with a change are left to main

29 December 2026.

GitHub took about 61 minutes of machine for each pull request, on 20 machines that all of them share. Now a pull request leaves the shares `cook`, `brain`, `draw-a-to-f` and `draw` to `main` where it changes nothing that their tests rest on. What they rest on is read from the files themselves: what a test names, what that names, and so on (`tools/verify/rests-on.ts`). The other sort of processor runs only the tests that hold the names of pages and those of the contract, in place of all of the cook's. The last 30 merges would have taken 13% less. Four more files of tests that draw go on with the page that is open already, which saves the 20 s that the software chip needs to build it.
