# Project status

Updated 2026-12-22. This file is the sole current handoff for the repository.

## Current work

On 2026-12-22 Peter selects brain as the only workflow plugin ([DEC-121](../../decisions/DEC-121-brain-only-workflow.md)). The settings, the agent instructions and the maintainer workflow specification follow it.

Peter asked on 2026-12-19 for much faster CI. The [plan](../../../tasks/done/shorter-ci-runs/plan.md) and [tasks](../../../tasks/done/shorter-ci-runs/todo.md) hold the parts. Parallel jobs, the build cache, checks without Firefox and shared checks without repeated builds are merged ([pull request 17](https://github.com/acmelabs-15/design-system/pull/17)); a ruleset requires `verify` for main. So is the move to Bun 1.5 ([decision 0118](../../decisions/DEC-118-bun-build.md), [pull request 18](https://github.com/acmelabs-15/design-system/pull/18)). The reuse of job results ([decision 0119](../../decisions/DEC-119-reuse-job-results.md), [pull request 19](https://github.com/acmelabs-15/design-system/pull/19)) is merged too. The publish job uploads packages in the order of their dependencies ([pull request 21](https://github.com/acmelabs-15/design-system/pull/21)), a tag reuses the results of its commit ([pull request 23](https://github.com/acmelabs-15/design-system/pull/23)), and the site deploys by itself after a release ([decision 0120](../../decisions/DEC-120-site-follows-npm.md)). All parts are complete. [Release 0.3.5](../../releases/0.3.5.md) is published, with the fixes of Checkbox Card and Radio Card.

## Next step

Peter starts `/brain:setup-brain` to move this workspace to brain's current layout. After that, the component performance work continues on the local branch `claude/component-performance`; its plan waits for his approval.

## Red checks

None. The dependency audit passes with reviewed exceptions for `tar`, `http-cache-semantics` and `promzard`, which npm bundles, and for `parse5` of the Lit compiler. They expire on 2027-01-20; [issue 004](../../../.scratch/maintenance/issues/004-advisory-review-deadline.md) holds each reason.

## Working tree

The uncommitted changes that stood in the main checkout since 2026-10-22 are saved on the local branch `backup/main-checkout-2026-12-22`. Peter decides what to keep.

## Pending for Peter

- On 2026-10-27 Peter asks that questions use the `ask-user-question:ask-user-question` skill. [AGENTS.md](../../../AGENTS.md) still names `brain:ask-user-question`; changing that file is his decision.
- On 2026-10-27, with Peter's approval, `Bash(gh release:*)` moves from `deny` to `ask` in his global `~/.claude/settings.json`, so each `gh release` command now asks first.

## Open follow-ups

These maintenance issues do not become resolved merely because later checks pass:

- [Earlier Hover Card activation failure](../../../.scratch/maintenance/issues/001-hover-card-activation.md): its cause remains unverified.
- [Earlier registration-test timeout](../../../.scratch/maintenance/issues/005-registration-test-timeout.md): its cause remains unverified. No assertion or timeout is relaxed.
- [Actual-platform verification](../../../.scratch/maintenance/issues/002-actual-platform-verification.md): actual Safari, assistive technology, operating-system input/autofill and background-window checks remain unperformed.
- [Owner-controlled token rotation](../../../.scratch/maintenance/issues/003-npm-token-rotation.md): rotation is unconfirmed. Release authentication is complete.
- [Dependency disposition review](../../../.scratch/maintenance/issues/004-advisory-review-deadline.md): the next review is due 2027-01-20.
- [Bun lockfile entries for bundled dependencies](../../../.scratch/maintenance/issues/006-bun-bundled-dependency-lock.md): Bun records versions it never installs; revisit with issue 004.
- [Build folder in the published manifest](../../../.scratch/maintenance/issues/008-build-path-in-package.md): harmless for consumers; a fix changes published bytes.

## Runtime and authorization

Use Bun 1.5.0.

The verified local browser runtime is:

```text
/Users/peterkloss/Library/Caches/acme-design-system/browser-checks
```

These paths are machine-specific. Verify them before use. The [verification guide](../verification.md) owns check policy and dependency order.

Peter's 2026-10-27 approvals covered release 0.3.3 only: its local work, the held-Pages publication order and the final records PR. They grant nothing for any other publication. On 2026-12-19 he approved the CI work of tasks 1 to 4 and task 6. On 2026-12-19 he also approved release 0.3.4 and pull request 21. That approval covers no other publication. On 2026-12-19 he approved release 0.3.5, which he published with the tag, and the workflow change that ends the manual pause of the site. On 2026-12-19 he approved the fix of the audit findings as a pull request; it changes no package and needs no release.

## Product checkpoint

Version 0.3.5 is the latest release across five packages. [Release 0.3.5](../../releases/0.3.5.md), [release 0.3.4](../../releases/0.3.4.md).

The [specification index](../../specs.md) routes current contracts. [Decisions](../../decisions.md), [research](../../research.md) and [completed pass history](../../history/systematization/pass-history.md) provide supporting context.
