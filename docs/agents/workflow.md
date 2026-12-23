# Repository records

Brain owns the workflow and the places of ideas, decisions, research and specifications: see the [workspace](workspace.md). This page adds the rules that only this repository has.

| Record | Place |
| --- | --- |
| Index of the specifications and current requirements | [docs/specs.md](../specs.md) |
| Index of the decisions | [docs/decisions.md](../decisions.md) |
| Index of the research | [docs/research.md](../research.md) |
| Release summaries | docs/releases/ |
| Durable verification and original evidence | docs/verification/ |
| Closed design questions and their answers | docs/design/ |
| Completed plans from before the current layout | tasks/done/ |
| Completed process history | docs/history/ and docs/agents/history/ |
| Maintenance follow-ups | [Local tracker](issue-tracker.md) |
| Live cross-package acceptance code and fixtures | scripts/verification/ |
| Scratch outputs | .artifacts/ |

Add a new decision, research record or specification to its index. Research updates the existing record of its subject; a new subject gets a new record. Numbers identify records; they do not invent a chronology.

An explicit later decision can supersede an earlier selection. Preserve the earlier reasons and date, then link the resolution. Update the current requirement once. Historical evidence keeps its original bytes and limits; only its links follow a moved file.

## Domain and decisions

The five packages share two linked contexts; the number of packages creates no glossary. Shared component terms are defined once, in the component glossary. Use component names directly. Explain a material Lit or platform trade-off when the task needs it.

Read the decisions of the changed area in full. A code difference does not silently change an approved contract: name the conflict and use brain's decision workflow. A historical count or a passing prototype proves only its recorded scope.

## Shared work

Each task names authored inputs, generated outputs, affected packages and checks. A package-local rule is justified only by an actual local difference.

A delegated task names its owned files and result-file path. The worker writes findings there. The coordinator reads the file before accepting the result and owns shared indexes, plan rows and commits. Serialize shared generator, build and browser jobs.

Keep an incomplete plan when a new request arrives, and record the interruption in its rows. A new request is not automatic approval to overwrite the existing plan or change a selected product contract.

## Migration evidence terms

These terms describe the maintainer migration records; they are not additional product contexts.

- A baseline identifies the source revision and the inputs/results whose scope is being verified.
- The migration ledger maps each original file to a destination or a justified retirement.
- A batch is a bounded group with named files and acceptance checks.
- Byte preservation means the source and destination contain exactly the same bytes, including final newlines.

The [migration evidence index](../verification/workflow-migration/README.md) owns its detailed mappings and checks. An evidence report is not another task queue.
