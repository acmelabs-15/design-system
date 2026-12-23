# Page watchers and accessible names

Evidence for [research 25](../../research/25-component-performance.md). A read-only audit agent wrote it on 2026-12-22 for source 217c2c59f, release 0.3.5. The probe scripts and the test versions that it names were throwaway code; this repository does not keep them.

Marks: R = read, P = proved in Chromium with a probe in this folder, I = inferred. The changes proposed in part 4 are not tested. File names are unique below `src/`. `exact` = `all` with the rule of part 2 (exact-rule.ts), put into the bundle text inside the page.
## Short answer
- Only two page changes need a paint that no component announces: the element behind an authored ID changes, or the native labels of a form control change. [R, P]
- The test version misses three kinds of change (cases a to e in part 2). It also paints too much: any new element with an ID paints every control. [P]
- The exact rule is right in all cases where the release is right, and in 30,000 random batches (104,019 checks): `exact` 0 wrong references, `all` 32, `wide` 130. [P]
- A paint of a form control runs its whole form sync. One unrelated `<div>` makes 6 Radios of one name without a group read layout 72 times; with the exact rule 0. [P]
- Defect in the release: a Menu Trigger with an authored ID loses aria-haspopup and aria-expanded when any element is added or removed. Correct it together with the watcher. [P]
## 1. What the result depends on, and who announces a change
| Source of the value | Depends on | Announced by | Needs the root watcher |
|---|---|---|---|
| Authored labelledby, describedby, controls, activedescendant as text, every component (semantic-element.ts:102-107) | which element of the root has the ID | nothing | yes, for these IDs only [R, P] |
| The same four as element references (semantic-element.ts:93-101) | the element is in a scope of the control | nothing; the browser applies the same scope rule at each read | no, if the paint passes the list unfiltered [P] |
| Form controls: native labels (native-form-element.ts:36, checkbox-card.ts:44, radio-card.ts:44) | `for`, ID of the control, first labelable element in a wrapping label | nothing | yes, form controls only [R, P] |
| Form controls in a Field (native-form-element.ts:37) | label, help, error of the Field | Field watcher and slotchange (field.ts:230-232), field-association.ts:87, field-control.ts:41 | no [P] |
| Checkbox, Radio, Switch, both cards (selection-control.ts:202-207, checkbox-card.ts:45-55) | own slots | Places (places.ts:56-62) | no [P] |
| Select, Multi Select, ComboBox, Calendar (option-control.ts:331-336, calendar.ts:346-351) | own list, popup, summary | own render | no [P] |
| Checkbox Group (checkbox-group.ts:152) | `required` | property | no [P] |
| Segmented Control Item, Toggle Tip, Menu Item label (segmented-control-item.ts:82, toggle-tip.ts:160, menu-item.ts:121) | own shadow tree | own render | no; the first has a watcher without reason [P] |
| Fieldset (fieldset.ts:71-77) | direct children in slots help, error | own watcher (fieldset.ts:65) | no; has a watcher without reason [P] |
| Dialog, Drawer, Progress, Menu Item description (dialog.ts:220, drawer.ts:223, progress.ts:75, menu-item.ts:122) | own slots | Places | no; they get a watcher after a move, because `needed` is read at connect (semantic-element.ts:150-153) [P] |
| Tab, Step Trigger, Accordion and Collapsible Trigger (tab.ts:73, step-trigger.ts:44, disclosure-trigger.ts:26) | counterpart in the parent context | tab-parts.ts:140-149, steps-context.ts:65, disclosure.ts:92 | no [P; Step Trigger R] |
| Dialog, Drawer, Sidebar Trigger (dialog-action.ts:31, sidebar-trigger.ts:25) | owner in the context | context callback (dialog-context.ts:37-44, sidebar-context.ts:35-44) | no [R] |
| Menu Content, Menu Trigger (menu-content.ts:18, menu-trigger.ts:12) | plain fields of the Menu | only a change of `open` (menu-context.ts:44); Content that arrives later is not on the Trigger | no; the Menu must tell its Trigger [P] |
| Resize Handle (resize-handle.ts:58, 86) | name of its primary pane | store, for the written value; not when the pane's ID finds its element | no; the pane must tell its handle [P] |
| semanticUpdated, form controls (native-form-element.ts:25) | own state; sets again what a paint removed, and names the Slider thumbs (slider.ts:221) | the paint | no page input of its own [R, P] |
| semanticUpdated in show-more.ts:36, disclosure-trigger.ts:29, dialog-action.ts:33, sidebar-trigger.ts:27, step-trigger.ts:58 | own state, parent context | store | no [R] |
| semanticUpdated is absent in menu-trigger.ts:32 and menu-item.ts:143 | – | – | each paint without a render removes aria-haspopup and aria-expanded [P] |
- Check at rest: 291 documented examples, 807 elements, 129 form controls, 23 opened. One more paint changes nothing, except the last row. `exact` equals `all` after creation. [P]
## 2. Exact rule for one shared watcher per root
- Register: a component gives `ids` (the IDs in the text of its four attributes) and `labels` (true when it is form-associated). It does so at connect, at each write and after a change of root. Nothing given: no watcher. `semanticDefaults` decides nothing.
- Watch childList, subtree, and the attributes id, for, type with old values. Records of a removed subtree still arrive ([DOM](https://dom.spec.whatwg.org/#transient-registered-observer)). After a batch, paint once each component for which one line is true:
  1. One of its `ids` is the old or new ID of a changed element, or an ID in an added or removed subtree.
  2. `labels`, and its own ID changed or is in the set of line 1.
  3. `labels`, and a label with its ID as old or new `for` was added, removed or changed.
  4. `labels`, and it is inside a label in which an element was added or removed, a `type` changed, or whose `for` changed. Reason: a label without `for` names its [first labelable descendant](https://html.spec.whatwg.org/multipage/forms.html#labeled-control). Check every label around the change.
- The paint passes element references unfiltered, because the browser [filters at each read](https://html.spec.whatwg.org/multipage/common-dom-interfaces.html#attr-associated-elements); the filter stays for the getter. Read id, nodeType, closest and querySelectorAll through Element.prototype and Node.prototype.
- `wide` paints all 20 unrelated Inputs after one new element with an ID, one Field, one Tooltip or a changed `for`; `exact` paints 0. [P]
### Misses of names--shared__semantic-element.js (same result for release against `names`) [P]
| | Markup | Action | `all` | `wide` |
|---|---|---|---|---|
| a | `<label>Amount <button>?</button><acme-input></acme-input></label>` (also with `<select>` or `<acme-icon-button>`) | remove the button | name "Amount" | no name |
| b | `<label>Amount <acme-input></acme-input></label>` | insert a button before the control | no name, as native | "Amount ?" |
| c | `<acme-input></acme-input>` | ariaLabelledByElements = [span]; after the update insert the span, no ID | "Name" | no name |
| d | `<p>Hint</p><acme-input aria-label="a"></acme-input>` | refer to p, remove p, change placeholder, insert p | description "Hint" | none |
| e | `<acme-input aria-labelledby="t"></acme-input>` | add `<form><input name="nodeType"><span id="t">Name</span></form>` | "Name" | no name |
- Missed by the release too, closed by the rule [P]: case c on a component without watcher (Button); `<label>Amount <input><acme-input></label>` when the first input turns type=hidden; a reference into an outer scope.
- Missed by the release and by the rule, needs a fix in the component [P]: Resize Handle by a late pane ID; Calendar grid by a late label (calendar.ts:681 runs only in updated()); Tooltip on a control whose authored ID arrives late (target-description.ts:54-57 stores a fixed list); role=region of Table by a late element reference (table.ts:106; Scroll Viewport R).
## 3. Tests
- Existing, src/shared/__tests__/semantic-element.test.ts: "ID references resolve in the author's scope and late IDs update without another render" (ID arrives, ID changes), "active descendants and autocomplete reach the native semantic root" (option arrives), "reconnection resolves references in the new author scope", "explicit references replace strings and string writes replace explicit references" (element is present).
- Near, but no association changes, scripts/verification/component-browser/cases.json: calendar "external label updates retain owned popup semantics" (text only), tooltip "Tooltip preserves prior descriptions and adds readable help for native and component buttons", resizable "primary pane label changes reach the separator" (aria-label only).
- None of cases a to e has a test, and no test changes a native label association. The unit shim returns every wrapping label (scripts/test-internals.ts:42), so label tests need a browser and its accessibility tree.
### Missing tests (red = fails in the release)
| Markup | Action | Expected |
|---|---|---|
| `<acme-input id="a">` | add `<label for="a">Name</label>`; set its `for` to "x" | "Name"; no name |
| `<label for="a">Name</label><acme-input>` | set the ID "a"; insert `<input id="a">` before it | "Name"; no name |
| `<label for="x">Name <acme-input></acme-input></label>` | remove `for` | "Name" |
| `<p id="t">Name</p><acme-input aria-labelledby="t">` | remove p; insert p again | no name; "Name" |
| Cases a to e of part 2 | as there | column `all` |
| `<acme-button>Save</acme-button>` | ariaDescribedByElements = [p]; after the update insert p | description "Hint" (red) |
| `<label>Amount <input><acme-input></acme-input></label>` | first input: type = "hidden" | "Amount" (red) |
| `<acme-slider id="a">`; `<acme-checkbox id="a">Own</acme-checkbox>` | add `<label for="a">Name</label>` | thumb "Name"; checkbox "Name" |
| `<acme-calendar id="a" presentation="inline">` | add `<label for="a">Due</label>` | grid "Due" (red: "Dates") |
| Resizable, first pane `value="a" aria-labelledby="t"` | add `<h2 id="t">Files</h2>` | handle "Files" (red: "a") |
| `<acme-tooltip content="Tip"><acme-button aria-describedby="t">` | add `<p id="t">Hint</p>` | "Hint Tip" (red: "Tip") |
| `<p id="t">Hint</p>`, Menu Trigger with `aria-describedby="t"` | add `<div>` | aria-haspopup "menu", aria-expanded "false" (red) |
| 20 `<acme-input aria-label="x">` | add `<div id="new">` | no reference of the 20 is written again (red; guards the gain) |
## 4. Other observers
| Observer | Watches; trigger | One unrelated change | Worth a change |
|---|---|---|---|
| toc.ts:160, 304 | whole root and the source: nodes, id; in the source also text, hidden, inert, class, style | every TOC reads every element of its source, then layout [P] | **Yes.** class, style, hidden, inert: only `schedule()`. Read headings again only for a heading, an ID or a lost target |
| scroll-area.ts:189, 256 | own viewport, all; whole document and outer roots: dir, style, class | every Scroll Area walks to the root once per record; no layout read, no render [P] | **No.** If a page has many: observe only the ancestors, as stack-separators.ts:105 |
| toolbar-focus.ts:96 | own content with open shadow roots: nodes, 10 attributes | none [P] | **No** |
| group-layout.ts:176 | own content: everything | none; but each render of a Button in it measures the Group (10 reads), action-element.ts:246 writes an equal attribute [P] | **Yes, small.** Only class, style, hidden, slot; sizes come from the ResizeObserver |
| tabs.ts:294, tab-parts.ts:221 | own content, so all panels: nodes, slot, hidden, inert, style, class, dir | none outside; any change in a panel reads the layout of all tabs (18 reads, 3 tabs) [P] | **Yes.** Ignore records inside a panel; the scan stops there (tab-parts.ts:185) |
| selection-member.ts:227, radio-navigation.ts:97 | own content of the groups: the same | none; a change inside one card syncs all members [P] | Yes, with the collections: ignore records inside a member |
| action-submitter.ts:107 | own children; outer fieldsets: disabled, children | a child added to a native fieldset renders all its actions [P] | Yes, small: render only if fieldsetDisabled changes |
| fieldset.ts:65 | whole subtree: nodes, slot | none; a node at any depth renders the Fieldset [P] | Small: only direct children count |
| overlay-theme.ts:61 | ancestors of its reference: attributes, children | a child added to an ancestor runs each open overlay [P], which reads its tokens again (overlay-theme.ts:88-111) [R] | Yes, with finding 2: a child counts only when the ancestors change or it is a style sheet [I] |
| stack-separators.ts:103 | own content; ancestors: all attributes | attribute of an ancestor: 15 reads per Stack with separators [P] | No; any attribute can drive a rule |
| overlay-coordination.ts:106 | whole document while an overlay is open: nodes | runs once per open overlay: four checks, no layout read [P] | No |
| composed-participants.ts:72 (used in 18 files) | own content: nodes, slot, hidden | none; one change reads the whole content [R] | Small: only if a part, slot or boundary moved |
| places.ts:61 | own content: nodes, text, slot | none; each container around a change reads its slots [P] | No |
| field.ts:231 | own content: nodes, text, slot, aria-label, id, type | none [P] | No |
| hover-help.ts:239 | own content of Tooltip and Hover Card: nodes, text, slot, disabled | none [P] | No |
| command-menu.ts:400 | own content: nodes, hidden, inert, slot, style, class | none [P] | No |
| command-item.ts:80, command-group.ts:47, option.ts:125 | own content: nodes, text, slot | none [P] | No |
| tree-view.ts:274 | own content: nodes, value, disabled | none [P] | No |
| toast-viewport.ts:282 | own content: nodes, toast-id, hidden | none [P] | No |
| flow-diagram.ts:483 | own content: nodes, text, node-id, slot | none [P] | No |
| heading.ts:23, code.ts:19 | own content: nodes, text (Heading also id) | none [P] | No |
| owned-content.ts:62, 79 | own children; own template content | none [P] | No |
| native-content-root.ts:80 | own children | none [P] | No |
| markdown.ts:192 | own id | none [P] | No |
| video.ts:300 | own media element: nodes, src | none [P] | No |
| overlay-presence.ts:185 | inert of its own open surface | none [P] | No |
| native-field-control.ts:63 | own disabled and aria attributes of a native control in a Field | none [R] | No |
- Sweep, 101 documented examples, two copies each: an outside node, class, style or text ran only TOC and Scroll Area (theme-context and semantic-element left out). [P] Not verified, with my inference [I]: WebKit (the rule uses only standard behaviour, so I expect the same; test cases a, c and d there first); screen readers (they use the same accessibility tree); the proposed filters of part 4 (they follow what each scan reads, but no test ran); any time gain (I measured none).
- Not asked, both P: Checkbox Group drops the help of its Field (checkbox-group.ts:153). A Field label or help that arrives after the first render stays hidden (field.ts:156-198 does not render).
