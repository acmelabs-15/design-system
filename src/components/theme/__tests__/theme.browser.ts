/** Which Theme a component follows after one change of the page. Every case builds its own small page. */
import { createToastStore } from "../../../shared/toast-store";
import { AcmeCommandMenu } from "../../command-menu/command-menu";
import { AcmeDialog } from "../../dialog/dialog";
import { AcmeMenu } from "../../menu/menu";
import { AcmeSteps } from "../../steps/steps";
import type { AcmeToastViewport } from "../../toast-viewport/toast-viewport";
import { AcmeTheme } from "../theme";

type Appearance = "light" | "dark";
/** The scope that a component has found. */
type Scoped = { themeContext: { scope: { effective: { get(): { resolvedAppearance: Appearance; density: string } } } } };

const registry = customElements;
const modes = ["open", "closed"] as const;
const custom = "rgb(1, 2, 3)";
const stage = document.createElement("div");
document.body.append(stage);

const settle = async () => {
  for (let turn = 0; turn < 6; turn++) {
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 0);
    });
  }
};
const show = async (markup: string) => {
  stage.innerHTML = markup;
  await settle();
};
const find = <E extends HTMLElement = HTMLElement>(id: string) => stage.querySelector<E>("#" + id)!;
const frame = () =>
  new Promise<void>((resolve) => {
    requestAnimationFrame(() => resolve());
  });
/** Waits for an animation or a native popup, and fails instead of waiting forever. */
const until = async (event: string, ready: () => boolean) => {
  for (let frames = 0; !ready(); frames++) {
    if (frames > 120) {
      throw new Error("Never happened: " + event);
    }
    await frame();
  }
};
const scope = (element: Element) => (element as unknown as Scoped).themeContext.scope.effective.get();
const follows = (step: string, expected: Appearance, ...elements: Element[]) => {
  for (const element of elements) {
    const found = scope(element).resolvedAppearance;
    const painted = element.hasAttribute("data-dark") ? "dark" : "light";
    if (found !== expected || painted !== expected) {
      throw new Error(`${step}: expected ${expected}, the scope is ${found}, the component paints ${painted}`);
    }
  }
};
const equal = (step: string, expected: unknown, actual: unknown) => {
  if (actual !== expected) {
    throw new Error(`${step}: expected ${String(expected)}, received ${String(actual)}`);
  }
};
const token = (element: Element) => getComputedStyle(element).getPropertyValue("--ds-gray-1000").trim();
/** WebKit gives old custom properties for the content of a closed popover, so nothing can read new ones there. Issue 016 has the consequence. */
const readsClosedPopovers = () => {
  const around = document.createElement("div");
  around.innerHTML = '<div popover="manual"><i></i></div>';
  stage.append(around);
  const popover = around.firstElementChild as HTMLElement;
  const read = () => getComputedStyle(popover.firstElementChild!).getPropertyValue("--probe");
  around.style.setProperty("--probe", "old");
  popover.showPopover();
  read();
  popover.hidePopover();
  read();
  around.style.setProperty("--probe", "new");
  const current = read() === "new";
  around.remove();
  return current;
};
const shown = (element: Element) => element.matches(":popover-open");
const visible = (element: Element) => element.getClientRects().length > 0;
const button = (host: Element) => host.shadowRoot!.querySelector("button")!;

/** Counts the calls of one method while an action runs. */
const calls = async (owner: object, name: string, action: () => unknown, counts: (value: unknown) => boolean = () => true) => {
  const methods = owner as Record<string, (...values: unknown[]) => unknown>;
  const original = methods[name];
  let count = 0;
  methods[name] = function counted(this: unknown, ...values) {
    if (counts(values[0])) {
      count++;
    }
    return original.apply(this, values);
  };
  try {
    await action();
    await settle();
  } finally {
    methods[name] = original;
  }
  return count;
};
/** Reads of one token. An overlay that reads its tokens reads each of them once. */
const tokenReads = (action: () => unknown) => calls(CSSStyleDeclaration.prototype, "getPropertyValue", action, (name) => name === "--ds-gray-1000");
const addBadge = (parent: Element) => parent.append(document.createElement("acme-badge"));

/** The elements that look up their Theme while an action runs. */
const lookups = async (action: () => unknown) => {
  const targets: Element[] = [];
  let subscriptions = 0;
  const note = (event: Event) => {
    const request = event as Event & { context: unknown; contextTarget: Element; subscribe?: boolean };
    if (String(request.context) === "Symbol(acme-theme-source)") {
      targets.push(request.contextTarget);
      subscriptions += Number(!!request.subscribe);
    }
  };
  addEventListener("context-request", note, true);
  try {
    await action();
    await settle();
  } finally {
    removeEventListener("context-request", note, true);
  }
  equal("subscriptions that the lookups leave behind", 0, subscriptions);
  return targets;
};
const badges = (count: number) => "<acme-badge>n</acme-badge>".repeat(count);

