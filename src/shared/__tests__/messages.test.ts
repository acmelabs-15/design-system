import { expect, spyOn, test } from "bun:test";
import "../../define/theme";
import "../../define/home-icon";
import "../../define/input";
import "../../define/select";
import "../../define/option";
import "../../define/alert";
import "../../define/dialog";
import "../../define/dialog-close";
import "../../define/steps";
import "../../define/step";
import "../../define/steps-next";
import { configureMessages, message } from "../messages";

test("message catalogs own string data and fall back through locale ancestry", () => {
  const source = { greeting: "Bonjour" };
  configureMessages("fr", source);
  source.greeting = "changed";
  expect(message("fr-CA-u-nu-latn", "greeting", "Hello")).toBe("Bonjour");
  expect(message("fr", "toString", "fallback")).toBe("fallback");
  configureMessages("fr-CA", { greeting: "Salut" });
  expect(message("fr-CA", "greeting", "Hello")).toBe("Salut");
  configureMessages("fr-CA", {});
  expect(message("fr-CA", "greeting", "Hello")).toBe("Bonjour");
});

test("invalid message records never invoke getters or change the catalog", () => {
  let reads = 0;
  configureMessages("de", { greeting: "Hallo" });
  expect(() =>
    configureMessages("de", {
      get greeting() {
        reads++;
        return "bad";
      },
    }),
  ).toThrow();
  expect(reads).toBe(0);
  expect(message("de", "greeting", "Hello")).toBe("Hallo");
  expect(() => configureMessages("invalid_locale", {})).toThrow();
});

const users = ["acme-home-icon", "acme-input", "acme-select", "acme-alert", "acme-dialog-close", "acme-steps-next"];

async function settle() {
  for (let i = 0; i < 3; i++) {
    await Promise.all([...document.querySelectorAll("*")].map((el) => (el as any).updateComplete));
  }
}

test("a user of the messages renders for the locale and the catalog, not for appearance or density", async () => {
  // Sharp artwork is not imported, so the icon shows its text.
  document.body.innerHTML = `<acme-theme appearance="light" density="normal" locale="nl"><acme-home-icon family="sharp"></acme-home-icon><acme-input aria-label="Name"></acme-input><acme-select aria-label="Plan"><acme-option value="a">A</acme-option></acme-select><acme-alert heading="Saved"></acme-alert><acme-dialog><acme-dialog-close></acme-dialog-close></acme-dialog><acme-steps aria-label="Setup"><acme-step value="a"></acme-step><acme-steps-next slot="actions"></acme-steps-next></acme-steps></acme-theme>`;
  const theme = document.querySelector("acme-theme")!;
  const text = () => document.querySelector("acme-home-icon")!.shadowRoot!.querySelector("[role=img]")!.getAttribute("aria-label");
  await settle();
  const renders = users.map((name) => spyOn(customElements.get(name)!.prototype as unknown as { render(): unknown }, "render"));
  const counts = async (change: () => void) => {
    for (const render of renders) {
      render.mockClear();
    }
    change();
    await settle();
    return Object.fromEntries(users.map((name, index) => [name, renders[index].mock.calls.length]));
  };
  const each = (count: number) => Object.fromEntries(users.map((name) => [name, count]));
  try {
    expect(await counts(() => (theme.appearance = "dark"))).toEqual(each(0));
    expect(await counts(() => (theme.density = "compact"))).toEqual(each(0));
    configureMessages("sv", { "icon.unavailable": "Bild saknas" });
    await settle();
    expect(await counts(() => (theme.locale = "sv"))).toEqual(each(1));
    expect(text()).toBe("Bild saknas: home");
    expect(await counts(() => configureMessages("sv", { "icon.unavailable": "Ingen bild" }))).toEqual(each(1));
    expect(text()).toBe("Ingen bild: home");
  } finally {
    for (const render of renders) {
      render.mockRestore();
    }
    document.body.replaceChildren();
  }
});
