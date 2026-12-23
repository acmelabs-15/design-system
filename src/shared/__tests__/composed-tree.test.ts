import { afterEach, expect, test } from "bun:test";
import { changedInside, composedContains, composedOrder } from "../composed-tree";
import { hideBehind } from "./form-names";

afterEach(() => document.body.replaceChildren());
/** The unit DOM has no `assignedSlot`; the browser fixture of Radio covers the native one. */
function assign(element: Element, slot: Element) {
  Object.defineProperty(element, "assignedSlot", { value: slot });
}

test("members come in the order of their slots and nested shadow roots", () => {
  const outer = document.createElement("section");
  const outerRoot = outer.attachShadow({ mode: "open" });
  outerRoot.innerHTML = "<div></div><slot name='first'></slot><p></p><slot></slot>";
  const [nested, first, own, rest] = outerRoot.children;
  const nestedRoot = nested.attachShadow({ mode: "open" });
  nestedRoot.innerHTML = "<i></i>";
  outer.innerHTML = "<b id='late'><u></u></b><b id='early'></b>";
  const [late, early] = outer.children;
  assign(late, rest);
  assign(early, first);
  const after = document.createElement("hr");
  document.body.append(outer, after);

  const members = { after, inLate: late.firstElementChild!, late, own, early, inNested: nestedRoot.firstElementChild!, outer };
  const ordered = composedOrder(Object.entries(members).map(([name, host]) => ({ name, host })));

  expect(ordered.map((member) => member.name)).toEqual(["outer", "inNested", "early", "own", "late", "inLate", "after"]);
});

test("the order leaves the given collection unchanged and accepts any iterable", () => {
  document.body.innerHTML = "<i></i><b></b>";
  const [first, second] = [...document.body.children].map((host) => ({ host }));
  const members = new Set([second, first]);
  expect(composedOrder(members)).toEqual([first, second]);
  expect([...members]).toEqual([second, first]);
});

test("a form control with the name of a DOM property does not misdirect a walk", () => {
  document.body.innerHTML = "<section><form><input><b></b></form><i></i></section>";
  const form = document.querySelector("form")!,
    [control, inside] = form.children,
    after = document.querySelector("i")!;
  hideBehind(control, form, "parentNode", "assignedSlot");
  expect(composedContains(document.body, inside)).toBe(true);
  expect(composedContains(after, inside)).toBe(false);
  expect(composedOrder([after, inside].map((host) => ({ host }))).map((member) => member.host)).toEqual([inside, after]);
});

test("a change lies inside an element around it, and a changed attribute outside its own element", () => {
  document.body.innerHTML = "<main><section><form><input><b></b></form></section></main>";
  const host = document.querySelector("main")!,
    section = document.querySelector("section")!,
    form = document.querySelector("form")!,
    [control, inside] = form.children;
  hideBehind(control, form, "parentNode");
  const change = (type: MutationRecordType, target: Node) => ({ type, target }) as MutationRecord;
  const inSection = (record: MutationRecord) => changedInside(record, host, (node) => node === section);
  expect(inSection(change("attributes", inside))).toBe(true);
  expect(inSection(change("childList", form))).toBe(true);
  expect(inSection(change("childList", section))).toBe(true);
  expect(inSection(change("attributes", section))).toBe(false);
  expect(inSection(change("childList", host))).toBe(false);
});
