# Tasks: component performance

The [plan](plan.md) owns status, order, effort and runs. Evidence: [Theme review](../../../docs/verification/component-performance/theme-review.md), [collections](../../../docs/verification/component-performance/collections.md), [page watchers](../../../docs/verification/component-performance/page-watchers.md), [responsive values](../../../docs/verification/component-performance/responsive-values.md), [forced layouts](../../../docs/verification/component-performance/forced-layouts.md). Paths without a folder start at `src/`. Numbers called "today" come from release 0.3.5.

Every task: runs start only through the gate script of the [plan](plan.md#effort-and-runs). New tests use counts, never times. The touched unit tests and the types pass. A public interface, an appearance or a specification does not change; if it must, stop and ask.

## Task 01: Test the Theme lookup of today in a browser suite

**Description:** Add a browser suite for Theme with every case that is right in the release: nested, late, moved and removed Themes; named, renamed, removed, manual and forwarded slots; open and closed shadow roots; another document; overlays that follow their opener; parts that are defined before their owner (Command Menu, Steps, Dialog Close, Menu Item). The cases come from the audit and from the review, issues 1 to 5. Cases that fail in the release go into the task that corrects them.

**Acceptance criteria:**
- [x] The suite passes on unchanged product code in Chromium and WebKit.
- [x] Each of the review cases B1, B3 to B5, C1, C2, D1, E1, E2, O1 and each late definition of issue 1 is a named case.
- [x] The case for custom tokens uses a real Theme token, for example `--ds-gray-1000`.

**Verification:** `ACME_COMPONENT_SUITES=theme bun scripts/component-browser-checks.ts`

**Files likely touched:** components/theme/__tests__/theme.browser.ts (new); scripts/verification/component-browser/cases.json.

**Scope:** M

## Task 02: Stop the work of closed Menus and empty Toast Viewports

**Description:** A closed Menu Content and an empty Toast Viewport stop watching their ancestors and read no tokens. They keep the tokens of their last opening, because a Dialog that a Menu Item opened reads them. An open overlay reads its tokens again only when an attribute of an ancestor or its path changes, not for each new child of an ancestor.

**Acceptance criteria:**
- [x] One added component beside 10 closed Menus and an empty Toast Viewport causes no token read. Today 10 closed Menus cause 13,170 reads.
- [x] Custom tokens reach an open Menu, a submenu and a Toast until the exit animation ends, and a Dialog that a Menu Item opened keeps them when the Menu closes.
- [x] Opening and closing a Menu renders each Menu Item as often as today.

**Verification:** the theme, dialog, toast and tooltip suites; `bun test` for Menu, Toast and the overlay theme.

**Files likely touched:** internal/overlay-theme/overlay-theme.ts; components/menu-content/menu-content.ts; components/menu/menu.ts; shared/menu-context.ts; components/toast-viewport/toast-viewport.ts.

**Scope:** M

## Task 03: Look up the Theme only when a place changes

**Description:** Replace the page-wide invalidation in the Theme context with the rules of [research 25](../../../docs/research/25-component-performance.md#rules-for-the-theme-lookup). Theme writes its attributes only when they change. `ContextRoot` stays. The nine faults of the review are requirements.

**Acceptance criteria:**
- [x] One added component causes one lookup beside 10 and beside 200 components. Today 25 and 405. A Button that starts to load, a Menu that opens and a removed child cause none elsewhere.
- [x] The complete theme suite passes. New cases pass that fail today: content of a closed root when its Theme leaves, and an open Dialog when its opener and an inheriting Theme leave together.
- [x] A slot change asks only the consumers of Themes around that slot, and one flush walks a Theme once. Removed components leave nothing behind, also on a page without a Theme.
- [x] A second reader who did not build the change finds no open fault.

**Verification:** the theme suite in both engines; `bun test src/shared/__tests__/theme-context.test.ts src/components/theme`. One run of the random moves of the review with `moveBefore` and manual slots on the release tells whether its crash belongs to the browser.

**Files likely touched:** shared/theme-context.ts; components/theme/theme.ts; shared/__tests__/theme-context.test.ts; the theme suite and cases.json.

**Scope:** M

## Checkpoint 04: Theme and overlays

- [x] The theme, dialog, toast and tooltip suites pass once in both engines on the merged branch.
- [x] One timing run of the list with a Menu in each row: a step stays below one frame, 16.7 ms. Today 90 ms.
- [x] Peter sees the result before a pull request.

## Task 05: Test the collections of today in browser suites

**Description:** Turn the archived checks of 2026-09-21 for Radio and Checkbox Group into suites, and close the gaps that the evidence lists in part 2: order after a move, slotted members, one tab entry, required and validity, form association, and the order of moved Tabs.

**Acceptance criteria:**
- [x] Each row "Must stay true" of the evidence has at least one named case that passes on unchanged product code in both engines.
- [x] The archived cases that the evidence names are in the suites, and no other archived case.

**Verification:** `ACME_COMPONENT_SUITES=radio,checkbox-group bun scripts/component-browser-checks.ts`, and the tabs check.

**Files likely touched:** components/radio/__tests__/radio.browser.ts (new); components/checkbox-group/__tests__/checkbox-group.browser.ts (new); components/tabs/__tests__/tabs.browser.ts; scripts/verification/component-browser/cases.json.

**Scope:** M

## Task 06: Check Radios without a group once per change

**Description:** Add one function to `shared/composed-tree.ts` that sorts members into document order and builds one ancestor path per member. One pass for Radios of one name orders them once and computes required, checked and the tab entry once. It informs the other Radios only when one of these values changed. A Radio that leaves clears the stored values. The question "is it visible?" uses `checkVisibility`, with today's way for browsers without it.

**Acceptance criteria:**
- [x] 40 new Radios of one name need at most 5 % of today's 959,706 order comparisons.
- [x] 10 new Radios cause one layout. Today 10.
- [x] The radio suite passes.

**Verification:** the radio suite; `bun test` for Radio, native-form and roving-tabindex.

**Files likely touched:** shared/composed-tree.ts; shared/radio-peers.ts; shared/roving-tabindex.ts; components/radio/radio.ts.

**Scope:** M

## Task 07: Order the members of Radio Group, Checkbox Group and Segmented Control once

**Description:** Each group pass orders its members once with the function of task 06. The old function `selectionOrder` goes away. A change inside one member no longer checks all members.

**Acceptance criteria:**
- [x] One pass sorts once, for each of the three components.
- [x] `selectionOrder` has no caller and is removed.
- [x] The radio and checkbox-group suites pass.

**Verification:** both suites; `bun test` for the three components.

**Files likely touched:** shared/radio-navigation.ts; shared/single-selection-group.ts; shared/selection-member.ts; components/checkbox-group/checkbox-group.ts; shared/option-control.ts.

**Scope:** M

## Task 08: Update only the Tabs that change

**Description:** One pass of Tabs orders the tabs once and computes selection, counterparts and the tab entry once. Each Tab and Tab Panel compares its own presentation. A change inside a panel does not start a pass. `tabOrder` goes away.

**Acceptance criteria:**
- [x] One selection with 40 Tabs renders at most 5 elements. Today 42.
- [x] One pass sorts once, and a change inside a panel reads no layout of the tabs.
- [x] The tabs check passes, with the moved tabs of task 05.

**Verification:** the tabs check in both engines; `bun test src/components/tabs src/components/tab src/components/tab-panel`.

**Files likely touched:** components/tabs/tabs.ts; components/tab/tab.ts; components/tab-panel/tab-panel.ts; shared/tab-parts.ts.

**Scope:** M

## Task 09: Update only the Steps that change

**Description:** Each view of Steps looks up index, count and part once. Each part compares its own presentation. After a render, Steps updates only a trigger with a wrong tab entry.

**Acceptance criteria:**
- [x] One change with 40 steps renders at most 6 elements. Today 82.
- [x] The search steps for 40 steps grow in proportion to the number of steps.
- [x] The steps suite passes.

**Verification:** the steps suite; `bun test` for the Steps parts.

**Files likely touched:** components/steps/steps.ts; shared/steps-context.ts; components/step-trigger/step-trigger.ts.

**Scope:** M

## Task 10: Update only the options that change in Select, Multi Select and Combobox

**Description:** The owner computes the visible options once per change. Each option compares its own presentation. The owner listens only to the slots that hold options, not to the text of the trigger.

**Acceptance criteria:**
- [x] One selection with 40 options renders at most 4 elements. Today 82 in Select, 41 in Combobox.
- [x] One edit of the search text in Combobox ranks the options once. Today 140 times.
- [x] The combobox suite passes.

**Verification:** the combobox suite; `bun test` for Select, Multi Select, Combobox and Option.

**Files likely touched:** shared/option-control.ts; components/option/option.ts; components/combobox/combobox.ts; shared/composed-participants.ts.

**Scope:** M

## Task 11: Update only the members that change in Command Menu and Accordion

**Description:** Each command item and each accordion part compares its own presentation. Each owner computes the shared values once per change.

**Acceptance criteria:**
- [x] One added item in a Command Menu with 40 items renders at most 5 elements. Today 86.
- [x] One expanded section of 40 renders at most 5 elements. Today 122.
- [x] The command-menu and accordion suites pass.

**Verification:** both suites; `bun test` for both components.

**Files likely touched:** components/command-menu/command-menu.ts; shared/command-context.ts; components/accordion/accordion.ts; components/accordion-item/accordion-item.ts; shared/disclosure.ts.

**Scope:** M

## Task 12: Update only the members that change in Tree View, Timeline, Breadcrumbs and Pin Input

**Description:** Add a comparison to the derived value that each member reads. The Tree View test uses `items`.

**Acceptance criteria:**
- [x] One change in a collection of 40 renders at most 4 members. Today about 41 to 43.
- [x] The page looks the same after each change: the unit tests compare text and state attributes of all members.

**Verification:** `bun test` for the four components. Checkpoint 13 runs the tree-view and pin-input suites.

**Files likely touched:** shared/tree-context.ts; components/tree-view/tree-view.ts; shared/timeline-context.ts; shared/breadcrumbs-context.ts; components/pin-input/pin-input.ts.

**Scope:** M, mostly one line per file

## Checkpoint 13: Collections

- [x] The suites of tasks 05 to 12 pass once in both engines on the merged branch, with tree-view and pin-input.
- [x] One timing run: 40 Radios without a group and 40 Tabs are ready within 0.15 s. Today 1.9 s and 0.35 s.
- [x] Peter sees the result before a pull request. Peter's permission of 2026-12-22 replaces this review; the note of the checkpoint shows the result.

## Task 14: Repaint accessible names only when their source changes

**Description:** Replace the watcher of each element with one watcher per root that follows the [exact rule](../../../docs/verification/component-performance/page-watchers.md), part 2. Menu Trigger and Menu Item set their state attributes again after such a repaint. The first commit adds the missing tests of part 3; the second changes the code.

**Acceptance criteria:**
- [x] One unrelated new element with an ID causes no repaint of 20 Inputs. Today 20.
- [x] Every case of part 3 that is right today stays right, among them cases a to e of part 2. Tests read the accessibility tree.
- [x] Three cases that fail today pass: Menu Trigger with an authored ID, an element reference on a Button that is inserted late, and a label whose first input becomes hidden.
- [x] Resize Handle, Calendar, Tooltip and Table stay as they are; issue 011 owns them.

**Verification:** the new input suite, the calendar and tooltip suites; `bun test src/shared/__tests__/semantic-element.test.ts`.

**Files likely touched:** shared/semantic-element.ts; shared/native-form-element.ts; components/menu-trigger/menu-trigger.ts; components/menu-item/menu-item.ts; components/input/__tests__/input.browser.ts (new); cases.json.

**Scope:** L. It stays one task, because the tests and the rule belong to one module.

## Task 15: Keep style rules once per layout component class

**Description:** Attribute names, keys and validators of the style inputs move from each element to its class. The document is an argument of the check. State, subscription and start attributes stay with the element. The [evidence](../../../docs/verification/component-performance/responsive-values.md), part 3, lists which part belongs where.

**Acceptance criteria:**
- [x] Two Boxes use the same rules, and a subclass with its own properties or display modes gets its own rules.
- [x] No class data refers to an element, so the first Box of a page can be collected.
- [x] The existing tests for style inputs, adoption and nonces pass without a change.

**Verification:** `bun test` for the style input and style renderer tests; the browser check for scoped registration.

**Files likely touched:** shared/style-input-controller.ts; shared/ordered-style-inputs.ts; shared/style-input-binding.ts; shared/layout-element.ts; components/video/video.ts.

**Scope:** M

## Task 16: Ignore equal responsive values

**Description:** A new value that is equal in content causes no update. The comparison uses the stored copy, not the reference, because a caller can change its own object. The order of properties stays significant.

**Acceptance criteria:**
- [x] A second render with equal scalars, objects or arrays updates no Box, HStack, Text or Simple Grid, in Lit, with `styleInputs` and in React. Today 20 of 20 for objects.
- [x] A caller that changes its object in place and renders again gets the new value.
- [x] `styleInputs` still restores its values at each render.

**Verification:** `bun test` for the touched files; one browser run with the React wrappers.

**Files likely touched:** shared/ordered-style-inputs.ts; shared/typography-element.ts; components/simple-grid/simple-grid.ts; components/list/list.ts; components/book/book.ts.

**Scope:** M

## Task 17: Measure stacks and Groups in one shared step

**Description:** Move the batch of Middle Truncate into its own shared module. All owners of one frame read first, then write, then read again. Stacks with `separator` and Groups use it. A Group whose members use no result does not measure. A failed or removed owner does not stop the others.

**Acceptance criteria:**
- [x] 10 new HStacks with `separator` cause at most 3 layouts, and 10 new attached Groups at most 3. Today 21 and 11.
- [x] The separators have the same place and size as today, also with wrapping, right-to-left direction and responsive direction.
- [x] A Group that is not attached and does not grow reads no layout. Middle Truncate cuts its text as today.

**Verification:** a new stack suite; `bun test` for Stack, Group and Middle Truncate.

**Files likely touched:** shared/layout-batch.ts (new); components/middle-truncate/middle-truncate.ts; shared/stack-separators.ts; shared/group-layout.ts; components/stack/__tests__/stack.browser.ts (new); cases.json.

**Scope:** M

## Task 18: Render texts only when the language changes: shared bases

**Description:** One controller in `shared/messages.ts` renders a component when the message catalog or the inherited locale changes. The six shared bases use it. `shared/formatting-element.ts` is the model. Icons keep their text for missing artwork.

**Acceptance criteria:**
- [x] A change of appearance or density renders no icon and no Input.
- [x] A change of the locale renders each user once.

**Verification:** `bun test` for the messages, icon and formatting tests.

**Files likely touched:** shared/messages.ts; shared/icon-element.ts; shared/single-line-control.ts; shared/option-control.ts; shared/message-element.ts; shared/dialog-action.ts; shared/steps-action.ts.

**Scope:** M. Six files change by one line.

## Task 19: Render texts only when the language changes: all other components

**Description:** The other components with their own subscription use the controller of task 18. Ten components read the locale without a subscription and get it now: Pagination, Code Block, Snippet, Show, Disabled Wall, Feedback, Sparkline, Markdown, Video and Toast Viewport. The [evidence](../../../docs/verification/component-performance/collections.md), part 4, has the complete list. On 2026-12-23 the source showed the same fault in five more files: the Pagination actions, Pagination Page Size, Pagination Position, Toast and Flow Diagram. They get it too, and so does the shared base of Radio Group and Segmented Control, which already followed the locale by another way.

**Acceptance criteria:**
- [x] The ten components, and the components of the five files, show the new language after a locale change. Today they keep the old one.
- [x] No component subscribes to the whole Theme scope for its locale. Dialog, Drawer, Toggle Tip and the shared help of Tooltip and Hover Card follow it for their open content.

**Verification:** `bun test` with one table test over the ten components.

**Files likely touched:** 38 files, one or two lines each.

**Scope:** Mechanical. It is wider than five files, because every file gets the same small change. It starts after tasks 08 to 12, which change some of the same files.

## Checkpoint 20: Complete checks, review and records

- [x] The complete gate passes once, in CI on the pull request: `bun run check`. All 18 checks of pull request 33 pass on 16cecf1c1.
- [x] A review of the whole change with brain:code-review-and-quality has no open finding. Five reviewers read it on 2026-12-23, and one of them read the corrections again. Every required finding is corrected with a test. The optional ones are corrected, or issue 014 and issue 017 hold them. Three stay as they are: Steps repairs its tab entry in its own way, `ownSlotsOnly` stays an option, and the watcher for names stays in its file.
- [x] Research 25, STATUS and issue 014 describe the result. The plan and the tasks move to tasks/done/component-performance/.
- [x] Peter decides on the pull requests and on a release. On 2026-12-23 Peter chose one pull request, approved its merge and asked for [release 0.3.6](../../../docs/releases/0.3.6.md).
