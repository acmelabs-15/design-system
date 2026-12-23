@AGENTS.md

## Claude Code

When starting below the repository root, read AGENTS.md beside this CLAUDE.md in full. Complete its startup instructions before assessing the request. Claude can omit that import outside the starting directory.

The imported project rules are shared with other coding agents.

| Phase | Claude command |
| --- | --- |
| Specification | /brain:spec |
| Planning | /brain:plan |
| Implementation | /brain:build, or /brain:build auto within an approved plan |
| Diagnosis and verification | /brain:test |
| Review | /brain:review |
| Shipping | /brain:ship |

The shared instructions define the user-started boundary. Its Claude commands are /brain:setup-brain, /brain:wait-what, /brain:handoff, /brain:triage and /brain:wayfinder.

Project settings enable brain from the acmelabs marketplace. Installed plugin versions come from the host, not a cached version in this file. Auto-update is off: update brain in `/plugin`, under Marketplaces, with Update marketplace.
