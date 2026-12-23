import { expect, spyOn, test } from "bun:test";
import "../../../define/steps";
import "../../../define/step";
import "../../../define/step-trigger";
import "../../../define/step-content";
import "../../../define/steps-next";
import "../../../define/steps-previous";

async function fixture(linear = false) {
  document.body.innerHTML = `<acme-steps aria-label="Setup" ${linear ? "linear" : ""}><acme-step value="account"><acme-step-trigger>Account</acme-step-trigger></acme-step><acme-step value="confirm"><acme-step-trigger>Confirm</acme-step-trigger></acme-step><acme-step-content slot="panels" value="account"><input value="Retained"></acme-step-content><acme-step-content slot="panels" value="confirm">Confirmation</acme-step-content><span slot="completed">Done</span><acme-steps-previous slot="actions"></acme-steps-previous><acme-steps-next slot="actions"></acme-steps-next></acme-steps>`;
  const root = document.querySelector("acme-steps")!;
  for (let i = 0; i < 3; i++) {
    await Promise.all([root, ...root.querySelectorAll("*")].map((el) => (el as any).updateComplete));
  }
  return root;
}
test("Steps validates a user transition before changing the canonical value", async () => {
  const root = await fixture();
  const changes: unknown[] = [];
  const cancel = (e: Event) => e.preventDefault();
  root.addEventListener("acme-change", (e) => changes.push((e as CustomEvent).detail));
  root.addEventListener("acme-request", cancel);
  root.querySelector("acme-steps-next")!.click();
  expect(root.value).toBe(0);
  expect(changes).toEqual([]);
  root.removeEventListener("acme-request", cancel);
  root.querySelector("acme-steps-next")!.click();
  expect(root.value).toBe(1);
  expect(changes).toEqual([{ value: 1 }]);
  root.value = 0;
  expect(changes).toHaveLength(1);
});
test("Steps exposes completion explicitly at the count and supports returning", async () => {
  const root = await fixture();
  const input = root.querySelector("input");
  root.querySelector("acme-steps-next")!.click();
  root.querySelector("acme-steps-next")!.click();
  expect(root.value).toBe(2);
  expect(root.completed).toBe(true);
  root.querySelector("acme-steps-previous")!.click();
  expect(root.value).toBe(1);
  expect(root.completed).toBe(false);
  expect(root.querySelector("input")).toBe(input);
});
test("linear Steps blocks direct trigger jumps while previous and next remain available", async () => {
  const root = await fixture(true);
  root.querySelectorAll("acme-step-trigger")[1].click();
  expect(root.value).toBe(0);
  root.querySelector("acme-steps-next")!.click();
  expect(root.value).toBe(1);
});

async function many(count: number) {
  document.body.innerHTML = `<acme-steps aria-label="Setup">${Array.from({ length: count }, (_, index) => `<acme-step value="${index}"><acme-step-trigger>${index}</acme-step-trigger></acme-step>`).join("")}</acme-steps>`;
  const root = document.querySelector("acme-steps")!;
  await settle(root);
  return { root, steps: [...root.querySelectorAll("acme-step")], triggers: [...root.querySelectorAll("acme-step-trigger")] };
}
async function settle(root: Element) {
  for (let i = 0; i < 3; i++) {
    await Promise.all([root, ...root.querySelectorAll("*")].map((el) => (el as any).updateComplete));
  }
}
const button = (trigger: Element) => trigger.shadowRoot!.querySelector("button")!;
const entries = (triggers: Element[]) => triggers.flatMap((trigger, index) => (button(trigger).tabIndex === 0 ? [index] : []));

test("one change with 40 steps renders at most 6 elements", async () => {
  const { root, triggers } = await many(40);
  const renders = ["acme-steps", "acme-step", "acme-step-trigger", "acme-check-icon"].map((name) => spyOn(customElements.get(name)!.prototype as unknown as { render(): unknown }, "render"));
  try {
    root.value = 1;
    await settle(root);
    const count = renders.reduce((sum, render) => sum + render.mock.calls.length, 0);
    expect(count).toBeGreaterThan(0);
    expect(count).toBeLessThanOrEqual(6);
    expect(entries(triggers)).toEqual([1]);
    expect(triggers.flatMap((trigger, index) => (button(trigger).getAttribute("aria-selected") === "true" ? [index] : []))).toEqual([1]);
  } finally {
    for (const render of renders) {
      render.mockRestore();
    }
  }
});
test("the reads of the steps for one change grow in proportion to the steps", async () => {
  const reads = async (count: number) => {
    const { root } = await many(count);
    const read = spyOn(customElements.get("acme-step")!.prototype as unknown as { value: string }, "value", "get");
    try {
      root.value = 1;
      await settle(root);
      return read.mock.calls.length;
    } finally {
      read.mockRestore();
    }
  };
  const twenty = await reads(20);
  expect(await reads(40)).toBeLessThan(twenty * 3);
});
test("a step that becomes available takes the one tab entry back", async () => {
  const { root, steps, triggers } = await many(3);
  steps[0].disabled = true;
  root.value = 3;
  await settle(root);
  expect(entries(triggers)).toEqual([1]);
  steps[0].disabled = false;
  await settle(root);
  expect(entries(triggers)).toEqual([0]);
});
