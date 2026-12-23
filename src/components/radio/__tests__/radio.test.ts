import { afterEach, expect, spyOn, test } from "bun:test";
import "../../../all";

afterEach(() => document.body.replaceChildren());
async function mount() {
  const form = document.createElement("form");
  const a = document.createElement("acme-radio"),
    b = document.createElement("acme-radio");
  a.name = b.name = "plan";
  a.value = "a";
  b.value = "b";
  a.textContent = "Alpha";
  b.textContent = "Beta";
  form.append(a, b);
  document.body.append(form);
  await a.updateComplete;
  await b.updateComplete;
  return { form, a, b };
}
test("standalone radios coordinate one checked value and one user event", async () => {
  const { a, b } = await mount();
  a.checked = true;
  const values: string[] = [];
  b.addEventListener("acme-change", (event) => values.push((event as CustomEvent).detail.value));
  b.click();
  expect(b.checked).toBe(true);
  expect(a.checked).toBe(false);
  expect(values).toEqual(["b"]);
  b.click();
  expect(values).toEqual(["b"]);
  expect("select" in b).toBe(false);
  expect("groupDisabled" in b).toBe(false);
  expect("skipTab" in b).toBe(false);
});
test("radio form scopes do not affect a separate form", async () => {
  const { a, b } = await mount();
  const other = document.createElement("form");
  document.body.append(other);
  other.append(b);
  await b.updateComplete;
  a.checked = true;
  b.checked = true;
  expect(a.checked && b.checked).toBe(true);
});
test("current and reset state remain separate and disabled native input rejects activation", async () => {
  const { a } = await mount();
  a.defaultChecked = true;
  a.checked = false;
  expect(a.defaultChecked).toBe(true);
  a.formResetCallback();
  expect(a.checked).toBe(true);
  a.checked = false;
  a.disabled = true;
  a.click();
  expect(a.checked).toBe(false);
  expect(a.shadowRoot!.querySelector("input")!.disabled).toBe(true);
});
async function mountMany(count: number) {
  const radios = Array.from({ length: count }, (_, index) => {
    const radio = document.createElement("acme-radio");
    radio.name = "plan";
    radio.value = String(index);
    return radio;
  });
  document.body.append(...radios);
  await Promise.all(radios.map((radio) => radio.updateComplete));
  return radios;
}
const tabEntries = (radios: Element[]) => radios.map((radio) => radio.shadowRoot!.querySelector("input")!.tabIndex);
test("40 new radios of one name are ordered at most twice each", async () => {
  // The unit DOM computes styles slowly. Without a box, no style is read.
  const boxes = spyOn(Element.prototype, "getClientRects").mockReturnValue([] as unknown as DOMRectList);
  const comparisons = spyOn(Node.prototype, "compareDocumentPosition");
  try {
    await mountMany(40);
    // One pass when a radio joins and one after its first render. One order needs at most n * log2(n) comparisons.
    expect(comparisons.mock.calls.length).toBeGreaterThan(0);
    expect(comparisons.mock.calls.length).toBeLessThanOrEqual(2 * 40 * 40 * Math.log2(40));
  } finally {
    comparisons.mockRestore();
    boxes.mockRestore();
  }
});
test("10 new radios find their one tab entry without a read that forces a layout", async () => {
  const boxes = spyOn(Element.prototype, "getClientRects");
  const box = spyOn(Element.prototype, "getBoundingClientRect");
  try {
    const radios = await mountMany(10);
    expect(tabEntries(radios)).toEqual([0, ...Array(9).fill(-1)]);
    expect([boxes.mock.calls.length, box.mock.calls.length]).toEqual([0, 0]);
  } finally {
    boxes.mockRestore();
    box.mockRestore();
  }
});
test("a radio informs its peers only when required, checked or their tab entry changes", async () => {
  const [a, b, c] = await mountMany(3);
  let writes = 0;
  Object.defineProperty(b.shadowRoot!.querySelector("input")!, "checked", { configurable: true, get: () => false, set: () => writes++ });
  c.value = "other";
  await c.updateComplete;
  expect(writes).toBe(0);
  c.required = true;
  expect(writes).toBeGreaterThan(0);
  expect(b.checkValidity()).toBe(false);
  a.checked = true;
  expect(b.checkValidity()).toBe(true);
});
