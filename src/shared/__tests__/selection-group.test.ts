import { afterEach, beforeEach, expect, spyOn, test } from "bun:test";
import "../../all";
import { composedOrder } from "../composed-tree";

type Group = HTMLElement & { updateComplete: Promise<boolean>; required: boolean; value: unknown };
const groups = [
  { name: "Radio Group", tag: "acme-radio-group", item: "acme-radio", next: "5" as unknown, empty: undefined as unknown },
  { name: "Checkbox Group", tag: "acme-checkbox-group", item: "acme-checkbox", next: ["5"], empty: [] },
  { name: "Segmented Control", tag: "acme-segmented-control", item: "acme-segmented-control-item", next: "5", empty: undefined },
];
let comparisons: ReturnType<typeof spyOn<Node, "compareDocumentPosition">>;
let visibility: ReturnType<typeof spyOn<Element, "checkVisibility">>;
let boxes: ReturnType<typeof spyOn<Element, "getClientRects">>;
beforeEach(() => {
  comparisons = spyOn(Node.prototype, "compareDocumentPosition");
  // The unit DOM computes styles slowly. These tests count the checks and need no style.
  visibility = spyOn(Element.prototype, "checkVisibility").mockReturnValue(false);
  boxes = spyOn(Element.prototype, "getClientRects").mockReturnValue([] as unknown as DOMRectList);
});
afterEach(() => {
  comparisons.mockRestore();
  visibility.mockRestore();
  boxes.mockRestore();
  document.body.replaceChildren();
});
async function mount(tag: string, item: string, count: number) {
  const group = document.createElement(tag) as Group;
  group.setAttribute("name", "choice");
  const members = Array.from({ length: count }, (_, index) => {
    const member = document.createElement(item) as HTMLElement & { value: string; updateComplete: Promise<boolean> };
    member.value = String(index);
    member.innerHTML = "<span>Label</span>";
    return member;
  });
  group.append(...members);
  document.body.append(group);
  await Promise.all([group, ...members].map((element) => element.updateComplete));
  await group.updateComplete;
  return { group, members };
}
const checks = () => comparisons.mock.calls.length + visibility.mock.calls.length + boxes.mock.calls.length;
function clear() {
  for (const spy of [comparisons, visibility, boxes]) {
    spy.mockClear();
  }
}

test.each(groups)("$name orders its 40 members once in each pass", async ({ tag, item, next, empty }) => {
  const { group, members } = await mount(tag, item, 40);
  clear();
  composedOrder(members.map((host) => ({ host })));
  const oneOrder = comparisons.mock.calls.length;
  // Every complete pass writes the form value of the group once.
  const passes = spyOn((group as unknown as { nativeForm: { internals: ElementInternals } }).nativeForm.internals, "setFormValue");
  for (const change of [() => (group.value = next), () => (group.required = true), () => (group.value = empty)]) {
    clear();
    passes.mockClear();
    change();
    expect(passes.mock.calls.length).toBeGreaterThan(0);
    expect(comparisons.mock.calls.length).toBe(passes.mock.calls.length * oneOrder);
  }
});
test.each(groups)("a change inside one member of $name does not check all members", async ({ tag, item }) => {
  const { group, members } = await mount(tag, item, 3);
  // This observer starts last, so it hears a change after the observers of the group.
  const checksAfter = async (change: () => void) => {
    await new Promise<void>((resolve) => {
      const observer = new MutationObserver(() => {
        observer.disconnect();
        resolve();
      });
      observer.observe(document.body, { subtree: true, childList: true, attributes: true });
      clear();
      change();
    });
    return checks();
  };
  const label = members[0].querySelector("span")!;
  expect(await checksAfter(() => (label.className = "strong"))).toBe(0);
  expect(await checksAfter(() => (label.slot = "description"))).toBe(0);
  // The watcher for accessible names hears every new element of the page. The group must add nothing to that.
  const elsewhere = await checksAfter(() => document.body.append(document.createElement("div")));
  expect(await checksAfter(() => label.append(document.createElement("b")))).toBe(elsewhere);
  expect(await checksAfter(() => members[0].append(document.createElement("i")))).toBe(elsewhere);
  expect(await checksAfter(() => group.append(document.createElement("div")))).toBeGreaterThan(elsewhere);
});

test("a new size of one radio checks the members only when the keys gain or lose it", async () => {
  type Watcher = { report: ResizeObserverCallback; targets: Set<Element> };
  const watchers: Watcher[] = [];
  const original = globalThis.ResizeObserver;
  globalThis.ResizeObserver = class {
    private watcher: Watcher;
    constructor(report: ResizeObserverCallback) {
      this.watcher = { report, targets: new Set() };
      watchers.push(this.watcher);
    }
    observe(target: Element) {
      this.watcher.targets.add(target);
    }
    unobserve(target: Element) {
      this.watcher.targets.delete(target);
    }
    disconnect() {
      this.watcher.targets.clear();
    }
  };
  try {
    visibility.mockReturnValue(true);
    boxes.mockReturnValue([{}] as unknown as DOMRectList);
    const { group, members } = await mount("acme-radio-group", "acme-radio", 3);
    const watcher = watchers.find(({ targets }) => targets.has(group) && targets.has(members[0]))!;
    const resize = (target: Element) => {
      comparisons.mockClear();
      watcher.report([{ target } as ResizeObserverEntry], undefined as unknown as ResizeObserver);
      return comparisons.mock.calls.length;
    };
    expect(resize(members[0])).toBe(0);
    expect(resize(group)).toBeGreaterThan(0);
    visibility.mockReturnValue(false);
    boxes.mockReturnValue([] as unknown as DOMRectList);
    expect(resize(members[0])).toBeGreaterThan(0);
  } finally {
    globalThis.ResizeObserver = original;
  }
});
