# Collections and state precision

Evidence for [research 25](../../research/25-component-performance.md). A read-only audit agent wrote it on 2026-12-22 for source 217c2c59f, release 0.3.5. The probe scripts and the test versions that it names were throwaway code; this repository does not keep them.

Marks: [R] read in the source, [C] counted by a probe, [I] inferred. Probes: headless Chromium, released code ("base" bundle), 10, 20 and 40 members. "x" is the number of calls with 40 members divided by the number with 20: 2 is proportional, 4 quadratic, 8 cubic. All paths start at `src/`.

- **Cause:** each member asks its owner about the whole collection, and each answer walks the collection again. Sorting is the largest part, not the only one.
- **Smallest fix:** the owner orders its members once per pass and computes the shared values in that pass. A prototype matched the release in 74 of 74 states [C].
- **Precision:** a comparison on each member's derived value is enough in all ten collections, with two extra changes (Steps, Select). Select falls from 82 to 4 renders [C].
- **Correction:** two inputs of this task are not what they seem. Read "Limits of the harness numbers" before you rank the collections.

## 1. Which chain grows faster than the members

| Collection | Chain [R] | Calls with 40 members [C] | x |
|---|---|---|---|
| Radios without a group | `shared/radio-peers.ts:62` (5 per Radio) syncs every peer `:87-91`; each sync (`components/radio/radio.ts:57,63,70`) calls `list()` `:42-49` 3.7 times; `list()` sorts with `selectionOrder` | 19,680 lists, 959,706 comparisons, 1,919,412 ancestor walks | 7.1 |
| Tabs | `components/tabs/tabs.ts:173` syncs every member; `components/tab/tab.ts:79-94` asks for tab entry, selection (twice) and counterpart; each answer sorts, `tabs.ts:133-159` | 4,804 sorts, 139,698 comparisons | 6.2 |
| Steps | `components/step-trigger/step-trigger.ts:56,84` asks for the tab entry, `components/steps/steps.ts:140`; `available()` `:133-139` searches all parts (`:95`) and all items (`:89`) for each item | 831,960 search steps, no sort | 7.4 |
| Radio Group | `shared/selection-member.ts:161-223`: each join runs `add` and `scan`, each ends in a group pass (`:126`, `:222`); a pass syncs every member (`shared/single-selection-group.ts:83-92`) and sorts twice (`shared/radio-navigation.ts:32`, `single-selection-group.ts:102`) | 211 passes, 5,971 syncs, 11,052 comparisons | 3.3 |
| Checkbox Group | same registry; `components/checkbox-group/checkbox-group.ts:88-93`, sort `:136` (a second sort when `name` is set) | 209 passes, 5,729 syncs, 5,409 comparisons | 3.4 |
| Segmented Control | Radio Group chain plus the Group chain | 12,762 comparisons | 3.1 |
| Command Menu | `components/command-item/command-item.ts:96` calls `enabled()` `components/command-menu/command-menu.ts:194-204` for each item; `revision` (`:164`) also changes 40 times, once per projected slot [I], and each change computes all item states again | 9,840 and 1,680 steps | 3.9 |
| Select, Multi Select | `components/option/option.ts:79` calls `shared/option-control.ts:157`: `visibleOptions` `:304-315` walks all options for each option | 3,280 steps (the order is computed once: 933 comparisons) | 3.9 |
| Combobox | the same, plus `components/combobox/combobox.ts:113-129`. One edit of the search text runs `matchSorter` 140 times | 5,600 rankings for one edit | 3.5 |
| Group | each member signals twice (`shared/group-member.ts:187-208`); each signal reads all nodes again, `shared/group-layout.ts:28-58` | 10,240 steps | 3.8 |

Two more grow the same way: Accordion (`components/accordion/accordion.ts:48`, x 4.0) and Tree View **with** `items` (`components/tree-view/tree-view.ts:134-137,358`, `components/tree-item/tree-item.ts:33`, x 4.0) [C].

**Helpers that put members into document order [R]**

