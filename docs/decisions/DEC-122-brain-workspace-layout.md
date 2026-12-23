---
id: DEC-122
status: accepted
kind: decision
adr-test:
  hard-to-reverse: false
  surprising: false
  real-trade-off: false
from: user
evidence: []
decided: 2026-12-22 by Peter
---
# DEC-122: Main uses brain's current workspace layout

Main still had the layout of brain 0.9, so an agent wrote new records to old places. Main now has the layout that `/brain:setup-brain` of brain 0.16.0 creates, and every decision, research record and specification keeps its old number or order.

**What stays beside the standard**
- The three indexes `docs/specs.md`, `docs/decisions.md` and `docs/research.md`, because the instructions route readers through them.
- The local issue tracker in `.scratch/`, because eleven maintenance issues use it.
- Completed plans in `tasks/done/`, as history.

**Consequence:** `docs/STATUS.md` is history. `brain status` reports the current work from the rows and records.
