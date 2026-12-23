/** One step of a measurement. It returns the next step when there is one. Keep reads and writes in separate steps. */
export type LayoutStep = (() => LayoutStep | null) | (() => void);
type Batch = { waiting: Map<object, LayoutStep>; running?: Map<object, LayoutStep>; frame?: number };
const batches = new WeakMap<Window, Batch>();

/**
 * Runs the first step of the owner in the next frame of the window; asking again before then replaces it.
 * All owners of one frame finish a step before one of them starts its next step, so the writes of all
 * owners together cause one layout, not one per owner.
 */
export function scheduleLayout(view: Window, owner: object, step: LayoutStep): void {
  let batch = batches.get(view);
  if (!batch) {
    batch = { waiting: new Map() };
    batches.set(view, batch);
  }
  batch.waiting.set(owner, step);
  batch.frame ??= view.requestAnimationFrame(() => run(view, batch));
}

/** The owner leaves: neither its first step nor a next step runs. */
export function cancelLayout(view: Window | undefined, owner: object): void {
  const batch = view && batches.get(view);
  if (!batch) {
    return;
  }
  batch.running?.delete(owner);
  batch.waiting.delete(owner);
  if (!batch.waiting.size && batch.frame !== undefined) {
    view.cancelAnimationFrame(batch.frame);
    batch.frame = undefined;
  }
}

function run(view: Window, batch: Batch): void {
  const running = batch.waiting;
  batch.frame = undefined;
  batch.waiting = new Map();
  batch.running = running;
  while (running.size) {
    for (const [owner, step] of running) {
      let next: ReturnType<LayoutStep> = null;
      try {
        next = step();
      } catch (error) {
        // The error reaches the page as from any callback, and the other owners continue.
        view.reportError(error);
      }
      // A step can remove its own owner.
      if (typeof next === "function" && running.has(owner)) {
        running.set(owner, next);
      } else {
        running.delete(owner);
      }
    }
  }
  batch.running = undefined;
}
