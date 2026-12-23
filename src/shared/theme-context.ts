import { ContextEvent, ContextProvider, ContextRoot, createContext } from "@lit/context";
import { batch, createAtom, type ReadonlyAtom } from "@tanstack/lit-store";
import type { ReactiveController, ReactiveControllerHost } from "lit";
import { attributeOf, elementsIn, isElement, parentOf } from "./composed-tree";
import { acquireSystemAppearance, type SystemAppearanceBinding } from "./system-appearance";
import { createThemeScope, type EffectiveThemeScope, type ResolvedAppearance, type ThemeScope } from "./theme-scope";

export type ThemeSource = ReadonlyAtom<EffectiveThemeScope>;
type Host = HTMLElement & ReactiveControllerHost;
const themeContext = createContext<ThemeSource>(Symbol("acme-theme-source"));
const documents = new WeakMap<Document, ThemeDocument>();
/** The bindings of an element. A Theme finds the components inside it with them. */
const bindingsOf = new WeakMap<Element, Set<ThemeBinding>>();
/** The bindings that follow a source. A Theme that leaves tells only them. */
const followersOf = new WeakMap<ThemeSource, Set<ThemeBinding>>();
/** Elements that provide a Theme. The components inside one do not depend on a Theme farther out. */
const themes = new WeakSet<Element>();
/** Closed shadow roots around a component. Their hosts do not reveal them. */
const closedRoots = new WeakMap<Element, ShadowRoot>();

const isShadowRoot = (node: Node): node is ShadowRoot => node.nodeType === 11 && "host" in node;
/** An SVG element can have the name slot too, but it receives no content. */
const isSlot = (node: Node): node is HTMLSlotElement => (node as Element).localName === "slot" && (node as Element).namespaceURI === "http://www.w3.org/1999/xhtml";
/** The slots of a subtree, with its first node. */
const slotsIn = (node: Node): HTMLSlotElement[] => (isElement(node) ? [node, ...elementsIn(node, "slot")].filter(isSlot) : []);

/** The shadow roots around a node, from the nearest one outwards. */
function shadowRootsAround(node: Node): ShadowRoot[] {
  const roots: ShadowRoot[] = [];
  for (let root = node.getRootNode(); isShadowRoot(root); root = root.host.getRootNode()) {
    roots.push(root);
  }
  return roots;
}

function revealClosedRoots(node: Node): void {
  for (const root of shadowRootsAround(node)) {
    if (root.mode === "closed") {
      closedRoots.set(root.host, root);
    }
  }
}

function register<Key extends object>(map: WeakMap<Key, Set<ThemeBinding>>, key: Key, binding: ThemeBinding): void {
  const bindings = map.get(key);
  if (bindings) {
    bindings.add(binding);
  } else {
    map.set(key, new Set([binding]));
  }
}

/** Asks for the nearest Theme around an element. It keeps no subscription, because a Theme reports its own arrival and departure. */
function nearestSource(target: Element): ThemeSource | undefined {
  let nearest: ThemeSource | undefined;
  target.dispatchEvent(
    new ContextEvent(
      themeContext,
      target,
      (source) => {
        nearest = source;
      },
      false,
    ),
  );
  return nearest;
}

/**
 * Visits the components that depend on the Theme around an element: on the element itself, below it, in the shadow roots
 * inside it and in the content of its slots. The components inside a nearer Theme do not.
 */
function visitInside(start: Element, nested: boolean, visit: (binding: ThemeBinding) => void): void {
  let nearer: Element | undefined;
  for (const element of [start, ...elementsIn(start)]) {
    if (nearer?.contains(element)) {
      continue;
    }
    for (const binding of bindingsOf.get(element) ?? []) {
      visit(binding);
    }
    if (themes.has(element)) {
      nearer = element;
      continue;
    }
    for (const child of (element.shadowRoot ?? closedRoots.get(element))?.children ?? []) {
      visitInside(child, true, visit);
    }
    // The content of a slot in a nested shadow root is a child of that host, so this walk meets it anyway.
    if (!nested && isSlot(element)) {
      for (const child of element.assignedElements()) {
        visitInside(child, false, visit);
      }
    }
  }
}

