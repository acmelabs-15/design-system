# Responsive values and stylesheets

Evidence for [research 25](../../research/25-component-performance.md). A read-only audit agent wrote it on 2026-12-22 for source 217c2c59f, release 0.3.5. The probe scripts and the test versions that it names were throwaway code; this repository does not keep them.

Source 217c2c59f. Chromium 153.0.8010.12, headless. "Release" is variant `all`, "test version" is variant `full`.
Marks: (R file:line) = read. (C1), (C2), (C3) = counted by probe 1, 2 or 3. (I) = inferred. File names without a folder are in `src/shared`.

- An equal object or array updates the element and builds its style plan again. It never writes the stylesheet again. A constant object does not help, except on Button.
- An equal scalar causes no update. Exception: in React, Text and Simple Grid update at each render.
- The test version breaks constraints 2, 3, 4 and 10 of section 2, and it mixes element data and class data (section 3). The worst break: an element that moves to another document loses its values for good.
- 10 components have rules per element, not 9. The notes miss Video.

## 1. Equal values given again

Second render, 20 elements per case, "element updates / style plans" (C1). `replaceSync` and writes of `adoptedStyleSheets` are 0 in every row of this table.

| Value | Way | Box and HStack | Text, color | Button, width | Simple Grid, columns |
| --- | --- | --- | --- | --- | --- |
| Equal scalar | Lit property | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| Equal scalar | React | 0 / 0 | **20 / 20** | 0 / 0 | **20 / 20** |
| New equal object or array | Lit property, React | 20 / 20 | 20 / 20 | 20 / 40 | 20 / 20 |
| Same object again | Lit property, React | 20 / 20 | 20 / 20 | 0 / 0 | 20 / 20 |
| Equal scalar; any equal object or array | `styleInputs` | 0 / 0; 20 / 20 | no effect | no effect | not tested |

Control: a changed value gives 20 updates and 20 `replaceSync` calls in each case that has an effect (C1).

- Lit skips only an equal primitive value (R node_modules/lit-html/development/lit-html.js:1204-1206). It sets an object at each render.
- `styleInputs` and the React wrapper set each value at each render, by contract (R style-inputs.ts:16-19, packages/react/src/create-component.ts:69-108, docs/decisions/0052:81-83, packages/react/README.md:22). An equal scalar then costs no update, but two input checks per Box or HStack (C1: 40 for 20).
- Each set copies an object (R responsive-input.ts:15-25). The store compares with `Object.is` (R ordered-style-inputs.ts:34-36). So the copy always counts as new, also for the same reference.
- Text makes a new object at each set (R typography-element.ts:81-92). Heading, Strong, Code, Quote, Link and Kbd use the same setter (R). Simple Grid does it for `columns` (C1) and `minChildWidth` (R src/components/simple-grid/simple-grid.ts:17-33). Button compares first (R action-element.ts:142-146). Its type allows only a string (R 130-135), so objects are not a supported input there.
- Every element update builds the plan and the text again, for any reason (R style-renderer.ts:279-305). `requestUpdate()` alone gives 20 plans for 20 elements, and 40 for Button, which has two renderers (C1). Only the text comparison prevents the write (R style-renderer.ts:219-226).
- `styleInputs` on Text and Button does nothing and gives no warning. The value waits for a controller that these elements do not have (R style-input-binding.ts:96-110, C1).
- A fix must compare content with the stored copy, not references. Callers can change their object in place, and each helper render must restore its values (R __tests__/ordered-style-inputs.test.ts:65-81).

## 2. What a shared stylesheet must respect

