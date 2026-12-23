import { expect, test } from "bun:test";
import { LitElement } from "lit";
import { AcmeBox } from "../../components/box/box";
import { StyleInputController } from "../style-input-controller";
import type { StyleDisplayMode, StyleInputKey } from "../style-input-schema";

class RulesBox extends AcmeBox {
  get rules() {
    return this.styleInputs.rules;
  }
  get inputs() {
    return this.styleInputs;
  }
}
customElements.define("rules-box", RulesBox);

/** Each element records its own grammar checks, so a check in the wrong element is visible. */
class CheckedHost extends LitElement {
  readonly checks: string[] = [];
  readonly inputs = new StyleInputController(this, ["zIndex", "display"], {
    displayModes: ["block"],
    supports: (property, value) => {
      this.checks.push(property + ":" + value);
      return true;
    },
  });
}
customElements.define("rules-checked-host", CheckedHost);

/** Collects every object that the class data holds, through maps, sets and properties. */
function reachable(value: unknown, found = new Set<unknown>()): Set<unknown> {
  if (value === null || (typeof value !== "object" && typeof value !== "function") || found.has(value)) {
    return found;
  }
  found.add(value);
  if (value instanceof Map || value instanceof Set) {
    for (const entry of value.entries()) {
      reachable(entry[0], found);
      reachable(entry[1], found);
    }
  }
  for (const key of Reflect.ownKeys(value)) {
    reachable(Object.getOwnPropertyDescriptor(value, key)?.value, found);
  }
  return found;
}

test("two Boxes use the same rules and keep their own values", () => {
  const first = new RulesBox();
  const second = new RulesBox();
  expect(first.rules).toBeDefined();
  expect(second.rules).toBe(first.rules);
  first.padding = 4;
  expect(second.padding).toBeUndefined();
});

test("a subclass with its own style keys gets its own rules", () => {
  const box = new RulesBox();
  class GapBox extends RulesBox {
    protected static styleKeys: readonly StyleInputKey[] = [...RulesBox.styleKeys, "gap"];
  }
  customElements.define("rules-gap-box", GapBox);
  const gap = new GapBox();
  gap.inputs.set("gap", 4);
  expect(gap.inputs.get("gap")).toBe(4);
  expect(gap.rules).not.toBe(box.rules);
  expect(() => box.inputs.set("gap", 4)).toThrow("Unknown style input: gap");
});

test("a subclass with its own display modes gets its own rules", () => {
  const box = new RulesBox();
  class FlexModeBox extends RulesBox {
    protected static displayModes: readonly StyleDisplayMode[] = ["flex"];
  }
  customElements.define("rules-flex-mode-box", FlexModeBox);
  const flex = new FlexModeBox();
  flex.display = "flex";
  expect(flex.display).toBe("flex");
  expect(flex.rules).not.toBe(box.rules);
  expect(() => {
    box.display = "flex";
  }).toThrow();
});

test("a subclass that makes a style input a Lit property is rejected after its parent class was used", () => {
  expect(new RulesBox().rules).toBeDefined();
  class LitPaddingBox extends RulesBox {
    static properties = { padding: {} };
  }
  customElements.define("rules-lit-padding-box", LitPaddingBox);
  expect(() => new LitPaddingBox()).toThrow("outside Lit property metadata");
  // A failed check leaves nothing behind that a second element could use.
  expect(() => new LitPaddingBox()).toThrow("outside Lit property metadata");
});

test("the rules of a class refer to no element", () => {
  const box = new RulesBox();
  box.padding = 4;
  expect(box.rules).toBeDefined();
  expect([...reachable(box.rules)].filter((value) => value instanceof Node)).toEqual([]);
});

test("each element checks a value with its own grammar check, not with that of the first element", () => {
  const first = new CheckedHost();
  const second = new CheckedHost();
  expect(second.inputs.rules).toBe(first.inputs.rules);
  second.inputs.set("zIndex", 3);
  second.inputs.set("display", "block");
  second.inputs.attributeChanged("z-index", null, "5");
  expect(first.checks).toEqual([]);
  expect(new Set(second.checks)).toEqual(new Set(["z-index:3", "display:block", "z-index:5"]));
});