/** What the components of one document share. A component looks up its Theme again only when its answer can change. */
class ThemeDocument {
  readonly system: SystemAppearanceBinding;
  /** Bindings with a planned lookup. */
  readonly pending = new Set<ThemeBinding>();
  private readonly contextRoot = new ContextRoot();
  /** Shadow roots with a Theme in them, or in a shadow root inside them. Their slots decide which content a Theme surrounds. */
  private readonly roots = new Map<ShadowRoot, { themes: Set<Element>; stop(): void }>();
  /** Elements that can have another slot, or whose slot can have another place. */
  private readonly moved = new Set<Element>();
  private bindings = 0;
  private queued = false;
  constructor(private readonly document: Document) {
    this.system = acquireSystemAppearance(document);
    // It serves every context: a part that is defined before its owner asks again when the owner arrives.
    this.contextRoot.attach(document.documentElement);
  }
  enter(): void {
    this.bindings++;
  }
  leave(): void {
    if (--this.bindings) {
      return;
    }
    this.contextRoot.detach(this.document.documentElement);
    this.system.release();
    documents.delete(this.document);
  }
  /** Plans a new lookup. All lookups of one change run together. */
  schedule = (binding: ThemeBinding): void => {
    this.pending.add(binding);
    this.queue();
  };
  /** A Theme arrives: the components inside it can have a nearer Theme now. The result reports its departure. */
  arrive(theme: Element, source: ThemeSource): () => void {
    const roots = shadowRootsAround(theme);
    for (const root of roots) {
      this.watch(root).add(theme);
    }
    visitInside(theme, false, (binding) => {
      // The arrival of a Theme cannot change the answer to its own lookup.
      if (binding.target !== theme) {
        this.schedule(binding);
      }
    });
    themes.add(theme);
    // A Theme answers before it is connected. Whoever asked earlier in this step can have another place by now.
    for (const binding of followersOf.get(source) ?? []) {
      this.schedule(binding);
    }
    return () => {
      themes.delete(theme);
      for (const root of roots) {
        this.unwatch(root, theme);
      }
      // The Theme resets its own scope after this step. The components that stay look again now, so none of them takes that scope.
      // The content of a Theme that only moves looks again by itself. A plain opener has no callback for that.
      batch(() => {
        for (const binding of [...(followersOf.get(source) ?? [])]) {
          if (theme.isConnected && !binding.isOpener) {
            this.schedule(binding);
          } else if (binding.target.isConnected) {
            binding.refresh();
          }
        }
      });
    };
  }
  private queue(): void {
    if (this.queued) {
      return;
    }
    this.queued = true;
    queueMicrotask(() => {
      this.queued = false;
      const moved = [...this.moved].filter((element) => element.isConnected);
      this.moved.clear();
      for (const element of moved) {
        const nearest = nearestSource(element);
        visitInside(element, false, (binding) => {
          if (binding.misses(nearest)) {
            this.pending.add(binding);
          }
        });
      }
      const bindings = [...this.pending];
      this.pending.clear();
      batch(() => {
        for (const binding of bindings) {
          binding.refresh();
        }
      });
    });
  }
  private lookAgain(elements: Iterable<Element>): void {
    for (const element of elements) {
      this.moved.add(element);
      this.queue();
    }
  }
  /**
   * Follows the slots of a shadow root. Every change of a slot, of its name and of the slot that an element asks for leaves
   * a record, also when a later change in the same step goes back. A component that arrived in between has a wrong answer then.
   */
  private watch(root: ShadowRoot): Set<Element> {
    const watched = this.roots.get(root);
    if (watched) {
      return watched.themes;
    }
    const { host } = root;
    const manual = root.slotAssignment === "manual";
    const Observer = this.document.defaultView?.MutationObserver;
    const observer =
      Observer &&
      new Observer((records) => {
        const names = new Set<string>();
        for (const { type, target, attributeName, oldValue, addedNodes, removedNodes } of records) {
          if (type === "childList") {
            for (const slot of [...addedNodes, ...removedNodes].flatMap(slotsIn)) {
              names.add(slot.name);
            }
          } else if (attributeName === "slot") {
            if (target.parentNode === host) {
              this.lookAgain([target as Element]);
            }
          } else if (isSlot(target)) {
            names.add(oldValue ?? "").add(target.name);
          }
        }
        if (names.size) {
          this.lookAgain([...host.children].filter((child) => manual || names.has(attributeOf(child, "slot") ?? "")));
        }
      });
    observer?.observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ["name"], attributeOldValue: true });
    observer?.observe(host, { subtree: true, attributes: true, attributeFilter: ["slot"] });
    // A manual assignment leaves no record, only this event.
    const assigned = (): void => this.lookAgain(host.children);
    if (manual) {
      root.addEventListener("slotchange", assigned, true);
    }
    const themesInside = new Set<Element>();
    this.roots.set(root, {
      themes: themesInside,
      stop: () => {
        observer?.disconnect();
        root.removeEventListener("slotchange", assigned, true);
      },
    });
    return themesInside;
  }
  private unwatch(root: ShadowRoot, theme: Element): void {
    const watched = this.roots.get(root);
    if (watched?.themes.delete(theme) && !watched.themes.size) {
      watched.stop();
      this.roots.delete(root);
    }
  }
}

