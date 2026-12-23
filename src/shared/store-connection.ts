import { TanStackStoreSelector } from "@tanstack/lit-store";
import type { ReactiveControllerHost } from "lit";

const hostsWithStoreConnection = new WeakSet<ReactiveControllerHost>();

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
  private readonly host: ReactiveControllerHost & Readonly<{ isConnected?: boolean }>;
  constructor(...args: ConstructorParameters<typeof TanStackStoreSelector<TSource, TSelected>>) {
    super(...args);
    this.host = args[0];
    connectStore(this.host);
  }
  /**
   * A pending update runs also after its host has left the page. It must not subscribe the host again, because nothing would end
   * that: a store that lives as long as the page would keep the host in memory and ask it for an update at each change.
   */
  override hostUpdate(): void {
    if (this.host.isConnected !== false) {
      super.hostUpdate();
    }
  }
}
