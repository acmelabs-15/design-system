# Research 25: Component performance

Status: audit of 2026-12-22 on release 0.3.5, source 217c2c59f. It changed no product code. The [plan](../../tasks/plan.md) uses it; findings 1 to 8 are selected, finding 9 is not.

## Scope

A report says that one added component makes all other components look up their Theme again. Peter asks for an independent analysis before any change. He extends it to Box, Stack, HStack and VStack, to every component with responsive values, and to the question whether TanStack Store is used precisely enough.

Counts and wall-clock times come from headless Chromium 153 on an Apple M1 Pro; the main cases ran in WebKit and Firefox too. Throwaway test versions showed whether a cause is right. Five read-only agents examined one part each, and one of them tried to disprove the Theme design. Their results are the detailed evidence:

| Evidence | Subject |
|---|---|
| [Theme review](../verification/component-performance/theme-review.md) | Nine proved faults with cases: seven are new in the first test version, two exist in the release too |
| [Collections](../verification/component-performance/collections.md) | Growth with the number of members, state precision, Theme subscriptions |
| [Page watchers](../verification/component-performance/page-watchers.md) | Accessible names, the exact rule, missing tests, all other observers |
| [Responsive values](../verification/component-performance/responsive-values.md) | Equal values, 12 rules for stylesheets, component lists |
| [Forced layouts](../verification/component-performance/forced-layouts.md) | Which read forces which layout, and what can share one step |

## Findings, most important first

| # | Finding | Release 0.3.5 | Test version |
|---|---|---|---|
| 1 | A closed Menu Content and an empty Toast Viewport read 439 Theme tokens at every change of an ancestor | One added Badge beside 50 closed Menus: 59 ms (WebKit 136 ms, Firefox 64 ms) | 0.08 ms (0.6 ms, 0.1 ms), together with 2 |
| 2 | One added component makes every component look up its Theme twice | Beside 5,000 Badges: 10,005 lookups, 53 ms | 1 lookup, 0.05 ms |
| 3 | Each member of a collection orders and checks all members again | 40 Radios without a Radio Group: 1.9 s. 40 Tabs: 0.35 s. 100 Radios in a group: 0.33 s. The test waits about 0.05 s of each | Calls with 40 members: Radios 35.9 to 1.8 million, Tabs 6.6 to 0.56 million, Steps 3.1 to 0.28 million |
| 4 | A change of one member renders all members | Select with 40 options: 82 renders | 4 renders, the same page |
| 5 | Each element that needs a name or description reference watches its whole root | 200 Checkboxes: 200 repaints, about 3 ms for one unrelated element | 1 check, 0.5 ms |
| 6 | Ten components keep a copy of their class rules per element, and an equal responsive object counts as a new value | Box 29 KB, HStack 34 KB, Badge 15 KB. Equal objects update 20 of 20 elements | Box 18 KB, HStack 21 KB; the update is not solved yet |
| 7 | Components read the layout after they write | Two layouts per Stack with `separator`, one per Radio, one per attached Group | 10 Stacks: 21 to 3 layouts. 10 Radio Groups: 20 to 1 |
| 8 | 28 places render at each change of the Theme, but use only the locale | 20 such components at an appearance change: 43 renders | 7 renders |
| 9 | Each element with a style value has its own stylesheet | about 2.5 KB per element | Not selected: small gain, 12 rules |

- Findings 1 and 2 together: a list shows 24 rows with a Menu in each, and one step replaces 5 rows. The step takes 90 ms in the release and 11 ms in the test version. With a processor that is four times slower it takes 494 ms and 64 ms.
- A page that fills up in steps of 10 needs 4.7 s for 3,000 Badges, and 0.19 s in the test version. The total grows with the square of the page.
- The React wrappers show findings 1, 2 and 6 in the same way. The behavior exists since 0.3.0.
- Nothing works while the page is idle, and a window resize causes no layout per element except in Chart and Sparkline.

## Rules for the Theme lookup

The report asks when a lookup is necessary and who must react.

- A component looks up its Theme when it connects. A moved component or ancestor connects again.
- A Theme that arrives concerns only the components inside it. A Theme that leaves concerns only its own consumers.
- A slot change matters only when a Theme stands between that slot and its shadow host. This includes slots that are forwarded through several shadow roots.
- A plain opener of an open overlay has no lifecycle callbacks. Its path needs a watcher while the overlay is open.
- A closed overlay needs only the scope that it has already. It needs tokens while it is visible.

The first test version had seven new faults. The [review](../verification/component-performance/theme-review.md) lists them, and the plan turns each one into a test. Three consequences are easy to miss:

- `ContextRoot` serves every context, so it must stay.
- A closed Menu must keep its last tokens, because a Dialog that a Menu Item opened reads them.
- The shadow roots around a component with a Theme inside need a watcher too.

[Decision 0109](../decisions/0109-theme-resolution-architecture.md) leaves these rules to the design system, so no decision changes.

## Context and TanStack Store

Peter asks whether more use of TanStack Store would limit updates better than context. The 23 context providers hand out a fixed reference to an owner or a store, and none replaces it later. State already runs through TanStack Store ([decision 0101](../decisions/0101-state-on-tanstack-store.md)). A store cannot replace the search for the nearest Theme, because it does not know the place of a component.

The precision is missing on the reading side. About 5 of 150 subscriptions narrow their value. A comparison on the own presentation of each member is enough in all ten collections that render too much. Radio Group and Checkbox Group work this way already.

## Errors of the release

| Error | Where it goes |
|---|---|
| Menu Trigger with an authored ID loses `aria-haspopup` and `aria-expanded` when any element is added or removed | Task 14 |
| Ten components keep the old language after a locale change, for example Pagination and Code Block | Task 19 |
| Content in a closed shadow root keeps the scope of a removed Theme; an open Dialog loses its scope when its opener leaves together with an inheriting Theme | Task 03 |
| On a page without a Theme, about 60 bytes per created element are never released | Task 03 |
| Names and descriptions that arrive late | [Issue 011](../../.scratch/maintenance/issues/011-late-name-references.md) |
| Field and Checkbox Group hide a label or help text | [Issue 012](../../.scratch/maintenance/issues/012-field-label-and-help.md) |
| `styleInputs` does nothing on Text and Button | [Issue 013](../../.scratch/maintenance/issues/013-style-inputs-without-effect.md) |
| The fallback style node gets its nonce after its insertion | Belongs to the work on [issue #12](https://github.com/acmelabs-15/design-system/issues/12) |

## Limits

- No test ran in real Safari, on a phone or with assistive technology. WebKit here is the Playwright build.
- Times come from one computer. The guards in the plan use counts, because counts do not depend on the computer.
- Some raw times of the audit left out the render work and are too low. This record uses wall-clock times only.
- Findings 5 and 7 were tested with small test versions only. The number of elements that make a page slow depends on the page.
