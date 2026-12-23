import { expect, test } from "bun:test";
import "../../../define/tree-view";
import "../../../define/tree-item";
import { memberRenders } from "../../../shared/__tests__/member-renders";

test("Tree View keeps expansion independent from its single selected value", () => {
  const tree = document.createElement("acme-tree-view");
  tree.items = [{ id: "a", label: "A", children: [{ id: "b", label: "B" }] }];
  expect(tree.selection).toBe("single");
  expect(tree.value).toBeUndefined();
  tree.expand("a");
  expect(tree.expanded).toEqual(["a"]);
  tree.value = "b";
  tree.collapse("a");
  expect(tree.value).toBe("b");
  expect(tree.expanded).toEqual([]);
  tree.value = undefined;
  expect(tree.value).toBeUndefined();
  expect(() => {
    tree.items = [
      { id: "a", label: "A" },
      { id: "a", label: "Again" },
    ];
  }).toThrow();
});

test("a change in a tree of 40 renders only the Tree Items whose label changes", async () => {
  const nodes = Array.from({ length: 40 }, (_, index) => ({ id: `n${index}`, label: `Node ${index}` }));
  const tree = document.createElement("acme-tree-view");
  const item = (id: string) => Object.assign(document.createElement("acme-tree-item"), { value: id });
  tree.items = nodes;
  tree.append(...nodes.map((node) => item(node.id)));
  document.body.append(tree);
  const members = () => [...tree.querySelectorAll("acme-tree-item")];
  try {
    expect(await memberRenders("acme-tree-item", members, () => (tree.value = "n7"))).toBeLessThanOrEqual(4);
    expect(
      await memberRenders("acme-tree-item", members, () => {
        tree.items = [...nodes, { id: "added", label: "Added" }];
        tree.append(item("added"));
      }),
    ).toBeLessThanOrEqual(4);
    expect(members().at(-1)!.shadowRoot!.textContent).toContain("Added");
  } finally {
    tree.remove();
  }
});
