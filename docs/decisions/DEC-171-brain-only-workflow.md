---
id: DEC-171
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
# DEC-171: Use brain as the only workflow plugin

Main enabled agent-skills and brain side by side since [decision 0057](0057-maintainer-workflow-migration.md). Brain has every skill that this repository uses, so brain is the only workflow plugin, and the agent-skills marketplace goes away. One plugin leaves no doubt which version of a skill applies.

**Considered option:** auto-update of the acmelabs marketplace. Peter keeps it off; a newer brain comes through `/plugin`.
