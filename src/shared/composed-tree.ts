// A form hides its own properties behind controls with such names. With a control named "parentNode" a walk would go from the
// form to that control and back forever. These reads go past the form.
/** A getter of the DOM itself. Long paths ask for it in each step, so it is looked up once. */
const getter = <Value>(name: "nodeType" | "parentNode") => {
  let read: ((this: Node) => Value) | undefined;
  return (node: Node): Value => (read ??= Object.getOwnPropertyDescriptor(Node.prototype, name)!.get as (this: Node) => Value).call(node);
};
const typeOf = getter<number>("nodeType");
export const parentOf = getter<Node | null>("parentNode");
export const isElement = (node: Node): node is Element => typeOf(node) === 1;
export const attributeOf = (element: Element, name: string): string | null => Element.prototype.getAttribute.call(element, name);
/** The elements below one that match, in document order. */
export const elementsIn = (element: Element, selector = "*"): NodeListOf<Element> => Element.prototype.querySelectorAll.call(element, selector) as NodeListOf<Element>;
/** Tests ownership through slots and shadow roots, including top-layer descendants. */
export function composedParent(node: Node): Node | null {
  let slot = isElement(node) ? node.assignedSlot : null;
  if (slot && slot.localName !== "slot") {
    // A form control named "assignedSlot" hides the slot of its form.
    slot = Reflect.get(Element.prototype, "assignedSlot", node) as HTMLSlotElement | null;
  }
  return slot ?? parentOf(node) ?? (node.nodeType === 11 && "host" in node ? (node as ShadowRoot).host : null);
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
