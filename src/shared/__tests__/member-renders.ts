import { expect, spyOn } from "bun:test";

async function settle() {
  for (let pass = 0; pass < 3; pass++) {
    await new Promise((resolve) => {
      setTimeout(resolve, 0);
    });
    const hosts: Element[] = [...document.querySelectorAll("*")];
    for (const host of hosts) {
      hosts.push(...(host.shadowRoot?.querySelectorAll("*") ?? []));
    }
    await Promise.all(hosts.map((host) => (host as { updateComplete?: Promise<unknown> }).updateComplete));
  }
}

/** The text and state attributes of each member, and the state that a native input holds outside its attributes. */
const shown = (members: readonly Element[]) =>
  members.map((member) => ({
    host: [...member.attributes].map(({ name, value }) => `${name}=${value}`),
    content: member.shadowRoot!.innerHTML,
    inputs: [...member.shadowRoot!.querySelectorAll("input")].map(({ value, disabled, readOnly, tabIndex }) => ({ value, disabled, readOnly, tabIndex })),
  }));

/** Counts the member renders that one change causes. A forced update of all members must then change nothing. */
export async function memberRenders(tag: string, members: () => readonly Element[], change: () => void) {
  await settle();
  const render = spyOn(customElements.get(tag)!.prototype as unknown as { render(): unknown }, "render");
  try {
    change();
    await settle();
    const count = render.mock.calls.length;
    const before = shown(members());
    for (const member of members()) {
      (member as unknown as { requestUpdate(): void }).requestUpdate();
    }
    await settle();
    expect(shown(members())).toEqual(before);
    return count;
  } finally {
    render.mockRestore();
  }
}
