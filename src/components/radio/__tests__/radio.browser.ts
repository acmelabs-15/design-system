/** Radio members with and without an owner. Each case writes its own markup into the page. */
import "../../../define/radio";
import "../../../define/radio-group";
import "../../../define/segmented-control";
import "../../../define/segmented-control-item";

// Application elements that hand their children to the flat tree in another order than the document.
const slots = '<slot name="first"></slot><slot></slot>';
customElements.define(
  "app-slots",
  class extends HTMLElement {
    constructor() {
      super();
      this.attachShadow({ mode: "open" }).innerHTML = slots;
    }
  },
);
customElements.define(
  "app-slotted-group",
  class extends HTMLElement {
    constructor() {
      super();
      this.attachShadow({ mode: "open" }).innerHTML = `<acme-radio-group aria-label="Slotted">${slots}</acme-radio-group>`;
    }
  },
);
// An application element with radios of its own in its shadow tree.
customElements.define(
  "app-scope",
  class extends HTMLElement {
    constructor() {
      super();
      this.attachShadow({ mode: "open" }).innerHTML = '<acme-radio name="s" value="inner">Inner</acme-radio>';
    }
  },
);
