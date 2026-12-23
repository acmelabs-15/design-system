import { ContextEvent, ContextProvider, ContextRoot, createContext } from "@lit/context";
import { batch, createAtom, type ReadonlyAtom } from "@tanstack/lit-store";
import type { ReactiveController, ReactiveControllerHost } from "lit";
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
const isSlot = (node: Node): node is HTMLSlotElement => "assignedElements" in node;
const slotsIn = (parent: ParentNode): HTMLSlotElement[] => [...parent.querySelectorAll("slot")].filter(isSlot);

/** The shadow roots around a node, from the nearest one outwards. */
function shadowRootsAround(node: Node): ShadowRoot[] {
  const roots: ShadowRoot[] = [];
  for (let root = node.getRootNode(); isShadowRoot(root); root = root.host.getRootNode()) {
    roots.push(root);
  }
  return roots;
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
function nearestSource(target: HTMLElement): ThemeSource | undefined {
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
  let node: Element | null = start;
  while (node) {
    for (const binding of bindingsOf.get(node) ?? []) {
      visit(binding);
    }
    let inside: Element | null = null;
    if (!themes.has(node)) {
      const root = node.shadowRoot ?? closedRoots.get(node);
      for (let child = root?.firstElementChild ?? null; child; child = child.nextElementSibling) {
        visitInside(child, true, visit);
      }
      // The content of a slot in a nested shadow root is a child of that host, so this walk meets it anyway.
      if (!nested && isSlot(node)) {
        for (const child of node.assignedElements()) {
          visitInside(child, false, visit);
        }
      }
      inside = node.firstElementChild;
    }
    if (inside) {
      node = inside;
      continue;
    }
    while (node !== start && !node.nextElementSibling) {
      node = node.parentElement!;
    }
    node = node === start ? null : node.nextElementSibling;
  }
}

/** What the components of one document share. A component looks up its Theme again only when its answer can change. */
class ThemeDocument {
  readonly system: SystemAppearanceBinding;
  private readonly contextRoot = new ContextRoot();
  private readonly openers = new Set<ThemeBinding>();
  /** Shadow roots with a Theme in them, or in a shadow root inside them. Their slots decide which content a Theme surrounds. */
  private readonly roots = new Map<ShadowRoot, { themes: Set<Element>; stop(): void }>();
  /** Elements that entered or left a slot, or whose slot moved. */
  private readonly moved = new Set<Element>();
  /** Bindings with a planned lookup. */
  readonly pending = new Set<ThemeBinding>();
  private bindings = 0;
  private queued = false;
  constructor(private readonly document: Document) {
    this.system = acquireSystemAppearance(document);
    // It serves every context: a part that is defined before its owner asks again when the owner arrives.
    this.contextRoot.attach(document.documentElement);
  }
  enter(binding: ThemeBinding): void {
    this.bindings++;
    if (binding.isOpener) {
      this.openers.add(binding);
    }
  }
  leave(binding: ThemeBinding): void {
    this.openers.delete(binding);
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
    visitInside(theme, false, this.schedule);
    themes.add(theme);
    return () => {
      // An opener that leaves together with its Theme keeps its last scope. The Theme resets its own scope after this step.
      for (const opener of this.openers) {
        if (!opener.target.isConnected) {
          opener.refresh();
        }
      }
      themes.delete(theme);
      for (const root of roots) {
        this.unwatch(root, theme);
      }
      for (const binding of followersOf.get(source) ?? []) {
        this.schedule(binding);
      }
    };
  }
  private queue(): void {
    if (this.queued) {
      return;
    }
    this.queued = true;
    queueMicrotask(() => {
      for (const element of this.moved) {
        if (element.isConnected) {
          visitInside(element, false, this.schedule);
        }
      }
      this.moved.clear();
      const bindings = [...this.pending];
      this.pending.clear();
      this.queued = false;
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
  private watch(root: ShadowRoot): Set<Element> {
    const watched = this.roots.get(root);
    if (watched) {
      return watched.themes;
    }
    // What each slot contained at the last look. Only content that enters or leaves a slot can get another Theme.
    const contents = new Map<HTMLSlotElement, readonly Element[]>();
    const look = (slot: HTMLSlotElement): readonly Element[] => {
      const content = slot.assignedElements();
      contents.set(slot, content);
      return content;
    };
    for (const slot of slotsIn(root)) {
      look(slot);
    }
    const redistributed = (event: Event): void => {
      const slot = event.target as HTMLSlotElement;
      const previous = contents.get(slot);
      // The event of a slot in an outer root passes here too. The watch of that root handles it.
      if (!previous) {
        return;
      }
      const content = new Set(look(slot));
      this.lookAgain(previous.filter((element) => !content.has(element)));
      for (const element of previous) {
        content.delete(element);
      }
      this.lookAgain(content);
    };
    const Observer = this.document.defaultView?.MutationObserver;
    const observer =
      Observer &&
      new Observer((records) => {
        const arrived = new Set<HTMLSlotElement>();
        for (const node of records.flatMap((record) => [...record.addedNodes])) {
          if (node.nodeType === 1) {
            for (const slot of [...(isSlot(node) ? [node] : []), ...slotsIn(node as Element)]) {
              arrived.add(slot);
            }
          }
        }
        for (const [slot, content] of records.some((record) => record.removedNodes.length) ? contents : []) {
          if (arrived.has(slot) || slot.getRootNode() !== root) {
            this.lookAgain(content);
            contents.delete(slot);
          }
        }
        for (const slot of arrived) {
          if (slot.getRootNode() === root) {
            this.lookAgain(look(slot));
          }
        }
      });
    observer?.observe(root, { childList: true, subtree: true });
    // The root hears the event before an application can stop it at the slot.
    root.addEventListener("slotchange", redistributed, true);
    const themesInside = new Set<Element>();
    this.roots.set(root, {
      themes: themesInside,
      stop: () => {
        observer?.disconnect();
        root.removeEventListener("slotchange", redistributed, true);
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
    for (let node: Node | null = this.opener; node; node = node.parentNode ?? (isShadowRoot(node) ? node.host : null)) {
      this.path.add(node);
      if (!node.parentNode) {
        this.observer.observe(node, { childList: true, subtree: true });
      }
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
  private followed?: ThemeSource;
  private parent?: ThemeSource;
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
    for (const root of shadowRootsAround(this.target)) {
      if (root.mode === "closed") {
        closedRoots.set(root.host, root);
      }
    }
    this.refresh();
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
    const last = this.scope.effective.get();
    const appearance = this.document?.system.appearance.get() ?? last.resolvedAppearance;
    batch(() => {
      this.follow(undefined);
      // The overlay of an opener keeps the last scope while it closes.
      this.inherit(this.isOpener ? createAtom(() => last) : undefined);
      this.scope.setSystemAppearance(createAtom<ResolvedAppearance>(appearance));
    });
    this.document?.leave(this);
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
      this.document?.leave(this);
      this.document = document;
      document.enter(this);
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
    if (parent !== this.parent) {
      this.parent = parent;
      this.scope.setParent(parent);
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
