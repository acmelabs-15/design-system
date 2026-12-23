import { ContextConsumer } from "@lit/context";
import { createAtom, shallow } from "@tanstack/lit-store";
import { html } from "lit";
import { property } from "lit/decorators.js";
import { sharedCss } from "../../base";
import { AcmeSemanticElement } from "../../shared/semantic-element";
import { atomState } from "../../shared/atom-state";
import { StoreSelector } from "../../shared/store-connection";
import { createInheritedAppearance } from "../../shared/inherited-appearance";
import { GroupMemberController, groupMemberStyles } from "../../shared/group-member";
import { pinInputContext, registerPinFieldPart, type PinFieldPart, type PinInputOwner, type PinPresentation } from "../../shared/pin-input-context";
import { textControlCss } from "../../generated/shared/text-control.styles";
import { pinInputFieldStructureCss } from "../../generated/components/pin-input-field/pin-input-field-structure.styles";
/** One indexed character field owned by the nearest Pin Input.
 * @csspart root - The field surface.
 * @csspart input - The native character input.
 */
export class AcmePinInputField extends AcmeSemanticElement {
  static styles = [sharedCss, textControlCss, groupMemberStyles, pinInputFieldStructureCss];
  static shadowRootOptions = { ...AcmeSemanticElement.shadowRootOptions, delegatesFocus: true };
  private readonly control = this.ownerDocument.createElement("input");
  private readonly ownerState = createAtom<{ owner?: PinInputOwner }>({});
  private get owner() {
    return this.ownerState.get().owner;
  }
  @atomState() private position?: number;
  @property({ noAccessor: true, type: Number, converter: { fromAttribute: (value: string | null) => (value === null ? undefined : Number(value)) } }) get index(): number | undefined {
    return this.position;
  }
  set index(value: number | undefined) {
    if (value !== undefined && (!Number.isInteger(value) || value < 0)) {
      throw new RangeError("index must be a nonnegative integer");
    }
    this.position = value;
    this.owner?.synchronize();
    this.requestUpdate("index");
  }
  private labelNumbers?: { locale?: string; format: Intl.NumberFormat };
  private label(state: PinPresentation | undefined): string {
    if (!state || this.index === undefined) {
      return "Code character";
    }
    if (!this.labelNumbers || this.labelNumbers.locale !== state.locale) {
      this.labelNumbers = { locale: state.locale, format: new Intl.NumberFormat(state.locale, { useGrouping: false }) };
    }
    const format = this.labelNumbers.format;
    return state.labelTemplate.replaceAll("{index}", format.format(this.index + 1)).replaceAll("{count}", format.format(state.count));
  }
  /** What the field shows. The owner writes value, tab entry and read-only state to the input without a render. */
  private readonly presentation = createAtom(
    () => {
      const state = this.ownerState.get().owner?.state.get(),
        index = this.index;
      return {
        size: state?.size,
        disabled: !state || state.disabled || index === undefined || index >= state.count,
        invalid: state?.invalid ?? false,
        filled: index !== undefined && !!state?.value[index],
        label: this.label(state),
      };
    },
    { compare: shallow },
  );
  private readonly presentationUpdates = new StoreSelector(this, () => this.presentation);
  private readonly appearance = createInheritedAppearance(
    { size: { supported: ["small", "medium", "large"] as const, defaultValue: "medium" } },
    createAtom(() => ({ size: this.presentation.get().size })),
  );
  private readonly appearanceUpdates = new StoreSelector(this, () => this.appearance.effective);
  private readonly group = new GroupMemberController(this, {
    surface: () => this.renderRoot?.querySelector<HTMLElement>("[part=root]") ?? undefined,
    appearance: this.appearance,
    emphasized: () => this.presentation.get().invalid,
  });
  private readonly registration: PinFieldPart = { host: this, control: this.control, index: () => this.index, currentOwner: () => this.owner, reconnect: () => this.reconnectOwner() };
  private readonly context = new ContextConsumer(this, {
    context: pinInputContext,
    subscribe: true,
    callback: (owner) => {
      if (this.owner !== owner) {
        this.owner?.unregister(this.registration);
        this.ownerState.set({ owner });
        owner.register(this.registration);
      }
      this.requestUpdate();
    },
  });
  constructor() {
    super();
    registerPinFieldPart(this.registration);
    this.control.className = "native";
    this.control.setAttribute("part", "input");
    this.control.disabled = true;
  }
  protected get semanticTarget() {
    return this.control;
  }
  protected get semanticDefaults() {
    return { label: this.presentation.get().label };
  }
  focus(options?: FocusOptions) {
    this.control.focus(options);
  }
  private reconnectOwner(): void {
    this.owner?.unregister(this.registration);
    this.ownerState.set({});
    this.control.disabled = true;
    this.control.value = "";
    this.context.hostDisconnected();
    this.context.value = undefined;
    if (this.isConnected) {
      this.context.hostConnected();
    }
    this.requestUpdate();
  }
  disconnectedCallback() {
    this.owner?.unregister(this.registration);
    this.ownerState.set({});
    this.control.disabled = true;
    this.control.value = "";
    this.context.value = undefined;
    super.disconnectedCallback();
  }
  protected updated() {
    this.owner?.synchronize();
  }
  render() {
    const { disabled, invalid, filled } = this.presentation.get();
    return html`<form class="root" part="root" novalidate data-size=${this.appearance.effective.get().size} ?data-disabled=${disabled} ?data-invalid=${invalid} ?data-filled=${filled} @submit=${(
      event: Event,
    ) => {
      event.preventDefault();
      event.stopPropagation();
      this.owner?.submit();
    }}>${this.control}</form>`;
  }
}
declare global {
  interface HTMLElementTagNameMap {
    "acme-pin-input-field": AcmePinInputField;
  }
}
