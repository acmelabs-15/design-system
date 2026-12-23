# Research 25: Component performance

Status: audit of 2026-12-22 on release 0.3.5, source 217c2c59f. The [plan](../../tasks/done/component-performance/plan.md) selected findings 1 to 8; finding 9 stays out. The changes are built since 2026-12-23, see [Result](#result-2026-12-23). [Release 0.3.6](../releases/0.3.6.md) contains them.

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

[Decision 0109](../decisions/0109-theme-resolution-architecture.md#late-themes-2026-12-23) leaves slots, moves and overlays to the design system. The plan adds one duty: a Theme that arrives late tells the components inside it. The decision records that.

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
| A component with texts, for example an Input, a Select or a Copy Button, stays in memory after its removal. It happens when it leaves a dark Theme or a Theme with a locale, or before its first update. The late update subscribes it to the message catalog again | The complete unit run of the pull request showed it on 2026-12-23. Corrected in `src/shared/store-connection.ts` for every component |
| Names and descriptions that arrive late | [Issue 011](../../.scratch/maintenance/issues/011-late-name-references.md) |
| Field and Checkbox Group hide a label or help text | [Issue 012](../../.scratch/maintenance/issues/012-field-label-and-help.md) |
| `styleInputs` does nothing on Text and Button | [Issue 013](../../.scratch/maintenance/issues/013-style-inputs-without-effect.md) |
| The fallback style node gets its nonce after its insertion | Belongs to the work on [issue #12](https://github.com/acmelabs-15/design-system/issues/12) |

## Result, 2026-12-23

Each number below comes from a test or from one short timing run of the final code beside the release on the same computer. The timing starts at the markup and ends when the page is ready, so it differs from the longer test of the audit.

| # | Case | Release 0.3.5 | New code |
|---|---|---|---|
| 1 | Token reads of 10 closed Menus for one added component | 13,170 | 0 |
| 2 | Lookups for one added component beside 200 others | 405 | 1 |
| 1, 2 | A step of a list with a Menu in each of 24 rows | 57 ms | 10 ms |
| 3 | 40 Radios without a group are ready | 740 ms | 41 ms |
| 3 | 40 Tabs are ready | 1,238 ms | 76 ms |
| 4 | Renders for one change with 40 members: Select, Tabs, Steps, Accordion | 82, 42, 82, 122 | at most 4, 5, 6, 5 |
| 4 | Renders for one added item in a Command Menu with 40 | 86 | at most 5 |
| 4 | Renders for one change with 40 members in Tree View, Timeline, Breadcrumbs, Pin Input | 40 to 43 | at most 4 |
| 5 | Repaints of 20 Inputs for one unrelated element | 20 | 0 |
| 6 | Updates of 20 elements for an equal responsive object | 20 | 0 |
| 7 | Layouts for 10 new Stacks with `separator`, 10 attached Groups, 10 Radios | 21, 11, 10 | at most 3, at most 3, 1 |
| 8 | Renders of an icon or an Input for a new appearance | 1 | 0 |

After all unit tests of the product, about 60 removed components still followed the message catalog. Now none does.

The style rules of a layout component stand once per class now. Its memory was not measured again.

Five independent reviewers read the whole change on 2026-12-23. They found four faults that the change had brought in, and each one is corrected with a test:

- A walk over the page never ended in a form whose control has the name of a DOM property, for example `parentNode`.
- Radios and Tabs lost their tab entry when their group changed inside a closed `details`.
- A Dialog that a Menu Item had opened kept old colors after a change of the Theme.
- An open overlay held a writable copy of the Theme scope, which decision 0109 excludes.

### Renders after a removal, 2026-12-23

An application on release 0.3.6 counted renders and found some of components that had left the page. Many components reset their state while they leave, for example the animation of Status, Progress, Spinner and Skeleton. Their `StoreSelector` still follows that state at this moment, so each of them rendered once more. A selector now asks for no update once its host has left. A host that returns gets one update, as before.

| Step on a page with 213 items | Release 0.3.6: after the removal, of all | With the change |
|---|---|---|
| Scroll a virtual list by 100 rows | 106 of 1,101 | 0 of 995 |
| Change from the list to the board | 99 of 476 | 10 of 387 |
| Change from the board to the list | 58 of 584 | 13 of 539 |

The time did not change measurably. The change covers state behind a `StoreSelector` only. Two other sources stay:

- Direct update requests in `selection-member.ts`, `option-control.ts` and `semantic-element.ts`. They cause the rest in the table.
- Fields with `@atomState` that a component resets while it leaves. Examples are Copy Button after a copy, and an open Dialog, Drawer, Hover Card, Tooltip or Toggle Tip. A skipped request would also lose the change of a reflected attribute such as `open`, so this needs its own solution.

### Behavior that a release note must name

| Change | Before |
|---|---|
| Pagination and its parts, Code Block, Snippet, Show, Disabled Wall, Feedback, Sparkline, Markdown, Video, Toast, Toast Viewport and Flow Diagram show the new language after a change of the locale | They kept the old one |
| Checkbox Group names its first invalid member in document order | In the order of arrival |
| A supplied `filter` of Combobox runs again only when the query, the filter or the options change | At each render |
| A selection runs `renderContent` only in a Tab Panel that it mounts or opens for the first time | It ran in every mounted panel |
| The tab entry and the arrow keys pass over Radios in a closed `details` or with `content-visibility: hidden`, while others are reachable | A hidden Radio could take both |
| Corrected: content of a closed shadow root kept a removed Theme; an open Dialog lost its Theme when its opener left with it; Menu Trigger with an authored ID lost `aria-haspopup` and `aria-expanded`; a Button missed an element reference that arrived late; a label missed an Input when the control before it became hidden; a removed component with texts stayed in memory | |

## Limits

- No test ran in real Safari, on a phone or with assistive technology. WebKit here is the Playwright build.
- Times come from one computer. The guards in the plan use counts, because counts do not depend on the computer.
- Some raw times of the audit left out the render work and are too low. This record uses wall-clock times only.
- Findings 5 and 7 were tested with small test versions only. The number of elements that make a page slow depends on the page.
