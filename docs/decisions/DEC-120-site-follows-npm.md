---
id: DEC-120
migrated: 0.8
kind: architecture
decided: 2026-12-19
---
# The documentation site follows npm by itself

The site deploys from main only when npm serves the version that main names. When a publication finishes, the site deploys by itself. No release step changes a setting any more.

Decided 2026-12-19 by Peter.

## Why

The examples of the site name the version of the packages. A release merges its new version into main before npm serves it, and the review of npm can take 25 minutes. Until now, someone set `ACME_PAGES_ENABLED` to false before each release, then back to true, and ran the deployment again.

## How it works

1. Each run of the [Pages workflow](../../.github/workflows/pages.yml) asks npm for the five packages at the version of main. [One module](../../scripts/site-release.ts) does that.
2. When npm has all five, the site deploys. When one is missing, the deployment is skipped and the run stays green.
3. When npm gives no clear answer, the run fails. A skipped deployment would go unnoticed.
4. When the publish workflow passes, GitHub starts the Pages workflow again on the newest commit of main. That run finds the packages and deploys.

## Consequences

- Other changes that land on main during a publication wait for it, then deploy with it.
- When a publication fails, the site keeps its old version until a later publish run passes.
- `ACME_PAGES_ENABLED` had no use any more and is deleted. To stop all deployments, disable the workflow in GitHub.
- The Pages workflow runs only the code of main after a publication, never the code of the tag.

## Rejected

- A deployment from the publish workflow: it needs write access to Pages in the workflow that publishes, and it would put back the site of the tag when main has newer commits.
- A wait inside the Pages workflow: it would hold a machine and block every later deployment for the whole review.
