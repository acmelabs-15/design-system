# Publication confirms each package within one minute, but npm review takes longer

Status: ready-for-agent
Type: task
Owner: maintainer investigation

## Observed result

`publishRelease` in scripts/release.ts publishes one package, then waits for npm to serve it before it publishes the next. `waitForPublishedArchive` in scripts/release-registry.ts tries 30 times, 2 seconds apart: about one minute.

npm's review holds a new version for longer than that:

| Release | Evidence | Result |
| --- | --- | --- |
| 0.3.2 | Core uploaded about 21:40Z on 2026-10-20; npm served it about 22:01Z | Three publish attempts; all five packages public about 53 minutes after the first upload. [Release record](../../../docs/releases/0.3.2.md) |
| 0.3.3 | Publish run [40593827273](https://github.com/acmelabs-15/design-system/actions/runs/40593827273), 2026-10-27 | The core upload succeeds; the wait ends at release-registry.ts:54 and the job fails. No package is public at that point. |
| 0.3.4 | Publish run [50584408493](https://github.com/acmelabs-15/design-system/actions/runs/50584408493), 2026-12-20 | Five uploads, one after the other. Reviews: core 8 min, React 10 min, devtools 2 min, MCP 1 min. Browser was under review for more than 12 min. |

A rerun is safe only after npm serves every uploaded version. A rerun before that publishes the same version again, and npm rejects it. So each release needs a person or agent to watch the registry and rerun the job once per package.

## Open questions

- Can the job upload all pending packages first and then wait, so npm reviews them in parallel?
- Should confirmation move to a separate, longer job or a scheduled check, instead of the 15-minute publish job?
- Does the bounded wait protect anything that a longer wait would lose?

## Resolution

2026-12-20: `publishInDependencyOrder` in scripts/release-registry.ts uploads a package when every package that it requires is public. Core and browser go first, at the same time. React, devtools and MCP follow together when core is public: each needs that exact core version, so an earlier upload gives consumers a package that they cannot install.

- The job waits up to an hour for each review, so nobody has to rerun it. A moment without an answer from npm does not end the wait.
- The old wait of one minute protected nothing that a longer wait loses: the job still compares the bytes and the provenance of each public package.
- A failed package stops only the packages that require it. A rerun uploads only what npm does not serve yet, and a version that npm still reviews counts as uploaded.

Unit tests cover the order, a delayed answer, a failure and a rerun. The first release after 0.3.4 is the first real use. That release must also show that npm accepts the identity of the job for an upload that starts several minutes after the first one.

## Completion

Decide the publication flow through the applicable workflow, with a test for a delayed registry response. A successful manual rerun does not close this issue.

## Comments

2026-10-27: recorded during the 0.3.3 publication. Related to the CI duration research for issue #9's follow-up work.
