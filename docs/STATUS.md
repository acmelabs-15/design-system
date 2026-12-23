# Project status

Updated 2026-12-22. This file is the sole current handoff for the repository.

## Current work

Peter asked on 2026-12-22 for an audit of the component performance before any change, and then for a plan. The audit is complete ([research 25](research/25-component-performance.md)). The [plan](../tasks/plan.md) and [tasks](../tasks/todo.md) hold 17 tasks and 3 checkpoints. The work lives in the branch `claude/component-performance` and its worktree `design-system-performance`, based on main c384bb0b1.

The CI plan is complete and archived in [tasks/done/shorter-ci-runs](../tasks/done/shorter-ci-runs/plan.md). [Release 0.3.5](releases/0.3.5.md) is published.

Brain is the only workflow plugin since 2026-12-22 ([DEC-171](decisions/DEC-171-brain-only-workflow.md)). On the same day Peter stopped the move of these records to brain's current layout ([pull request 32](https://github.com/acmelabs-15/design-system/pull/32), closed). The records stay in this layout until he decides otherwise. `brain plan` and `brain status` cannot read it.

## Next step

Peter approved checkpoint 04 on 2026-12-22. All 17 tasks are resolved; the table of the [plan](../tasks/plan.md) holds each result. Checkpoint 13 is clear since 2026-12-23. The review of the whole change runs now; the records and the complete gate in CI follow. The next word that the work needs from Peter is the one for the push.

## Red checks

None. The dependency audit passes with reviewed exceptions for `tar`, `http-cache-semantics` and `promzard`, which npm bundles, and for `parse5` of the Lit compiler. They expire on 2027-01-20; [issue 004](../.scratch/maintenance/issues/004-advisory-review-deadline.md) holds each reason.

## Working tree

The worktree `design-system-performance` holds the branch of the component performance work. The worktrees `design-system-performance-1` and `design-system-performance-2` beside it belong to its building agents. Its ignored folder `.artifacts/component-performance` holds the working notes and the probe scripts of the audit.

The uncommitted changes that stood in the main checkout since 2026-10-22 are saved on the local branch `backup/main-checkout-2026-12-22`. Peter decides what to keep.

## Pending for Peter

- His word before any push or pull request of the component performance work, and on the number of pull requests.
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
- [Build folder in the published manifest](../.scratch/maintenance/issues/008-build-path-in-package.md): harmless for consumers; a fix changes published bytes.
- [Late name and description references](../.scratch/maintenance/issues/011-late-name-references.md), [Field label and help text](../.scratch/maintenance/issues/012-field-label-and-help.md), [styleInputs without effect](../.scratch/maintenance/issues/013-style-inputs-without-effect.md) and [performance findings outside the plan](../.scratch/maintenance/issues/014-performance-work-not-planned.md): found by the audit of 2026-12-22.

## Runtime and authorization

Use Bun 1.5.0.

The verified local browser runtime is:

```text
/Users/peterkloss/Library/Caches/acme-design-system/browser-checks
```

These paths are machine-specific. Verify them before use. The [verification guide](agents/verification.md) owns check policy and dependency order.

Peter's 2026-10-27 approvals covered release 0.3.3 only: its local work, the held-Pages publication order and the final records PR. They grant nothing for any other publication. On 2026-12-19 he approved the CI work of tasks 1 to 4 and task 6. On 2026-12-19 he also approved release 0.3.4 and pull request 21. That approval covers no other publication. On 2026-12-19 he approved release 0.3.5, which he published with the tag, and the workflow change that ends the manual pause of the site. On 2026-12-19 he approved the fix of the audit findings as a pull request; it changes no package and needs no release. On 2026-12-22 he approved the component performance plan with local commits and two extra worktrees, without a push. On the same day Peter allowed the main session to clear a later checkpoint itself when every item passes in a fresh run; the [plan](../tasks/plan.md#decisions) holds the rule.

## Product checkpoint

Version 0.3.5 is the latest release across five packages. [Release 0.3.5](releases/0.3.5.md), [release 0.3.4](releases/0.3.4.md).

The [specification index](../spec/README.md) routes current contracts. [Decisions](decisions/README.md), [research](research/README.md) and [completed pass history](history/systematization/pass-history.md) provide supporting context.
