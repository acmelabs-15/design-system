# Performance findings that the component performance plan leaves out

Status: needs-triage
Type: enhancement
Owner: Peter

[Research 25](../../../docs/research/25-component-performance.md) found more than the [plan](../../../tasks/done/component-performance/plan.md) changes. Each point is smaller, or it needs its own decision:

- **One stylesheet for equal elements.** It saves about 2.5 KB per element with a style value. The [12 rules](../../../docs/verification/component-performance/responsive-values.md) make it costly; the test version broke four of them.
- **Skeleton, Status, Spinner and Progress.** The animation package measures the layout at each start, and Skeleton does not use the result. A direct animation needs a change of [decision 0004](../../../docs/decisions/0004-animation-package.md).
- **One measuring step for more components.** Scroll Area, Snippet, Middle Truncate, Sparkline, Chart and the selection indicator of Tabs and Segmented Control can join the step of task 17. A first render needs a trigger before the paint ([evidence](../../../docs/verification/component-performance/forced-layouts.md), part 3).
- **TOC** reads its whole source again at each class or style change ([evidence](../../../docs/verification/component-performance/page-watchers.md), part 4).
- **One pass for a batch of members.** After tasks 06 to 08 the work still grows with the square, because each joining member starts a pass. This needs its own design.
- **An open Menu during its animation.** The animation writes a style on Menu Content in each frame, and the overlay theme reads all 439 tokens again after each write. Found in task 02. It costs the same on every page.
- **An opening Menu** and the first Toast read the 439 tokens twice, once when they become active and once after their render.
- **Radios without a group** run one complete pass for each Radio that gets a new size. A hidden section with 40 Radios of one name causes 40 passes when it opens.
- **Steps** waits for its triggers after each render and repairs their tab entry from the page. Tabs computes the entry in one pass. The check of a trigger can cause a layout at each render.
- **Tree View** searches the list of expanded nodes for each row.
- **Dialog, Drawer, Toggle Tip, Tooltip and Hover Card** render at each change of their Theme scope, although they mostly pass it on.
- **A field with a shared store**, `@atomState(sharedAtom)`, subscribes a removed host again when an update is pending, because the package makes that selector itself. `StoreSelector` does not do that any more. No component uses a shared store in a field.

The last six points come from the review of 2026-12-23. The reviewers read them in the source, and nobody measured them.

## Completion

Peter selects or rejects each point.
