import { TanStackStoreSelector } from "@tanstack/lit-store";
import type { ReactiveControllerHost } from "lit";

type Host = ReactiveControllerHost & Readonly<{ isConnected?: boolean }>;
const hostsWithStoreConnection = new WeakSet<ReactiveControllerHost>();
const hasLeftPage = (host: Host): boolean => host.isConnected === false;
const isSame = (previous: unknown, next: unknown): boolean => previous === next;

/** Schedules the update in which TanStack restores a host's store subscriptions. */
export function connectStore(host: ReactiveControllerHost): void {
  if (hostsWithStoreConnection.has(host)) {
    return;
  }
  hostsWithStoreConnection.add(host);
  host.addController({ hostConnected: () => host.requestUpdate() });
}

/** TanStack's selector with the shared host connection lifecycle. */
export class StoreSelector<TSource, TSelected = NoInfer<TSource>> extends TanStackStoreSelector<TSource, TSelected> {
  private readonly host: Host;
  /**
   * Many components reset the state behind this selector while they leave the page. That change asks for no update: nobody sees the
   * result, and the host gets an update when it returns.
   */
  constructor(...[host, getStore, selector, options]: ConstructorParameters<typeof TanStackStoreSelector<TSource, TSelected>>) {
    const compare = options?.compare ?? isSame;
    super(host, getStore, selector, { ...options, compare: (previous, next) => hasLeftPage(host) || compare(previous, next) });
    this.host = host;
    connectStore(host);
  }
  /**
   * A pending update runs also after its host has left the page. It must not subscribe the host again, because nothing would end
   * that: a store that lives as long as the page would keep the host in memory and ask it for an update at each change.
   */
  override hostUpdate(): void {
    if (!hasLeftPage(this.host)) {
      super.hostUpdate();
    }
  }
}
