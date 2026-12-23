import { afterEach, expect, spyOn, test } from "bun:test";
import "../../../all";
import { composedOrder } from "../../../shared/composed-tree";

afterEach(() => document.body.replaceChildren());

const settle = async (tabs: HTMLElement & { updateComplete: Promise<unknown> }) => {
  await tabs.updateComplete;
  await Promise.all([...tabs.querySelectorAll("acme-tab,acme-tab-panel")].map((part) => (part as HTMLElement & { updateComplete: Promise<unknown> }).updateComplete));
  await tabs.updateComplete;
};
test("one initial enabled value owns panel state and later writes stay silent", async () => {
  const tabs = document.createElement("acme-tabs");
  tabs.innerHTML =
    '<acme-tab disabled value="off">Off</acme-tab><acme-tab value="one">One</acme-tab><acme-tab value="two">Two</acme-tab><acme-tab-panel slot="panels" value="one"><input value="keep"></acme-tab-panel><acme-tab-panel slot="panels" value="two">Second</acme-tab-panel>';
  document.body.append(tabs);
  await settle(tabs);
  const [one, two] = [...tabs.querySelectorAll("acme-tab-panel")];
  const input = one.querySelector("input");
  expect(tabs.value).toBe("one");
  expect(one.hidden).toBe(false);
  expect(two.hidden).toBe(true);
  let events = 0;
  tabs.addEventListener("acme-change", () => events++);
  tabs.value = "two";
  await settle(tabs);
  expect(one.hidden).toBe(true);
  expect(two.hidden).toBe(false);
  expect(one.querySelector("input")).toBe(input);
  expect(events).toBe(0);
  tabs.value = undefined;
  await settle(tabs);
  expect(one.hidden && two.hidden).toBe(true);
  expect(tabs.value).toBeUndefined();
  tabs.remove();
});
test("Tabs expose primary/inset and automatic/manual without child selected state", async () => {
  const tabs = document.createElement("acme-tabs");
  tabs.innerHTML = '<acme-tab value="one">One</acme-tab>';
  document.body.append(tabs);
  await settle(tabs);
  const tab = tabs.querySelector("acme-tab")!;
  expect(tabs.variant).toBe("primary");
  expect(tabs.activation).toBe("automatic");
  expect(tabs.orientation).toBe("horizontal");
  expect("selected" in tab).toBe(false);
  expect("tooltip" in tab).toBe(false);
  expect(() => (tabs.variant = "secondary" as never)).toThrow();
  tabs.setAttribute("variant", "inset");
  tabs.setAttribute("activation", "manual");
  tabs.removeAttribute("variant");
  tabs.removeAttribute("activation");
  expect(tabs.variant).toBe("primary");
  expect(tabs.activation).toBe("automatic");
  tabs.remove();
});
/** Tabs with one panel for each tab. The unit DOM computes styles slowly, so every element is visible and has no box. */
async function mountMany(count: number) {
  const boxes = spyOn(Element.prototype, "getClientRects").mockReturnValue([] as unknown as DOMRectList);
  const visible = spyOn(Element.prototype, "checkVisibility").mockReturnValue(true);
  const tabs = document.createElement("acme-tabs");
  const values = Array.from({ length: count }, (_, index) => String(index));
  tabs.append(
    ...values.map((value) => Object.assign(document.createElement("acme-tab"), { value, textContent: value })),
    ...values.map((value) => Object.assign(document.createElement("acme-tab-panel"), { value, slot: "panels", innerHTML: "<p><input></p>" })),
  );
  document.body.append(tabs);
  await settle(tabs);
  await settle(tabs);
  return {
    tabs,
    members: [...tabs.querySelectorAll("acme-tab")],
    panels: [...tabs.querySelectorAll("acme-tab-panel")],
    boxes,
    visible,
    restore: () => {
      boxes.mockRestore();
      visible.mockRestore();
    },
  };
}
const button = (tab: Element) => tab.shadowRoot!.querySelector("button")!;
const entries = (members: Element[]) => members.filter((tab) => button(tab).tabIndex === 0);

