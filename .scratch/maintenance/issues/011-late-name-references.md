# Names and descriptions that arrive late do not reach some components

Status: needs-triage
Type: bug
Owner: maintainer investigation

## Observed result

A component refers to an element by ID or label, and that element arrives after the component. Found on 2026-12-22 in Chromium, release 0.3.5; [evidence](../../../docs/verification/component-performance/page-watchers.md), parts 2 and 3:

- Resize Handle keeps the value of its primary pane as its name when the heading of the pane arrives later.
- Calendar keeps the name "Dates" when its label arrives later.
- Tooltip drops the authored description of its control when the described element arrives later.
- Table does not become a named region when an element reference is set or arrives later. Scroll Viewport reads the same way; that case is read in the source only.
- Menu Trigger does not get `aria-controls` when its Menu Content arrives later. Read in the source during task 14. In release 0.3.5 a Menu Trigger with an authored ID got it by accident, because every new element repainted it.
- A control keeps the text of its `<label>` as its name when an earlier control in the same label is defined later. Read in the source during the review of 2026-12-23. The release corrected it by accident at the next change of the page.

The shared watcher of task 14 of the component performance plan does not solve these cases. Each component stores the result once.

## Completion

Each case above has a test in a browser that reads the accessible name or description, and it passes.