| Constraint | Rule | Source (R) |
| --- | --- | --- |
| 1 Several documents | One stylesheet per document. Another document rejects it with NotAllowedError. | static-styles.ts:5, 10-15; style-renderer.ts:211-217; docs/research/15:401, 471 |
| 2 Adoption | A move empties the list of the root. Add the stylesheet of the new document after the static ones, also when the text is equal. Group members get no `adopted()` call, so `update()` must see the new document. | base.ts:51-57; layout-element.ts:135-138; action-element.ts:257-261; spec/SPEC-foundations.md:28; __tests__/style-renderer.test.ts:136-169 |
| 3 No `adoptedStyleSheets` | Cases: ShadyCSS mode, no `replaceSync`, a root without the property, a document without a window. Each root then needs its own `<style>` node. Roots cannot share a node. | style-renderer.ts:199-201, 227-251; __tests__/static-styles.test.ts:130-142, 194-213 |
| 4 Nonces, strict policy | Only the `<style>` node needs a nonce: `litNonce` of the current window, removed when it is absent. Native stylesheets need none: 0 violations with `style-src 'self' 'nonce-a2'` (C2). | style-renderer.ts:237-242; __tests__/style-renderer.test.ts:171-206; README.md:23 |
| 5 Order in a root | Static first. The own one goes to the end at its first value and keeps its place at a new value. Other stylesheets and author nodes stay. So a swap must use the same index. | style-renderer.ts:223-226; static-styles.ts:53-69; __tests__/style-renderer.test.ts:64-75 |
| 6 Order of declarations | `padding` then `paddingInline` is not equal to the reverse. | docs/decisions/0052:37-39; spec/SPEC-design-system.md:95 |
| 7 What is equal | The complete text is a safe key. It holds the thresholds, the container name and the inner display. Themes do not matter, because tokens stay `var()`. A key by input also needs the document, target, container, thresholds, display modes and inner layout. | style-renderer.ts:102-146, 294-304; numeric-tokens.ts:31-43 |
| 8 Container queries | The browser matches per element, so equal elements can share (C2). The diagnostic belongs to one element. It must run at each update and reconnect, also when the text is equal. | style-renderer.ts:138-144, 307-323; spec/SPEC-design-system.md:171; __tests__/style-renderer.test.ts:97-134 |
| 9 Breakpoint lock | The first responsive value locks the thresholds. A scalar does not. A key by input must still call `use()`. | style-renderer.ts:295-303; breakpoints.ts:33-42; spec/SPEC-design-system.md:156 |
| 10 Lifetime | Values have no limit, for example a width during a drag. The cache must drop unused stylesheets. A removed element keeps its stylesheet, so a disconnect is not the end of use. | __tests__/style-renderer.test.ts:83-88; static-styles.ts:5 (weak); root-styles.ts:6-37 (counts users) |
| 11 No edit in place | A new value must swap the stylesheet, never edit it. Page code that edits one changes all equal elements (C2). Static stylesheets have that effect today. | static-styles.ts:33-50 |
| 12 Two owners in one root | 22 components have two renderers (C2). Remove only the own entry. Their properties differ, so equal text cannot occur today. | action-element.ts:60-69; group-member.ts:118-131 |

`docs/decisions` has no decision about strict content policies. I searched for nonce, CSP, content security, policy and inline style. docs/research/15:403 leaves the subject open.

## 3. What depends on the element, the class and the document

| Owner | Parts of StyleInputController and createOrderedStyleInputs (R) |
| --- | --- |
| Class | Attribute map, selected set, key set of the binding, display modes, checks of the key list and of the Lit metadata (style-input-controller.ts:32-44, style-input-binding.ts:53). One validator per key and its frozen copy (style-input-controller.ts:50-52, ordered-style-inputs.ts:33). |
| Document | Only the grammar check `CSS.supports`. Attribute text, `display` and integer values need it (style-input-schema.ts:147-210). The validators reach it through the element (layout-element.ts:112-120). It can be an argument of the check. |
| Element | State atom, entries atom, subscription, binding with owners and waiting values (ordered-style-inputs.ts:34-38, style-input-controller.ts:77-78, style-input-binding.ts:10-16). Start attributes and own properties, only during the upgrade (style-input-controller.ts:27, 55-76). The tag name for warnings (layout-element.ts:121). |
| Nothing | The compare function and the logic of get, set and apply (ordered-style-inputs.ts:35, 39-98). |

A Box builds 5 collections of 77 entries and keeps 3 of them, plus 77 functions (R). All of them are class data.

## 4. The test version against these constraints

| Broken constraint | Example | Release | Test version |
| --- | --- | --- | --- |
| 2 Adoption | A Box with padding 16px moves into an iframe, gets 24px there and returns. Text color and Button width do the same. | 16, 24, 24 | 0, 0, 0 (C2) |
| 3 Document without a window | A Box moves into `createHTMLDocument()` and returns. The content of a `template` is such a document too (I). | `<style>` node, then 16px | TypeError, then 0px (C2) |
| 3 No `replaceSync` | A new Box with padding 17px. | 17px | TypeError, and the Box renders no content (C2) |
| 4 Nonce | The same Box with `litNonce` and a strict policy. | Node with nonce, 17px | No node (C2) |
| 10 Lifetime | One Box gets 200 widths. Then the Box goes away. | 1 stylesheet, then 0 | 200, then 200 (C2) |
| Section 3, element data in class data | The first Grid of a page goes away. | Collected | Stays in memory (C2). Later Grids check values in the document of that first one (R) |
| Section 3, class checks | A subclass makes `padding` a Lit property. A subclass has its own display modes and gets `flex`. | Rejected. Accepted. | Accepted. Rejected. The key is only the key list (C2) |
| Repair (behavior, no written rule) | Page code removes the own stylesheet from the list. | Back at the next update | Never back (C2) |