test("one selection with 40 tabs renders at most 5 elements", async () => {
  const { tabs, members, panels, restore } = await mountMany(40);
  const names = ["acme-tabs", "acme-tab", "acme-tab-panel", "acme-group", "acme-selection-indicator"];
  const renders = names.map((name) => spyOn(customElements.get(name)!.prototype as unknown as { render(): unknown }, "render"));
  try {
    tabs.value = "20";
    await settle(tabs);
    await settle(tabs);
    const count = renders.reduce((sum, render) => sum + render.mock.calls.length, 0);
    expect(count).toBeGreaterThan(0);
    expect(count).toBeLessThanOrEqual(5);
    expect(members.filter((tab) => button(tab).getAttribute("aria-selected") === "true")).toEqual([members[20]]);
    expect(members.filter((tab) => button(tab).hasAttribute("data-selected"))).toEqual([members[20]]);
    expect(entries(members)).toEqual([members[20]]);
    expect(panels.filter((panel) => !panel.hidden && !panel.inert)).toEqual([panels[20]]);
  } finally {
    for (const render of renders) {
      render.mockRestore();
    }
    restore();
  }
});
test("one pass orders the tabs and panels once", async () => {
  const { tabs, members, panels, restore } = await mountMany(40);
  const comparisons = spyOn(Node.prototype, "compareDocumentPosition");
  try {
    composedOrder([...members, ...panels].map((host) => ({ host })));
    const once = comparisons.mock.calls.length;
    comparisons.mockClear();
    members[3].className = "wide";
    await settle(tabs);
    expect(comparisons.mock.calls.length).toBe(once);
  } finally {
    comparisons.mockRestore();
    restore();
  }
});
test("a change inside a panel starts no pass and reads no layout of the tabs", async () => {
  const { tabs, panels, boxes, visible, restore } = await mountMany(3);
  const box = spyOn(Element.prototype, "getBoundingClientRect");
  const comparisons = spyOn(Node.prototype, "compareDocumentPosition");
  try {
    boxes.mockClear();
    visible.mockClear();
    const content = panels[0].querySelector("p")!,
      input = panels[0].querySelector("input")!;
    content.style.width = "20px";
    content.hidden = true;
    content.slot = "start";
    content.append(document.createElement("b"));
    panels[0].append(document.createElement("i"));
    input.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, composed: true }));
    input.dispatchEvent(new FocusEvent("focusout", { bubbles: true, composed: true }));
    await settle(tabs);
    await settle(tabs);
    expect([boxes, visible, box, comparisons].map((spy) => spy.mock.calls.length)).toEqual([0, 0, 0, 0]);
  } finally {
    box.mockRestore();
    comparisons.mockRestore();
    restore();
  }
});
test("tabs and panels follow a disabled, moved, added and removed member", async () => {
  const { tabs, members, panels, restore } = await mountMany(3);
  const [a, b, c] = members;
  try {
    expect(entries(members)).toEqual([a]);
    a.disabled = true;
    await settle(tabs);
    expect(tabs.value).toBe("0");
    expect(button(a).disabled).toBe(true);
    expect(entries(members)).toEqual([b]);
    tabs.prepend(c);
    await settle(tabs);
    expect(entries(members)).toEqual([c]);
    // Of two panels with one value, the first in document order belongs to the tab.
    const first = Object.assign(document.createElement("acme-tab-panel"), { value: "0", slot: "panels" });
    panels[0].before(first);
    await settle(tabs);
    expect([first.hidden, panels[0].hidden]).toEqual([false, true]);
    first.remove();
    await settle(tabs);
    expect(panels[0].hidden).toBe(false);
    panels[1].hidden = false;
    await settle(tabs);
    expect(panels[1].hidden).toBe(true);
    tabs.variant = "inset";
    tabs.orientation = "vertical";
    tabs.disabled = true;
    await settle(tabs);
    expect(members.map((tab) => [button(tab).dataset.variant, button(tab).dataset.orientation, button(tab).disabled])).toEqual(members.map(() => ["inset", "vertical", true]));
    expect(entries(members)).toEqual([]);
  } finally {
    restore();
  }
});
