import { afterEach, describe, expect, spyOn, test } from "bun:test";
import { render } from "lit";
import { html, unsafeStatic } from "lit/static-html.js";
import "../../define/box";
import "../../define/h-stack";
import "../../define/text";
import "../../define/simple-grid";
import "../../define/list";
import "../../define/book";
import "../../define/group";
import { styleInputs } from "../style-inputs";

type Element = HTMLElement & { updateComplete: Promise<boolean> } & Record<string, unknown>;
type Way = "property" | "styleInputs";

/** Each row: element, property, a value and a second valid value. */
const inputs = [
  ["acme-box", "padding", 2, 4],
  ["acme-h-stack", "gap", 2, 4],
  ["acme-text", "color", "red", "blue"],
  ["acme-simple-grid", "columns", 2, 3],
  ["acme-simple-grid", "minChildWidth", "100px", "200px"],
  ["acme-list", "spacing", 2, 4],
  ["acme-book", "width", "200px", "240px"],
  ["acme-group", "orientation", "vertical", "horizontal"],
] as const;
const cases = inputs.flatMap(([tag, property, value, other]) =>
  (tag === "acme-box" || tag === "acme-h-stack" ? (["property", "styleInputs"] as const) : (["property"] as const)).map((way: Way) => [tag, property, way, value, other] as const),
);

afterEach(() => {
  document.body.replaceChildren();
});

function mount(tag: string, property: string, way: Way) {
  const root = document.createElement("div");
  document.body.append(root);
  const name = unsafeStatic(tag);
  const show = async (value: unknown) => {
    render(way === "property" ? html`<${name} ${unsafeStatic("." + property)}=${value}></${name}>` : html`<${name} ${styleInputs({ [property]: value })}></${name}>`, root);
    const element = root.querySelector(tag) as Element;
    for (let turn = 0; turn < 3; turn++) {
      await element.updateComplete;
    }
    return element;
  };
  return show;
}

describe("equal values given again", () => {
  test.each(cases)("%s %s through %s updates only for new content", async (tag, property, way, value, other) => {
    const forms = {
      scalar: () => value,
      object: () => ({ compact: value, expanded: other }),
      array: () => [value, null, other],
    };
    const renders = spyOn(customElements.get(tag)!.prototype as unknown as { render(): unknown }, "render");
    try {
      const counts: Record<string, number> = {};
      for (const [form, make] of Object.entries(forms)) {
        const show = mount(tag, property, way);
        const element = await show(make());
        renders.mockClear();
        await show(make());
        // The React wrapper sets a property at each render, so an equal scalar must pass the setter too.
        element[property] = make();
        await element.updateComplete;
        counts[form] = renders.mock.calls.length;
      }
      expect(counts).toEqual({ scalar: 0, object: 0, array: 0 });
    } finally {
      renders.mockRestore();
    }
  });

  test.each(cases)("%s %s through %s takes a caller's change to its own object", async (tag, property, way, value, other) => {
    const show = mount(tag, property, way);
    const authored: { compact: unknown } = { compact: value };
    const element = await show(authored);
    const renders = spyOn(customElements.get(tag)!.prototype as unknown as { render(): unknown }, "render");
    try {
      authored.compact = other;
      await show(authored);
      expect(element[property]).toEqual({ compact: other });
      expect(renders).toHaveBeenCalled();
    } finally {
      renders.mockRestore();
    }
  });

  test.each(["acme-box", "acme-h-stack"])("%s gets the values of styleInputs again after another write", async (tag) => {
    const show = mount(tag, "padding", "styleInputs");
    const element = await show({ compact: 2 });
    element.padding = 8;
    await show({ compact: 2 });
    expect(element.padding).toEqual({ compact: 2 });
  });
});
