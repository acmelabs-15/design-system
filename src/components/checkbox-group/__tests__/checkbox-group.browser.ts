/** Checkbox Group members that move, repeat a value or arrive through slots. */
import "../../../define/checkbox";
import "../../../define/checkbox-group";

// An application element that hands its children to the group in another order than the document.
customElements.define(
  "app-choices",
  class extends HTMLElement {
    constructor() {
      super();
      this.attachShadow({ mode: "open" }).innerHTML = '<form><acme-checkbox-group name="choices" aria-label="Choices"><slot name="first"></slot><slot></slot></acme-checkbox-group></form>';
    }
  },
);
// An application element that creates its group only after its children are in place.
customElements.define(
  "app-forwarded",
  class extends HTMLElement {
    constructor() {
      super();
      this.attachShadow({ mode: "open" }).innerHTML = "<slot></slot>";
    }
    reveal() {
      this.shadowRoot!.innerHTML = '<form><acme-checkbox-group name="forwarded" aria-label="Forwarded"><slot></slot></acme-checkbox-group></form>';
    }
  },
);
