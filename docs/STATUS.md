# Project status

Updated 2026-12-20. This file is the sole current handoff for the repository.

## Current work

Peter asked on 2026-12-19 for much faster CI: parallel browser checks, build caching, and no repeated types and tests. The [plan](../tasks/plan.md) and [tasks](../tasks/todo.md) hold the parts. Tasks 1 and 2 are done in [pull request 17](https://github.com/acmelabs-15/design-system/pull/17): a complete run takes [4 to 6 minutes](verification/ci-duration/parallel-jobs.md) instead of about 20.

## Next step

Task 3, in this order:

1. A ruleset of this repository requires `verify` for main.
2. [Pull request 3 of the .github repository](https://github.com/acmelabs-15/.github/pull/3) merges. It teaches the shared checks the `sharedChecks` field.
3. Pull request 17 runs once more and merges.

Then tasks 4 and 5. TypeScript 7 against decision 0053 and the trust check in the publish path stay open for them.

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
- [Publication confirmation wait](../.scratch/maintenance/issues/007-publication-confirmation-wait.md): each release needs publish-job reruns while npm reviews uploads.
- [Resizable collapse animation in Firefox](../.scratch/maintenance/issues/009-resizable-collapse-animation.md): the check fails sometimes; its cause is unverified.
- [Build folder in the published manifest](../.scratch/maintenance/issues/008-build-path-in-package.md): harmless for consumers; a fix changes published bytes.

## Runtime and authorization

Use Bun 1.4.2. The verified local executable is:

```text
.artifacts/runtime/bun-1.4.2/bun-darwin-aarch64/bun
```

The verified local browser runtime is:

```text
/Users/peterkloss/Library/Caches/acme-design-system/browser-checks
```

These paths are machine-specific. Verify them before use. The [verification guide](agents/verification.md) owns check policy and dependency order.

Peter's 2026-10-27 approvals covered release 0.3.3 only: its local work, the held-Pages publication order and the final records PR. They grant nothing for any other publication. On 2026-12-19 he approved the CI work of tasks 1 to 3. On 2026-12-19 he approved the fix of the audit findings as a pull request; it changes no package and needs no release.

## Product checkpoint

Version 0.3.3 is the latest release across five packages. [Release 0.3.3](releases/0.3.3.md), [release 0.3.2](releases/0.3.2.md).

The [specification index](../spec/README.md) routes current contracts. [Decisions](decisions/README.md), [research](research/README.md) and [completed pass history](history/systematization/pass-history.md) provide supporting context.