let serial = 0;
/** An application element with its own shadow root. The test can also reach a closed root. */
function application(mode: ShadowRootMode, shadow: string, options: Partial<ShadowRootInit> & { ready?(root: ShadowRoot): void } = {}) {
  const tag = "x-app-" + ++serial;
  const roots = new WeakMap<Element, ShadowRoot>();
  registry.define(
    tag,
    class extends HTMLElement {
      constructor() {
        super();
        const root = this.attachShadow({ mode, ...options });
        root.innerHTML = shadow;
        roots.set(this, root);
        options.ready?.(root);
      }
    },
  );
  return { tag, root: () => roots.get(stage.querySelector(tag)!)! };
}
/** An inner element puts its content into a dark Theme. An outer element forwards its slot into it, through a wrapper. */
function forwarding(mode: ShadowRootMode, wrapper: string, rest: string) {
  const inner = application(mode, '<acme-theme appearance="dark"><slot></slot></acme-theme>');
  return application(mode, `<${inner.tag} id="inner">${wrapper}</${inner.tag}>${rest}`);
}
const inLight = (tag: string, content: string) => `<acme-theme appearance="light"><${tag}>${content}</${tag}></acme-theme>`;
const badge = '<acme-badge id="b" slot="in">b</acme-badge>';
const menu = (items: string, attributes = "") =>
  `<acme-menu id="m" ${attributes}><acme-menu-trigger slot="trigger">Actions</acme-menu-trigger><acme-menu-content id="content" aria-label="Actions">${items}</acme-menu-content></acme-menu>`;
const dialog = '<acme-dialog id="g" heading="Details"><acme-badge id="b">b</acme-badge></acme-dialog>';
const openDialogFrom = async (opener: string) => {
  find(opener).focus();
  find<AcmeDialog>("g").open = true;
  await settle();
};
const closeDialog = async () => {
  find<AcmeDialog>("g").open = false;
  await until("the Dialog closes", () => !find("g").shadowRoot!.querySelector("dialog")!.open);
};

