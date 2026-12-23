import { beforeEach, expect, test } from "bun:test";
import { cancelLayout, scheduleLayout, type LayoutStep } from "../layout-batch";

/** A window whose frames start by hand and that keeps the reported errors. */
class FrameWindow {
  private tasks = new Map<number, () => void>();
  private id = 0;
  errors: unknown[] = [];
  requestAnimationFrame(task: () => void) {
    this.tasks.set(++this.id, task);
    return this.id;
  }
  cancelAnimationFrame(id: number) {
    this.tasks.delete(id);
  }
  reportError(error: unknown) {
    this.errors.push(error);
  }
  get frames() {
    return this.tasks.size;
  }
  frame() {
    const tasks = [...this.tasks.values()];
    this.tasks.clear();
    for (const task of tasks) {
      task();
    }
  }
}
let page: FrameWindow, view: Window, log: string[];
beforeEach(() => {
  page = new FrameWindow();
  view = page as unknown as Window;
  log = [];
});
/** Steps that write their names into the log, in order. */
const steps = (...names: string[]): LayoutStep => {
  const [name, ...rest] = names;
  return () => {
    log.push(name);
    return rest.length ? steps(...rest) : null;
  };
};

test("all owners finish a step before one of them starts its next step", () => {
  scheduleLayout(view, {}, steps("a read", "a write", "a read again"));
  scheduleLayout(view, {}, steps("b read"));
  scheduleLayout(view, {}, steps("c read", "c write", "c read again"));
  expect(page.frames).toBe(1);
  expect(log).toEqual([]);
  page.frame();
  expect(log).toEqual(["a read", "b read", "c read", "a write", "c write", "a read again", "c read again"]);
  expect(page.frames).toBe(0);
});

test("an owner that asks twice before the frame runs once, with its last step", () => {
  const owner = {};
  scheduleLayout(view, owner, steps("old"));
  scheduleLayout(view, owner, steps("new"));
  page.frame();
  expect(log).toEqual(["new"]);
});

test("a failed owner does not stop the others and its error reaches the page", () => {
  const error = new Error("broken read");
  scheduleLayout(view, {}, () => {
    throw error;
  });
  scheduleLayout(view, {}, steps("b read", "b write"));
  page.frame();
  expect(log).toEqual(["b read", "b write"]);
  expect(page.errors).toEqual([error]);
});

test("an owner that leaves between two steps does not run its next step", () => {
  const first = {},
    last = {};
  scheduleLayout(view, first, steps("first read", "first write"));
  scheduleLayout(view, {}, () => {
    cancelLayout(view, first);
    cancelLayout(view, last);
    return steps("other write");
  });
  scheduleLayout(view, last, steps("last read"));
  page.frame();
  expect(log).toEqual(["first read", "other write"]);
});

test("an owner that leaves during its own step does not run its next step", () => {
  const owner = {};
  scheduleLayout(view, owner, () => {
    cancelLayout(view, owner);
    return steps("write");
  });
  page.frame();
  expect(log).toEqual([]);
});

test("an owner that asks again during a step finishes this frame and gets the next one", () => {
  const owner = {};
  scheduleLayout(view, owner, () => {
    scheduleLayout(view, owner, steps("second frame"));
    return steps("first frame");
  });
  page.frame();
  expect(log).toEqual(["first frame"]);
  expect(page.frames).toBe(1);
  page.frame();
  expect(log).toEqual(["first frame", "second frame"]);
});

test("the frame ends when its last owner leaves", () => {
  const owner = {};
  scheduleLayout(view, owner, steps("read"));
  cancelLayout(view, owner);
  expect(page.frames).toBe(0);
  scheduleLayout(view, owner, steps("read again"));
  page.frame();
  expect(log).toEqual(["read again"]);
});