- `selectionOrder` (`shared/selection-member.ts:255`, with `:87-96`) and `tabOrder` (`shared/tab-parts.ts:41`, with `:38`) are copies. Both follow slots and shadow roots, and build both ancestor paths again for every comparison.
- Five copies of one plain comparator: `accordion.ts:72`, `breadcrumbs.ts:22`, `command-menu.ts:136`, `steps.ts:70`, `timeline.ts:37`. Two mirrored forms: `menu.ts:191`, `option-control.ts:109`. They ignore slots, but they are cheap: four of the five run inside a derived atom that keeps its result. Leave them; the shared function would change the order of slotted members there [I].
- No sort at all: `components/resizable/resizable.ts:209-219` takes the order of the slot. `SelectionRegistry.scan`, `TabRegistry.scan` and `ComposedParticipants.scan` also visit in slot order, but use it only for membership.
- The parent step (`assignedSlot`, then `parentNode`, then `host`) exists six times: `shared/composed-tree.ts:2`, `selection-member.ts:87`, `tab-parts.ts:38`, `keyboard-delegation.ts:27`, `option-control.ts:311`, `field.ts:15`.

## 2. Smallest shared fix

1. `shared/composed-tree.ts` owns the order. One function takes the members, builds one ancestor path per member and returns the sorted list. It replaces `selectionOrder`, `tabOrder` and their private walks at eight call sites (`radio-peers.ts:48`, `radio-navigation.ts:32`, `single-selection-group.ts:102`, `checkbox-group.ts:136,143`, `option-control.ts:109`, `tabs.ts:134,158`).
2. Each owner has one pass per change: `RadioPeers.reconcile`, `AcmeTabs.synchronize`, the group sync. The pass orders once and computes required, checked, selected, counterpart and tab entry once. Members read these values.
3. Radios without a group sync their peers only when required, checked or the tab entry changed. **Known bug of the first version of this prototype [C]:** a checked Radio that moves leaves and joins in one step. On leaving, its peers learn that no Radio is checked, but the remembered values still name the old one. The join then looks like no change, and one peer keeps a second tab entry until the next pass. A Radio that leaves must therefore clear the remembered values. This repair was compared before the stop message came; 74 of 74 includes it.
4. Steps needs the same rule without the sort: one lookup of index, count and part for each view.

| All function calls, 40 members [C] | Release | Order only | Fix | x before and after |
|---|---|---|---|---|
| Radios without a group | 35.9 M | 11.0 M | 1.8 M | 7.1, 3.8 |
| Tabs | 6.6 M | 1.3 M | 0.56 M | 5.8, 3.4 |
| Steps | 3.1 M | 3.1 M | 0.28 M | 6.7, 3.0 |
| Radio Group / Checkbox Group / Segmented Control | 0.76 / 0.44 / 1.02 M | 0.48 / 0.31 / 0.69 M | 0.50 / 0.31 / 0.71 M | 3.2, 3.2 |

- The order alone does not stop the growth. **Do not keep the order between passes:** a kept order matched in only 70 of 74 states. It goes stale when slots inside another shadow root change, because no event reaches the owner [C].
- After the fix the growth is quadratic, because each join still runs a pass over all members. The next step is one pass for a batch of joins. That needs its own design: native form reads use the copy that only `sync()` writes (`shared/native-form.ts:195-202`) [I].

| Must stay true | Test today [R] (`cases.json` is in `scripts/verification/component-browser/`) | Gap, and archived check that covers it |
|---|---|---|
| Order after a move | `cases.json` steps: "reordered steps derive indexes…", "Timeline changes orientation and final connector…"; `combobox.browser.ts:4` | No test moves a Radio, Checkbox, Tab, Segmented item or Select option. "form entries follow current member order" |
| Slots, nested roots | none for these families | "late forwarded slot acquires its logical selection owner", "standalone grouping respects tree scope" |
| One tab entry | `cases.json` toolbar: "Toolbar has one named tab entry…", "arrows skip disabled actions…"; `roving-tabindex.test.ts:18,40,58` (controller only) | None outside a Toolbar. "showing a changed hidden group restores one tab entry" |
| Required, validity | `native-form.test.ts:81,128` (controller only) | No group case. "standalone required state covers all same-name peers", "duplicate values invalidate…" |
| Form association | `radio.test.ts:35`, `native-form.test.ts:54,144,157` | "external association moves the one group value" |
| One checked member | `radio.test.ts:20`, `radio-group.test.ts:21`, `segmented-control.test.ts:4` | covered |
| Archived checks | complete scripts in `docs/verification/systematization/m10-{radio,checkbox-group-card}-2026-09-21.json` (`fixtures[].source`), run on 2026-09-21 in three engines | no gate runs them [R]; make them tests before the change |

