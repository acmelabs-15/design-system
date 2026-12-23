---
id: DEC-057
migrated: 0.8
kind: architecture
decided: 2026-10-21
---
# Replace the maintainer workflow with agent-skills and brain

Use the workflow established in Peter's CLI and D&D projects, adapted to this monorepo. Complete the migration to the new file and directory structure, names, content and formats. Preserving old paths can support the transition, but leaving the old structure behind a new index is not the final result.

Decided 2026-10-21 by Peter.

Remove all five skills under .agents/skills as part of the migration. The plugin skills supply the workflow. Preserve useful product decisions and evidence, while retiring or rewriting project-specific rules that contradict, collide with or confuse the new workflow. Calling a rule project-specific is not a reason to keep a conflict.

These are Peter's direct clarifications. Peter subsequently approves the concrete [migration specification](../../specs/SPEC-008-maintainer-workflow/spec.md) on 2026-10-21 through “approved,” in reply to the specification-approval request. The [implementation plan](../../tasks/done/maintainer-workflow/plan.md) and [task list](../../tasks/done/maintainer-workflow/todo.md) are subsequently approved through the task-size, dependency-order and task-boundary questions. Local implementation and verified local commits are authorized. Outward-facing actions still need their own authorization.

**Superseded in part by [DEC-121](DEC-121-brain-only-workflow.md), 2026-12-22:** brain is the only workflow plugin. The rest of this decision stays.
