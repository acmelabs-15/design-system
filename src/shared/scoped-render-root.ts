import type { RenderOptions } from "lit";

// The browser types declare the registry on every element, but older browsers do not have it. Each `in` check therefore
// tests a plain object: the types would otherwise rule the fallback out.
type RegistryNode = Node & { customElementRegistry?: CustomElementRegistry | null; customElements?: CustomElementRegistry };
type PolyfilledRoot = RegistryNode & Pick<Document, "createElement" | "importNode">;

const scopedRegistries = new WeakMap<HTMLElement, CustomElementRegistry>();

/**
 * Remember the registry that creates a component, if it is a scoped one. This runs in the constructor, because later the registry of
 * an element says less: after a move, an element of the page can have the registry of any window that it was in.
 */
export function rememberScopedRegistry(host: HTMLElement): void {
  const registry = (host as RegistryNode).customElementRegistry;
  if (registry && registry !== customElements) {
    scopedRegistries.set(host, registry);
  }
}

/**
 * The root that creates the parts of a host in a browser without the native registries, when the polyfill gave it a scoped one. A root
 * that was made in another window lacks the methods of the polyfill.
 */
function polyfilledRoot(host: HTMLElement): PolyfilledRoot | undefined {
  const root = (host.shadowRoot ?? host.getRootNode()) as PolyfilledRoot;
  return root.customElements && "importNode" in root ? root : undefined;
}

/**
 * Copy a node for a host, so that the custom elements in it work. A scoped registry works in every document. The registry of the page
 * works in the document of the page only. So the page makes the copy, also for a host in another window.
 */
export function importForHost<T extends Node>(host: HTMLElement, node: T, deep: boolean): T {
  if (!("customElementRegistry" in (host as object))) {
    return (polyfilledRoot(host) ?? document).importNode(node, deep);
  }
  const scoped = scopedRegistries.get(host);
  return (scoped ? host.ownerDocument : document).importNode(node, { customElementRegistry: scoped ?? customElements, selfOnly: !deep });
}

/** Keep owned rendering in the registry of the host, in every window. */
export function scopedRenderRoot(host: HTMLElement, options: ShadowRootInit): { root: ShadowRoot; creationScope: NonNullable<RenderOptions["creationScope"]> } {
  const native = "customElementRegistry" in (host as object);
  // In the document of another window, the browser refuses the registry of the page.
  const pageRegistry = host.ownerDocument === document ? customElements : undefined;
  const registry = native ? (scopedRegistries.get(host) ?? pageRegistry) : (host.getRootNode() as RegistryNode).customElements;
  const root = host.shadowRoot ?? host.attachShadow({ ...options, ...(registry ? (native ? { customElementRegistry: registry } : { customElements: registry }) : {}) });
  return { root, creationScope: { importNode: (node, deep = false) => importForHost(host, node, deep) } };
}

/** Create owned custom content in the same registry as the component. */
export function createScopedElement<K extends keyof HTMLElementTagNameMap>(host: HTMLElement, name: K): HTMLElementTagNameMap[K] {
  if ("customElementRegistry" in (host as object)) {
    return importForHost(host, document.createElement("template").content.ownerDocument.createElement(name), false);
  }
  return (polyfilledRoot(host) ?? document).createElement(name);
}
