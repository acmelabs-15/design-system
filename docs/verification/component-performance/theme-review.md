# Adversarial review of the Theme prototype

Evidence for [research 25](../../research/25-component-performance.md). A read-only audit agent wrote it on 2026-12-22 for source 217c2c59f, release 0.3.5. The probe scripts and the test versions that it names were throwaway code; this repository does not keep them.

9 issues are proved and 2 are unproved. Issues 1 to 5, 8 and 9 are new in the prototype. Issues 6 and 7 also exist in the current code.

- `all` is the prototype and `base` is the current code. The tests ran in Chromium only, on the prebuilt bundles.
- T = theme-context.targeted.ts, the throwaway prototype. D = overlay-and-theme.diff, its second part.
- Paths with src or docs start at the repository root. The cases are in probe-1.txt to probe-3.txt in this folder.

## 1. Components no longer find an owner that is defined later
- Contract: point 7, late definition.
- Location: T:43-50. The `ContextRoot` of src/shared/theme-context.ts:40 and :48 is gone. docs/research/07-design-foundations.md:483 requires it.
- Failure: this object replays unanswered requests of every context, not only of the theme context. Without it, a part that is defined before its owner can stay without an owner.
- Proof, HTML before the definitions, order of dist/all.js: 6 of 466 documented examples differ from `base`. Command Menu shows 0 commands, `base` shows 4. The Scroll Thumb is 0px long, `base` 37px. A custom Toast ignores the placement of its viewport.
- Proof, owners defined after their parts:

| Case | all | base |
| --- | --- | --- |
| Step Trigger: click on the second step | buttons disabled, step 0 | buttons enabled, step 1 |
| Dialog Close in the shadow root of an application element | disabled, the Dialog stays open | enabled, the Dialog closes |
| Menu Item in the same position: click | 0 selections | 1 selection |

- Cause: I put the replay back in the test page, and every difference went away. The harness missed this, because its late cases cover only Theme and Badge.

## 2. A scope stays stale when a forwarding slot leaves an inner component
- Contract: point 1. With closed roots also point 3.
- Location: T:64-66 and T:79-98. The assumption in T:79 is wrong. For openers also T:120, which does not see closed roots.
- Failure: the Theme is in the shadow root of an inner component. The forwarding slot is in a wrapper in the light tree of that component. When the slot leaves the wrapper, no event reaches the inner root, and the prototype does not watch the outer root.
- Proof:

| Case | Wanted | all | base |
| --- | --- | --- | --- |
| B1: the slot moves out, in open and in closed roots | dark, then light | dark, dark | dark, light |
| B3: the slot is removed and a later slot takes over | dark, then light | dark, dark | dark, light |
| B4: as B1, but the outer root has a Theme elsewhere | dark, then light | dark, dark | dark, light |
| B5: the content leaves a library Dialog and shows inline | normal, then compact | normal, normal | normal, compact |
| D1: an open Dialog whose plain opener is in closed roots | dark, then light | dark, dark | dark, light |

## 3. An open Dialog loses its custom tokens when a Menu closes
- Contract: point 6.
- Location: D:10, together with src/components/dialog/dialog.ts:230 and src/internal/overlay-theme/overlay-theme.ts:88.
- Failure: a Dialog reads its tokens from its opener. If the opener is a Menu Item, the tokens come from the overlay theme of the Menu. The prototype removes them when the Menu closes, and the Menu closes when the focus goes to the Dialog.
- Proof O1: `--ds-gray-1000` in the visible Dialog changes from rgb(1, 2, 3) to hsla(0, 0%, 9%, 1) in `all`. It does not change in `base`.
- Conditions: `close-on-select="false"`, or a script opens the Dialog while a normal Menu is open. A selection in a normal Menu is safe, because the trigger is the opener then.

