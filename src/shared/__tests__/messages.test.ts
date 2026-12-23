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
import "../../define/show";
import "../../define/disabled-wall";
import "../../define/pagination";
import "../../define/pagination-next";
import "../../define/pagination-page-size";
import "../../define/pagination-position";
import "../../define/code-block";
import "../../define/snippet";
import "../../define/feedback";
import "../../define/sparkline";
import "../../define/markdown";
import "../../define/video";
import "../../define/toast-viewport";
import "../../define/toast";
import "../../define/flow-diagram";
import "../../define/radio-group";
import "../../define/radio";
import { configureMessages, message } from "../messages";
import { createToastStore } from "../toast-store";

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

test.each([
  ["before its first update", async (_element: HTMLElement) => {}],
  ["with a pending update", async (element: HTMLElement) => (await settle(), (element as unknown as { requestUpdate(): void }).requestUpdate())],
  ["from a Theme with a locale", async (_element: HTMLElement) => settle()],
])("a component that leaves %s does not follow the message catalog any more", async (_when, prepare) => {
  // The catalog lives as long as the page, so it would keep the component in memory.
  for (const name of ["acme-home-icon", "acme-input", "acme-select", "acme-alert"]) {
    document.body.innerHTML = '<acme-theme appearance="dark" locale="nl"></acme-theme>';
    const element = document.createElement(name);
    document.querySelector("acme-theme")!.append(element);
    await prepare(element);
    element.remove();
    await (element as unknown as { updateComplete: Promise<boolean> }).updateComplete;
    const updates = spyOn(element as unknown as { requestUpdate(): void }, "requestUpdate");
    configureMessages("sv", { "test.leaves": name });
    expect(updates).not.toHaveBeenCalled();
  }
  document.body.replaceChildren();
});

/** The text, the accessible names and the validation messages of an element and of all that it renders. */
function shown(node: Node): string {
  const element = node instanceof Element ? node : undefined;
  const own = node instanceof Text ? node.data : [element?.getAttribute("aria-label"), (element as { validationMessage?: string } | undefined)?.validationMessage].join(" ");
  return [own, ...[...(element?.shadowRoot?.childNodes ?? []), ...node.childNodes].map(shown)].join(" ");
}

const paged = (part: string) => `<acme-pagination count="30"><${part}></${part}></acme-pagination>`;

test.each([
  ["show.content", `<acme-show></acme-show>`],
  ["disabledWall.unavailable", `<acme-disabled-wall disabled></acme-disabled-wall>`],
  ["pagination.label", `<acme-pagination count="30"></acme-pagination>`],
  ["pagination.next", paged("acme-pagination-next")],
  ["pagination.pageSize", paged("acme-pagination-page-size")],
  ["pagination.position", paged("acme-pagination-position")],
  ["codeBlock.empty", `<acme-code-block></acme-code-block>`],
  ["snippet.commands", `<acme-snippet text="bun test"></acme-snippet>`],
  ["feedback.heading", `<acme-feedback></acme-feedback>`],
  ["stat.sentiment.neutral", `<acme-sparkline label="Load" values="[1,2]"></acme-sparkline>`],
  ["markdown.code", `<acme-markdown text="\`\`\`&#10;bun test&#10;\`\`\`"></acme-markdown>`],
  ["video.unavailable", `<acme-video></acme-video>`],
  ["toast.region", `<acme-toast-viewport></acme-toast-viewport>`],
  ["toast.notification", `<acme-toast-viewport></acme-toast-viewport>`],
  ["flow.fit", `<acme-flow-diagram></acme-flow-diagram>`],
  ["radioGroup.required", `<acme-radio-group required aria-label="Plan"><acme-radio value="a">A</acme-radio></acme-radio-group>`],
])("shows %s in the new language after a locale change", async (key, markup) => {
  const text = `Ny tekst for ${key}`;
  const popover = Object.getOwnPropertyDescriptors(HTMLElement.prototype);
  configureMessages("da", { [key]: text });
  document.body.innerHTML = `<acme-theme locale="nl">${markup}</acme-theme>`;
  const theme = document.querySelector("acme-theme")!;
  const viewport = document.querySelector<HTMLElementTagNameMap["acme-toast-viewport"]>("acme-toast-viewport");
  if (viewport) {
    // The test DOM has no popover, which a Toast viewport with an entry opens.
    Object.assign(HTMLElement.prototype, { showPopover() {}, hidePopover() {} });
    viewport.store = createToastStore();
    viewport.store.add({ description: "Saved", duration: 0 });
  }
  try {
    await settle();
    expect(shown(theme)).not.toContain(text);
    theme.locale = "da";
    await settle();
    expect(shown(theme)).toContain(text);
  } finally {
    document.body.replaceChildren();
    configureMessages("da", {});
    for (const name of ["showPopover", "hidePopover"] as const) {
      if (popover[name]) {
        Object.defineProperty(HTMLElement.prototype, name, popover[name]);
      } else {
        Reflect.deleteProperty(HTMLElement.prototype, name);
      }
    }
  }
});
