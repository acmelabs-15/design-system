# Parallel CI jobs, 2026-12-19

Source: the quality runs of [pull request 17](https://github.com/acmelabs-15/design-system/pull/17), ubuntu-24.04 standard runners. Durations come from the GitHub API.

| Run | Jobs for the browser checks | Library | Total |
| --- | --- | --- | --- |
| [50572497823](https://github.com/acmelabs-15/design-system/actions/runs/50572497823), before the change | 1 | Built | 20 min 52 s |
| [50575979918](https://github.com/acmelabs-15/design-system/actions/runs/50575979918) | 16 | Built, 3 min 17 s for the job | 6 min 22 s |
| [50577261544](https://github.com/acmelabs-15/design-system/actions/runs/50577261544) | 16 | Restored, 50 s for the job | 4 min 23 s |

Both later runs passed all 44 checks. Each browser job took 95 to 179 s. About 50 to 80 s of that is preparation: checkout, the build, the browsers and a clean consumer.

The browser installation takes 16 to 46 s. Most of it is system packages for the engines, not the engines.
