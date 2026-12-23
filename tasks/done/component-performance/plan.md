# Implementation plan: component performance

Status: built, reviewed and verified on 2026-12-23 in [pull request 33](https://github.com/acmelabs-15/design-system/pull/33). Peter approved the plan on 2026-12-22, with strict limits for tests and agents ([Effort and runs](#effort-and-runs)), and the push on 2026-12-23. Current execution state belongs in [STATUS](../../../docs/STATUS.md). The task blocks belong in [todo.md](todo.md). The audit is [research 25](../../../docs/research/25-component-performance.md).

## Outcome

- A new, changed or removed component makes only the affected components work, however large the page is.
- Collections with 40 members open without a visible delay, and one change renders only the members that change.
- Layout components need less memory, and equal responsive values cause no update.
- Browser suites guard each result with counts, not with times.

No public interface, appearance or specification changes.

## Decisions

| Decision | Source and reason |
|---|---|
| Fix findings 1 to 8. Leave out one shared stylesheet for equal elements | Peter, 2026-12-22. The gain is about 2.5 KB per element, and a correct version must follow [12 rules](../../../docs/verification/component-performance/responsive-values.md). |
| Tests of today's correct behavior come before each risky change | The first Theme test version had seven new faults that its own tests did not show. |
| `ContextRoot` stays | It serves every context. Without it, parts that are defined before their owner find no owner. |
| No component keeps a member order between two passes | A kept order was wrong in 4 of 74 tested states. |
| Each member compares its own presentation, not only its value | The evidence shows the same page with 4 renders instead of 82. |
| What stays out becomes an issue | Issues [011](../../../.scratch/maintenance/issues/011-late-name-references.md) to [014](../../../.scratch/maintenance/issues/014-performance-work-not-planned.md). |
| The main session clears a later checkpoint itself when every item passes in a fresh run there. It then posts a short note and continues. It stops and asks when an item fails without a clear fix, cannot run or needs judgment | Peter, 2026-12-22. This replaces the review item of a checkpoint. A push, a deletion or a release still needs Peter's word. |
| Runs are few and short, and a script enforces it. Agents get a model and an effort level that fit the task, never max | Peter, 2026-12-22, after the audit ran too many tests at too high an effort. |

## Tasks

| # | Task | Type | Status | Blocked by | Result |
|---|---|---|---|---|---|
| 01 | Test the Theme lookup of today in a browser suite | task | resolved | — | 71a5b4fd4; theme suite: 34 of 34 in Chromium and WebKit on unchanged product code |
| 02 | Stop the work of closed Menus and empty Toast Viewports | task | resolved | 01 | d8f8e1919; 679 unit tests pass; theme, dialog, toast and tooltip suites pass in Chromium; 4,829 token reads become 0 |
| 03 | Look up the Theme only when a place changes | task | resolved | 01, 02 | d27fa1fb5; theme suite 52 of 52 in Chromium and WebKit; 698 unit tests pass; a second reader found 12 points in two rounds, 10 are corrected and 2 accepted; 2,028 random changes without a wrong Theme |
| 04 | Checkpoint: Theme and overlays | checkpoint | resolved | 01, 02, 03 | theme, dialog, toast, tooltip and input suites pass in Chromium and WebKit; a step of a list with a Menu in each row takes 11 ms, the release 59 ms; Peter approved it on 2026-12-22 |
| 05 | Test the collections of today in browser suites | task | resolved | — | cbe38ca84, merged in ac6fc5422; radio 12 of 12 and checkbox-group 4 of 4 in both engines; tabs check passes |
| 06 | Check Radios without a group once per change | task | resolved | 05 | 3da7019d9, merged in 3a34395a1; radio 14 of 14 in Chromium; 679 unit tests pass |
| 07 | Order the members of Radio Group, Checkbox Group and Segmented Control once | task | resolved | 05, 06 | 6c3a21423, merged in fcc1ac123; radio 14 of 14 and checkbox-group 4 of 4 in Chromium; 690 unit tests pass, no type error |
| 08 | Update only the Tabs that change | task | resolved | 05, 06 | 0679fd43c, merged in 7c83243a9; tabs check passes in Chromium and WebKit; one selection renders at most 5 elements |
| 09 | Update only the Steps that change | task | resolved | — | ac96424ef, merged on 2026-12-22; steps suite 16 of 16 in Chromium; one change renders at most 6 elements |
| 10 | Update only the options that change in Select, Multi Select and Combobox | task | resolved | 07 | 5cda3b1cb, merged in cd90c9f82; combobox suite passes in Chromium; one selection renders at most 4 elements |
| 11 | Update only the members that change in Command Menu and Accordion | task | resolved | — | 706e3f2a3, merged on 2026-12-22; command-menu 16 of 16 and accordion 23 of 23 in Chromium; at most 5 renders each |
| 12 | Update only the members that change in Tree View, Timeline, Breadcrumbs and Pin Input | task | resolved | — | 857d96260, merged in 9dc5cd0ea; 13 unit tests pass, no type error; one change with 40 members renders at most 4 members in each of the four |
| 13 | Checkpoint: collections | checkpoint | resolved | 05, 06, 07, 08, 09, 10, 11, 12 | radio 14, checkbox-group 4, steps 16, combobox 1, command-menu 16, accordion 23, tree-view 15, pin-input 33 and stack 11 pass in Chromium and WebKit; the tabs check passes in both; 40 Radios are ready in 44 ms and 40 Tabs in 73 ms, in the release 754 and 1,275 ms. Cleared on 2026-12-23 with Peter's permission |
| 14 | Repaint accessible names only when their source changes | task | resolved | — | e1658c2b7, merged in bcbf6766e; input 13 of 13 in Chromium and WebKit, calendar 28 of 28, tooltip 23 of 23; 698 unit tests pass, no type error |
| 15 | Keep style rules once per layout component class | task | resolved | — | e447648ac, merged in f3d5b66c6; 679 unit tests pass, no type error |
| 16 | Ignore equal responsive values | task | resolved | 15 | 3a91b7e5a, merged in 737551ab7; 141 unit tests of the touched files pass, no type error in the product; the React check passes 14 of 14 in Chromium and WebKit; equal values render nothing in 7 components |
| 17 | Measure stacks and Groups in one shared step | task | resolved | — | f5983c6e2, merged in ce3fa1be2; stack suite 11 of 11, radio 14, feedback 14 and toolbar 13 in Chromium; 37 unit tests pass, no type error; 10 new Stacks and 10 new attached Groups cause at most 3 layouts each, before 21 and 11 |
| 18 | Render texts only when the language changes: shared bases | task | resolved | — | 99dc9b6dd, merged in f856c6619; 28 unit tests of the touched files pass, no type error; an appearance or density change renders none of the six kinds, a locale change renders each once |
| 19 | Render texts only when the language changes: all other components | task | resolved | 18 | 7b4b46bed, merged in 4ac5c0085; 731 unit tests pass, no type error in the product; 38 files follow only the language, and 15 texts that stayed in the old language now change |
| 20 | Complete checks, review and records | checkpoint | resolved | 04, 13, 14, 16, 17, 19 | The complete gate passes in CI on 16cecf1c1: 18 of 18 checks in 4 min 40 s, with every browser suite in Chromium and WebKit. Its first run failed one unit test, which had found a memory fault; 703f6c734 corrects it. Five reviewers read the whole change, and one of them read the later corrections |

## Order and parallel work

`brain plan` cannot read this file, because the workspace has the older layout. These waves come from the table by hand.

| Wave | Tasks that can start |
|---|---|
| 1 | 01, 05, 09, 11, 12, 14, 15, 17, 18 |
| 2 | 02, 06, 16, 19 |
| 3 | 03, 07, 08 |
| 4 | 04, 10 |
| 5 | 13 |
| 6 | 20 |

At most three builders work at the same time. Browser checks must run one after the other on this computer, and more builders would only wait for them. Tasks that share files stay in one track:

| Track | Tasks in this order | Builder |
|---|---|---|
| A | 01, 02, 03, 04 | Main session, because it knows the Theme findings best |
| B | 05, 06, 07, 08, 10 | One agent per task |
| C | 15, 16, 17, 14 | One agent per task |
| D, when a place is free | 09, 11, 12, 18, 19 | One agent per task |

Each agent works in its own local worktree from the head of this branch. The main session reads each result and merges one task at a time. It alone changes this table, STATUS and the records.

## Effort and runs

Peter's rules of 2026-12-22: tests and probes run only when the task needs them, and never longer than needed. No agent gets max effort; high is the most. Opus 5.6 and Sonnet 5.6 are the models, and each task gets the one that fits it.

| Tasks | Model | Effort |
|---|---|---|
| 01 to 04, 13, 20 | Main session | — |
| 06, 14, second reader of 03 | Opus 5.6 | high |
| 07, 08, 10, 15, 17 | Opus 5.6 | medium |
| 05, 09, 11, 16, 18 | Sonnet 5.6 | medium |
| 12, 19 | Sonnet 5.6 | low |

Every test, type check and measurement starts through one gate script in the ignored folder `.artifacts/component-performance`. It counts the runs of each task and writes them down. It stops a unit run after 20 seconds and every other run after 60 seconds. It lets one browser run at a time, and it refuses more than two extra runs per task; then the task stops and reports. Before a browser run it builds only the changed modules, which takes 3 seconds instead of 50.

A run is one start of a test, a suite or a measurement. Unit tests and types in one command count as one run.

| Kind of task | Tasks | Planned runs | What they are |
|---|---|---|---|
| Suite for today's behavior | 01, 05 | 2 each | First run, one run after corrections |
| Change with a new test | 02, 06 to 11, 15 to 17 | 3 each | The new test fails; it passes with the touched unit tests and types; the touched browser suites in Chromium |
| Difficult change | 03, 14 | 4 each | As above, plus one run for the cases of the review or the evidence |
| Small or mechanical change | 12, 18, 19 | 2 each | The new test fails; it passes with the touched unit tests and types |
| Checkpoint | 04, 13 | 2 each | The suites of the group in Chromium and WebKit; one timing run without other work on the computer |
| End | 20 | none on this computer | The complete gate runs once, in CI on the pull request |

That is 52 planned runs. In the end there were 91, with 13 minutes in total and 53 seconds for the longest one. The corrections of the review account for 16 of them. A merge needs a run only when the merged files differ from the files that the task tested. Every new case uses the smallest page that shows the point, at most 40 members, and no waiting time.

## Risks

| Risk | Impact | Control |
|---|---|---|
| The new lookup misses a change that today's wide search catches | high | Task 01 comes first; each fault of the review is a test; a second reader checks task 03 before its merge |
| An accessible name or description gets lost | high | Task 14 tests names in the accessibility tree and follows the exact rule of the evidence |
| A member shows an old state | medium | The comparison covers the complete presentation list of the evidence; the suites compare the page |
| Members get a wrong order after a move | medium | Task 05 turns the archived checks into tests before tasks 06 to 08 |
| A layout element loses its values in another document | medium | The existing adoption tests stay; task 15 changes class data only |
| Two builders change the same file | low | Tracks; one merge at a time |

## Answered question

- Number of pull requests. The first idea was three smaller ones. The tasks were built side by side, so their commits are mixed now, and later corrections touch several groups. One pull request is the simple way. Peter chose one pull request on 2026-12-23.
