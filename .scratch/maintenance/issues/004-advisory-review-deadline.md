# Renew the reviewed dependency evidence

Status: ready-for-agent
Type: task
Owner: maintainer review
Due: 2027-01-20

## Evidence and scope

The [dependency audit](../../../scripts/dependency-audit.ts) has exact reviewed dispositions. The one that a current finding uses is the bundled `tar` of npm, with a 2027-01-20 deadline. Their fingerprints, dependency paths, severity and advisory identity are part of the proof. The [regression tests](../../../scripts/__tests__/dependency-audit.test.ts) reject expired or changed evidence.

This is a review task, not a standing exemption. The migration's passing check does not extend the deadline or approve future dependency changes.

## Completion

Run the audit and its proof cases with the selected Bun runtime. Review current advisories and exact installed paths. Fix or explicitly resolve new findings through the applicable workflow. Save dated evidence before changing a disposition or its deadline.

Any package or product change follows its approved scope. Preserve rejection of unknown, changed or expired findings.

## Comments

2026-10-21: carried forward with the existing deadline and verification strength.

2026-12-20: the audit fails on 26 new high or critical findings, all published after 2026-10-27.

| Package | Resolution |
| --- | --- |
| `cross-spawn` 7.0.6 | Updated to 7.1.2 |
| `ws` 8.21.3 | Updated to 8.23.4 |
| `tar` 7.5.22, bundled in `npm` | Disposition until 2027-01-20. npm 12.2.3, the newest, still bundles 7.5.22; the fix is in 8.0.2. The release scripts give npm only archives that this repository builds. |

The audit no longer reports the two dispositions that expired on 2026-11-20. GitHub withdrew the `braces` advisory on 2026-10-23. Both stay expired, so a finding that comes back blocks again. Before the new deadline, check whether an npm release bundles `tar` 8.0.2 or newer.

2026-12-20: scripts/release.ts changed, so the `tar` disposition was reviewed again. The command that gives npm an archive is the same, with the same reviewed archives as its only input; only the order of the uploads and the wait changed. The deadline stays 2027-01-20.
