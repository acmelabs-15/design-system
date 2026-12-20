# Reused job results, 2026-12-20

Source: the quality runs of [pull request 19](https://github.com/acmelabs-15/design-system/pull/19), ubuntu-24.04 standard runners. Durations come from the GitHub API.

| Run | Change since the run before | Jobs that ran | Total |
| --- | --- | --- | --- |
| [50582283165](https://github.com/acmelabs-15/design-system/actions/runs/50582283165) | The workflow itself | All | 5 min 1 s |
| [50582728714](https://github.com/acmelabs-15/design-system/actions/runs/50582728714) | One task list | Lint and audit | 36 s |
| [50582874795](https://github.com/acmelabs-15/design-system/actions/runs/50582874795) | One unit test | Build, types and unit tests | 2 min 50 s |

- In the first run every job passed without the files that its key leaves out.
- In the second and the third run `verify` proved all 31 browser checks from the records of the first run. In the third run it compared them with archives that the run built again: the digests were equal.
