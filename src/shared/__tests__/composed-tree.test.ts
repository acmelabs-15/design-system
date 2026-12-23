import { afterEach, expect, test } from "bun:test";
import { composedOrder } from "../composed-tree";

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