/** Reports when a plain opener or an element around it leaves its place. Plain elements have no callbacks of their own. */
class OpenerPath {
  private observer?: MutationObserver;
  private path = new Set<Node>();
  constructor(
    private readonly opener: HTMLElement,
    private readonly changed: () => void,
  ) {}
  follow(): void {
    this.stop();
    const Observer = this.opener.ownerDocument.defaultView?.MutationObserver;
    if (!Observer) {
      return;
    }
    this.observer = new Observer((records) => {
      if (records.some((record) => [...record.addedNodes, ...record.removedNodes].some((node) => this.path.has(node)))) {
        this.changed();
      }
    });
    revealClosedRoots(this.opener);
    let node: Node | null = this.opener;
    while (node) {
      const parent = parentOf(node);
      this.path.add(node);
      if (!parent) {
        this.observer.observe(node, { childList: true, subtree: true });
      }
      node = parent ?? (isShadowRoot(node) ? node.host : null);
    }
  }
  stop(): void {
    this.observer?.disconnect();
    this.observer = undefined;
    this.path.clear();
  }
}

class ThemeBinding {
  readonly scope: ThemeScope;
  readonly parentSource: ReadonlyAtom<ThemeSource | undefined>;
  private readonly nearest = createAtom<{ source?: ThemeSource }>({});
  private readonly path?: OpenerPath;
  private document?: ThemeDocument;
  private active = false;
  private suppliedSource?: ThemeSource;
  /** The source in `nearest`. A lookup inside a subscriber must not read the atom, because the store follows such a read. */
  private followed?: ThemeSource;
  private parent?: ThemeSource;
  /** An opener takes the scope from here while it is in the document. */
  private reading?: { unsubscribe(): void };
  constructor(
    readonly target: HTMLElement,
    readonly isOpener = false,
  ) {
    const initial: ResolvedAppearance = target.ownerDocument.defaultView?.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    this.scope = createThemeScope({ systemAppearance: createAtom<ResolvedAppearance>(initial) });
    this.parentSource = createAtom(() => this.nearest.get().source);
    if (isOpener) {
      this.path = new OpenerPath(target, () => this.document?.schedule(this));
    }
  }
  setSource(source: ThemeSource | undefined): void {
    if (source === this.suppliedSource) {
      return;
    }
    this.suppliedSource = source;
    this.refresh();
  }
  connect(): void {
    this.active = true;
    register(bindingsOf, this.target, this);
    revealClosedRoots(this.target);
    this.refresh();
  }
  /** Whether a new lookup is necessary, when the given Theme is the nearest one now. */
  misses(nearest: ThemeSource | undefined): boolean {
    return !this.suppliedSource && this.followed !== nearest;
  }
  /** Reports the element as a Theme for the components inside it, while it is connected. */
  provide(): (() => void) | undefined {
    return this.document?.arrive(this.target, this.scope.effective);
  }
  refresh = (): void => {
    if (!this.active) {
      return;
    }
    if (this.isOpener && !this.target.isConnected) {
      this.disconnect();
      return;
    }
    batch(() => {
      this.enterDocument();
      // This lookup sees every change up to now, so an earlier plan is done with it.
      this.document?.pending.delete(this);
      // A supplied complete scope is a new root boundary, not an omitted inherited setting.
      this.follow(this.suppliedSource || !this.target.isConnected ? undefined : nearestSource(this.target));
      this.inherit(this.suppliedSource ?? this.followed);
    });
    this.path?.follow();
  };
  disconnect(): void {
    if (!this.active) {
      return;
    }
    this.active = false;
    this.path?.stop();
    bindingsOf.get(this.target)?.delete(this);
    const appearance = this.document?.system.appearance.get() ?? this.scope.effective.get().resolvedAppearance;
    batch(() => {
      this.follow(undefined);
      if (this.isOpener) {
        // The overlay keeps the last scope while it closes.
        this.reading?.unsubscribe();
      } else {
        this.inherit(undefined);
      }
      this.scope.setSystemAppearance(createAtom<ResolvedAppearance>(appearance));
    });
    this.document?.leave();
    this.document = undefined;
  }
  private enterDocument(): void {
    const { ownerDocument } = this.target;
    let document = documents.get(ownerDocument);
    if (!document) {
      document = new ThemeDocument(ownerDocument);
      documents.set(ownerDocument, document);
    }
    if (document !== this.document) {
      this.document?.leave();
      this.document = document;
      document.enter();
      this.scope.setSystemAppearance(document.system.appearance);
    }
  }
  private follow(source: ThemeSource | undefined): void {
    if (source === this.followed) {
      return;
    }
    if (this.followed) {
      followersOf.get(this.followed)?.delete(this);
    }
    if (source) {
      register(followersOf, source, this);
    }
    this.followed = source;
    this.nearest.set({ source });
  }
  private inherit(parent: ThemeSource | undefined): void {
    if (!this.isOpener) {
      if (parent !== this.parent) {
        this.parent = parent;
        this.scope.setParent(parent);
      }
      return;
    }
    // An opener takes read-only snapshots, and none while it is out of the document. Its overlay then keeps the last scope,
    // also when the Theme changes or leaves in the same step. Each lookup reads anew, so an opener that returns goes on.
    const take = (scope: EffectiveThemeScope): void => this.scope.setParent(createAtom(() => scope));
    this.reading?.unsubscribe();
    this.reading = parent?.subscribe((scope) => {
      if (this.target.isConnected) {
        take(scope);
      }
    });
    if (parent) {
      take(parent.get());
    } else {
      this.scope.setParent(undefined);
    }
  }
}