## 4. A stopped slotchange event leaves the scope stale
- Contract: point 1.
- Location: T:94 listens to the bubbling event. `base` uses capture and also watches the `slot` attribute (src/shared/theme-context.ts:114-115).
- Failure: an application that calls `stopPropagation()` in its own `slotchange` handler also stops the theme update.
- Proof C1: a child leaves the slot in a dark Theme. `all` stays dark, `base` becomes light. C2, the other direction: `all` stays light, `base` becomes dark.

## 5. An SVG element with the name slot breaks the Theme around it
- Contract: point 1.
- Location: T:33. An SVG element has no `assignedElements`.
- Failure: the walk throws in `connectedCallback` or in the `slotchange` listener. Later controllers do not connect, and the walk does not reach the other components.
- Proof E1: 2 uncaught errors in `all`, 0 in `base`. After the outer Theme becomes dark, the inner Theme does not get `data-dark` in `all`. E2: a badge that enters a dark Theme stays light in `all` and becomes dark in `base`.

## 6. The overlay loses the last scope when an inheriting Theme is removed with the opener
- Contract: point 3. Location: T:199-210 and T:258-262.
- Failure: the removed Theme resets its own scope at once. The overlay saves its last scope one microtask later, so it saves the reset scope.
- Proof O7: the open Dialog changes from dark to light in `all` and also in `base`.

## 7. One change causes lookups in components of other Themes
- Contract: point 5. Location: T:84-92. Every slot change asks all consumers of all Themes in that root.
- Proof F1: one link is added to the navigation Theme. The 200 components of the main Theme do 200 lookups in `all` and 400 in `base`.
- Proof F2: an unrelated element with a slot is added beside the Theme. Its 200 components do 200 lookups in `all` and in `base`.

## 8. The work for slots grows with the square of their number
- Contract: no point names this, but it works against the purpose of point 5. Location: T:84-89 and T:94.
- Failure: the lookups are combined, but every `slotchange` event walks the whole Theme again.
- Proof G1, calls of `assignedElements` in the first render: 2,550 for 50 slots and 10,100 for 100 slots in `all`, 0 in `base`.

## 9. Every Menu Item renders twice when its Menu closes
- Contract: no point names this. Location: D:23 and D:76. All parts of a Menu read `active`, but only Menu Content needs it.
- Proof O9, 20 items, one close: 40 renders in `all`, 21 in `base`. Opening is equal.

## 10. Unproved: the browser tab crashed in the random test
- Contract: point 1. The crash came in `all` after I added `moveBefore` and manual slots to the test (probe-4.txt). I have no result for `base` with these additions, so the cause can be Chromium, my test or the prototype.

## 11. Unproved: a very deep tree can exhaust the call stack
- Contract: point 1. Location: T:26-38 calls itself once per level inside `connectedCallback`, and `base` uses loops. I expect this only in trees that a script builds, because the HTML parser limits the depth.

## Examined without a finding
- Random moves, removals, insertions, slot attributes, renamed slots, late shadow roots, late Themes, closed roots and a second document: 21,006 changes with 611,325 scope checks and 17,909 opener checks. All 7 stale scopes of `all` belong to issue 2.
- Cleanup after these changes: no observer and no `slotchange` listener stayed behind. The browser collected all 2,768 sampled elements.
- Tokens of Menu, Context Menu and Split Button in every frame until the end of the exit (O8). Submenus and nested overlays when tokens or the named theme change (O2 to O6).
- `setSource`, `provide`, `parentSource` and the state after disconnect are equal in both (I1). A late Theme in a scoped registry works (H1).
- By reading only: Toast Viewport uses one condition for its tokens and its visibility. A Menu measures its position after the tokens arrive.

## Limits
- The results of the random changes were printed in my session only, and I changed the script after those runs. The stopped command also changed it. I do not know if its test runs started.
- Not tested: a change of the system appearance (point 2), the exit of submenus and Toasts, Firefox and WebKit.
- The harness case for point 6 (pages/correct.js:187) proves nothing. Its token `--acme-gray-1000` is not one of the 447 theme tokens, so it only inherits.
