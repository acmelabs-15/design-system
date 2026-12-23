---
id: DEC-119
migrated: 0.8
kind: architecture
decided: 2026-12-19
---
# Reuse the result of a CI job

A job of the quality workflow does not run again when none of its inputs changed since it passed. The run uses the earlier result instead. A manual run always checks everything.

Decided 2026-12-19 by Peter. The same day he extended it to releases, which checked everything again at first.

## How it works

1. Each job has a key: the content of every file that it can read, the Bun version and the platform. [One module](../../scripts/reuse.ts) owns the keys.
2. A job that passes saves a small artifact with its name and its key. It stays for 14 days.
3. A later run looks for that artifact. When it exists, the job is skipped. When GitHub gives no answer, the job runs.
4. `verify` accepts a skipped job only when the run planned to reuse its result. It loads the earlier browser records and proves the complete browser plan against one set of archives, as before.

## Releases

A tag reuses results only when its commit is on main. The rules of the repository let a commit into main only after its `verify` job passed, so each reused result belongs to checked source.

The archives of a tag still come from its source: the build job uses no cache. `verify` then compares the digests of these archives with the digests that the browser jobs recorded. One different byte stops the publication.

A GitHub release no longer starts the publish workflow, because its tag started it already.

## Why an old result stays correct

- A file counts as an input unless a rule leaves it out. A new file therefore causes a needless run, never a missed one.
- Each job deletes the files that its key leaves out before it starts. A job that needs such a file fails.
- The archives hold no commit. The pull request runs and the main runs of pull requests 17 and 18 made archives with the same digests.
- Results of forks never count.

## What a change runs

| Change | Jobs that run |
| --- | --- |
| Documentation, tasks or issues | Lint and audit |
| A unit test | Types and unit tests |
| One browser check | Types, unit tests and the browser job of that check |
| Source, dependencies, the site or a workflow | All |

The [measured runs](../verification/ci-duration/reused-results.md) took 5 min 1 s for all jobs, 2 min 50 s for a unit test and 36 s for documentation.

Some records are inputs: those that the site or a browser check names.

## Consequences

- Main reuses the results of the pull request when both have the same files. It still builds the site and the archives.
- The runner image and its system packages are not part of the key. The 14 days limit how old a result can be.
- A result that passed by luck is also reused. Start the workflow by hand to check everything again.
- The workflow needs the permission to read the runs of this repository.
