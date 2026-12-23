import { ContextConsumer, createContext } from "@lit/context";
import { createAtom, shallow, type ReadonlyAtom } from "@tanstack/lit-store";
import type { ReactiveElement } from "lit";
import { StoreSelector } from "./store-connection";

export type CommandPart = {
  host: ReactiveElement;
  kind: "item" | "group" | "separator";
  value(): string;
  label(): string;
  keywords(): readonly string[];
  disabled(): boolean;
  currentOwner(): CommandOwner | undefined;
  reconnect(): void;
  project?(parts: readonly CommandPart[]): void;
};
export interface CommandOwner {
  state: ReadonlyAtom<{ open: boolean; active?: CommandPart; visible: readonly CommandPart[] }>;
  register(part: CommandPart): () => void;
  highlight(part: CommandPart): void;
  canSelect(part: CommandPart): boolean;
  select(part: CommandPart): void;
}
export const commandContext = createContext<CommandOwner>(Symbol("acme-command-menu"));
const parts = new WeakMap<Element, CommandPart>(),
  roots = new WeakSet<Element>();
export const commandPartFor = (element: Element) => parts.get(element);
export const isCommandBoundary = (element: Element) => roots.has(element);
export const registerCommandBoundary = (element: Element) => roots.add(element);
export class CommandBinding {
  private readonly owner = createAtom<{ value?: CommandOwner }>({});
  readonly record: CommandPart;
  private release?: () => void;
  private readonly consumer: ContextConsumer<typeof commandContext, ReactiveElement>;
  /** What the part shows of its menu. Only a change here renders it. */
  readonly presentation: ReadonlyAtom<{ active: boolean; selectable: boolean }>;
  private readonly updates: StoreSelector<unknown>;
  constructor(
    private host: ReactiveElement,
    options: Omit<CommandPart, "host" | "currentOwner" | "reconnect">,
  ) {
    this.record = { ...options, host, currentOwner: () => this.current, reconnect: () => this.reconnect() };
    parts.set(host, this.record);
    this.consumer = new ContextConsumer(host, {
      context: commandContext,
      subscribe: true,
      callback: (owner) => {
        if (owner === this.current) {
          return;
        }
        this.release?.();
        this.owner.set({ value: owner });
        this.release = owner.register(this.record);
        host.requestUpdate();
      },
    });
    this.presentation = createAtom(
      () => {
        const owner = this.current;
        return { active: owner?.state.get().active === this.record, selectable: !!owner?.canSelect(this.record) };
      },
      { compare: shallow },
    );
    this.updates = new StoreSelector(host, () => this.presentation);
    host.addController({
      hostDisconnected: () => {
        this.release?.();
        this.release = undefined;
        this.owner.set({});
        this.consumer.value = undefined;
      },
    });
  }
  get current() {
    return this.owner.get().value;
  }
  reconnect() {
    this.release?.();
    this.release = undefined;
    this.owner.set({});
    this.consumer.hostDisconnected();
    this.consumer.value = undefined;
    if (this.host.isConnected) {
      this.consumer.hostConnected();
    }
  }
}
