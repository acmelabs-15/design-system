import { createAtom } from "@tanstack/lit-store";
import type { ReactiveController, ReactiveElement } from "lit";
import { composedOrder } from "./composed-tree";
import { insideMembers, selectionMember, type SelectionMember } from "./selection-member";
import { isReachable, RovingTabindex } from "./roving-tabindex";
import { delegateToolbarKey, registerKeyboardCollection, toolbarKeyboardOwner } from "./keyboard-delegation";

type Options = Readonly<{ members(): readonly SelectionMember[]; value(): string | undefined; disabled(): boolean; loop(): boolean; synchronize(): void }>;
const reaches = (member: SelectionMember) => !member.disabled() && isReachable(member.target());
const arrows = new Set(["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"]);
/** One tab-entry and arrow-key owner for an explicit radio collection. */
export class RadioNavigation implements ReactiveController {
  private readonly stop = createAtom<{ target?: HTMLElement }>({});
  private readonly navigation: RovingTabindex;
  private resize?: ResizeObserver;
  private mutation?: MutationObserver;
  private observed = new Set<HTMLElement>();
  /** The members that the keys reached in the last pass. */
  private reached = new Set<SelectionMember>();
  private release?: () => void;
  constructor(
    private host: ReactiveElement,
    private options: Options,
  ) {
    this.navigation = new RovingTabindex(host, {
      items: () => this.available().map((member) => member.target()),
      current: () => 0,
      orientation: "both",
      wrap: () => options.loop(),
      rtl: () => host.ownerDocument.defaultView!.getComputedStyle(host).direction === "rtl",
      onMove: (target) => target.click(),
    });
    host.addController(this);
  }
  private available(ordered: readonly SelectionMember[] = composedOrder(this.options.members())) {
    return ordered.filter(reaches);
  }
  private entry(members: readonly SelectionMember[]) {
    return members.find((member) => member.value() === this.options.value())?.target() ?? members[0]?.target();
  }
  /** The tab entry. A group pass gives its ordered members. */
  target(ordered?: readonly SelectionMember[]) {
    return this.entry(this.available(ordered));
  }
  /** A group pass gives its ordered members. Every other call orders them itself. */
  synchronize = (ordered?: readonly SelectionMember[]) => {
    if (!this.host.isConnected) {
      return;
    }
    const members = this.options.members();
    const targets = new Set<HTMLElement>([this.host, ...members.map((member) => member.host)]);
    if (this.resize) {
      for (const target of this.observed) {
        if (!targets.has(target)) {
          this.resize.unobserve(target);
        }
      }
      for (const target of targets) {
        if (!this.observed.has(target)) {
          this.resize.observe(target);
        }
      }
      this.observed = targets;
    }
    if (toolbarKeyboardOwner(this.host)) {
      return;
    }
    const enabled = this.options.disabled() ? [] : (ordered ?? composedOrder(members)).filter((member) => !member.disabled()),
      available = this.available(enabled);
    this.reached = new Set(available);
    const target = this.entry(available) ?? this.entry(enabled.filter((member) => !member.host.hidden));
    for (const member of members) {
      const control = member.target();
      const index = control === target ? 0 : -1;
      if (control.tabIndex !== index) {
        control.tabIndex = index;
      }
    }
    if (target !== this.stop.get().target) {
      this.stop.set({ target });
      // A running group pass goes on with the new entry. Every other call starts one.
      if (!ordered) {
        this.options.synchronize();
      }
    }
  };
  /** The content of a member changes its size often. Only a box that appears or disappears can change the tab entry. */
  private resized = (entries: readonly ResizeObserverEntry[]) => {
    const changed = entries.some(({ target }) => {
      const member = target === this.host ? undefined : selectionMember(target);
      return !member || reaches(member) !== this.reached.has(member);
    });
    if (changed) {
      this.synchronize();
    }
  };
  private keydown = (event: KeyboardEvent) => {
    if (event.defaultPrevented || this.options.disabled() || !arrows.has(event.key)) {
      return;
    }
    const origin = event.composedPath()[0];
    const members = this.available();
    const index = members.findIndex((member) => member.target() === origin || member.host === origin);
    if (index < 0) {
      return;
    }
    if (delegateToolbarKey(event, this.host)) {
      return;
    }
    this.navigation.handleKey(event, index);
    event.preventDefault();
    event.stopPropagation();
  };
  hostConnected() {
    this.host.addEventListener("keydown", this.keydown);
    this.resize = new ResizeObserver(this.resized);
    this.resize.observe(this.host);
    this.mutation = new MutationObserver((records) => {
      if (!insideMembers(records, this.host)) {
        this.synchronize();
      }
    });
    this.mutation.observe(this.host, { subtree: true, attributes: true, attributeFilter: ["hidden", "inert", "style", "class", "dir"] });
    this.release = registerKeyboardCollection(this.host, () => this.available().map((member) => member.target()));
    this.synchronize();
  }
  hostUpdated() {
    this.synchronize();
  }
  hostDisconnected() {
    this.host.removeEventListener("keydown", this.keydown);
    this.resize?.disconnect();
    this.resize = undefined;
    this.mutation?.disconnect();
    this.mutation = undefined;
    this.observed.clear();
    this.reached.clear();
    this.release?.();
    this.release = undefined;
    this.stop.set({});
  }
}
