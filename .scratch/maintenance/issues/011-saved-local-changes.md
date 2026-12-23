# Local changes saved from the main checkout

Status: ready-for-human
Type: task
Owner: Peter

## Observed result

The main checkout held nine uncommitted files, most of them since 2026-10-22. On 2026-12-22 they were saved in one commit on the local branch `backup/main-checkout-2026-12-22`, so that local main can follow GitHub. The branch is not pushed.

| Files | State |
| --- | --- |
| `.claude/settings.json` | Done: DEC-121 makes the same change. |
| `.vscode/settings.json`, `src/components/checkbox-card/checkbox-card.ts` | Open. Release 0.3.5 changed Checkbox Card after this edit. |
| `AGENTS_proposal.md`, `CLAUDE_proposal.md`, `README_proposal.md` | Open proposals |
| `docs/research/23-tanstack-delivery.md` and its line in the research index | Open research record |
| `docs/STATUS.md` | Obsolete: the status record is history. |

## Completion

Peter keeps or drops each file. Then the branch goes away.