- Cause of the first row: line 157 of the variant replaces the old stylesheet in the list, but the browser has already emptied the list (R).
- These constraints hold: 5, 6, 8, 9 and native stylesheets under a strict policy (C2); 1 and 7 (R). 11 is a result of all sharing. 12 has no effect today (R).
- Limits of its gain: equal objects cost the same updates and plans as in the release (C1). The early exit works only for layout elements without a new value (C1: Box 20 plans become 0). The other call sites make a new input list at each call, so they never exit (C1: Text 20, Button 40). Video makes a new key list per element, so its rules stay per element (R src/components/video/video.ts:80).
- Unit tests, 84 in 13 files: the release passes all, the test version fails 2: nonce and Lit metadata (C3). The unit test for adoption passes although the stylesheet is lost. The browser check scripts/verification/scoped-registration/fixtures/registry.ts:155-171 should fail (I, not run).

## 5. Components: 184, plus 4,135 icons (C2, census of all 184 and one icon)

1. **Rules per element (10).** Each also gets its own stylesheet when a value is set. Inputs per element in brackets: box, inset (77); h-stack, v-stack, group (84); flex, stack, simple-grid (85); grid (90); video (2).
2. **Own stylesheet only when a value is set (46 and all icons), or always (book, default width 196px):**
   - Text: text, heading, strong, code, quote, link, kbd. Others: avatar, icon-tile, list, all icons (same base class, R).
   - Actions, also Group members, two renderers (22): button, icon-button, copy-button, toggle-button, load-more, show-more, menu-trigger, sidebar-trigger, dialog-trigger, dialog-close, drawer-trigger, drawer-close, alert-dialog-trigger, alert-dialog-action, alert-dialog-cancel, number-input-increment, number-input-decrement, pagination-item, pagination-next, pagination-previous, steps-next, steps-previous.
   - Group members only (14): input, number-input, password-input, search, textarea, select, multi-select, combobox, calendar, pin-input-field, tab, radio-card, checkbox-card, segmented-control-item.
   - A member gets this stylesheet only in a Group that is attached or grows (R group-member.ts:118-131). In such a Group all 36 member types use only 2 different texts (C2).
3. **Not affected (127):** accordion, accordion-content, accordion-item, accordion-trigger, alert, alert-dialog, app-bar, app-bar-content, app-bar-end, app-bar-start, avatar-group, badge, banner, breadcrumb, breadcrumbs, browser, card, card-body, card-footer, card-header, chart, checkbox, checkbox-group, code-block, collapsible, collapsible-content, collapsible-trigger, command-group, command-item, command-menu, command-separator, context-menu, data-list, dialog, disabled-wall, drawer, empty-state, empty-state-content, empty-state-indicator, feedback, field, fieldset, flow-diagram, flow-node, format-byte, format-number, hover-card, item, item-actions, item-content, item-description, item-heading, item-media, item-metadata, json-view, label, legend, legend-item, markdown, menu, menu-content, menu-item, menu-section, menu-separator, meter, middle-truncate, option, pagination, pagination-ellipsis, pagination-page-size, pagination-position, pill, pin-input, progress, radio, radio-group, relative-time, resizable, resizable-panel, resize-handle, scroll-area, scroll-button, scroll-corner, scroll-thumb, scroll-viewport, scrollbar, segmented-control, separator, show, sidebar, sidebar-content, skeleton, slider, snippet, sparkline, spinner, split-button, split-button-item, stat, stat-change, stat-description, stat-footer, stat-label, stat-unit, stat-value, status, step, step-content, step-trigger, steps, switch, tab-panel, table, tabs, tag, theme, theme-switcher, timeline, timeline-item, toast, toast-viewport, toc, toggle-tip, toolbar, tooltip, tree-item, tree-view.
   - Five of these render a Group inside, so each copy pays for 84 rules: avatar-group, feedback, segmented-control, split-button, tabs (R, C2). Others render icons, buttons or inputs inside.

## Not verified

- WebKit and Safari: not run, the task allowed one Chromium. Time and memory: not measured, as asked.
- The browser checks of the repository did not run against the test version. The census shows each component alone, with default values.
- Side finding: static-styles.ts:99-111 adds its fallback node before it sets the nonce. A strict policy then reports each static node once, although its style applies (C2: 2 reports for 2 nodes).
- Probes and data are in this folder: probe-1-equal-values.ts, probe-2-constraints.ts (`census` for section 5), probe-3-unit-preload.ts, and the JSON files.