const cases: Record<string, () => Promise<void>> = {
  async nested() {
    await show(
      '<acme-theme id="outer" appearance="light"><acme-badge id="a">a</acme-badge><acme-theme><acme-badge id="b">b</acme-badge></acme-theme><acme-theme appearance="light"><acme-badge id="c">c</acme-badge></acme-theme></acme-theme>',
    );
    find<AcmeTheme>("outer").appearance = "dark";
    await settle();
    follows("in the changed Theme, and in a Theme that inherits from it", "dark", find("a"), find("b"));
    follows("in a Theme with its own appearance", "light", find("c"));
  },
  async moves() {
    await show(
      '<acme-theme appearance="light"><acme-badge id="b">b</acme-badge><div id="w"><p><acme-badge id="n">n</acme-badge></p></div></acme-theme><acme-theme id="dark" appearance="dark"></acme-theme><div id="out"></div>',
    );
    const badges = [find("b"), find("n")];
    find("dark").append(find("b"), find("w"));
    await settle();
    follows("in the dark Theme", "dark", ...badges);
    find("out").append(find("b"), find("w"));
    await settle();
    follows("outside every Theme", "light", ...badges);
  },
  async moveBefore() {
    await show('<acme-theme appearance="light"><div id="w"><acme-badge id="b">b</acme-badge></div></acme-theme><acme-theme id="dark" appearance="dark"></acme-theme>');
    const target = find("dark") as HTMLElement & { moveBefore?(node: Node, child: Node | null): void };
    if (target.moveBefore) {
      target.moveBefore(find("w"), null);
      await settle();
      follows("after the move", "dark", find("b"));
    }
  },
  async wrapped() {
    await show('<div id="w"><acme-badge id="b">b</acme-badge></div>');
    const content = find("b");
    const theme = document.createElement("acme-theme");
    theme.appearance = "dark";
    find("w").before(theme);
    theme.append(find("w"));
    await settle();
    follows("in the new Theme", "dark", content);
    theme.replaceWith(content);
    await settle();
    follows("without the Theme", "light", content);
  },
  async slots() {
    for (const mode of modes) {
      const deep = application(mode, '<p><acme-badge id="inside">i</acme-badge></p>');
      const host = application(mode, '<acme-theme appearance="dark"><slot name="in"></slot></acme-theme><slot name="out"></slot>');
      await show(inLight(host.tag, `${badge}<div id="w" slot="in"><acme-badge id="n">n</acme-badge></div><${deep.tag} id="d" slot="in"></${deep.tag}>`));
      const badges = [find("b"), find("n"), deep.root().getElementById("inside")!];
      follows(mode + " root, at the start", "dark", ...badges);
      for (const [slot, expected] of [
        ["out", "light"],
        ["in", "dark"],
        ["nowhere", "light"],
      ] as const) {
        for (const id of ["b", "w", "d"]) {
          find(id).slot = slot;
        }
        await settle();
        follows(`${mode} root, slot ${slot}`, expected, ...badges);
      }
    }
  },
  async renamedSlot() {
    for (const mode of modes) {
      const host = application(mode, '<acme-theme appearance="dark"><slot id="first" name="in"></slot></acme-theme><slot id="second" name="other"></slot>');
      await show(inLight(host.tag, badge));
      host.root().querySelector<HTMLSlotElement>("#first")!.name = "x";
      host.root().querySelector<HTMLSlotElement>("#second")!.name = "in";
      await settle();
      follows(mode + " root, after the new names", "light", find("b"));
    }
  },
  async themeAroundSlot() {
    for (const mode of modes) {
      const host = application(mode, '<div id="box"><slot name="in"></slot></div>');
      await show(inLight(host.tag, badge));
      const box = host.root().getElementById("box")!;
      const theme = document.createElement("acme-theme");
      theme.appearance = "dark";
      host.root().append(theme);
      theme.append(box);
      await settle();
      follows(mode + " root, slot in the new Theme", "dark", find("b"));
      host.root().append(box);
      await settle();
      follows(mode + " root, slot beside the Theme", "light", find("b"));
    }
  },
  async removedTheme() {
    const host = application("open", '<acme-theme appearance="dark"><slot name="in"></slot></acme-theme>');
    await show(inLight(host.tag, badge));
    follows("at the start", "dark", find("b"));
    host.root().querySelector("acme-theme")!.replaceWith(host.root().querySelector("slot")!);
    await settle();
    follows("without the Theme", "light", find("b"));
  },
  async forwardedSlot() {
    for (const mode of modes) {
      const host = forwarding(mode, '<slot name="in"></slot>', '<slot name="out"></slot>');
      await show(inLight(host.tag, badge));
      const slot = host.root().querySelector<HTMLSlotElement>('slot[name="in"]')!;
      follows(mode + " roots, forwarded", "dark", find("b"));
      find("b").slot = "out";
      await settle();
      follows(mode + " roots, in the other slot", "light", find("b"));
      find("b").slot = "in";
      await settle();
      follows(mode + " roots, forwarded again", "dark", find("b"));
      host.root().append(slot);
      await settle();
      follows(mode + " roots, the forwarding slot moved out", "light", find("b"));
      host.root().getElementById("inner")!.append(slot);
      await settle();
      follows(mode + " roots, the forwarding slot moved in", "dark", find("b"));
    }
  },
  async wrappedForwardedSlot() {
    for (const mode of modes) {
      const host = forwarding(mode, '<div><slot name="in"></slot></div>', '<div id="out"></div>');
      await show(inLight(host.tag, badge));
      follows(mode + " roots, forwarded", "dark", find("b"));
      host.root().getElementById("out")!.append(host.root().querySelector("slot")!);
      await settle();
      follows(mode + " roots, the slot left its wrapper", "light", find("b"));
    }
  },
  async replacedForwardedSlot() {
    const host = forwarding("open", '<div><slot id="first" name="in"></slot></div>', '<slot name="in"></slot>');
    await show(inLight(host.tag, badge));
    follows("in the first slot", "dark", find("b"));
    host.root().getElementById("first")!.remove();
    await settle();
    follows("in the later slot of the same name", "light", find("b"));
  },
  async forwardedSlotBesideTheme() {
    const host = forwarding("open", '<div><slot name="in"></slot></div>', '<div id="out"></div><acme-theme appearance="dark"><i>x</i></acme-theme>');
    await show(inLight(host.tag, badge));
    follows("forwarded", "dark", find("b"));
    host.root().getElementById("out")!.append(host.root().querySelector("slot")!);
    await settle();
    follows("after the slot left its wrapper", "light", find("b"));
  },
  async dialogPanel() {
    const panel = application("open", '<acme-dialog heading="Panel"><acme-stack><slot></slot></acme-stack></acme-dialog><section id="inline"></section>');
    await show(`<acme-theme density="compact"><${panel.tag}><acme-badge id="b">b</acme-badge></${panel.tag}></acme-theme>`);
    equal("density in the Dialog", "normal", scope(find("b")).density);
    panel.root().querySelector("slot")!.remove();
    panel.root().getElementById("inline")!.append(document.createElement("slot"));
    await settle();
    equal("density inline", "compact", scope(find("b")).density);
  },
  async stoppedEvent() {
    const host = application("open", '<acme-theme appearance="dark"><slot name="in"></slot></acme-theme><slot name="out"></slot>', {
      ready: (root) => {
        for (const slot of root.querySelectorAll("slot")) {
          slot.addEventListener("slotchange", (event) => event.stopPropagation());
        }
        root.addEventListener("slotchange", (event) => event.stopImmediatePropagation(), true);
      },
    });
    await show(inLight(host.tag, badge));
    find("b").slot = "out";
    await settle();
    follows("outside the Theme", "light", find("b"));
    find("b").slot = "in";
    await settle();
    follows("in the Theme", "dark", find("b"));
  },
  async manualSlots() {
    const host = application("open", '<acme-theme appearance="dark"><slot id="in"></slot></acme-theme><slot id="out"></slot>', { slotAssignment: "manual" });
    await show(inLight(host.tag, '<acme-badge id="b">b</acme-badge>'));
    const [inside, outside] = ["in", "out"].map((id) => host.root().querySelector<HTMLSlotElement>("#" + id)!);
    outside.assign(find("b"));
    await settle();
    follows("outside the Theme", "light", find("b"));
    inside.assign(find("b"));
    await settle();
    follows("in the Theme", "dark", find("b"));
    inside.assign();
    await settle();
    follows("without a slot", "light", find("b"));
  },
  async fallbackContent() {
    const host = application("open", '<acme-theme appearance="dark"><slot><acme-badge id="fallback">f</acme-badge></slot></acme-theme>');
    await show(inLight(host.tag, ""));
    const fallback = host.root().getElementById("fallback")!;
    follows("shown", "dark", fallback);
    stage.querySelector(host.tag)!.append("text");
    await settle();
    follows("hidden", "dark", fallback);
  },
  async lateRoot() {
    await show('<acme-theme appearance="light"><x-late-root><acme-badge id="b">b</acme-badge></x-late-root></acme-theme>');
    registry.define(
      "x-late-root",
      class extends HTMLElement {
        constructor() {
          super();
          this.attachShadow({ mode: "open" }).innerHTML = '<acme-theme appearance="dark"><slot></slot></acme-theme>';
        }
      },
    );
    await settle();
    follows("in the late shadow root", "dark", find("b"));
  },
  async otherDocument() {
    await show('<acme-theme id="t" appearance="light"><acme-badge id="b">b</acme-badge></acme-theme><iframe id="frame"></iframe>');
    const content = find("b");
    const other = find<HTMLIFrameElement>("frame").contentDocument!;
    const theme = document.createElement("acme-theme");
    theme.appearance = "dark";
    other.body.append(theme);
    theme.append(content);
    await settle();
    follows("in the other document", "dark", content);
    find("t").append(content);
    await settle();
    follows("back in the page", "light", content);
  },
  async svgSlotInTheme() {
    await show('<acme-theme id="outer" appearance="light"><acme-theme><svg viewBox="0 0 1 1"><slot></slot></svg><acme-badge id="b">b</acme-badge></acme-theme></acme-theme>');
    find<AcmeTheme>("outer").appearance = "dark";
    await settle();
    follows("beside an SVG element with the name slot", "dark", find("b"));
  },
  async svgSlotInContent() {
    const host = application("open", '<acme-theme appearance="dark"><slot name="in"></slot></acme-theme><slot name="out"></slot>');
    await show(inLight(host.tag, '<acme-badge id="b" slot="out">b</acme-badge>'));
    const drawing = document.createElement("div");
    drawing.slot = "in";
    drawing.innerHTML = "<svg><slot></slot></svg>";
    find("b").before(drawing);
    find("b").slot = "in";
    await settle();
    follows("after an SVG element with the name slot", "dark", find("b"));
  },
  async lateTheme() {
    await show(
      '<x-late-theme appearance="dark"><acme-badge id="a">a</acme-badge><acme-theme appearance="light"><acme-badge id="b">b</acme-badge></acme-theme></x-late-theme><acme-badge id="c">c</acme-badge>',
    );
    follows("before the definition", "light", find("a"));
    registry.define("x-late-theme", class extends AcmeTheme {});
    await settle();
    follows("in the late Theme", "dark", find("a"));
    follows("in a nearer Theme, and outside", "light", find("b"), find("c"));
  },
  async lateSteps() {
    await show(
      '<x-late-steps><acme-step value="a"><acme-step-trigger>A</acme-step-trigger></acme-step><acme-step value="b"><acme-step-trigger id="second">B</acme-step-trigger></acme-step></x-late-steps>',
    );
    registry.define("x-late-steps", class extends AcmeSteps {});
    await settle();
    button(find("second")).click();
    await settle();
    equal("the second step after a click", "true", button(find("second")).getAttribute("aria-selected"));
  },
  async lateDialog() {
    const panel = application("open", "<acme-dialog-close>Close</acme-dialog-close>");
    await show(`<x-late-dialog id="g" heading="Late"><${panel.tag}></${panel.tag}></x-late-dialog>`);
    registry.define("x-late-dialog", class extends AcmeDialog {});
    await settle();
    find<AcmeDialog>("g").open = true;
    await settle();
    button(panel.root().querySelector("acme-dialog-close")!).click();
    await settle();
    equal("Dialog open after a click on Close", false, find<AcmeDialog>("g").open);
  },
  async lateMenu() {
    const entry = application("open", '<acme-menu-item value="a">A</acme-menu-item>');
    await show(menu(`<${entry.tag}></${entry.tag}>`).replaceAll("acme-menu ", "x-late-menu ").replace("</acme-menu>", "</x-late-menu>"));
    registry.define("x-late-menu", class extends AcmeMenu {});
    await settle();
    let selected = 0;
    find("m").addEventListener("acme-request", (event) => {
      if ((event as CustomEvent<{ action: string }>).detail.action === "select") {
        selected++;
      }
    });
    find<AcmeMenu>("m").open = true;
    await until("the late Menu opens", () => shown(find("content")));
    button(entry.root().querySelector("acme-menu-item")!).click();
    await settle();
    equal("selections after one click", 1, selected);
  },
  async lateCommandMenu() {
    await show(
      '<x-late-commands id="commands" heading="Commands"><acme-command-item id="one" value="one">One</acme-command-item><acme-command-item id="two" value="two">Two</acme-command-item></x-late-commands>',
    );
    registry.define("x-late-commands", class extends AcmeCommandMenu {});
    await settle();
    find<AcmeCommandMenu>("commands").show();
    await until("both commands are visible", () => visible(find("one")) && visible(find("two")));
  },
  async closedMenu() {
    await show(`<acme-theme appearance="dark" density="compact">${menu('<acme-menu-item id="i" value="a">A</acme-menu-item>')}</acme-theme>`);
    follows("in the closed Menu", "dark", find("i"));
    equal("density in the closed Menu", "normal", scope(find("i")).density);
  },
  async movedMenu() {
    await show(`<acme-theme appearance="light"><div id="w">${menu('<acme-menu-item id="i" value="a">A</acme-menu-item>')}</div></acme-theme><acme-theme id="dark" appearance="dark"></acme-theme>`);
    find("dark").append(find("w"));
    await settle();
    find<AcmeMenu>("m").open = true;
    await until("the Menu opens", () => shown(find("content")));
    follows("in the open Menu", "dark", find("i"));
  },
  async openerMoves() {
    await show(`<acme-theme appearance="light"><div id="w"><button id="o">Open</button></div></acme-theme><acme-theme id="dark" appearance="dark"></acme-theme>${dialog}`);
    await openDialogFrom("o");
    follows("with the opener in the light Theme", "light", find("b"));
    find("dark").append(find("w"));
    await settle();
    follows("with the opener in the dark Theme", "dark", find("b"));
  },
  async openerChangesSlot() {
    const host = application("open", '<acme-theme appearance="dark"><slot name="in"></slot></acme-theme><slot name="out"></slot>');
    await show(inLight(host.tag, '<button id="o" slot="out">Open</button>') + dialog);
    await openDialogFrom("o");
    follows("with the opener outside the dark Theme", "light", find("b"));
    find("o").slot = "in";
    await settle();
    follows("with the opener in the dark Theme", "dark", find("b"));
  },
  async openerInForwardedSlot() {
    for (const mode of modes) {
      const host = forwarding(mode, '<div><slot name="in"></slot></div>', '<div id="out"></div>');
      await show(inLight(host.tag, '<button id="o" slot="in">Open</button>') + dialog);
      await openDialogFrom("o");
      follows(mode + " roots, forwarded", "dark", find("b"));
      host.root().getElementById("out")!.append(host.root().querySelector("slot")!);
      await settle();
      follows(mode + " roots, the slot left its wrapper", "light", find("b"));
      await closeDialog();
    }
  },
  async removedOpener() {
    await show(`<acme-theme appearance="dark"><button id="o">Open</button></acme-theme>${dialog}`);
    await openDialogFrom("o");
    find("o").remove();
    await settle();
    follows("after the opener has left", "dark", find("b"));
  },
  async menuTokens() {
    const submenu =
      '<acme-menu-item id="parent" value="p">More<acme-menu id="s" slot="submenu"><acme-menu-content aria-label="More"><acme-menu-item id="deep" value="d">Deep</acme-menu-item></acme-menu-content></acme-menu></acme-menu-item>';
    await show(`<acme-theme appearance="light"><div id="w" style="--ds-gray-1000: ${custom}">${menu(submenu)}</div></acme-theme>`);
    find<AcmeMenu>("m").open = true;
    await until("the Menu opens", () => shown(find("content")));
    find<AcmeMenu>("s").open = true;
    await until("the submenu opens", () => visible(find("deep")));
    await settle();
    equal("token in the Menu", custom, token(find("parent")));
    equal("token in the submenu", custom, token(find("deep")));
    const changed = "rgb(4, 5, 6)";
    find("w").style.setProperty("--ds-gray-1000", changed);
    await until("the new token arrives in both", () => token(find("parent")) === changed && token(find("deep")) === changed);
    find<AcmeMenu>("m").open = false;
    await until("the Menu closes with its tokens", () => {
      if (shown(find("content"))) {
        equal("token during the exit", changed, token(find("parent")));
        return false;
      }
      return true;
    });
  },
  async toastTokens() {
    await show(`<acme-theme appearance="light"><div style="--ds-gray-1000: ${custom}"><acme-toast-viewport id="v"></acme-toast-viewport></div></acme-theme>`);
    const store = createToastStore();
    find<AcmeToastViewport>("v").store = store;
    const id = store.add({ description: "Saved" });
    const surface = () => find("v").shadowRoot!.querySelector("[part=viewport]")!;
    const toast = () => find("v").shadowRoot!.querySelector("acme-toast");
    await until("the Toast appears", () => shown(surface()) && !!toast());
    await settle();
    equal("token in the Toast", custom, token(toast()!));
    store.dismiss(id);
    await until("the Toast leaves with its tokens", () => {
      const leaving = toast();
      if (leaving && shown(surface())) {
        equal("token during the exit", custom, token(leaving));
        return false;
      }
      return true;
    });
  },
  async dialogFromMenuItem() {
    await show(
      `<acme-theme id="t" appearance="light"><div id="c" style="--ds-gray-1000: ${custom}">${menu('<acme-menu-item id="i" value="a">Delete</acme-menu-item>', 'close-on-select="false"')}</div><acme-dialog id="g" heading="Sure?"><p id="p">text</p></acme-dialog></acme-theme>`,
    );
    find("m").addEventListener("acme-request", (event) => {
      if ((event as CustomEvent<{ action: string }>).detail.action === "select") {
        find<AcmeDialog>("g").open = true;
      }
    });
    button(stage.querySelector("acme-menu-trigger")!).click();
    await until("the Menu opens", () => shown(find("content")));
    button(find("i")).focus();
    button(find("i")).click();
    await until("the Dialog opens", () => find("g").shadowRoot!.querySelector("dialog")!.open);
    await settle();
    equal("token in the Dialog", custom, token(find("p")));
    await until("the Menu closes", () => !shown(find("content")));
    await settle();
    equal("token in the Dialog after the Menu has closed", custom, token(find("p")));
    if (!readsClosedPopovers()) {
      return;
    }
    const tokens = (id: string) => ["--ds-background-100", "--ds-gray-1000"].map((name) => getComputedStyle(find(id)).getPropertyValue(name).trim()).join(" ");
    const light = tokens("p");
    find<AcmeTheme>("t").appearance = "dark";
    await settle();
    equal("tokens in the Dialog after a new appearance", tokens("c"), tokens("p"));
    equal("whether the new appearance has other tokens", true, tokens("p") !== light);
    find("c").style.setProperty("--ds-gray-1000", "rgb(4, 5, 6)");
    await settle();
    equal("tokens in the Dialog after a new custom token around the Menu", tokens("c"), tokens("p"));
  },
  async closedOverlays() {
    await show(`<main id="page">${menu('<acme-menu-item value="a">A</acme-menu-item>').repeat(10)}<acme-toast-viewport id="v"></acme-toast-viewport></main>`);
    find<AcmeToastViewport>("v").store = createToastStore();
    await settle();
    equal("token reads for a new component", 0, await tokenReads(() => addBadge(find("page"))));
    equal("token reads for an attribute of an ancestor", 0, await tokenReads(() => find("page").setAttribute("data-state", "ready")));
  },
  async openMenuNeighbor() {
    await show(`<main id="page">${menu('<acme-menu-item id="i" value="a">A</acme-menu-item>')}</main>`);
    let entered = false;
    find("m").addEventListener("acme-after-open", () => {
      entered = true;
    });
    find<AcmeMenu>("m").open = true;
    await until("the Menu has opened, and its animation rests", () => entered);
    await settle();
    equal("token reads for a new component beside an open Menu", 0, await tokenReads(() => addBadge(find("page"))));
  },
  async openMenuStyleSheet() {
    const host = application("open", `<section>${menu('<acme-menu-item id="i" value="a">A</acme-menu-item>')}</section>`);
    await show(`<${host.tag}></${host.tag}>`);
    const [root, item] = [host.root(), host.root().getElementById("i")!];
    root.querySelector("acme-menu")!.open = true;
    await until("the Menu opens", () => visible(item));
    const sheet = document.createElement("style");
    sheet.textContent = `section { --ds-gray-1000: ${custom}; }`;
    root.append(sheet);
    await until("the token of the new style sheet arrives", () => token(item) === custom);
  },
  async menuItemRenders() {
    await show(menu('<acme-menu-item value="a">A</acme-menu-item>'.repeat(5)));
    const renders = (open: boolean) =>
      calls(registry.get("acme-menu-item")!.prototype, "render", async () => {
        find<AcmeMenu>("m").open = open;
        await until("the Menu follows", () => shown(find("content")) === open);
      });
    equal("renders of 5 Menu Items when the Menu opens and closes", "6 and 6", `${await renders(true)} and ${await renders(false)}`);
  },
  async removedThemeInClosedRoot() {
    const host = application("closed", '<acme-theme appearance="dark"><slot name="in"></slot></acme-theme>');
    await show(inLight(host.tag, badge));
    host.root().querySelector("acme-theme")!.replaceWith(host.root().querySelector("slot")!);
    await settle();
    follows("without the Theme", "light", find("b"));
  },
  async openerLeavesWithTheme() {
    for (const [removed, markup] of [
      ["the inner Theme", '<acme-theme appearance="dark"><section id="row"><acme-theme density="compact"><button id="o">Open</button></acme-theme></section></acme-theme>'],
      ["both Themes", '<section id="row"><acme-theme appearance="dark"><acme-theme density="compact"><button id="o">Open</button></acme-theme></acme-theme></section>'],
    ]) {
      await show(markup + dialog);
      await openDialogFrom("o");
      find("row").remove();
      await settle();
      follows(`after the opener has left with ${removed}`, "dark", find("b"));
      await closeDialog();
    }
  },
  async openerReturns() {
    await show(`<acme-theme id="t" appearance="light"><div id="list"><section id="row"><button id="o">Open</button><acme-theme density="compact"></acme-theme></section></div></acme-theme>${dialog}`);
    await openDialogFrom("o");
    const row = find("row");
    row.remove();
    find("list").append(row);
    await settle();
    find<AcmeTheme>("t").appearance = "dark";
    await settle();
    follows("after the opener has left and returned with a Theme beside it", "dark", find("b"));
  },
  async openerKeepsItsLastScope() {
    const host = application("open", '<acme-theme density="compact"><slot></slot></acme-theme>');
    await show(`<acme-theme appearance="dark"><${host.tag}><button id="o">Open</button></${host.tag}></acme-theme>${dialog}`);
    await openDialogFrom("o");
    host.root().querySelector("acme-theme")!.remove();
    find("o").remove();
    await settle();
    follows("after a Theme and then the opener have left", "dark", find("b"));
    await closeDialog();
    await show(`<acme-theme id="t" appearance="dark"><button id="o">Open</button></acme-theme>${dialog}`);
    await openDialogFrom("o");
    find("o").remove();
    find<AcmeTheme>("t").appearance = "light";
    await settle();
    follows("after the opener has left and its Theme has changed", "dark", find("b"));
  },
  async openerInClosedRoot() {
    const box = application("closed", '<div id="box"></div>');
    const host = application("open", '<acme-theme appearance="dark"><slot name="in"></slot></acme-theme><slot name="out"></slot>');
    await show(inLight(host.tag, `<${box.tag} id="k" slot="out"></${box.tag}>`) + `<button id="o">Open</button>${dialog}`);
    await openDialogFrom("o");
    box.root().getElementById("box")!.append(find("o"));
    await settle();
    find("k").slot = "in";
    await settle();
    follows("with the opener in a closed root in the dark Theme", "dark", find("b"));
  },
  async formNames() {
    const names = ["assignedSlot", "firstElementChild", "nextElementSibling", "nodeType", "parentElement", "parentNode", "shadowRoot", "slot"];
    const form = (attributes: string) =>
      `<form ${attributes}>${names.map((name) => `<input name="${name}">`).join("")}<acme-badge id="n">n</acme-badge><button type="button" id="o">Open</button></form>`;
    await show(`<acme-theme appearance="dark">${form("")}<acme-badge id="after">a</acme-badge></acme-theme>${dialog}`);
    follows("in the form and after it", "dark", find("n"), find("after"));
    await openDialogFrom("o");
    follows("in a Dialog that a button of the form opened", "dark", find("b"));
    await closeDialog();
    const host = application("open", '<slot name="in"></slot><acme-theme appearance="dark"></acme-theme><slot name="out"></slot>');
    await show(inLight(host.tag, form('slot="in"')));
    follows("in a slotted form", "light", find("n"));
    host.root().querySelector("acme-theme")!.append(host.root().querySelector("slot")!);
    await settle();
    follows("in a slotted form whose slot moved into a Theme", "dark", find("n"));
    find("n").parentElement!.setAttribute("slot", "out");
    await settle();
    follows("in a slotted form that got another slot", "light", find("n"));
  },
  async filledOutsideItsSlot() {
    const host = application("open", '<acme-theme appearance="dark"><slot id="s" name="in"></slot></acme-theme><slot name="out"></slot>');
    await show(inLight(host.tag, '<div id="w" slot="in"></div>'));
    const wrapper = find("w");
    wrapper.slot = "out";
    wrapper.innerHTML = '<acme-badge id="b">b</acme-badge>';
    wrapper.slot = "in";
    await settle();
    follows("in a wrapper that left its slot and returned", "dark", find("b"));
    const slot = host.root().querySelector<HTMLSlotElement>("#s")!;
    slot.name = "away";
    wrapper.insertAdjacentHTML("beforeend", '<acme-badge id="c">c</acme-badge>');
    slot.name = "in";
    await settle();
    follows("in a slot that had another name for a moment", "dark", find("c"));
  },
  async ownAssignedElements() {
    registry.define(
      "x-own-list",
      class extends HTMLElement {
        get assignedElements() {
          return [];
        }
      },
    );
    const theme = document.createElement("acme-theme");
    theme.append(document.createElement("x-own-list"), document.createElement("acme-badge"));
    stage.append(theme);
    await settle();
    theme.appearance = "dark";
    await settle();
    follows("around an element with its own assignedElements", "dark", theme, theme.querySelector("acme-badge")!);
  },
  async changeBeforeTheThemeConnects() {
    const host = application("open", '<slot name="out"></slot>');
    await show(inLight(host.tag, '<div id="w" slot="in"></div>'));
    registry.define(
      "x-first",
      class extends HTMLElement {
        connectedCallback() {
          find("w").innerHTML = '<acme-badge id="b">b</acme-badge>';
          find("w").slot = "out";
        }
      },
    );
    const theme = document.createElement("acme-theme");
    theme.appearance = "dark";
    theme.innerHTML = '<slot name="in"></slot>';
    host.root().append(document.createElement("x-first"), theme);
    await settle();
    follows("outside the Theme that arrived last", "light", find("b"));
  },
  async oneLookup() {
    for (const count of [10, 40]) {
      await show(`<acme-theme id="page" appearance="dark">${badges(count)}</acme-theme>`);
      equal(`lookups for a new component beside ${count} others`, 1, (await lookups(() => addBadge(find("page")))).length);
      equal(`lookups for a new Theme beside ${count} components`, 1, (await lookups(() => find("page").append(document.createElement("acme-theme")))).length);
    }
  },
  async movedTheme() {
    await show(`<acme-theme id="t">${badges(10)}</acme-theme><div id="to"></div>`);
    const asked = await lookups(() => find("to").append(find("t")));
    equal("lookups of the 10 components in a Theme that moves", 10, asked.filter((element) => element.localName === "acme-badge").length);
  },
  async quietNeighbors() {
    await show(
      `<acme-theme id="page"><div id="main">${badges(10)}</div><acme-button id="save">Save</acme-button>${menu('<acme-menu-item value="a">A</acme-menu-item>')}<p id="gone">x</p></acme-theme>`,
    );
    const inMain = async (action: () => unknown) => (await lookups(action)).filter((element) => find("main").contains(element)).length;
    equal(
      "lookups beside a Button that starts to load",
      0,
      await inMain(() => {
        find("save").setAttribute("loading", "");
      }),
    );
    equal(
      "lookups beside a Menu that opens",
      0,
      await inMain(async () => {
        find<AcmeMenu>("m").open = true;
        await until("the Menu opens", () => shown(find("content")));
      }),
    );
    equal("lookups beside an element that leaves", 0, await inMain(() => find("gone").remove()));
  },
  async slotsOfOtherThemes() {
    const host = application("open", '<acme-theme appearance="dark"><slot name="nav"></slot></acme-theme><acme-theme appearance="light"><slot></slot></acme-theme><footer></footer>');
    await show(`<${host.tag} id="app"><acme-badge slot="nav">n</acme-badge><main id="main">${badges(10)}</main></${host.tag}>`);
    const inMain = async (action: () => unknown) => (await lookups(action)).filter((element) => find("main").contains(element)).length;
    const added = document.createElement("acme-badge");
    added.slot = "nav";
    equal("lookups in one Theme for a new component in another", 0, await inMain(() => find("app").append(added)));
    follows("the new component", "dark", added);
    equal(
      "lookups for an unrelated new slot",
      0,
      await inMain(() => {
        host.root().querySelector("footer")!.innerHTML = '<p><slot name="legal"></slot></p>';
      }),
    );
    const views = application("open", '<acme-theme appearance="dark"><i>x</i></acme-theme><slot name="a"></slot><slot name="b"></slot>');
    await show(`<${views.tag}><main id="main" slot="a">${badges(10)}</main></${views.tag}>`);
    const asked = await lookups(() => {
      find("main").slot = "b";
    });
    equal("lookups of components that move between two slots outside every Theme", 0, asked.filter((element) => element.localName === "acme-badge").length);
  },
  async slotNeighbors() {
    const host = application("open", '<acme-theme appearance="dark"><slot></slot></acme-theme>');
    await show(`<${host.tag} id="app">${badges(10)}</${host.tag}>`);
    const added = document.createElement("acme-badge");
    equal("lookups for a new component in a slot with 10 others", 1, (await lookups(() => find("app").append(added))).length);
    follows("the new component", "dark", added);
  },
  async slotWalk() {
    const names = Array.from({ length: 20 }, (_, index) => "s" + index);
    const host = application("open", `<acme-theme appearance="dark">${names.map((name) => `<slot name="${name}"></slot>`).join("")}</acme-theme>`);
    const reads = await calls(HTMLSlotElement.prototype, "assignedElements", () => show(`<${host.tag}>${names.map((name) => `<i slot="${name}">x</i>`).join("")}</${host.tag}>`));
    if (reads > 4 * names.length) {
      throw new Error(`Reads of ${names.length} slots for the first render: ${reads}`);
    }
  },
};

Object.assign(window, { themeCases: cases });
