/** Checkbox Card and Radio Card in every size and state. They share the selection-card styles, so one fixture covers both. */
import { AcmeCheckbox } from "../../checkbox/checkbox";
import { AcmeRadioCard } from "../../radio-card/radio-card";
import { AcmeCheckboxCard } from "../checkbox-card";

for (const [name, ctor] of Object.entries({ "acme-checkbox": AcmeCheckbox, "acme-checkbox-card": AcmeCheckboxCard, "acme-radio-card": AcmeRadioCard })) {
  customElements.define(name, ctor);
}

const tags = ["acme-checkbox-card", "acme-radio-card"];
const sizes = ["small", "medium", "large"];
const square = (slot: string, size: number) => `<span slot="${slot}" style="inline-size:${size}px;block-size:${size}px;background:currentColor"></span>`;
const text = `<span slot="heading">Standard delivery</span><span slot="description">Arrives in three to five days.</span>`;

document.body.innerHTML = `<style>body{margin:24px;font-family:system-ui}main{display:grid;grid-template-columns:repeat(3,320px);gap:16px;align-items:start}</style><main>
${tags.flatMap((tag) => sizes.map((size) => `<${tag} id="${tag}-${size}" size="${size}" value="${size}">${square("start", 16)}${text}${square("end", 16)}</${tag}>`)).join("")}
${tags.map((tag) => `<${tag} id="${tag}-tall" value="tall">${square("start", 40)}${text}</${tag}>`).join("")}
${tags.map((tag) => `<${tag} id="${tag}" value="state">${text}</${tag}>`).join("")}
<acme-checkbox id="checkbox">Email me<span slot="description">At most once a week.</span></acme-checkbox></main>`;

const inside = (host: Element, selector: string) => host.shadowRoot!.querySelector<HTMLElement>(selector)!;
const center = (element: Element) => {
  const box = element.getBoundingClientRect();
  return box.top + box.height / 2;
};

/** Resolves a token where the component reads it, for comparison with a computed color. */
const color = (host: Element, value: string) => {
  const probe = document.createElement("span");
  probe.style.color = value;
  host.shadowRoot!.querySelector("[part=root]")!.append(probe);
  const resolved = getComputedStyle(probe).color;
  probe.remove();
  return resolved;
};

Object.assign(window, {
  selectionCards: {
    /** How far each item's center is from the center of the first text line, in pixels. */
    offsets(id: string) {
      const card = document.getElementById(id)!;
      const line = document.createRange();
      line.selectNodeContents(card.querySelector("[slot=heading]")!);
      const first = line.getClientRects()[0];
      const middle = first.top + first.height / 2;
      const items = { start: card.querySelector("[slot=start]"), end: card.querySelector("[slot=end]"), indicator: inside(card, ".indicator") };
      return Object.fromEntries(Object.entries(items).flatMap(([name, item]) => (item ? [[name, center(item) - middle]] : [])));
    },
    /** Sets one element's states, then reads the border, ring, indicator and text colors. */
    async paint(id: string, states: Record<string, boolean>) {
      const host = document.getElementById(id) as AcmeCheckboxCard;
      Object.assign(host, { checked: false, indeterminate: false, invalid: false, disabled: false }, states);
      await host.updateComplete;
      const root = getComputedStyle(inside(host, "[part=root]"));
      const indicator = getComputedStyle(inside(host, ".indicator"));
      return {
        border: root.borderTopColor,
        borderWidth: root.borderTopWidth,
        ring: root.boxShadow,
        indicatorBorder: indicator.borderTopColor,
        indicatorBackground: indicator.backgroundColor,
        indicatorColor: indicator.color,
        label: getComputedStyle(inside(host, "[part=label]")).color,
        description: getComputedStyle(inside(host, "[part=description]")).color,
        tokens: {
          border: color(host, "var(--border)"),
          accent: color(host, "var(--accent)"),
          invalid: color(host, "var(--warn-solid)"),
          muted: color(host, "var(--comp)"),
          disabledText: color(host, "var(--ds-gray-700)"),
        },
      };
    },
  },
});
