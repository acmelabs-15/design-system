# Project status

Updated 2026-12-20. This file is the sole current handoff for the repository.

## Current work

Peter asked on 2026-12-19 for much faster CI. The [plan](../tasks/plan.md) and [tasks](../tasks/todo.md) hold the parts. Parallel jobs, the build cache, checks without Firefox and shared checks without repeated builds are merged ([pull request 17](https://github.com/acmelabs-15/design-system/pull/17)); a ruleset requires `verify` for main. So is the move to Bun 1.5 ([decision 0118](decisions/0118-bun-build.md), [pull request 18](https://github.com/acmelabs-15/design-system/pull/18)). The reuse of job results ([decision 0119](decisions/0119-reuse-job-results.md), [pull request 19](https://github.com/acmelabs-15/design-system/pull/19)) is merged too. [Release 0.3.4](releases/0.3.4.md) is published. The publish job now uploads packages in the order of their dependencies ([pull request 21](https://github.com/acmelabs-15/design-system/pull/21)).

## Next step

[Release 0.3.5](releases/0.3.5.md) is on main ([pull request 26](https://github.com/acmelabs-15/design-system/pull/26)); Peter publishes it with the tag v0.3.5, and the record holds the steps in order. The site then deploys by itself ([decision 0120](decisions/0120-site-follows-npm.md)), once its pull request is merged. It brings the fixes of Checkbox Card and Radio Card ([issue 010](../.scratch/maintenance/issues/010-selection-card-alignment-and-state-outlines.md)) and of the disabled description text to consumers. It must also confirm task 5 (a tag reuses the results of its commit) and [issue 007](../.scratch/maintenance/issues/007-publication-confirmation-wait.md).

## Red checks

None in the dependency audit: the findings of December 2026 are resolved, and [issue 004](../.scratch/maintenance/issues/004-advisory-review-deadline.md) holds each resolution. The disposition for the `tar` copy inside npm expires on 2027-01-20.

## Working tree

Another session owns uncommitted changes from 2026-10-22 and 2026-10-23: `.vscode/settings.json`, `src/components/checkbox-card/checkbox-card.ts`, `AGENTS_proposal.md`, `CLAUDE_proposal.md` and `README_proposal.md`. They stay in the working tree and are never staged with other work.

## Pending for Peter

- On 2026-10-27 Peter asks that questions use the `ask-user-question:ask-user-question` skill. [AGENTS.md](../AGENTS.md) still names `brain:ask-user-question`; changing that file is his decision.
- On 2026-10-27, with Peter's approval, `Bash(gh release:*)` moves from `deny` to `ask` in his global `~/.claude/settings.json`, so each `gh release` command now asks first.

## Open follow-ups

These maintenance issues do not become resolved merely because later checks pass:

- [Earlier Hover Card activation failure](../.scratch/maintenance/issues/001-hover-card-activation.md): its cause remains unverified.
- [Earlier registration-test timeout](../.scratch/maintenance/issues/005-registration-test-timeout.md): its cause remains unverified. No assertion or timeout is relaxed.
- [Actual-platform verification](../.scratch/maintenance/issues/002-actual-platform-verification.md): actual Safari, assistive technology, operating-system input/autofill and background-window checks remain unperformed.
- [Owner-controlled token rotation](../.scratch/maintenance/issues/003-npm-token-rotation.md): rotation is unconfirmed. Release authentication is complete.
- [Dependency disposition review](../.scratch/maintenance/issues/004-advisory-review-deadline.md): the next review is due 2027-01-20.
- [Bun lockfile entries for bundled dependencies](../.scratch/maintenance/issues/006-bun-bundled-dependency-lock.md): Bun records versions it never installs; revisit with issue 004.
- [Publication confirmation wait](../.scratch/maintenance/issues/007-publication-confirmation-wait.md): fixed in the code; the first release after 0.3.4 must confirm it.
- [Build folder in the published manifest](../.scratch/maintenance/issues/008-build-path-in-package.md): harmless for consumers; a fix changes published bytes.

## Runtime and authorization

Use Bun 1.5.0.

The verified local browser runtime is:

```text
/Users/peterkloss/Library/Caches/acme-design-system/browser-checks
```

These paths are machine-specific. Verify them before use. The [verification guide](agents/verification.md) owns check policy and dependency order.

Peter's 2026-10-27 approvals covered release 0.3.3 only: its local work, the held-Pages publication order and the final records PR. They grant nothing for any other publication. On 2026-12-19 he approved the CI work of tasks 1 to 4 and task 6. On 2026-12-19 he also approved release 0.3.4 and pull request 21. That approval covers no other publication. On 2026-12-19 he approved the preparation of release 0.3.5, the merge of its pull requests and a workflow change that ends the manual pause of the site. On 2026-12-19 he approved the fix of the audit findings as a pull request; it changes no package and needs no release.

## Product checkpoint

Version 0.3.4 is the latest release across five packages. [Release 0.3.4](releases/0.3.4.md), [release 0.3.3](releases/0.3.3.md).

The [specification index](../spec/README.md) routes current contracts. [Decisions](decisions/README.md), [research](research/README.md) and [completed pass history](history/systematization/pass-history.md) provide supporting context.
