import type { ReactiveController, ReactiveElement } from "lit";
import { nativeValidation } from "./native-form-element";
import { composedOrder } from "./composed-tree";
import { isReachable, RovingTabindex } from "./roving-tabindex";
import { delegateToolbarKey } from "./keyboard-delegation";
import type { SelectionMember } from "./selection-member";

type Peer = Readonly<{
  host: ReactiveElement;
  member: SelectionMember;
  name(): string;
  form(): HTMLFormElement | null;
  checked(): boolean;
  setChecked(value: boolean): void;
  required(): boolean;
  grouped(): boolean;
  sync(): void;
}>;
type Key = Readonly<{ root: Node; form: HTMLFormElement | null; name: string }>;
/** What one pass finds out about all radios of one name. */
type Findings = Readonly<{ required: boolean; checked: boolean; entry?: RadioPeers }>;
const scopes = new WeakMap<Node, Set<RadioPeers>>();
const arrows = new Set(["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"]);
/** Coordinates standalone house radios by native tree, form and name scope. */
export class RadioPeers implements ReactiveController {
  readonly host: ReactiveElement;
  private key?: Key;
  private findings?: Findings;
  private updating = false;
  private resize?: ResizeObserver;
  private readonly constraint: HTMLInputElement;
  private readonly navigation: RovingTabindex;
  constructor(private peer: Peer) {
    this.host = peer.host;
    this.constraint = peer.host.ownerDocument.createElement("input");
    this.constraint.type = "radio";
    this.constraint.name = "group";
    this.navigation = new RovingTabindex(peer.host, {
      items: () => this.visible().map((item) => item.peer.member.target()),
      current: () => 0,
      orientation: "both",
      wrap: true,
      rtl: () => peer.host.ownerDocument.defaultView!.getComputedStyle(peer.host).direction === "rtl",
      onMove: (target) => target.click(),
    });
    peer.host.addController(this);
  }
  private list(key = this.key): RadioPeers[] {
    if (!key || !key.name) {
      return [this];
    }
    return composedOrder([...(scopes.get(key.root) ?? [])].filter((item) => item.host.isConnected && !item.peer.grouped() && item.peer.name() === key.name && item.peer.form() === key.form));
  }
  private visible(items = this.list()) {
    return items.filter((item) => !item.peer.member.disabled() && isReachable(item.peer.member.target()));
  }
  private inspect(items: RadioPeers[]): Findings {
    const visible = this.visible(items);
    let entry: RadioPeers | undefined = visible.find((item) => item.peer.checked()) ?? visible[0];
    if (!entry) {
      // Before the first render no radio is visible, so the first enabled one is the tab entry.
      const enabled = items.filter((item) => !item.peer.member.disabled());
      entry = enabled.every((item) => !item.peer.member.target().isConnected) ? enabled[0] : undefined;
    }
    return { required: items.some((item) => item.peer.required()), checked: items.some((item) => item.peer.checked()), entry };
  }
  /** Informs only the radios for which a value changed. */
  private inform(items: RadioPeers[]) {
    const next = this.inspect(items);
    for (const item of items) {
      const last = item.findings;
      item.findings = next;
      if (!last || last.required !== next.required || last.checked !== next.checked || (last.entry === item) !== (next.entry === item)) {
        item.peer.sync();
      }
    }
  }
  /** The values of the last pass. A radio outside every pass stands alone. */
  private get current(): Findings {
    return this.findings ?? this.inspect([this]);
  }
  /** Takes this radio out of its set. Its cleared values make the next join inform it again, also when a move leaves and joins in one step. */
  private leave() {
    const key = this.key;
    if (!key) {
      return;
    }
    scopes.get(key.root)?.delete(this);
    this.key = undefined;
    this.findings = undefined;
    if (key.name) {
      this.inform(this.list(key));
    }
  }
  reconcile = () => {
    if (this.updating) {
      return;
    }
    this.updating = true;
    try {
      const key: Key | undefined = this.host.isConnected && !this.peer.grouped() ? { root: this.host.getRootNode(), form: this.peer.form(), name: this.peer.name() } : undefined;
      if (key?.root !== this.key?.root || key?.form !== this.key?.form || key?.name !== this.key?.name) {
        this.leave();
      }
      if (!key) {
        return;
      }
      this.key = key;
      let entries = scopes.get(key.root);
      if (!entries) {
        entries = new Set();
        scopes.set(key.root, entries);
      }
      entries.add(this);
      const current = this.list();
      if (this.peer.checked()) {
        for (const item of current) {
          if (item !== this && item.peer.checked()) {
            item.peer.setChecked(false);
          }
        }
      }
      this.inform(current);
    } finally {
      this.updating = false;
    }
  };
  get required() {
    return this.current.required;
  }
  validation() {
    const { required, checked } = this.current;
    this.constraint.required = required;
    this.constraint.checked = checked;
    return nativeValidation(this.constraint);
  }
  tabIndex(): 0 | -1 {
    return this.current.entry === this ? 0 : -1;
  }
  private keydown = (event: KeyboardEvent) => {
    if (event.defaultPrevented || this.peer.grouped() || !arrows.has(event.key)) {
      return;
    }
    const origin = event.composedPath()[0];
    if (origin !== this.peer.member.target() && origin !== this.peer.host) {
      return;
    }
    if (delegateToolbarKey(event, this.peer.host)) {
      return;
    }
    const items = this.visible();
    this.navigation.handleKey(event, items.indexOf(this));
    event.preventDefault();
    event.stopPropagation();
  };
  hostConnected() {
    this.peer.host.addEventListener("keydown", this.keydown);
    this.resize = new ResizeObserver(this.reconcile);
    this.resize.observe(this.peer.host);
    this.reconcile();
  }
  hostUpdated() {
    // The first render gives the radio its box, which can change the tab entry.
    if (this.key) {
      this.inform(this.list());
    }
  }
  hostDisconnected() {
    this.leave();
    this.resize?.disconnect();
    this.resize = undefined;
    this.peer.host.removeEventListener("keydown", this.keydown);
  }
}
