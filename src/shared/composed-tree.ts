/** Tests ownership through slots and shadow roots, including top-layer descendants. */
export function composedParent(node: Node): Node | null {
  return (node.nodeType === 1 ? (node as Element).assignedSlot : null) ?? node.parentNode ?? (node.nodeType === 11 && "host" in node ? (node as ShadowRoot).host : null);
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