## 3. State precision

| Component | Subscription that renders every member [R] | What a member shows | One change [C] | One added [C] |
|---|---|---|---|---|
| Select / Multi Select | `option.ts:81` on `:76-80`, no comparison | selected, highlighted, disabled, hidden | 82 to 4 / 3 | 43 to 3 |
| Combobox | the same | the same | 41 to 3 | 85 to 4 |
| Accordion | `accordion-item.ts:69`, `shared/disclosure.ts:93`, both on `:32-33` | the five section flags | 122 to 5 | 125 to 5 |
| Tabs | `tab.ts:67` on `:66`, `tab-panel.ts:68` on `:67` (the whole Tabs state) | selected, disabled, variant, orientation, two mounting flags | 42 to 4 | 45 to 5 |
| Steps | `shared/steps-context.ts:66` on `:65`, and the loop `steps.ts:224-226` | index, last, valid, current, complete, orientation, linear, disabled, counterpart | 82 to 6 | 84 to 5 |
| Command Menu | `shared/command-context.ts:56` on `:55` | active, selectable | 42 to 4 | 86 to 5 |
| Timeline / Breadcrumbs | `shared/timeline-context.ts:43`, `shared/breadcrumbs-context.ts:43` | last (Timeline also orientation) | none | 42 to 3 / 43 to 4 |
| Tree View | `shared/tree-context.ts:42` on `:41` | its own label | 41 to 1 | 42 to 2 |

- Cells: total renders with 40 members, release to narrow. After every step the probe compared attributes, shadow content, form and ARIA state of all elements: the same page each time [C].
- The member's own *value* is not enough. Its own *presentation* (third column) is. Put `compare` into the derived atom, because several subscribers share it.
- Radio Group and Checkbox Group do this already: `shared/selection-control.ts:136-139` compares checked, disabled and invalid, and the group state compares too (`single-selection-group.ts:41-43`, `checkbox-group.ts:47-49`). The owner writes `checked` and the tab entry to the inputs without a render. One change: 3 renders [C].
- **Steps:** the loop asks every part for an update after each render. It must ask only a trigger whose tab entry is wrong.
- **Select, Multi Select:** options render twice, because the new text in the slot "trigger" fires `slotchange` [C]. `shared/composed-participants.ts:82` hears every slot and `option-control.ts:171` raises the structure version. It must hear only the slots in `option-control.ts:169`.
- A comparison saves the render, not the computation. The answers in question 1 still walk the collection, so both changes are necessary.

## 4. The 30 Theme subscriptions

| Fields in use [R] | Components |
|---|---|
| `locale` only: 28 places, 6 of them shared bases | `icon-element.ts:26` (only for missing artwork, `:55`); `single-line-control.ts:53` (Input, Password Input, Search, Number Input); `option-control.ts:77` (Select, Multi Select, Combobox); `message-element.ts:46` (Alert, Banner); `dialog-action.ts:16`; `steps-action.ts:17` |
| `locale` only, components | Avatar `:50`, Avatar Group `:94`, Breadcrumbs `:33`, Calendar `:241`, Checkbox Group `:46`, Command Menu `:155`, Copy Button `:48`, Field `:94`, Kbd `:43`, Load More `:14`, Meter `:57`, Pin Input `:33`, Resizable `:196`, Resize Handle `:60`, Scroll Button `:53`, Show More `:22`, Slider `:58`, Stat Change `:57`, Step Trigger `:19`, Steps `:106`, Theme Switcher `:48`, Toc `:105` |
| identity of the scope; really `theme` and `density` [I] | Selection Indicator `:29` (measures again, `:166-171`) |
| `theme`, `resolvedAppearance`, `density` | Theme `:30`. Its effects `:33-47` paint already and `render()` is static, so this subscription is not necessary [I] |

