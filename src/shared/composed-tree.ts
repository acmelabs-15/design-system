// A form hides its own properties behind controls with such names. With a control named "parentNode" a walk would go from the
// form to that control and back forever. These reads go past the form.
export const isElement = (node: Node): node is Element => Reflect.get(Node.prototype, "nodeType", node) === 1;
export const attributeOf = (element: Element, name: string): string | null => Element.prototype.getAttribute.call(element, name);
/** The elements below one that match, in document order. */
export const elementsIn = (element: Element, selector = "*"): NodeListOf<Element> => Element.prototype.querySelectorAll.call(element, selector) as NodeListOf<Element>;
let parentNode: ((this: Node) => Node | null) | undefined;
/** Long paths ask for this in each step, so the getter of the DOM is looked up once. */
export function parentOf(node: Node): Node | null {
  parentNode ??= Object.getOwnPropertyDescriptor(Node.prototype, "parentNode")!.get!;
  return parentNode.call(node);
}
/** Tests ownership through slots and shadow roots, including top-layer descendants. */
export function composedParent(node: Node): Node | null {
  const slot = node.nodeType === 1 ? (node as Element).assignedSlot : null;
  // A form control named "assignedSlot" is no slot.
  return (slot?.localName === "slot" ? slot : null) ?? parentOf(node) ?? (node.nodeType === 11 && "host" in node ? (node as ShadowRoot).host : null);
}
/** Whether a change lies inside an element that passes the test, below the host. A changed attribute lies outside its own element. */
export function changedInside(record: MutationRecord, host: Node, test: (node: Node) => boolean): boolean {
  return isInside(record.type === "attributes" ? parentOf(record.target) : record.target, host, test);
}
/** Whether a node or an element around it passes the test, below the host. */
export function isInside(node: Node | null, host: Node, test: (node: Node) => boolean): boolean {
  for (let current = node; current && current !== host; current = parentOf(current)) {
    if (test(current)) {
      return true;
    }
  }
  return false;
}
export function composedContains(parent: Node, node: Node): boolean {
  let current: Node | null = node;
  while (current) {
    if (current === parent) {
      return true;
    }
    current = composedParent(current);
  }
  return false;
}
/** Puts members into document order across slots and shadow roots, with one ancestor path per member.
 * Order again in each pass: slots inside another shadow root change without an event.
 */
export function composedOrder<Member extends Readonly<{ host: Node }>>(members: Iterable<Member>): Member[] {
  const entries = Array.from(members, (member) => {
    const path: Node[] = [];
    for (let node: Node | null = member.host; node; node = composedParent(node)) {
      path.push(node);
    }
    return { member, path: path.reverse() };
  });
  entries.sort(({ path: left }, { path: right }) => {
    let i = 0;
    while (i < left.length && left[i] === right[i]) {
      i++;
    }
    if (!left[i] || !right[i]) {
      return left.length - right.length;
    }
    return left[i].compareDocumentPosition(right[i]) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
  });
  return entries.map((entry) => entry.member);
}
export function deepActiveElement(document: Document): Element | null {
  let element = document.activeElement;
  while (element?.shadowRoot?.activeElement) {
    element = element.shadowRoot.activeElement;
  }
  return element;
}
