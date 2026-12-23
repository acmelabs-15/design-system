import { afterEach, expect, spyOn, test } from "bun:test";
import { ReactiveElement } from "lit";
import "../../all";
import type { AcmeOption } from "../../components/option/option";

afterEach(() => document.body.replaceChildren());

type Owner = "acme-select" | "acme-multi-select" | "acme-combobox";
const settle = async (root: HTMLElementTagNameMap[Owner]) => {
  for (let i = 0; i < 3; i++) {
    await root.updateComplete;
    await Promise.all([...root.querySelectorAll("acme-option")].map((option) => option.updateComplete));
  }
};
async function mount<Name extends Owner>(name: Name, count: number, prepare?: (root: HTMLElementTagNameMap[Name]) => void) {
  const root = document.createElement(name);
  root.append(...Array.from({ length: count }, (_, index) => Object.assign(document.createElement("acme-option"), { value: String(index), textContent: `A${index}` })));
  prepare?.(root);
  document.body.append(root);
  await settle(root);
  return { root, options: [...root.querySelectorAll("acme-option")] };
}
const selected = (options: AcmeOption[]) => options.filter((option) => option.shadowRoot!.querySelector("[part=root]")!.hasAttribute("data-selected"));
/** The unit DOM does not report new text in a slot, so the test sends the event that a browser sends. */
const slotChange = (root: HTMLElement, selector: string) => root.shadowRoot!.querySelector(selector)?.dispatchEvent(new Event("slotchange", { bubbles: true }));

const selections: [Owner, (root: HTMLElement) => void, (root: HTMLElement) => void][] = [
  ["acme-select", (root) => Object.assign(root, { value: "0" }), (root) => Object.assign(root, { value: "20" })],
  ["acme-multi-select", (root) => Object.assign(root, { value: ["0"] }), (root) => Object.assign(root, { value: ["20"] })],
  ["acme-combobox", (root) => Object.assign(root, { value: "0" }), (root) => Object.assign(root, { value: "20" })],
];
for (const [name, before, after] of selections) {
  test(`one selection with 40 options renders at most 4 elements in ${name}`, async () => {
    const { root, options } = await mount(name, 40, before);
    expect(selected(options)).toEqual([options[0]]);
    const renders = spyOn(ReactiveElement.prototype as unknown as { performUpdate(): void }, "performUpdate");
    try {
      after(root);
      await settle(root);
      slotChange(root, "slot[name=trigger]");
      await settle(root);
      expect(selected(options)).toEqual([options[20]]);
      expect(renders.mock.calls.length).toBeGreaterThan(0);
      expect(renders.mock.calls.length).toBeLessThanOrEqual(4);
      renders.mockClear();
      slotChange(root, "[part=list] slot");
      await settle(root);
      expect(renders.mock.contexts).toContain(root);
    } finally {
      renders.mockRestore();
    }
  });
}

test("one edit of the search text ranks the options once", async () => {
  const queries: string[] = [];
  const { root, options } = await mount("acme-combobox", 40, (combobox) => {
    combobox.filter = (available, query) => {
      queries.push(query);
      return available.filter((option) => option.label.includes(query));
    };
  });
  const input = root.shadowRoot!.querySelector("input")!;
  const edit = async (text: string) => {
    input.value = text;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    // The unit DOM has no popover, so the popup closes before the render.
    root.open = false;
    await settle(root);
  };
  const shown = () => options.filter((option) => !option.hasAttribute("data-option-hidden")).map((option) => option.value);
  await edit("9");
  expect(queries).toEqual(["9"]);
  expect(shown()).toEqual(["9", "19", "29", "39"]);
  await edit("39");
  expect(queries).toEqual(["9", "39"]);
  expect(shown()).toEqual(["39"]);
  options[0].label = "New 39";
  await settle(root);
  expect(queries).toEqual(["9", "39", "39"]);
  expect(shown()).toEqual(["0", "39"]);
  options[39].hidden = true;
  await settle(root);
  expect(shown()).toEqual(["0"]);
});
test("a filter that returns a foreign option reports the error each time", () => {
  const root = document.createElement("acme-combobox");
  root.filter = () => [document.createElement("acme-option")];
  root.inputValue = "x";
  expect(() => root.show()).toThrow("unique subset");
  expect(() => root.show()).toThrow("unique subset");
});
test("the keys follow a moved and a hidden Select option", async () => {
  const { root, options } = await mount("acme-select", 3);
  const press = () => {
    root.shadowRoot!.querySelector("[part=trigger]")!.dispatchEvent(new KeyboardEvent("keydown", { key: "a", bubbles: true, cancelable: true }));
    return root.value;
  };
  root.prepend(options[2]);
  await settle(root);
  expect([press(), press(), press()]).toEqual(["2", "0", "1"]);
  // The keys see a hidden option at once, before the owner hears of it.
  options[0].hidden = true;
  expect([press(), press()]).toEqual(["2", "1"]);
  await settle(root);
  expect(options.map((option) => option.hasAttribute("data-option-hidden"))).toEqual([true, false, false]);
});