export type ThemeContextBinding = Readonly<{ scope: ThemeScope; parentSource: ReadonlyAtom<ThemeSource | undefined>; refresh(): void; release(): void }>;

/** Follows a connected opener until release or detachment, then retains its final resolved scope. */
export function bindThemeContext(opener: HTMLElement): ThemeContextBinding {
  if (!opener.isConnected) {
    throw new TypeError("Theme opener must be connected");
  }
  const binding = new ThemeBinding(opener, true);
  binding.connect();
  return Object.freeze({ scope: binding.scope, parentSource: binding.parentSource, refresh: binding.refresh, release: () => binding.disconnect() });
}

/** Connects one host's canonical theme model to nearest-provider discovery. */
export class ThemeContextController implements ReactiveController {
  readonly scope: ThemeScope;
  readonly parentSource: ReadonlyAtom<ThemeSource | undefined>;
  private readonly binding: ThemeBinding;
  private provider?: ContextProvider<typeof themeContext>;
  private leave?: () => void;
  constructor(
    private readonly host: Host,
    options: Readonly<{ provide?: boolean }> = {},
  ) {
    this.binding = new ThemeBinding(host);
    this.scope = this.binding.scope;
    this.parentSource = this.binding.parentSource;
    host.addController(this);
    if (options.provide) {
      this.provide();
    }
  }
  provide(): void {
    if (this.provider) {
      return;
    }
    this.provider = new ContextProvider(this.host, { context: themeContext, initialValue: this.scope.effective });
    this.leave = this.binding.provide();
  }
  /** Supplies a complete scope for an owned surface; undefined resumes DOM inheritance. */
  setSource(source: ThemeSource | undefined): void {
    this.binding.setSource(source);
    this.host.requestUpdate();
  }
  hostConnected(): void {
    this.binding.connect();
    if (this.provider) {
      this.leave = this.binding.provide();
    }
  }
  hostDisconnected(): void {
    this.leave?.();
    this.leave = undefined;
    this.binding.disconnect();
  }
  adopted(): void {
    this.binding.refresh();
  }
  refresh(): void {
    this.binding.refresh();
  }
}