- **One selector for 28 places:** all 28 also subscribe to `messageCatalogs`. One controller in `shared/messages.ts`, "render when the catalog or the inherited locale changes", replaces both. `shared/formatting-element.ts:15-16` is the model.
- A page with 20 of these components: appearance change 43 to 7 renders, density 43 to 7, locale 43 to 42, the same page [C]. Four of the 7 are Pin Input fields: the owner state in `pin-input.ts:149` has no comparison.
- **Found on the way, a behavior defect:** 17 files read the locale for a text but do not subscribe to it. After a locale change Pagination, Code Block, Snippet, Show, Disabled Wall, Feedback, Sparkline, Markdown, Video and Toast Viewport did not render [C]. The same controller fixes this [I].

## 5. The installed TanStack selector

- `new TanStackStoreSelector(host, getStore, selector?, { compare }?)`; the defaults are the whole value and `===` (`node_modules/@tanstack/lit-store/src/tan-stack-store-selector.ts:7-46`). It asks for an update only when `compare(last, next)` is false (`:61-69`). `StoreSelector` passes all arguments on (`shared/store-connection.ts:16-20`); `store-reconnect.test.ts:121` guards that [R].
- `createAtom(fn, { compare })` stops the change earlier, for all subscribers; the default is `Object.is` (`node_modules/@tanstack/lit-store/node_modules/@tanstack/store/src/atom.ts:190-211`) [R].
- Trap: the selector must read only its argument. Its first run is untracked and later runs are tracked (`tan-stack-store-selector.ts:59-62`, `atom.ts:170-181,269-283`), so a read of another atom inside it follows that atom only after the first change [R].
- Official page of this version: https://github.com/TanStack/store/blob/@tanstack/lit-store@0.13.2/docs/framework/lit/quick-start.md ("This will only re-render when `state[animal]` changes"). It does not show `compare`; for atoms see https://github.com/TanStack/store/blob/@tanstack/lit-store@0.13.2/docs/reference/interfaces/AtomOptions.md. The site (https://tanstack.com/store/latest/docs/framework/lit/quick-start) describes a newer version with `selector.value`; the installed class has no `value`.

## Limits of the harness numbers

- **The ms column misses Lit's renders.** Chromium's ScriptDuration ends before the promise jobs run (`v8_script_runner.cc`, `inspector_performance_agent.cc`, main branch) [R]. The existing wall-clock run gives 210 µs of script per Button; the collection table gives 63 µs with style and layout [R]. Steps, Select, Command Menu and Accordion are therefore understated [I]. `collections.ts`, `thrash.ts`, `work.ts`, `vlist.ts` and `quiet.ts` use this metric. Use TaskDuration or wall clock.
- **Tree View was measured without `items`,** so it had no rows. "Grows in proportion" is not shown for a real tree.
- The components run `@tanstack/store` 0.11.0 (nested below lit-store, `bun.lock:1174`), not 0.11.1. The two differ only in how flags are written [R].
- **Not verified, with my best inference [I]:** WebKit and Firefox: the same, because the fix uses only plain DOM reads. More than 40 members: the growth factors continue. Time saved by the fix: not measured, no estimate. Repository tests against the prototypes: not run; I expect no failure, because all 74 states are equal. Nested groups and Toolbar ownership: unchanged, because the fix does not touch `selection-member.ts:139-160` and `radio-navigation.ts:60`. ScriptDuration in the installed Chromium: as in the main branch, because the Button numbers fit.
- Three scripts, 16 browser runs in total; one took 21 s, 1 s over the limit. In the prototype a Radio Group still ordered twice per pass. Probes and raw results are in this folder: `probe1-calls.ts`, `probe2-renders.ts`, `probe3-order.ts`, `probe2.txt`, `probe3-compare.txt`. The patched code existed in memory only. Four downloaded public files were outside this folder, in the session scratchpad; they are removed.
