import type { RenderOptions } from "lit";

// The browser types declare the registry on every element, but older browsers do not have it. Each `in` check therefore
// tests a plain object: the types would otherwise rule the fallback out.
type RegistryNode = Node & { customElementRegistry?: CustomElementRegistry | null; customElements?: CustomElementRegistry };
type PolyfilledRoot = ShadowRoot & { importNode?: (node: Node, deep?: boolean) => Node };

/**
 * Copy a node with the definitions of its owner. A scoped registry works in every document. The registry of the page works in the
 * document of the page only, so the page also creates the parts of a component that stands in another window.
 */
export function importForOwner<T extends Node>(owner: HTMLElement | ShadowRoot, node: T, deep: boolean): T {
  if (!("customElementRegistry" in (owner as object))) {
    return document.importNode(node, deep);
  }
  const registry = (owner as RegistryNode).customElementRegistry;
  // A moved element keeps the registry of the page in some browsers and takes the one of its new window in others.
  const scoped = registry && registry !== customElements && registry !== owner.ownerDocument.defaultView?.customElements;
  return scoped ? owner.ownerDocument.importNode(node, { customElementRegistry: registry, selfOnly: !deep }) : document.importNode(node, { customElementRegistry: customElements, selfOnly: !deep });
}

/** Keep owned rendering in the host's registry and current document. */
export function scopedRenderRoot(host: HTMLElement, options: ShadowRootInit): { root: ShadowRoot; creationScope: NonNullable<RenderOptions["creationScope"]> } {
  const native = "customElementRegistry" in (host as object);
  const registry = native ? (host as RegistryNode).customElementRegistry : (host.getRootNode() as RegistryNode).customElements;
  // The browser refuses the registry of the page in the document of another window.
  const accepted = registry && (registry !== customElements || host.ownerDocument === document);
  const root = host.shadowRoot ?? host.attachShadow({ ...options, ...(accepted ? (native ? { customElementRegistry: registry } : { customElements: registry }) : {}) });
  const polyfilled = root as PolyfilledRoot;
  const creationScope: NonNullable<RenderOptions["creationScope"]> = {
    importNode(node, deep = false) {
      if (!native && polyfilled.importNode) {
        return polyfilled.importNode(node, deep);
      }
      return importForOwner(root, node, deep);
    },
  };
  return { root, creationScope };
}

/** Create owned custom content in the same registry as the component. */
export function createScopedElement<K extends keyof HTMLElementTagNameMap>(host: HTMLElement, name: K): HTMLElementTagNameMap[K] {
  if ("customElementRegistry" in (host as object)) {
    return importForOwner(host, document.createElement("template").content.ownerDocument.createElement(name), false);
  }
  const scope = (host.shadowRoot ?? host.getRootNode()) as RegistryNode & { createElement?: (name: K) => HTMLElementTagNameMap[K] };
  if (scope.customElements && scope.createElement) {
    return scope.createElement(name);
  }
  return document.createElement(name);
}
