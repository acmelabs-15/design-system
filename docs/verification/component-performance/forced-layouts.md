# Forced layouts

Evidence for [research 25](../../research/25-component-performance.md). A read-only audit agent wrote it on 2026-12-22 for source 217c2c59f, release 0.3.5. The probe scripts and the test versions that it names were throwaway code; this repository does not keep them.

Source 217c2c59f, variant `all`, headless Chromium. Marks: [R] read in the source, [C] counted by a probe, [I] inferred.
Paths start in `src/`. `motion` is `@lit-labs/motion/development/animate.js`, `floating` is `@floating-ui/dom/dist/floating-ui.dom.mjs`, `charts` is `@tanstack/charts/dist/`.

## Answer in short

- Two causes need no shared step. They are the tab-stop question (Radio Group, Segmented Control, Tabs) and an unused measure in the motion package (Skeleton).
- Six modules need one shared step: Stack separators, Group, Middle Truncate, Scroll Area, the chart surface and the selection indicator.
- On one ordinary change, only three components cost more than the layout of the frame: Middle Truncate (8 extra), Segmented Control (1) and Skeleton that starts to load (1) [C].
- Correction to the known counts: Radio Group forces one layout per Radio, not two per group. 10 Radios force 10 [C].

## 1. Which write and which read

All pairs come from a trace of 3 new copies [C]; the lines are read in the source [R]. "Frame" is the one layout that the frame needs in any case; a read can start it early, and that adds no layout.

| Component | Write | Read that forces the layout | One ordinary change [C] |
|---|---|---|---|
| Skeleton | motion:448 `element.animate`, by the copy before | motion:177 `getBoundingClientRect`, from components/skeleton/skeleton.ts:82 | `width`: frame only. `loading` on: 1 + frame |
| Middle Truncate | own render, then each candidate text at middle-truncate.ts:259 | `clientWidth` at :217, then `scrollWidth` at :260 (7 candidates for 63 characters) | `value`: 8 + frame. New width of 3 copies: 10 + frame |
| Radio Group | first render of the next Radio (radio.ts:86) | shared/radio-navigation.ts:34 `getClientRects`, through shared/selection-member.ts:80 | select: 0 layouts, 28 reads |
| Segmented Control | (a) item render, (b) indicator render, (c) shared/group-member.ts:155 | (a) radio-navigation.ts:34, (b) floating:535 from internal/selection-indicator/selection-indicator.ts:72, (c) shared/group-layout.ts:146 | select: 2. First (a), after segmented-control-item.ts:90. Then group-layout.ts:109, after selection-indicator.ts:197 |
| attached Group | shared/group-member.ts:155 and the margin sheet (:111) | group-layout.ts:146. Only `outline` uses this box (:159) | text of a member: frame only |
| Sparkline | charts/reconcile.js:31, the SVG of the copy before | charts/renderer.js:178, from shared/chart-surface.ts:38 | `values`: frame only |
| Snippet | components/scroll-area/scroll-area.ts:233 | scroll-area.ts:222 `clientWidth` | `text`: frame only |
| Tabs | first render of a Tab, a Tab Panel and the inner Group | components/tabs/tabs.ts:142, from tab.ts:86 through tabs.ts:148 | select: frame only, 250 reads |
| Chart | (a) own render, (b) charts/reconcile.js:31, (c) its Collapsible | (a) charts/renderer.js:178, (b) chart.ts:171, (c) components/table/table.ts:72 | `data`: frame only |

Segmented Control and Tabs force the same number with 2 and with 10 members. But the reads of Tabs grow with the square: 10 Tabs do 3,200 reads at creation. One selection does 1,890 reads and renders all 10 Tabs and all 10 Panels [C].

## 2. Would one shared step remove it without a visible change?

| Component | Shared step? | Reason | 10 new copies: layouts now, then | Visible change |
|---|---|---|---|---|
| Skeleton | No. Remove the read | The package reads at each start. Skeleton ignores the result: shared/repeating-motion.ts:61 returns its own frames [R] | 11, 1 without the read [C] | None: same keyframes, timing and state [C] |
| Radio Group | No. Ask without a layout | Validation and `focus()` use the answer at once (shared/native-form.ts:202, :221) [R] | 20, 1 with `checkVisibility` [C] | None: same tab stops [C] |
| Tabs | Tab stop: as Radio Group. Indicator: yes | The indicator read is in `autoUpdate` (package). Call it inside the read phase | 31, 11 with the tab stop alone [C] | None [C for the tab stop] |
| Segmented Control | Tab stop: as Radio Group. Indicator and Group: yes | As Tabs and Group | 31, 21 with the tab stop alone [C] | None [C for the tab stop] |
| attached Group | Yes | Without the unused read at :146, the next Group forces the layout at :109. All `borders()` reads (:137) must come before the first `present` (:141); joined styles change no border width [R] | 11, still 11 without that read [C] | None: it waits for the frame today (:69) |
| Snippet | Yes | Read first, write second | 11, about 2 [I] | None: it waits for the frame today (scroll-area.ts:161) |
| Middle Truncate | Yes, in rounds | All copies write one candidate, then all copies read | 81, about 9 [I] | None with trigger 2 (section 3) |
| Sparkline | Yes, if we give the width | With `width` given, the package does not read (charts/renderer.js:178) and does not observe (:184) | 11, 1 [C] | None with trigger 2: same SVG [C] |
| Chart | As Sparkline, plus the height (chart.ts:171) | The rest is the read of Table (table.ts:72) | 31, 11 [C] | None with trigger 2: same SVG [C] |

