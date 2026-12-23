# Performance findings that the component performance plan leaves out

Status: needs-triage
Type: enhancement
Owner: Peter

[Research 25](../../../docs/research/25-component-performance.md) found more than the [plan](../../../tasks/plan.md) changes. Each point is smaller, or it needs its own decision:

- **One stylesheet for equal elements.** It saves about 2.5 KB per element with a style value. The [12 rules](../../../docs/verification/component-performance/responsive-values.md) make it costly; the test version broke four of them.
- **Skeleton, Status, Spinner and Progress.** The animation package measures the layout at each start, and Skeleton does not use the result. A direct animation needs a change of [decision 0004](../../../docs/decisions/0004-animation-package.md).
- **One measuring step for more components.** Scroll Area, Snippet, Middle Truncate, Sparkline, Chart and the selection indicator of Tabs and Segmented Control can join the step of task 17. A first render needs a trigger before the paint ([evidence](../../../docs/verification/component-performance/forced-layouts.md), part 3).
- **TOC** reads its whole source again at each class or style change ([evidence](../../../docs/verification/component-performance/page-watchers.md), part 4).
- **One pass for a batch of members.** After tasks 06 to 08 the work still grows with the square, because each joining member starts a pass. This needs its own design.
- **An open Menu during its animation.** The animation writes a style on Menu Content in each frame, and the overlay theme reads all 439 tokens again after each write. Found in task 02. It costs the same on every page.

## Completion

Peter selects or rejects each point.