- Test version for Stack: it stops after the reads and after the writes, so all Stacks go through together. 10 Stacks go from 21 to 3 layouts, with the same number of separators [C]. I did not compare their positions.
- Batch of Middle Truncate: it has two phases only. After the first read, each copy runs its search alone (:127-129), so a resize still forces one layout per candidate and copy.
- Both have a gap [R]: one owner that fails stops the others. In the test version, an owner that is removed during the step also continues.
- First paint [C]: made in a task, all are ready. Made inside a frame callback, Group, Stack and Snippet are one frame late today. Middle Truncate, Sparkline, Chart and the indicator are ready. A step that runs only in the frame would make these four one frame late.
- `checkVisibility({ visibilityProperty: true })`: 20 writes with this question give 1 layout; with `getClientRects` they give 20 [C]. It gives the same answer in 12 of 14 cases [C]. The other two are a closed `details` and `content-visibility: hidden` above the control: today "visible", then "not visible". The ResizeObserver asks again when they open [I]. Support: Chrome 121, Firefox 122, Safari 17.4 (MDN data).

## 3. Smallest shared design

Without a new module:
1. shared/roving-tabindex.ts owns the one visibility test. Users: radio-navigation.ts:34, radio-peers.ts:53 and tabs.ts:142, which import it already, and checkbox-group.ts:145.
2. shared/repeating-motion.ts starts its animation itself. Users: Skeleton, Status, Spinner, Progress.

With one new module in `src/shared`: move the batch from middle-truncate.ts:110-142.
- No existing module can own it [R]. stack-separators.ts:47, group-layout.ts:67 and overlay-placement.ts:48 keep one frame per instance. measurement.ts holds Progress and Meter values. No shared module imports a component file.
- The interface stays: a window, an owner, and a read that returns the work after it.
- Extension 1: that work can return the next read. The queue finishes one phase for all owners before the next phase starts. This covers Stack, Group and the search.
- Extension 2: one queue, two triggers. (1) A change waits for the frame, as today. (2) A first render or a new `value` runs at the end of the current microtask turn, before the paint. One microtask from the first copy sees all 10 copies [C].
- Inside the module: a failed owner does not stop the others, and a removed owner leaves between phases.
- Users: stack-separators.ts, group-layout.ts, middle-truncate.ts, scroll-area.ts (Snippet), chart-surface.ts (Sparkline, Chart), selection-indicator.ts (Segmented Control, Tabs).
- Do not write from a ResizeObserver callback: docs/research/15-lit-practice-review.md:951 records a WebKit loop.

## 4. Group

It observes [R, group-layout.ts:171-197]: the update event of each member, `slotchange`, all children, attributes and text below the host, the size of host, root, each member and each member surface, window resize, font loading, its own update, and the Theme (group.ts:61).
One Button gets `loading`: its update asks for measure 1, its new size asks for measure 2 [C]. Each measure reads all members.

| [C] | 3 Buttons | 12 Buttons |
|---|---|---|
| Reads by Group, plain or attached (2 measures) | 92 | 326 |
| Reads by Group, attached with `outline` | 106 | 358 |
| Renders of the other members | 0 | 0 |
| Layouts with a Group, without a Group | 1, 1 | 1, 1 |

- One measure does 13n + 7 reads; `outline` adds n + 4. The changed Button and its Spinner render once each.
- A plain Group does the same reads, but no member uses the result: group-member.ts:118-131 and :151 act only on `joined` and `grow` [R].

## Not verified

- Firefox and WebKit: no counts, and not whether `checkVisibility` avoids a layout there. No times.
- The shared step for Group, Scroll Area, Middle Truncate and the indicator is not built. Its numbers are inferred from the Stack result.
- middle-truncate.test.ts:17-24 reads the cut text after `updateComplete`. Trigger 2 can need a change there.

Question for Peter: decision 0004 selects Lit Motion. Can `RepeatingMotion` call the platform's `element.animate` directly, because the package always measures first?
